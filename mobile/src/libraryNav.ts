export function randomDownloadLabel(input: { folderPath: string; searchActive: boolean }): string {
  if (input.folderPath.trim()) return 'Download random track from this folder'
  if (input.searchActive) return 'Download random track from these results'
  return 'Download random song'
}
