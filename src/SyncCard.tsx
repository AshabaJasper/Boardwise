import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  CloudAlert,
  CloudCheck,
  CloudOff,
  CloudUpload,
  Copy,
  Eye,
  EyeOff,
  Link2,
  LockKeyhole,
  MonitorSmartphone,
  QrCode,
  RefreshCw,
  Unlink,
  X,
} from 'lucide-react'
import QRCode from 'qrcode'
import { phone } from './PhoneInstall'
import { useSync } from './useSync'
import './sync-card.css'

const states = {
  off: ['Off', CloudOff],
  busy: ['Syncing…', CloudUpload],
  synced: ['Synced', CloudCheck],
  offline: ['Offline', CloudOff],
  error: ['Check sync', CloudAlert],
} as const

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState('')
  async function copy() {
    try {
      await window.bw.copy(code)
      setCopied('Copied')
    } catch {
      setCopied('Enter the code shown on the laptop instead.')
    }
  }
  return (
    <>
      <button type="button" onClick={copy}>
        {copied === 'Copied' ? <Check /> : <Copy />} {copied === 'Copied' ? 'Copied' : 'Copy code'}
      </button>
      {copied && copied !== 'Copied' && <small role="alert">{copied}</small>}
    </>
  )
}

function PairPhone({ code, done }: { code: string; done: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const url = 'https://ashabajasper.github.io/Boardwise/#pair=' + encodeURIComponent(code)
    QRCode.toCanvas(canvas.current!, url, { scale: 6, margin: 4 }).catch(() => setFailed(true))
  }, [code])
  useEffect(() => {
    const hide = () => {
      if (document.hidden) done()
    }
    const timer = window.setTimeout(done, 120_000)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [done])
  return (
    <>
      <strong className="sync-private">
        <LockKeyhole /> Keep this private. It gives access to your progress.
      </strong>
      {!failed && (
        <>
          <canvas ref={canvas} role="img" aria-label="Private pairing QR code" />
          <p>
            Scan with your phone’s camera and tap <b>Connect</b>.
          </p>
        </>
      )}
      <div className="sync-key">
        <p>
          Already installed? Open the app and choose <b>Settings → Link this device</b> to enter this code.
        </p>
        <code>{code.match(/.{1,4}/g)?.join(' ')}</code>
        <CopyCode code={code} />
      </div>
      <button className="primary" onClick={done}>
        Done
      </button>
    </>
  )
}

function Connect({ onClose }: { onClose: () => void }) {
  const sync = useSync()
  const [entry, setEntry] = useState('')
  const [reveal, setReveal] = useState(false)
  const code = sync.incoming || entry.toUpperCase().replace(/[\s-]/g, '')
  const busy = sync.status === 'busy'
  if (sync.code && sync.status !== 'off') {
    return (
      <>
        <p>This device is already linked. To switch, turn off sync in Settings first.</p>
        <button onClick={onClose}>Close</button>
      </>
    )
  }
  return (
    <form
      className="sync-link"
      onSubmit={(e) => {
        e.preventDefault()
        if (!busy && code.length === 32) sync.connect(code)
      }}
    >
      {sync.incoming ? (
        <strong className="sync-private">
          <LockKeyhole /> Only connect if you scanned your own laptop.
        </strong>
      ) : (
        <>
          <p>
            On your laptop, open <b>Settings → Sync progress</b>. Enable sync, then choose <b>Pair a phone</b>
            .
          </p>
          <div className="sync-entry">
            <label>
              Private code
              <input
                type={reveal ? 'text' : 'password'}
                value={entry}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Enter or paste 32 characters"
                disabled={busy}
                onChange={(e) => setEntry(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="link"
              aria-label={reveal ? 'Hide code' : 'Show code'}
              onClick={() => setReveal(!reveal)}
            >
              {reveal ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {!!entry && code.length !== 32 && <small>{code.length} of 32 characters</small>}
        </>
      )}
      <p>
        Both devices share recent finished games, owl retries and learning progress through an encrypted save.
        Live games, notes and settings stay here.
      </p>
      {sync.error && <p role="alert">{sync.error}</p>}
      <button className="primary" disabled={busy || code.length !== 32}>
        <Link2 /> {busy ? 'Connecting…' : 'Connect'}
      </button>
      {sync.incoming && phone && !matchMedia('(display-mode: standalone)').matches && (
        <details>
          <summary>Using the Home Screen app?</summary>
          <div className="sync-key">
            <p>
              Copy the private code. Open Boardwise from its icon and paste it under <b>Link this device</b>.
            </p>
            <CopyCode code={sync.incoming} />
          </div>
        </details>
      )}
    </form>
  )
}

type DialogProps = { onClose: () => void; pair?: boolean }

export function SyncDialog({ onClose, pair = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return createPortal(
    <dialog ref={ref} className="sync-dialog" onCancel={onClose} aria-label="Sync progress">
      <SyncCard onClose={onClose} pair={pair} />
    </dialog>,
    document.body,
  )
}

export function LinkDevice({ compact = false }: { compact?: boolean }) {
  const [link, open] = useState(false)
  const sync = useSync()
  if (sync.incoming || sync.hasKey || (sync.code && sync.status !== 'off')) return null
  return (
    <>
      <button className={compact ? 'link' : 'primary'} onClick={() => open(true)}>
        <Link2 /> Link this device
      </button>
      {link && (
        <SyncDialog
          onClose={() => {
            sync.dismiss()
            open(false)
          }}
        />
      )}
    </>
  )
}

export function SyncCard({ onClose, pair = false }: Partial<DialogProps>) {
  const sync = useSync()
  const title = useId()
  const [pairing, setPairing] = useState(false)
  const closePairing = useCallback(() => setPairing(false), [])
  const [confirm, setConfirm] = useState(false)
  const [status, Icon] = states[sync.status]
  const active = sync.status !== 'off' && !!sync.code
  if (onClose) {
    return (
      <section className="sync-panel" aria-labelledby={title}>
        <div className="sync-top">
          <h2 id={title}>
            <MonitorSmartphone /> {pair ? 'Pair a phone' : 'Sync progress'}
          </h2>
          <button className="link" aria-label="Close sync" onClick={onClose}>
            <X />
          </button>
        </div>
        {pair && active ? <PairPhone code={sync.code} done={onClose} /> : <Connect onClose={onClose} />}
      </section>
    )
  }
  return (
    <section className="sync-panel" aria-labelledby={title}>
      <div className="sync-top">
        <h2 id={title}>
          <MonitorSmartphone /> Sync progress
        </h2>
        <span role="status" data-state={sync.status}>
          <Icon /> {status}
        </span>
      </div>
      {sync.error && <p role="alert">{sync.error}</p>}
      {active ? (
        <>
          <p>
            {sync.status === 'offline'
              ? 'Keep practising. Changes sync when you reconnect.'
              : sync.last
                ? 'Last synced ' +
                  new Date(sync.last).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                : 'Syncing your learning progress.'}
          </p>
          {confirm ? (
            <div className="sync-key">
              <p>Turn off sync here? Your progress stays on both devices. Other devices stay linked.</p>
              <div className="row">
                <button
                  className="danger"
                  onClick={() => {
                    setConfirm(false)
                    sync.disconnect()
                  }}
                >
                  Turn off here
                </button>
                <button onClick={() => setConfirm(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <div className="row">
              {!phone && (
                <button className="primary" onClick={() => setPairing(true)}>
                  <QrCode /> Pair a phone
                </button>
              )}
              <button disabled={sync.status === 'busy'} onClick={sync.retry}>
                <RefreshCw /> Sync now
              </button>
              <button className="link" onClick={() => setConfirm(true)}>
                <Unlink /> Turn off sync
              </button>
            </div>
          )}
          {pairing && <SyncDialog pair onClose={closePairing} />}
        </>
      ) : (
        <>
          <p>Pair your devices to sync finished games, owl retries and learning progress.</p>
          {sync.hasKey ? (
            <button className="primary" onClick={sync.enable} disabled={sync.status === 'busy'}>
              <CloudUpload /> Enable sync
            </button>
          ) : (
            <LinkDevice />
          )}
        </>
      )}
      <details>
        <summary>What syncs?</summary>
        <p>Lessons, bookmarks and attempts sync along with your puzzle, Think Ahead and challenge results.</p>
        <p>
          Up to 100 recent finished games sync, including moves, results and clocks. Review a game or retry
          the same mistake on Today.
        </p>
        <p>
          Live games, private study notes and settings stay on this device. Older games remain in your local
          history.
        </p>
      </details>
    </section>
  )
}
