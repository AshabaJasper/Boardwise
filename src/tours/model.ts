// A successful tour step requires BOTH a deliberate activation of the target
// and a postcondition in the live practice workspace (never the saved profile).
export type Target = (root: HTMLElement) => HTMLElement | null | undefined
export type Step = { target: Target; say: string; done: (root: HTMLElement, p: any) => boolean }
export type Tour = { seed: () => Record<string, any>; steps: Step[]; win: string }

function visible(element: HTMLElement) {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
}
const normalize = (s: string) => s.replace(/\s+/g, ' ').trim()
function matches(value: string, name: string | RegExp) {
  const label = normalize(value)
  return typeof name === 'string' ? label === normalize(name) : name.test(label)
}
export const css =
  (selector: string): Target =>
  (root) =>
    Array.from(root.querySelectorAll<HTMLElement>(selector)).find(visible)
export const button =
  (name: string | RegExp): Target =>
  (root) =>
    Array.from(root.querySelectorAll<HTMLElement>('button:not([data-square])')).find(
      (el) =>
        (matches(el.getAttribute('aria-label') || '', name) || matches(el.textContent || '', name)) &&
        visible(el),
    )
export const text =
  (name: string | RegExp, selector = '*'): Target =>
  (root) =>
    Array.from(root.querySelectorAll<HTMLElement>(selector))
      .reverse()
      .find((el) => matches(el.textContent || '', name) && visible(el))
export const square = (sq: string) => css('[data-square="' + sq + '"]')
export const selected = (sq: string) => (root: HTMLElement) =>
  !!square(sq)(root)?.classList.contains('selected')
