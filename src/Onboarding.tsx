import { useState, useEffect } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Crown,
  Footprints,
  Trophy,
  Zap,
  RotateCcw,
} from 'lucide-react'
import { HelpButton } from './guide/Help'
import { useDesk } from './desk'
import { recommendation, startPatch } from './journey'
import { Burst, Owl, TutorAudio, useDigits } from './Feedback'
import { Woodland } from './Woodland'
import { cue } from './sound'
import './onboarding.css'
import { phone, PhoneInstall } from './PhoneInstall'
import { LinkDevice } from './SyncCard'

const squares = Array.from('4321', (r) => Array.from('abcd', (f) => f + r)).flat()
const pieces: Record<string, [string, string]> = {
  a1: ['wn', 'White knight'],
  c1: ['wr', 'White rook'],
  d1: ['wb', 'White bishop'],
  c4: ['bp', 'Black pawn'],
}
const targets = [
  ['a1', 'c1', 'd1'],
  ['a3', 'd3', 'c4'],
]
const prompts = ['Find the rook', 'Take the black pawn', 'Pick your next move']
const hints = [
  'It looks like a castle tower.',
  'Rooks slide straight. Land on the pawn.',
  'You can switch any time.',
]
const misses: Record<string, string> = {
  a1: 'That’s a knight. Look for a flat top.',
  d1: 'That’s a bishop. Find the little tower.',
  a3: 'That’s a diagonal. Go straight up.',
  d3: 'The rook can’t turn. Stay in its column.',
}

export function Onboarding() {
  const { p, go } = useDesk()
  const { lesson, resuming } = recommendation(p)
  const [stage, step] = useState(0)
  const [wrong, miss] = useState('')
  const [tryId, pulse] = useState(0)
  const hasPlayed = Object.keys(p.done).length > 0 || resuming
  const finish = stage === 2
  const [landed, land] = useState(false)
  const animate = p.prefs.motion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (!finish || !animate) return
    const timer = window.setTimeout(() => land(true), 570)
    return () => clearTimeout(timer)
  }, [finish, animate])
  const replay = !!p.introOpen
  const options = targets[stage] || []
  function choose(n: number) {
    const sq = options[n]
    if (!sq) return
    pulse((k) => k + 1)
    if (misses[sq]) {
      cue('retry', p.prefs)
      miss(sq)
      return
    }
    cue(stage === 1 ? 'capture' : 'success', p.prefs)
    miss('')
    step(stage + 1)
  }
  useDigits(finish ? 0 : 3, choose)
  function visit(page: string, patch: object = {}) {
    cue('step', p.prefs)
    go(page, patch)
  }
  const home = () => visit('learn', { guideOpen: true })
  const cards = [
    {
      icon: BookOpen,
      name: resuming ? 'Resume lesson' : hasPlayed ? 'Next lesson' : 'Learn the basics',
      sub: lesson.title,
      click: () => visit('learn', startPatch(p, lesson)),
    },
    {
      icon: Trophy,
      name: 'Train for a rematch',
      sub: 'Spot traps and save your king',
      click: () => visit('puzzles', { arenaOpen: true }),
    },
    { icon: Zap, name: 'Quick warm-up', sub: 'Three taps on a mini board', click: home },
  ]
  return (
    <div className="intro-shell">
      <div className="intro-top">
        <div className="intro-logo">
          <img src="./logo.svg" alt="" />
          Boardwise
        </div>
        <div className="intro-marks" aria-label={'Step ' + (stage + 1) + ' of 3'}>
          {['Find', 'Capture', 'Choose'].map((label, i) => (
            <span
              key={label}
              aria-current={i === stage ? 'step' : undefined}
              className={i < stage ? 'past' : ''}
            >
              <b>{i < stage ? <Check /> : i + 1}</b>
              {label}
            </span>
          ))}
        </div>
        <div>
          <HelpButton />
          <TutorAudio compact />
          <button className="link" onClick={replay ? () => visit('settings') : home}>
            {replay ? 'Back to settings' : 'Skip intro'} <ArrowRight size={17} />
          </button>
        </div>
      </div>
      <div className="intro-main">
        <section className="intro-card">
          <div className="intro-copy">
            <div className="intro-view">
              <Woodland />
              <div className="qs-float">
                <Owl mood={wrong ? 'again' : stage ? 'right' : 'ready'} />
              </div>
            </div>
            <div className="intro-message" aria-live="polite" key={tryId}>
              <strong>
                {wrong ? (
                  <>
                    <RotateCcw /> Try again
                  </>
                ) : finish ? (
                  <>
                    <Crown /> You made a capture!
                  </>
                ) : stage ? (
                  <>
                    <Check /> That’s the rook!
                  </>
                ) : (
                  <>
                    <Footprints /> {hasPlayed ? 'Welcome back' : 'Welcome to Boardwise'}
                  </>
                )}
              </strong>
              <h1>{prompts[stage]}</h1>
              <p>{misses[wrong] || hints[stage]}</p>
            </div>
          </div>
          <div className="intro-play">
            {finish && (landed || !animate) ? (
              <div className="intro-routes">
                <span className="intro-capture">
                  <img src="./wr.svg" alt="White rook" />
                  <ArrowRight />
                  <img src="./bp.svg" alt="Black pawn" />
                  <span>
                    <Check />
                    <Burst />
                  </span>
                </span>
                {cards.map(({ icon: Icon, name, sub, click }) => (
                  <button key={name} onClick={click}>
                    <i>
                      <Icon />
                    </i>
                    <span>
                      <b>{name}</b>
                      <small>{sub}</small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div
                  className={finish ? 'intro-board intro-landing' : 'intro-board'}
                  role="group"
                  aria-label="Practice board"
                >
                  {squares.map((sq, i) => {
                    const n = options.indexOf(sq),
                      item = pieces[sq]
                    const className =
                      'intro-tile ' +
                      ((i + Math.floor(i / 4)) % 2 ? 'shade ' : '') +
                      (stage && sq === 'c1' ? 'marked ' : '') +
                      (sq === wrong ? 'missed ' : '')
                    const piece = item ? <img alt="" src={'./' + item[0] + '.svg'} draggable={false} /> : null
                    return n < 0 ? (
                      <span key={sq} className={className}>
                        {piece}
                      </span>
                    ) : (
                      <button
                        key={sq}
                        className={className}
                        onClick={() => choose(n)}
                        aria-label={'Option ' + (n + 1) + ', ' + (item?.[1] || sq)}
                      >
                        {piece}
                        <b>{n + 1}</b>
                      </button>
                    )
                  })}
                </div>
                <div className="intro-numbers" style={{ visibility: finish ? 'hidden' : 'visible' }}>
                  Tap a number or press{' '}
                  {[1, 2, 3].map((n) => (
                    <button key={n} disabled={finish} onClick={() => choose(n - 1)}>
                      {n}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
      <div className="intro-foot">
        {phone && !replay && <LinkDevice compact />}
        {phone ? (
          <PhoneInstall compact />
        ) : finish ? (
          'Today keeps track of your practice. Settings lets you replay this intro.'
        ) : (
          'Try as often as you like. This won’t affect your score.'
        )}
      </div>
    </div>
  )
}
