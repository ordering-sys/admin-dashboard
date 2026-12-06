'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { requirePlatformOwner } from '@/lib/platform'
import type { FormState } from '@/lib/platform-schema'
import { getT } from '@/lib/i18n-server'
import { writeAudit } from '@/lib/platform-audit'
import { isMissingTable } from '@/lib/rate-limit-settings'
import { NOTICE_LIMITS, NOTICE_TONES, cambodiaInputToIso } from '@/lib/platform-notices'

/*
 * Super admin actions for Platform -> Notices (database/PLATFORM-NOTICES-SETUP.sql).
 * Saving goes through platform_save_notice(), which audits in the same transaction;
 * ending and deleting are audited here under "notices".
 */

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SETUP = { en: 'Apply database/PLATFORM-NOTICES-SETUP.sql in Supabase first.', km: 'សូមអនុវត្ត database/PLATFORM-NOTICES-SETUP.sql នៅក្នុង Supabase ជាមុនសិន។' }

function refresh() {
  revalidatePath('/platform/notices')
  // Shops pick the change up on their next page load.
  revalidatePath('/', 'layout')
}

export async function saveNotice(id: string | null, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (id !== null && !uuid.test(id)) return { error: t('Choose a valid notice.', 'សូមជ្រើសរើសសេចក្តីជូនដំណឹងត្រឹមត្រូវ។') }
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const titleEn = text('title_en'), titleKm = text('title_km'), bodyEn = text('body_en'), bodyKm = text('body_km')
  const tone = text('tone'), audience = text('audience')
  const shops = [...new Set(form.getAll('shops').map(String))]
  const startsInput = text('starts_at'), endsInput = text('ends_at')

  if (!titleEn || !titleKm) return { error: t('Write the headline in English and Khmer.', 'សូមសរសេរចំណងជើងជាភាសាអង់គ្លេស និងខ្មែរ។') }
  if (titleEn.length > NOTICE_LIMITS.title || titleKm.length > NOTICE_LIMITS.title) return { error: t(`Keep the headline to ${NOTICE_LIMITS.title} characters.`, `សូមរក្សាចំណងជើងមិនលើសពី ${NOTICE_LIMITS.title} តួអក្សរ។`) }
  if (!!bodyEn !== !!bodyKm) return { error: t('Write the details in both languages, or leave both empty.', 'សូមសរសេរព័ត៌មានលម្អិតជាភាសាទាំងពីរ ឬទុកទទេទាំងពីរ។') }
  if (bodyEn.length > NOTICE_LIMITS.body || bodyKm.length > NOTICE_LIMITS.body) return { error: t(`Keep the details to ${NOTICE_LIMITS.body} characters.`, `សូមរក្សាព័ត៌មានលម្អិតមិនលើសពី ${NOTICE_LIMITS.body} តួអក្សរ។`) }
  if (!(NOTICE_TONES as readonly string[]).includes(tone)) return { error: t('Choose how important it is.', 'សូមជ្រើសរើសកម្រិតសំខាន់។') }
  if (audience !== 'all' && audience !== 'chosen') return { error: t('Choose who sees it.', 'សូមជ្រើសរើសអ្នកដែលឃើញវា។') }
  if (audience === 'chosen' && !shops.length) return { error: t('Choose at least one shop.', 'សូមជ្រើសរើសហាងយ៉ាងហោចណាស់មួយ។') }
  if (shops.some(shop => !uuid.test(shop))) return { error: t('Choose valid shops.', 'សូមជ្រើសរើសហាងត្រឹមត្រូវ។') }
  const startsAt = startsInput ? cambodiaInputToIso(startsInput) : null
  const endsAt = endsInput ? cambodiaInputToIso(endsInput) : null
  if ((startsInput && !startsAt) || (endsInput && !endsAt)) return { error: t('Enter a valid date and time.', 'សូមបញ្ចូលកាលបរិច្ឆេទ និងម៉ោងត្រឹមត្រូវ។') }
  const effectiveStart = startsAt ? Date.parse(startsAt) : Date.now()
  if (endsAt && Date.parse(endsAt) <= effectiveStart) return { error: t('The end must be after the start.', 'ពេលបញ្ចប់ត្រូវតែក្រោយពេលចាប់ផ្តើម។') }
  if (endsAt && Date.parse(endsAt) <= Date.now()) return { error: t('The end time has already passed.', 'ពេលបញ្ចប់បានកន្លងផុតហើយ។') }

  const { error } = await createAdminClient().rpc('platform_save_notice', {
    p_actor: actor.id, p_id: id,
    p_data: { title_en: titleEn, title_km: titleKm, body_en: bodyEn, body_km: bodyKm, tone, audience, starts_at: startsAt, ends_at: endsAt },
    p_restaurants: audience === 'chosen' ? shops : [],
  })
  if (error) {
    console.error('Notice save failed:', error.message)
    if (isMissingTable(error) || error.code === 'PGRST202') return { error: t(SETUP) }
    if (error.message.includes('NOTICE_NOT_FOUND')) return { error: t('This notice was deleted. Reload the page.', 'សេចក្តីជូនដំណឹងនេះត្រូវបានលុប។ សូមផ្ទុកទំព័រឡើងវិញ។') }
    if (error.message.includes('UNKNOWN_SHOP')) return { error: t('A chosen shop no longer exists. Reload the page.', 'ហាងដែលបានជ្រើសរើសមួយលែងមានហើយ។ សូមផ្ទុកទំព័រឡើងវិញ។') }
    return { error: t('Could not save the notice. Please try again.', 'មិនអាចរក្សាទុកសេចក្តីជូនដំណឹងបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  refresh()
  const later = startsAt && Date.parse(startsAt) > Date.now()
  return { success: later ? t('Saved. It shows at the start time you chose.', 'បានរក្សាទុក។ វានឹងបង្ហាញនៅពេលចាប់ផ្តើមដែលអ្នកបានជ្រើសរើស។') : t('Saved. Shops see it on their next page load.', 'បានរក្សាទុក។ ហាងនឹងឃើញវានៅពេលផ្ទុកទំព័របន្ទាប់។') }
}

async function loadNotice(id: string) {
  const { data, error } = await createAdminClient().from('platform_notices').select('id, title_en, starts_at, ends_at').eq('id', id).maybeSingle()
  return { notice: data, error }
}

/** Stops a live notice now. It stays in the list as ended. */
export async function endNotice(id: string): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(id)) return { error: t('Choose a valid notice.', 'សូមជ្រើសរើសសេចក្តីជូនដំណឹងត្រឹមត្រូវ។') }
  const { notice, error } = await loadNotice(id)
  if (error) return { error: isMissingTable(error) ? t(SETUP) : t('Could not load the notice. Please try again.', 'មិនអាចផ្ទុកសេចក្តីជូនដំណឹងបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!notice) return { error: t('This notice was deleted. Reload the page.', 'សេចក្តីជូនដំណឹងនេះត្រូវបានលុប។ សូមផ្ទុកទំព័រឡើងវិញ។') }
  const now = new Date().toISOString()
  if (Date.parse(String(notice.starts_at)) > Date.now()) return { error: t('It hasn’t started yet. Delete it instead.', 'វាមិនទាន់ចាប់ផ្តើមទេ។ សូមលុបវាជំនួសវិញ។') }
  if (notice.ends_at && Date.parse(String(notice.ends_at)) <= Date.now()) return { success: t('It has already ended.', 'វាបានបញ្ចប់រួចហើយ។') }
  const db = createAdminClient()
  const { error: updateError } = await db.from('platform_notices').update({ ends_at: now, updated_at: now, updated_by: actor.id }).eq('id', id)
  if (updateError) {
    console.error('Notice end failed:', updateError.message)
    return { error: t('Could not end the notice. Please try again.', 'មិនអាចបញ្ចប់សេចក្តីជូនដំណឹងបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  await writeAudit(db, actor.id, 'notices', id, 'Ended notice', { name: notice.title_en, ends_at: notice.ends_at }, { name: notice.title_en, ends_at: now })
  refresh()
  return { success: t('Ended. Shops stop seeing it on their next page load.', 'បានបញ្ចប់។ ហាងនឹងលែងឃើញវានៅពេលផ្ទុកទំព័របន្ទាប់។') }
}

export async function deleteNotice(id: string): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(id)) return { error: t('Choose a valid notice.', 'សូមជ្រើសរើសសេចក្តីជូនដំណឹងត្រឹមត្រូវ។') }
  const { notice, error } = await loadNotice(id)
  if (error) return { error: isMissingTable(error) ? t(SETUP) : t('Could not load the notice. Please try again.', 'មិនអាចផ្ទុកសេចក្តីជូនដំណឹងបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!notice) return { success: t('Already deleted.', 'បានលុបរួចហើយ។') }
  const db = createAdminClient()
  const { error: deleteError } = await db.from('platform_notices').delete().eq('id', id)
  if (deleteError) {
    console.error('Notice delete failed:', deleteError.message)
    return { error: t('Could not delete the notice. Please try again.', 'មិនអាចលុបសេចក្តីជូនដំណឹងបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  await writeAudit(db, actor.id, 'notices', id, 'Deleted notice', { name: notice.title_en }, { name: notice.title_en })
  refresh()
  return { success: t('Deleted.', 'បានលុប។') }
}
