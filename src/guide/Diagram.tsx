import { useId, useLayoutEffect, useRef } from 'react'
import type { Slide } from './topics'

// The target comes from the real control in the screenshot. Work in the same
// coordinate system at every display size, including when the picture is enlarged.
// Some pictures contain another important answer or a chess arrow next to
// the target. Pick a quieter side for the tutorial pointer in those cases.
const approach: Record<string, 'left' | 'right' | 'above' | 'below'> = {
  'home-start': 'above',
  'home-next': 'right',
  'home-warmup': 'right',
  'board-move': 'right',
  'play-pawn': 'right',
  'learn-spot': 'left',
  'learn-path': 'above',
  'learn-practise': 'above',
  'learn-hint': 'above',
  'puzzles-mate': 'left',
  'lab-reply': 'left',
  'study-watch': 'below',
  'arena-danger': 'left',
  'arena-exits': 'above',
  'lab-evaluate': 'right',
  'review-pgn': 'right',
  'play-undo': 'below',
  'play-opponent': 'above',
  'play-result': 'below',
  'play-rules': 'above',
  'lab-settings': 'below',
  'lab-predict': 'below',
  'arena-reply': 'below',
  'arena-next': 'below',
  'coach-question': 'right',
  'settings-backup': 'below',
}
function marker([left, top, width, height]: number[], image: string) {
  const x = left * 8,
    y = top * 4.5,
    w = width * 8,
    h = height * 4.5
  const cx = x + w / 2,
    cy = y + h / 2
  // Pick an open side, then curve in from the larger half of the picture.
  const side = approach[image]
  const vertical = side
    ? side === 'above' || side === 'below'
    : Math.max(y, 450 - y - h) > Math.max(x, 800 - x - w) * 0.74
  const sign = side
    ? side === 'above' || side === 'left'
      ? -1
      : 1
    : vertical
      ? cy > 225
        ? -1
        : 1
      : cx > 400
        ? -1
        : 1
  const bend = vertical ? (cx < 400 ? 1 : -1) : cy < 225 ? 1 : -1
  const edge = vertical ? (sign < 0 ? y : 450 - y - h) : sign < 0 ? x : 800 - x - w
  const dx = vertical ? cx : cx + sign * (w / 2 + 10)
  const dy = vertical ? cy + sign * (h / 2 + 10) : cy
  const len = Math.max(36, Math.min(image === 'home-start' ? 68 : 112, edge - 28))
  const arc = Math.min(88, len * 0.72)
  const tail = 'M' + len + ' ' + arc + ' C' + len * 0.92 + ' 9 ' + len * 0.5 + ' 0 10 0'
  const tx = vertical
    ? 'matrix(0 ' + sign + ' ' + bend + ' 0 ' + dx + ' ' + dy + ')'
    : 'matrix(' + sign + ' 0 0 ' + bend + ' ' + dx + ' ' + dy + ')'
  const pad = Math.max(0, Math.min(5, x - 4, y - 4, 800 - x - w - 4, 450 - y - h - 4))
  return {
    tail,
    tx,
    focus: { x: x - pad, y: y - pad, width: w + pad * 2, height: h + pad * 2, rx: Math.min(15, h * 0.25) },
  }
}

function Pointer({ slide }: { slide: Slide }) {
  const { tail, tx, focus } = marker(slide.rect, slide.image)
  const mask = useId()
  return (
    <svg className="vg-annotation" aria-hidden="true" viewBox="0 0 800 450">
      <defs>
        <mask id={mask}>
          <rect width="800" height="450" fill="white" />
          <rect {...focus} fill="black" />
        </mask>
      </defs>
      <rect width="800" height="450" mask={'url(#' + mask + ')'} fill="#04291f" opacity=".20" />
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <rect {...focus} stroke="#14382e" strokeWidth="9" />
        <rect {...focus} stroke="#ffcf4b" strokeWidth="5" />
        <g transform={tx} className="vg-pointer">
          <path d={tail} className="vg-stroke" pathLength="1" stroke="#092f26" strokeWidth="17" />
          <path d={tail} className="vg-stroke" pathLength="1" stroke="#ffcf4b" strokeWidth="9" />
          <path
            className="vg-point"
            d="M1 0 L33 -21 Q38 -23 35 -16 L30 0 L35 16 Q38 23 33 21 Z"
            fill="#ffcf4b"
            stroke="#092f26"
            strokeWidth="5"
          />
        </g>
      </g>
    </svg>
  )
}

export function Diagram({
  slide,
  zoom,
  onToggle,
  onNext,
  label,
}: {
  slide: Slide
  zoom: boolean
  onToggle: () => void
  onNext: () => void
  label: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [x, y, w, h] = slide.rect
  useLayoutEffect(() => {
    if (!zoom || !box.current) return
    const frame = box.current
    function centre() {
      frame.scrollLeft = (frame.scrollWidth * (x + w / 2)) / 100 - frame.clientWidth / 2
      frame.scrollTop = (frame.scrollHeight * (y + h / 2)) / 100 - frame.clientHeight / 2
    }
    centre()
    const observer = new ResizeObserver(centre)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [zoom, x, y, w, h])
  return (
    <div ref={box} className="vg-frame">
      <div className="vg-shot">
        <img
          src={'./guide/' + slide.image + '.webp'}
          alt={slide.title + ' — ' + slide.text}
          draggable={false}
          onClick={onToggle}
        />
        <Pointer slide={slide} />
        {!zoom && (
          <button
            className="vg-spot"
            type="button"
            aria-label={label}
            title={label}
            onClick={onNext}
            style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }}
          />
        )}
      </div>
    </div>
  )
}
