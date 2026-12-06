const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const crypto = require('node:crypto')
const ts = require('typescript')

const root = path.join(__dirname, '..')
function load(file, mocks, env = {}) {
  const source = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
  const sandbox = { exports: {}, Buffer, BigInt, URLSearchParams, Date, Math, Number, String, Array, process: { env }, require(name) { if (!(name in mocks)) throw new Error(`Unexpected import: ${name}`); return mocks[name] } }
  vm.runInNewContext(source, sandbox)
  return sandbox.exports
}

// Test-only key, not a real secret. safe-anything:ignore
const totp = load('lib/totp.ts', { 'node:crypto': crypto }, { NEXTAUTH_SECRET: 'test-only-secret' })
// RFC 6238 appendix B, SHA-1 key "12345678901234567890" (last 6 of the 8-digit values).
const rfcSecret = totp.base32Encode(Buffer.from('12345678901234567890'))

test('matches the RFC 6238 test vectors', () => {
  for (const [seconds, code] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [2000000000, '279037']]) {
    assert.equal(totp.totpAt(rfcSecret, Math.floor(seconds / 30)), code, `t=${seconds}`)
  }
})

test('base32 round-trips and a new secret is 160 bits', () => {
  const bytes = crypto.randomBytes(20)
  assert.deepEqual([...totp.base32Decode(totp.base32Encode(bytes))], [...bytes])
  assert.equal(totp.base32Decode(totp.newTotpSecret()).length, 20)
})

test('accepts one step of clock drift, refuses older codes and replays', () => {
  const now = 1111111109 * 1000
  const step = totp.currentStep(now)
  assert.equal(totp.matchTotp(rfcSecret, totp.totpAt(rfcSecret, step), null, now), step)
  assert.equal(totp.matchTotp(rfcSecret, totp.totpAt(rfcSecret, step - 1), null, now), step - 1)
  assert.equal(totp.matchTotp(rfcSecret, totp.totpAt(rfcSecret, step + 1), null, now), step + 1)
  assert.equal(totp.matchTotp(rfcSecret, totp.totpAt(rfcSecret, step - 2), null, now), null, 'too old')
  assert.equal(totp.matchTotp(rfcSecret, totp.totpAt(rfcSecret, step), step, now), null, 'already used')
  assert.equal(totp.matchTotp(rfcSecret, '12345', null, now), null)
  assert.equal(totp.matchTotp(rfcSecret, 'abcdef', null, now), null)
})

test('sealed secret opens only with the same key and is not stored in plain text', () => {
  const sealed = totp.sealSecret(rfcSecret)
  assert.ok(!sealed.includes(rfcSecret))
  assert.equal(totp.openSecret(sealed), rfcSecret)
  const tampered = sealed.slice(0, -2) + (sealed.endsWith('A') ? 'BB' : 'AA')
  assert.equal(totp.openSecret(tampered), null)
  assert.equal(totp.openSecret(null), null)
  const other = load('lib/totp.ts', { 'node:crypto': crypto }, { NEXTAUTH_SECRET: 'a-different-secret' })
  assert.equal(other.openSecret(sealed), null)
})

test('backup codes are unique, readable and hash the same however they are typed', () => {
  const codes = totp.newBackupCodes()
  assert.equal(codes.length, 10)
  assert.equal(new Set(codes).size, 10)
  for (const code of codes) assert.ok(totp.looksLikeBackupCode(code), code)
  const [first] = codes
  assert.equal(totp.hashBackupCode(first.toUpperCase()), totp.hashBackupCode(first))
  assert.equal(totp.hashBackupCode(first.replace('-', ' ')), totp.hashBackupCode(first))
  assert.notEqual(totp.hashBackupCode(codes[1]), totp.hashBackupCode(first))
})

test('the QR link carries the settings authenticator apps expect', () => {
  const uri = totp.otpauthUri('JBSWY3DPEHPK3PXP', 'owner@example.com', 'Bok Tou')
  assert.match(uri, /^otpauth:\/\/totp\/Bok%20Tou%3Aowner%40example\.com\?/)
  assert.match(uri, /secret=JBSWY3DPEHPK3PXP/)
  assert.match(uri, /digits=6/)
  assert.match(uri, /period=30/)
})
