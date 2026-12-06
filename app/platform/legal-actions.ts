'use server'

import { revalidatePath } from 'next/cache'
import { requirePlatformOwner } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { getT } from '@/lib/i18n-server'
import { LEGAL_KINDS, parseLegalContent, type LegalContentData, type LegalKind } from '@/lib/legal-doc'

type Result = { error?: string; success?: string; version?: number }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const cleanNote = (value: unknown) => String(value ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * Super admin publishes a new version of the Terms or the Privacy Policy. The content is checked
 * here with the same rules the website uses before showing it; the database checks the role,
 * numbers the version, refuses if someone else published since the editor loaded, and audits it.
 */
export async function publishLegalDocument(kind: LegalKind, content: unknown, note: string, baseVersion: number): Promise<Result> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!LEGAL_KINDS.includes(kind) || !Number.isInteger(baseVersion) || baseVersion < 0) return { error: t('Invalid request.', 'សំណើមិនត្រឹមត្រូវ។') }
  const parsed = parseLegalContent(content)
  if (!parsed.ok) return { error: t(parsed.error.en, parsed.error.km) }
  const text = cleanNote(note)
  if (text.length < 3 || text.length > 300) return { error: t('Say what changed (3–300 characters).', 'សូមសរសេរអ្វីដែលបានផ្លាស់ប្តូរ (៣–៣០០ តួអក្សរ)។') }

  const { data, error } = await createAdminClient().rpc('platform_publish_legal_document', {
    p_doc: kind, p_content: parsed.value, p_note: text, p_actor: actor.id, p_base_version: baseVersion,
  })
  if (error) {
    if (error.message.includes('VERSION_CHANGED')) return { error: t('Someone published a newer version while you were editing. Copy your changes, reload the page, and apply them again.', 'មានអ្នកផ្សេងបានផ្សព្វផ្សាយកំណែថ្មីជាង ខណៈអ្នកកំពុងកែ។ សូមចម្លងការកែប្រែរបស់អ្នក ផ្ទុកទំព័រឡើងវិញ ហើយកែម្តងទៀត។') }
    if (error.message.includes('CONTENT_TOO_LARGE')) return { error: t('This page is too long to save. Shorten some sections.', 'ទំព័រនេះវែងពេកក្នុងការរក្សាទុក។ សូមកាត់បន្ថយផ្នែកខ្លះ។') }
    console.error('Publish legal page failed:', error.message)
    return { error: t('Could not publish. Make sure database/LEGAL-PAGES-SETUP.sql has been applied, then try again.', 'មិនអាចផ្សព្វផ្សាយបានទេ។ សូមប្រាកដថាបានដំណើរការ database/LEGAL-PAGES-SETUP.sql រួចព្យាយាមម្តងទៀត។') }
  }
  const version = Number(data)
  revalidatePath('/platform/legal')
  return { success: t(`Version ${version} is live. The website shows it within a minute.`, `កំណែទី ${version} កំពុងដំណើរការ។ គេហទំព័របង្ហាញវាក្នុងរយៈពេលមួយនាទី។`), version }
}

/** Loads an older version's content so the super admin can restore it (by publishing it again). */
export async function loadLegalVersion(id: string): Promise<{ error?: string; content?: LegalContentData; version?: number }> {
  await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(String(id))) return { error: t('Invalid request.', 'សំណើមិនត្រឹមត្រូវ។') }
  const { data, error } = await createAdminClient().from('platform_legal_documents').select('version, content').eq('id', id).maybeSingle()
  if (error || !data) return { error: t('Could not load that version. Try again.', 'មិនអាចផ្ទុកកំណែនោះបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  const parsed = parseLegalContent(data.content)
  if (!parsed.ok) return { error: t('That version can’t be opened in the editor.', 'កំណែនោះមិនអាចបើកក្នុងកម្មវិធីកែបានទេ។') }
  return { content: parsed.value, version: Number(data.version) }
}
