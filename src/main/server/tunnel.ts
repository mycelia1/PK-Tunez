import { spawn, type ChildProcess } from 'child_process'
import { getCloudflaredPath, getSpawnEnv } from '../binPaths'
import { lastingTunnelUrl, TUNNEL_BROKEN_MESSAGE, tunnelAfterClose } from './tunnelRetry'

const RETRY_DELAY_MS = 3000
const MISSING_MESSAGE =
  'cloudflared is not installed. Run the binary bundle script, or install cloudflared.'

export interface TunnelState {
  url: string | null
  error: string | null
  /** The temporary public link died. The user must make a new one and pair again. */
  broken: boolean
}

let child: ChildProcess | null = null
let state: TunnelState = { url: null, error: null, broken: false }
let generation = 0
let attempts = 0

export function getTunnelState(): TunnelState {
  return state
}

export function stopTunnel(): void {
  generation += 1
  const current = child
  child = null
  state = { url: null, error: null, broken: false }
  if (!current) return
  try {
    current.kill()
  } catch {
    // The process is already gone.
  }
}

/**
 * Open a Cloudflare tunnel to the local sync server.
 * An empty token gets a temporary trycloudflare.com address.
 * A token uses the saved host name, which stays the same across restarts.
 */
export function startTunnel(
  port: number,
  token: string,
  hostname: string,
  options?: { keepAttempts?: boolean }
): void {
  stopTunnel()
  if (!options?.keepAttempts) attempts = 0
  const command = getCloudflaredPath()
  if (!command) {
    state = { url: null, error: MISSING_MESSAGE, broken: false }
    return
  }

  const namedUrl = lastingTunnelUrl(token, hostname)
  if (token.trim() && !namedUrl) {
    state = {
      url: null,
      error: 'Set the tunnel host name for this Cloudflare token.',
      broken: false
    }
    return
  }

  const args = namedUrl
    ? ['tunnel', '--no-autoupdate', 'run', '--token', token.trim()]
    : ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`]

  const mine = generation
  try {
    child = spawn(command, args, {
      windowsHide: true,
      env: getSpawnEnv(),
      stdio: ['ignore', 'pipe', 'pipe']
    })
  } catch (error) {
    state = {
      url: null,
      error: error instanceof Error ? error.message : 'cloudflared did not start.',
      broken: false
    }
    child = null
    return
  }

  let announced = false
  if (namedUrl) {
    announced = true
    state = { url: namedUrl, error: null, broken: false }
  }

  const onText = (chunk: Buffer): void => {
    if (mine !== generation || namedUrl) return
    const match = chunk.toString('utf8').match(/https:\/\/[-a-z0-9]+\.trycloudflare\.com/i)
    if (!match) return
    attempts = 0
    announced = true
    state = { url: match[0], error: null, broken: false }
  }
  child.stdout?.on('data', onText)
  child.stderr?.on('data', onText)

  let missing = false
  child.once('error', (error) => {
    if (mine !== generation) return
    missing = (error as NodeJS.ErrnoException).code === 'ENOENT'
    state = { url: null, error: missing ? MISSING_MESSAGE : error.message, broken: false }
  })
  child.once('close', (code) => {
    if (mine !== generation) return
    child = null
    const step = tunnelAfterClose({
      hadPublicUrl: announced,
      quick: !namedUrl,
      code,
      attempts,
      missing
    })
    if (step === 'missing') {
      state = { url: null, error: MISSING_MESSAGE, broken: false }
      return
    }
    if (step === 'prompt') {
      state = { url: null, error: TUNNEL_BROKEN_MESSAGE, broken: true }
      return
    }
    if (step === 'retry') {
      attempts += 1
      state = { url: namedUrl, error: 'Reconnecting the tunnel...', broken: false }
      const ticket = generation
      setTimeout(() => {
        if (generation !== ticket) return
        startTunnel(port, token, hostname, { keepAttempts: true })
      }, RETRY_DELAY_MS)
      return
    }
    state = {
      url: namedUrl,
      error: `cloudflared stopped (code ${code ?? 'unknown'}).`,
      broken: false
    }
  })
}
