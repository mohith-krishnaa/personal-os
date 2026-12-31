# Pushes the Supabase/reminder variables from .env.local (or .env) to the linked
# Vercel project for production, preview, and development. Run `vercel login`
# and `vercel link` first. Values are never printed by this script.
param(
  [string]$EnvFile = ''
)

# Keep Continue so native CLI stderr does not abort under Windows PowerShell 5.1;
# exit codes are checked explicitly below.
$ErrorActionPreference = 'Continue'

if (-not $EnvFile) {
  if (Test-Path '.env.local') { $EnvFile = '.env.local' }
  elseif (Test-Path '.env') { $EnvFile = '.env' }
  else { throw 'No .env.local or .env file found. Copy .env.example and fill in the values first.' }
}

$required = @(
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SERVICE_ROLE_KEY'
)
$optional = @('CRON_SECRET', 'REMINDER_WORKER_SECRET')
$secretNames = @('SUPABASE_SERVICE_ROLE_KEY', 'CRON_SECRET', 'REMINDER_WORKER_SECRET')

$values = @{}
foreach ($line in Get-Content -LiteralPath $EnvFile) {
  if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
    $name = $matches[1]
    $value = $matches[2].Trim().Trim('"').Trim("'")
    if ($value -and $value -notmatch '^your-|^replace-with') { $values[$name] = $value }
  }
}

$missing = @($required | Where-Object { -not $values.ContainsKey($_) -or -not $values[$_] })
if ($missing) { throw "Missing required values in ${EnvFile}: $($missing -join ', ')" }
if (-not $values.ContainsKey('CRON_SECRET') -and -not $values.ContainsKey('REMINDER_WORKER_SECRET')) {
  throw "Set CRON_SECRET (for Vercel Cron) or REMINDER_WORKER_SECRET (for an external scheduler) in ${EnvFile}."
}

& vercel whoami *> $null
if ($LASTEXITCODE -ne 0) { throw 'Vercel CLI is not logged in. Run `vercel login` first.' }

if (-not (Test-Path '.vercel/project.json')) {
  throw 'Project is not linked. Run `vercel link --yes --project personal-os` first.'
}

$names = @($required) + @($optional | Where-Object { $values.ContainsKey($_) })
foreach ($name in $names) {
  $cliArgs = @('env', 'add', $name, '--value', $values[$name], '--environment', 'production,preview,development', '--force', '--confirm-name', $name, '--yes')
  if ($secretNames -contains $name) { $cliArgs += '--sensitive' }
  & vercel @cliArgs *> $null
  if ($LASTEXITCODE -ne 0) { throw "Failed to set Vercel environment variable $name." }
  Write-Host "Set $name"
}

Write-Host 'Vercel environment variables configured for production, preview, and development.'
