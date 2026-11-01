/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness. */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const compiled = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib/owner-site.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const loaded = { exports: {} }
new Function('exports', compiled)(loaded.exports)
const { ownerSiteHref } = loaded.exports

test('QR and tracking links target the owner website, independently of the pricing URL', () => {
  assert.equal(ownerSiteHref('/order', 'https://orders.example.com/'), 'https://orders.example.com/order')
  assert.equal(ownerSiteHref('/tracking/id', 'https://orders.example.com'), 'https://orders.example.com/tracking/id')
  for (const base of ['', 'not-a-url', 'javascript:alert(1)', 'https://user:password@example.com']) assert.equal(ownerSiteHref('/order', base), null)
})
