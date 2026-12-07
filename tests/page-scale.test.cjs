const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.join(__dirname, '..')

function loadPageScale() {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, 'lib/page-scale.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  new Function("module", "exports", outputText)(mod, mod.exports)
  return mod.exports
}

const { pageZoomFor, browserZoomFor, scaleMediaText, PAGE_SCALE_BOOT_SCRIPT, MAX_PAGE_ZOOM, BROWSER_ZOOM_LEVELS, ZOOM_IN_LIMIT } = loadPageScale()

/** How big the design looks on screen (browser zoom × page zoom) for a window naturalWidth × naturalHeight at 100%. */
const visualScale = (naturalWidth, level) => level * pageZoomFor(naturalWidth / level, naturalWidth, true)

/** Run the inline head script against a fake browser; returns the styles it set and a resize trigger. */
function runBootScript({ width, outer = width, finePointer = true, inFrame = false, zoomSupported = true, mediaRules = [] }) {
  const styles = {}
  let onResize = null
  const window = {
    innerWidth: width,
    innerHeight: 950,
    outerWidth: outer,
    get top() { return inFrame ? {} : window },
    matchMedia: query => ({ matches: query === '(pointer: fine)' && finePointer }),
    CSS: { supports: (property) => property === 'zoom' && zoomSupported },
    addEventListener: (type, listener) => { if (type === 'resize') onResize = listener },
    requestAnimationFrame: callback => { callback(); return 1 },
    setTimeout: callback => { callback(); return 1 },
    clearTimeout: () => {},
  }
  const style = {
    setProperty: (name, value) => { styles[name] = value },
    removeProperty: name => { delete styles[name] },
  }
  const listeners = {}
  const document = { documentElement: { style }, styleSheets: [{ cssRules: mediaRules }], addEventListener: (type, listener) => { listeners[type] = listener } }
  new Function('window', 'document', 'CSS', PAGE_SCALE_BOOT_SCRIPT)(window, document, window.CSS)
  return { styles, fire: type => listeners[type]?.({ target: null }), resize: (newWidth, newOuter = newWidth) => { window.innerWidth = newWidth; window.outerWidth = newOuter; onResize?.() } }
}

test('the dashboard is never scaled at 100% up to 1920px wide', () => {
  for (const width of [320, 390, 768, 1024, 1280, 1366, 1440, 1600, 1920]) assert.equal(pageZoomFor(width), 1, String(width))
})

test('wider screens and zoomed-out browsers scale the whole page in proportion', () => {
  assert.equal(pageZoomFor(2560), 1.333)
  assert.equal(pageZoomFor(2880), 1.5)
  assert.equal(pageZoomFor(3840), 2)
  assert.equal(pageZoomFor(100000), MAX_PAGE_ZOOM)
})

test('the browser zoom level is read from the window and snapped to real zoom steps', () => {
  for (const level of BROWSER_ZOOM_LEVELS) assert.equal(browserZoomFor(1920 / level, 1920), level, String(level))
  assert.equal(browserZoomFor(1904, 1920), 1, 'a scrollbar or window frame is not a zoom')
  assert.equal(browserZoomFor(1420, 1920), 1, 'docked dev tools are not a zoom')
  assert.equal(browserZoomFor(0, 1920), 1)
})

test('Ctrl − at 90% and 80% shrinks like any site, then holds so the page never turns tiny', () => {
  for (const [width, base] of [[2560, 2560 / 1920], [1920, 1], [1366, 1]]) {
    assert.ok(Math.abs(visualScale(width, 0.9) - base * 0.9) < 0.01, `${width} at 90%`)
    assert.ok(Math.abs(visualScale(width, 0.8) - base * 0.8) < 0.01, `${width} at 80%`)
    for (const level of [0.75, 0.67, 0.5, 0.33, 0.25]) assert.ok(Math.abs(visualScale(width, level) - base * 0.8) < 0.01, `${width} at ${level} holds the 80% size`)
  }
})

test('Ctrl + grows the page at 110% and 120%, like any site', () => {
  for (const [width, base] of [[1366, 1], [1920, 1], [2560, 2560 / 1920]]) {
    assert.ok(Math.abs(visualScale(width, 1.1) - (base + 0.1)) < 0.01, `${width} at 110%`)
    assert.ok(visualScale(width, 1.1) > visualScale(width, 1) * 1.04, `${width}: 110% is visibly bigger than 100%`)
  }
})

test('Ctrl + stops at 120%: 125% up to 500% look exactly like 120%', () => {
  assert.equal(ZOOM_IN_LIMIT, 1.2)
  for (const [width, base] of [[1366, 1], [1920, 1], [2560, 2560 / 1920]]) {
    for (const level of [1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5]) {
      assert.ok(Math.abs(visualScale(width, level) - (base + 0.2)) < 0.01, `${width} at ${level * 100}% holds the 120% size`)
    }
  }
})

test('the page keeps the layout of its own width at every zoom (media queries scaled with it)', () => {
  assert.equal(scaleMediaText('(width >= 64rem)', 0.24), '(width >= 245.76px)')
  assert.equal(scaleMediaText('(min-width: 768px) and (max-width: 1023px)', 2), '(min-width: 1536px) and (max-width: 2046px)')
  assert.equal(scaleMediaText('(prefers-reduced-motion: reduce)', 2), '(prefers-reduced-motion: reduce)')
  assert.equal(scaleMediaText('(width >= 40em)', 1), '(width >= 640px)')
  // A held page at 500% on a 1920 screen: the browser is 384px wide, the page 1600px. The lg
  // breakpoint (64rem) must still apply, and does once scaled by the page zoom.
  const inner = 1920 / 5
  const zoom = pageZoomFor(inner, 1920, true)
  const threshold = parseFloat(scaleMediaText('64rem', zoom))
  assert.ok(inner >= threshold, 'desktop layout at 500%')
  assert.ok(Math.round(inner / zoom) >= 1024)
})

test('Ctrl + never shrinks the page as it goes up', () => {
  for (const natural of [1366, 1920, 2560]) {
    let previous = 0
    for (const level of BROWSER_ZOOM_LEVELS.filter(level => level >= 1)) {
      const scale = visualScale(natural, level)
      assert.ok(scale >= previous - 0.005, `${natural} at ${level * 100}%`)
      previous = scale
    }
  }
})

test('phones and tablets are never zoom-locked', () => {
  assert.equal(pageZoomFor(390, 780, false), 1)
  assert.equal(pageZoomFor(820, 1640, false), 1)
})

test('the head script applies the same rule and follows window resizes', () => {
  const zoomedOut = runBootScript({ width: 5120, outer: 2560 })
  assert.equal(zoomedOut.styles.zoom, '2.133', 'Ctrl − to 50% on a 2560 window holds the 80% size')
  zoomedOut.resize(2560 / 1.25, 2560)
  assert.equal(zoomedOut.styles.zoom, '1.227', 'Ctrl + to 125% holds the 120% size on top of the window scale')
  assert.deepEqual(runBootScript({ width: 1366, outer: 683, finePointer: false }).styles, {}, 'no zoom-out lock without a mouse')
  assert.deepEqual(runBootScript({ width: 1280, outer: 1920, inFrame: true }).styles, {}, 'a preview frame inside a wider window is not a zoom')
  const laptop = runBootScript({ width: 1366 })
  assert.deepEqual(laptop.styles, {})
  const lg = { media: { mediaText: '(width >= 64rem)' }, cssRules: [] }
  const reduced = { media: { mediaText: '(prefers-reduced-motion: reduce)' }, cssRules: [] }
  const monitor = runBootScript({ width: 2880, mediaRules: [lg, reduced] })
  assert.equal(lg.media.mediaText, '(width >= 1536px)', 'breakpoints follow the page while it is scaled')
  assert.equal(reduced.media.mediaText, '(prefers-reduced-motion: reduce)')
  monitor.fire('DOMContentLoaded')
  assert.equal(lg.media.mediaText, '(width >= 1536px)', 'collecting the stylesheets again never scales a rule twice')
  assert.equal(monitor.styles.zoom, '1.5')
  assert.equal(monitor.styles['--page-zoom'], '1.5')
  monitor.resize(1200)
  assert.deepEqual(monitor.styles, {}, 'shrinking the window back removes the scale')
  assert.equal(lg.media.mediaText, '(width >= 64rem)', 'and restores the original breakpoints')
  assert.deepEqual(runBootScript({ width: 2880, zoomSupported: false }).styles, {}, 'browsers without CSS zoom are left alone')
})

test('the root layout runs the page scale script in <head>', () => {
  const layout = fs.readFileSync(path.join(root, 'app/layout.tsx'), 'utf8')
  assert.match(layout, /<head>[\s\S]*dangerouslySetInnerHTML=\{\{ __html: PAGE_SCALE_BOOT_SCRIPT \}\}[\s\S]*<\/head>/)
})

test('stylesheets use the zoom-aware viewport units, never raw vw/vh', () => {
  for (const file of ['app/globals.css', 'components/PlatformClients.module.css']) {
    const css = fs.readFileSync(path.join(root, file), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/--(vw|vh|dvh|svh|lvh): calc\(1(vw|vh|dvh|svh|lvh) \/ var\(--page-zoom\)\);/g, '')
    assert.doesNotMatch(css, /\d(vw|vh|dvh|svh|lvh)\b/, `${file} uses a raw viewport unit; use calc(N * var(--vw)) etc.`)
  }
})

test('components size with zoom-aware viewport units (except the separate print window)', () => {
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)])
  for (const file of [...walk(path.join(root, 'app')), ...walk(path.join(root, 'components'))].filter(name => name.endsWith('.tsx'))) {
    const source = fs.readFileSync(file, 'utf8').replace(/(printWindow\.document\.write|openPrintWindow)\(`[\s\S]*?`\)/g, '').replace(/sizes="[^"]*"/g, '')
    assert.doesNotMatch(source, /\d(vw|vh|dvh|svh|lvh)\b|\b(min-h|max-h|h|w)-(screen|dvh|svh)\b/, `${path.relative(root, file)} uses a raw viewport unit`)
  }
})
