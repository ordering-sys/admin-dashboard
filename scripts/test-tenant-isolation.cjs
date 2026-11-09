const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const crypto = require('node:crypto')

function load(file, mocks) {
  const source = fs.readFileSync(path.join(__dirname, file), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } })
  const sandbox = { exports: {}, File, FormData, Buffer, Date, process: { env: {} }, console: { error() {} }, require(name) { if (!(name in mocks)) throw new Error(`Unexpected import ${name}`); return mocks[name] } }
  vm.runInNewContext(outputText, sandbox)
  return sandbox.exports
}

async function main() {
  const rows = {
    menu_items: [{ id: 'menu-a', restaurant_id: 'a', name_en: 'A tea', available: true }, { id: 'menu-b', restaurant_id: 'b', name_en: 'B tea', available: true }],
    tables: [{ id: 'table-a', restaurant_id: 'a', number: 'T1', token: 'a-token', active: true }, { id: 'table-b', restaurant_id: 'b', number: 'T1', token: 'b-token', active: true }],
    orders: [{ id: 'order-a', restaurant_id: 'a', table_id: 'T1', status: 'pending', items: [], total: 1 }, { id: 'order-b', restaurant_id: 'b', table_id: 'T1', status: 'pending', items: [], total: 2 }],
    admin_users: [{ id: 'admin-a', restaurant_id: 'a', role: 'admin', email: 'a@example.com', password_hash: 'private' }, { id: 'chef-a', restaurant_id: 'a', role: 'chef', email: 'chef@example.com', password_hash: 'private' }, { id: 'chef-b', restaurant_id: 'b', role: 'chef', email: 'b@example.com', password_hash: 'private' }, { id: 'owner', restaurant_id: null, role: 'super_admin' }],
  }
  let actor = { id: 'admin-a', role: 'admin', restaurantId: 'a', workspaceReady: true }
  let queries = 0
  let uploaded = 0
  let notifications = 0
  let missingSugar = false
  const history = []
  const db = { from(table) {
    const filters = []
    let operation = 'select', payload, columns = '*', countOnly = false
    const builder = {
      select(value = '*', options) { columns = value; countOnly = !!options?.count; return this },
      not(key, operator, value) { assert.equal(operator, 'is'); filters.push(row => (row[key] ?? null) !== value); return this },
      eq(key, value) { filters.push(row => row[key] === value); history.push({ table, key, value }); return this },
      neq(key, value) { filters.push(row => row[key] !== value); return this },
      in(key, values) { filters.push(row => values.includes(row[key])); return this },
      gte(key, value) { filters.push(row => row[key] >= value); return this },
      lt(key, value) { filters.push(row => row[key] < value); return this },
      order() { return this }, limit() { return this }, range() { return this },
      insert(value) { operation = 'insert'; payload = Array.isArray(value) ? value[0] : value; return this },
      update(value) { operation = 'update'; payload = value; return this },
      delete() { operation = 'delete'; return this },
      async maybeSingle() { const result = execute(); return { ...result, data: result.data?.[0] ?? null } },
      async single() { return this.maybeSingle() },
      then(resolve, reject) { return Promise.resolve(execute()).then(resolve, reject) },
    }
    function execute() {
      queries++
      if (missingSugar && table === 'menu_items' && (columns.includes('sugar_levels') || (payload && 'sugar_levels' in payload))) return { data: null, error: { code: '42703', message: 'sugar_levels missing' } }
      let data = rows[table].filter(row => filters.every(test => test(row)))
      if (operation === 'insert') { const item = { id: crypto.randomUUID(), ...payload }; rows[table].push(item); data = [item] }
      if (operation === 'update') data.forEach(row => Object.assign(row, payload))
      if (operation === 'delete') rows[table] = rows[table].filter(row => !data.includes(row))
      if (countOnly) return { data: null, count: data.length, error: null }
      return { data: data.map(row => columns === '*' ? { ...row } : Object.fromEntries(columns.split(',').map(key => key.trim()).map(key => [key, row[key]]))), error: null }
    }
    return builder
  } }
  const tenant = load('../lib/tenant.ts', {
    'server-only': {}, '@/lib/current-user': { getCurrentUser: async () => actor?.workspaceReady ? actor : null }, '@/lib/supabase/admin': { createAdminClient: () => db },
  })
  const sugar = load('../lib/sugar.ts', {})
  const helpers = load('../lib/kds/helpers.ts', {})
  // Plan returned by the platform_restaurant_plan database function.
  const planRow = () => ({ plan_name: 'Standard', staff_limit: 8, table_limit: 25, period_end: '2026-12-31', status: 'active', days_left: 20 })
  let planResult = { data: planRow(), error: null }
  const planCalls = []
  const subscription = load('../lib/subscription.ts', {
    'server-only': {}, react: { cache: fn => fn },
    '@/lib/supabase/admin': { createAdminClient: () => ({ rpc(name, args) { assert.equal(name, 'platform_restaurant_plan'); planCalls.push(args.p_restaurant_id); return { maybeSingle: async () => planResult } } }) },
  })
  const mocks = { '@/lib/tenant': tenant, '@/lib/subscription': subscription, 'node:crypto': crypto, 'next/cache': { revalidatePath() {} } }
  const menu = load('../types/menu/actions.ts', { ...mocks, '@/lib/sugar': sugar, '@/lib/r2': { uploadMenuImage: async () => { uploaded++; return { key: 'test', url: 'https://example.com/test' } }, discardMenuImage: async () => {} } })
  const tables = load('../app/actions/tables.ts', mocks)
  const locations = load('../types/tables/location-actions.ts', mocks)
  const kitchen = load('../app/actions/kitchen.ts', { ...mocks, '@/lib/kds/helpers': helpers })
  const orders = load('../app/actions/order.ts', { ...mocks, '@/lib/owner-site': { ownerSiteHref: () => null }, '@/lib/kds/helpers': helpers, '@/lib/telegram': { sendRestaurantTelegram: async restaurantId => { assert.equal(restaurantId, actor.restaurantId); notifications++ } } })
  const roleRoute = load('../app/api/users/role/route.ts', { ...mocks, 'next/server': { NextResponse: Response }, '@/lib/supabase/admin': { createAdminClient: () => db } })
  const register = load('../app/api/auth/register/route.ts', { ...mocks, 'next/server': { NextResponse: Response }, '@supabase/supabase-js': { createClient: () => db }, bcryptjs: { hash: async () => 'hashed-password' }, '@/lib/roles': load('../lib/roles.ts', {}) })

  const context = await tenant.getTenantActor(['admin'])
  rows.menu_items.push({ id: 'legacy-menu', restaurant_id: null, name_en: 'Old shared product', available: true })
  const newShop = { id: 'new-admin', role: 'admin', restaurantId: 'new-shop', workspaceReady: true }
  for (const read of ['menu', 'legacyMenu', 'tables', 'orders', 'staff']) {
    const result = await tenant.tenantData(newShop)[read]()
    assert.equal(result.data.length, 0, `new shops start with no ${read}, including unassigned legacy products`)
  }
  for (const read of ['menu', 'legacyMenu', 'tables', 'orders', 'staff']) {
    const result = await tenant.tenantData(context)[read]()
    assert(result.data.length > 0)
    assert(result.data.every(row => !String(row.id).endsWith('-b')), `${read} must not return restaurant B`)
    assert(result.data.every(row => row.id !== 'legacy-menu'), 'unassigned products must not appear in any restaurant')
    assert(result.data.every(row => !('password_hash' in row)), 'staff hashes are never selected')
  }
  assert.equal((await tables.listTables()).data[0].token, 'a-token')
  assert.equal((await kitchen.listKitchenOrders()).data[0].id, 'order-a')
  assert((await menu.setMenuAvailability('menu-b', false)).error)
  assert((await menu.deleteMenuItem('menu-b')).error)
  const foreignEdit = new FormData()
  foreignEdit.set('image', new File(['test'], 'test.png', { type: 'image/png' }))
  assert((await menu.saveMenuItem('menu-b', foreignEdit)).error)
  assert.equal(uploaded, 0, 'foreign menu IDs are rejected before upload')
  assert.equal(rows.menu_items.find(row => row.id === 'menu-b').available, true)
  assert((await tables.removeTable('table-b')).error)
  assert((await tables.rotateTableToken('table-b')).error)
  assert((await locations.saveTableLocation('table-b', 11, 104, 100)).error)
  assert.equal(rows.tables.find(row => row.id === 'table-b').token, 'b-token')
  assert.equal((await orders.advanceOrderStatus('order-b')).success, false)
  assert.equal(rows.orders.find(row => row.id === 'order-b').status, 'pending')
  assert.equal((await orders.advanceOrderStatus('order-a')).success, true)
  assert(history.some(query => query.table === 'orders' && query.key === 'status' && query.value === 'pending'), 'status mutation retains its concurrency predicate')
  assert.equal((await orders.advanceOrderStatus('order-a')).success, true)
  assert.equal(notifications, 1, 'ready notifications use the verified tenant only')
  assert.equal((await menu.setMenuAvailability('menu-a', false)).success, true)
  assert.equal(rows.menu_items.find(row => row.id === 'menu-a').available, false)
  assert((await tables.addTable('T2')).data)
  assert.equal(rows.tables.find(row => row.number === 'T2').restaurant_id, 'a')
  assert.equal(planCalls.at(-1), 'a', 'the plan is checked for the verified restaurant only')

  // Table allowance: restaurant A now has 2 active tables; B's table does not count.
  planResult = { data: { ...planRow(), table_limit: 2 }, error: null }
  assert.match((await tables.addTable('T3')).error, /Standard plan allows 2 tables/)
  assert(!rows.tables.some(row => row.number === 'T3'), 'blocked tables are not created')
  rows.tables.find(row => row.id === 'table-a').active = false
  assert((await tables.addTable('T3')).data, 'inactive tables do not count toward the allowance')
  rows.tables.find(row => row.id === 'table-a').active = true
  planResult = { data: null, error: null }
  assert.match((await tables.addTable('T4')).error, /subscription has ended/)
  planResult = { data: null, error: { code: '42883' } }
  assert.match((await tables.addTable('T4')).error, /Unable to check your subscription/, 'a missing database function fails closed')
  planResult = { data: planRow(), error: null }
  assert((await tables.rotateTableToken('table-a')).token)
  assert.equal((await locations.saveTableLocation('table-a', 11, 104, 100)).error, '')

  const form = new FormData()
  for (const [key, value] of Object.entries({ name_en: 'New tea', name_km: 'Tea', category: 'Tea', price: '1.50', available: 'on', restaurant_id: 'b' })) form.set(key, value)
  missingSugar = true
  assert.equal((await menu.saveMenuItem(null, form)).success, true, 'the legacy sugar fallback still works')
  missingSugar = false
  assert.equal(rows.menu_items.find(row => row.name_en === 'New tea').restaurant_id, 'a', 'forged tenant ID is ignored on create and fallback')

  // Staff allowance: restaurant A has 2 accounts (owner admin + chef); B's chef does not count.
  const newStaff = email => register.POST(new Request('https://example.com/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'New staff', email, password: 'password123', role: 'chef', restaurant_id: 'b' }) }))
  planResult = { data: { ...planRow(), staff_limit: 2 }, error: null }
  const overLimit = await newStaff('limit@example.com')
  assert.equal(overLimit.status, 403)
  assert.match((await overLimit.json()).error, /allows 2 accounts, including the owner/)
  rows.admin_users.find(row => row.id === 'chef-a').active = false
  assert.equal((await newStaff('disabled-slot@example.com')).status, 201, 'disabled accounts do not count toward the allowance')
  rows.admin_users.find(row => row.id === 'chef-a').active = true
  rows.admin_users = rows.admin_users.filter(row => row.email !== 'disabled-slot@example.com')
  planResult = { data: null, error: null }
  assert.equal((await newStaff('ended@example.com')).status, 403)
  planResult = { data: planRow(), error: null }
  assert(!rows.admin_users.some(row => ['limit@example.com', 'ended@example.com'].includes(row.email)), 'blocked accounts are not created')

  const response = await newStaff('new@example.com')
  assert.equal(response.status, 201)
  assert.equal(rows.admin_users.find(row => row.email === 'new@example.com').restaurant_id, 'a')
  const foreignRole = await roleRoute.PATCH(new Request('https://example.com/api/users/role', { method: 'PATCH', body: JSON.stringify({ id: 'chef-b', role: 'cashier', restaurant_id: 'b' }) }))
  assert.equal(foreignRole.status, 404)
  assert.equal(rows.admin_users.find(row => row.id === 'chef-b').role, 'chef')
  const ownRole = await roleRoute.PATCH(new Request('https://example.com/api/users/role', { method: 'PATCH', body: JSON.stringify({ id: 'chef-a', role: 'cashier' }) }))
  assert.equal(ownRole.status, 200)

  actor = { id: 'admin-b', role: 'admin', restaurantId: 'b', workspaceReady: true }
  assert.equal((await tables.listTables()).data[0].id, 'table-b', 'switching accounts scopes the next query to B')
  assert.equal((await kitchen.listKitchenOrders()).data[0].id, 'order-b')
  assert((await menu.deleteMenuItem('menu-a')).error, 'isolation is symmetric')
  for (const denied of [null, { id: 'owner', role: 'super_admin', restaurantId: 'a', workspaceReady: true }, { id: 'unassigned', role: 'admin', restaurantId: null, workspaceReady: true }, { id: 'setup', role: 'admin', restaurantId: 'a', workspaceReady: false }]) {
    actor = denied
    const count = queries
    assert((await tables.listTables()).error)
    assert((await menu.deleteMenuItem('menu-a')).error)
    assert.equal((await orders.advanceOrderStatus('order-a')).success, false)
    assert.equal(queries, count, 'denied callers never reach operational database queries')
  }
  actor = { id: 'cashier', role: 'cashier', restaurantId: 'a', workspaceReady: true }
  const cashierOrders = await kitchen.listKitchenOrders()
  assert(!cashierOrders.error, 'cashiers can load kitchen orders')
  assert(cashierOrders.data.every(order => order.id !== 'order-b'), 'cashiers only see their restaurant orders')
  assert.equal((await orders.advanceOrderStatus('order-b')).success, false, 'cashiers cannot update another restaurant')
  assert((await menu.deleteMenuItem('menu-a')).error)
  actor = { id: 'chef', role: 'chef', restaurantId: 'a', workspaceReady: true }
  assert((await tables.listTables()).error)
  assert((await menu.deleteMenuItem('menu-a')).error)
  console.log('Tenant isolation checks passed: two restaurants, forged tenant/record IDs, menu fallback/uploads, table/QR/location operations, kitchen/status concurrency, staff creation/roles, plan table/staff allowances, and denied callers.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
