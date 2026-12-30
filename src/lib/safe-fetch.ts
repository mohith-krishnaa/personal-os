import { lookup } from 'node:dns/promises'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { BlockList, isIP } from 'node:net'

export type SafeFetchResult = {
  url: string
  status: number
  contentType: string
  body: string
}

const MAX_REDIRECTS = 3
const MAX_BODY_BYTES = 1_000_000
const REQUEST_TIMEOUT_MS = 8_000

const blockedIpv4Addresses = new BlockList()
for (const [subnet, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blockedIpv4Addresses.addSubnet(subnet, prefix, 'ipv4')

const blockedIpv6Addresses = new BlockList()
for (const [subnet, prefix] of [
  ['::', 128], ['::1', 128], ['::ffff:0:0', 96], ['64:ff9b::', 96], ['100::', 64],
  ['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as const) blockedIpv6Addresses.addSubnet(subnet, prefix, 'ipv6')

export function isPublicAddress(address: string): boolean {
  const family = isIP(address)
  if (!family) return false
  const blockList = family === 4 ? blockedIpv4Addresses : blockedIpv6Addresses
  return !blockList.check(address, family === 4 ? 'ipv4' : 'ipv6')
}

function parseSafeHttpUrl(input: string): URL {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    throw new Error('URL is invalid.')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only HTTP and HTTPS URLs are allowed.')
  if (url.username || url.password) throw new Error('URLs with credentials are not allowed.')
  const expectedPort = url.protocol === 'https:' ? '443' : '80'
  if (url.port && url.port !== expectedPort) throw new Error('Only the standard port for the selected HTTP/HTTPS protocol is allowed.')
  if (url.hostname.length > 253 || url.hostname.endsWith('.')) throw new Error('URL hostname is invalid.')

  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
    throw new Error('Private and local network hosts are not allowed.')
  }
  return url
}

async function resolvePublicAddresses(hostname: string) {
  const unwrappedHostname = hostname.replace(/^\[|\]$/g, '')
  if (isIP(unwrappedHostname)) {
    if (!isPublicAddress(unwrappedHostname)) throw new Error('Private and reserved network addresses are not allowed.')
    return [{ address: unwrappedHostname, family: isIP(unwrappedHostname) as 4 | 6 }]
  }

  const addresses = await new Promise<{ address: string; family: number }[]>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('DNS lookup timed out.')), 3_000)
    lookup(unwrappedHostname, { all: true, verbatim: true }).then(
      result => { clearTimeout(timeout); resolve(result) },
      error => { clearTimeout(timeout); reject(error) },
    )
  })
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error('Hostname resolves to a private or reserved network address.')
  }
  return addresses
}

function requestPinned(url: URL, resolved: { address: string; family: number }[]): Promise<{ status: number; headers: import('node:http').IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const hostname = url.hostname.replace(/^\[|\]$/g, '')
    const address = resolved[0]
    const transport = url.protocol === 'https:' ? httpsRequest : httpRequest
    let settled = false
    const finishReject = (error: Error) => {
      if (settled) return
      settled = true
      reject(error)
    }

    const req = transport({
      protocol: url.protocol,
      hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      method: 'GET',
      path: `${url.pathname}${url.search}`,
      headers: {
        'user-agent': 'PersonalOS-Research/1.0',
        accept: 'text/html, text/plain;q=0.9',
        'accept-encoding': 'identity',
        host: url.host,
      },
      lookup: (_host, options, callback) => {
        if (options && typeof options === 'object' && 'all' in options && options.all) {
          callback(null, resolved.map(item => ({ address: item.address, family: item.family })))
        } else {
          callback(null, address.address, address.family)
        }
      },
    }, (res) => {
      const status = res.statusCode ?? 0
      const headers = res.headers
      const chunks: Buffer[] = []
      let bytes = 0

      if ([301, 302, 303, 307, 308].includes(status)) {
        res.resume()
        if (!settled) {
          settled = true
          resolve({ status, headers, body: '' })
        }
        return
      }

      res.on('data', (chunk: Buffer | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
        bytes += buffer.length
        if (bytes > MAX_BODY_BYTES) {
          req.destroy(new Error('Remote response exceeds the 1 MB limit.'))
          return
        }
        chunks.push(buffer)
      })
      res.on('end', () => {
        if (settled) return
        settled = true
        resolve({ status, headers, body: Buffer.concat(chunks).toString('utf8') })
      })
      res.on('error', finishReject)
      res.on('aborted', () => finishReject(new Error('Remote response ended unexpectedly.')))
    })

    const timeout = setTimeout(() => req.destroy(new Error('Remote request timed out.')), REQUEST_TIMEOUT_MS)
    req.on('close', () => clearTimeout(timeout))
    req.on('error', finishReject)
    req.end()
  })
}

export async function fetchPublicHttp(input: string, redirects = 0): Promise<SafeFetchResult> {
  if (input.length > 2048) throw new Error('URL exceeds the 2048 character limit.')
  const url = parseSafeHttpUrl(input)
  const addresses = await resolvePublicAddresses(url.hostname)
  const result = await requestPinned(url, addresses)

  if ([301, 302, 303, 307, 308].includes(result.status)) {
    const location = result.headers.location
    if (!location) throw new Error('Remote redirect omitted its destination.')
    if (redirects >= MAX_REDIRECTS) throw new Error('Remote request exceeded the redirect limit.')
    return fetchPublicHttp(new URL(location, url).toString(), redirects + 1)
  }

  if (result.status < 200 || result.status >= 300) throw new Error(`Remote request failed with status ${result.status}.`)
  const contentType = String(result.headers['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase()
  if (!['text/html', 'text/plain', 'application/xhtml+xml'].includes(contentType)) {
    throw new Error('Remote resource must be HTML or plain text.')
  }

  return { url: url.toString(), status: result.status, contentType, body: result.body }
}
