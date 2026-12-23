import type { FormEvent } from 'react'
import { useEffect } from 'react'
import type { AppSettings, UiTheme, YouTubeCookiesBrowser } from '../../../shared/types'
import { THEME_LABELS, UI_THEMES } from '../theme/themes'
import { useTheme } from '../theme/ThemeContext'
import { EbButton } from './EbButton'
import { ServerPanel } from './ServerPanel'
import { useEnterKey } from '../utils/useEnterKey'
import './PsiMenu.css'

interface PsiMenuProps {
  open: boolean
  settings: AppSettings
  onClose: () => void
  onChange: (partial: Partial<AppSettings>) => void
  onSave: () => void
  onSetDownloadFolder: () => void
  onSetArchiveFile: () => void
  onDownloadArchiveFile: () => void
  onCleanupFilenames: () => void
  onRestartTutorial: () => void
  /** When true, Enter does not save (e.g. spotlight tour is handling Enter). */
  suppressEnterSave?: boolean
}

const YOUTUBE_BROWSER_OPTIONS: { value: YouTubeCookiesBrowser; label: string }[] = [
  { value: 'firefox', label: 'Firefox (recommended)' },
  { value: 'chrome', label: 'Chrome' },
  { value: 'edge', label: 'Edge' }
]

export function PsiMenu({
  open,
  settings,
  onClose,
  onChange,
  onSave,
  onSetDownloadFolder,
  onSetArchiveFile,
  onDownloadArchiveFile,
  onCleanupFilenames,
  onRestartTutorial,
  suppressEnterSave = false
}: PsiMenuProps): JSX.Element | null {
  const { copy } = useTheme()
  useEnterKey(open && !suppressEnterSave, onSave)

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open) return null

  const platform = window.scdl.platform
  const cookieBrowserHelp =
    platform === 'win32'
      ? 'Firefox works best on Windows. Chrome and Edge lock their cookie database and usually fail with a “Could not copy cookie database” error, even when closed.'
      : platform === 'darwin'
        ? 'Firefox works best on macOS. Chromium browsers (Chrome, Edge, Brave) prompt for Keychain access and often fail to export cookies; Safari cookies aren’t supported.'
        : 'Firefox works best. Chromium browsers often lock their cookie database and fail to export cookies.'

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    onSave()
  }

  return (
    <div
      className="psi-menu__backdrop"
      role="presentation"
      onClick={onClose}
      onWheel={(event) => event.stopPropagation()}
    >
      <form
        className="psi-menu eb-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="psi-menu-title"
        data-tour="psi-menu"
        onClick={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <header className="psi-menu__header">
          <h2 id="psi-menu-title" className="eb-title psi-menu__title">
            {copy.psiMenuTitle}
          </h2>
          <EbButton type="button" className="eb-button eb-button--secondary" onClick={onClose}>
            Close
          </EbButton>
        </header>

        <div className="psi-menu__body">
          <div className="psi-menu__grid">
            <label className="psi-menu__field">
              <span className="eb-label">Theme</span>
              <select
                className="eb-input"
                value={settings.theme}
                onChange={(event) => onChange({ theme: event.target.value as UiTheme })}
              >
                {UI_THEMES.map((id) => (
                  <option key={id} value={id}>
                    {THEME_LABELS[id]}
                  </option>
                ))}
              </select>
              <small className="psi-menu__help">
                Live preview while this menu is open. Save to keep the theme. Forsyth uses the phone look.
                Drop DK64 art/SFX into <code>assets/themes/dk64/</code> and{' '}
                <code>src/renderer/src/assets/sfx/dk64/</code> — see <code>assets/themes/THEMES.md</code>.
              </small>
            </label>

            <div className="psi-menu__field">
              <span className="eb-label">Tutorial</span>
              <EbButton type="button" className="eb-button eb-button--secondary" onClick={onRestartTutorial}>
                Restart tutorial
              </EbButton>
              <small className="psi-menu__help">Replay the first-run spotlight tour of the main controls.</small>
            </div>

            <label className="psi-menu__field">
              <span className="eb-label">Download Folder</span>
              <div className="psi-menu__path-row">
                <input className="eb-input" value={settings.downloadDir} readOnly />
                <EbButton type="button" className="eb-button eb-button--secondary" onClick={onSetDownloadFolder}>
                  Set
                </EbButton>
              </div>
              <small className="psi-menu__help">Set picks a new download location.</small>
            </label>

            <div className="psi-menu__field">
              <span className="eb-label">YouTube file names</span>
              <EbButton type="button" className="eb-button eb-button--secondary" onClick={onCleanupFilenames}>
                Remove channel names
              </EbButton>
              <small className="psi-menu__help">
                New YouTube downloads use the song title only. This renames files you already have and
                updates the Backpack and mixes. It asks before it changes anything.
              </small>
            </div>

            <label className="psi-menu__field">
              <span className="eb-label">Global Archive File</span>
              <div className="psi-menu__path-row">
                <input className="eb-input" value={settings.archivePath} readOnly />
                <EbButton type="button" className="eb-button eb-button--secondary" onClick={onSetArchiveFile}>
                  Set
                </EbButton>
                <EbButton type="button" className="eb-button eb-button--secondary" onClick={onDownloadArchiveFile}>
                  Download
                </EbButton>
              </div>
              <small className="psi-menu__help">
                Text-based track ID archive. Set changes the file location. Download saves a copy (e.g. for a thumb
                drive).
              </small>
            </label>

            <label className="psi-menu__toggle">
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(event) => onChange({ soundEnabled: event.target.checked })}
              />
              <span>Enable retro sound effects</span>
              <small className="psi-menu__help">
                Session-complete jingles: EarthBound →{' '}
                <code>src/renderer/src/assets/sfx/session-complete/</code>; DK theme →{' '}
                <code>src/renderer/src/assets/sfx/dk64/session-complete/</code>
              </small>
            </label>

            <ServerPanel settings={settings} onChange={onChange} />

            <label className="psi-menu__toggle">
              <input
                type="checkbox"
                checked={settings.logsEnabled}
                onChange={(event) => onChange({ logsEnabled: event.target.checked })}
              />
              <span>Logs</span>
              <small className="psi-menu__help">
                Writes full download output to a text file per session under your PK-Tunez app data folder (logs/).
                Phone debug reports are saved in that same folder.
              </small>
            </label>
            <EbButton
              type="button"
              className="eb-button eb-button--secondary"
              onClick={() => void window.scdl.openLogsFolder()}
            >
              Open logs folder
            </EbButton>

            <label className="psi-menu__toggle">
              <input
                type="checkbox"
                checked={settings.limitTrackLength}
                onChange={(event) => onChange({ limitTrackLength: event.target.checked })}
              />
              <span>Limit track length (skip long mixes)</span>
              <small className="psi-menu__help">
                When on, skips tracks longer than {settings.maxTrackLengthMinutes} minutes. Turn off to allow full mixes.
              </small>
            </label>

            <label className="psi-menu__field">
              <span className="eb-label">Max Track Length (minutes)</span>
              <input
                className="eb-input"
                type="number"
                min={1}
                max={600}
                value={settings.maxTrackLengthMinutes}
                disabled={!settings.limitTrackLength}
                onChange={(event) =>
                  onChange({ maxTrackLengthMinutes: Math.max(1, Number(event.target.value) || 60) })
                }
              />
            </label>

            <label className="psi-menu__field">
              <span className="eb-label">Sleep Between Tracks (min / max sec)</span>
              <div className="psi-menu__path-row">
                <input
                  className="eb-input"
                  type="number"
                  min={0}
                  max={120}
                  value={settings.sleepIntervalSeconds}
                  onChange={(event) =>
                    onChange({ sleepIntervalSeconds: Math.max(0, Number(event.target.value) || 0) })
                  }
                />
                <input
                  className="eb-input"
                  type="number"
                  min={0}
                  max={120}
                  value={settings.maxSleepIntervalSeconds}
                  onChange={(event) =>
                    onChange({ maxSleepIntervalSeconds: Math.max(0, Number(event.target.value) || 0) })
                  }
                />
              </div>
              <small className="psi-menu__help">
                Randomized delay range for SoundCloud and YouTube downloads.
              </small>
            </label>

            <label className="psi-menu__field">
              <span className="eb-label">Sleep Between Requests (seconds)</span>
              <input
                className="eb-input"
                type="number"
                min={0}
                max={60}
                step={0.5}
                value={settings.sleepRequestsSeconds}
                onChange={(event) =>
                  onChange({ sleepRequestsSeconds: Math.max(0, Number(event.target.value) || 0) })
                }
              />
              <small className="psi-menu__help">
                Spaces out metadata/API requests. 0 disables. Helps SoundCloud throttling; also applies to YouTube.
              </small>
            </label>

            <label className="psi-menu__field">
              <span className="eb-label">Limit Download Rate</span>
              <input
                className="eb-input"
                value={settings.limitRate}
                onChange={(event) => onChange({ limitRate: event.target.value })}
                placeholder="e.g. 2M or 500K (blank = unlimited)"
              />
              <small className="psi-menu__help">
                Caps bandwidth per download (yt-dlp --limit-rate). Applies to SoundCloud and YouTube.
              </small>
            </label>

            <details className="psi-menu__section">
              <summary className="psi-menu__section-summary eb-label">SoundCloud settings</summary>
              <div className="psi-menu__section-body">
                <label className="psi-menu__field">
                  <span className="eb-label">Client ID</span>
                  <input
                    className="eb-input"
                    value={settings.clientId}
                    onChange={(event) => onChange({ clientId: event.target.value })}
                    placeholder="SoundCloud client_id"
                  />
                </label>

                <label className="psi-menu__field">
                  <span className="eb-label">Auth Token</span>
                  <input
                    className="eb-input"
                    value={settings.authToken}
                    onChange={(event) => onChange({ authToken: event.target.value })}
                    placeholder="Optional, for likes/private"
                    type="password"
                  />
                </label>

                <div className="psi-menu__help-block">
                  <strong className="eb-label">Throttle Protection</strong>
                  <p className="psi-menu__help">
                    Tuning to avoid SoundCloud throttling (HTTP 403/429). PK-Tunez downloads in chunks, pauses between
                    them, and automatically backs off and resumes (via the archive) when throttled.
                  </p>
                </div>

                <label className="psi-menu__field">
                  <span className="eb-label">Chunk Size (tracks per batch)</span>
                  <input
                    className="eb-input"
                    type="number"
                    min={0}
                    max={500}
                    value={settings.chunkSize}
                    onChange={(event) =>
                      onChange({ chunkSize: Math.max(0, Math.floor(Number(event.target.value) || 0)) })
                    }
                  />
                  <small className="psi-menu__help">Pause after this many downloads. 0 disables chunking.</small>
                </label>

                <label className="psi-menu__field">
                  <span className="eb-label">Chunk Cooldown (seconds)</span>
                  <input
                    className="eb-input"
                    type="number"
                    min={5}
                    max={3600}
                    value={settings.chunkCooldownSeconds}
                    onChange={(event) =>
                      onChange({ chunkCooldownSeconds: Math.max(5, Math.floor(Number(event.target.value) || 5)) })
                    }
                  />
                  <small className="psi-menu__help">How long to wait between chunks.</small>
                </label>

                <label className="psi-menu__field">
                  <span className="eb-label">Max Throttle Retries</span>
                  <input
                    className="eb-input"
                    type="number"
                    min={0}
                    max={20}
                    value={settings.maxThrottleRetries}
                    onChange={(event) =>
                      onChange({ maxThrottleRetries: Math.max(0, Math.floor(Number(event.target.value) || 0)) })
                    }
                  />
                  <small className="psi-menu__help">
                    Auto resume attempts after a 403/429, with exponential backoff (30s, 60s, 120s...).
                  </small>
                </label>

                <label className="psi-menu__toggle">
                  <input
                    type="checkbox"
                    checked={settings.impersonateTarget.trim().length > 0}
                    onChange={(event) => onChange({ impersonateTarget: event.target.checked ? 'chrome' : '' })}
                  />
                  <span>Browser impersonation (Chrome)</span>
                  <small className="psi-menu__help">
                    Mimics a real browser fingerprint (yt-dlp --impersonate). Requires curl_cffi — bundled in the
                    installed app; for dev runs <code className="psi-menu__inline-code">pip install curl_cffi</code>.
                  </small>
                </label>

                <div className="psi-menu__help-block">
                  <strong className="eb-label">Troubleshooting</strong>
                  <p className="psi-menu__help">
                    HTTP 403/429 on SoundCloud: throttling. PK-Tunez backs off and resumes automatically; you can also
                    lower the chunk size, raise the cooldown, or drop the auth token for public batches.
                  </p>
                  <p className="psi-menu__help">
                    HTTP 403 on YouTube, immediately after the metadata/thumbnail lines: not throttling. The player
                    client now needs a PO token, so retrying cannot help — set a different one under YouTube settings
                    below.
                  </p>
                  <p className="psi-menu__help">
                    Browser impersonation warning: optional. Install with{' '}
                    <code className="psi-menu__inline-code">pip install curl_cffi</code>. See{' '}
                    <a href="https://github.com/yt-dlp/yt-dlp#impersonation" target="_blank" rel="noreferrer">
                      yt-dlp impersonation docs
                    </a>
                    .
                  </p>
                </div>
              </div>
            </details>

            <details className="psi-menu__section">
              <summary className="psi-menu__section-summary eb-label">YouTube settings</summary>
              <div className="psi-menu__section-body">
                <label className="psi-menu__toggle">
                  <input
                    type="checkbox"
                    checked={settings.youtubeCookiesFromBrowser}
                    onChange={(event) => onChange({ youtubeCookiesFromBrowser: event.target.checked })}
                  />
                  <span>Use cookies from browser</span>
                  <small className="psi-menu__help">
                    Passes your logged-in YouTube session to yt-dlp for age-restricted, private, or similar videos.
                    Sign in to YouTube in the browser first, confirm the video plays there, then enable this.
                  </small>
                </label>

                <label className="psi-menu__field">
                  <span className="eb-label">Browser for cookies</span>
                  <select
                    className="eb-input"
                    value={settings.youtubeCookiesBrowser}
                    disabled={!settings.youtubeCookiesFromBrowser}
                    onChange={(event) =>
                      onChange({ youtubeCookiesBrowser: event.target.value as YouTubeCookiesBrowser })
                    }
                  >
                    {YOUTUBE_BROWSER_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <small className="psi-menu__help">
                    Pick the browser where you are signed in to YouTube. {cookieBrowserHelp}
                  </small>
                </label>

                <label className="psi-menu__field">
                  <span className="eb-label">Player client (advanced)</span>
                  <input
                    className="eb-input"
                    type="text"
                    value={settings.youtubePlayerClient}
                    placeholder="leave empty for automatic"
                    onChange={(event) => onChange({ youtubePlayerClient: event.target.value })}
                  />
                  <small className="psi-menu__help">
                    Only needed if YouTube downloads fail with{' '}
                    <code className="psi-menu__inline-code">HTTP 403</code> right after metadata is
                    written. YouTube periodically starts requiring a PO token on whichever client is
                    used by default, which breaks it permanently until a different one is picked. Try{' '}
                    <code className="psi-menu__inline-code">visionos</code>, then{' '}
                    <code className="psi-menu__inline-code">android</code>. Accepts any yt-dlp{' '}
                    <code className="psi-menu__inline-code">player_client</code> value, including a
                    comma-separated list such as{' '}
                    <code className="psi-menu__inline-code">default,visionos</code>. See the{' '}
                    <a
                      href="https://github.com/yt-dlp/yt-dlp/wiki/PO-Token-Guide"
                      target="_blank"
                      rel="noreferrer"
                    >
                      yt-dlp PO token guide
                    </a>
                    .
                  </small>
                </label>
              </div>
            </details>
          </div>
        </div>

        <footer className="psi-menu__footer">
          <EbButton type="submit" className="eb-button">
            {copy.psiMenuSave}
          </EbButton>
        </footer>
      </form>
    </div>
  )
}
