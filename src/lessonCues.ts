import type { TeachPlan } from './teachPlan'
import { traceLine } from './trails'

// One diagram owns the board at a time. A focus square may be a blocker,
// a previous location or a threatened piece. It needn't be a destination.
export type Diagram = { focus: string[]; path: string[]; arrows: string[]; move?: string }

// Coordinates in a caption can be marked without guessing a line between them.
export const references = (caption: string) => caption.match(/[a-h][1-8]\b/g) || []

export function diagram(focus: string[] = [], arrows: string[] = []): Diagram {
  return { focus, arrows, path: [...new Set(arrows.flatMap(traceLine))] }
}

export function answerDiagram(q: NonNullable<TeachPlan['choices']>) {
  const correct = q.options.find((o) => o.correct)!
  return diagram([...q.focus, correct.square], q.arrow ? [q.arrow] : [])
}

export function moveDiagram(move: string): Diagram {
  return { ...diagram([move.slice(0, 2), move.slice(2, 4)], [move.slice(0, 4)]), move }
}

export function resultDiagram(plan: TeachPlan, caption?: string) {
  const named = caption && references(caption)
  const focus = named && named.length ? named : plan.afterFocus
  return diagram(focus, plan.afterArrows)
}
