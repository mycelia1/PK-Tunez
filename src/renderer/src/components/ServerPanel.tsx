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
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  const retryTailscale = async (): Promise<void> => {
    setMessage('Opening the Tailscale address...')
    const next = await window.scdl.retryTailscale()
    setStatus(next)
    setMessage('')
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

      <small className="psi-menu__help">
        On this Wi-Fi the phone uses the network address. Away from home it uses the Tailscale
        address. Pair once. The phone needs the Tailscale app only when it is away.
      </small>
      {status?.lanUrls.length ? (
        <div className="psi-menu__tunnel-row">
          <p className="psi-menu__tunnel">On this network: {status.lanUrls.join(', ')}</p>
          <EbButton
            type="button"
            className="eb-button eb-button--secondary psi-menu__copy"
            title="Copy the network address"
            onClick={() => {
              const first = status.lanUrls[0]
              if (first) void copyLink(first)
            }}
          >
            Copy
          </EbButton>
        </div>
      ) : null}
      {status?.running && status.tailscaleUrl ? (
        <div className="psi-menu__tunnel-row">
          <p className="psi-menu__tunnel">Away from home: {status.tailscaleUrl}</p>
          <EbButton
            type="button"
            className="eb-button eb-button--secondary psi-menu__copy"
            title="Copy the Tailscale address"
            onClick={() => {
              if (status.tailscaleUrl) void copyLink(status.tailscaleUrl)
            }}
          >
            Copy
          </EbButton>
        </div>
      ) : null}
      {copyNotice ? (
        <span className="psi-menu__toast" role="status">
          {copyNotice}
        </span>
      ) : null}
      {status?.running && !status.tailscaleUrl && !status.tailscaleError ? (
        <p className="psi-menu__tunnel">Opening the Tailscale address...</p>
      ) : null}
      {status?.tailscaleError ? <p className="psi-menu__tunnel">{status.tailscaleError}</p> : null}
      {status?.running && status.tailscaleError ? (
        <EbButton type="button" className="eb-button eb-button--secondary" onClick={() => void retryTailscale()}>
          Try Tailscale again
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
