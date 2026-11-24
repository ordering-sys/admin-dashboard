import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { getT } from '@/lib/i18n-server'

export async function SubscriptionSetupGuide() {
  const t = await getT()
  let pricingUrl: string | null = null
  try {
    const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? '')
    if (['http:', 'https:'].includes(site.protocol)) pricingUrl = new URL('/pricing', site).href
  } catch { /* Show configuration guidance when the website URL is absent. */ }

  return <section className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6" aria-label={t('Subscription setup', 'ការរៀបចំការជាវ')}>
    <h2 className="text-lg font-semibold">{t('Publish a monthly system plan & optional services', 'ផ្សព្វផ្សាយគម្រោងប្រព័ន្ធប្រចាំខែ និងសេវាស្រេចចិត្ត')}</h2>
    <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-7 text-(--text-secondary)">
      <li><Link className="font-semibold text-(--primary)" href="/platform/settings">{t('System settings', 'ការកំណត់ប្រព័ន្ធ')}</Link>{t(': set the platform name and public support email. Set onboarding to Open to enable subscription enquiries; Paused hides the plan enquiry buttons.', '៖ កំណត់ឈ្មោះប្រព័ន្ធ និងអ៊ីមែលជំនួយសាធារណៈ។ កំណត់ការចុះឈ្មោះជា បើក ដើម្បីទទួលការសាកសួរអំពីការជាវ; បានផ្អាក នឹងលាក់ប៊ូតុងសាកសួរគម្រោង។')}</li>
      <li><Link className="font-semibold text-(--primary)" href="/platform/plans">{t('Plans & services', 'គម្រោង និងសេវាកម្ម')}</Link>{t(': choose System and Monthly for the whole system. Enter the monthly price in USD and list what is included, such as the public website, admin dashboard, ordering, kitchen display, and hosting.', '៖ ជ្រើសរើស ប្រព័ន្ធ និង ប្រចាំខែ សម្រាប់ប្រព័ន្ធទាំងមូល។ បញ្ចូលតម្លៃប្រចាំខែជា USD ហើយរាយបញ្ជីអ្វីដែលរួមបញ្ចូល ដូចជាគេហទំព័រសាធារណៈ ផ្ទាំងអ្នកគ្រប់គ្រង ការកុម្ម៉ង់ អេក្រង់ផ្ទះបាយ និងការបង្ហោះ។')}</li>
      <li>{t('Create maintenance or support separately: choose Addon, select One time, Monthly, or Yearly, and enter the price per payment. List exactly what the service includes. Save drafts as Archived; set Active to publish.', 'បង្កើតការថែទាំ ឬជំនួយដាច់ដោយឡែក៖ ជ្រើសរើស សេវាបន្ថែម រួចជ្រើស ម្តង ប្រចាំខែ ឬប្រចាំឆ្នាំ ហើយបញ្ចូលតម្លៃក្នុងមួយការទូទាត់។ រាយបញ្ជីឱ្យច្បាស់នូវអ្វីដែលសេវារួមបញ្ចូល។ រក្សាទុកសេចក្តីព្រាងជា បានទុកក្នុងបណ្ណសារ; កំណត់ សកម្ម ដើម្បីផ្សព្វផ្សាយ។')}</li>
      <li>{t('Review the public Plans page. Visitors email your support address with the selected plan and their shop details.', 'ពិនិត្យទំព័រគម្រោងសាធារណៈ។ អ្នកទស្សនាផ្ញើអ៊ីមែលទៅអាសយដ្ឋានជំនួយរបស់អ្នក ជាមួយគម្រោងដែលបានជ្រើស និងព័ត៌មានហាងរបស់ពួកគេ។')}</li>
      <li>{t('Agree scope, delivery, and payment arrangements with the shop, and register it in ', 'ព្រមព្រៀងលើវិសាលភាព ការផ្តល់ និងការទូទាត់ជាមួយហាង ហើយចុះឈ្មោះវានៅក្នុង ')}<Link className="font-semibold text-(--primary)" href="/platform/clients">{t('Clients & restaurants', 'អតិថិជន និងភោជនីយដ្ឋាន')}</Link>{t('. Record the monthly plan in ', '។ កត់ត្រាគម្រោងប្រចាំខែនៅក្នុង ')}<Link className="font-semibold text-(--primary)" href="/platform/subscriptions">{t('Subscriptions & billing', 'ការជាវ និងវិក្កយបត្រ')}</Link>{t(' and move its period end forward each month after payment. Invoice add-on services separately.', ' ហើយពន្យារថ្ងៃបញ្ចប់ជារៀងរាល់ខែក្រោយការទូទាត់។ ចេញវិក្កយបត្រសេវាបន្ថែមដាច់ដោយឡែក។')}</li>
    </ol>
    <p className="mt-4 text-xs leading-6 text-(--text-secondary)">{t('Apply database/PLAN-PRICING-SETUP.sql before creating these offers. Plan changes appear when the public page is reloaded. Payments, invoices, and service agreements remain manual. Subscription records do not charge customers or enforce allowances. Create a new offer to change payment frequency on an assigned plan.', 'សូមអនុវត្ត database/PLAN-PRICING-SETUP.sql មុនបង្កើតការផ្តល់ជូនទាំងនេះ។ ការផ្លាស់ប្តូរគម្រោងបង្ហាញនៅពេលផ្ទុកទំព័រសាធារណៈឡើងវិញ។ ការទូទាត់ វិក្កយបត្រ និងកិច្ចព្រមព្រៀងសេវានៅតែធ្វើដោយដៃ។ កំណត់ត្រាការជាវមិនកាត់ប្រាក់អតិថិជន ឬកំណត់ចំនួនអនុញ្ញាតទេ។ សូមបង្កើតការផ្តល់ជូនថ្មី ដើម្បីប្តូរភាពញឹកញាប់នៃការទូទាត់លើគម្រោងដែលបានប្រើ។')}</p>
    {pricingUrl ? <a href={pricingUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--primary)">{t('View public plans', 'មើលគម្រោងសាធារណៈ')}<ExternalLink size={16} /><span className="sr-only">{t(' (opens in a new tab)', ' (បើកក្នុងផ្ទាំងថ្មី)')}</span></a> : <p className="mt-4 text-sm text-(--text-secondary)">{t('Set NEXT_PUBLIC_SITE_URL in the admin app to your public website URL to enable the preview link.', 'សូមកំណត់ NEXT_PUBLIC_SITE_URL ក្នុងកម្មវិធីអ្នកគ្រប់គ្រងទៅ URL គេហទំព័រសាធារណៈ ដើម្បីបើកតំណមើលជាមុន។')}</p>}
  </section>
}
