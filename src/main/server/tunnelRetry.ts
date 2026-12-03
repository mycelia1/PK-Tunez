/** Windows libuv reports a missing program as exit code -4058. */
export const TUNNEL_MISSING_CODE = -4058

export const TUNNEL_RETRY_LIMIT = 5

export const TUNNEL_BROKEN_MESSAGE =
  'The public link stopped. Generate a new link, then pair the phone again.'

/** The public address for a named tunnel. An empty token uses a temporary link instead. */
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

/** A temporary link that already reached the phone must not be replaced in silence. */
export function tunnelAfterClose(input: {
  hadPublicUrl: boolean
  quick: boolean
  code: number | null
  attempts: number
  missing: boolean
}): 'missing' | 'prompt' | 'retry' | 'stop' {
  if (input.missing || input.code === TUNNEL_MISSING_CODE) return 'missing'
  if (input.quick && input.hadPublicUrl) return 'prompt'
  return nextTunnelStep(input)
}
