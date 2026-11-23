/*
 * Page scale for large screens and browser zoom, decided before the first paint.
 *
 * The site is designed for screens up to 1440px wide.
 * - Large windows (big monitors, TVs): the whole page is scaled up uniformly with CSS zoom, so
 *   text, cards, artwork and spacing keep the proportions of the design instead of a small
 *   column floating in a wide page.
 * - Browser zoom (Ctrl + / Ctrl −) works smoothly at every step on top of the window's scale.
 *   On-screen scale S (base = the window's scale at 100%):
 *     zoom in   S = base + (zoom − 1)     each step adds the same as on a normal site, up to
 *                                         a ceiling: base + 1 (what 200% gives on a normal
 *                                         site), and never so big that less than 400 CSS px of
 *                                         page height stays visible; past it, Ctrl + holds
 *                                         instead of breaking the layout (300%, 500% …)
 *     90%, 80%  S = base × zoom           shrinks like any site
 *     below 80% S = base × 0.8            holds, so the page never turns tiny (desktop
 *                                         windows at least 1024px wide at 100%)
 *   and the layout reflows as it grows, so people who need larger text get it.
 * - Phones, tablets and laptops at 100%: never scaled.
 *
 * The browser's zoom level is read from outerWidth ÷ innerWidth (Chromium and Safari report the
 * window in screen pixels and the viewport in CSS pixels) and snapped to the real zoom steps;
 * when that is not possible (Firefox, docked dev tools, phones, pages inside a frame such as the
 * admin's template preview, whose outerWidth is the parent window's) it is taken as 100%, which
 * falls back to scaling by the viewport width alone.
 *
 * CSS zoom does not adjust viewport units, so stylesheets size things with --vw / --vh /
 * --dvh / --svh (defined in app/globals.css), which divide by --page-zoom.
 *
 * installPageScale() is the runtime. It runs twice, harmlessly:
 * - inline in <head> (PAGE_SCALE_BOOT_SCRIPT, its own source) so the first paint is already
 *   at the right scale;
 * - from <PageScaleSync /> once the app starts, for tabs that loaded the page before this
 *   script existed and kept navigating client-side.
 * The first run installs a resize listener (zooming fires resize); later runs do nothing.
 * pageZoomFor() is the same rule for tests. Same file in owner-website and admin-dashboard.
 */

export const DESIGN_WIDTH = 1440
export const MAX_PAGE_ZOOM = 6
/** Desktop windows at least this wide (at 100%) stop shrinking below ZOOM_OUT_FLOOR. */
export const ZOOM_OUT_LOCK_WIDTH = 1024
/** Zooming out shrinks the page down to this browser zoom level, then holds. */
export const ZOOM_OUT_FLOOR = 0.8
/** Zooming in stops growing once less than this much page height (CSS px) would stay visible. */
export const MIN_VISIBLE_HEIGHT = 400
/** Browser zoom steps (Chromium, Safari, Firefox share these). */
export const BROWSER_ZOOM_LEVELS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5]

/** The browser zoom level, or 1 when it cannot be told apart from the window size. */
export function browserZoomFor(innerWidth: number, outerWidth: number) {
  if (!(innerWidth > 0) || !(outerWidth > 0)) return 1
  const ratio = outerWidth / innerWidth
  let best = 1
  let bestError = 0.03 // within 3% of a real zoom step, or it is window chrome / dev tools
  for (const level of BROWSER_ZOOM_LEVELS) {
    const error = Math.abs(ratio / level - 1)
    if (error < bestError) { best = level; bestError = error }
  }
  return best
}

/** CSS zoom for <html>. canReadZoom: a top-level page with a mouse (not a phone, tablet or frame). */
export function pageZoomFor(innerWidth: number, outerWidth = innerWidth, canReadZoom = true, innerHeight = Infinity) {
  const browserZoom = canReadZoom ? browserZoomFor(innerWidth, outerWidth) : 1
  const naturalWidth = innerWidth * browserZoom // the window's width at 100%
  const base = naturalWidth > DESIGN_WIDTH ? naturalWidth / DESIGN_WIDTH : 1
  let scale = browserZoom >= 1 ? base + (browserZoom - 1) : base * browserZoom
  if (browserZoom > 1) scale = Math.min(scale, Math.max(Math.min(browserZoom, 1.5) + base - 1, Math.min(base + 1, (innerHeight * browserZoom) / MIN_VISIBLE_HEIGHT)))
  if (browserZoom < ZOOM_OUT_FLOOR && naturalWidth >= ZOOM_OUT_LOCK_WIDTH) scale = base * ZOOM_OUT_FLOOR
  // The browser already applies its own zoom; <html> adds the rest.
  return Math.min(MAX_PAGE_ZOOM, Math.round((scale / browserZoom) * 1000) / 1000)
}

/** Self-contained (its source is inlined into <head>): no imports, constants written out. */
export function installPageScale() {
  try {
    const win = window as Window & { __pageScale?: boolean }
    if (win.__pageScale || !(window.CSS && CSS.supports && CSS.supports('zoom', '2'))) return
    win.__pageScale = true
    const root = document.documentElement
    const levels = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5]
    const fine = window.matchMedia ? window.matchMedia('(pointer: fine)') : null
    const topLevel = window.top === window // in a frame, outerWidth is the parent window's
    let frame = 0
    const apply = () => {
      frame = 0
      const inner = window.innerWidth
      const outer = window.outerWidth
      let browserZoom = 1
      if (topLevel && fine && fine.matches && inner > 0 && outer > 0) {
        let bestError = 0.03
        for (const level of levels) {
          const error = Math.abs(outer / inner / level - 1)
          if (error < bestError) { browserZoom = level; bestError = error }
        }
      }
      const natural = inner * browserZoom
      const base = natural > 1440 ? natural / 1440 : 1
      let scale = browserZoom >= 1 ? base + (browserZoom - 1) : base * browserZoom
      if (browserZoom > 1) scale = Math.min(scale, Math.max(Math.min(browserZoom, 1.5) + base - 1, Math.min(base + 1, (window.innerHeight * browserZoom) / 400)))
      if (browserZoom < 0.8 && natural >= 1024) scale = base * 0.8
      const zoom = Math.min(6, Math.round((scale / browserZoom) * 1000) / 1000)
      if (zoom === 1) {
        root.style.removeProperty('zoom')
        root.style.removeProperty('--page-zoom')
      } else {
        root.style.setProperty('zoom', String(zoom))
        root.style.setProperty('--page-zoom', String(zoom))
      }
    }
    apply()
    window.addEventListener('resize', () => { if (!frame) frame = window.requestAnimationFrame(apply) })
  } catch {
    // Scaling is a nicety; never let it break the page.
  }
}

export const PAGE_SCALE_BOOT_SCRIPT = `(${installPageScale.toString()})()`
