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
import { getT } from '@/lib/i18n-server'
import type { Translate } from '@/lib/i18n'

const setupError = (t: Translate, file: string) => <p role="alert" className="text-sm text-(--danger)">{t(`Unavailable. Apply ${file} and refresh.`, `មិនអាចប្រើបានទេ។ សូមអនុវត្ត ${file} ហើយផ្ទុកឡើងវិញ។`)}</p>

export default async function GuestWebsitePage() {
  const actor = await requireRestaurantUser()
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  const t = await getT()
  const db = createAdminClient()
  // Separate queries, so one missing database setup only disables its own tab.
  const { data: publicInfo, error: publicInfoError } = await db.from('platform_restaurants')
    .select('public_description, public_about_quote, public_address, public_phone, public_email, public_hours')
    .eq('id', actor.restaurantId).maybeSingle()
  const { data: appearance, error: appearanceError } = await db.from('platform_restaurants')
    .select('public_accent_color, public_glass_color').eq('id', actor.restaurantId).maybeSingle()
  const { data: seasonal, error: seasonalError } = await db.from('platform_restaurants')
    .select('public_template_key, public_template_starts_at, public_template_ends_at').eq('id', actor.restaurantId).maybeSingle()
  const { data: imageRow, error: imagesError } = await db.from('platform_restaurants')
    .select(SHOP_IMAGE_COLUMNS.join(', ')).eq('id', actor.restaurantId).maybeSingle()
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
    <SettingsTabs set="website" label={t('Guest website settings', 'ការកំណត់គេហទំព័រភ្ញៀវ')} panels={{
      info: <SettingsCard id="public-shop-information" title={t('About & Contact', 'អំពីយើង និងទំនាក់ទំនង')} description={t('Public details for guests. Leave a field empty to hide it.', 'ព័ត៌មានសាធារណៈសម្រាប់ភ្ញៀវ។ ទុកវាលទទេ ដើម្បីលាក់វា។')}>
        {publicInfoError || !publicInfo ? setupError(t, t('the public profile database setup', 'ការរៀបចំមូលដ្ឋានទិន្នន័យប្រវត្តិរូបសាធារណៈ')) : <PublicShopInfoForm info={publicInfo} />}
      </SettingsCard>,
      images: <SettingsCard id="website-images" title={t('Images', 'រូបភាព')} description={t('Use your own photos. Empty = built-in image.', 'ប្រើរូបថតផ្ទាល់ខ្លួន។ ទទេ = រូបភាពលំនាំដើម។')}>
        {imagesError || !websiteImages ? setupError(t, 'PUBLIC-SHOP-IMAGES-SETUP.sql') : <WebsiteImagesForm images={websiteImages} defaults={defaultImages} />}
      </SettingsCard>,
      colors: <SettingsCard id="public-appearance" title={t('Colors', 'ពណ៌')} description={t('Accent and glass tint. An active seasonal theme overrides them.', 'ពណ៌សង្កត់ និងពណ៌កញ្ចក់។ រចនាប័ទ្មតាមរដូវបុណ្យដែលកំពុងដំណើរការនឹងជំនួសវា។')}>
        {appearanceError || !appearance ? setupError(t, 'PUBLIC-APPEARANCE-SETUP.sql') : <PublicAppearanceForm appearance={appearance} />}
      </SettingsCard>,
      seasonal: <SettingsCard id="seasonal-templates" overflowVisible title={t('Seasonal themes', 'រចនាប័ទ្មតាមរដូវបុណ្យ')} description={t('Pick a festive design, preview it, and choose when guests see it.', 'ជ្រើសរើសរចនាបុណ្យ មើលជាមុន ហើយកំណត់ពេលដែលភ្ញៀវឃើញវា។')}>
        {seasonalError || !seasonal ? setupError(t, 'SEASONAL-TEMPLATE-SETUP.sql') : <SeasonalTemplateForm setting={seasonal} previewBase={ownerSiteHref('/')} />}
      </SettingsCard>,
    }} />
  </div>
}
