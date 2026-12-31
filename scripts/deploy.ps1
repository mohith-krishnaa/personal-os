# One-command Supabase + Vercel setup for Personal OS.
#
# Prerequisites (one time):
#   npm install -g vercel@latest supabase@latest
#   supabase login
#   vercel login
#
# Typical production run (after taking a Supabase backup):
#   powershell -ExecutionPolicy Bypass -File scripts/deploy.ps1 -ProjectRef <ref> -DbPassword <db-password> -ApplyMigrations -Prod
#
# Without -ProjectRef the script looks for a Supabase project named "personal-os"
# (or the only project in the account). Without -ApplyMigrations it only prints the
# migration dry-run. Without -Prod it deploys a preview. Secrets are never printed.
[CmdletBinding()]
param(
  [string]$ProjectRef = '',
  [string]$DbPassword = '',
  [string]$EnvFile = '.env.local',
  [string]$VercelProject = 'personal-os',
  [switch]$ApplyMigrations,
  [switch]$Prod,
  [switch]$SkipVercel
)

# Native CLIs write progress (and some errors) to stderr. Keep Continue so those
# streams do not abort the script under Windows PowerShell 5.1; every native
# command below is checked explicitly through $LASTEXITCODE.
$ErrorActionPreference = 'Continue'
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $repoRoot

function Assert-Command([string]$Name, [string]$InstallHint) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "Missing '$Name' CLI. Install it with: $InstallHint"
  }
}

function Get-Prop($Object, [string[]]$Names) {
  if ($null -eq $Object) { return '' }
  foreach ($name in $Names) {
    $property = $Object.PSObject.Properties[$name]
    if ($property -and $null -ne $property.Value -and [string]$property.Value) {
      return [string]$property.Value
    }
  }
  return ''
}

function Read-EnvFile([string]$Path) {
  $values = [ordered]@{}
  if (-not (Test-Path -LiteralPath $Path)) { return $values }
  foreach ($line in Get-Content -LiteralPath $Path) {
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
      $value = $matches[2].Trim().Trim('"').Trim("'")
      $values[$matches[1]] = $value
    }
  }
  return $values
}

function New-RandomSecret {
  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
}

function Get-SupabaseApiKeys([string]$Ref) {
  $raw = & supabase projects api-keys "--remote=$Ref" --reveal --output json 2>$null
  if ($LASTEXITCODE -ne 0 -or -not $raw) { return $null }
  try { $data = ($raw -join "`n") | ConvertFrom-Json } catch { return $null }

  $entries = @()
  if ($data -is [System.Array]) {
    $entries = $data
  } elseif ($data.PSObject.Properties['keys']) {
    $entries = @($data.keys)
  } elseif ($data.PSObject.Properties['api_keys']) {
    $entries = @($data.api_keys)
  } else {
    $entries = @($data)
  }

  $publicKey = ''
  $serverKey = ''
  $anonFallback = ''
  $secretFallback = ''

  foreach ($entry in $entries) {
    $name = (Get-Prop $entry @('name', 'id', 'type', 'key_name')).ToLowerInvariant()
    $value = Get-Prop $entry @('api_key', 'secret', 'key', 'value')
    if (-not $value) { continue }

    if ($name -match 'publishable') {
      if (-not $publicKey) { $publicKey = $value }
    } elseif ($name -match 'anon') {
      if (-not $anonFallback) { $anonFallback = $value }
    } elseif ($name -match 'service_role|service-role') {
      if (-not $serverKey) { $serverKey = $value }
    } elseif ($name -match 'secret') {
      if (-not $secretFallback) { $secretFallback = $value }
    }
  }

  if (-not $publicKey) { $publicKey = $anonFallback }
  if (-not $serverKey) { $serverKey = $secretFallback }

  if (-not $publicKey -or -not $serverKey) { return $null }
  return @{ Public = $publicKey; Server = $serverKey }
}

Assert-Command 'supabase' 'npm install -g supabase@latest'
Assert-Command 'vercel' 'npm install -g vercel@latest'

Write-Host '1/5 Checking Supabase and Vercel authentication...'
$projectsRaw = & supabase projects list --output json 2>$null
if ($LASTEXITCODE -ne 0 -or -not $projectsRaw) {
  throw 'Supabase CLI is not logged in. Run `supabase login` (or set SUPABASE_ACCESS_TOKEN) and retry.'
}
& vercel whoami *> $null
if ($LASTEXITCODE -ne 0) {
  throw 'Vercel CLI is not logged in. Run `vercel login` and retry.'
}

if (-not $ProjectRef) {
  try { $projects = ($projectsRaw -join "`n") | ConvertFrom-Json } catch { $projects = @() }
  $list = @()
  if ($projects -is [System.Array]) { $list = $projects }
  elseif ($projects.PSObject.Properties['projects']) { $list = @($projects.projects) }
  elseif ($projects) { $list = @($projects) }

  $refs = @()
  foreach ($project in $list) {
    $id = Get-Prop $project @('id', 'ref', 'reference_id')
    $name = Get-Prop $project @('name')
    if ($id) { $refs += [pscustomobject]@{ Ref = $id; Name = $name } }
  }

  $named = @($refs | Where-Object { $_.Name -eq 'personal-os' })
  if ($named.Count -eq 1) {
    $ProjectRef = $named[0].Ref
  } elseif ($refs.Count -eq 1) {
    $ProjectRef = $refs[0].Ref
  } elseif ($refs.Count -eq 0) {
    throw 'No Supabase projects found. Create one at https://supabase.com/dashboard or with `supabase projects create personal-os --org-id <org> --db-password <password> --region <region>`, then rerun with -ProjectRef.'
  } else {
    $choices = ($refs | ForEach-Object { "$($_.Name) ($($_.Ref))" }) -join ', '
    throw "Multiple Supabase projects found and none is named personal-os. Pass -ProjectRef <ref>. Projects: $choices"
  }
}
Write-Host "Using Supabase project ref: $ProjectRef"

if (-not $DbPassword) { $DbPassword = $env:SUPABASE_DB_PASSWORD }
if ($DbPassword) { $env:SUPABASE_DB_PASSWORD = $DbPassword }

Write-Host '2/5 Linking Supabase project...'
$linkArgs = @('link', '--project-ref', $ProjectRef, '--yes')
& supabase @linkArgs
if ($LASTEXITCODE -ne 0) { throw 'Supabase link failed. Check -ProjectRef. If it asks for a database password, pass -DbPassword (the database password, not an API key).' }

Write-Host '3/5 Checking migrations...'
$listArgs = @('migration', 'list', '--remote')
if ($DbPassword) { $listArgs += @('--password', $DbPassword) }
& supabase @listArgs
if ($LASTEXITCODE -ne 0) { throw 'Could not read remote migration history. Verify the project ref and database password.' }

$dryRunArgs = @('db', 'push', '--remote', '--dry-run')
if ($DbPassword) { $dryRunArgs += @('--password', $DbPassword) }
& supabase @dryRunArgs
if ($LASTEXITCODE -ne 0) { throw 'Migration dry-run failed. Resolve the error (or migration history drift) before applying.' }

if ($ApplyMigrations) {
  Write-Host 'Applying migrations to the linked Supabase project...'
  $pushArgs = @('db', 'push', '--remote', '--include-all', '--yes')
  if ($DbPassword) { $pushArgs += @('--password', $DbPassword) }
  & supabase @pushArgs
  if ($LASTEXITCODE -ne 0) { throw 'Migration push failed. Do not mark migrations applied manually; inspect the error first.' }
} else {
  Write-Host 'Migration dry-run complete. Rerun with -ApplyMigrations to apply (take a backup first).'
}

Write-Host '4/5 Preparing local environment file...'
$values = Read-EnvFile $EnvFile
$publicKey = $values['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY']
$serviceKey = $values['SUPABASE_SERVICE_ROLE_KEY']
if ($publicKey -match '^your-|^replace-with') { $publicKey = '' }
if ($serviceKey -match '^your-|^replace-with') { $serviceKey = '' }
if (-not $publicKey -or -not $serviceKey) {
  $keys = Get-SupabaseApiKeys $ProjectRef
  if ($keys) {
    if (-not $publicKey) { $publicKey = $keys.Public }
    if (-not $serviceKey) { $serviceKey = $keys.Server }
  } else {
    throw "Could not read Supabase API keys automatically. Copy .env.example to $EnvFile and fill in NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SUPABASE_SERVICE_ROLE_KEY from the Supabase dashboard, then rerun."
  }
}
$values['NEXT_PUBLIC_SUPABASE_URL'] = "https://$ProjectRef.supabase.co"
$values['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'] = $publicKey
$values['SUPABASE_SERVICE_ROLE_KEY'] = $serviceKey
if (-not $values['CRON_SECRET'] -or $values['CRON_SECRET'] -match '^replace-with') {
  $values['CRON_SECRET'] = New-RandomSecret
}
$lines = foreach ($key in $values.Keys) { "$key=$($values[$key])" }
Set-Content -LiteralPath $EnvFile -Value $lines -Encoding ascii
Write-Host "Wrote $EnvFile (values hidden)."

if ($SkipVercel) {
  Write-Host 'Skipping Vercel steps because -SkipVercel was passed.'
  exit 0
}

Write-Host '5/5 Configuring Vercel and deploying...'
if (-not (Test-Path '.vercel/project.json')) {
  & vercel link --yes --project $VercelProject
  if ($LASTEXITCODE -ne 0) {
    & vercel link --yes
    if ($LASTEXITCODE -ne 0) { throw 'Vercel link failed. Run `vercel link` interactively, then rerun this script.' }
  }
}

try {
  & (Join-Path $PSScriptRoot 'setup-vercel-env.ps1') -EnvFile $EnvFile
} catch {
  throw "Failed to configure Vercel environment variables: $($_.Exception.Message)"
}

$deployArgs = @('deploy', '--yes')
if ($Prod) { $deployArgs += '--prod' }
$deployOutput = & vercel @deployArgs 2>&1
$deployOutput | ForEach-Object { Write-Host $_ }
if ($LASTEXITCODE -ne 0) { throw 'Vercel deployment failed.' }

$url = ''
foreach ($line in $deployOutput) {
  $text = [string]$line
  if ($text -match 'https://[^\s]+') {
    $url = $matches[0].TrimEnd('.', ',', ')')
  }
}

if ($url) {
  Write-Host "Deployment URL: $url"
  try {
    $health = Invoke-WebRequest -Uri "$url/api/health" -UseBasicParsing -TimeoutSec 30 -ErrorAction Stop
    Write-Host "Health check: HTTP $($health.StatusCode) $($health.Content)"
  } catch {
    Write-Host "Health check could not be completed automatically: $($_.Exception.Message)"
    Write-Host "Open $url/api/health after the deployment finishes (preview URLs may require Vercel auth)."
  }
}

Write-Host 'Done. Configure Supabase Auth Site URL / redirect URLs with the deployment URL, then verify login and RLS.'
