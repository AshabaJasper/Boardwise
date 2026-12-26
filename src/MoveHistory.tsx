import { memo, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Move } from 'chess.js'
import { ChevronDown, ChevronLeft, ChevronRight, History, SkipBack, SkipForward } from 'lucide-react'
import Language from './Language'
import { pieceNames } from './academy'
import './move-history.css'

type Props = {
  history: Move[]
  cursor: number
  seek: (i: number) => void
  review: boolean
  explain: boolean
  onPart?: (part?: import('./Language').Part) => void
  repeated?: boolean
}

const RecordList = memo(function RecordList({
  history,
  cursor,
  seek,
}: Pick<Props, 'history' | 'cursor' | 'seek'>) {
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = list.current
    if (!box) return
    const current = box.querySelector<HTMLElement>('[aria-current="true"]')
    if (!current) {
      box.scrollTop = 0
      return
    }
    const top = current.offsetTop
    const bottom = top + current.offsetHeight
    if (top < box.scrollTop) box.scrollTop = top
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight
  }, [cursor, history])
  return (
    <div ref={list} className="moveline" aria-label="Played moves" role="group">
      {history.map((m, i) => {
        const name =
          (m.color === 'w' ? 'White ' : 'Black ') + pieceNames[m.piece] + ' ' + m.from + ' to ' + m.to
        const number = m.before.split(' ')[5]
        return (
          <button
            key={i}
            type="button"
            aria-current={i === cursor - 1}
            onClick={() => seek(i + 1)}
            data-side={m.color}
            title={name}
            aria-label={number + '. ' + m.san + ' · ' + name}
          >
            {m.color === 'w' || i === 0 ? (
              <small>
                {number}
                {m.color === 'w' ? '.' : '…'}
              </small>
            ) : null}
            <img alt="" src={'./' + m.color + m.piece + '.svg'} />
            {m.san}
          </button>
        )
      })}
    </div>
  )
})

export function MoveHistory({ history, cursor, seek, review, explain, onPart, repeated }: Props) {
  const [open, toggle] = useState(review)
  const controls = useId()
  const last = history[cursor - 1]
  return (
    <section className="moves replay-controls" aria-label="Replay moves">
      <div className="replay-bar">
        <button type="button" aria-label="Start" title="Starting position" onClick={() => seek(0)}>
          <SkipBack />
        </button>
        <button
          type="button"
          aria-label="Previous move"
          title="Previous move"
          disabled={!cursor}
          onClick={() => seek(cursor - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          className="history-toggle"
          aria-label="History"
          aria-expanded={open}
          aria-controls={controls}
          onClick={() => {
            if (open) onPart?.(undefined)
            toggle(!open)
          }}
        >
          <History />
          <span>History</span>
          <ChevronDown />
        </button>
        <button
          type="button"
          aria-label="Next move"
          title="Next move"
          disabled={cursor === history.length}
          onClick={() => seek(cursor + 1)}
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          aria-label="Latest"
          title="Latest position"
          onClick={() => seek(history.length)}
        >
          <SkipForward />
        </button>
      </div>
      <div id={controls} hidden={!open}>
        {open && (
          <>
            <RecordList history={history} cursor={cursor} seek={seek} />
            {explain && last && (
              <div className="read-last">
                <Language lessonId="" move={last.lan} fen={last.before} onPart={onPart} repeated={repeated} />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
