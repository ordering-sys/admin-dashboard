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

// Shop accounts oldest first: one owner, then three crew. A staff limit of 3 leaves two crew places.
const staff = [
  { id: 'owner', role: 'admin' },
  { id: 'chef-1', role: 'chef' },
  { id: 'cashier-1', role: 'cashier' },
  { id: 'chef-2', role: 'chef' },
]

function setup({ plan = { staffLimit: 3, tableLimit: 5 }, planError = false, staffError = null } = {}) {
  const reads = []
  const planCalls = { count: 0 }
  const db = {
    from(table) {
      reads.push(table)
      const query = {
        select() { return query }, eq() { return query }, neq() { return query }, not() { return query },
        order() { return query }, limit() { return query },
        then(resolve, reject) {
          const data = table === 'admin_users' ? staff : [{ id: 't1' }]
          return Promise.resolve(staffError && table === 'admin_users' ? { data: null, error: staffError } : { data, error: null }).then(resolve, reject)
        },
      }
      return query
    },
  }
  const getRestaurantPlan = async () => { planCalls.count++; return { plan: planError ? null : plan, error: planError } }
  const lock = load('lib/plan-lock.ts', {
    'server-only': {},
    react: { cache: fn => fn },
    '@/lib/supabase/admin': { createAdminClient: () => db },
    '@/lib/subscription': { getRestaurantPlan },
  })
  return { lock, reads, planCalls, getRestaurantPlan }
}

test('the oldest crew keep their places; later crew are locked; owners never are', async () => {
  const { lock } = setup()
  assert.equal(await lock.isStaffLocked('chef-1', 'chef', 'shop'), false)
  assert.equal(await lock.isStaffLocked('cashier-1', 'cashier', 'shop'), false)
  assert.equal(await lock.isStaffLocked('chef-2', 'chef', 'shop'), true)
  assert.equal(await lock.isStaffLocked('owner', 'admin', 'shop'), false)
})

test('the staff check matches getPlanLocks and no longer reads the table list', async () => {
  const { lock, reads } = setup()
  const locks = await lock.getPlanLocks('shop')
  assert.deepEqual([...locks.lockedStaffIds], ['chef-2'])
  reads.length = 0
  await lock.isStaffLocked('chef-2', 'chef', 'shop')
  assert.deepEqual(reads, ['admin_users'], 'only the staff list is read')
})

test('a plan already being loaded is reused instead of read again', async () => {
  const { lock, planCalls, getRestaurantPlan } = setup()
  const shared = getRestaurantPlan()
  assert.equal(await lock.isStaffLocked('chef-2', 'chef', 'shop', shared), true)
  assert.equal(planCalls.count, 1)
})

test('fails closed when the staff list cannot be read; no current plan leaves it to other guards', async () => {
  assert.equal(await setup({ staffError: { code: 'XX000' } }).lock.isStaffLocked('chef-1', 'chef', 'shop'), true)
  assert.equal(await setup({ planError: true }).lock.isStaffLocked('chef-2', 'chef', 'shop'), false)
})
