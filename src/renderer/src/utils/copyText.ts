export type CopyResult = 'copied' | 'failed'

export interface TextClipboard {
  writeText?: (value: string) => Promise<void>
}

/** Copy text with the browser Clipboard API. A missing or rejected API is a failure. */
export async function copyText(
  text: string,
  clipboard: TextClipboard | undefined
): Promise<CopyResult> {
  const writeText = clipboard?.writeText?.bind(clipboard)
  if (!writeText) return 'failed'
  try {
    await writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
