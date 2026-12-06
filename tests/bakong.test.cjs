const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const ts = require('typescript')

const root = path.join(__dirname, '..')
function compile(file) {
  return ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
}
function load(file, mocks = {}, env = {}) {
  const sandbox = { exports: {}, Buffer, AbortSignal, URL, Intl, Date, JSON, Math, Number, String, process: { env }, console: { error() {} }, require(name) { if (!(name in mocks)) throw new Error(`Unexpected import: ${name}`); return mocks[name] } }
  sandbox.module = { exports: sandbox.exports }
  vm.runInNewContext(compile(file), sandbox)
  return sandbox.exports
}

const core = load('lib/bakong/core.ts')
const jwt = (payload) => ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'sig'].join('.')
const env = { BAKONG_ACCOUNT_ID: 'platform@aclb', BAKONG_MERCHANT_NAME: 'Test Platform', BAKONG_MERCHANT_CITY: 'Phnom Penh', BAKONG_TOKEN: jwt({ exp: 2_000_000_000 }) }

test('settings: complete values give a config, wrong ones are named (never their values)', () => {
  const ok = core.readBakongConfig(env)
  assert.equal(ok.config.accountId, 'platform@aclb')
  assert.equal(ok.config.apiUrl, 'https://api-bakong.nbc.gov.kh')
  assert.equal(core.readBakongConfig({ ...env, BAKONG_API_URL: 'https://sit-api-bakong.nbc.gov.kh/' }).config.apiUrl, 'https://sit-api-bakong.nbc.gov.kh')
  assert.deepEqual([...core.readBakongConfig({}).problems], ['BAKONG_ACCOUNT_ID', 'BAKONG_MERCHANT_NAME', 'BAKONG_TOKEN'])
  assert.deepEqual([...core.readBakongConfig({ ...env, BAKONG_MERCHANT_NAME: 'ហាងខ្មែរ' }).problems], ['BAKONG_MERCHANT_NAME'], 'KHQR names must be plain Latin')
  assert.deepEqual([...core.readBakongConfig({ ...env, BAKONG_MERCHANT_NAME: 'x'.repeat(26) }).problems], ['BAKONG_MERCHANT_NAME'])
  assert.deepEqual([...core.readBakongConfig({ ...env, BAKONG_API_URL: 'http://api-bakong.nbc.gov.kh' }).problems], ['BAKONG_API_URL'], 'https only')
  assert.deepEqual([...core.readBakongConfig({ ...env, BAKONG_MERCHANT_ID: '123' }).problems], ['BAKONG_ACQUIRING_BANK'], 'merchant id needs its bank')
  const text = JSON.stringify(core.readBakongConfig({ ...env, BAKONG_ACCOUNT_ID: 'bad' }))
  assert.ok(!text.includes(env.BAKONG_TOKEN), 'problems never include the token')
})

test('token: days left are read from the JWT exp', () => {
  assert.equal(core.tokenSecondsLeft(jwt({ exp: 1000 }), 400_000), 600)
  assert.equal(core.tokenSecondsLeft('not-a-token', 0), null)
})

test('money: cents compare exactly and format as USD', () => {
  assert.equal(core.toCents('30'), 3000)
  assert.equal(core.toCents('30.5'), 3050)
  assert.equal(core.toCents(30.5), 3050)
  assert.equal(core.toCents('0.01'), 1)
  assert.ok(Number.isNaN(core.toCents('-1')))
  assert.ok(Number.isNaN(core.toCents('1.234')))
  assert.ok(Number.isNaN(core.toCents('abc')))
  assert.equal(core.formatUsd('1234.5'), '$1,234.50')
  assert.equal(core.formatUsd('x'), '$0.00')
})

test('bill numbers fit the KHQR 25-character limit and the database pattern', () => {
  const bill = core.billNumberFrom(crypto.randomBytes(8).toString('hex'))
  assert.match(bill, /^PLN-[0-9A-F]{10}$/)
  assert.ok(bill.length <= 25)
  assert.throws(() => core.billNumberFrom('ab'))
})

test('Bakong answers: paid, not found, failed and every error kind', () => {
  const hash = 'a'.repeat(64)
  const paid = core.parseCheckResponse(200, { responseCode: 0, data: { hash, fromAccountId: 'x@bank', toAccountId: 'platform@aclb', currency: 'usd', amount: 1.0 } })
  assert.equal(paid.state, 'paid'); assert.equal(paid.currency, 'USD'); assert.equal(paid.amount, 1)
  assert.equal(core.parseCheckResponse(200, { responseCode: 0, data: { hash, toAccountId: 'p@b', currency: 'USD', amount: '12.50' } }).amount, 12.5, 'amount may come as a string')
  assert.equal(core.parseCheckResponse(200, { responseCode: 1, errorCode: 1, data: null }).state, 'not_found')
  assert.equal(core.parseCheckResponse(200, { responseCode: 1, errorCode: 3, data: null }).state, 'failed')
  assert.equal(core.parseCheckResponse(401, null).reason, 'token')
  assert.equal(core.parseCheckResponse(200, { responseCode: 1, errorCode: 6 }).reason, 'token')
  assert.equal(core.parseCheckResponse(429, null).reason, 'rate_limited')
  assert.equal(core.parseCheckResponse(403, null).reason, 'blocked')
  assert.equal(core.parseCheckResponse(503, null).reason, 'unavailable')
  assert.equal(core.parseCheckResponse(200, { responseCode: 0, data: { hash: 'short', toAccountId: 'p@b', currency: 'USD', amount: 1 } }).reason, 'bad_response', 'a malformed "paid" is never trusted')
})

test('database errors become bilingual messages, unknown ones a safe default', () => {
  for (const code of ['PLAN_NOT_PAYABLE', 'NO_SUBSCRIPTION', 'CHANGE_SCHEDULED', 'CREDIT_EXCEEDS_PRICE', 'QUOTE_CHANGED', 'NOT_ALLOWED', 'something else']) {
    const text = core.paymentErrorText(`ERROR: ${code}`)
    assert.ok(text.en && text.km && text.en !== text.km)
    assert.ok(!text.en.includes('ERROR'))
  }
  for (const kind of ['renew', 'upgrade', 'downgrade', 'new']) {
    const text = core.kindText(kind, '2027-01-01', '2027-02-01')
    assert.ok(text.en.includes('2027-02-01') && text.km.includes('2027-02-01'))
  }
})

test('QR builder: the real NBC SDK makes a dynamic USD KHQR that decodes back to our values', () => {
  const server = load('lib/bakong/server.ts', { 'server-only': {}, 'node:crypto': crypto, 'bakong-khqr': require('bakong-khqr'), '@/lib/bakong/core': core }, env)
  const config = core.readBakongConfig(env).config
  const expiresAt = Date.now() + core.QR_TTL_MS
  const { qr, md5 } = server.createPlanQr(config, { amount: '30.50', billNumber: 'PLN-0123456789', expiresAt })
  assert.equal(md5, crypto.createHash('md5').update(qr).digest('hex'))
  const { BakongKHQR } = require('bakong-khqr')
  assert.equal(BakongKHQR.verify(qr).isValid, true)
  const decoded = BakongKHQR.decode(qr).data
  assert.equal(decoded.bakongAccountID, 'platform@aclb')
  assert.equal(decoded.transactionCurrency, '840')
  assert.equal(decoded.transactionAmount, '30.50')
  assert.equal(decoded.billNumber, 'PLN-0123456789')
  assert.equal(decoded.merchantName, 'Test Platform')
  assert.equal(decoded.expirationTimestamp, String(expiresAt))
  assert.throws(() => server.createPlanQr(config, { amount: '0', billNumber: 'PLN-0123456789', expiresAt }))
  assert.throws(() => server.createPlanQr(config, { amount: '30', billNumber: 'PLN-0123456789', expiresAt: Date.now() - 1000 }), /SDK error/)
})

test('merchant accounts use the merchant QR (tag 30)', () => {
  const merchantEnv = { ...env, BAKONG_MERCHANT_ID: '123456', BAKONG_ACQUIRING_BANK: 'Dev Bank' }
  const server = load('lib/bakong/server.ts', { 'server-only': {}, 'node:crypto': crypto, 'bakong-khqr': require('bakong-khqr'), '@/lib/bakong/core': core }, merchantEnv)
  const { qr } = server.createPlanQr(core.readBakongConfig(merchantEnv).config, { amount: '5', billNumber: 'PLN-0123456789', expiresAt: Date.now() + 60_000 })
  assert.equal(require('bakong-khqr').BakongKHQR.decode(qr).data.merchantType, '30')
})

test('safety: payment code stays on the server and never exposes the token', () => {
  for (const file of ['lib/bakong/server.ts', 'lib/bakong/payments.ts']) assert.match(fs.readFileSync(path.join(root, file), 'utf8'), /^import 'server-only'/)
  const client = fs.readFileSync(path.join(root, 'components/PlanPayment.tsx'), 'utf8')
  assert.ok(!/BAKONG_|lib\/bakong\/server|from '@\/lib\/bakong\/payments'(?!.*type)/.test(client.replace(/import type[^\n]*\n/g, '')), 'client component imports no server Bakong code')
  for (const file of ['lib/bakong/server.ts', 'lib/bakong/payments.ts', 'app/actions/plan-payment.ts']) {
    assert.ok(!/console\.\w+\([^)]*token/i.test(fs.readFileSync(path.join(root, file), 'utf8')), `${file} never logs the token`)
  }
  const sql = fs.readFileSync(path.join(root, 'database/BAKONG-PAYMENT-SETUP.sql'), 'utf8')
  assert.match(sql, /revoke all on table public\.platform_payments from public, anon, authenticated/)
  assert.match(sql, /platform_payments_hash_once/)
  assert.match(sql, /if v_pay\.status = 'paid' then return 'already_paid'/)
})

test('roles: only the owner pays, only the super admin applies, resolves or cancels', () => {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8')
  const pay = read('app/actions/plan-payment.ts')
  assert.match(pay, /user\.role !== 'admin'/, 'payment actions refuse everyone but the shop owner')
  assert.match(pay, /\.eq\('restaurant_id', owner\.restaurantId\)/, 'an owner can only poll their own payments')
  const follow = read('app/platform/payment-actions.ts')
  assert.equal((follow.match(/await requirePlatformOwner\(\)/g) ?? []).length, 2, 'both super admin actions check the role')
  const sql = read('database/BAKONG-PAYMENT-SETUP.sql')
  assert.equal((sql.match(/raise exception 'PLATFORM_OWNER_REQUIRED'/g) ?? []).length, 2, 'the database checks the super admin again')
  assert.match(sql, /role = 'admin' and active is distinct from false/, 'opening a payment re-checks the owner in SQL')
  assert.match(read('components/ContactDialog.tsx'), /canPay=\{canRequest && canPay\}/, 'staff dialogs (no canRequest) never show Pay')
  assert.match(read('components/Table/tables-client.tsx'), /canPay=\{canPause && canPay\}/, 'only the owner (canPause) gets Pay on Tables')
  assert.match(read('lib/admin-navigation.ts'), /platformNavigation = \[[\s\S]*\/platform\/payments/, 'the payments page is in the super admin menu only')
})

test('yearly plans show their saving against the matching monthly plan', () => {
  const { yearlySavingPercent } = load('lib/plan-savings.ts')
  const plans = [
    { id: 'pm', price: 20, yearly: false, tables: 10, staff: 5 },
    { id: 'py', price: 200, yearly: true, tables: 10, staff: 5 },
    { id: 'sy', price: 100, yearly: true, tables: 3, staff: 2 },
    { id: 'xy', price: 240, yearly: true, tables: 10, staff: 5 },
  ]
  assert.equal(yearlySavingPercent(plans[1], plans), 17, '$200/yr vs $20/mo saves 17%')
  assert.equal(yearlySavingPercent(plans[2], plans), null, 'no monthly plan with the same limits')
  assert.equal(yearlySavingPercent(plans[3], plans), null, 'no saving, no badge')
  assert.equal(yearlySavingPercent(plans[0], plans), null, 'monthly plans have no badge')
})

test('yearly plan hint: bigger monthly plans point to the matching yearly plan', () => {
  const { yearlyUpgradeHint } = load('lib/plan-savings.ts')
  const plan = (id, name, price, yearly, tables, staff, current = false) => ({ id, name, price, yearly, tables, staff, current })
  const onStarterYearly = [
    plan('sm', 'Starter', 29, false, 10, 3), plan('sy', 'Starter Yearly', 290, true, 10, 3, true),
    plan('pm', 'Pro', 89, false, 60, 20), plan('py', 'Pro Yearly', 890, true, 60, 20),
    plan('xm', 'Max', 150, false, 100, 40),
  ]
  assert.equal(yearlyUpgradeHint(onStarterYearly[2], onStarterYearly).yearlyName, 'Pro Yearly', 'bigger monthly plan names its yearly twin')
  assert.equal(yearlyUpgradeHint(onStarterYearly[4], onStarterYearly).yearlyName, null, 'no yearly twin: generic hint')
  assert.equal(yearlyUpgradeHint(onStarterYearly[0], onStarterYearly), null, 'same size monthly plan: no hint')
  assert.equal(yearlyUpgradeHint(onStarterYearly[3], onStarterYearly), null, 'yearly plans need no hint')
  const onStarterMonthly = onStarterYearly.map(p => ({ ...p, current: p.id === 'sm' }))
  assert.equal(yearlyUpgradeHint(onStarterMonthly[2], onStarterMonthly), null, 'monthly shops upgrade today')
})

test('legal links: built from the public website URL, hidden when it is missing or unsafe', () => {
  const { legalUrls } = load('lib/legal-links.ts')
  assert.deepEqual({ ...legalUrls('https://boktou.example/') }, { terms: 'https://boktou.example/terms', privacy: 'https://boktou.example/privacy' })
  assert.equal(legalUrls('http://localhost:3000').terms, 'http://localhost:3000/terms')
  assert.equal(legalUrls(undefined), null)
  assert.equal(legalUrls(''), null)
  assert.equal(legalUrls('javascript:alert(1)'), null)
})

test('legal pages: content check, version line, and only the super admin publishes', () => {
  const legal = load('lib/legal-doc.ts')
  const pair = (en, km) => ({ en, km })
  const good = { eyebrow: pair('Fine print', 'លម្អិត'), title: pair('Terms', 'លក្ខខណ្ឌ'), intro: pair('Intro', 'សេចក្តីផ្តើម'),
    sections: [{ id: 'plans', title: pair('Plans', 'គម្រោង'), body: [pair(' Paid in advance.\u0000 ', 'បង់ជាមុន។')] }, { title: pair('Plans & refunds', 'ការប្រគល់ប្រាក់'), body: [], list: [pair('One', 'មួយ')] }] }
  const ok = legal.parseLegalContent(good)
  assert.equal(ok.ok, true)
  assert.equal(ok.value.sections[0].body[0].en, 'Paid in advance.', 'control characters and edges are cleaned')
  assert.equal(ok.value.sections[1].id, 'plans-refunds', 'new sections get a link name from the English title')
  assert.equal(legal.parseLegalContent({ ...good, title: pair('Terms', '') }).ok, false, 'Khmer is required')
  assert.match(legal.parseLegalContent({ ...good, title: pair('Terms', '') }).error.en, /Page title: fill in both/)
  assert.equal(legal.parseLegalContent({ ...good, sections: [] }).ok, false, 'at least one section')
  assert.equal(legal.parseLegalContent({ ...good, sections: [good.sections[0], good.sections[0]] }).ok, false, 'link names are unique')
  assert.equal(legal.parseLegalContent({ ...good, sections: [{ ...good.sections[0], body: [] }] }).ok, false, 'a section needs text')
  assert.equal(legal.parseLegalContent({ ...good, intro: pair('x'.repeat(2001), 'x') }).ok, false, 'length limit')
  assert.equal(legal.parseLegalContent('<script>').ok, false)
  assert.deepEqual({ ...legal.legalUpdatedLine('2026-12-03T18:30:00Z', 12) }, { en: 'Version 12 · Last updated: 4 December 2026', km: 'កំណែទី ១២ · កែប្រែចុងក្រោយ៖ ៤ ធ្នូ ២០២៦' }, 'dated in Cambodia time')

  const actions = fs.readFileSync(path.join(__dirname, '..', 'app/platform/legal-actions.ts'), 'utf8')
  assert.match(actions, /^'use server'/)
  for (const name of ['publishLegalDocument', 'loadLegalVersion']) {
    const body = actions.slice(actions.indexOf(`export async function ${name}(`))
    assert.ok(body.length < actions.length && body.slice(body.indexOf('await ')).startsWith('await requirePlatformOwner()'), `${name} checks the super admin first`)
  }
  const sql = fs.readFileSync(path.join(__dirname, '..', 'database/LEGAL-PAGES-SETUP.sql'), 'utf8')
  assert.match(sql, /grant select, insert on public\.platform_legal_documents to service_role;/, 'versions can be added, never changed')
  assert.doesNotMatch(sql, /grant[^;]*(update|delete)[^;]*platform_legal_documents/i)
  assert.match(sql, /role = 'super_admin'/)
  assert.match(sql, /VERSION_CHANGED/)
  const admin = fs.readFileSync(path.join(__dirname, '..', 'lib/legal-doc.ts'), 'utf8')
  const site = fs.readFileSync(path.join(__dirname, '..', '..', 'public-website/lib/legal-doc.ts'), 'utf8')
  assert.equal(admin, site, 'the editor and the website use the same rules')
})

test('plan changes work like common subscription services: cheaper plans are booked for free', () => {
  const { planChange } = load('lib/plan-savings.ts')
  const plan = (id, price, yearly, current = false) => ({ id, price, yearly, tables: 10, staff: 3, current })
  const pro = plan('pro', 89, false, true), starter = plan('starter', 29, false), business = plan('biz', 149, false)
  const starterYear = plan('sy', 290, true), proYear = plan('py', 890, true)
  assert.equal(planChange(pro, pro, 'active'), 'renew')
  assert.equal(planChange(business, pro, 'active'), 'upgrade', 'pricier per month starts today')
  assert.equal(planChange(starter, pro, 'active'), 'switch', 'cheaper is booked for the period end')
  assert.equal(planChange(proYear, pro, 'active'), 'switch', '$74.17/mo yearly is cheaper per month than $89 monthly')
  assert.equal(planChange({ ...pro, current: false }, { ...proYear }, 'active'), 'switch', 'yearly -> monthly waits for the year to end')
  assert.equal(planChange(starter, pro, 'trial'), 'new')
  assert.equal(planChange(pro, pro, 'ended'), 'new')
  assert.equal(planChange(starterYear, { ...starter, price: 20 }, 'active'), 'upgrade', 'same or higher per month')

  const sql = fs.readFileSync(path.join(__dirname, '..', 'database/BAKONG-PAYMENT-SETUP.sql'), 'utf8')
  assert.doesNotMatch(sql, /as \$\s*$|end \$;/m, 'every function body uses $$ quoting')
  assert.equal((sql.match(/ as \$\$/g) ?? []).length, (sql.match(/end \$\$;/g) ?? []).length, 'every $$ body is closed')
  assert.match(sql, /if q\.kind = 'downgrade' then raise exception 'BOOK_INSTEAD'/, 'cheaper plans are never paid on their own')
  assert.match(sql, /create or replace function public\.platform_book_plan_change\(p_restaurant_id uuid, p_plan_id uuid, p_actor uuid\)/)
  assert.match(sql, /create or replace function public\.platform_unbook_plan_change\(p_restaurant_id uuid, p_actor uuid\)/)
  assert.equal((sql.match(/raise exception 'ALREADY_PAID'/g) ?? []).length, 2, 'owner and super admin can only cancel unpaid bookings')
  for (const fn of ['platform_book_plan_change(uuid, uuid, uuid)', 'platform_unbook_plan_change(uuid, uuid)', 'platform_audit_best_effort(jsonb)']) {
    assert.ok(sql.includes(`revoke all on function public.${fn} from public, anon, authenticated;`), `${fn} is not callable from browsers`)
  }
  assert.doesNotMatch(sql, /grant execute on function public\.platform_audit_best_effort/, 'the audit helper is internal')
  assert.equal((sql.match(/insert into public\.platform_audit_logs/g) ?? []).length, 1, 'audit entries all go through the best-effort helper')
  // The owner must be the shop's own admin for both booking functions.
  assert.equal((sql.match(/restaurant_id = p_restaurant_id and role = 'admin' and active is distinct from false;\s*\n\s*if not found then raise exception 'NOT_ALLOWED'/g) ?? []).length, 2)

  const actions = fs.readFileSync(path.join(__dirname, '..', 'app/actions/plan-payment.ts'), 'utf8')
  for (const name of ['bookPlanChange', 'keepCurrentPlan']) {
    const body = actions.slice(actions.indexOf(`export async function ${name}(`))
    assert.match(body.slice(0, 400), /const owner = await getPayingOwner\(\)\s*\n\s*if \(!owner\)/, `${name} is owner only`)
  }
  for (const code of ['BOOK_INSTEAD', 'NOT_A_DOWNGRADE', 'ALREADY_PAID', 'NO_SCHEDULE']) assert.notEqual(core.paymentErrorText(code).en, core.paymentErrorText('').en, `${code} has its own message`)
})

test('super admin is warned before the Bakong token expires and when payments need a person', () => {
  const day = 86_400
  assert.deepEqual({ ...core.tokenStatus(57 * day) }, { level: 'ok', days: 57 })
  assert.deepEqual({ ...core.tokenStatus(13 * day + 5) }, { level: 'soon', days: 13 }, 'two weeks ahead')
  assert.deepEqual({ ...core.tokenStatus(3600) }, { level: 'soon', days: 0 }, 'expires today')
  assert.deepEqual({ ...core.tokenStatus(0) }, { level: 'expired', days: 0 })
  assert.deepEqual({ ...core.tokenStatus(null) }, { level: 'unknown', days: null })

  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
  assert.match(read('app/platform/layout.tsx'), /<PlatformBillingAlerts \/>/, 'alerts show on every super admin page')
  const alerts = read('components/platform/PlatformBillingAlerts.tsx')
  assert.doesNotMatch(alerts, /config\.token|getBakongConfig|tokenSecondsLeft/, 'only the day count reaches the page')
  assert.doesNotMatch(alerts, /'use client'/)
  const telegram = read('lib/telegram.ts')
  const platformAlert = telegram.slice(telegram.indexOf('export async function sendPlatformAlert'), telegram.indexOf('/** Tenant operations'))
  assert.match(platformAlert, /PLATFORM_ALERT_CHAT_ID/)
  assert.doesNotMatch(platformAlert, /TELEGRAM_CHAT_ID|KITCHEN|getTelegramAlertChatIds/, 'billing alerts never go to shop or kitchen chats')
  assert.match(read('lib/bakong/payments.ts'), /data === 'mismatch' \|\| data === 'paid_needs_review'\) await alertSuperAdmin/)
})

test('receipts: only money received, only the shop owner or the super admin', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'app/receipt/[id]/page.tsx'), 'utf8')
  assert.match(page, /if \(!user\) redirect\('\/auth\/login'\)/)
  assert.match(page, /user\.role !== 'admin' && user\.role !== 'super_admin'\)\) notFound\(\)/, 'staff get nothing')
  assert.match(page, /\.eq\('status', 'paid'\)/, 'no receipt before money arrives')
  assert.match(page, /user\.role === 'admin' && row\.restaurant_id !== user\.restaurantId\)\) notFound\(\)/, 'owners see only their own shop')
  assert.match(page, /robots: \{ index: false/)
})
