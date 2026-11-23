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

const { pageZoomFor, browserZoomFor, PAGE_SCALE_BOOT_SCRIPT, MAX_PAGE_ZOOM, BROWSER_ZOOM_LEVELS } = loadPageScale()

/** How big the design looks on screen (browser zoom × page zoom) for a window naturalWidth × naturalHeight at 100%. */
const visualScale = (naturalWidth, level, naturalHeight = Infinity) => level * pageZoomFor(naturalWidth / level, naturalWidth, true, naturalHeight / level)

/** Run the inline head script against a fake browser; returns the styles it set and a resize trigger. */
function runBootScript({ width, outer = width, finePointer = true, inFrame = false, zoomSupported = true }) {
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
  }
  const style = {
    setProperty: (name, value) => { styles[name] = value },
    removeProperty: name => { delete styles[name] },
  }
  const document = { documentElement: { style } }
  new Function('window', 'document', 'CSS', PAGE_SCALE_BOOT_SCRIPT)(window, document, window.CSS)
  return { styles, resize: (newWidth, newOuter = newWidth) => { window.innerWidth = newWidth; window.outerWidth = newOuter; onResize?.() } }
}

test('the dashboard is never scaled up to the 1440px design width', () => {
  for (const width of [320, 390, 768, 1024, 1280, 1440]) assert.equal(pageZoomFor(width), 1, String(width))
})

test('wider screens and zoomed-out browsers scale the whole page in proportion', () => {
  assert.equal(pageZoomFor(1920), 1.333)
  assert.equal(pageZoomFor(2880), 2)
  assert.equal(pageZoomFor(3840), 2.667)
  assert.equal(pageZoomFor(100000), MAX_PAGE_ZOOM)
})

test('the browser zoom level is read from the window and snapped to real zoom steps', () => {
  for (const level of BROWSER_ZOOM_LEVELS) assert.equal(browserZoomFor(1920 / level, 1920), level, String(level))
  assert.equal(browserZoomFor(1904, 1920), 1, 'a scrollbar or window frame is not a zoom')
  assert.equal(browserZoomFor(1420, 1920), 1, 'docked dev tools are not a zoom')
  assert.equal(browserZoomFor(0, 1920), 1)
})

test('Ctrl − at 90% and 80% shrinks like any site, then holds so the page never turns tiny', () => {
  for (const [width, base] of [[1920, 1920 / 1440], [1366, 1]]) {
    assert.ok(Math.abs(visualScale(width, 0.9) - base * 0.9) < 0.01, `${width} at 90%`)
    assert.ok(Math.abs(visualScale(width, 0.8) - base * 0.8) < 0.01, `${width} at 80%`)
    for (const level of [0.75, 0.67, 0.5, 0.33, 0.25]) assert.ok(Math.abs(visualScale(width, level) - base * 0.8) < 0.01, `${width} at ${level} holds the 80% size`)
  }
})

test('Ctrl + on a big screen grows by the same steps as a normal site, not runaway', () => {
  assert.ok(Math.abs(visualScale(1920, 2) - (1920 / 1440 + 1)) < 0.01)
  assert.ok(Math.abs(visualScale(1366, 1.5) - 1.5) < 0.01, 'a laptop zooms exactly like any site')
})

test('zooming in grows the page smoothly at every step, with no dead zone', () => {
  for (const width of [1366, 1920, 2560]) {
    let previous = 0
    for (const level of [1, 1.1, 1.25, 1.5, 1.75, 2]) {
      const scale = visualScale(width, level)
      assert.ok(scale > previous * 1.04, `${width} window: ${level} is visibly bigger than the step before`)
      previous = scale
    }
  }
})

test('heavy zoom in (300%, 500%) holds a usable page instead of breaking the layout', () => {
  const base = 1920 / 1440
  const atMost = visualScale(1920, 2, 950)
  for (const level of [3, 4, 5]) {
    const scale = visualScale(1920, level, 950)
    assert.ok(Math.abs(scale - atMost) < 0.01, `1920 × 950 at ${level * 100}% holds the 200% size`)
    assert.ok(scale <= base + 1 + 0.01)
    assert.ok(950 / scale >= 400 - 1, 'at least 400 CSS px of page stays visible')
  }
  const laptop = visualScale(1366, 5, 650)
  assert.ok(650 / laptop >= 400 - 1, 'a short laptop window keeps 400 CSS px of page visible')
  assert.ok(visualScale(1366, 1.5, 650) > visualScale(1366, 1.25, 650) * 1.04, '150% still grows on a short laptop window')
})

test('phones and tablets are never zoom-locked', () => {
  assert.equal(pageZoomFor(390, 780, false), 1)
  assert.equal(pageZoomFor(820, 1640, false), 1)
})

test('the head script applies the same rule and follows window resizes', () => {
  const zoomedOut = runBootScript({ width: 3840, outer: 1920 })
  assert.equal(zoomedOut.styles.zoom, '2.133', 'Ctrl − to 50% on a 1920 window holds the 80% size')
  zoomedOut.resize(1920 / 1.25, 1920)
  assert.equal(zoomedOut.styles.zoom, '1.267', 'Ctrl + to 125% grows gently on top of the window scale')
  assert.deepEqual(runBootScript({ width: 1366, outer: 683, finePointer: false }).styles, {}, 'no zoom-out lock without a mouse')
  assert.deepEqual(runBootScript({ width: 1280, outer: 1920, inFrame: true }).styles, {}, 'a preview frame inside a wider window is not a zoom')
  const laptop = runBootScript({ width: 1366 })
  assert.deepEqual(laptop.styles, {})
  const monitor = runBootScript({ width: 2880 })
  assert.equal(monitor.styles.zoom, '2')
  assert.equal(monitor.styles['--page-zoom'], '2')
  monitor.resize(1200)
  assert.deepEqual(monitor.styles, {}, 'shrinking the window back removes the scale')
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
    const source = fs.readFileSync(file, 'utf8').replace(/printWindow\.document\.write\(`[\s\S]*?`\)/g, '').replace(/sizes="[^"]*"/g, '')
    assert.doesNotMatch(source, /\d(vw|vh|dvh|svh|lvh)\b|\b(min-h|max-h|h|w)-(screen|dvh|svh)\b/, `${path.relative(root, file)} uses a raw viewport unit`)
  }
})
