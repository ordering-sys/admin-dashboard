const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.join(__dirname, '..')
function load(file, deps = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, name => {
    if (!(name in deps)) throw new Error(`unexpected import ${name}`)
    return deps[name]
  })
  return mod.exports
}
const code128 = load('lib/code128.ts')
const receipt = load('lib/receipt.ts', { './code128': code128 })
const { CODE128_PATTERNS, code128Values, code128Svg } = code128
const { DEFAULT_RECEIPT_SETTINGS, parseReceiptSettings, renderReceiptHtml, safeImageSrc, receiptNumber, receiptLabelLang, sampleReceiptOrder } = receipt

test('Code 128 pattern table is well formed', () => {
  assert.equal(CODE128_PATTERNS.length, 107)
  assert.equal(new Set(CODE128_PATTERNS).size, 107, 'every symbol is unique')
  CODE128_PATTERNS.forEach((pattern, value) => {
    const modules = [...pattern].reduce((sum, digit) => sum + Number(digit), 0)
    assert.equal(modules, value === 106 ? 13 : 11, `symbol ${value} width`)
  })
})

test('Code 128 set B adds the start symbol, weighted checksum and stop', () => {
  // "PJJ123C": 104 + 48·1 + 42·2 + 42·3 + 17·4 + 18·5 + 19·6 + 35·7 = 879, and 879 mod 103 = 55.
  assert.deepEqual(code128Values('PJJ123C'), [104, 48, 42, 42, 17, 18, 19, 35, 55, 106])
  assert.equal(code128Values('ok\u0007'), null, 'control characters are outside set B')
  assert.equal(code128Values('ថ'), null, 'Khmer is outside set B')
  assert.equal(code128Svg(''), '')
  assert.match(code128Svg('7C41E9A2'), /^<svg [^>]*viewBox="0 0 \d+ 48"/)
})

test('settings from untrusted input keep only valid values', () => {
  const parsed = parseReceiptSettings({
    style: 'neon', paper: '58', language: 'both', showQr: 'yes', showBarcode: false,
    title: '  Café\u0000 Sok  ', phone: 'x'.repeat(200), footer: 'a\nb\n\n c \nd\ne\nf', extra: 'ignored',
  })
  assert.equal(parsed.style, DEFAULT_RECEIPT_SETTINGS.style, 'unknown style falls back')
  assert.equal(parsed.paper, '58')
  assert.equal(parsed.language, 'both')
  assert.equal(parsed.showQr, DEFAULT_RECEIPT_SETTINGS.showQr, 'non-boolean flag falls back')
  assert.equal(parsed.showBarcode, false)
  assert.equal(parsed.title, 'Café Sok')
  assert.equal(parsed.phone.length, 40)
  assert.equal(parsed.footer, 'a\nb\nc\nd', 'blank lines dropped, at most four lines')
  assert.equal('extra' in parsed, false)
  assert.deepEqual(parseReceiptSettings(null), DEFAULT_RECEIPT_SETTINGS)
  assert.deepEqual(parseReceiptSettings(['x']), DEFAULT_RECEIPT_SETTINGS)
})

test('only inline images and HTTPS links can become image sources', () => {
  assert.equal(safeImageSrc('https://cdn.example.com/logo.png'), 'https://cdn.example.com/logo.png')
  assert.equal(safeImageSrc('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=')
  assert.equal(safeImageSrc('data:image/svg+xml;base64,PHN2Zz4='), null)
  assert.equal(safeImageSrc('javascript:alert(1)'), null)
  assert.equal(safeImageSrc('http://example.com/a.png'), null)
  assert.equal(safeImageSrc(''), null)
})

test('labels follow the receipt language, or the staff language on auto', () => {
  assert.equal(receiptLabelLang('auto', 'km'), 'km')
  assert.equal(receiptLabelLang('en', 'km'), 'en')
  assert.equal(receiptLabelLang('both', 'en'), 'both')
})

const order = {
  id: 'abcdef12-3456-7890-abcd-ef1234567890',
  table_id: '<b>5</b>',
  total: 7,
  items: [
    { name_en: 'Latte <script>alert(1)</script>', name_km: 'ឡាតេ', quantity: 2, price: 2.5, sugar_level: 50, notes: '"no" ice' },
    { name_en: 'Tea', name_km: '', quantity: 1, price: 2 },
  ],
}
const render = (settings, extra = {}) => renderReceiptHtml({ order, settings: { ...DEFAULT_RECEIPT_SETTINGS, ...settings }, lang: 'en', shopName: 'Sok & Co', dateText: 'Fri, Dec 4, 2026', timeText: '5:37 PM', ...extra })

test('every order and owner value is escaped', () => {
  const html = render({ footer: '<img src=x onerror=alert(1)>', wifi: '"><script>x</script>' })
  assert.equal(html.includes('<script>'), false)
  assert.equal(html.includes('<img src=x'), false)
  assert.ok(html.includes('Latte &lt;script&gt;'))
  assert.ok(html.includes('&lt;b&gt;5&lt;/b&gt;'))
  assert.ok(html.includes('&quot;no&quot; ice'))
  assert.ok(html.includes('Sok &amp; Co'))
})

test('the receipt shows totals, counts and the receipt number', () => {
  const html = render({})
  assert.equal(receiptNumber(order.id), 'ABCDEF12')
  assert.ok(html.includes('#ABCDEF12'))
  assert.ok(html.includes('$5.00'), 'line total = qty × price')
  assert.ok(html.includes('Items: 3'), 'quantities, not lines, are counted')
  assert.ok(html.includes('$7.00'))
  assert.equal(html.includes('Subtotal'), false, 'no subtotal row when it equals the total')
  assert.ok(render({}, { order: { ...order, total: 6.5 } }).includes('Subtotal'))
})

test('owner switches hide their parts', () => {
  const qrSrc = 'https://cdn.example.com/qr.png'
  const logoSrc = 'https://cdn.example.com/logo.png'
  const on = render({ showQr: true, showLogo: true, showBarcode: true, showNotes: true }, { qrSrc, logoSrc })
  assert.ok(on.includes(qrSrc) && on.includes(logoSrc) && on.includes('<svg') && on.includes('Sugar 50%'))
  const off = render({ showQr: false, showLogo: false, showBarcode: false, showNotes: false }, { qrSrc, logoSrc })
  assert.equal(off.includes(qrSrc) || off.includes(logoSrc) || off.includes('<svg') || off.includes('Sugar'), false)
})

test('Khmer text is marked so letter-spacing cannot break it, in every style and paper', () => {
  for (const style of ['classic', 'modern', 'minimal']) {
    for (const paper of ['80', '58']) {
      const html = render({ style, paper, showBothNames: true }, { lang: 'both' })
      assert.ok(html.includes(`class="${style} p${paper}"`))
      assert.ok(html.includes(`size:${paper}mm auto`))
      assert.ok(html.includes('<span lang="km">ឡាតេ</span>'))
      assert.ok(html.includes('សរុបរួម'))
    }
  }
  assert.ok(renderReceiptHtml({ order: sampleReceiptOrder(), settings: DEFAULT_RECEIPT_SETTINGS, lang: 'km', shopName: 'x', dateText: '', timeText: '' }).startsWith('<!DOCTYPE html>'))
})
