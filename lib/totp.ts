import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * Authenticator-app codes (TOTP, RFC 6238): SHA-1, 6 digits, 30-second steps — the settings
 * Google Authenticator, Microsoft Authenticator, Authy and 1Password all expect.
 */
const STEP_SECONDS = 30
const DIGITS = 6
/** Accept the code one step either side, so a phone clock up to ~30s off still works. */
const DRIFT_STEPS = 1
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0, value = 0, out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) { out += BASE32[(value >>> (bits - 5)) & 31]; bits -= 5 }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31]
  return out
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, '')
  let bits = 0, value = 0
  const out: number[] = []
  for (const char of clean) {
    const index = BASE32.indexOf(char)
    if (index < 0) throw new Error('Invalid base32')
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8 }
  }
  return Buffer.from(out)
}

/** A new 160-bit secret, base32 as authenticator apps expect. */
export function newTotpSecret(): string {
  return base32Encode(randomBytes(20))
}

export function totpAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const hmac = createHmac('sha1', base32Decode(secret)).update(counter).digest()
  const offset = hmac[hmac.length - 1] & 15
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS
  return String(code).padStart(DIGITS, '0')
}

export const currentStep = (nowMs = Date.now()) => Math.floor(nowMs / 1000 / STEP_SECONDS)

/**
 * The time step the code belongs to, or null when it matches none near now. Steps at or before
 * lastUsedStep are refused, so a code seen over someone's shoulder can't be used a second time.
 */
export function matchTotp(secret: string, code: string, lastUsedStep: number | null, nowMs = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null
  const now = currentStep(nowMs)
  let matched: number | null = null
  // Check every candidate so the time taken doesn't reveal which one matched.
  for (let step = now - DRIFT_STEPS; step <= now + DRIFT_STEPS; step++) {
    if (timingSafeEqual(Buffer.from(totpAt(secret, step)), Buffer.from(code)) && (lastUsedStep === null || step > lastUsedStep)) matched ??= step
  }
  return matched
}

/** The link an authenticator app reads from the QR code. */
export function otpauthUri(secret: string, account: string, issuer: string): string {
  const label = encodeURIComponent(`${issuer}:${account}`)
  const params = new URLSearchParams({ secret, issuer, algorithm: 'SHA1', digits: String(DIGITS), period: String(STEP_SECONDS) })
  return `otpauth://totp/${label}?${params}`
}

// --- Secret at rest ---------------------------------------------------------------------------
// The secret is stored encrypted (AES-256-GCM), so a leaked database row alone can't make codes.
// The key is derived from NEXTAUTH_SECRET: changing that secret also turns off everyone's
// authenticator (reset it with database/ADD-SUPER-ADMIN.sql, section 3).

function secretKey(): Buffer {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set')
  return Buffer.from(hkdfSync('sha256', secret, 'admin-totp', 'totp-secret-v1', 32))
}

export function sealSecret(secret: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', secretKey(), iv)
  const body = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()])
  return ['v1', iv.toString('base64url'), body.toString('base64url'), cipher.getAuthTag().toString('base64url')].join('.')
}

/** The plain secret, or null when the stored value is damaged or was sealed with another key. */
export function openSecret(sealed: unknown): string | null {
  if (typeof sealed !== 'string') return null
  const [version, iv, body, tag] = sealed.split('.')
  if (version !== 'v1' || !iv || !body || !tag) return null
  try {
    const decipher = createDecipheriv('aes-256-gcm', secretKey(), Buffer.from(iv, 'base64url'))
    decipher.setAuthTag(Buffer.from(tag, 'base64url'))
    return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}

// --- Backup codes -----------------------------------------------------------------------------
// Ten one-time codes for a lost phone. Each has 50 bits of randomness, so a plain SHA-256 is
// enough to store them (no bcrypt needed), and the sign-in limit stops guessing anyway.

const BACKUP_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789' // no 0/o, 1/l/i look-alikes

export function newBackupCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(10)
    const chars = Array.from(bytes, byte => BACKUP_ALPHABET[byte % BACKUP_ALPHABET.length]).join('')
    return `${chars.slice(0, 5)}-${chars.slice(5)}`
  })
}

/** Same hash for "ABCDE-FGHJK", "abcde fghjk" and "abcdefghjk". */
export function hashBackupCode(code: string): string {
  const clean = code.toLowerCase().replace(/[\s-]/g, '')
  return createHash('sha256').update(`backup:${clean}`).digest('hex')
}

export const looksLikeBackupCode = (code: string) => /^[a-z2-9]{5}-?[a-z2-9]{5}$/i.test(code.replace(/\s/g, ''))
