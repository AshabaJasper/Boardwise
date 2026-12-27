import '../src/mobileBridge'
import '../src/main'
import '../src/mobile.css'
import './install.css'

// Stage handles a square on pointerup. WebKit can then send a second click
// to a different control if the result scrolls the board under the finger.
// Live tours deliberately use clicks instead, one square at a time.
document.addEventListener(
  'touchend',
  (event) => {
    const target = event.target
    if (
      event.cancelable &&
      target instanceof Element &&
      target.closest('.board-visuals [data-square]') &&
      !target.closest('.live-tour')
    ) {
      event.preventDefault()
    }
  },
  { passive: false, capture: true },
)
