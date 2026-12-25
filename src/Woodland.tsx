export function Woodland() {
  return (
    <div className="woodland" aria-hidden="true">
      <img src="./woodland.png" alt="" draggable={false} />
      {[
        ['44%', '40%'],
        ['32%', '31%'],
        ['90%', '54%'],
        ['76%', '62%'],
        ['39%', '56%'],
        ['82%', '14%'],
      ].map(([left, top], i) => (
        <i key={i} style={{ left, top, animationDelay: -i * 1.75 + 's' }} />
      ))}
    </div>
  )
}
