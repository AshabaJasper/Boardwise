import { useGuideOpen } from './guide/Help'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chess, DEFAULT_POSITION, type Color } from 'chess.js'
import {
  ArrowLeftRight,
  Download,
  Pause,
  Play,
  Undo2,
  ChevronDown,
  Trophy,
  Shuffle,
  Cpu,
  Users,
  ArrowRight,
  CircleAlert,
  Crosshair,
  Flag,
  LockKeyhole,
  Plus,
  RotateCcw,
  Handshake,
  Timer,
} from 'lucide-react'
import { Stage } from './Stage'
import { ReviewButton } from './OwlReview'
import { OpponentPicker, StartSelect } from './OpponentSetup'
import { matchStarts, shuffleStart, startAt } from './opponents'
import { PracticeGuide, practiceTrail } from './PracticeGuide'
import { useDesk, search } from './desk'
import {
  advance,
  budgets,
  claim,
  clock,
  defaults,
  finish,
  flag,
  gamePgn,
  names,
  novice,
  other,
  replay,
  startGame,
  timeLabel,
  undo,
  winner,
  type Game,
  type Settings,
  type Opponent,
} from './match'
import { coachFact } from './coachFacts'
import { tree, type Tree } from './notation'
import { GameReaction, MoveDiagram, PlayChallenges, RematchLesson } from './GameReaction'
import { cousinTally, friendlyNotes, reactionTrail } from './gameReactions'
import Review from './Review'
import { useGameMemory } from './useGameMemory'
import './games.css'

export default function Games() {
  const { p } = useDesk()
  if (p.page === 'review' && !(p.game && !p.game.result && p.game.mode !== 'friendly')) return <Review />
  return <PlayRoom />
}

function PlayRoom() {
  const { p, set } = useDesk()
  const g: Game | null = p.game
  const [launch, setLaunch] = useState('')
  const [setup, setSetup] = useState(!g || !!p.playStart)
  useGameMemory(!!g?.result && !setup && p.games.at(-1)?.id === g.id, true)
  function begin(next: Game, study?: Tree) {
    setLaunch(next.id)
    setSetup(false)
    set({
      game: next,
      playStart: null,
      ...(study && { reviews: [study, ...(p.reviews || [])] }),
    })
  }
  if (!g || setup || p.playStart) {
    return (
      <Setup
        begin={begin}
        previous={g}
        cancel={() => {
          setSetup(false)
          set({ playStart: null })
        }}
      />
    )
  }
  return (
    <Match
      key={g.id}
      game={g}
      started={g.id === launch}
      begin={begin}
      setup={() => {
        setLaunch('')
        setSetup(true)
      }}
    />
  )
}

function Setup({
  previous,
  begin,
  cancel,
}: {
  previous: Game | null
  begin: (g: Game) => void
  cancel: () => void
}) {
  const { p } = useDesk()
  const [startId, pick] = useState(p.playStart ? 'custom' : 'standard')
  const selected = matchStarts.find((start) => start.id === startId)
  const fen = startAt(startId, p.playStart)
  const [s, change] = useState<Settings & { level: Opponent }>(() => ({
    ...defaults,
    level: 'Easy',
    side: new Chess(fen).turn(),
  }))
  const [random, shuffle] = useState(false)
  const [sideChosen, chooseSide] = useState(false)
  const [time, control] = useState('0')
  const [minutes, m] = useState('5')
  const [seconds, inc] = useState('3')
  const [error, warn] = useState('')
  const [replace, confirm] = useState(false)
  const rival = s.mode === 'cousin'
  const live = !!previous && !previous.result
  function position(id: string) {
    pick(id)
    if (!sideChosen) change({ ...s, side: new Chess(startAt(id, p.playStart)).turn() })
    warn('')
  }
  function start() {
    try {
      const [a, b] = time === 'custom' ? [+minutes, +seconds] : time.split('+').map(Number)
      if (
        time === 'custom' &&
        (!Number.isFinite(a) || a < 0.1 || a > 240 || !Number.isInteger(b) || b < 0 || b > 300)
      )
        throw Error('Use 0.1 to 240 minutes and 0 to 300 seconds of increment.')
      const side = random ? (Math.random() < 0.5 ? 'w' : 'b') : s.side
      begin(startGame(fen, { ...s, side, base: Math.round(a * 60000), inc: b ? b * 1000 : 0 }))
    } catch (e) {
      warn(String(e))
    }
  }
  return (
    <Stage
      title={selected?.name || 'Play'}
      subtitle={selected?.goal || (fen === DEFAULT_POSITION ? 'From the start' : 'From your position')}
      actions={
        <button className="shuffle-start" onClick={() => position(shuffleStart(fen, p.games).id)}>
          <Shuffle /> Shuffle start
        </button>
      }
      fen={fen}
      flip={!random && s.side === 'b'}
      inlineAsk
      locked
      hideMoves
    >
      <div className="stack opponent-setup">
        <div className="match-pair opponent-tabs">
          <button
            aria-pressed={!rival}
            className={!rival ? 'primary' : ''}
            onClick={() => change({ ...s, mode: 'friendly' })}
          >
            <Cpu />
            Computer
          </button>
          <button
            aria-pressed={rival}
            className={rival ? 'primary' : ''}
            onClick={() => change({ ...s, mode: 'cousin' })}
          >
            <Users />
            Play my cousin
          </button>
        </div>
        {!rival && (
          <OpponentPicker level={s.level} games={p.games} choose={(level) => change({ ...s, level })} />
        )}
        <div className="match-pair game-config">
          <StartSelect id={startId} custom={!!p.playStart} choose={position} />
          <label>
            Your colour
            <select
              value={random ? 'random' : s.side}
              onChange={(e) => {
                const value = e.target.value
                chooseSide(true)
                shuffle(value === 'random')
                if (value !== 'random') change({ ...s, side: value as Color })
              }}
            >
              <option value="w">White</option>
              <option value="b">Black</option>
              <option value="random">Random</option>
            </select>
          </label>
          {rival ? (
            <label>
              <input
                type="checkbox"
                checked={s.autoFlip}
                onChange={(e) => change({ ...s, autoFlip: e.target.checked })}
              />{' '}
              Flip after each turn
            </label>
          ) : (
            <label>
              Game type
              <select value={s.mode} onChange={(e) => change({ ...s, mode: e.target.value as Game['mode'] })}>
                <option value="friendly">Friendly</option>
                <option value="quiet">Competition</option>
              </select>
            </label>
          )}
          <label>
            Clock
            <select value={time} onChange={(e) => control(e.target.value)}>
              <option value="0">Untimed</option>
              <option value="10+5">10 + 5</option>
              <option value="15+10">15 + 10</option>
              <option value="custom">Custom</option>
            </select>
          </label>
        </div>
        {time === 'custom' && (
          <div className="match-pair">
            <label>
              Minutes
              <input
                type="number"
                min="0.1"
                step="0.1"
                max={240}
                value={minutes}
                onChange={(e) => m(e.target.value)}
              />
            </label>
            <label>
              Seconds added
              <input type="number" min={0} max={300} value={seconds} onChange={(e) => inc(e.target.value)} />
            </label>
          </div>
        )}
        {s.mode !== 'friendly' && (
          <small className="match-rule">
            <LockKeyhole /> Stay in Play until the game ends. No help, exports or takebacks.
          </small>
        )}
        {time !== '0' && (
          <small className="match-rule">
            <Timer /> Pause before leaving. Clocks keep running in the background.
          </small>
        )}
        {error && <p role="alert">{error}</p>}
        {live && replace && (
          <p className="note">
            This replaces your current game. Return to it first if you want to export it.
          </p>
        )}
        <button
          className="primary wide launch-game"
          onClick={() => (live && !replace ? confirm(true) : start())}
        >
          {live && replace ? 'Replace unfinished game' : 'Start game'} <ArrowRight />
        </button>
        {(previous || p.playStart) && (
          <button onClick={cancel}>{previous ? 'Return to game' : 'Use initial position'}</button>
        )}
        {rival && <Score />}
        <PlayChallenges />
      </div>
    </Stage>
  )
}

function Score() {
  const { p, go } = useDesk()
  const { record, wins, draws, losses } = cousinTally(p.games)
  return (
    <details className="cousin-record">
      <summary>
        <Trophy /> Your cousin record
        <b>
          {wins} won · {losses} lost · {draws} drawn
        </b>
        <ChevronDown />
        {record.length > 0 && (
          <div className="cousin-track" aria-hidden="true">
            {wins > 0 && <span style={{ flex: wins }} />}
            {losses > 0 && <span className="loss" style={{ flex: losses }} />}
            {draws > 0 && <span className="draw" style={{ flex: draws }} />}
          </div>
        )}
      </summary>
      {!record.length && <p>Play a full game here together to start your history.</p>}
      {record
        .slice()
        .reverse()
        .map((g) => (
          <button
            key={g.id}
            onClick={() =>
              go('review', { reviewStart: { gameId: g.id, fen: g.fen, moves: g.moves, cursor: 0 } })
            }
          >
            <span>
              {new Date(g.at).toLocaleDateString()} · {names[g.side]} · {g.reason}
            </span>
            {g.result === winner(g.side) ? 'Won' : g.result === '1/2-1/2' ? 'Draw' : 'Lost'}
          </button>
        ))}
    </details>
  )
}

function EasyButton({ restart, onClick }: { restart?: boolean; onClick: () => void }) {
  return (
    <button className="match-easy" aria-haspopup={restart ? 'dialog' : undefined} onClick={onClick}>
      <img alt="" src="./wp.svg" />
      {restart ? 'Restart on Easy' : 'Rematch on Easy'}
      <ArrowRight />
    </button>
  )
}

function Match({
  game,
  started,
  setup,
  begin,
}: {
  game: Game
  started: boolean
  setup: () => void
  begin: (g: Game, study?: Tree) => void
}) {
  const { p, set, go } = useDesk()
  const [running, run] = useState(started && !game.result)
  const [t0, reset] = useState(() => performance.now() - (game.pending || 0))
  const [now, tick] = useState(() => performance.now())
  const [message, tell] = useState('')
  const [error, warn] = useState('')
  const [confirm, request] = useState('')
  const [cursor, seek] = useState(game.moves.length)
  const [showHint, hint] = useState(false)
  const [selectedSquare, selectPiece] = useState('')
  const [shown, illustrate] = useState(false)
  const [offer, offerDraw] = useState<Color | null>(null)
  const [claimNext, claiming] = useState(false)
  const restartBox = useRef<HTMLDialogElement>(null)
  const wasRunning = useRef(false)
  const n = game.moves.length
  const { board, count, counts } = useMemo(() => replay(game.fen, game.moves), [game.id, n])
  const turn = board.turn(),
    cousin = game.mode === 'cousin',
    friendly = game.mode === 'friendly'
  const done = !!game.result,
    competitive = !friendly && !done,
    bot = !cousin && turn !== game.side
  const g = { ...game, pending: 0 }
  const elapsed = () => (running ? Math.max(0, performance.now() - t0) : game.pending || 0)
  const left = clock(g, running ? Math.max(0, now - t0) : game.pending || 0)
  const canClaim = claim(board, count)
  const guard = useRef(0)
  function store(next: Game, play = true) {
    guard.current++
    const stamp = performance.now()
    reset(stamp - (next.pending || 0))
    tick(stamp)
    run(play && !next.result)
    seek(next.moves.length)
    request('')
    offerDraw(null)
    hint(false)
    illustrate(false)
    claiming(false)
    warn('')
    set({
      game: next,
      ...(next.result ? { games: [...p.games.filter((x: Game) => x.id !== next.id), next] } : {}),
    })
  }
  function timeout(ms: number) {
    if (!game.base || clock(g, ms)[turn] > 0) return false
    store(finish({ ...g, pending: ms }, flag(board)))
    return true
  }
  function move(u: string) {
    if (!running || done) return
    try {
      const ms = elapsed()
      if (timeout(ms)) return
      const next = advance(g, u, ms)
      if (claimNext) {
        const result = replay(next.fen, next.moves),
          draw = claim(result.board, result.count)
        if (draw && next.reason !== 'Checkmate') {
          store(finish({ ...g, pending: ms }, draw))
          return
        }
        tell('That move does not qualify for a draw claim here.')
        claiming(false)
        return
      }
      store(next)
      tell('')
    } catch (e) {
      warn('Move was not applied. ' + String(e))
    }
  }
  useEffect(() => {
    if (!running || done) return
    const epoch = guard.current
    let lastSave = performance.now()
    const timer = setInterval(
      () => {
        if (guard.current !== epoch) return
        const ms = elapsed(),
          stamp = performance.now()
        if (timeout(ms)) return
        if (g.base) tick(stamp)
        if (stamp - lastSave >= 1000) {
          set({ game: { ...g, pending: ms } })
          lastSave = stamp
        }
      },
      g.base ? 100 : 1000,
    )
    return () => {
      clearInterval(timer)
      // Navigating to another workspace during friendly practice pauses the
      // game. Guard against a late cleanup overwriting a new move or rematch.
      if (guard.current === epoch && friendly) {
        const pending = elapsed()
        set((prev) =>
          prev.game?.id === g.id && prev.game.moves.length === n && !prev.game.result
            ? { game: { ...g, pending } }
            : {},
        )
      }
    }
  }, [running, t0, n])
  useEffect(() => {
    if (!bot || !running || done) return
    const control = new AbortController()
    const token = guard.current
    const timer = setTimeout(
      async () => {
        try {
          let u: string
          if (g.level === 'Easy') u = novice(board)
          else {
            const [d, ms, skill] = budgets[g.level]
            const budget = g.base ? Math.min(ms, Math.max(60, Math.floor(left[turn] / 12))) : ms
            u = (await search(g.fen, g.moves, d, budget, skill, control.signal)).best
          }
          if (control.signal.aborted || token !== guard.current) return
          if (!board.moves({ verbose: true }).some((m) => m.lan === u)) throw Error('Invalid engine move.')
          move(u)
        } catch (e) {
          if (!control.signal.aborted && token === guard.current) {
            store({ ...g, pending: elapsed() }, false)
            warn('Computer paused. Resume to retry. ' + String(e))
          }
        }
      },
      g.level === 'Easy' ? 450 : 80,
    )
    return () => {
      clearTimeout(timer)
      control.abort()
    }
  }, [bot, running, n, t0])
  const result = game.result
  const top = cousin && g.autoFlip ? turn : g.side
  const history = useMemo(() => board.history({ verbose: true }), [board])
  const last = history.at(-1)
  const coaching = friendly && running && !done && cursor === n
  const canHint = coaching && !bot
  const canUndo = friendly && n > (g.side === turn ? 1 : 0)
  const opening = canHint && !n && g.fen === DEFAULT_POSITION
  const notes = useMemo(() => (coaching ? friendlyNotes(game, history) : []), [coaching, history, game.side])
  const recent = notes.at(-1)
  const threat = useMemo(
    () => (canHint && showHint ? coachFact(board, 'threat') : undefined),
    [canHint, board, showHint],
  )
  const mark = !threat && shown ? recent : undefined
  async function save() {
    try {
      tell((await window.bw.exportText('pgn', gamePgn(game))) ? 'PGN saved.' : 'Export cancelled.')
    } catch (e) {
      warn('Could not save this file. ' + String(e))
    }
  }
  const guideOpen = useGuideOpen()
  // Use the same pause as the game toolbar. Keep the clock stopped until the player resumes.
  useLayoutEffect(() => {
    if (guideOpen && running && !done) pause()
  }, [guideOpen, running, done])
  function pause() {
    const ms = elapsed()
    if (!timeout(ms)) store({ ...g, pending: ms }, !running)
  }
  function askRestart() {
    wasRunning.current = running
    if (running) pause()
    restartBox.current?.showModal()
  }
  function cancelRestart() {
    restartBox.current?.close()
    if (wasRunning.current) pause()
  }
  function playEasy() {
    // Save an unfinished friendly line as a study, never as a win or loss.
    try {
      const study =
        !done && n
          ? tree(g.fen, g.moves, n, 'Practice · ' + g.level + ' · ' + new Date(g.at).toLocaleDateString())
          : undefined
      begin(startGame(g.fen, { ...g, level: 'Easy' }), study)
    } catch (e) {
      restartBox.current?.close()
      warn('Your game is safe. Could not restart. ' + String(e))
    }
  }
  function end(reason: 'draw' | 'resign') {
    const ms = elapsed()
    if (timeout(ms)) return
    const side = cousin ? turn : g.side
    store(
      finish(
        { ...g, pending: ms },
        reason === 'resign'
          ? { result: winner(other(side)), reason: names[side] + ' resigned' }
          : { result: '1/2-1/2', reason: 'Draw by agreement' },
      ),
    )
  }
  const opponent = cousin
    ? 'Cousin'
    : g.level === 'Easy'
      ? 'Easy computer'
      : g.level === 'Grandmaster'
        ? g.level
        : 'Stockfish · ' + g.level
  const setting = matchStarts.find((start) => start.fen === g.fen)
  return (
    <Stage
      title={cousin ? 'Play my cousin' : 'Play'}
      subtitle={
        'You have ' +
        names[g.side] +
        ' · ' +
        (friendly ? 'Friendly' : 'Competition') +
        (setting ? ' · ' + setting.name : '')
      }
      fen={g.fen}
      moves={g.moves}
      cursor={cursor}
      flip={top === 'b'}
      competitive={competitive}
      match={{ game: g, running }}
      trail={
        mark ? reactionTrail(mark, 'match' + n) : coaching ? practiceTrail(last?.lan, 'ready', n) : undefined
      }
      arrows={threat?.arrows || mark?.arrows}
      highlights={
        threat ? threat.highlights : opening && !selectedSquare ? ['d4', 'e4', 'd5', 'e5'] : undefined
      }
      onSelection={selectPiece}
      locked={done || bot || !running || cursor !== n}
      onCursor={competitive ? undefined : seek}
      hideMoves={competitive}
      onMove={move}
      toolbar={
        <div className="match-clocks">
          {([other(top), top] as Color[]).map((c) => (
            <div key={c} className={turn === c && !done ? 'active' : ''}>
              <span>
                {c === 'w' ? '○' : '●'}{' '}
                {c === g.side
                  ? 'You'
                  : !cousin && document.documentElement.hasAttribute('data-mobile')
                    ? g.level
                    : opponent}
              </span>
              <strong>{g.base ? timeLabel(left[c]) : names[c]}</strong>
            </div>
          ))}
        </div>
      }
    >
      <div className="stack match-panel">
        {done ? (
          <>
            <div className="match-result">
              {result === '1/2-1/2' ? <Handshake /> : <Trophy />}
              <div>
                <h2>{result === '1/2-1/2' ? 'Draw' : result === '1-0' ? 'White wins' : 'Black wins'}</h2>
                <small>{g.reason}</small>
              </div>
              <strong>{result === '1/2-1/2' ? '½–½' : result}</strong>
            </div>
            <ReviewButton
              label="Review game"
              onClick={() =>
                go('review', {
                  reviewStart: { gameId: g.id, fen: g.fen, moves: g.moves, cursor: 0, guided: true },
                })
              }
            />
            {cousin ? <Score /> : <EasyButton onClick={playEasy} />}
            <RematchLesson game={game} />
            <div className="match-repeat">
              {(cousin || g.level !== 'Easy') && (
                <button onClick={() => begin(startGame(g.fen, g))}>
                  <RotateCcw /> {cousin ? 'Rematch' : 'Rematch · ' + g.level}
                </button>
              )}
              <button onClick={() => begin(startGame(g.fen, { ...g, side: other(g.side) }))}>
                <ArrowLeftRight size={15} /> Swap colours
              </button>
              <button className="match-new" onClick={setup}>
                <Plus /> New game
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="match-status">
              <h2 aria-live="polite">
                {!running
                  ? 'Game paused'
                  : cursor !== n
                    ? 'Earlier position'
                    : bot
                      ? 'Thinking…'
                      : cousin && turn !== g.side
                        ? 'Cousin’s move'
                        : 'Your move'}
              </h2>
              <button className={running ? 'link' : 'primary'} onClick={pause}>
                {running ? (
                  <>
                    <Pause /> Pause
                  </>
                ) : (
                  <>
                    <Play /> Resume game
                  </>
                )}
              </button>
            </div>
            {cursor === n && board.isCheck() && (
              <strong className="match-check">
                <CircleAlert /> {names[turn]} is in check.
              </strong>
            )}
            {competitive && !!last && (
              <div className="match-latest" aria-label="Latest moves" aria-live="polite">
                {history.slice(-2).map((move) => (
                  <div key={move.color}>
                    <small>{names[move.color]}</small>
                    <MoveDiagram move={move} />
                  </div>
                ))}
              </div>
            )}
            {cursor !== n && (
              <button className="primary" onClick={() => seek(n)}>
                Return to live position
              </button>
            )}
            {!running && <small>Game saved{g.base ? ' · Clocks stopped' : ''}</small>}
            {coaching &&
              (threat ? (
                <PracticeGuide title={threat.title} text={threat.text} />
              ) : recent ? (
                <GameReaction
                  key={n}
                  notes={notes}
                  history={history}
                  side={g.side}
                  visible={shown}
                  toggle={() => illustrate(!shown)}
                />
              ) : !bot ? (
                <PracticeGuide
                  title={
                    board.isCheck()
                      ? 'How can you get out of check?'
                      : setting?.name || (opening ? 'Aim for the centre' : 'Find a move')
                  }
                  text={
                    board.isCheck()
                      ? coachFact(board, 'hint').text
                      : setting?.goal || 'Select a piece to see its moves.'
                  }
                />
              ) : null)}
            {(canHint || canUndo) && (
              <div className="match-actions">
                {canHint && (
                  <button
                    aria-pressed={showHint}
                    onClick={() => {
                      illustrate(false)
                      hint(!showHint)
                    }}
                  >
                    <Crosshair /> {showHint ? 'Hide hint' : 'Check threats'}
                  </button>
                )}
                {canUndo && (
                  <button
                    onClick={() => {
                      store(undo(g), running)
                      tell('Move taken back.')
                    }}
                  >
                    <Undo2 size={15} /> Take back
                  </button>
                )}
              </div>
            )}
            {friendly && (g.level !== 'Easy' || n > 0) && confirm !== 'resign' && (
              <>
                <EasyButton restart onClick={askRestart} />
                <dialog
                  ref={restartBox}
                  className="match-restart"
                  aria-labelledby="match-restart-title"
                  aria-describedby="match-restart-detail"
                  onCancel={(e) => {
                    e.preventDefault()
                    cancelRestart()
                  }}
                >
                  <h2 id="match-restart-title">Restart on Easy?</h2>
                  <p id="match-restart-detail">
                    Return to the starting board as {names[g.side]}
                    {g.base ? ' with a fresh clock' : ''}.
                    {n > 0 && (
                      <>
                        {' '}
                        I’ll save these moves in <strong>Review → Files → Other studies</strong>.
                      </>
                    )}
                  </p>
                  <div className="match-pair">
                    <button onClick={cancelRestart}>Keep game</button>
                    <button className="primary" onClick={playEasy}>
                      Start on Easy
                    </button>
                  </div>
                </dialog>
              </>
            )}
            {!bot && running && canClaim && (
              <button
                className="primary"
                onClick={() => {
                  const ms = elapsed()
                  if (!timeout(ms)) store(finish({ ...g, pending: ms }, canClaim))
                }}
              >
                Claim draw
              </button>
            )}
            {!bot &&
              running &&
              !canClaim &&
              (Number(board.fen().split(' ')[4]) === 99 || [...counts.values()].some((v) => v >= 2)) && (
                <button onClick={() => claiming(!claimNext)}>
                  {claimNext ? 'Cancel claim' : 'Claim by intended move'}
                </button>
              )}
            {claimNext && <p>Select the move that would produce the third occurrence or 50-move draw.</p>}
            {cousin &&
              running &&
              (offer ? (
                <div className="note">
                  <p>{names[offer]} offers a draw. Pass the device.</p>
                  <div className="row">
                    <button onClick={() => end('draw')}>Accept draw</button>
                    <button onClick={() => offerDraw(null)}>Decline</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => offerDraw(turn)}>
                  <Handshake /> Offer draw
                </button>
              ))}
            {confirm === 'resign' && (
              <div className="note">
                <p>End this game as a loss for {names[cousin ? turn : g.side]}?</p>
                <div className="row">
                  <button className="danger" onClick={() => end('resign')}>
                    Confirm resignation
                  </button>
                  <button onClick={() => request('')}>Cancel</button>
                </div>
              </div>
            )}
          </>
        )}
        {(!competitive || confirm !== 'resign') && (
          <div className="match-secondary">
            {friendly && !done && confirm !== 'resign' && (
              <button
                onClick={() => {
                  pauseIfActive()
                  setup()
                }}
              >
                <Plus /> New game
              </button>
            )}
            {!competitive && (
              <button onClick={save}>
                <Download /> Export PGN
              </button>
            )}
            {!done && confirm !== 'resign' && (
              <button onClick={() => request('resign')}>
                <Flag /> Resign
              </button>
            )}
          </div>
        )}
        {message && <p aria-live="polite">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </Stage>
  )
  function pauseIfActive() {
    if (running) pause()
  }
}
