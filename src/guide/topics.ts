import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Crown,
  Crosshair,
  Grid2X2,
  House,
  Layers,
  MessagesSquare,
  Play,
  Puzzle,
  Settings,
  Trophy,
} from 'lucide-react'
import dashboard from './dashboard.json'
import training from './training.json'
import games from './games.json'
import board from './board.json'

export const chapters = { ...dashboard, ...training, ...games, ...board }
export type Topic = keyof typeof chapters
export type Slide = (typeof chapters)[Topic][number]

export const topics: Record<Topic, { name: string; icon: typeof House; why: string; tags?: string }> = {
  home: {
    name: 'Quick start',
    icon: House,
    why: 'Warm up or jump back into your lesson.',
    tags: 'home welcome start here beginner',
  },
  board: {
    name: 'Board basics',
    icon: Grid2X2,
    why: 'See whose turn it is and use the controls above the board.',
    tags: 'coordinates rank file legal moves arrow dots drag',
  },
  today: {
    name: 'Today',
    icon: CalendarDays,
    why: 'Pick a practice plan that fits the time you have.',
    tags: 'daily timer schedule personal puzzle mistakes retry your focus',
  },
  learn: {
    name: 'Learn',
    icon: BookOpen,
    why: 'Learn one idea at a time, then try it on the board.',
    tags: 'course chapter map practise lessons curriculum tutorial',
  },
  puzzles: {
    name: 'Puzzles',
    icon: Puzzle,
    why: 'Find a strong move in a real game position.',
    tags: 'tactics rating filters solution',
  },
  lab: {
    name: 'Think Ahead',
    icon: Crosshair,
    why: 'Picture your move, their reply and your next move.',
    tags: 'calculation prediction predict reply visualise plan',
  },
  play: {
    name: 'Play',
    icon: Play,
    why: 'Play the computer or share the board with a friend.',
    tags: 'ai bot opponent difficulty match clock pass and play',
  },
  review: {
    name: 'Review',
    icon: Layers,
    why: 'Spot the mistake, see the reply and try a better move.',
    tags: 'import analysis analyse engine export review owl mistakes retry turning points',
  },
  progress: {
    name: 'Progress',
    icon: ChartNoAxesColumnIncreasing,
    why: 'See what’s improving and what to practise next.',
    tags: 'stats statistics achievements',
  },
  arena: {
    name: 'Challenge room',
    icon: Trophy,
    why: 'Practise spotting threats before they cost you a game.',
    tags: 'rematch traps challenges',
  },
  study: {
    name: 'King’s escape',
    icon: Crown,
    why: 'Play through three ways a king hunt can end.',
    tags: 'king escape case study checkmate',
  },
  coach: {
    name: 'Coach',
    icon: MessagesSquare,
    why: 'Ask the owl about a position or a move.',
    tags: 'explain owl notation symbols meaning',
  },
  settings: {
    name: 'Settings',
    icon: Settings,
    why: 'Adjust how Boardwise looks, sounds and saves your work.',
    tags: 'preferences font volume sync pairing onboarding reset',
  },
}

export const order = Object.keys(topics) as Topic[]
export function locate(topic: Topic, phone: boolean) {
  if (topic === 'board') return phone ? 'More → Review' : 'Review'
  if (topic === 'home') return phone ? 'More → Boardwise' : 'Boardwise logo'
  if (topic === 'arena') return phone ? 'More → Challenge room' : 'Puzzles → Challenge room'
  return phone && !['today', 'learn', 'puzzles', 'play'].includes(topic)
    ? 'More → ' + topics[topic].name
    : topics[topic].name
}

const normalize = (s: string) => s.toLowerCase().replace(/['’]/g, '')
export function findTopics(query: string) {
  const terms = normalize(query).trim().split(/\s+/)
  return order
    .flatMap((id) => {
      const { name, tags, why } = topics[id]
      const heading = normalize(name + ' ' + (tags || ''))
      const steps = chapters[id].map((s) =>
        normalize(s.title + ' ' + s.text + ' ' + s.image.replaceAll('-', ' ')),
      )
      const all = [heading, normalize(why), ...steps].join(' ')
      if (!terms.every((t) => all.includes(t))) return []
      const match = steps.findIndex((s) =>
        terms.every((t) => s.includes(t) || name.toLowerCase().includes(t)),
      )
      return [
        {
          id,
          index: Math.max(0, match),
          hit: !!query.trim() && match >= 0 && !terms.every((t) => normalize(name).includes(t)),
          rank: terms.every((t) => heading.includes(t)) ? 0 : match >= 0 ? 1 : 2,
        },
      ]
    })
    .sort((a, b) => a.rank - b.rank)
}
