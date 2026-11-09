const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const http = require('node:http')
const crypto = require('node:crypto')
const ts = require('typescript')

function load(file, mocks, globals = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText
  const sandbox = { exports: {}, Buffer, AbortSignal, Date, process: { env: { TELEGRAM_ENCRYPTION_KEY: 'test-secret', TELEGRAM_BOT_TOKEN: '999:legacy_token_for_testing_only', TELEGRAM_CHAT_ID: 'shared-chat' } }, console: { error() {}, warn() {} }, require(name) { if (!(name in mocks)) throw new Error(`Unexpected import: ${name}`); return mocks[name] }, ...globals }
  vm.runInNewContext(compiled, sandbox)
  return sandbox.exports
}

async function main() {
  const calls = []
  let status = 200
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk
    const payload = JSON.parse(body)
    const method = req.url.split('/').at(-1)
    calls.push({ url: req.url, method, payload })
    const result = method === 'getMe' ? { username: 'restaurant_bot' }
      : method === 'getChat' ? { id: Number(payload.chat_id), type: 'supergroup', title: 'Kitchen' }
      : method === 'getUpdates' ? [{ message: { chat: { id: -1001, type: 'supergroup', title: 'Kitchen' } } }, { message: { chat: { id: -1001, type: 'supergroup', title: 'Kitchen' } } }]
      : { message_id: 1 }
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(status === 200 ? { ok: true, result } : { ok: false, error_code: status, description: 'sensitive-upstream-body' }))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const origin = `http://127.0.0.1:${server.address().port}`
    const api = load('lib/telegram-api.ts', { 'server-only': {} }, { fetch: (url, init) => fetch(origin + new URL(url).pathname, init) })
    const token = '123456:abcdefghijklmnopqrstuvwxyz_123456'
    const records = new Map()
    let actor = { id: 'admin-a', role: 'admin', restaurantId: 'a' }
    let queries = 0
    const db = { from(table) {
      queries++
      let id, value, operation
      return {
        select() { return this }, eq(key, next) { assert(['restaurant_id', 'id'].includes(key)); id = next; return this },
        upsert(next) { id = next.restaurant_id; value = next; operation = 'upsert'; return this },
        update(next) { value = next; operation = 'update'; return this },
        async maybeSingle() { return { data: table === 'platform_restaurants' ? { telegram_chat_id: 'legacy-chat' } : records.get(id) ?? null, error: null } },
        then(resolve, reject) { if (operation === 'upsert') records.set(id, value); if (operation === 'update') records.set(id, { ...records.get(id), ...value }); return Promise.resolve({ error: null }).then(resolve, reject) },
      }
    } }
    const settings = load('lib/telegram-settings.ts', { 'server-only': {}, 'node:crypto': crypto, '@/lib/supabase/admin': { createAdminClient: () => db } })
    const encrypted = settings.encryptTelegramToken(token, 'a')
    assert(!encrypted.includes(token))
    assert.equal(settings.decryptTelegramToken(encrypted, 'a'), token)
    assert.throws(() => settings.decryptTelegramToken(encrypted, 'b'), 'tokens are bound to their restaurant')
    for (const code of ['42P01', 'PGRST205', '42501']) {
      const unavailable = load('lib/telegram-settings.ts', { 'server-only': {}, 'node:crypto': crypto, '@/lib/supabase/admin': { createAdminClient: () => ({ from: () => ({ select() { return this }, eq() { return this }, maybeSingle: async () => ({ error: { code }, data: null }) }) }) } })
      await assert.rejects(() => unavailable.readTelegramSettings('a'), /unavailable/)
      if (code === '42501') await assert.rejects(() => unavailable.readTelegramSettings('a', true), /unavailable/, 'permission failures must not enable legacy fallback')
      else assert.equal(await unavailable.readTelegramSettings('a', true), null, 'legacy alerts survive an unapplied migration')
    }
    const { configureTelegram } = load('app/(admin)/notifications/actions.ts', {
      'next/cache': { revalidatePath() {} }, '@/lib/tenant': { getTenantActor: async roles => actor && roles.includes(actor.role) ? actor : null },
      '@/lib/supabase/admin': { createAdminClient: () => db }, '@/lib/telegram-api': api, '@/lib/telegram-settings': settings,
    })
    const form = new FormData(); form.set('bot_token', token); form.set('chat_id', '-1001'); form.set('restaurant_id', 'b')
    const found = await configureTelegram('find', form)
    assert.equal(found.chats.length, 1, 'chat discovery deduplicates chats')
    assert((await configureTelegram('save', form)).success)
    assert(records.has('a')); assert(!records.has('b'), 'forged restaurant ID is ignored')
    assert(!JSON.stringify(await configureTelegram('test', form)).includes(token), 'responses never expose tokens')
    assert.equal(calls.at(-1).payload.chat_id, '-1001')
    for (const code of [401, 403, 409, 429, 500]) {
      status = code
      const result = await configureTelegram('test', form)
      assert(result.error); assert(!result.error.includes(token)); assert(!result.error.includes('sensitive-upstream-body'))
    }
    status = 200
    const delivery = load('lib/telegram.ts', { 'server-only': {}, '@/lib/supabase/admin': { createAdminClient: () => db }, '@/lib/telegram-api': api, '@/lib/telegram-settings': settings })
    await configureTelegram('pause', form)
    let count = calls.length
    await delivery.sendRestaurantTelegram('a', 'Order ready')
    assert.equal(calls.length, count, 'paused alerts send nothing')
    await configureTelegram('resume', form)
    await delivery.sendRestaurantTelegram('a', 'Order ready')
    assert.equal(calls.at(-1).payload.chat_id, '-1001')
    assert(calls.at(-1).url.includes(token))
    status = 500
    await delivery.sendRestaurantTelegram('a', 'Order ready') // upstream errors must not reject the order action
    status = 200
    actor = { id: 'admin-b', role: 'admin', restaurantId: 'b' }
    assert((await configureTelegram('test', new FormData())).error, 'another restaurant cannot use A’s saved token')
    for (const role of ['cashier', 'chef', 'super_admin']) {
      actor = { id: role, role, restaurantId: 'a' }
      count = queries
      assert((await configureTelegram('save', form)).error)
      assert.equal(queries, count, 'denied roles never read bot credentials')
    }
    const offline = load('lib/telegram-api.ts', { 'server-only': {} }, { fetch: async () => { throw new Error('network error with secret') } })
    await assert.rejects(() => offline.telegramApi(token, 'sendMessage'), /could not be reached/)
    console.log('Telegram checks passed against a local HTTP stand-in: encryption, tenant isolation, discovery, delivery, pause/resume, access controls, network failure, and 401/403/409/429/500 errors. No live Telegram messages sent.')
  } finally { await new Promise(resolve => server.close(resolve)) }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
