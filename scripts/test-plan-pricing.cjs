/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness. */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

function load(file, mocks) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  })
  const loaded = { exports: {} }
  new Function('require', 'module', 'exports', outputText)(name => {
    if (!(name in mocks)) throw new Error(`Unexpected import: ${name}`)
    return mocks[name]
  }, loaded, loaded.exports)
  return loaded.exports
}

const ownerId = '11111111-1111-4111-8111-111111111111'
const planId = '22222222-2222-4222-8222-222222222222'
function fixture({ role = 'super_admin', rpcError = null, plan = { offering_type: 'system', billing_interval: 'monthly' } } = {}) {
  const calls = []
  const database = { createAdminClient: () => ({
    rpc: async (name, args) => { calls.push({ name, args }); return { error: rpcError } },
    from: () => ({ select() { return this }, eq() { return this }, async maybeSingle() { return { data: plan, error: null } } }),
  }) }
  const platform = load('lib/platform.ts', {
    'server-only': {}, 'next/navigation': { redirect: () => { throw new Error('redirected') } },
    '@/lib/current-user': { getCurrentUser: async () => role ? { id: ownerId, role } : null },
    '@/lib/roles': { homeForRole: () => '/dashboard' }, '@/lib/supabase/admin': database,
  })
  const actions = load('app/platform/actions.ts', {
    bcryptjs: {}, 'next/cache': { revalidatePath() {} }, '@/lib/supabase/admin': database, '@/lib/platform': platform,
  })
  return { ...actions, calls }
}
function planForm(changes = {}) {
  const data = new FormData()
  for (const [key, value] of Object.entries({ name: 'Monthly system plan', offering_type: 'system', billing_interval: 'monthly', price: '500.50', staff_limit: '3', table_limit: '10', features: 'Public website\nAdmin dashboard\nKitchen display', status: 'archived', ...changes })) data.set(key, value)
  return data
}
function subscriptionForm() {
  const data = new FormData()
  for (const [key, value] of Object.entries({ restaurant_id: ownerId, plan_id: planId, status: 'active', period_end: '2027-01-31', billing_reference: 'INV-1' })) data.set(key, value)
  return data
}

test('monthly system plans and all add-on frequencies use the audited pricing RPC and preserve cents', async () => {
  for (const [offering_type, billing_interval] of [['system', 'monthly'], ['addon', 'one_time'], ['addon', 'monthly'], ['addon', 'yearly']]) {
    const f = fixture()
    const result = await f.savePlatformRecord('plans', null, {}, planForm({ offering_type, billing_interval }))
    assert.ok(result.success)
    assert.equal(f.calls[0].name, 'platform_save_priced_plan')
    assert.equal(f.calls[0].args.p_data.price, 500.5)
    assert.equal(f.calls[0].args.p_data.billing_interval, billing_interval)
    assert.equal(f.calls[0].args.p_data.offering_type, offering_type)
    assert.equal(f.calls[0].args.p_actor, ownerId)
    assert.equal('monthly_price' in f.calls[0].args.p_data, false)
  }
})

test('system plans must be paid monthly', async () => {
  for (const billing_interval of ['one_time', 'yearly']) {
    const f = fixture()
    assert.match((await f.savePlatformRecord('plans', null, {}, planForm({ billing_interval }))).error, /monthly/i)
    assert.equal(f.calls.length, 0)
  }
})

test('invalid money and unsupported offer values do not reach the database', async () => {
  for (const changes of [{ price: '-1' }, { price: '12.001' }, { price: 'NaN' }, { price: '' }, { price: '1000001' }, { billing_interval: 'lifetime' }, { offering_type: 'unknown' }]) {
    const f = fixture()
    assert.ok((await f.savePlatformRecord('plans', null, {}, planForm(changes))).error)
    assert.equal(f.calls.length, 0)
  }
})

test('only the platform owner can save offers', async () => {
  for (const role of ['admin', 'cashier', 'chef', null]) {
    const f = fixture({ role })
    await assert.rejects(() => f.savePlatformRecord('plans', null, {}, planForm()), /redirected/)
    assert.equal(f.calls.length, 0)
  }
})

test('migration/RPC errors are reported without claiming an offer was saved', async () => {
  const f = fixture({ rpcError: { code: 'PGRST202' } })
  const result = await f.savePlatformRecord('plans', planId, {}, planForm())
  assert.ok(result.error.includes('PLAN-PRICING-SETUP.sql'))
  assert.equal(result.success, undefined)
})

test('one-time builds and add-ons cannot be recorded as expiring system subscriptions', async () => {
  for (const plan of [{ offering_type: 'system', billing_interval: 'one_time' }, { offering_type: 'addon', billing_interval: 'monthly' }]) {
    const f = fixture({ plan })
    assert.ok((await f.savePlatformRecord('subscriptions', null, {}, subscriptionForm())).error)
    assert.equal(f.calls.length, 0)
  }
  const f = fixture()
  assert.ok((await f.savePlatformRecord('subscriptions', null, {}, subscriptionForm())).success)
  assert.equal(f.calls[0].name, 'platform_write')
})

function deleteForm(reason = '  No longer offered  ') {
  const data = new FormData()
  data.set('reason', reason)
  return data
}

test('plan deletion uses the audited RPC with the owner and a trimmed reason', async () => {
  const f = fixture()
  assert.equal((await f.deletePlan(planId, {}, deleteForm())).success, 'Plan deleted.')
  assert.deepEqual(f.calls, [{ name: 'platform_delete_plan', args: { p_id: planId, p_actor: ownerId, p_reason: 'No longer offered' } }])
})

test('plan deletion requires a valid plan ID and a reason', async () => {
  for (const [id, form] of [['not-a-uuid', deleteForm()], [planId, deleteForm('   ')], [planId, deleteForm('x'.repeat(201))]]) {
    const f = fixture()
    assert.ok((await f.deletePlan(id, {}, form)).error)
    assert.equal(f.calls.length, 0)
  }
})

test('only the platform owner can delete plans', async () => {
  for (const role of ['admin', 'cashier', 'chef', null]) {
    const f = fixture({ role })
    await assert.rejects(() => f.deletePlan(planId, {}, deleteForm()), /redirected/)
    assert.equal(f.calls.length, 0)
  }
})

test('plans with subscriptions, missing plans and missing setup report clear errors', async () => {
  const cases = [
    [{ code: 'P0001', message: 'PLAN_IN_USE' }, /subscription records/],
    [{ code: 'P0001', message: 'PLAN_NOT_FOUND' }, /already have been deleted/],
    [{ code: 'PGRST202', message: 'Could not find the function' }, /PLAN-DELETE-SETUP\.sql/],
    [{ code: '23503', message: 'foreign key' }, /Could not delete/],
  ]
  for (const [rpcError, expected] of cases) {
    const result = await fixture({ rpcError }).deletePlan(planId, {}, deleteForm())
    assert.match(result.error, expected)
    assert.equal(result.success, undefined)
  }
})
