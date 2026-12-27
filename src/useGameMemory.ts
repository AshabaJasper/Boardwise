import { useEffect, useMemo, useState } from 'react'
import { search, useDesk } from './desk'
import { useGuideOpen } from './guide/Help'
import { localGames, rememberGame } from './personalPlan'
import { scanGame } from './reviewCoach'

// Yield Stockfish completely when the player leaves Today, starts a drill,
// opens the guide or starts a match. A finished scan is committed atomically.
export function useGameMemory(active: boolean, latestOnly = false) {
  const { p, set, info } = useDesk()
  const guide = useGuideOpen()
  const [failed, skip] = useState<string[]>([])
  const games = useMemo(() => localGames(p.games), [p.games])
  const pending = (latestOnly ? games.slice(0, 1) : games).filter(
    (g) => !p.owlCache?.some((c: { id: string }) => c.id === g.id) && !failed.includes(g.id),
  )
  const game = active && (!guide || info.tour) && pending[0]
  useEffect(() => {
    if (!game) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(
      async () => {
        try {
          const rows = await scanGame(search, game.fen, game.moves, game.side, signal, () => {})
          if (!signal.aborted) set((prev: any) => rememberGame(prev, game, rows))
        } catch {
          if (!signal.aborted) skip((ids) => [...ids, game.id])
        }
      },
      latestOnly ? 600 : 100,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [game, set, latestOnly])
  return { total: games.length, pending: pending.length, failed: failed.length, retry: () => skip([]) }
}
