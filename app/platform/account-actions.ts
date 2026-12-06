'use server'

import bcrypt from 'bcryptjs'
import QRCode from 'qrcode'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { requirePlatformOwner, requirePlatformStaff } from '@/lib/platform'
import { getT } from '@/lib/i18n-server'
import { checkLogin, loginClientIp, recordLoginFailure } from '@/lib/login-limit'
import { writeAudit } from '@/lib/platform-audit'
import { createAdminClient } from '@/lib/supabase/admin'
import type { FormState } from '@/lib/platform-schema'
import { hashBackupCode, matchTotp, newBackupCodes, newTotpSecret, openSecret, otpauthUri, sealSecret } from '@/lib/totp'
import { spendSecondStep, twoStepAvailable, twoStepEnabled } from '@/lib/two-step'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
type T = Awaited<ReturnType<typeof getT>>
const TWO_STEP_COLUMNS = { totp_secret: null, totp_enabled_at: null, totp_last_step: null, totp_backup_codes: null }

/**
 * Every change on this page asks for the signed-in super admin's own password, so a session left
 * open on a shared computer can't take over the platform. Wrong passwords count toward the
 * sign-in limit like a wrong sign-in does.
 */
async function confirmMe(actorId: string, password: string, t: T): Promise<{ me: Record<string, unknown> } | { error: string }> {
  if (!password) return { error: t('Enter your current password to confirm.', 'សូមបញ្ចូលពាក្យសម្ងាត់បច្ចុប្បន្នរបស់អ្នកដើម្បីបញ្ជាក់។') }
  const db = createAdminClient()
  const { data: me, error } = await db.from('admin_users').select('*').eq('id', actorId).eq('role', 'super_admin').maybeSingle()
  if (error || !me?.password_hash) return { error: t('Could not load your account. Please try again.', 'មិនអាចផ្ទុកគណនីរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  const limitEmail = String(me.email ?? actorId)
  const ip = loginClientIp(await headers())
  const gate = await checkLogin(limitEmail, ip)
  if (gate.blocked) return { error: t(`Too many wrong tries. Try again in ${gate.retryMinutes} min.`, `ព្យាយាមខុសច្រើនដងពេក។ សូមព្យាយាមម្តងទៀតក្នុងរយៈពេល ${gate.retryMinutes} នាទី។`) }
  if (!await bcrypt.compare(password, String(me.password_hash))) {
    await recordLoginFailure(limitEmail, ip)
    return { error: t('Your current password is incorrect.', 'ពាក្យសម្ងាត់បច្ចុប្បន្នរបស់អ្នកមិនត្រឹមត្រូវទេ។') }
  }
  return { me }
}

async function emailTaken(email: string, exceptId?: string) {
  let query = createAdminClient().from('admin_users').select('id').eq('email', email).limit(1)
  if (exceptId) query = query.neq('id', exceptId)
  const { data, error } = await query
  return error ? null : (data?.length ?? 0) > 0
}

const done = () => revalidatePath('/platform/account')

// --- My profile --------------------------------------------------------------------------------

/** Changes the signed-in super admin's own name and sign-in email. */
export async function updateOwnProfile(_state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  const name = String(form.get('name') ?? '').trim()
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  if (!name || name.length > 100) return { error: t('Enter your name (up to 100 characters).', 'សូមបញ្ចូលឈ្មោះរបស់អ្នក (មិនលើសពី 100 តួអក្សរ)។') }
  if (!emailPattern.test(email) || email.length > 200) return { error: t('Enter a valid email address.', 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលឱ្យបានត្រឹមត្រូវ។') }
  const check = await confirmMe(actor.id, String(form.get('current_password') ?? ''), t)
  if ('error' in check) return check
  const { me } = check
  if (me.name === name && me.email === email) return { success: t('Nothing changed.', 'គ្មានអ្វីផ្លាស់ប្តូរទេ។') }
  const taken = await emailTaken(email, actor.id)
  if (taken === null) return { error: t('Could not check the email. Please try again.', 'មិនអាចពិនិត្យអ៊ីមែលបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (taken) return { error: t('Another account already uses this email.', 'គណនីផ្សេងទៀតកំពុងប្រើអ៊ីមែលនេះរួចហើយ។') }
  const db = createAdminClient()
  const { error } = await db.from('admin_users').update({ name, email }).eq('id', actor.id).eq('role', 'super_admin')
  if (error) return { error: t('Could not save your profile. Please try again.', 'មិនអាចរក្សាទុកប្រវត្តិរូបរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  await writeAudit(db, actor.id, 'accounts', actor.id, 'Changed own profile', { id: actor.id, name: me.name, email: me.email }, { id: actor.id, name, email })
  done()
  return { success: me.email !== email
    ? t(`Saved. Sign in with ${email} from now on.`, `បានរក្សាទុក។ ចាប់ពីពេលនេះ សូមចូលដោយប្រើ ${email}។`)
    : t('Saved.', 'បានរក្សាទុក។') }
}

// --- Two-step sign-in (my own) -----------------------------------------------------------------

export type TwoStepStart = { error?: string; qr?: string; key?: string }
export type TwoStepCodes = { error?: string; backupCodes?: string[] }

/** Makes a fresh authenticator secret and returns its QR code. Nothing is on until a code is confirmed. */
export async function startTwoStep(): Promise<TwoStepStart> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  const db = createAdminClient()
  const { data: me } = await db.from('admin_users').select('*').eq('id', actor.id).maybeSingle()
  if (!me || !twoStepAvailable(me)) return { error: t('Two-step sign-in isn’t set up on the server yet (run SUPER-ADMIN-2FA-SETUP.sql).', 'ការចូលពីរជំហានមិនទាន់រៀបចំលើម៉ាស៊ីនមេនៅឡើយទេ (ដំណើរការ SUPER-ADMIN-2FA-SETUP.sql)។') }
  if (twoStepEnabled(me)) return { error: t('Two-step sign-in is already on.', 'ការចូលពីរជំហានបានបើករួចហើយ។') }
  const secret = newTotpSecret()
  const { error } = await db.from('admin_users').update({ totp_secret: sealSecret(secret), totp_last_step: null }).eq('id', actor.id).is('totp_enabled_at', null)
  if (error) return { error: t('Could not start the setup. Please try again.', 'មិនអាចចាប់ផ្តើមការរៀបចំបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  const { data: settings } = await db.from('platform_settings').select('name').limit(1).maybeSingle()
  const issuer = String(settings?.name ?? '').trim() || 'Bok Tou'
  const qr = await QRCode.toDataURL(otpauthUri(secret, String(me.email ?? ''), issuer), { errorCorrectionLevel: 'M', margin: 1, width: 220 })
  return { qr, key: secret.match(/.{1,4}/g)?.join(' ') ?? secret }
}

/** Turns two-step sign-in on after the first code checks out; returns the backup codes once. */
export async function confirmTwoStep(code: string): Promise<TwoStepCodes> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  const clean = String(code ?? '').replace(/\s/g, '')
  if (!/^\d{6}$/.test(clean)) return { error: t('Enter the 6-digit code from your app.', 'សូមបញ្ចូលលេខកូដ 6 ខ្ទង់ពីកម្មវិធីរបស់អ្នក។') }
  const db = createAdminClient()
  const { data: me } = await db.from('admin_users').select('email, totp_secret, totp_enabled_at').eq('id', actor.id).maybeSingle()
  if (!me) return { error: t('Could not load your account. Please try again.', 'មិនអាចផ្ទុកគណនីរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  const limitEmail = String(me.email ?? actor.id)
  const ip = loginClientIp(await headers())
  const gate = await checkLogin(limitEmail, ip)
  if (gate.blocked) return { error: t(`Too many wrong codes. Try again in ${gate.retryMinutes} min.`, `លេខកូដខុសច្រើនដងពេក។ សូមព្យាយាមម្តងទៀតក្នុងរយៈពេល ${gate.retryMinutes} នាទី។`) }
  const secret = openSecret(me.totp_secret)
  const step = secret ? matchTotp(secret, clean, null) : null
  if (step === null) {
    await recordLoginFailure(limitEmail, ip)
    return { error: t('That code is not right. Make sure your phone sets its time automatically, then try the newest code.', 'លេខកូដនោះមិនត្រឹមត្រូវទេ។ សូមប្រាកដថាទូរស័ព្ទកំណត់ម៉ោងដោយស្វ័យប្រវត្តិ រួចសាកលេខកូដថ្មីបំផុត។') }
  }
  const backupCodes = newBackupCodes()
  const { data: updated, error } = await db.from('admin_users')
    .update({ totp_enabled_at: new Date().toISOString(), totp_last_step: step, totp_backup_codes: backupCodes.map(hashBackupCode) })
    .eq('id', actor.id).eq('role', 'super_admin').is('totp_enabled_at', null).select('id').maybeSingle()
  if (error || !updated) return { error: t('Could not turn it on. Reload the page and try again.', 'មិនអាចបើកបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ ហើយព្យាយាមម្តងទៀត។') }
  await writeAudit(db, actor.id, 'accounts', actor.id, 'Turned on two-step sign-in', { id: actor.id, two_step: false }, { id: actor.id, two_step: true })
  return { backupCodes }
}

/** Turns my own two-step sign-in off: needs my password and a current code (or a backup code). */
export async function disableTwoStep(_state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  const check = await confirmMe(actor.id, String(form.get('current_password') ?? ''), t)
  if ('error' in check) return check
  if (!twoStepEnabled(check.me as never)) return { success: t('Two-step sign-in is already off.', 'ការចូលពីរជំហានបានបិទរួចហើយ។') }
  const db = createAdminClient()
  if (!await spendSecondStep(db, check.me as never, String(form.get('code') ?? ''))) {
    await recordLoginFailure(String(check.me.email ?? actor.id), loginClientIp(await headers()))
    return { error: t('That code is not right, or was already used.', 'លេខកូដនោះមិនត្រឹមត្រូវ ឬបានប្រើរួចហើយ។') }
  }
  const { error } = await db.from('admin_users').update(TWO_STEP_COLUMNS).eq('id', actor.id).eq('role', 'super_admin')
  if (error) return { error: t('Could not turn it off. Please try again.', 'មិនអាចបិទបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  await writeAudit(db, actor.id, 'accounts', actor.id, 'Turned off two-step sign-in', { id: actor.id, two_step: true }, { id: actor.id, two_step: false })
  done()
  return { success: t('Two-step sign-in is off. Your password alone now signs you in.', 'ការចូលពីរជំហានត្រូវបានបិទ។ ឥឡូវពាក្យសម្ងាត់តែមួយអាចចូលបាន។') }
}

/** Replaces my backup codes (the old ones stop working); needs a current authenticator code. */
export async function renewBackupCodes(code: string): Promise<TwoStepCodes> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  const db = createAdminClient()
  const { data: me } = await db.from('admin_users').select('*').eq('id', actor.id).maybeSingle()
  if (!me || !twoStepEnabled(me)) return { error: t('Two-step sign-in is off.', 'ការចូលពីរជំហានត្រូវបានបិទ។') }
  const clean = String(code ?? '').replace(/\s/g, '')
  const limitEmail = String(me.email ?? actor.id)
  const ip = loginClientIp(await headers())
  const gate = await checkLogin(limitEmail, ip)
  if (gate.blocked) return { error: t(`Too many wrong codes. Try again in ${gate.retryMinutes} min.`, `លេខកូដខុសច្រើនដងពេក។ សូមព្យាយាមម្តងទៀតក្នុងរយៈពេល ${gate.retryMinutes} នាទី។`) }
  if (!/^\d{6}$/.test(clean) || !await spendSecondStep(db, me, clean)) {
    await recordLoginFailure(limitEmail, ip)
    return { error: t('Enter the current 6-digit code from your app.', 'សូមបញ្ចូលលេខកូដ 6 ខ្ទង់បច្ចុប្បន្នពីកម្មវិធីរបស់អ្នក។') }
  }
  const backupCodes = newBackupCodes()
  const { error } = await db.from('admin_users').update({ totp_backup_codes: backupCodes.map(hashBackupCode) }).eq('id', actor.id)
  if (error) return { error: t('Could not make new codes. Please try again.', 'មិនអាចបង្កើតលេខកូដថ្មីបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  await writeAudit(db, actor.id, 'accounts', actor.id, 'Made new backup codes', { id: actor.id }, { id: actor.id, backup_codes: 'renewed' })
  done()
  return { backupCodes }
}

// --- Other super admins ------------------------------------------------------------------------
// Adding a super admin, turning one back on and resetting two-step sign-in are done in the
// database only (database/ADD-SUPER-ADMIN.sql), so a stolen session can't create a way back in.
// Turning one off stays here: it only removes access, for when an account may be compromised.

/** Turns another super admin off and signs them out at once. You can't turn off yourself. */
export async function turnOffSuperAdmin(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(id)) return { error: t('Invalid account.', 'គណនីមិនត្រឹមត្រូវ។') }
  if (id === actor.id) return { error: t('You can’t turn off your own account.', 'អ្នកមិនអាចបិទគណនីផ្ទាល់ខ្លួនបានទេ។') }
  const check = await confirmMe(actor.id, String(form.get('current_password') ?? ''), t)
  if ('error' in check) return check
  const db = createAdminClient()
  // You stay active yourself, so at least one super admin is always left.
  const { data: target, error } = await db.from('admin_users').update({ active: false, sessions_revoked_at: new Date().toISOString() })
    .eq('id', id).eq('role', 'super_admin').eq('active', true).select('id, name, email').maybeSingle()
  if (error) return { error: t('Could not save. Please try again.', 'មិនអាចរក្សាទុកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!target) return { success: t('Already turned off.', 'បានបិទរួចហើយ។') }
  await writeAudit(db, actor.id, 'accounts', id, 'Turned off super admin', { id, email: target.email, active: true }, { id, email: target.email, active: false })
  done()
  return { success: t(`${target.name || target.email} is turned off and signed out. Turn them back on in the database.`, `${target.name || target.email} ត្រូវបានបិទ និងចាកចេញ។ បើកវិញនៅក្នុងមូលដ្ឋានទិន្នន័យ។`) }
}

/**
 * Lowers another super admin to the support role (look, view a shop, sign people out; no changes
 * to money, plans, shops or settings). Raising someone to owner is done in the database only
 * (ADD-SUPER-ADMIN.sql, section 6), for the same reason adding an admin is.
 */
export async function makeSuperAdminSupport(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(id)) return { error: t('Invalid account.', 'គណនីមិនត្រឹមត្រូវ។') }
  if (id === actor.id) return { error: t('You can’t change your own role.', 'អ្នកមិនអាចប្តូរតួនាទីផ្ទាល់ខ្លួនបានទេ។') }
  const check = await confirmMe(actor.id, String(form.get('current_password') ?? ''), t)
  if ('error' in check) return check
  const db = createAdminClient()
  // You stay an owner yourself, so at least one owner is always left.
  const { data: target, error } = await db.from('admin_users').update({ platform_role: 'support' })
    .eq('id', id).eq('role', 'super_admin').or('platform_role.is.null,platform_role.eq.owner').select('id, email').maybeSingle()
  if (error) {
    return { error: error.code === '42703' || error.code === 'PGRST204'
      ? t('Run database/PLATFORM-OPS-SETUP.sql in Supabase first.', 'សូមដំណើរការ database/PLATFORM-OPS-SETUP.sql ក្នុង Supabase ជាមុនសិន។')
      : t('Could not save. Please try again.', 'មិនអាចរក្សាទុកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  if (!target) return { success: t('Already support.', 'ជាជំនួយរួចហើយ។') }
  await writeAudit(db, actor.id, 'accounts', id, 'Changed super admin role to support', { id, email: target.email, platform_role: 'owner' }, { id, email: target.email, platform_role: 'support' })
  done()
  return { success: t('Changed to support. It applies on their next click.', 'បានប្តូរទៅជាជំនួយ។ វាអនុវត្តនៅពេលពួកគេចុចបន្ទាប់។') }
}
