import { useState, useRef, useMemo, useEffect, useLayoutEffect, type ReactNode } from 'react'
import { Chess, SQUARES, type Square, type Move } from 'chess.js'
import {
  ArrowLeftRight,
  MoveUpRight,
  Crosshair,
  Keyboard,
  MessageCircle,
  PlayCircle,
  X,
  Flag,
  SlidersHorizontal,
  EyeOff,
} from 'lucide-react'
import { MoveHistory } from './MoveHistory'
import { boardLine, type BoardLine } from './boardLine'
import { useInlineOwl } from './InlineOwl'
import { cue } from './sound'
import { traceLine } from './trails'
import { illegal } from '../tutor.js'
import { useGuideOpen } from './guide/Help'
import { useDesk, locked } from './desk'
import { pieceNames, obstacle, replay } from './academy'
import { BoardArrows } from './BoardArrows'
import { boardRoutes, pinLeft } from './boardRoutes'
import { describeTurn, type MatchDisplay } from './turnDisplay'
import './board-visuals.css'
import './turn-display.css'

interface Props {
  title: string
  subtitle?: ReactNode
  fen: string
  moves?: string[]
  cursor?: number
  children?: ReactNode
  actions?: ReactNode
  toolbar?: ReactNode
  match?: MatchDisplay
  footer?: ReactNode
  flip?: boolean
  setup?: string
  frozen?: boolean
  locked?: boolean
  competitive?: boolean
  hideMoves?: boolean
  onMove?: (uci: string) => void
  onIllegal?: (uci: string, reason: string) => void
  onCursor?: (i: number) => void
  arrows?: string[]
  highlights?: string[]
  onArrows?: (arrows: string[]) => void
  onSelection?: (from: string) => void
  onInspect?: (active: boolean) => void
  onFlip?: (flipped: boolean) => void
  guide?: import('./FirstMove').Part
  guided?: boolean
  pins?: { square: string; number: number; state?: 'right' | 'again' }[]
  trail?: { squares: string[]; mood?: 'right' | 'again' | 'ready'; id?: string | number }
  onHoverSquare?: (sq: string) => void
  hoverSquare?: string
  choiceMode?: boolean
  panelView?: string
  inlineAsk?: boolean
  onDigit?: (n: number) => void
  optionSquares?: string[]
  filmStep?: number
  isLesson?: boolean
  lessonMove?: string
  retrySquare?: string
  onSquare?: (sq: string) => boolean
}
const reversedSquares = [...SQUARES].reverse()
function pieces(placement: string) {
  const map: Record<string, string> = {}
  placement
    .split(' ')[0]
    .split('/')
    .forEach((r, y) => {
      let x = 0
      for (const c of r) {
        if (/^[1-8]$/.test(c)) x += Number(c)
        else map['abcdefgh'[x++] + (8 - y)] = (c === c.toLowerCase() ? 'b' : 'w') + c.toLowerCase()
      }
    })
  return map
}
export function Diagram({ fen }: { fen: string }) {
  const board = pieces(fen)
  return (
    <div className="diagram" aria-label="Position viewed from White">
      <div className="squares">
        {SQUARES.map((s, i) => (
          <div key={s} className={'sq ' + ((i + (i >> 3)) % 2 ? 'dark' : '')}>
            {board[s] && <img src={'./' + board[s] + '.svg'} alt={s + ' ' + board[s]} />}
          </div>
        ))}
      </div>
    </div>
  )
}
export function Stage(props: Props) {
  const { p, ask, current, info } = useDesk()
  const {
    fen,
    moves = [],
    cursor = moves.length,
    children,
    flip = false,
    onMove,
    onIllegal,
    onSquare,
    arrows = [],
    onArrows,
    setup,
    highlights = [],
    frozen = false,
    onCursor,
  } = props
  const competitive = props.competitive || locked(p),
    assist = !competitive && !setup && !frozen
  const key = moves.join(' ')
  const previous = useRef<BoardLine | undefined>(undefined)
  const line = useMemo(() => boardLine(fen, moves, previous.current), [fen, key])
  useLayoutEffect(() => {
    previous.current = line
  }, [line])
  const { history } = line
  const [showing, watch] = useState<'before' | 'moving' | 'idle'>('idle')
  const watching = showing !== 'idle' && cursor > 0
  const board = useMemo(() => new Chess(history[cursor - 1]?.after ?? fen), [history, cursor, fen])
  const pos = board.fen(),
    last = frozen || setup ? undefined : history[cursor - 1]
  const diagram = frozen ? fen : watching && showing === 'before' ? history[cursor - 1]?.before : undefined
  const shown = useMemo(() => (diagram ? new Chess(diagram) : board), [diagram, board])
  useEffect(() => {
    if (showing === 'idle') return
    const t = setTimeout(
      () => watch(showing === 'before' ? 'moving' : 'idle'),
      showing === 'before' ? 710 : 960,
    )
    return () => clearTimeout(t)
  }, [showing])
  const [reversed, reverse] = useState(false),
    flipped = flip !== reversed
  useLayoutEffect(() => props.onFlip?.(flipped), [flipped, props.onFlip])
  const [attacks, attack] = useState(false),
    [san, notation] = useState(false),
    [input, type] = useState('')
  const [from, pick] = useState(''),
    [promotion, promote] = useState<Move[]>([])
  const [error, warn] = useState(''),
    [bad, mistake] = useState(''),
    [drawings, draw] = useState<string[]>([])
  const [focus, focusOn] = useState('d4')
  const [pen, togglePen] = useState(false)
  const touchPen = document.documentElement.hasAttribute('data-mobile') && !!onArrows
  const [preview, sketch] = useState('')
  const [landing, hover] = useState('')
  const [ghost, drag] = useState<{
    x: number
    y: number
    id: string
    width: number
  } | null>(null)
  const dragStart = useRef<{
    s: string
    x: number
    y: number
    right: boolean
  } | null>(null)
  const box = useRef<HTMLDivElement>(null),
    pane = useRef<HTMLElement>(null)
  const placement = setup || diagram || pos
  const visible = useMemo(() => pieces(placement), [placement])
  const selected = ghost ? dragStart.current?.s || '' : from
  const legal = useMemo(
    () => (selected ? board.moves({ square: selected as Square, verbose: true }) : []),
    [pos, selected],
  )
  const order = flipped ? reversedSquares : SQUARES
  const idx = (sq: string) => order.indexOf(sq as Square)
  function squareAt(clientX: number, clientY: number) {
    const rect = box.current!.getBoundingClientRect()
    const x = Math.floor((8 * (clientX - rect.left)) / rect.width)
    const y = Math.floor((8 * (clientY - rect.top)) / rect.height)
    return x < 0 || y < 0 || x > 7 || y > 7 ? '' : order[y * 8 + x]
  }
  const [reading, read] = useState<import('./Language').Part>()
  const guidedHistory = props.isLesson && p.page !== 'learn' && !!onCursor && !props.hideMoves && !frozen
  const track = {
    fen,
    moves: moves.slice(0, cursor),
    title: props.title,
    attempt:
      cursor !== moves.length || frozen || (p.page === 'lab' && p.planning)
        ? undefined
        : bad ||
          (p.page === 'puzzles' && p.arenaOpen
            ? p.arena?.run?.show
              ? undefined
              : p.arena?.run?.wrong
            : p.train[p.page]?.attempt) ||
          undefined,
  }
  const studyRoom = ['learn', 'puzzles', 'lab', 'study'].includes(p.page)
  const talking =
    assist &&
    !props.inlineAsk &&
    (studyRoom || p.page === 'review' || (p.page === 'play' && p.game?.mode === 'friendly')) &&
    !(props.locked && p.page === 'lab' && !props.onCursor)
  const qa = useInlineOwl(
    track,
    talking,
    fen + '|' + key + '|' + cursor + '|' + props.title,
    props.onDigit,
    props.optionSquares,
  )
  const answering = !!qa.overlay
  const symbol = guidedHistory && !answering ? reading : undefined
  const guideOpen = useGuideOpen()
  const inspecting = !!(guideOpen || qa.inspecting || watching || symbol)
  useLayoutEffect(() => props.onInspect?.(inspecting), [inspecting, props.onInspect])
  useLayoutEffect(() => {
    read(undefined)
  }, [fen, key, cursor, answering, guidedHistory])
  const trail = symbol
    ? { squares: symbol.path, mood: 'ready' as const, id: symbol.text + symbol.meaning }
    : qa.overlay?.trail || props.trail
  const activeArrows = symbol?.arrows || qa.overlay?.arrows || arrows
  const activeHighlights = symbol?.focus || qa.overlay?.highlights || highlights
  const canDraw = touchPen && assist && !watching && !answering
  const drawing = canDraw && pen
  const canMove =
    !answering && !symbol && !props.locked && !!onMove && !setup && !props.choiceMode && !watching
  // En passant lands on an empty square. Only that square is a move target.
  const passing = assist && canMove ? legal.find((m) => m.isEnPassant()) : undefined
  const capturedPawn = passing && passing.to[0] + passing.from[1]
  const exact = assist && canMove && props.isLesson && props.lessonMove
  const guidingAnotherPiece = exact && selected && selected !== exact.slice(0, 2)
  const lessonLanding = exact
    ? exact.slice(2, 4)
    : props.isLesson && passing && activeArrows.includes(passing.lan)
      ? passing.to
      : ''
  const replayMoves = watching && last ? [last.from + last.to] : []
  if (watching && last && (last.isKingsideCastle() || last.isQueensideCastle())) {
    const row = last.to[1]
    replayMoves.push(last.isKingsideCastle() ? 'h' + row + 'f' + row : 'a' + row + 'd' + row)
  }
  function clear() {
    pick('')
    promote([])
    warn('')
    mistake('')
    drag(null)
    sketch('')
    hover('')
    dragStart.current = null
  }
  useLayoutEffect(() => {
    clear()
    type('')
    togglePen(false)
    draw([])
    watch('idle')
  }, [pos, cursor, props.title, setup, props.choiceMode, props.locked, answering, !!symbol])
  // Personal annotations belong to one question. Don't present them as
  // part of the owl's next hint on the same position.
  useLayoutEffect(() => {
    if (props.isLesson) {
      draw((prior) => (prior.length ? [] : prior))
      mistake('')
      warn('')
    }
  }, [props.isLesson, props.panelView])
  useLayoutEffect(() => {
    if (!pane.current) return
    pane.current.scrollTop = 0
    // In portrait the board and task share one scroll view. A new diagram
    // or answer should bring the move back into view after reading the hints.
    const workspace = pane.current.parentElement
    if (document.documentElement.hasAttribute('data-mobile') && workspace?.scrollTop) workspace.scrollTop = 0
  }, [props.title, fen, cursor, props.panelView, answering, qa.overlay?.trail.id])
  useLayoutEffect(() => {
    if (assist) current.current = track
    else if (frozen && !competitive) current.current = { fen, moves: [], title: props.title }
  }, [fen, key, cursor, track.attempt, assist, frozen, competitive, props.title])
  useLayoutEffect(() => props.onSelection?.(selected), [selected])
  const before = useRef(cursor)
  const audioPrefs =
    studyRoom || props.isLesson || p.page === 'coach' || p.page === 'review'
      ? p.prefs
      : { ...p.prefs, lessonSound: p.prefs.sound }
  useEffect(() => {
    if (cursor > before.current && !frozen && last) cue(last.captured ? 'capture' : 'move', audioPrefs)
    before.current = cursor
  }, [cursor])
  useEffect(() => {
    if (showing === 'moving' && last) cue(last.captured ? 'capture' : 'move', audioPrefs)
  }, [showing])
  const submit = (move: string) => {
    clear()
    type('')
    onMove?.(move)
  }
  function reject(u: string, msg: string) {
    mistake(u)
    pick('')
    if (competitive) warn('Illegal move. Try another square.')
    else if (onIllegal) onIllegal(u, msg)
    else warn(msg)
  }
  function enter(u: string) {
    const m = board.moves({ verbose: true }).filter((m) => m.from + m.to === u.slice(0, 4))
    if (m.length === 4 && u.length === 4) {
      promote(m)
      return
    }
    if (m.some((m) => m.lan === u)) {
      submit(u)
      return
    }
    reject(u, illegal(pos, u.slice(0, 2), u.slice(2, 4)))
  }
  function choose(s: string) {
    if (watching) return
    if (answering) {
      qa.onSquare(s)
      return
    }
    if (symbol || onSquare?.(s) || !canMove || promotion.length) return
    if (from === s) {
      clear()
      return
    }
    if (from && (frozen || board.get(s as Square)?.color !== board.turn())) {
      enter(from + s)
      return
    }
    if (!frozen && board.get(s as Square)?.color !== board.turn()) {
      warn(competitive ? 'Choose one of your pieces.' : illegal(pos, s, s))
      return
    }
    warn('')
    mistake('')
    if (studyRoom) cue('step', audioPrefs)
    pick(s)
  }
  function manual() {
    const s = input.trim().replace(/\s/g, '')
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(s)) {
      enter(s)
      return
    }
    try {
      const move = new Chess(pos).move(s)
      if (!board.moves({ verbose: true }).some((m) => m.lan === move.lan)) throw Error()
      submit(move.lan)
    } catch {
      warn('That move does not fit this position. Try notation like Rd7 or a square pair like d4d7.')
    }
  }
  function drawLine(u: string) {
    const a = onArrows ? arrows : drawings
    ;(onArrows || draw)(a.includes(u) ? a.filter((v) => v !== u) : [...a.slice(-11), u])
  }
  const blocked = bad && assist && !answering && !props.isLesson ? obstacle(pos, bad) : []
  const overlay = !assist
    ? []
    : watching && last
      ? replayMoves
      : [...activeArrows, ...(answering ? [] : drawings), ...blocked, preview]
  const replayPath = replayMoves.flatMap(traceLine)
  const turn = frozen ? board.turn() : shown.turn(),
    rival = turn === 'w' ? 'b' : 'w'
  const checker =
    !frozen && !setup && shown.isCheck() ? shown.findPiece({ type: 'k', color: shown.turn() })[0] : ''
  const { match } = props
  const earlier = cursor !== moves.length
  const display = useMemo(
    () => describeTurn(shown, { frozen, setup: !!setup, drawing, earlier, replay: showing, match }),
    [
      shown,
      frozen,
      setup,
      drawing,
      earlier,
      showing,
      match?.game.result,
      match?.game.mode,
      match?.game.side,
      match?.running,
    ],
  )
  const StatusIcon =
    display.state === 'setup' ? SlidersHorizontal : display.state === 'frozen' ? EyeOff : Flag
  const pins = assist && !watching ? (answering ? qa.pins : props.pins) : undefined
  const mood = watching ? 'ready' : trail?.mood || 'ready'
  const routes = boardRoutes(
    overlay,
    flipped,
    visible,
    pins,
    props.guided && !answering ? 'd7' : lessonLanding,
  )
  const danger = new Set<string>()
  for (const r of routes) {
    if (
      watching ||
      r.move === preview ||
      drawings.includes(r.move) ||
      (exact && r.move === exact.slice(0, 4))
    )
      continue
    const attack = visible[r.from]?.[0] === rival && visible[r.to]?.[0] === turn
    if (blocked.includes(r.move) || r.to === checker || mood === 'again' || (attack && mood !== 'right'))
      danger.add(r.move)
  }
  const jump =
    assist && !routes.length && !answering && !props.isLesson && last?.piece === 'n'
      ? boardRoutes([last.lan], flipped, visible)[0]
      : undefined
  return (
    <div className="room boardroom">
      <div className="workspace">
        <div className="left">
          <header>
            <div>
              <h1>{props.title}</h1>
              {props.subtitle && <div className="sub">{props.subtitle}</div>}
            </div>
            <div className="row">{props.actions}</div>
          </header>
          {props.toolbar}
          <div className="tools board-controls">
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="turn-display"
              data-state={display.state}
              data-turn={display.side}
            >
              {display.side ? (
                <img key={display.side} src={'./' + display.side + 'p.svg'} alt="" draggable={false} />
              ) : (
                <StatusIcon aria-hidden="true" />
              )}
              <span className="turn-message">
                <span className="turn-label">{display.label}</span>
                {display.detail && <span className="turn-detail">{display.detail}</span>}
              </span>
            </div>
            <div className="row">
              {assist &&
                last &&
                !answering &&
                (p.page === 'coach' || ((studyRoom || p.page === 'review') && !props.inlineAsk)) && (
                  <button
                    onClick={() => {
                      clear()
                      watch(watching ? 'idle' : 'before')
                    }}
                    title="Watch last move"
                    aria-label="Watch last move"
                    aria-pressed={watching}
                  >
                    <PlayCircle />
                    <span>{watching ? 'Stop' : 'Watch'}</span>
                  </button>
                )}
              <button
                title="Flip board"
                aria-label="Flip board"
                aria-pressed={reversed}
                onClick={() => {
                  clear()
                  reverse(!reversed)
                }}
              >
                <ArrowLeftRight />
                <span>Flip</span>
              </button>
              {assist && (
                <button
                  title="Show opponent attacks"
                  aria-label="Show opponent attacks"
                  aria-pressed={attacks}
                  onClick={() => attack(!attacks)}
                >
                  <Crosshair />
                  <span>Attacks</span>
                </button>
              )}
              {canDraw && (
                <button
                  title="Draw an arrow"
                  aria-label="Draw an arrow"
                  aria-pressed={pen}
                  onClick={() => {
                    clear()
                    togglePen(!pen)
                  }}
                >
                  <MoveUpRight />
                  <span>Draw</span>
                </button>
              )}
              {canMove && (
                <button
                  title="Type a move"
                  aria-label="Type a move"
                  aria-pressed={san}
                  onClick={() => notation(!san)}
                >
                  <Keyboard />
                  <span>Keyboard</span>
                </button>
              )}
            </div>
          </div>
          <div className="boardWrap">
            <div
              className={
                'board board-visuals' +
                (props.isLesson ? ' teaching' : '') +
                (props.filmStep === 1 ? ' film-move' : '') +
                (props.guided && !answering ? ' guiding' : '') +
                (watching ? ' watching ' + showing : '')
              }
              ref={box}
              data-mood={mood}
              role="group"
              aria-label="Chessboard"
              onContextMenu={(e) => e.preventDefault()}
              onPointerMove={(e) => {
                const start = dragStart.current
                if (!start || (e.pointerType === 'touch' && !e.isPrimary)) return
                if (start.right) {
                  if (assist && !watching && !answering) {
                    const end = squareAt(e.clientX, e.clientY)
                    sketch(end && start.s !== end ? start.s + end : '')
                  }
                  return
                }
                if (!canMove || frozen || !visible[start.s]) return
                if (
                  Math.hypot(e.clientX - start.x, e.clientY - start.y) > (e.pointerType === 'touch' ? 9 : 5)
                ) {
                  hover(squareAt(e.clientX, e.clientY))
                  drag({
                    x: e.clientX,
                    y: e.clientY,
                    id: visible[start.s],
                    width: box.current!.clientWidth / 8,
                  })
                }
              }}
              onPointerCancel={(e) => !info?.tour && (e.pointerType !== 'touch' || e.isPrimary) && clear()}
              onPointerUp={(e) => {
                if (e.pointerType === 'touch' && !e.isPrimary) return
                const start = dragStart.current
                dragStart.current = null
                drag(null)
                sketch('')
                hover('')
                if (!start) return
                const end = squareAt(e.clientX, e.clientY)
                if (!end) return
                if (start.right) {
                  if (assist && start.s !== end) drawLine(start.s + end)
                  else if (drawing) togglePen(false)
                  else draw([])
                  return
                }
                if (props.choiceMode) {
                  choose(end)
                  return
                }
                if (end === start.s) choose(end)
                else if (canMove) enter(start.s + end)
              }}
            >
              <div className="squares">
                {order.map((sq, i) => {
                  const id = visible[sq],
                    name = id
                      ? (id[0] === 'w' ? 'White' : 'Black') +
                        ' ' +
                        pieceNames[id[1] as keyof typeof pieceNames]
                      : 'empty'
                  const rookMove =
                    last &&
                    (last.isKingsideCastle() || last.isQueensideCastle()) &&
                    sq[0] === (last.isKingsideCastle() ? 'f' : 'd') &&
                    sq[1] === last.to[1]
                  const source = rookMove
                    ? (last!.isKingsideCastle() ? 'h' : 'a') + sq[1]
                    : last?.to === sq
                      ? last.from
                      : undefined
                  const target =
                    canMove &&
                    !guidingAnotherPiece &&
                    !frozen &&
                    !competitive &&
                    legal.find((m) => m.to === sq)
                  const passTarget =
                    !guidingAnotherPiece && passing?.to === sq && (!exact || sq === lessonLanding)
                  const threat = assist && attacks && shown.isAttacked(sq, rival)
                  const hint = watching
                    ? replayMoves.some((u) => u.slice(0, 2) === sq || u.slice(2) === sq)
                    : assist && activeHighlights.includes(sq)
                  const pin = pins?.find((x) => x.square === sq)
                  const trace = watching
                    ? replayPath.indexOf(sq)
                    : assist && trail
                      ? trail.squares.indexOf(sq)
                      : -1
                  const column =
                    !watching && !answering && (props.guide === 'd' || props.guide === 'd7') && sq[0] === 'd'
                  const row =
                    !watching && !answering && (props.guide === '7' || props.guide === 'd7') && sq[1] === '7'
                  const goal =
                    sq === lessonLanding || (!watching && !answering && sq === 'd7' && (row || column))
                  const showLast = !props.isLesson || watching
                  const origin = showLast && last?.from === sq
                  const destination = showLast && last?.to === sq
                  const retry =
                    assist && !watching && !answering && !symbol && props.retrySquare === sq && !pin
                  const moving = source && showing !== 'before'
                  const dx = source ? (((idx(source) % 8) - (i % 8)) * 100) / 0.88 : 0
                  const dy = source ? (((idx(source) >> 3) - (i >> 3)) * 100) / 0.88 : 0
                  const hop = moving && id?.[1] === 'n'
                  return (
                    <button
                      key={sq}
                      data-square={sq}
                      tabIndex={focus === sq ? 0 : -1}
                      onPointerEnter={pin && !answering ? () => props.onHoverSquare?.(sq) : undefined}
                      onPointerLeave={pin && !answering ? () => props.onHoverSquare?.('') : undefined}
                      aria-label={
                        sq +
                        ' ' +
                        name +
                        (pin ? ' option ' + pin.number : '') +
                        (pin?.state === 'again' ? ' try again' : pin?.state === 'right' ? ' correct' : '') +
                        (selected === sq ? ' selected' : '') +
                        (goal ? ' goal' : retry ? ' try again' : hint ? ' highlighted' : '') +
                        (passTarget
                          ? ' land here to capture the pawn on ' + capturedPawn + ' en passant'
                          : '') +
                        (sq === capturedPawn ? ' removed when your pawn lands on ' + passing?.to : '') +
                        (target ? ' legal destination' : '') +
                        (checker === sq ? ' in check' : '') +
                        (threat ? ' attacked' : '')
                      }
                      className={[
                        'sq',
                        (i + (i >> 3)) % 2 ? 'dark' : '',
                        origin ? 'last origin' : destination ? 'last destination' : '',
                        canMove && !frozen && id?.[0] === turn ? 'movable' : '',
                        hint ? 'hint' : '',
                        retry ? 'retry-square' : '',
                        danger.size && routes.some((r) => r.to === sq && danger.has(r.move)) ? 'warning' : '',
                        pin ? 'pinned-choice' : '',
                        pin && !answering && sq === props.hoverSquare ? 'hover-choice' : '',
                        pin && id ? 'corner-choice' : '',
                        column || row ? 'axis' : '',
                        goal ? 'goal' : '',
                        !watching && !answering && props.guide === 'R' && id === 'wr' ? 'identify' : '',
                        selected === sq ? 'selected' : '',
                        checker === sq ? 'checked' : '',
                        threat ? 'threat' : '',
                        passTarget ? 'en-passant' : '',
                        target && sq === landing ? 'landing' : '',
                        target && !props.guided && !lessonLanding && !passTarget
                          ? id
                            ? 'capture'
                            : 'target'
                          : '',
                      ].join(' ')}
                      onPointerDown={(e) => {
                        // In a tour each tap is checked separately. Don't capture a drag on the board.
                        if (info?.tour) return
                        if (e.pointerType === 'touch' && !e.isPrimary) return
                        if (e.button !== 0 && e.button !== 2) return
                        // Digit shortcuts should not re-outline a previously clicked square.
                        e.currentTarget.dataset.pointerFocus = ''
                        focusOn(sq)
                        box.current!.setPointerCapture(e.pointerId)
                        dragStart.current = {
                          s: sq,
                          x: e.clientX,
                          y: e.clientY,
                          right: drawing || e.button === 2,
                        }
                      }}
                      onFocus={(e) => {
                        focusOn(sq)
                        if (pin && !answering && e.currentTarget.matches(':focus-visible'))
                          props.onHoverSquare?.(sq)
                      }}
                      onBlur={(e) => {
                        delete e.currentTarget.dataset.pointerFocus
                        if (pin && !answering) props.onHoverSquare?.('')
                      }}
                      onClick={(e) => {
                        if (e.detail === 0 || info?.tour) choose(sq)
                      }}
                      onKeyDown={(e) => {
                        if (!/^[1-9]$/.test(e.key)) delete e.currentTarget.dataset.pointerFocus
                        if (e.key === 'Escape') {
                          clear()
                          draw([])
                          return
                        }
                        const d = (
                          {
                            ArrowUp: -8,
                            ArrowDown: 8,
                            ArrowLeft: -1,
                            ArrowRight: 1,
                          } as Record<string, number>
                        )[e.key]
                        if (!d) return
                        e.preventDefault()
                        if (Math.abs(d) === 1 && i >> 3 !== (i + d) >> 3) return
                        box.current
                          ?.querySelector<HTMLButtonElement>('[data-square="' + order[i + d] + '"]')
                          ?.focus()
                      }}
                    >
                      {trace >= 0 && (
                        <span
                          key={'trace' + trail?.id + watching + mood}
                          className={'square-trace ' + mood}
                          style={{ animationDelay: Math.min(trace * (watching ? 78 : 55), 540) + 'ms' }}
                        />
                      )}
                      {goal && !pin && !id && (
                        <span className="goal-label" aria-hidden="true">
                          {sq}
                        </span>
                      )}
                      {threat && <span className="danger-mark" aria-hidden="true" />}
                      {pin && (
                        <span
                          aria-hidden="true"
                          style={{ animationDelay: pin.state ? '0ms' : (pin.number - 1) * 55 + 'ms' }}
                          className={[
                            'answer-pin',
                            pin.state || '',
                            id ? 'occupied' : '',
                            id && pinLeft(sq, routes, flipped) ? 'pin-left' : '',
                          ].join(' ')}
                        >
                          {pin.state === 'right' ? '✓' : pin.state === 'again' ? '×' : pin.number}
                        </span>
                      )}
                      {i % 8 === 0 && <span className={row ? 'rank coordinate' : 'rank'}>{sq[1]}</span>}
                      {i >= 56 && <span className={column ? 'file coordinate' : 'file'}>{sq[0]}</span>}
                      {id && (
                        <img
                          alt=""
                          draggable={false}
                          key={id + (source ? cursor : 0)}
                          className={moving ? 'arrive' + (hop ? ' knight-hop' : '') : ''}
                          style={
                            {
                              opacity: ghost && dragStart.current?.s === sq ? 0.25 : 1,
                              '--dx': dx + '%',
                              '--dy': dy + '%',
                              '--bend-x': (Math.abs(dx) < Math.abs(dy) ? dx : 0) + '%',
                              '--bend-y': (Math.abs(dy) < Math.abs(dx) ? dy : 0) + '%',
                            } as React.CSSProperties
                          }
                          src={'./' + id + '.svg'}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
              <BoardArrows
                routes={routes}
                danger={danger}
                preview={preview}
                beat={watching ? 'replay' : (trail?.id ?? cursor)}
                jump={jump}
              />
            </div>
          </div>
          {ghost && (
            <img
              className="ghost"
              src={'./' + ghost.id + '.svg'}
              style={{ left: ghost.x, top: ghost.y, width: ghost.width }}
            />
          )}
          {san && canMove && (
            <form
              className="row san"
              onSubmit={(e) => {
                e.preventDefault()
                manual()
              }}
            >
              <input
                autoFocus
                aria-label="Notation"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Rd7 or d4d7"
                value={input}
                onChange={(e) => type(e.target.value)}
              />
              <button>Play move</button>
            </form>
          )}
          {error && (
            <button type="button" role="alert" className="floatError" onClick={() => warn('')}>
              {error} <X />
            </button>
          )}
          {props.footer}
        </div>
        <aside className={'pane' + (qa.input ? ' with-owl' : '')} ref={pane}>
          {watching && last && props.isLesson && (
            <div className="stack lesson-watch" role="status">
              <small>Last move · {last.san}</small>
              <h2>
                {last.color === 'w' ? 'White' : 'Black'}’s {pieceNames[last.piece]}
              </h2>
              {replayMoves.map((u) => (
                <strong key={u}>
                  {u.slice(0, 2)} → {u.slice(2)}
                </strong>
              ))}
              {last.isEnPassant() && <span>The pawn on {last.to[0] + last.from[1]} comes off.</span>}
              {last.promotion && <span>The pawn becomes a {pieceNames[last.promotion]}.</span>}
            </div>
          )}
          {!symbol && (qa.page || children)}
          {assist && p.page !== 'coach' && !props.inlineAsk && !qa.input && (
            <div className="ask">
              <button className="wide" onClick={() => ask(track)}>
                <MessageCircle size={18} />
                Ask about this position
              </button>
            </div>
          )}
          {!answering && onCursor && !props.hideMoves && !frozen && history.length > 0 && (
            <MoveHistory
              history={history}
              cursor={cursor}
              seek={onCursor}
              review={p.page === 'review'}
              explain={assist && p.page !== 'learn'}
              onPart={guidedHistory ? read : undefined}
              repeated={
                guidedHistory && cursor >= 8
                  ? replay(fen, moves.slice(0, cursor)).isThreefoldRepetition()
                  : undefined
              }
            />
          )}
          {qa.input}
        </aside>
      </div>
      {!!promotion.length && (
        <div className="veil" onKeyDown={(e) => e.key === 'Escape' && clear()}>
          <section className="modal stack" role="dialog" aria-label="Promotion">
            <h2>Choose a piece</h2>
            <div className="row">
              {promotion.map((m, i) => (
                <button autoFocus={!i} key={m.lan} onClick={() => submit(m.lan)}>
                  <img width="38" alt="" src={'./' + m.color + m.promotion + '.svg'} />
                  {pieceNames[m.promotion!]}
                </button>
              ))}
              <button onClick={clear}>Cancel</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
