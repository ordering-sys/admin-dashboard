const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, 'lib/admin-boot.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
const mod = { exports: {} }
new Function('module', 'exports', outputText)(mod, mod.exports)
const { ADMIN_BOOT_SCRIPT } = mod.exports

function boot(saved, storageThrows = false) {
  const attributes = {}
  const window = { localStorage: { getItem: key => { if (storageThrows) throw new Error('blocked'); return saved[key] ?? null } } }
  const document = { documentElement: { setAttribute: (name, value) => { attributes[name] = value } } }
  new Function('window', 'document', ADMIN_BOOT_SCRIPT)(window, document)
  return attributes
}

test('the saved theme and sidebar state are on <html> before the first paint', () => {
  assert.deepEqual(boot({ 'cafe-admin-theme': 'light', 'cafe-admin-sidebar': 'collapsed' }), { 'data-admin-theme': 'light', 'data-admin-sidebar': 'collapsed' })
  assert.deepEqual(boot({}), { 'data-admin-theme': 'dark', 'data-admin-sidebar': 'expanded' })
  assert.deepEqual(boot({ 'cafe-admin-theme': 'purple' }), { 'data-admin-theme': 'dark', 'data-admin-sidebar': 'expanded' })
  assert.deepEqual(boot({}, true), {}, 'blocked storage leaves the defaults to the stylesheet')
})

test('the root layout runs the admin boot script in <head>, and the styles honour it', () => {
  const layout = fs.readFileSync(path.join(root, 'app/layout.tsx'), 'utf8')
  assert.match(layout, /<head>[\s\S]*__html: ADMIN_BOOT_SCRIPT[\s\S]*<\/head>/)
  const css = fs.readFileSync(path.join(root, 'app/globals.css'), 'utf8')
  assert.match(css, /html\[data-admin-theme='light'\] \.admin-workspace:not\(\.admin-auth\)/)
  assert.match(css, /html\[data-admin-sidebar='collapsed'\] \.admin-workspace:not\(\.admin-auth\)/)
  assert.doesNotMatch(css.replace(/:is\([^)]*\)\)/g, ''), /(?<!:is\()\.admin-workspace\[data-sidebar='collapsed'\](?!,)/, 'every collapsed rule also honours <html>')
})
