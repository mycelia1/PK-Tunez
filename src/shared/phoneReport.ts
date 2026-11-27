/** A phone download failure saved for the home server log. */

export interface PhoneReport {
  fileName: string
  createdAt: number
  title: string
  body: string
}

export function reportTitle(body: string): string {
  const line = body
    .split(/\r?\n/)
    .map((item) => item.trim())
    .find(Boolean)
  const title = line || 'Phone download'
  return title.length > 80 ? `${title.slice(0, 79)}…` : title
}

/** Text file body for a phone debug report. */
export function formatPhoneReport(at: number, body: string): string {
  const text = body.trim()
  return [
    'PK-Tunez phone report',
    `Saved: ${new Date(at).toISOString()}`,
    `Title: ${reportTitle(text)}`,
    '',
    '--- report ---',
    '',
    text,
    ''
  ].join('\n')
}

export function parsePhoneReport(fileName: string, text: string): PhoneReport | null {
  const saved = text.match(/^Saved: (.+)$/m)
  const title = text.match(/^Title: (.+)$/m)
  const parts = text.split('--- report ---')
  if (!saved || parts.length < 2) return null
  const createdAt = Date.parse(saved[1].trim())
  if (!Number.isFinite(createdAt)) return null
  return {
    fileName,
    createdAt,
    title: title?.[1]?.trim() || 'Phone download',
    body: parts.slice(1).join('--- report ---').trim()
  }
}
