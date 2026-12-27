import type { PatternKey } from './patternFacts'

// Only these small observations cross a paired connection. In particular, an
// engine line, the side, game title and the position itself stay in the local cache.
export const memoryGames = 40
export const memoryReps = 120
type Entry = { id: string; at: number }
export type OwlMemory = {
  games: (Entry & { topics: PatternKey[] })[]
  reps: (Entry & { topic: PatternKey; solo: boolean })[]
}

function recent<T extends Entry>(a: T[] = [], b: T[] = [], limit: number) {
  const byId = new Map<string, T>()
  for (const item of [...a, ...b]) {
    const old = byId.get(item.id)
    // A tie can occur when two copies of a backup run the same short search.
    if (!old || item.at > old.at || (item.at === old.at && JSON.stringify(item) > JSON.stringify(old))) {
      byId.set(item.id, item)
    }
  }
  return [...byId.values()]
    .sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
    .slice(-limit)
}

export function mergeMemory(a?: OwlMemory, b?: OwlMemory): OwlMemory {
  return { games: recent(a?.games, b?.games, memoryGames), reps: recent(a?.reps, b?.reps, memoryReps) }
}
