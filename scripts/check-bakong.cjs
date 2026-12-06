// Checks the Bakong KHQR setup without printing any secret.
//   node scripts/check-bakong.cjs            settings, token expiry, a test QR, and one call to Bakong
//   node scripts/check-bakong.cjs --offline  everything except the call to Bakong
// Reads .env.local (then the real environment). The token is never printed.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const offline = process.argv.includes('--offline')

function readEnvFile(file) {
  const values = {}
  if (!fs.existsSync(file)) return values
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (match) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return values
}

function load(file, mocks, env) {
  const compiled = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const sandbox = { exports: {}, Buffer, AbortSignal, Date, fetch, process: { env }, console, require: name => { if (!(name in mocks)) throw new Error(`Unexpected import: ${name}`); return mocks[name] } }
  vm.runInNewContext(compiled, sandbox)
  return sandbox.exports
}

async function main() {
  const env = { ...readEnvFile(path.join(root, '.env.local')), ...Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith('BAKONG_'))) }
  const core = load('lib/bakong/core.ts', {}, env)
  const result = core.readBakongConfig(env)
  if (result.problems) {
    console.log(`✗ Settings: fix ${result.problems.join(', ')} (names only; values are not shown)`)
    process.exitCode = 1
    return
  }
  const config = result.config
  console.log(`✓ Settings: account ${config.accountId.replace(/^(.{3}).*(@.*)$/, '$1…$2')}, ${config.merchantId ? 'merchant' : 'individual'} QR, API ${config.apiUrl}`)

  const seconds = core.tokenSecondsLeft(config.token, Date.now())
  if (seconds === null) console.log('? Token: expiry date not readable')
  else if (seconds <= 0) { console.log('✗ Token: expired. Renew it and update BAKONG_TOKEN.'); process.exitCode = 1 }
  else console.log(`${seconds < 14 * 86400 ? '!' : '✓'} Token: ${Math.floor(seconds / 86400)} days left`)

  const server = load('lib/bakong/server.ts', { 'server-only': {}, 'node:crypto': crypto, 'bakong-khqr': require('bakong-khqr'), '@/lib/bakong/core': core }, env)
  const qr = server.createPlanQr(config, { amount: '0.01', billNumber: 'PLN-CHECK00000', expiresAt: Date.now() + core.QR_TTL_MS })
  console.log(`✓ QR: test KHQR built and verified (md5 ${qr.md5.slice(0, 8)}…; not saved, not shown)`)

  if (offline) { console.log('- Bakong call skipped (--offline)'); return }
  const check = await server.checkTransactionByMd5(config, crypto.randomBytes(16).toString('hex'))
  if (check.state === 'not_found') console.log('✓ Bakong: reachable, token accepted (test lookup answered "not found", as expected)')
  else if (check.state === 'error' && check.reason === 'token') { console.log('✗ Bakong: token refused. Renew it and update BAKONG_TOKEN.'); process.exitCode = 1 }
  else if (check.state === 'error' && check.reason === 'blocked') { console.log('✗ Bakong: HTTP 403. The API may only accept calls from Cambodia; see the relay section of the guide.'); process.exitCode = 1 }
  else if (check.state === 'error') { console.log(`✗ Bakong: ${check.reason} (HTTP ${check.httpStatus || 'no answer'})`); process.exitCode = 1 }
  else console.log(`? Bakong: unexpected answer "${check.state}"`)
}

main().catch(error => { console.log(`✗ ${error instanceof Error ? error.message : 'Unknown error'}`); process.exitCode = 1 })
