/*
 * Page scale for large screens and browser zoom, decided before the first paint.
 *
 * At 100%, screens up to 1920px wide (phones, tablets, laptops, ordinary monitors) show the
 * page at its natural size, like any website.
 * - Larger windows (2K/4K monitors, TVs): the whole page is scaled up uniformly with CSS zoom,
 *   so text, cards, artwork and spacing keep their proportions instead of a small column
 *   floating in a wide page (2560px → 1.33×, 3840px → 2×).
 * - Browser zoom (Ctrl + / Ctrl −) on top of the window's scale. On-screen scale S
 *   (base = the window's scale at 100%):
 *     110%, 120%  S = base + (zoom − 1)   grows like any site
 *     above 120%  S = base + 0.2          holds: 125% … 500% look exactly like 120%
 *     90%, 80%    S = base × zoom         shrinks like any site
 *     below 80%   S = base × 0.8          holds, so the page never turns tiny (desktop
 *                                         windows at least 1024px wide at 100%)
 *   Only desktop browsers that report their zoom are held; phones and tablets keep their own
 *   pinch zoom untouched. ZOOM_IN_LIMIT is the knob (accessibility guidance asks for text
 *   resizable to 200%; raise it to 2 to allow that).
 *
 * Layout rules follow the page, not the browser. Media queries are evaluated against the
 * browser's own (zoomed) width, so a held page at 500% would otherwise get the phone layout.
 * While <html> is zoomed by factor z, every width/height in the stylesheets' @media rules is
 * multiplied by z (the original text is kept and restored at 1), so "(width >= 64rem)" keeps
 * meaning "the page is at least 1024px wide". New stylesheets (route chunks, hot reload) are
 * picked up as they load. Code that measures the screen uses layoutWidth().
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
 * The first run installs the listeners (zooming fires resize); later runs do nothing. Work is
 * kept small: media rules are collected once, nothing happens when the zoom is unchanged, and a
 * plain window drag re-scales once it settles (Ctrl + / Ctrl − apply on the next frame).
 * pageZoomFor() and scaleMediaText() are the same rules for tests. Same file in owner-website
 * and admin-dashboard.
 */

/** Windows up to this width (at 100%) are shown at natural size; wider ones scale up from here. */
export const DESIGN_WIDTH = 1920
export const MAX_PAGE_ZOOM = 6
/** Desktop windows at least this wide (at 100%) stop shrinking below ZOOM_OUT_FLOOR. */
export const ZOOM_OUT_LOCK_WIDTH = 1024
/** Zooming out shrinks the page down to this browser zoom level, then holds. */
export const ZOOM_OUT_FLOOR = 0.8
/** Ctrl + grows the page up to this browser zoom level (120%), then holds. */
export const ZOOM_IN_LIMIT = 1.2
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
export function pageZoomFor(innerWidth: number, outerWidth = innerWidth, canReadZoom = true) {
  const browserZoom = canReadZoom ? browserZoomFor(innerWidth, outerWidth) : 1
  const naturalWidth = innerWidth * browserZoom // the window's width at 100%
  const base = naturalWidth > DESIGN_WIDTH ? naturalWidth / DESIGN_WIDTH : 1
  let scale = browserZoom >= 1 ? base + (Math.min(browserZoom, ZOOM_IN_LIMIT) - 1) : base * browserZoom
  if (browserZoom < ZOOM_OUT_FLOOR && naturalWidth >= ZOOM_OUT_LOCK_WIDTH) scale = base * ZOOM_OUT_FLOOR
  // The browser already applies its own zoom; <html> adds the rest.
  return Math.min(MAX_PAGE_ZOOM, Math.round((scale / browserZoom) * 1000) / 1000)
}

/** A media query with its widths and heights multiplied by factor (px; rem/em count as 16px). */
export function scaleMediaText(text: string, factor: number) {
  return text.replace(/(\d*\.?\d+)(px|rem|em)\b/g, (_match, value: string, unit: string) =>
    `${Math.round(parseFloat(value) * (unit === 'px' ? 1 : 16) * factor * 100) / 100}px`)
}

/** The page's own layout width in CSS px (what the stylesheets' breakpoints now measure). */
export function layoutWidth() {
  const zoom = parseFloat(document.documentElement.style.getPropertyValue('--page-zoom')) || 1
  return window.innerWidth / zoom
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
    let zoom = 1 // applied to <html>
    let browserZoom = 1 // last browser zoom level seen

    // Every @media rule with a width or height, collected once (and again when stylesheets
    // change), with its original text: they are rescaled by the page zoom so breakpoints keep
    // measuring the page's own width.
    // A rule's original text and the factor applied to it are kept per rule for the life of the
    // page, so collecting again (new stylesheets) never mistakes a scaled rule for an original.
    type MediaRule = CSSRule & { media: MediaList; cssRules: CSSRuleList }
    const originals = new WeakMap<MediaRule, string>()
    const factors = new WeakMap<MediaRule, number>()
    let mediaRules: MediaRule[] | null = null
    const collect = () => {
      const found: MediaRule[] = []
      const walk = (rules: CSSRuleList) => {
        for (let i = 0; i < rules.length; i++) {
          const rule = rules[i] as CSSRule & { media?: MediaList; cssRules?: CSSRuleList }
          if (rule.media && rule.cssRules) {
            const mediaRule = rule as MediaRule
            if (!originals.has(mediaRule)) originals.set(mediaRule, mediaRule.media.mediaText)
            if (/\d(px|rem|em)\b/.test(originals.get(mediaRule) || '')) found.push(mediaRule)
          }
          if (rule.cssRules) walk(rule.cssRules)
        }
      }
      const sheets = document.styleSheets
      for (let i = 0; sheets && i < sheets.length; i++) {
        let rules: CSSRuleList | null = null
        try { rules = sheets[i].cssRules } catch { rules = null } // another origin's sheet (fonts)
        if (rules) walk(rules)
      }
      mediaRules = found
    }
    const scaleText = (text: string, factor: number) => text.replace(/(\d*\.?\d+)(px|rem|em)\b/g, (_m: string, value: string, unit: string) =>
      `${Math.round(parseFloat(value) * (unit === 'px' ? 1 : 16) * factor * 100) / 100}px`)
    const syncMedia = () => {
      if (!mediaRules) collect()
      for (const rule of mediaRules || []) {
        if ((factors.get(rule) ?? 1) === zoom) continue
        const original = originals.get(rule) || rule.media.mediaText
        rule.media.mediaText = zoom === 1 ? original : scaleText(original, zoom)
        factors.set(rule, zoom)
      }
    }
    const stylesheetsChanged = () => { mediaRules = null; syncMedia() }

    const readBrowserZoom = () => {
      const inner = window.innerWidth
      const outer = window.outerWidth
      let level = 1
      if (topLevel && fine && fine.matches && inner > 0 && outer > 0) {
        let bestError = 0.03
        for (const step of levels) {
          const error = Math.abs(outer / inner / step - 1)
          if (error < bestError) { level = step; bestError = error }
        }
      }
      return level
    }
    const apply = () => {
      browserZoom = readBrowserZoom()
      const natural = window.innerWidth * browserZoom
      const base = natural > 1920 ? natural / 1920 : 1
      let scale = browserZoom >= 1 ? base + (Math.min(browserZoom, 1.2) - 1) : base * browserZoom
      if (browserZoom < 0.8 && natural >= 1024) scale = base * 0.8
      const next = Math.min(6, Math.round((scale / browserZoom) * 1000) / 1000)
      if (next === zoom && mediaRules) return // nothing changed: no style work at all
      zoom = next
      if (zoom === 1) {
        root.style.removeProperty('zoom')
        root.style.removeProperty('--page-zoom')
      } else {
        root.style.setProperty('zoom', String(zoom))
        root.style.setProperty('--page-zoom', String(zoom))
      }
      syncMedia()
    }
    apply()

    // Ctrl + / Ctrl − (the zoom level changes) apply on the next frame; dragging a window edge
    // re-scales once the drag settles, so the page is not re-laid out on every pixel.
    let frame = 0
    let settle = 0
    window.addEventListener('resize', () => {
      if (readBrowserZoom() !== browserZoom) {
        window.clearTimeout(settle)
        if (!frame) frame = window.requestAnimationFrame(() => { frame = 0; apply() })
      } else {
        window.clearTimeout(settle)
        settle = window.setTimeout(apply, 120)
      }
    })
    // Stylesheets that arrive later (route chunks, hot reload) get the same treatment.
    document.addEventListener('load', event => { if ((event.target as Element | null)?.tagName === 'LINK') stylesheetsChanged() }, true)
    document.addEventListener('DOMContentLoaded', stylesheetsChanged)
    if (typeof MutationObserver === 'function' && document.head) new MutationObserver(stylesheetsChanged).observe(document.head, { childList: true })
  } catch {
    // Scaling is a nicety; never let it break the page.
  }
}

export const PAGE_SCALE_BOOT_SCRIPT = `(${installPageScale.toString()})()`
