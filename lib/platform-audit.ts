import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'

/**
 * Adds an audit entry for changes made outside platform_write, in the same shape it uses.
 * Best effort: the change itself has already succeeded, so a failed entry is logged, not raised.
 */
export async function writeAudit(db: ReturnType<typeof createAdminClient>, actorId: string, entity: string, recordId: string, reason: string, before: Record<string, unknown>, after: Record<string, unknown>) {
  const { data: me } = await db.from('admin_users').select('email').eq('id', actorId).maybeSingle()
  const { error } = await db.from('platform_audit_logs').insert({ actor_id: actorId, actor_email: me?.email ?? null, entity, record_id: recordId, action: 'updated', reason, before_data: before, after_data: after })
  if (error) console.error('Audit entry not saved:', { entity, recordId, message: error.message })
}
