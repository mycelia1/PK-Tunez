import { useEffect, useRef, useState } from 'react'
import type { AppSettings } from '../../../shared/types'
import type { PairingTicket, ServerStatus } from '../../../shared/serverProtocol'
import { copyText, type TextClipboard } from '../utils/copyText'
import { EbButton } from './EbButton'

interface ServerPanelProps {
  settings: AppSettings
  onChange: (partial: Partial<AppSettings>) => void
}

export function ServerPanel({ settings, onChange }: ServerPanelProps): JSX.Element {
  const [status, setStatus] = useState<ServerStatus | null>(null)
  const [pairing, setPairing] = useState<PairingTicket | null>(null)
  const [message, setMessage] = useState('')
  const [copyNotice, setCopyNotice] = useState('')
  const toldBroken = useRef(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!status?.tunnelBroken) {
      toldBroken.current = false
      return
    }
    if (toldBroken.current) return
    toldBroken.current = true
    window.alert('The public link stopped. Generate a new link, then pair the phone again.')
  }, [status?.tunnelBroken])

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    }
  }, [])

  useEffect(() => {
    let stop = false
    const tick = (): void => {
      void window.scdl.getServerStatus().then((next) => {
        if (!stop) setStatus(next)
      })
    }
    tick()
    const timer = setInterval(tick, 3000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [])

  const createCode = async (): Promise<void> => {
    const result = await window.scdl.createPairing()
    if ('error' in result) {
      setPairing(null)
      setMessage(result.error)
      return
    }
    setPairing(result)
    setMessage('This code works for 10 minutes. The phone uses it once.')
  }

  const generateLink = async (): Promise<void> => {
    setMessage('Opening a new public link...')
    const next = await window.scdl.restartTunnel()
    setStatus(next)
    setMessage(next.tunnelUrl ? 'Pair the phone with this new address.' : 'Opening the tunnel...')
  }

  const revoke = async (id: string): Promise<void> => {
    const next = await window.scdl.revokeDevice(id)
    setStatus(next)
  }

  const showCopyNotice = (text: string): void => {
    setCopyNotice(text)
    if (copyTimer.current) clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopyNotice(''), 2000)
  }

  const copyLink = async (url: string): Promise<void> => {
    let clipboard: TextClipboard | undefined
    try {
      clipboard = navigator.clipboard
    } catch {
      clipboard = undefined
    }
    const result = await copyText(url, clipboard)
    showCopyNotice(result === 'copied' ? 'Copied.' : 'Copy failed.')
  }

  const runningText = status?.running ? `Running on port ${status.port}.` : 'Not running.'

  return (
    <section className="psi-menu__field">
      <span className="eb-label">Home server</span>
      <label className="psi-menu__toggle">
        <input
          type="checkbox"
          checked={settings.serverEnabled}
          onChange={(event) => onChange({ serverEnabled: event.target.checked })}
        />
        <span>Run the server while PK-Tunez is open</span>
      </label>
      <label className="psi-menu__field">
        <span className="eb-label">Port</span>
        <input
          className="eb-input"
          type="number"
          min={1}
          max={65535}
          value={settings.serverPort}
          onChange={(event) => onChange({ serverPort: Number(event.target.value) })}
        />
      </label>
      <small className="psi-menu__help">
        {runningText} Save PSI Settings to apply a change. Closing the window keeps the server on.
        Quit from the tray icon to stop it.
      </small>
      {status?.error ? <small className="psi-menu__help">{status.error}</small> : null}
      {status?.lanUrls.length ? (
        <small className="psi-menu__help">On this network: {status.lanUrls.join(', ')}</small>
      ) : null}

      <label className="psi-menu__toggle">
        <input
          type="checkbox"
          checked={settings.tunnelEnabled}
          onChange={(event) => {
            const enabled = event.target.checked
            onChange({ tunnelEnabled: enabled })
            if (enabled && !settings.tunnelEnabled) {
              window.alert(
                'Save PSI Settings. Then quit PK-Tunez from the tray icon and open it again. The public link appears after that restart.'
              )
            }
          }}
        />
        <span>Allow phones away from home (cloudflared)</span>
      </label>
      <label className="psi-menu__field">
        <span className="eb-label">Cloudflare tunnel token</span>
        <input
          className="eb-input"
          type="password"
          value={settings.tunnelToken}
          placeholder="empty = temporary address"
          autoComplete="off"
          onChange={(event) => onChange({ tunnelToken: event.target.value })}
        />
      </label>
      <label className="psi-menu__field">
        <span className="eb-label">Tunnel host name</span>
        <input
          className="eb-input"
          type="text"
          value={settings.tunnelHostname}
          placeholder="home.example.com"
          onChange={(event) => onChange({ tunnelHostname: event.target.value })}
        />
        <small className="psi-menu__help">
          Leave the token empty. PK-Tunez creates a temporary public address. When that address
          stops, generate a new one and pair the phone again. A token uses the host name you set
          in Cloudflare, and that address stays the same.
        </small>
      </label>
      {settings.tunnelEnabled && status?.tunnelUrl ? (
        <div className="psi-menu__tunnel-row">
          <p className="psi-menu__tunnel">Away from home: {status.tunnelUrl}</p>
          <EbButton
            type="button"
            className="eb-button eb-button--secondary psi-menu__copy"
            title="Copy the public link"
            onClick={() => {
              if (status.tunnelUrl) void copyLink(status.tunnelUrl)
            }}
          >
            Copy
          </EbButton>
          {copyNotice ? (
            <span className="psi-menu__toast" role="status">
              {copyNotice}
            </span>
          ) : null}
        </div>
      ) : null}
      {settings.tunnelEnabled && !status?.tunnelUrl && !status?.tunnelError ? (
        <p className="psi-menu__tunnel">Opening the tunnel...</p>
      ) : null}
      {status?.tunnelError ? <p className="psi-menu__tunnel">{status.tunnelError}</p> : null}

      {status?.tunnelBroken ? (
        <EbButton type="button" className="eb-button eb-button--secondary" onClick={() => void generateLink()}>
          Generate new link
        </EbButton>
      ) : null}

      <EbButton type="button" className="eb-button eb-button--secondary" onClick={() => void createCode()}>
        Create pairing code
      </EbButton>
      {message ? <small className="psi-menu__help">{message}</small> : null}
      {pairing ? (
        <div className="psi-menu__pair">
          <img src={pairing.qrDataUrl} alt="Pairing code" width={180} height={180} />
          <strong className="psi-menu__code">{pairing.code}</strong>
        </div>
      ) : null}

      {status && status.devices.length > 0 ? (
        <ul className="psi-menu__devices">
          {status.devices.map((device) => (
            <li key={device.id}>
              <span>{device.name}</span>
              <EbButton
                type="button"
                className="eb-button eb-button--secondary"
                onClick={() => void revoke(device.id)}
              >
                Remove
              </EbButton>
            </li>
          ))}
        </ul>
      ) : (
        <small className="psi-menu__help">No phone is paired yet.</small>
      )}
    </section>
  )
}
