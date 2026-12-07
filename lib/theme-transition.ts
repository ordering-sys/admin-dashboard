/*
 * Smooth light/dark switching: the new theme spreads in a circle from the button that was
 * pressed, using the View Transitions API (the browser snapshots the old page and reveals the
 * new one, GPU-composited). Where the API is missing, or the visitor prefers reduced motion,
 * the theme simply switches at once, as before.
 *
 * apply() must change the page synchronously (set the attribute on <html>, and flush any React
 * state with flushSync) so the browser captures the new theme.
 * Same file in owner-website and admin-dashboard; the reveal animation lives in globals.css.
 */

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => { finished?: Promise<unknown> } }

/** On <html> while the reveal runs: the CSS turns off colour fades (see globals.css). */
export const THEME_SWITCHING_CLASS = 'theme-switching'

export function switchThemeSmoothly(apply: () => void, origin?: Element | null) {
  const doc = document as ViewTransitionDocument
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (typeof doc.startViewTransition !== 'function' || reducedMotion) {
    apply()
    return
  }
  // Centre of the button, as a share of the window, so it holds under any page zoom.
  const root = document.documentElement
  const rect = origin?.getBoundingClientRect()
  const x = rect && window.innerWidth ? ((rect.left + rect.width / 2) / window.innerWidth) * 100 : 50
  const y = rect && window.innerHeight ? ((rect.top + rect.height / 2) / window.innerHeight) * 100 : 0
  root.style.setProperty('--theme-x', `${x.toFixed(2)}%`)
  root.style.setProperty('--theme-y', `${y.toFixed(2)}%`)
  // Colour fades (transition: background-color ...) would make the browser capture the new
  // snapshot while elements still show the old colours, so the first reveal showed almost no
  // change and the page then jumped. Turn fades off until the reveal ends.
  root.classList.add(THEME_SWITCHING_CLASS)
  const done = () => root.classList.remove(THEME_SWITCHING_CLASS)
  try {
    const transition = doc.startViewTransition(apply)
    if (transition?.finished) transition.finished.then(done, done)
    else done()
  } catch {
    apply()
    done()
  }
}
