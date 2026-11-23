/*
 * Page scale for large screens, decided before the first paint.
 *
 * The site is designed for screens up to 1440px wide. On wider screens (large monitors, TVs,
 * a zoomed-out browser) the whole page is scaled up uniformly with CSS zoom, so text, cards,
 * artwork and spacing keep the proportions of the design, instead of a small column of content
 * floating in a wide page. Phones, tablets and laptops (1440px and narrower) are never scaled,
 * and zooming in still works as usual.
 *
 * CSS zoom does not adjust viewport units, so stylesheets size things with --vw / --vh /
 * --dvh / --svh (defined in app/globals.css), which divide by --page-zoom.
 *
 * installPageScale() is the single implementation. It runs twice, harmlessly:
 * - inline in <head> (PAGE_SCALE_BOOT_SCRIPT, its own source) so the first paint is already
 *   at the right scale;
 * - from <PageScaleSync /> once the app starts, for tabs that loaded the page before this
 *   script existed and kept navigating client-side.
 * The first run installs a resize listener; later runs see the flag and do nothing.
 * Same file in owner-website and admin-dashboard.
 */

export const DESIGN_WIDTH = 1440
export const MAX_PAGE_ZOOM = 6

export function pageZoomFor(viewportWidth: number) {
  if (!(viewportWidth > DESIGN_WIDTH)) return 1
  return Math.min(MAX_PAGE_ZOOM, Math.round((viewportWidth / DESIGN_WIDTH) * 1000) / 1000)
}

/** Self-contained (its source is inlined into <head>): no imports, constants written out. */
export function installPageScale() {
  try {
    const win = window as Window & { __pageScale?: boolean }
    if (win.__pageScale || !(window.CSS && CSS.supports && CSS.supports('zoom', '2'))) return
    win.__pageScale = true
    const root = document.documentElement
    let frame = 0
    const apply = () => {
      frame = 0
      const width = window.innerWidth
      const zoom = width > 1440 ? Math.min(6, Math.round((width / 1440) * 1000) / 1000) : 1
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
