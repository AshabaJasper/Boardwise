// Work in hundredths of a square. Flipping rotates the entire diagram, including the bends.
export type Point = { x: number; y: number }
type Board = Record<string, string>
type Pin = { square: string }
export function centre(square: string, flipped: boolean) {
  const x = (square.charCodeAt(0) - 97) * 100 + 50
  const y = (8 - Number(square[1])) * 100 + 50
  return flipped ? { x: 800 - x, y: 800 - y } : { x, y }
}

const mix = (a: Point, b: Point, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
})
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const xy = (p: Point) => p.x.toFixed(2) + ' ' + p.y.toFixed(2)

// Separate arrows that travel in opposite directions on the same line, e.g. a castle.
function opposing(other: string, a: Point, b: Point, flipped: boolean) {
  const c = centre(other.slice(0, 2), flipped),
    d = centre(other.slice(2, 4), flipped)
  const dx = b.x - a.x,
    dy = b.y - a.y
  const onLine = (v: Point) => (v.x - a.x) * dy === (v.y - a.y) * dx
  const along = (v: Point) => (v.x - a.x) * dx + (v.y - a.y) * dy
  return onLine(c) && onLine(d) && along(c) > along(d) && along(c) > 0 && along(d) < along(b)
}

export function boardRoutes(arrows: string[], flipped: boolean, pieces: Board, pins: Pin[] = [], label = '') {
  const moves = [
    ...new Set(arrows.filter((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)).map((m) => m.slice(0, 4))),
  ].filter((m) => m.slice(0, 2) !== m.slice(2))
  const inset = (sq: string, fallback: number) => {
    const pin = pins.some((p) => p.square === sq)
    if (pieces[sq]) return pin ? 42 : 38
    return pin ? 36 : sq === label ? 28 : fallback
  }

  return moves.map((move) => {
    const from = move.slice(0, 2),
      to = move.slice(2)
    const a = centre(from, flipped),
      b = centre(to, flipped)
    const dx = b.x - a.x,
      dy = b.y - a.y
    const knight = Math.abs(dx * dy) === 20000 && (pieces[from] || pieces[to])?.[1] === 'n'
    const control = mix(a, b, 0.5)
    if (knight) {
      // The long stride comes first. The piece's jump follows this same quadratic.
      control.x = Math.abs(dx) > Math.abs(dy) ? b.x : a.x
      control.y = Math.abs(dx) > Math.abs(dy) ? a.y : b.y
    } else if (moves.some((m) => m !== move && opposing(m, a, b, flipped))) {
      control.x -= (dy * 77) / distance(a, b)
      control.y += (dx * 77) / distance(a, b)
    }
    const point = (t: number) => mix(mix(a, control, t), mix(control, b, t), t)
    // Cut the curve at a radius around each piece or answer badge, not at a fixed time.
    const trim = (origin: Point, radius: number) => {
      let near = origin === a ? 0 : 1
      let far = 1 - near
      for (let i = 0; i < 12; i++) {
        const mid = (near + far) / 2
        if (distance(point(mid), origin) < radius) near = mid
        else far = mid
      }
      return far
    }
    const start = trim(a, inset(from, 9))
    const end = trim(b, inset(to, 4))
    const tail = point(start),
      tip = point(end)
    const size = Math.min(1, Math.max(0.66, distance(tail, tip) / 64), distance(tail, tip) / 30)
    // Stop inside the arrowhead. Keep the tangent exact even on very short moves.
    const neck = trim(b, inset(to, 4) + 14 * size)
    const bend = mix(mix(a, control, start), mix(control, b, start), neck)
    const tangent = mix(a, control, end),
      ahead = mix(control, b, end)
    const angle = (Math.atan2(ahead.y - tangent.y, ahead.x - tangent.x) * 180) / Math.PI
    const path = 'M' + xy(tail) + ' Q' + xy(bend) + ' ' + xy(point(neck))
    return { move, from, to, knight, path, tip, tail, size, angle }
  })
}

export type Route = ReturnType<typeof boardRoutes>[number]

// An occupied answer lives in an upper corner. Keep it away from approaching arrows.
export function pinLeft(square: string, routes: Route[], flipped: boolean) {
  const c = centre(square, flipped)
  const risk = (x: number) =>
    routes.reduce((sum, r) => {
      const close = r.from === square ? r.tail : r.to === square ? r.tip : undefined
      return close ? sum + Math.max(0, 46 - distance(close, { x: c.x + x, y: c.y - 28 })) : sum
    }, 0)
  return risk(29) > risk(-29)
}
