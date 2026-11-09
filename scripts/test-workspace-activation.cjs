const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

const id = '11111111-1111-4111-8111-111111111111'
const state = { owner: true, status: 'active', admin: true, subscription: true, subscriptionError: false, schema: true, enabled: false, writes: 0, reads: 0 }
const db = { from(table) {
  const filters = {}
  let update = false
  const query = {
    select() { return this }, eq(key, value) { filters[key] = value; return this }, in(key, values) { filters[key] = values; return this }, gte(key, value) { filters[`${key}>=`] = value; return this }, limit() { return this },
    update(values) { assert.equal(values.operations_enabled, true); assert.equal(Object.keys(values).length, 1); update = true; return this },
    async maybeSingle() { return execute() },
    then(resolve, reject) { return Promise.resolve(execute()).then(resolve, reject) },
  }
  function execute() {
    state.reads++
    if (table === 'platform_restaurants') {
      assert.equal(filters.id, id)
      if (update) { assert.equal(filters.status, 'active'); state.writes++; state.enabled = true; return { data: { id } } }
      return { data: { id, status: state.status, operations_enabled: state.enabled } }
    }
    assert.equal(filters.restaurant_id, id)
    if (table === 'admin_users') {
      assert.equal(filters.role, 'admin'); assert.equal(filters.active, true)
      return { data: state.admin ? { id: 'admin' } : null }
    }
    if (table === 'platform_subscriptions') {
      assert.deepEqual(filters.status, ['trial', 'active']); assert.equal(filters['period_end>='], '2026-01-01')
      return state.subscriptionError ? { data: null, error: { code: '42P01' } } : { data: state.subscription ? { id: 'subscription' } : null }
    }
    return { data: [], error: state.schema ? null : { code: '42703' } }
  }
  return query
} }
const mocks = {
  bcryptjs: {}, 'next/cache': { revalidatePath() {} },
  '@/lib/supabase/admin': { createAdminClient: () => db },
  '@/lib/platform': { platformToday: () => '2026-01-01', usableSubscriptionStatuses: ['trial', 'active'], requirePlatformOwner: async () => { if (!state.owner) throw new Error('Unauthorized'); return { id: 'owner' } } },
}
const source = fs.readFileSync(require('node:path').join(__dirname, '../app/platform/actions.ts'), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText
const sandbox = { exports: {}, require: name => { if (!(name in mocks)) throw new Error(name); return mocks[name] } }
vm.runInNewContext(compiled, sandbox)
const activate = () => sandbox.exports.activateWorkspace(id, {}, new FormData())
async function main() {
  state.owner = false
  await assert.rejects(activate, /Unauthorized/)
  assert.equal(state.reads, 0)
  state.owner = true
  assert((await sandbox.exports.activateWorkspace('invalid', {}, new FormData())).error)
  for (const status of ['pending', 'suspended']) { state.status = status; assert((await activate()).error) }
  state.status = 'active'; state.admin = false
  assert((await activate()).error)
  state.admin = true; state.subscription = false
  assert.match((await activate()).error, /subscription/)
  state.subscription = true; state.subscriptionError = true
  assert((await activate()).error)
  state.subscriptionError = false; state.schema = false
  assert((await activate()).error)
  assert.equal(state.writes, 0)
  state.schema = true
  assert((await activate()).success)
  assert.equal(state.writes, 1)
  assert((await activate()).success)
  assert.equal(state.writes, 1, 'repeated activation is idempotent')
  console.log('Workspace activation checks passed: owner access, approval, linked admin, current subscription, tenant schema, scoped update, and repeated activation.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
