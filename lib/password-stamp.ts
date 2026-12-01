import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * A short fingerprint of the account's current password hash, kept in the session.
 * bcrypt uses a new salt on every hash, so any password change or reset produces a
 * new stamp and sessions signed in with the old password stop matching.
 * Keyed with the auth secret so the value reveals nothing about the hash.
 */
export function passwordStamp(passwordHash: unknown): string {
  if (typeof passwordHash !== 'string' || !passwordHash) return ''
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set')
  return createHmac('sha256', secret).update(passwordHash).digest('base64url').slice(0, 22)
}

/** True when the session was signed in with the account's current password. */
export function stampMatches(sessionStamp: unknown, passwordHash: unknown): boolean {
  const current = passwordStamp(passwordHash)
  if (typeof sessionStamp !== 'string' || !sessionStamp || !current || sessionStamp.length !== current.length) return false
  return timingSafeEqual(Buffer.from(sessionStamp), Buffer.from(current))
}
