import 'server-only'
import { cookies } from 'next/headers'
import { decode, encode } from 'next-auth/jwt'
import { passwordStamp } from '@/lib/password-stamp'

/** NextAuth's session cookie: the __Secure- name on https, the plain one on http (local dev). */
const SESSION_COOKIES = ['__Secure-next-auth.session-token', 'next-auth.session-token']
/** NextAuth's default session length (30 days), so a renewed cookie lasts as long as a new sign-in. */
const SESSION_MAX_AGE = 30 * 24 * 60 * 60

/**
 * After sessions_revoked_at was set to revokedAt, re-issues this browser's own session with a
 * sign-in time just after it, so "sign out my other devices" leaves the device in use signed in.
 * Only the cookie sent with this request is renewed. Returns false when it couldn't be (no secret,
 * no readable session); then this device is signed out too, which is the safe side.
 */
export async function keepThisSessionAfter(revokedAt: number, userId: string): Promise<boolean> {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) return false
  const store = await cookies()
  for (const name of SESSION_COOKIES) {
    const raw = store.get(name)?.value
    if (!raw) continue
    const token = await decode({ token: raw, secret }).catch(() => null)
    if (!token || token.id !== userId) return false
    const renewed = await encode({ token: { ...token, since: revokedAt + 1 }, secret, maxAge: SESSION_MAX_AGE })
    store.set(name, renewed, { httpOnly: true, sameSite: 'lax', path: '/', secure: name.startsWith('__Secure-'), maxAge: SESSION_MAX_AGE })
    return true
  }
  return false
}

/**
 * After this person changed their own password, re-issues this browser's session with the new
 * password's stamp, so the device in use stays signed in while every other device is signed out.
 * Returns false when it couldn't (then this device signs in again, the safe side).
 */
export async function keepThisSessionForPassword(passwordHash: string, userId: string): Promise<boolean> {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) return false
  const store = await cookies()
  for (const name of SESSION_COOKIES) {
    const raw = store.get(name)?.value
    if (!raw) continue
    const token = await decode({ token: raw, secret }).catch(() => null)
    if (!token || token.id !== userId) return false
    const renewed = await encode({ token: { ...token, pwd: passwordStamp(passwordHash) }, secret, maxAge: SESSION_MAX_AGE })
    store.set(name, renewed, { httpOnly: true, sameSite: 'lax', path: '/', secure: name.startsWith('__Secure-'), maxAge: SESSION_MAX_AGE })
    return true
  }
  return false
}

/** True when FORCE-SIGNOUT-SETUP.sql hasn't been run (the sessions_revoked_at column is missing). */
export const revokeColumnMissing = (error: { code?: string }) => error.code === '42703' || error.code === 'PGRST204'
