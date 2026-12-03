import { spawn, type ChildProcess } from 'child_process'
import { getCloudflaredPath, getSpawnEnv } from '../binPaths'
import { lastingTunnelUrl, nextTunnelStep, TUNNEL_SETUP_MESSAGE } from './tunnelRetry'

const RETRY_DELAY_MS = 3000
const MISSING_MESSAGE =
  'cloudflared is not installed. Run the binary bundle script, or install cloudflared.'

export interface TunnelState {
  url: string | null
  error: string | null
}

let child: ChildProcess | null = null
let state: TunnelState = { url: null, error: null }
let generation = 0
let attempts = 0

export function getTunnelState(): TunnelState {
  return state
}

export function stopTunnel(): void {
  generation += 1
  const current = child
  child = null
  state = { url: null, error: null }
  if (!current) return
  try {
    current.kill()
  } catch {
    // The process is already gone.
  }
}

/**
 * Open the named Cloudflare tunnel. The public address is the saved host name.
 * PK-Tunez does not create a temporary trycloudflare.com address.
 */
export function startTunnel(
  port: number,
  token: string,
  hostname: string,
  options?: { keepAttempts?: boolean }
): void {
  stopTunnel()
  if (!options?.keepAttempts) attempts = 0
  const url = lastingTunnelUrl(token, hostname)
  if (!url) {
    state = { url: null, error: TUNNEL_SETUP_MESSAGE }
    return
  }
  const command = getCloudflaredPath()
  if (!command) {
    state = { url: null, error: MISSING_MESSAGE }
    return
  }

  const args = ['tunnel', '--no-autoupdate', 'run', '--token', token.trim()]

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
      error: error instanceof Error ? error.message : 'cloudflared did not start.'
    }
    child = null
    return
  }

  state = { url, error: null }
  child.stdout?.resume()
  child.stderr?.resume()

  let missing = false
  child.once('error', (error) => {
    if (mine !== generation) return
    missing = (error as NodeJS.ErrnoException).code === 'ENOENT'
    state = { url: null, error: missing ? MISSING_MESSAGE : error.message }
  })
  child.once('close', (code) => {
    if (mine !== generation) return
    child = null
    const step = nextTunnelStep({ code, attempts, missing })
    if (step === 'missing') {
      state = { url: null, error: MISSING_MESSAGE }
      return
    }
    if (step === 'retry') {
      attempts += 1
      state = { url, error: 'Reconnecting the tunnel...' }
      const ticket = generation
      setTimeout(() => {
        if (generation !== ticket) return
        startTunnel(port, token, hostname, { keepAttempts: true })
      }, RETRY_DELAY_MS)
      return
    }
    state = {
      url,
      error: `cloudflared stopped (code ${code ?? 'unknown'}). Press Reconnect tunnel to try again.`
    }
  })
}
