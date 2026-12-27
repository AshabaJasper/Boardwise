import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, DEFAULT_POSITION, type Color } from 'chess.js'
import { ChevronLeft, ChevronRight, FolderOpen, Play, PencilRuler } from 'lucide-react'
import { Stage } from './Stage'
import { OwlReview, ReviewButton } from './OwlReview'
import { practiceTrail } from './PracticeGuide'
import { GameReaction, RematchDrill } from './GameReaction'
import { reactToMove, reactionTrail, rematchDrill } from './gameReactions'
import { useDesk, search, type SearchResult } from './desk'
import { gamePgn, names, replay, terminal, type Game } from './match'
import { parsePgn, writePgn, tree, position, prefix, key, branch, editPlacement, type Tree } from './notation'
import { analyseAt, san, priorities, evaluation, alternative, difference, type Finding } from './analysis'
import { explain } from '../tutor.js'
import { record } from './academy'

type Study = Tree & {
  rematch?: boolean
  side?: Color
  report?: { line: number; findings: Finding[]; focus: number }
}
type Start = { fen: string; moves: string[]; cursor: number; gameId?: string; rematch?: boolean }
type Tab = 'Moves' | 'Notes' | 'Analysis' | 'Files' | 'Editor'
const sampleMoves = ['f2f3', 'e7e5', 'g2g4', 'd8h4']
const same = (a: string[], b: string[]) => a.join(' ') === b.join(' ')
const gameTitle = (g: Game) =>
  [
    new Date(g.at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }),
    g.mode === 'cousin' ? 'Cousin' : g.level,
    names[g.side],
    g.result,
  ].join(' · ')
function fromGame(game: Game): Study {
  const t = parsePgn(gamePgn(game))
  return { ...t, id: game.id, title: gameTitle(game), side: game.side }
}
function activeStudy(p: any, active: Study, archive: Study[]): Study {
  const start: Start = p.reviewStart
  if (!start) return active
  const game = (p.games as Game[]).findLast(
    (g) => (!start.gameId || g.id === start.gameId) && g.fen === start.fen && same(g.moves, start.moves),
  )
  const found = [active, ...archive].find((t) =>
    game ? t.id === game.id : t.fen === start.fen && same(t.lines[0], start.moves),
  )
  if (found) return { ...found, rematch: start.rematch, cursor: start.cursor ?? start.moves.length, line: 0 }
  if (game) return { ...fromGame(game), rematch: start.rematch, cursor: start.cursor ?? start.moves.length }
  return tree(start.fen, start.moves, start.cursor, 'Position from practice')
}
export default function Review() {
  const { p, set } = useDesk()
  const fallback = useMemo(() => tree(), [])
  const active: Study = p.review || fallback
  const archive: Study[] = p.reviews || []
  const t = useMemo(() => activeStudy(p, active, archive), [p.reviewStart, active])
  function open(next: Study) {
    const old: Study[] = [...archive]
    if (active.id !== next.id && (p.review || active.lines[0].length)) old.unshift(active)
    set({ reviewStart: null, review: next, reviews: old.filter((s) => s.id !== next.id) })
  }
  useEffect(() => {
    if (p.reviewStart) open(t)
  }, [p.reviewStart])
  return <StudyRoom key={t.id} t={t} archive={archive} open={open} />
}
function StudyRoom({ t, archive, open }: { t: Study; archive: Study[]; open: (t: Study) => void }) {
  const { p, set, play } = useDesk()
  const [tab, mode] = useState<Tab>('Moves')
  const [guided, guide] = useState(() => !!p.reviewStart?.guided)
  const [sample, demo] = useState(false)
  const [error, fail] = useState('')
  const [illustration, illustrate] = useState('')
  const [placement, place] = useState('')
  const [piece, choose] = useState('K')
  const [side, turn] = useState('w')
  const [castle, rights] = useState('-')
  const [deep, level] = useState(false)
  const [progress, work] = useState<[number, number] | null>(null)
  const cancel = useRef<AbortController | null>(null)
  const line = t.lines[t.line],
    fen = useMemo(() => position(t), [t.fen, line, t.cursor])
  const path = key(t),
    note = t.notes[path] || '',
    n = line.length,
    i = t.cursor
  const arrows = t.arrows[path] || []
  const report = t.report?.line === t.line ? t.report : undefined
  const found = report?.findings.find((f) => f.i === report.focus)
  const latest = (p.games as Game[]).at(-1)
  function reviewLatest() {
    if (!latest) return
    if (t.id === latest.id) return guide(true)
    set({ reviewStart: { gameId: latest.id, fen: latest.fen, moves: latest.moves, cursor: 0, guided: true } })
  }
  const playing = t.side
  const terminalHere = useMemo(() => {
    const r = replay(t.fen, prefix(t))
    return terminal(r.board, r.count)
  }, [t.fen, line, i])
  const turnHere = names[new Chess(fen).turn()]
  const noteForMove = useMemo(() => {
    if (tab !== 'Moves' || i === 0) return
    const before = replay(t.fen, line, i - 1).board
    return reactToMove(before.move(line[i - 1]))
  }, [t.fen, line, i, tab])
  const target = useMemo(() => {
    if (!t.rematch) return
    const g = (p.games as Game[]).find((g) => g.id === t.id)
    if (g) return rematchDrill(g)
  }, [p.games, t.id, t.rematch])
  const drill =
    target &&
    (i === target.index || i === target.index + 1) &&
    same(line.slice(0, target.index), t.lines[0].slice(0, target.index))
      ? target
      : undefined
  const picture = !drill && illustration === path ? noteForMove : undefined
  const overlay =
    tab === 'Analysis' && found?.candidate && found.i === i
      ? [found.candidate.best]
      : picture
        ? [...new Set([...arrows, ...picture.arrows])]
        : arrows
  const editing = tab === 'Editor'
  function patch(patch: Partial<Study>) {
    illustrate('')
    set({ review: { ...t, ...patch } })
  }
  function stop() {
    cancel.current?.abort()
    cancel.current = null
    work(null)
  }
  useEffect(() => () => cancel.current?.abort(), [])
  function show(next: Tab) {
    illustrate('')
    stop()
    fail('')
    mode(next)
    if (next === 'Editor') {
      const [pieces, c, r] = fen.split(' ')
      place(pieces)
      turn(c)
      rights(r)
    }
  }
  function load(next: Study) {
    show('Moves')
    open(next)
  }
  function seek(cursor: number) {
    stop()
    patch({ cursor })
  }
  function extend(uci: string[], cursor = i, step = uci.length) {
    try {
      stop()
      const next = branch({ ...t, cursor }, uci)
      patch({ ...next, cursor: cursor + step })
      show('Moves')
    } catch (e) {
      fail(String(e))
    }
  }
  function addNote(value: string) {
    patch({ notes: { ...t.notes, [path]: value } })
  }
  function annotate(next: string[]) {
    // Explanatory arrows are transient and never part of the user's PGN.
    const keep = picture ? next.filter((u) => arrows.includes(u) || !picture.arrows.includes(u)) : next
    patch({ arrows: { ...t.arrows, [path]: keep } })
  }
  async function analyse(all: boolean) {
    if (!note.trim()) {
      fail('Write your idea first, even if it is only a guess.')
      return
    }
    const controller = (cancel.current = new AbortController())
    const todo = all ? line.map((_, idx) => idx) : [i]
    work([0, todo.length])
    fail('')
    try {
      const findings: Finding[] = []
      for (const index of todo) {
        const f = await analyseAt(search, t.fen, line, index, deep, controller.signal)
        controller.signal.throwIfAborted()
        findings.push(f)
        work([findings.length, todo.length])
      }
      const focus =
        priorities(findings, playing).turns[0]?.i ??
        findings.find((f) => f.move && f.candidate && f.move !== f.candidate.best)?.i ??
        findings[0].i
      patch({ cursor: focus, report: { findings, focus, line: t.line } })
    } catch (e) {
      if (!controller.signal.aborted) fail('Analysis stopped. ' + String(e))
    } finally {
      if (cancel.current === controller) {
        cancel.current = null
        work(null)
      }
    }
  }
  const meta = report ? priorities(report.findings, playing) : null
  const firstDiff = (alt: string[]) => {
    const j = alt.findIndex((u, k) => t.lines[0][k] !== u)
    return j < 0 ? 0 : j
  }

  const variations = useMemo(
    () =>
      t.lines.map((moves, index) => {
        if (!index) return 'Main line'
        const j = firstDiff(moves)
        const root = replay(t.fen, moves, j).board.fen()
        return 'Variation ' + index + ' · ' + san(root, moves.slice(j, j + 3)).join(' ')
      }),
    [t.fen, t.lines],
  )
  if (sample || guided) {
    const recorded = t.line === 0 ? (p.games as Game[]).find((g) => g.id === t.id) : undefined
    return (
      <OwlReview
        game={sample ? undefined : recorded}
        fen={sample ? DEFAULT_POSITION : (recorded?.fen ?? t.fen)}
        moves={sample ? sampleMoves : (recorded?.moves ?? line)}
        side={sample ? 'w' : (recorded?.side ?? playing ?? new Chess(t.fen).turn())}
        exit={() => {
          guide(false)
          demo(false)
        }}
      />
    )
  }
  return (
    <Stage
      title="Review"
      subtitle={t.title}
      fen={t.fen}
      moves={line}
      cursor={i}
      onMove={(u) => extend([u])}
      flip={playing === 'b'}
      arrows={overlay}
      trail={
        picture
          ? reactionTrail(picture, path)
          : tab === 'Moves' && i > 0
            ? practiceTrail(line[i - 1], 'ready', i)
            : undefined
      }
      onArrows={tab === 'Analysis' ? undefined : annotate}
      locked={!!progress || editing}
      setup={editing ? placement : undefined}
      onSquare={
        editing
          ? (sq) => {
              place(editPlacement(placement, sq, piece))
              return true
            }
          : undefined
      }
      onCursor={seek}
      hideMoves={tab !== 'Moves'}
      actions={
        <>
          <button onClick={() => show('Files')}>
            <FolderOpen size={16} /> Open
          </button>
          <button onClick={() => show('Editor')}>
            <PencilRuler size={16} /> Set up
          </button>
          {!editing && !terminalHere && (
            <button className="primary" onClick={() => play(fen)}>
              <Play size={16} /> Play from here
            </button>
          )}
        </>
      }
    >
      <div className="stack review-tools">
        <div className="review-tabs" role="group" aria-label="Review tools">
          {(['Moves', 'Notes', 'Analysis', 'Files'] as const).map((a) => (
            <button aria-pressed={tab === a} key={a} onClick={() => show(a)}>
              {a}
            </button>
          ))}
        </div>
        {error && (
          <p className="note" role="alert">
            {error}
          </p>
        )}
        {editing ? (
          <>
            <h2>Place the pieces</h2>
            <p>Pick a piece, then a square. Include both kings.</p>
            {['KQRBNP', 'kqrbnp'].map((row) => (
              <div className="review-pieces" key={row}>
                {[...row].map((ch) => {
                  const colour = ch === ch.toUpperCase() ? 'w' : 'b',
                    id = colour + ch.toLowerCase()
                  const name =
                    names[colour] +
                    ' ' +
                    (
                      { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' } as Record<
                        string,
                        string
                      >
                    )[ch.toLowerCase()]
                  return (
                    <button key={ch} aria-label={name} aria-pressed={piece === ch} onClick={() => choose(ch)}>
                      <img src={'./' + id + '.svg'} alt={name} />
                    </button>
                  )
                })}
              </div>
            ))}
            <div className="row">
              <button aria-pressed={piece === '.'} onClick={() => choose('.')}>
                Eraser
              </button>
              <button
                onClick={() => {
                  place('8/8/8/8/8/8/8/8')
                  rights('-')
                }}
              >
                Clear board
              </button>
              <button
                onClick={() => {
                  place(DEFAULT_POSITION.split(' ')[0])
                  rights('KQkq')
                  turn('w')
                }}
              >
                Initial
              </button>
            </div>
            <label>
              To move
              <select value={side} onChange={(e) => turn(e.target.value)}>
                <option value="w">White</option>
                <option value="b">Black</option>
              </select>
            </label>
            <label>
              Castling rights
              <input maxLength={4} value={castle} onChange={(e) => rights(e.target.value)} />
            </label>
            <small>
              K and Q allow White to castle on each side. Use k and q for Black, or a dash for none. Paste a
              full FEN in Files for en passant and move numbers.
            </small>
            <button
              className="primary"
              onClick={() => {
                try {
                  load(tree([placement, side, castle || '-', '-', 0, 1].join(' '), [], 0, 'Set-up position'))
                } catch (e) {
                  fail(String(e))
                }
              }}
            >
              Use position
            </button>
            <button onClick={() => show('Moves')}>Cancel setup</button>
          </>
        ) : tab === 'Files' ? (
          <Files t={t} archive={archive} open={load} fail={fail} />
        ) : (
          <>
            {t.lines.length > 1 && (
              <label>
                Line
                <select
                  disabled={!!progress}
                  value={t.line}
                  onChange={(e) => {
                    const which = +e.target.value
                    patch({
                      line: which,
                      cursor: Math.min(t.lines[which].length, which ? firstDiff(t.lines[which]) + 1 : i),
                    })
                  }}
                >
                  {variations.map((label, j) => (
                    <option key={j} value={j}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {tab === 'Moves' ? (
              <>
                {!n ? (
                  <>
                    <h2>Explore a position</h2>
                    <p>Move a piece or open a game to replay it.</p>
                    <button className="primary" onClick={() => show('Files')}>
                      Open game or position
                    </button>
                    {latest ? (
                      <ReviewButton label="Review last game" onClick={reviewLatest} />
                    ) : (
                      <ReviewButton label="Try a sample game" onClick={() => demo(true)} />
                    )}
                  </>
                ) : (
                  <>
                    {!drill && <ReviewButton label="Review with owl" onClick={() => guide(true)} />}
                    {terminalHere && <h3>{terminalHere.reason}</h3>}
                    {drill ? (
                      <RematchDrill
                        drill={drill}
                        attempt={i === drill.index ? undefined : line[i - 1]}
                        reset={() => patch({ cursor: drill.index, line: 0 })}
                        follow={(u) => extend([u])}
                      />
                    ) : (
                      <>
                        {noteForMove && (
                          <GameReaction
                            notes={[noteForMove]}
                            side={playing}
                            visible={!!picture}
                            toggle={() => illustrate(picture ? '' : path)}
                          />
                        )}
                        <details>
                          <summary>Try a different move</summary>
                          <small>
                            Go back in History, then play your idea. Your original line stays saved.
                          </small>
                        </details>
                      </>
                    )}
                    <button className="primary" onClick={() => show('Analysis')}>
                      Analyse game
                    </button>
                    {!drill && latest && latest.id !== t.id && (
                      <button className="link" onClick={reviewLatest}>
                        Review last game
                      </button>
                    )}
                  </>
                )}
                {note && <p className="note review-note">{note}</p>}
                {!!arrows.length && <button onClick={() => annotate([])}>Clear arrows</button>}
              </>
            ) : (
              <>
                <div className="row">
                  <button aria-label="Back one move" disabled={!i || !!progress} onClick={() => seek(i - 1)}>
                    <ChevronLeft size={15} />
                  </button>
                  <small>{turnHere} to move</small>
                  <button
                    aria-label="Forward one move"
                    disabled={i === n || !!progress}
                    onClick={() => seek(i + 1)}
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
                {tab === 'Notes' && (
                  <>
                    <label>
                      Study name
                      <input
                        value={t.title}
                        maxLength={130}
                        onChange={(e) => patch({ title: e.target.value })}
                      />
                    </label>
                    <p>
                      {document.documentElement.hasAttribute('data-mobile')
                        ? 'Tap ↗ above the board and drag to draw. Tap ↗ again to play.'
                        : 'Right-drag to mark a line.'}{' '}
                      Draw it again to remove it.
                    </p>
                    {!!arrows.length && <button onClick={() => annotate([])}>Clear arrows</button>}
                  </>
                )}
                <label>
                  {tab === 'Analysis' ? 'What changed? Explain your idea first.' : 'Comment at this position'}
                  <textarea
                    value={note}
                    rows={tab === 'Analysis' ? 2 : 6}
                    disabled={!!progress}
                    maxLength={5000}
                    placeholder="I thought I could take the pawn because…"
                    onChange={(e) => {
                      fail('')
                      addNote(e.target.value)
                    }}
                  />
                </label>
                {tab === 'Notes' ? (
                  <small>Notes and arrows are saved here and included in exported PGN.</small>
                ) : progress ? (
                  <div className="stack" role="status">
                    <strong>
                      Stockfish · {progress[0]} of {progress[1]} checked
                    </strong>
                    <progress value={progress[0]} max={progress[1]} />
                    <button onClick={stop}>Cancel analysis</button>
                  </div>
                ) : (
                  <>
                    <label>
                      Search
                      <select
                        value={deep ? 'deep' : 'quick'}
                        onChange={(e) => level(e.target.value === 'deep')}
                      >
                        <option value="quick">Quick · up to depth 9</option>
                        <option value="deep">Deeper · up to depth 15</option>
                      </select>
                    </label>
                    <div className="row">
                      {!terminalHere && (
                        <button className="primary" onClick={() => analyse(false)}>
                          {i === n ? 'Analyse position' : 'Compare next move'}
                        </button>
                      )}
                      {!!n && (
                        <button className={terminalHere ? 'primary' : ''} onClick={() => analyse(true)}>
                          Analyse full line
                        </button>
                      )}
                    </div>
                    {terminalHere && !n && <p>{terminalHere.reason}. No further play to analyse.</p>}
                    {report && meta && found && (
                      <>
                        {report.findings.length > 1 && (
                          <>
                            <h3>
                              {meta.turns.length} turning points · {meta.sample} {playing ? 'of your ' : ''}
                              moves
                            </h3>
                            <p className="note">
                              <strong>Tomorrow</strong>
                              <br />
                              {meta.priority}
                              {meta.count > 1 ? ' This recurred ' + meta.count + ' times.' : ''}
                            </p>
                          </>
                        )}
                        <label>
                          Inspect a move
                          <select
                            value={found.i}
                            onChange={(e) =>
                              patch({
                                cursor: +e.target.value,
                                report: { ...report, focus: +e.target.value },
                              })
                            }
                          >
                            {report.findings.map((f) => (
                              <option key={f.i} value={f.i}>
                                {f.num} {f.move ? san(f.fen, [f.move])[0] : ''} · {f.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        {found.i !== i ? (
                          <button onClick={() => seek(found.i)}>Show analysed position</button>
                        ) : (
                          <FindingView f={found} follow={(pv, count) => extend(pv, found.i, count)} />
                        )}
                      </>
                    )}
                    <small>
                      Scores are from White’s side. Search depth is an engine limit. A short search can miss a
                      better idea.
                    </small>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Stage>
  )
}

function FindingView({ f, follow }: { f: Finding; follow: (line: string[], n: number) => void }) {
  const { p, go } = useDesk()
  const retry = alternative(f)
  const existing = p.retries.find((r) => r.fen === f.fen)
  function save() {
    if (!retry) return
    const id = existing?.id || crypto.randomUUID()
    const retries = existing ? p.retries : [...p.retries, { ...retry, id }]
    // This report has already shown the solution. Only a subsequent recall
    // after the scheduled interval is eligible for independent credit.
    const attempts = [...p.attempts, record(p.attempts, 'puzzle', id, retry.themes, 'revealed')]
    go('puzzles', {
      retries,
      attempts,
      train: { ...p.train, puzzles: { id, practice: true, revealed: true, filter: { queue: 'Personal' } } },
    })
  }
  function pv(label: string, r: SearchResult) {
    const path = r.pv.slice(0, 7)
    return (
      <section className="review-variation">
        <strong>{label}</strong>
        <div className="row">
          {san(f.fen, path).map((s, j) => (
            <button key={j} onClick={() => follow(path, j + 1)}>
              {s}
            </button>
          ))}
        </div>
        <small>
          {evaluation(r)} · depth {r.depth}
        </small>
      </section>
    )
  }
  const sameMove = f.actual?.best === f.candidate?.best
  return (
    <>
      {f.actual && !sameMove && pv('Played move and possible reply', f.actual)}
      {f.actual && !sameMove && f.actual.pv.length > 1 && (
        <p>{explain(replay(f.fen, f.actual.pv, 1).board.fen(), f.actual.pv[1])}</p>
      )}
      {f.candidate && pv(sameMove ? 'Played · Stockfish agrees' : 'Stockfish suggests', f.candidate)}
      {f.candidate && <p>{difference(f) || explain(f.fen, f.candidate.best)}</p>}
      {retry && (
        <button className="primary wide" onClick={save}>
          {existing ? 'Retry this position' : 'Save and retry mistake'}
        </button>
      )}
      {f.candidate && <small>Choose a move above to follow its line. Other variations stay saved.</small>}
    </>
  )
}
function Files({
  t,
  archive,
  open,
  fail,
}: {
  t: Study
  archive: Study[]
  open: (t: Study) => void
  fail: (s: string) => void
}) {
  const { p, notify } = useDesk()
  const [kind, type] = useState<'pgn' | 'fen'>('pgn')
  const [source, write] = useState('')
  const games = [...(p.games as Game[])].reverse()
  async function load(file = false) {
    try {
      const text = file ? await window.bw.importText(kind) : source
      if (text === null) return
      open(kind === 'fen' ? tree(text, [], 0, 'Imported position') : parsePgn(text))
    } catch (e) {
      fail(String(e))
    }
  }
  async function save(copy: boolean) {
    try {
      const text = kind === 'pgn' ? writePgn(t) : position(t)
      if (copy) {
        await window.bw.copy(text)
        notify(kind.toUpperCase() + ' copied.')
      } else if (await window.bw.exportText(kind, text)) notify('Saved ' + kind.toUpperCase() + '.')
    } catch (e) {
      fail(String(e))
    }
  }
  return (
    <>
      <h3>Games & positions</h3>
      {!!games.length && (
        <label>
          Finished games
          <select
            value=""
            onChange={(e) => {
              const g = games.find((game) => game.id === e.target.value)
              if (g) open([t, ...archive].find((a) => a.id === g.id) || fromGame(g))
            }}
          >
            <option disabled value="">
              Open a game…
            </option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {gameTitle(g)}
              </option>
            ))}
          </select>
        </label>
      )}
      {!!archive.length && (
        <label>
          Other studies
          <select
            value=""
            onChange={(e) => {
              const study = archive.find((a) => a.id === e.target.value)
              if (study) open(study)
            }}
          >
            <option disabled value="">
              Open a study…
            </option>
            {archive.map((a, j) => (
              <option key={a.id} value={a.id}>
                {j + 1} · {a.title || 'Untitled'} · {a.lines[0].length} plies
              </option>
            ))}
          </select>
        </label>
      )}
      <button onClick={() => open(tree())}>New analysis board</button>
      <div className="match-pair">
        {(['pgn', 'fen'] as const).map((v) => (
          <button
            key={v}
            className={v === kind ? 'primary' : ''}
            onClick={() => {
              type(v)
              fail('')
              write('')
            }}
          >
            {v === 'pgn' ? 'PGN · game' : 'FEN · position'}
          </button>
        ))}
      </div>
      <textarea
        rows={4}
        aria-label="Paste game or position"
        placeholder={'Paste ' + kind.toUpperCase() + ' here'}
        value={source}
        onChange={(e) => write(e.target.value)}
      />
      <div className="row">
        <button className="primary" disabled={!source.trim()} onClick={() => load()}>
          Load pasted {kind.toUpperCase()}
        </button>
        <button onClick={() => load(true)}>Import {kind.toUpperCase()}</button>
      </div>
      <small>
        {kind === 'pgn'
          ? 'PGN includes all saved variations, comments, arrows and headers.'
          : 'FEN is the single position currently shown.'}
      </small>
      <div className="row">
        <button onClick={() => save(true)}>Copy {kind.toUpperCase()}</button>
        <button onClick={() => save(false)}>Export {kind.toUpperCase()}</button>
      </div>
    </>
  )
}
