export const TAILSCALE_RETRY_MS = 15000

export const TAILSCALE_MISSING =
  'Tailscale is not installed. Install Tailscale and sign in. Phones on this network can still connect.'

export const TAILSCALE_OFFLINE = 'Tailscale is installed, but it is not connected. Sign in to Tailscale.'

export const TAILSCALE_MAGICDNS = 'Turn on MagicDNS in the Tailscale admin console.'

export const TAILSCALE_HTTPS = 'Turn on HTTPS Certificates in the Tailscale admin console.'

export const TAILSCALE_UNPUBLISHED = 'Tailscale Serve did not publish this port.'

export function tailscaleCandidates(platform: NodeJS.Platform): string[] {
  if (platform === 'win32') {
    return ['C:\\Program Files\\Tailscale\\tailscale.exe', 'tailscale.exe']
  }
  if (platform === 'darwin') {
    return ['/Applications/Tailscale.app/Contents/MacOS/Tailscale', 'tailscale']
  }
  return ['tailscale']
}

/** Absolute path when it exists. Otherwise the program name on PATH. */
export function resolveTailscalePath(
  platform: NodeJS.Platform,
  exists: (path: string) => boolean
): string {
  const candidates = tailscaleCandidates(platform)
  for (const candidate of candidates) {
    const absolute = candidate.includes('/') || candidate.includes('\\')
    if (!absolute) return candidate
    if (exists(candidate)) return candidate
  }
  return candidates[candidates.length - 1] ?? 'tailscale'
}

export function tailscaleHttpsUrl(dnsName: string): string | null {
  const host = dnsName.trim().replace(/\.$/, '').replace(/^https?:\/\//i, '')
  if (!host || !host.includes('.')) return null
  return `https://${host}`
}

export function readTailscaleStatus(text: string): { url: string | null; error: string | null } {
  const parsed = parseJson(text)
  if (!parsed || typeof parsed !== 'object') return { url: null, error: TAILSCALE_OFFLINE }
  const body = parsed as { BackendState?: unknown; Self?: { DNSName?: unknown; Online?: unknown } }
  const state = typeof body.BackendState === 'string' ? body.BackendState : ''
  if (state !== 'Running' || body.Self?.Online === false) return { url: null, error: TAILSCALE_OFFLINE }
  const dns = typeof body.Self?.DNSName === 'string' ? body.Self.DNSName : ''
  const url = tailscaleHttpsUrl(dns)
  if (!url) return { url: null, error: TAILSCALE_MAGICDNS }
  return { url, error: null }
}

export function serveStartArgs(port: number): string[] {
  return ['serve', '--bg', `http://127.0.0.1:${port}`]
}

export function mapServeFailure(output: string, missing: boolean): string {
  if (missing) return TAILSCALE_MISSING
  const text = output.toLowerCase()
  if (text.includes('magicdns') || text.includes('tailscale dns')) return TAILSCALE_MAGICDNS
  if (
    text.includes('https certificate') ||
    text.includes('enable https') ||
    text.includes('https is not enabled') ||
    (text.includes('https') && text.includes('certificate'))
  ) {
    return TAILSCALE_HTTPS
  }
  const line = output
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
    .pop()
  return line || 'Tailscale Serve did not start.'
}

interface ServeSite {
  httpsPort: number
  ourPaths: string[]
  foreign: boolean
}

export function serveStopCommands(statusText: string, localPort: number): string[][] {
  const parsed = parseJson(statusText)
  if (!parsed || typeof parsed !== 'object') return []
  const body = parsed as { Web?: unknown; TCP?: unknown; Services?: unknown }
  const sites = readSites(body.Web, localPort)
  const outside = hasOutsideServe(body)
  const ourCount = sites.reduce((sum, site) => sum + site.ourPaths.length, 0)
  if (ourCount === 0) return []
  if (!outside && sites.every((site) => !site.foreign)) return [['serve', 'off']]

  const foreignPorts = new Set(sites.filter((site) => site.foreign).map((site) => site.httpsPort))
  const commands: string[][] = []
  const cleared = new Set<number>()
  for (const site of sites) {
    if (site.ourPaths.length === 0) continue
    if (site.foreign || foreignPorts.has(site.httpsPort)) {
      for (const path of site.ourPaths) {
        commands.push(['serve', `--https=${site.httpsPort}`, `--set-path=${path}`, 'off'])
      }
      continue
    }
    if (cleared.has(site.httpsPort)) continue
    cleared.add(site.httpsPort)
    commands.push(['serve', `--https=${site.httpsPort}`, 'off'])
  }
  return commands
}

export function servePublishesLocalPort(statusText: string, localPort: number): boolean {
  return serveStopCommands(statusText, localPort).length > 0
}

function parseJson(text: string): unknown {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    return JSON.parse(text.slice(start, end + 1)) as unknown
  } catch {
    return null
  }
}

function httpsPortOf(hostPort: string): number {
  const index = hostPort.lastIndexOf(':')
  if (index < 0) return 443
  const port = Number(hostPort.slice(index + 1))
  return Number.isInteger(port) && port > 0 ? port : 443
}

function localProxyPort(proxy: string): number | null {
  try {
    const url = new URL(proxy)
    if (url.protocol !== 'http:') return null
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') return null
    const port = url.port ? Number(url.port) : 80
    return Number.isInteger(port) ? port : null
  } catch {
    return null
  }
}

function readSites(web: unknown, localPort: number): ServeSite[] {
  if (!web || typeof web !== 'object') return []
  const sites: ServeSite[] = []
  for (const [hostPort, site] of Object.entries(web as Record<string, unknown>)) {
    const httpsPort = httpsPortOf(hostPort)
    const handlers = site && typeof site === 'object' ? (site as { Handlers?: unknown }).Handlers : null
    if (!handlers || typeof handlers !== 'object') {
      sites.push({ httpsPort, ourPaths: [], foreign: true })
      continue
    }
    const ourPaths: string[] = []
    let foreign = false
    const entries = Object.entries(handlers as Record<string, unknown>)
    if (entries.length === 0) foreign = true
    for (const [path, handler] of entries) {
      const proxy = handler && typeof handler === 'object' ? (handler as { Proxy?: unknown }).Proxy : null
      if (typeof proxy === 'string' && localProxyPort(proxy) === localPort) {
        ourPaths.push(path.startsWith('/') ? path : `/${path}`)
      } else {
        foreign = true
      }
    }
    sites.push({ httpsPort, ourPaths, foreign })
  }
  return sites
}

function hasOutsideServe(body: { TCP?: unknown; Services?: unknown }): boolean {
  if (body.Services && typeof body.Services === 'object' && Object.keys(body.Services).length > 0) {
    return true
  }
  if (!body.TCP || typeof body.TCP !== 'object') return false
  return Object.values(body.TCP as Record<string, unknown>).some((handler) => {
    if (!handler || typeof handler !== 'object') return false
    const forward = (handler as { TCPForward?: unknown }).TCPForward
    return typeof forward === 'string' && forward.trim() !== ''
  })
}
