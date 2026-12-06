const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function load(relativePath, mocks) {
  const source = fs.readFileSync(path.join(__dirname, relativePath), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } })
  const sandbox = { exports: {}, process: { env: {} }, require(name) { if (!(name in mocks)) throw new Error(`Unexpected import: ${name}`); return mocks[name] } }
  vm.runInNewContext(outputText, sandbox)
  return sandbox.exports
}

async function main() {
  const roles = load('../lib/roles.ts', {})
  const state = { user: null, restaurant: null, passwordValid: true, email: null, restaurantReads: 0, subscription: { plan: { daysLeft: 10 }, error: false } }
  const db = { from(table) { return { select() { return this }, eq(key, value) { if (key === 'email') state.email = value; return this }, async single() { return { data: state.user, error: null } }, async maybeSingle() { if (table === 'platform_restaurants') { state.restaurantReads++; return { data: state.restaurant, error: null } } return { data: state.user, error: null } } } } }
  const { authOptions } = load('../lib/auth.ts', {
    'next-auth/providers/credentials': options => options,
    '@supabase/supabase-js': { createClient: () => db },
    bcryptjs: { compare: async () => state.passwordValid },
    '@/lib/roles': roles,
  })
  const authorize = authOptions.providers[0].authorize
  // bcrypt is stubbed above, so this is a dummy value, not a real credential. safe-anything:ignore
  const credentials = { email: '  OWNER@EXAMPLE.COM ', password: 'valid-password' }
  state.user = { id: 'admin-id', name: 'Owner', email: 'owner@example.com', role: 'admin', password_hash: 'hash', active: true }
  assert.equal((await authorize(credentials)).role, 'admin', 'legacy admins can sign in without a restaurant assignment')
  assert.equal(state.email, 'owner@example.com', 'email is normalized before lookup')
  state.user.restaurant_id = 'restaurant-id'
  state.restaurant = { status: 'active', operations_enabled: false }
  assert.equal((await authorize(credentials)).id, 'admin-id', 'approved admins can authenticate before workspace setup')
  state.restaurant.status = 'pending'
  await assert.rejects(() => authorize(credentials), /RestaurantPending/)
  state.restaurant.status = 'suspended'
  await assert.rejects(() => authorize(credentials), /RestaurantSuspended/)
  state.passwordValid = false
  state.restaurantReads = 0
  assert.equal(await authorize(credentials), null, 'wrong passwords are rejected')
  assert.equal(state.restaurantReads, 0, 'restaurant restrictions are not exposed before password verification')
  state.passwordValid = true
  state.user.active = false
  await assert.rejects(() => authorize(credentials), /AccountDisabled/)
  state.user.active = true
  state.restaurant = null
  await assert.rejects(() => authorize(credentials), /WorkspaceUnavailable/)

  const current = load('../lib/current-user.ts', {
    'next-auth': { getServerSession: async () => ({ user: { id: 'admin-id' } }) },
    '@/lib/auth': { authOptions: {} },
    '@/lib/supabase/admin': { createAdminClient: () => db },
    '@/lib/roles': roles,
    '@/lib/subscription': { getRestaurantPlan: async () => state.subscription },
    'next/navigation': { redirect: destination => { throw new Error(`Redirect:${destination}`) } },
  })
  state.restaurant = { status: 'active', operations_enabled: false }
  assert.equal((await current.getAuthenticatedUser()).workspaceReady, false)
  assert.equal(await current.getCurrentUser(), null, 'setup accounts cannot execute operational API actions')
  await assert.rejects(() => current.requireRestaurantUser(), /Redirect:\/workspace-setup/, 'setup accounts go to a status page instead of back to login')
  state.restaurant.operations_enabled = true
  assert.equal((await current.requireRestaurantUser()).id, 'admin-id')
  assert.equal((await current.getAuthenticatedUser()).subscriptionDaysLeft, 10)
  state.subscription = { plan: null, error: false }
  assert.equal((await current.getAuthenticatedUser()).subscription, 'ended')
  assert.equal(await current.getCurrentUser(), null, 'ended subscriptions block operational actions')
  await assert.rejects(() => current.requireRestaurantUser(), /Redirect:\/workspace-setup/, 'ended subscriptions go to the status page')
  state.subscription = { plan: null, error: true }
  assert.equal((await current.getAuthenticatedUser()).subscription, 'unverified')
  assert.equal(await current.getCurrentUser(), null, 'unverifiable subscriptions fail closed')
  state.subscription = { plan: { daysLeft: 10 }, error: false }
  state.restaurant.status = 'suspended'
  assert.equal(await current.getCurrentUser(), null, 'suspension invalidates existing operational sessions')
  state.user.restaurant_id = null
  assert.equal((await current.getAuthenticatedUser()).workspaceReady, false, 'unassigned legacy accounts must be mapped before operational access')
  assert.equal(await current.getCurrentUser(), null, 'there is no global legacy-data fallback')
  await assert.rejects(() => current.requireRestaurantUser(), /Redirect:\/workspace-setup/)
  state.user.role = 'super_admin'
  assert.equal((await current.getCurrentUser()).role, 'super_admin')
  await assert.rejects(() => current.requireRestaurantUser(), /Redirect:\/platform/)
  console.log('Admin login checks passed: legacy accounts, email normalization, setup routing, disabled/suspended accounts, and operational access guards, and subscription expiry.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
