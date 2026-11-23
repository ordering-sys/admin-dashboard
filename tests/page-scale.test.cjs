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

const { pageZoomFor, PAGE_SCALE_BOOT_SCRIPT, MAX_PAGE_ZOOM } = loadPageScale()

/** Run the inline head script against a fake browser; returns the styles it set and a resize trigger. */
function runBootScript({ width, zoomSupported = true }) {
  const styles = {}
  let onResize = null
  const window = {
    innerWidth: width,
    CSS: { supports: (property) => property === 'zoom' && zoomSupported },
    addEventListener: (type, listener) => { if (type === 'resize') onResize = listener },
    requestAnimationFrame: callback => { callback(); return 1 },
  }
  const style = {
    set zoom(value) { styles.zoom = value },
    setProperty: (name, value) => { styles[name] = value },
    removeProperty: name => { delete styles[name] },
  }
  const document = { documentElement: { style } }
  new Function('window', 'document', 'CSS', PAGE_SCALE_BOOT_SCRIPT)(window, document, window.CSS)
  return { styles, resize: newWidth => { window.innerWidth = newWidth; onResize?.() } }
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

test('the head script applies the same rule and follows window resizes', () => {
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
