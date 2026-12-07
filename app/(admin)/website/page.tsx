import { redirect } from 'next/navigation'
import { Globe } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { SettingsCard, SettingsHeader } from '@/components/SettingsCard'
import { SettingsTabs } from '@/components/SettingsTabs'
import { SHOP_IMAGE_COLUMNS } from '@/lib/shop-images'
import { ownerSiteHref } from '@/lib/owner-site'
import { PublicShopInfoForm } from './public-shop-info-form'
import { WebsiteImagesForm } from './website-images-form'
import { PublicAppearanceForm } from './public-appearance-form'
import { SeasonalTemplateForm } from './seasonal-template-form'
import { CustomDomainForm } from './custom-domain-form'
import { shopSubdomainRoot } from '@/lib/vercel-domains'
import { getT } from '@/lib/i18n-server'
import { getPlanPerks } from '@/lib/plan-perks'
import { LockedFeature, PlanSummary } from './plan-access'
import { getFeatureStatuses } from '@/lib/feature-status'
import { PERK_CUSTOM_COLORS, templatePerk } from '@/lib/perks'
import { SEASONAL_TEMPLATES } from '@/lib/seasonal-templates'
import type { Translate } from '@/lib/i18n'

const setupError = (t: Translate, file: string) => <p role="alert" className="text-sm text-(--danger)">{t(`Unavailable. Apply ${file} and refresh.`, `មិនអាចប្រើបានទេ។ សូមអនុវត្ត ${file} ហើយផ្ទុកឡើងវិញ។`)}</p>

const SHOP_GROUPS = {
  publicInfo: 'public_description, public_about_quote, public_address, public_phone, public_email, public_hours',
  appearance: 'public_accent_color, public_glass_color',
  seasonal: 'public_template_key, public_template_starts_at, public_template_ends_at',
  images: SHOP_IMAGE_COLUMNS.join(', '),
  domain: 'public_custom_domain, public_subdomain',
}

/**
 * Each tab's columns come from its own setup script. Normally one read covers them all. If any
 * column is missing, that read fails, and each group is read on its own (together), so a missing
 * setup only disables its own tab.
 */
async function readShopSettings(restaurantId: string) {
  const db = createAdminClient()
  type Cols<K extends string> = { [key in K]: string | null } | null
  const read = (columns: string) => db.from('platform_restaurants').select(columns).eq('id', restaurantId).maybeSingle()
  const all = await read(Object.values(SHOP_GROUPS).join(', '))
  const [info, look, season, images, domain] = all.error
    ? await Promise.all([SHOP_GROUPS.publicInfo, SHOP_GROUPS.appearance, SHOP_GROUPS.seasonal, SHOP_GROUPS.images, SHOP_GROUPS.domain].map(read))
    : [all, all, all, all, all]
  return {
    publicInfo: info.data as Cols<'public_description' | 'public_about_quote' | 'public_address' | 'public_phone' | 'public_email' | 'public_hours'>, publicInfoError: info.error,
    appearance: look.data as Cols<'public_accent_color' | 'public_glass_color'>, appearanceError: look.error,
    seasonal: season.data as Cols<'public_template_key' | 'public_template_starts_at' | 'public_template_ends_at'>, seasonalError: season.error,
    imageRow: images.data as Record<string, string | null> | null, imagesError: images.error,
    domainRow: domain.data as Cols<'public_custom_domain' | 'public_subdomain'>, domainError: domain.error,
  }
}

export default async function GuestWebsitePage() {
  const actor = await requireRestaurantUser()
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  // The shop's settings, the plan perks and the platform-wide switches (Themes & features, which
  // block a feature for everyone on top of the plan) are independent: read them together.
  const [t, shop, perks, statuses] = await Promise.all([getT(), readShopSettings(actor.restaurantId), getPlanPerks(actor.restaurantId), getFeatureStatuses()])
  const { publicInfo, publicInfoError, appearance, appearanceError, seasonal, seasonalError, imageRow, imagesError, domainRow, domainError } = shop
  const colorsStatus = statuses.get(PERK_CUSTOM_COLORS)
  const templateStatus = Object.fromEntries(SEASONAL_TEMPLATES.map(template => [template.key, statuses.get(templatePerk(template.key))]))
  const storedImages = imageRow as Record<string, string | null> | null
  const websiteImages = storedImages ? {
    hero: storedImages.public_hero_image_url ?? null,
    hero_second: storedImages.public_hero_second_image_url ?? null,
    story: storedImages.public_story_image_url ?? null,
  } : null
  // Previews of the built-in images, served by the guest website itself.
  const defaultImages = {
    hero: ownerSiteHref('/images/hero-cup-transparent.png'),
    hero_second: ownerSiteHref('/images/hero-iced-coffee.png'),
    story: ownerSiteHref('/images/hero-coffee-3d.jpg'),
  }

  return <div className="mx-auto max-w-6xl space-y-5 text-(--text-primary)">
    <SettingsHeader icon={Globe} overline={t('GUEST WEBSITE', 'គេហទំព័រភ្ញៀវ')} title={t('Guest website', 'គេហទំព័រភ្ញៀវ')} description={t('What guests see when they scan your table QR.', 'អ្វីដែលភ្ញៀវឃើញនៅពេលស្កេន QR នៅលើតុ។')} />
    {perks.ready && <PlanSummary perks={perks} colorsStatus={colorsStatus} templateStatus={templateStatus} />}
    <SettingsTabs set="website" label={t('Guest website settings', 'ការកំណត់គេហទំព័រភ្ញៀវ')} panels={{
      info: <SettingsCard id="public-shop-information" title={t('About & Contact', 'អំពីយើង និងទំនាក់ទំនង')} description={t('Public details for guests. Leave a field empty to hide it.', 'ព័ត៌មានសាធារណៈសម្រាប់ភ្ញៀវ។ ទុកវាលទទេ ដើម្បីលាក់វា។')}>
        {publicInfoError || !publicInfo ? setupError(t, t('the public profile database setup', 'ការរៀបចំមូលដ្ឋានទិន្នន័យប្រវត្តិរូបសាធារណៈ')) : <PublicShopInfoForm info={publicInfo} />}
      </SettingsCard>,
      images: <SettingsCard id="website-images" title={t('Images', 'រូបភាព')} description={t('Use your own photos. Empty = built-in image.', 'ប្រើរូបថតផ្ទាល់ខ្លួន។ ទទេ = រូបភាពលំនាំដើម។')}>
        {imagesError || !websiteImages ? setupError(t, 'PUBLIC-SHOP-IMAGES-SETUP.sql') : <WebsiteImagesForm images={websiteImages} defaults={defaultImages} />}
      </SettingsCard>,
      colors: <SettingsCard id="public-appearance" title={t('Colors', 'ពណ៌')} description={t('Accent and glass tint. An active theme overrides them.', 'ពណ៌សង្កត់ និងពណ៌កញ្ចក់។ រចនាប័ទ្មដែលកំពុងដំណើរការនឹងជំនួសវា។')}>
        {appearanceError || !appearance ? setupError(t, 'PUBLIC-APPEARANCE-SETUP.sql') : colorsStatus !== 'available' ? <LockedFeature planName={null} title={colorsStatus === 'maintenance' ? t('Custom colours are under maintenance', 'ពណ៌ផ្ទាល់ខ្លួនកំពុងថែទាំ') : colorsStatus === 'development' ? t('Custom colours are coming soon', 'ពណ៌ផ្ទាល់ខ្លួននឹងមកដល់ឆាប់ៗនេះ') : t('Custom colours are not available', 'ពណ៌ផ្ទាល់ខ្លួនមិនអាចប្រើបានទេ')} detail={t('This feature is not available right now. Your guest website uses the standard colours until it is back.', 'មុខងារនេះមិនអាចប្រើបានឥឡូវនេះទេ។ គេហទំព័រភ្ញៀវរបស់អ្នកប្រើពណ៌ស្តង់ដារ រហូតដល់វាត្រឡប់មកវិញ។')} /> : perks.customColors ? <PublicAppearanceForm appearance={appearance} /> : <LockedFeature planName={perks.planName} title={t('Custom colours are not in your plan', 'ពណ៌ផ្ទាល់ខ្លួនមិនមានក្នុងគម្រោងរបស់អ្នកទេ')} detail={t('Your guest website uses the standard colours. Upgrade your plan to choose your own accent and glass colours.', 'គេហទំព័រភ្ញៀវរបស់អ្នកប្រើពណ៌ស្តង់ដារ។ សូមដំឡើងគម្រោង ដើម្បីជ្រើសពណ៌សង្កត់ និងពណ៌កញ្ចក់ផ្ទាល់ខ្លួន។')} />}
      </SettingsCard>,
      seasonal: <SettingsCard id="seasonal-templates" overflowVisible title={t('Themes', 'រចនាប័ទ្ម')} description={t('Pick a festive design, preview it, and choose when guests see it.', 'ជ្រើសរើសរចនាបុណ្យ មើលជាមុន ហើយកំណត់ពេលដែលភ្ញៀវឃើញវា។')}>
        {seasonalError || !seasonal ? setupError(t, 'SEASONAL-TEMPLATE-SETUP.sql') : <SeasonalTemplateForm setting={seasonal} previewBase={ownerSiteHref('/')} allowedTemplates={perks.templates} planName={perks.planName} templateStatus={templateStatus} />}
      </SettingsCard>,
      domain: <SettingsCard id="custom-domain" title={t('Website address', 'អាសយដ្ឋានគេហទំព័រ')} description={t('Use a free shop address on our domain, or connect a domain you bought from a registrar.', 'ប្រើអាសយដ្ឋានហាងឥតគិតថ្លៃលើដែនរបស់យើង ឬភ្ជាប់ដែនដែលអ្នកបានទិញពីអ្នកលក់ដែន។')}>
        {domainError || !domainRow ? setupError(t, 'CUSTOM-DOMAIN-SETUP.sql') : <CustomDomainForm domain={domainRow.public_custom_domain ?? null} subdomain={domainRow.public_subdomain ?? null} root={shopSubdomainRoot()} />}
      </SettingsCard>,
    }} />
  </div>
}
