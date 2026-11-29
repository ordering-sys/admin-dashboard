const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

function load(root) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, 'lib/theme-transition.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  new Function('module', 'exports', outputText)(mod, mod.exports)
  return mod.exports
}

/** Run switchThemeSmoothly against a fake browser; returns what happened. */
function run({ viewTransitions, reducedMotion = false, origin = null }) {
  const { switchThemeSmoothly } = load(path.join(__dirname, '..'))
  const calls = []
  const vars = {}
  global.window = { innerWidth: 1000, innerHeight: 800, matchMedia: () => ({ matches: reducedMotion }) }
  global.document = {
    documentElement: { style: { setProperty: (name, value) => { vars[name] = value } } },
    ...(viewTransitions ? { startViewTransition: update => { calls.push('transition'); update() } } : {}),
  }
  switchThemeSmoothly(() => calls.push('apply'), origin)
  delete global.window; delete global.document
  return { calls, vars }
}

test('the theme switches at once where View Transitions are missing or motion is reduced', () => {
  assert.deepEqual(run({ viewTransitions: false }).calls, ['apply'])
  assert.deepEqual(run({ viewTransitions: true, reducedMotion: true }).calls, ['apply'])
})

test('with View Transitions the new theme spreads from the centre of the button pressed', () => {
  const button = { getBoundingClientRect: () => ({ left: 900, top: 20, width: 40, height: 40 }) }
  const { calls, vars } = run({ viewTransitions: true, origin: button })
  assert.deepEqual(calls, ['transition', 'apply'])
  assert.equal(vars['--theme-x'], '92.00%')
  assert.equal(vars['--theme-y'], '5.00%')
})

test('admin-dashboard and owner-website share the same theme transition', () => {
  const owner = fs.readFileSync(path.join(__dirname, '..', 'lib/theme-transition.ts'), 'utf8').replace(/\r\n/g, '\n')
  const adminPath = path.join(__dirname, '..', '..', 'owner-website', 'lib/theme-transition.ts')
  if (fs.existsSync(adminPath)) assert.equal(fs.readFileSync(adminPath, 'utf8').replace(/\r\n/g, '\n'), owner)
})
