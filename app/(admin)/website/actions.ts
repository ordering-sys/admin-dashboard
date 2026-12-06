'use server'

import { revalidatePath } from 'next/cache'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { discardMenuImage, uploadShopImage, r2PublicBaseUrl } from '@/lib/r2'
import { SHOP_IMAGE_SLOTS, isShopImageSlot, ownedShopImageKey } from '@/lib/shop-images'
import type { ProfileState } from '../profile/actions'
import { getT } from '@/lib/i18n-server'
import { localizedText, type Bilingual } from '@/lib/i18n'
import { SEASONAL_TEMPLATE_KEYS } from '@/lib/seasonal-templates'
import { getPlanPerks } from '@/lib/plan-perks'
import { getFeatureStatuses } from '@/lib/feature-status'
import { PERK_CUSTOM_COLORS, templatePerk } from '@/lib/perks'
import { addVercelDomain, removeVercelDomain, shopSubdomainRoot } from '@/lib/vercel-domains'

export async function updatePublicShopInfo(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Admin access is required. Please sign in again.', 'ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រង។ សូមចូលម្តងទៀត។'), success: false }

  const fieldNames: Record<string, Bilingual> = {
    public_description: { en: 'About description', km: 'ការពិពណ៌នាអំពីយើង' },
    public_about_quote: { en: 'About feature quote', km: 'សម្រង់អំពីយើង' },
    public_address: { en: 'Public address', km: 'អាសយដ្ឋានសាធារណៈ' },
    public_phone: { en: 'Public phone', km: 'លេខទូរស័ព្ទសាធារណៈ' },
    public_email: { en: 'Public email', km: 'អ៊ីមែលសាធារណៈ' },
    public_hours: { en: 'Opening hours', km: 'ម៉ោងបើក' },
  }
  const fields = {
    public_description: 2000,
    public_about_quote: 300,
    public_address: 500,
    public_phone: 50,
    public_email: 254,
    public_hours: 500,
  } as const
  const values: Record<string, string | null> = {}
  for (const [field, max] of Object.entries(fields)) {
    const input = formData.get(field)
    if (typeof input !== 'string') return { message: t('Invalid shop information. Please refresh and try again.', 'ព័ត៌មានហាងមិនត្រឹមត្រូវ។ សូមផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។'), success: false }
    const value = input.trim()
    if (value.length > max) return { message: t(`${fieldNames[field].en} is too long.`, `${fieldNames[field].km} វែងពេក។`), success: false }
    values[field] = value || null
  }
  if (values.public_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.public_email)) {
    return { message: t('Enter a valid public email address.', 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលសាធារណៈត្រឹមត្រូវ។'), success: false }
  }
  if (values.public_phone && !/^[+\d ()-]+$/.test(values.public_phone)) {
    return { message: t('Enter a valid public phone number.', 'សូមបញ្ចូលលេខទូរស័ព្ទសាធារណៈត្រឹមត្រូវ។'), success: false }
  }
  const { data, error } = await createAdminClient().from('platform_restaurants').update(values)
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: t('Could not save shop information. Check that the public profile database setup has been applied.', 'មិនអាចរក្សាទុកព័ត៌មានហាងបានទេ។ សូមពិនិត្យថាបានអនុវត្តការរៀបចំមូលដ្ឋានទិន្នន័យប្រវត្តិរូបសាធារណៈរួចហើយ។'), success: false }
  revalidatePath('/website')
  return { message: t('Public shop information saved.', 'បានរក្សាទុកព័ត៌មានហាងសាធារណៈ។'), success: true }
}

export async function updatePublicAppearance(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Admin access is required. Please sign in again.', 'ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រង។ សូមចូលម្តងទៀត។'), success: false }
  const accent = formData.get('public_accent_color')
  const glass = formData.get('public_glass_color')
  if (typeof accent !== 'string' || typeof glass !== 'string') return { message: t('Choose valid colors.', 'សូមជ្រើសរើសពណ៌ត្រឹមត្រូវ។'), success: false }
  const valid = (value: string) => value === '' || /^#[0-9a-fA-F]{6}$/.test(value)
  const perks = await getPlanPerks(actor.restaurantId)
  if ((accent || glass) && (await getFeatureStatuses()).get(PERK_CUSTOM_COLORS) !== 'available') return { message: t('Custom colours are not available right now.', 'ពណ៌ផ្ទាល់ខ្លួនមិនអាចប្រើបានឥឡូវនេះទេ។'), success: false }
  if (!perks.customColors && (accent || glass)) return { message: t('Custom colours are not included in your plan. Contact us to upgrade.', 'ពណ៌ផ្ទាល់ខ្លួនមិនរួមបញ្ចូលក្នុងគម្រោងរបស់អ្នកទេ។ សូមទាក់ទងយើងដើម្បីដំឡើងគម្រោង។'), success: false }
  if (!valid(accent) || !valid(glass)) return { message: t('Choose valid six-digit hex colors.', 'សូមជ្រើសរើសពណ៌ hex ប្រាំមួយខ្ទង់ត្រឹមត្រូវ។'), success: false }
  const { data, error } = await createAdminClient().from('platform_restaurants')
    .update({ public_accent_color: accent || null, public_glass_color: glass || null })
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: t('Could not save colors. Check that the appearance database setup has been applied.', 'មិនអាចរក្សាទុកពណ៌បានទេ។ សូមពិនិត្យថាបានអនុវត្តការរៀបចំមូលដ្ឋានទិន្នន័យរូបរាងរួចហើយ។'), success: false }
  revalidatePath('/website')
  return { message: t('Guest website colors saved.', 'បានរក្សាទុកពណ៌គេហទំព័រភ្ញៀវ។'), success: true }
}

export async function updateSeasonalTemplate(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Admin access is required. Please sign in again.', 'ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រង។ សូមចូលម្តងទៀត។'), success: false }
  const key = formData.get('template_key')
  const mode = formData.get('template_mode')
  const startsAt = formData.get('starts_at')
  const endsAt = formData.get('ends_at')
  const allowed = SEASONAL_TEMPLATE_KEYS
  if (typeof key !== 'string' || (key !== '' && !allowed.includes(key)) || (mode !== 'manual' && mode !== 'scheduled')) return { message: t('Choose a valid template.', 'សូមជ្រើសរើសគំរូត្រឹមត្រូវ។'), success: false }
  if (typeof startsAt !== 'string' || typeof endsAt !== 'string') return { message: t('Choose valid schedule dates.', 'សូមជ្រើសរើសកាលបរិច្ឆេទកាលវិភាគត្រឹមត្រូវ។'), success: false }
  if (key && (await getFeatureStatuses()).get(templatePerk(key)) !== 'available') return { message: t('This theme is not available right now.', 'រចនាប័ទ្មនេះមិនអាចប្រើបានឥឡូវនេះទេ។'), success: false }
  if (key && !(await getPlanPerks(actor.restaurantId)).templates.includes(key)) return { message: t('This theme is not included in your plan. Contact us to upgrade.', 'រចនាប័ទ្មនេះមិនរួមបញ្ចូលក្នុងគម្រោងរបស់អ្នកទេ។ សូមទាក់ទងយើងដើម្បីដំឡើងគម្រោង។'), success: false }
  let start: string | null = null
  let end: string | null = null
  if (key && mode === 'scheduled') {
    const startMs = Date.parse(startsAt)
    const endMs = Date.parse(endsAt)
    if (!startsAt || !endsAt || !Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs >= endMs || endMs <= Date.now()) {
      return { message: t('Choose a start and a later end time in the future.', 'សូមជ្រើសរើសពេលចាប់ផ្តើម និងពេលបញ្ចប់ក្រោយនោះនៅពេលអនាគត។'), success: false }
    }
    start = new Date(startMs).toISOString()
    end = new Date(endMs).toISOString()
  }
  const { data, error } = await createAdminClient().from('platform_restaurants')
    .update({ public_template_key: key || null, public_template_starts_at: start, public_template_ends_at: end })
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: t('Could not save template. Apply SEASONAL-TEMPLATE-SETUP.sql and SEASONAL-TEMPLATE-OPEN-SETUP.sql, then try again.', 'មិនអាចរក្សាទុកគំរូបានទេ។ សូមអនុវត្ត SEASONAL-TEMPLATE-SETUP.sql និង SEASONAL-TEMPLATE-OPEN-SETUP.sql រួចព្យាយាមម្តងទៀត។'), success: false }
  revalidatePath('/website')
  return { message: key ? t('Theme saved.', 'បានរក្សាទុករចនាប័ទ្ម។') : t('Normal website appearance restored.', 'បានស្តាររូបរាងគេហទំព័រធម្មតាវិញ។'), success: true }
}

const shopImageNames: Record<'hero' | 'hero_second' | 'story', Bilingual> = {
  hero: { en: 'Main image', km: 'រូបភាពចម្បង' },
  hero_second: { en: 'Second image', km: 'រូបភាពទីពីរ' },
  story: { en: 'Shop photo', km: 'រូបថតហាង' },
}

/**
 * Upload a guest-website image to R2 and store its link, or reset the slot to the built-in
 * default. The previous upload is deleted afterwards, but only when it sits in this
 * restaurant's own shop-images folder.
 */
export async function updateWebsiteImage(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Admin access is required. Please sign in again.', 'ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រង។ សូមចូលម្តងទៀត។'), success: false }
  const slot = formData.get('slot')
  const intent = formData.get('intent')
  if (!isShopImageSlot(slot) || (intent !== 'upload' && intent !== 'reset')) return { message: t('Invalid request. Please refresh and try again.', 'សំណើមិនត្រឹមត្រូវ។ សូមផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។'), success: false }
  const column = SHOP_IMAGE_SLOTS[slot].column
  const name = shopImageNames[slot]
  const db = createAdminClient()

  const { data: current, error: readError } = await db.from('platform_restaurants').select(column).eq('id', actor.restaurantId).maybeSingle()
  if (readError) return { message: t('Website images are unavailable. Apply PUBLIC-SHOP-IMAGES-SETUP.sql and try again.', 'រូបភាពគេហទំព័រមិនអាចប្រើបានទេ។ សូមអនុវត្ត PUBLIC-SHOP-IMAGES-SETUP.sql ហើយព្យាយាមម្តងទៀត។'), success: false }
  const previousUrl = (current as Record<string, string | null> | null)?.[column] ?? null

  let nextUrl: string | null = null
  let uploadedKey: string | undefined
  if (intent === 'upload') {
    const file = formData.get('image')
    if (!(file instanceof File) || file.size === 0) return { message: t('Choose an image first.', 'សូមជ្រើសរើសរូបភាពជាមុនសិន។'), success: false }
    try {
      const uploaded = await uploadShopImage(file, actor.restaurantId, slot)
      uploadedKey = uploaded.key
      nextUrl = uploaded.url
    } catch (cause) {
      const text = localizedText(cause)
      if (text) return { message: t(text), success: false }
      console.error('Website image upload failed:', cause)
      return { message: t('Could not upload the image. Check the R2 configuration and try again.', 'មិនអាចផ្ទុករូបភាពឡើងបានទេ។ សូមពិនិត្យការកំណត់ R2 ហើយព្យាយាមម្តងទៀត។'), success: false }
    }
  } else if (!previousUrl) {
    return { message: t(`${name.en} already uses the built-in image.`, `${name.km} កំពុងប្រើរូបភាពលំនាំដើមរួចហើយ។`), success: true }
  }

  const { data, error } = await db.from('platform_restaurants').update({ [column]: nextUrl })
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) {
    if (uploadedKey) {
      try { await discardMenuImage(uploadedKey) } catch { /* cleanup best-effort */ }
    }
    return { message: t(`Could not save the ${name.en.toLowerCase()}. Please try again.`, `មិនអាចរក្សាទុក${name.km}បានទេ។ សូមព្យាយាមម្តងទៀត។`), success: false }
  }

  const oldKey = previousUrl !== nextUrl ? ownedShopImageKey(previousUrl, r2PublicBaseUrl(), actor.restaurantId) : null
  if (oldKey) {
    try { await discardMenuImage(oldKey) } catch (cause) { console.error('Could not remove the replaced website image:', cause) }
  }
  revalidatePath('/website')
  return { message: nextUrl ? t(`${name.en} saved.`, `បានរក្សាទុក${name.km}។`) : t(`${name.en} reset to built-in.`, `បានកំណត់${name.km}ទៅលំនាំដើមវិញ។`), success: true }
}

const DOMAIN_PATTERN = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/
const SUBDOMAIN_PATTERN = /^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])$/
const RESERVED_SUBDOMAINS = new Set(['www', 'admin', 'api', 'app', 'mail', 'shop', 'kitchen', 'kds', 'dashboard', 'static', 'cdn', 'assets', 'help', 'support', 'status', 'billing'])
const toHost = (value: string) => value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/\.$/, '')

export async function updateCustomDomain(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Admin access is required. Please sign in again.', 'ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រង។ សូមចូលម្តងទៀត។'), success: false }
  const mode = formData.get('mode')
  const input = formData.get(mode === 'subdomain' ? 'public_subdomain' : 'public_custom_domain')
  if ((mode !== 'subdomain' && mode !== 'custom') || typeof input !== 'string') return { message: t('Invalid domain. Please refresh and try again.', 'ដែនមិនត្រឹមត្រូវ។ សូមផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។'), success: false }
  const remove = formData.get('remove') === '1'
  const root = shopSubdomainRoot()
  let subdomain: string | null = null
  let domain: string | null = null

  if (mode === 'subdomain') {
    if (!root) return { message: t('Free subdomains are not enabled on this platform.', 'ដែនរងឥតគិតថ្លៃមិនទាន់បើកនៅលើវេទិកានេះទេ។'), success: false }
    // Accept "kopihouse", "kopihouse.shop.joubknea.com" or a pasted URL.
    const host = toHost(input)
    subdomain = remove ? null : (host.endsWith(`.${root}`) ? host.slice(0, -root.length - 1) : host) || null
    if (subdomain && !SUBDOMAIN_PATTERN.test(subdomain)) return { message: t('Use 3–63 letters, numbers or hyphens, such as kopihouse.', 'ប្រើអក្សរ លេខ ឬសញ្ញា - ពី ៣ ដល់ ៦៣ តួ ដូចជា kopihouse។'), success: false }
    if (subdomain && RESERVED_SUBDOMAINS.has(subdomain)) return { message: t('This name is reserved. Please choose another.', 'ឈ្មោះនេះត្រូវបានបម្រុងទុក។ សូមជ្រើសឈ្មោះផ្សេង។'), success: false }
  } else {
    domain = remove ? null : toHost(input) || null
    if (domain && (domain.length > 253 || !DOMAIN_PATTERN.test(domain))) {
      return { message: t('Enter a valid domain, such as kopihouse.com.', 'សូមបញ្ចូលដែនត្រឹមត្រូវ ដូចជា kopihouse.com។'), success: false }
    }
    if (domain && root && (domain === root || domain.endsWith(`.${root}`))) {
      return { message: t('Use the free subdomain option for this address.', 'សូមប្រើជម្រើសដែនរងឥតគិតថ្លៃសម្រាប់អាសយដ្ឋាននេះ។'), success: false }
    }
  }

  const db = createAdminClient()
  const column = mode === 'subdomain' ? 'public_subdomain' : 'public_custom_domain'
  const wanted = subdomain ?? domain
  if (wanted) {
    const { data: taken } = await db.from('platform_restaurants').select('id').eq(column, wanted).neq('id', actor.restaurantId).maybeSingle()
    if (taken) return { message: mode === 'subdomain' ? t('This subdomain is already taken.', 'ដែនរងនេះត្រូវបានយករួចហើយ។') : t('This domain is already used by another shop.', 'ដែននេះត្រូវបានប្រើដោយហាងផ្សេងរួចហើយ។'), success: false }
  }
  const { data: current } = await db.from('platform_restaurants').select('public_custom_domain').eq('id', actor.restaurantId).maybeSingle()
  const previousCustom = (current?.public_custom_domain as string | null | undefined) ?? null

  if (domain && domain !== previousCustom && !(await addVercelDomain(domain))) {
    return { message: t('Could not connect the domain to the hosting. Please try again later.', 'មិនអាចភ្ជាប់ដែនទៅម៉ាស៊ីនបម្រើបានទេ។ សូមព្យាយាមម្តងទៀតពេលក្រោយ។'), success: false }
  }
  // A shop uses one address type at a time: saving one clears the other.
  const update = remove ? { [column]: null } : { public_subdomain: subdomain, public_custom_domain: domain }
  const { data, error } = await db.from('platform_restaurants').update(update)
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: t('Could not save the domain. Check that CUSTOM-DOMAIN-SETUP.sql has been applied.', 'មិនអាចរក្សាទុកដែនបានទេ។ សូមពិនិត្យថាបានអនុវត្ត CUSTOM-DOMAIN-SETUP.sql រួចហើយ។'), success: false }
  const customAfter = remove ? (mode === 'custom' ? null : previousCustom) : domain
  if (previousCustom && previousCustom !== customAfter) await removeVercelDomain(previousCustom)
  revalidatePath('/website')
  if (remove) return { message: t('Address removed.', 'បានដកអាសយដ្ឋានចេញ។'), success: true }
  return { message: mode === 'subdomain' ? t('Shop address saved.', 'បានរក្សាទុកអាសយដ្ឋានហាង។') : t('Custom domain saved.', 'បានរក្សាទុកដែនផ្ទាល់ខ្លួន។'), success: true }
}
