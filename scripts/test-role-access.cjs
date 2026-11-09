const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../lib/roles.ts'), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } })
const sandbox = { exports: {} }
vm.runInNewContext(compiled.outputText, sandbox)
const { canAccess, homeForRole, isRole } = sandbox.exports
const clientPaths = ['/dashboard', '/menu', '/tables', '/kds', '/reports', '/users', '/notifications']
const platformPaths = ['/platform', '/platform/clients', '/platform/plans', '/platform/subscriptions', '/platform/support', '/platform/audit', '/platform/settings']

for (const role of ['super_admin', 'admin', 'cashier', 'chef']) {
  assert.equal(isRole(role), true)
  assert.equal(canAccess(role, homeForRole(role)), true, `${role} must reach its own home`)
  for (const route of platformPaths) {
    assert.equal(canAccess(role, route), role === 'super_admin', `${role}: ${route}`)
    assert.equal(canAccess(role, `${route}/nested`), role === 'super_admin', `${role}: nested ${route}`)
  }
  for (const route of clientPaths) {
    const expected = role === 'admin' || (role === 'cashier' && ['/dashboard', '/tables', '/kds'].includes(route)) || (role === 'chef' && route === '/kds')
    assert.equal(canAccess(role, route), expected, `${role}: ${route}`)
    assert.equal(canAccess(role, `${route}/nested`), expected, `${role}: nested ${route}`)
  }
  for (const route of ['/platform-other', '/platformevil', '/reports-other', '/unknown']) {
    assert.equal(canAccess(role, route), false, `${role}: reject unrelated path ${route}`)
  }
}
assert.equal(isRole('owner'), false)
assert.equal(isRole(null), false)
console.log('Role isolation checks passed for all four roles, nested paths, and invalid route prefixes.')
