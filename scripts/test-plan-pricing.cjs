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
  for (const [key, value] of Object.entries({ name: 'Whole system build', offering_type: 'system', billing_interval: 'one_time', price: '500.50', staff_limit: '3', table_limit: '10', features: 'Public website\nAdmin dashboard\nKitchen display', status: 'archived', ...changes })) data.set(key, value)
  return data
}
function subscriptionForm() {
  const data = new FormData()
  for (const [key, value] of Object.entries({ restaurant_id: ownerId, plan_id: planId, status: 'active', period_end: '2027-01-31', billing_reference: 'INV-1' })) data.set(key, value)
  return data
}

test('one-time builds and all add-on frequencies use the audited pricing RPC and preserve cents', async () => {
  for (const offering_type of ['system', 'addon']) for (const billing_interval of ['one_time', 'monthly', 'yearly']) {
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
