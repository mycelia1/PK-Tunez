import { spawn } from 'child_process'
import { existsSync } from 'fs'
import {
  mapServeFailure,
  readTailscaleStatus,
  resolveTailscalePath,
  servePublishesLocalPort,
  serveStartArgs,
  serveStopCommands,
  TAILSCALE_MISSING,
  TAILSCALE_RETRY_MS,
  TAILSCALE_UNPUBLISHED
} from './tailscalePlan'

const COMMAND_TIMEOUT_MS = 10000

export interface TailscaleState {
  url: string | null
  error: string | null
}

interface CommandResult {
  code: number | null
  stdout: string
  stderr: string
  missing: boolean
}

let state: TailscaleState = { url: null, error: null }
let generation = 0
let activePort: number | null = null
let timer: ReturnType<typeof setTimeout> | null = null

export function getTailscaleState(): TailscaleState {
  return state
}

export function startTailscale(port: number): void {
  const mine = ++generation
  activePort = port
  clearTimer()
  state = { url: null, error: null }
  void attempt(port, mine)
}

export async function stopTailscale(): Promise<void> {
  const port = activePort
  generation += 1
  activePort = null
  clearTimer()
  state = { url: null, error: null }
  if (port == null) return
  await removeServe(port)
}

function clearTimer(): void {
  if (!timer) return
  clearTimeout(timer)
  timer = null
}

function schedule(port: number, mine: number): void {
  clearTimer()
  timer = setTimeout(() => {
    timer = null
    if (mine !== generation || activePort !== port) return
    void attempt(port, mine)
  }, TAILSCALE_RETRY_MS)
}

async function attempt(port: number, mine: number): Promise<void> {
  const command = resolveTailscalePath(process.platform, existsSync)
  const status = await run(command, ['status', '--json'])
  if (mine !== generation) return
  if (status.missing) {
    state = { url: null, error: TAILSCALE_MISSING }
    schedule(port, mine)
    return
  }
  const self = readTailscaleStatus(status.stdout)
  if (self.error || !self.url) {
    state = { url: null, error: self.error ?? TAILSCALE_MISSING }
    schedule(port, mine)
    return
  }

  const started = await run(command, serveStartArgs(port))
  if (mine !== generation) {
    if (activePort !== port) await removeServe(port)
    return
  }
  if (started.missing) {
    state = { url: null, error: TAILSCALE_MISSING }
    schedule(port, mine)
    return
  }
  if (started.code !== 0) {
    state = { url: null, error: mapServeFailure(`${started.stderr}\n${started.stdout}`, false) }
    schedule(port, mine)
    return
  }

  const published = await run(command, ['serve', 'status', '--json'])
  if (mine !== generation) {
    if (activePort !== port) await removeServe(port)
    return
  }
  if (!servePublishesLocalPort(published.stdout, port)) {
    const mapped = mapServeFailure(`${published.stderr}\n${published.stdout}`, false)
    state = {
      url: null,
      error: mapped === 'Tailscale Serve did not start.' ? TAILSCALE_UNPUBLISHED : mapped
    }
    schedule(port, mine)
    return
  }
  state = { url: self.url, error: null }
}

async function removeServe(port: number): Promise<void> {
  const command = resolveTailscalePath(process.platform, existsSync)
  const status = await run(command, ['serve', 'status', '--json'])
  if (status.missing) return
  for (const args of serveStopCommands(status.stdout, port)) {
    await run(command, args)
  }
}

function run(command: string, args: string[]): Promise<CommandResult> {
  return new Promise((resolve) => {
    let settled = false
    let timeout: ReturnType<typeof setTimeout> | null = null
    const finish = (result: CommandResult): void => {
      if (settled) return
      settled = true
      if (timeout) clearTimeout(timeout)
      resolve(result)
    }
    let child
    try {
      child = spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      const missing = (error as NodeJS.ErrnoException).code === 'ENOENT'
      finish({
        code: null,
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Tailscale did not start.',
        missing
      })
      return
    }
    let stdout = ''
    let stderr = ''
    child.stdout?.setEncoding('utf8')
    child.stderr?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      stdout += chunk
    })
    child.stderr?.on('data', (chunk: string) => {
      stderr += chunk
    })
    timeout = setTimeout(() => {
      child.kill()
      finish({ code: null, stdout, stderr: stderr || 'Tailscale did not answer.', missing: false })
    }, COMMAND_TIMEOUT_MS)
    child.once('error', (error) => {
      const missing = (error as NodeJS.ErrnoException).code === 'ENOENT'
      finish({ code: null, stdout, stderr: error.message, missing })
    })
    child.once('close', (code) => {
      finish({ code, stdout, stderr, missing: false })
    })
  })
}
