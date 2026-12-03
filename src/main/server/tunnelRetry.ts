/** Windows libuv reports a missing program as exit code -4058. */
export const TUNNEL_MISSING_CODE = -4058

export const TUNNEL_RETRY_LIMIT = 5

export const TUNNEL_SETUP_MESSAGE =
  'Set a Cloudflare tunnel token and host name. That address stays the same when PK-Tunez restarts.'

/** The public address for a named tunnel. A missing token or host name has no address. */
export function lastingTunnelUrl(token: string, hostname: string): string | null {
  const host = hostname
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
  if (!token.trim() || !host) return null
  return `https://${host}`
}

export function nextTunnelStep(input: {
  code: number | null
  attempts: number
  missing: boolean
}): 'missing' | 'retry' | 'stop' {
  if (input.missing || input.code === TUNNEL_MISSING_CODE) return 'missing'
  if (input.attempts >= TUNNEL_RETRY_LIMIT) return 'stop'
  return 'retry'
}
