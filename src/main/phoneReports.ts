import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { formatPhoneReport, parsePhoneReport, type PhoneReport } from '../shared/phoneReport'

export function writePhoneReport(dir: string, body: string, now = Date.now()): PhoneReport {
  mkdirSync(dir, { recursive: true })
  const fileName = `phone-${now}.log`
  const text = parsePhoneReport(fileName, body) ? body : formatPhoneReport(now, body)
  writeFileSync(join(dir, fileName), text, 'utf8')
  const parsed = parsePhoneReport(fileName, text)
  if (!parsed) throw new Error('Could not store the phone report.')
  return parsed
}

export function listPhoneReports(dir: string): PhoneReport[] {
  if (!dir.trim() || !existsSync(dir)) return []
  const reports: PhoneReport[] = []
  for (const name of readdirSync(dir)) {
    if (!name.startsWith('phone-') || !name.endsWith('.log')) continue
    try {
      const parsed = parsePhoneReport(name, readFileSync(join(dir, name), 'utf8'))
      if (parsed) reports.push(parsed)
    } catch {
      // Skip a damaged log. The other reports still load.
    }
  }
  return reports.sort((a, b) => b.createdAt - a.createdAt)
}
