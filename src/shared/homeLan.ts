/** Home Wi-Fi addresses. Tailscale CGNAT and link-local addresses are excluded. */

export interface PhoneEndpoints {
  lan: string[]
  remote: string | null
}

export function isHomeLanIp(ip: string): boolean {
  const parts = ip.split('.')
  if (parts.length !== 4) return false
  const numbers = parts.map((part) => Number(part))
  if (numbers.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false
  const a = numbers[0] ?? -1
  const b = numbers[1] ?? -1
  if (a === 10) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  return false
}

export function isHomeLanUrl(value: string): boolean {
  try {
    return isHomeLanIp(new URL(value).hostname)
  } catch {
    return false
  }
}

export function homeLanUrls(urls: string[]): string[] {
  const seen = new Set<string>()
  const kept: string[] = []
  for (const url of urls) {
    if (!isHomeLanUrl(url) || seen.has(url)) continue
    seen.add(url)
    kept.push(url)
  }
  return kept
}

export function publishEndpoints(input: PhoneEndpoints): PhoneEndpoints {
  const remote = input.remote?.trim() || null
  return { lan: homeLanUrls(input.lan), remote }
}
