const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const moduleExports = { exports: {} }
vm.compileFunction(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib/sugar.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, ['module', 'exports'], { filename: 'lib/sugar.ts' })(moduleExports, moduleExports.exports)
const { parseSugarSettings, isCoffeeCategory } = moduleExports.exports
function form(levels = ['0', '50', '100'], defaultValue = '100', enabled = true) {
  const result = new FormData()
  if (enabled) result.set('sugar_enabled', 'on')
  levels.forEach(level => result.append('sugar_levels', level))
  if (defaultValue !== null) result.set('default_sugar_level', defaultValue)
  return result
}
test('Coffee detection accepts case, whitespace and Khmer', () => {
  assert.equal(isCoffeeCategory(' COFFEE '), true)
  assert.equal(isCoffeeCategory('កាហ្វេ'), true)
  assert.equal(isCoffeeCategory('កាហ្វេក្តៅ'), true)
  assert.equal(isCoffeeCategory('Coffee Drinks'), true)
  assert.equal(isCoffeeCategory('Food'), false)
})
test('detects only missing sugar columns, not unrelated database errors', () => {
  const { isSugarSchemaUnavailable } = moduleExports.exports
  assert.equal(isSugarSchemaUnavailable({ code: '42703', message: 'column menu_items.sugar_levels does not exist' }), true)
  assert.equal(isSugarSchemaUnavailable({ code: 'PGRST204', message: "Could not find the 'default_sugar_level' column" }), true)
  assert.equal(isSugarSchemaUnavailable({ code: '42703', message: 'column menu_items.price does not exist' }), false)
  assert.equal(isSugarSchemaUnavailable({ code: '08000', message: 'database unavailable' }), false)
})
test('enabled choices save and no-sugar can be the default', () => {
  assert.deepEqual(parseSugarSettings(form(['100', '0', '0'], '0'), 'Coffee'), { sugar_levels: [0, 100], default_sugar_level: 0 })
})
test('disabled or noncoffee items clear choices', () => {
  for (const [input, category] of [[form([], null, false), 'Coffee'], [form(), 'Food']]) {
    assert.deepEqual(parseSugarSettings(input, category), { sugar_levels: [], default_sugar_level: null })
  }
})
test('requires valid allowed levels and a default contained in that list', () => {
  for (const input of [form([], '100'), form(['0', '50'], '100'), form(['30'], '30'), form([''], '0'), form(['0'], null)]) {
    assert.throws(() => parseSugarSettings(input, 'Coffee'))
  }
})
