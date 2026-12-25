import type { CSSProperties } from 'react'
import type { Route } from './boardRoutes'

type Props = {
  routes: Route[]
  danger: Set<string>
  preview: string
  beat?: string | number
  jump?: Route
}

// A pair of strokes keeps the edge continuous between shaft and head on every palette.
// Explicit heads also let short arrows shrink without shrinking long arcs.
const head = 'M-26 -14 Q-27 -17 -23 -15 L-1 -1.5 Q1 0 -1 1.5 L-23 15 Q-27 17 -26 14 L-21 0 Z'
export function BoardArrows({ routes, danger, preview, beat, jump }: Props) {
  return (
    <svg className="arrows board-routes" viewBox="0 0 800 800" aria-hidden="true">
      {jump && <path key={jump.move + beat} className="jump-wake" d={jump.path} pathLength="1" />}
      {routes.map(({ move, path, tip, size, angle, knight }, i) => {
        const transform = 'translate(' + tip.x + ' ' + tip.y + ') rotate(' + angle + ') scale(' + size + ')'
        const live = preview === move
        const props = { d: path, pathLength: 1 }
        return (
          <g
            key={move + '-' + beat + (live ? '-preview' : '')}
            data-move={move}
            className={[
              'route',
              danger.has(move) ? 'danger-route' : '',
              knight ? 'knight-route' : '',
              live ? 'preview-route' : '',
            ].join(' ')}
            style={{ '--stagger': Math.min(i, 3) * 68 + 'ms' } as CSSProperties}
          >
            <path {...props} className="route-edge" strokeWidth={11 * size + 4} />
            <path d={head} transform={transform} className="head-edge" strokeWidth="5" />
            <path {...props} className="draw-arrow" strokeWidth={11 * size} />
            <path d={head} transform={transform} className="route-head" strokeWidth="1" />
          </g>
        )
      })}
    </svg>
  )
}
