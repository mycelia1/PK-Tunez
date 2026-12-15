import { homeLanUrls, isHomeLanUrl } from './homeLan'

export const LAN_PROBE_MS = 1000

export type RouteChoice = 'lan' | 'remote'

export interface StoredRoute {
  choice: RouteChoice
  base: string
}

export interface ProbeHit {
  winner: string | null
  lan: string[]
  remote: string
}

export type ProbeFetchInit = RequestInit & { headers: Record<string, string> }

export type ProbeFetch = (url: string, init: ProbeFetchInit) => Promise<{ ok: boolean; json: () => Promise<unknown> }>

function strip(value: string): string {
  return value.trim().replace(/\/$/, '')
}

export function isPkHealth(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false
  return (body as { name?: unknown }).name === 'pk-tunez'
}

export function readEndpointFields(body: unknown): { lan: string[]; remote: string } {
  if (!body || typeof body !== 'object') return { lan: [], remote: '' }
  const record = body as { lan?: unknown; remote?: unknown }
  const lan = Array.isArray(record.lan) ? record.lan.filter((item): item is string => typeof item === 'string') : []
  const remote = typeof record.remote === 'string' ? record.remote.trim() : ''
  return { lan: homeLanUrls(lan), remote }
}

export function endpointsAfterPair(
  typed: string,
  reported: { lan: string[]; remote: string }
): { lan: string[]; remote: string } {
  const lan = reported.lan.length > 0 ? reported.lan : homeLanUrls([typed])
  const remote = reported.remote || (typed.trim() && !isHomeLanUrl(typed) ? strip(typed) : '')
  return { lan, remote }
}

export function routeAfterProbe(input: { winner: string | null; remote: string; typed: string }): StoredRoute | null {
  if (input.winner) return { choice: 'lan', base: strip(input.winner) }
  const remote = input.remote.trim()
  if (remote) return { choice: 'remote', base: strip(remote) }
  const typed = input.typed.trim()
  if (typed && !isHomeLanUrl(typed)) return { choice: 'remote', base: strip(typed) }
  return null
}

/** A saved choice skips the LAN probe until the app becomes active again. */
export function resolveRoute(input: {
  cached: StoredRoute | null
  allowProbe: boolean
  winner: string | null
  remote: string
  typed: string
}): { route: StoredRoute | null; probed: boolean } {
  if (input.cached && !input.allowProbe) {
    return { route: input.cached, probed: false }
  }
  return {
    route: routeAfterProbe({ winner: input.winner, remote: input.remote, typed: input.typed }),
    probed: true
  }
}

export async function probeLan(input: {
  urls: string[]
  token: string
  timeoutMs: number
  fetchImpl: ProbeFetch
}): Promise<ProbeHit> {
  const urls = homeLanUrls(input.urls)
  if (!input.token.trim() || urls.length === 0) return { winner: null, lan: [], remote: '' }

  const controllers = urls.map(() => new AbortController())
  return new Promise((resolve) => {
    let pending = urls.length
    let settled = false
    const finish = (hit: ProbeHit): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      for (const controller of controllers) controller.abort()
      resolve(hit)
    }
    const timer = setTimeout(() => finish({ winner: null, lan: [], remote: '' }), input.timeoutMs)

    urls.forEach((url, index) => {
      void readHealth(url, input.token, controllers[index]!.signal, input.fetchImpl)
        .then((hit) => {
          if (settled) return
          if (hit) {
            finish({ winner: url, lan: hit.lan, remote: hit.remote })
            return
          }
          pending -= 1
          if (pending === 0) finish({ winner: null, lan: [], remote: '' })
        })
        .catch(() => {
          if (settled) return
          pending -= 1
          if (pending === 0) finish({ winner: null, lan: [], remote: '' })
        })
    })
  })
}

async function readHealth(
  url: string,
  token: string,
  signal: AbortSignal,
  fetchImpl: ProbeFetch
): Promise<{ lan: string[]; remote: string } | null> {
  const response = await fetchImpl(`${strip(url)}/api/v1/health`, {
    headers: { authorization: `Bearer ${token}` },
    signal: signal as NonNullable<RequestInit['signal']>
  })
  if (!response.ok) return null
  const body = await response.json()
  if (!isPkHealth(body)) return null
  return readEndpointFields(body)
}
