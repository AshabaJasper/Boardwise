// Produce the ordered teaching overlay in board coordinates so it follows a flip.
export function traceLine(move: string) {
  const [a, b, c, d] = move
  if (!/^[a-h][1-8][a-h][1-8]/.test(move)) return []
  const dx = c.charCodeAt(0) - a.charCodeAt(0),
    dy = Number(d) - Number(b)
  if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return [a + b, c + d]
  return Array.from(
    { length: Math.max(Math.abs(dx), Math.abs(dy)) + 1 },
    (_, i) => String.fromCharCode(a.charCodeAt(0) + i * Math.sign(dx)) + (Number(b) + i * Math.sign(dy)),
  )
}
