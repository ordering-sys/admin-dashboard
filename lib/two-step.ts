import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hashBackupCode, looksLikeBackupCode, matchTotp, openSecret } from '@/lib/totp'

/** The admin_users columns two-step sign-in reads (database/SUPER-ADMIN-2FA-SETUP.sql). */
export type TwoStepRow = { id: string; role?: unknown; totp_secret?: unknown; totp_enabled_at?: unknown; totp_last_step?: unknown }

/**
 * True once SUPER-ADMIN-2FA-SETUP.sql has run. Before that the columns don't exist and two-step
 * sign-in stays off, so deploying the code first never locks the platform owner out.
 */
export const twoStepAvailable = (row: object): boolean => 'totp_enabled_at' in row

/** Optional for each super admin: on once they set it up at Platform -> My account. */
export const twoStepEnabled = (row: TwoStepRow) =>
  row.role === 'super_admin' && twoStepAvailable(row) && typeof row.totp_enabled_at === 'string' && !!row.totp_enabled_at

/**
 * Checks a 6-digit authenticator code or a one-time backup code and uses it up.
 * Both are spent with a conditional write, so two requests racing with the same code can't
 * both succeed.
 */
export async function spendSecondStep(db: SupabaseClient, row: TwoStepRow, rawCode: string): Promise<boolean> {
  const code = rawCode.trim().replace(/\s/g, '')
  if (/^\d{6}$/.test(code)) {
    const secret = openSecret(row.totp_secret)
    if (!secret) return false
    const last = row.totp_last_step == null ? null : Number(row.totp_last_step)
    const step = matchTotp(secret, code, Number.isFinite(last) ? last : null)
    if (step === null) return false
    const { data, error } = await db.from('admin_users').update({ totp_last_step: step })
      .eq('id', row.id).or(`totp_last_step.is.null,totp_last_step.lt.${step}`).select('id').maybeSingle()
    return !error && !!data
  }
  if (looksLikeBackupCode(code)) {
    const { data, error } = await db.rpc('admin_use_backup_code', { p_user: row.id, p_hash: hashBackupCode(code) })
    return !error && data === true
  }
  return false
}
