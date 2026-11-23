/*
 * Page scale for large screens, decided before the first paint (same rule as the owner website).
 *
 * The dashboard is designed for screens up to 1440px wide. On wider screens (large monitors, TVs,
 * a zoomed-out browser) the whole page is scaled up uniformly with CSS zoom, so text, cards,
 * artwork and spacing keep the proportions of the design, instead of small text and controls
 * lost in a very wide page. Phones, tablets and laptops
 * (1440px and narrower) are never scaled, and zooming in still works as usual.
 *
 * CSS zoom does not adjust viewport units, so stylesheets size things with --vw / --vh /
 * --dvh / --svh (defined in app/globals.css), which divide by --page-zoom.
 *
 * PAGE_SCALE_BOOT_SCRIPT runs inline in <head> (like the theme and motion scripts) so the first
 * paint is already at the right scale, and follows window resizes. pageZoomFor() is the same
 * rule for tests and code.
 */

export const DESIGN_WIDTH = 1440
export const MAX_PAGE_ZOOM = 6

export function pageZoomFor(viewportWidth: number) {
  if (!(viewportWidth > DESIGN_WIDTH)) return 1
  return Math.min(MAX_PAGE_ZOOM, Math.round((viewportWidth / DESIGN_WIDTH) * 1000) / 1000)
}

/** Same rule as pageZoomFor, self-contained for an inline <head> script. Skipped where CSS zoom is unsupported. */
export const PAGE_SCALE_BOOT_SCRIPT = `(function(){try{if(!(window.CSS&&CSS.supports&&CSS.supports("zoom","2")))return;var d=document.documentElement,f=0,apply=function(){f=0;var w=window.innerWidth,z=w>${DESIGN_WIDTH}?Math.min(${MAX_PAGE_ZOOM},Math.round(w/${DESIGN_WIDTH}*1000)/1000):1;if(z===1){d.style.removeProperty("zoom");d.style.removeProperty("--page-zoom")}else{d.style.zoom=String(z);d.style.setProperty("--page-zoom",String(z))}};apply();window.addEventListener("resize",function(){if(!f)f=window.requestAnimationFrame(apply)})}catch(e){}})()`
