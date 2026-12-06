import 'server-only'
import { redirect } from 'next/navigation'
import { getAuthenticatedUser } from '@/lib/current-user'
import { homeForRole } from '@/lib/roles'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Bilingual } from '@/lib/i18n'

/**
 * Any super admin, owner or support helper. For pages (support can look at everything) and for the
 * few actions support may take: view as shop, force sign-out, their own account, support requests.
 */
export async function requirePlatformStaff() {
  const actor = await getAuthenticatedUser()
  if (!actor) redirect('/auth/login')
  if (actor.role !== 'super_admin') redirect(homeForRole(actor.role))
  return actor
}

/**
 * A super admin with full control (role owner). Every action that changes money, plans, shops,
 * accounts or settings uses this. A support helper is sent to the overview, which explains why.
 */
export async function requirePlatformOwner() {
  const actor = await requirePlatformStaff()
  if (actor.platformRole === 'support') redirect('/platform?denied=1')
  return actor
}

/** Today's date (YYYY-MM-DD) in the platform's time zone. */
export function platformToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
/** Subscription statuses that allow a restaurant workspace to be activated. */
export const usableSubscriptionStatuses = ['trial', 'active']

export type PlatformRow ={ id: string; [key: string]: string | number | boolean | null }
export type Field = { name: string; label: Bilingual; type?: 'text' | 'email' | 'number' | 'date' | 'textarea' | 'select' | 'password'; options?: string[]; source?: 'clients' | 'plans'; required?: boolean; min?: number; max?: number; maxLength?: number; hint?: Bilingual; placeholder?: Bilingual; suffix?: Bilingual }
export const platformSections = {
  clients: {
    table: 'platform_restaurants', title: { en: 'Clients & restaurants', km: 'អតិថិជន និងភោជនីយដ្ឋាន' }, description: { en: 'Register restaurants and manage their platform access.', km: 'ចុះឈ្មោះភោជនីយដ្ឋាន និងគ្រប់គ្រងសិទ្ធិចូលប្រើប្រព័ន្ធ។' },
    fields: [
      { name: 'name', label: { en: 'Restaurant name', km: 'ឈ្មោះភោជនីយដ្ឋាន' }, required: true },
      { name: 'contact_email', label: { en: 'Contact email', km: 'អ៊ីមែលទំនាក់ទំនង' }, type: 'email', required: true },
      { name: 'status', label: { en: 'Access status', km: 'ស្ថានភាពសិទ្ធិចូលប្រើ' }, type: 'select', options: ['pending', 'active', 'suspended'] },
    ],
  },
  plans: {
    table: 'platform_plans', title: { en: 'Plans & services', km: 'គម្រោង និងសេវាកម្ម' }, description: { en: 'Price the complete system as a monthly or yearly plan (a yearly plan with the same tables and staff as a monthly one shows its saving to owners), and offer maintenance or support as optional add-ons. Active offers appear on the public Plans page. Staff and table allowances are enforced for each subscribed restaurant.', km: 'កំណត់តម្លៃប្រព័ន្ធទាំងមូលជាគម្រោងប្រចាំខែ ឬប្រចាំឆ្នាំ (គម្រោងប្រចាំឆ្នាំដែលមានតុ និងបុគ្គលិកដូចគម្រោងប្រចាំខែ នឹងបង្ហាញការសន្សំដល់ម្ចាស់ហាង) ហើយផ្តល់ការថែទាំ ឬជំនួយជាសេវាបន្ថែមស្រេចចិត្ត។ ការផ្តល់ជូនសកម្មបង្ហាញនៅទំព័រគម្រោងសាធារណៈ។ ចំនួនបុគ្គលិក និងតុត្រូវបានកំណត់សម្រាប់ភោជនីយដ្ឋាននីមួយៗដែលបានជាវ។' },
    fields: [
      { name: 'name', label: { en: 'Plan / service name', km: 'ឈ្មោះគម្រោង / សេវាកម្ម' }, required: true },
      { name: 'offering_type', label: { en: 'Offer type', km: 'ប្រភេទការផ្តល់ជូន' }, type: 'select', options: ['system', 'addon'] },
      { name: 'billing_interval', label: { en: 'Payment frequency (system plans: monthly or yearly)', km: 'ភាពញឹកញាប់នៃការទូទាត់ (គម្រោងប្រព័ន្ធ៖ ប្រចាំខែ ឬប្រចាំឆ្នាំ)' }, type: 'select', options: ['one_time', 'monthly', 'yearly'] },
      { name: 'price', label: { en: 'Price per payment (USD)', km: 'តម្លៃក្នុងមួយការទូទាត់ (USD)' }, type: 'number', min: 0, required: true },
      { name: 'staff_limit', label: { en: 'Staff allowance (system plans)', km: 'ចំនួនបុគ្គលិកអនុញ្ញាត (គម្រោងប្រព័ន្ធ)' }, type: 'number', min: 1, required: true },
      { name: 'table_limit', label: { en: 'Table allowance (system plans)', km: 'ចំនួនតុអនុញ្ញាត (គម្រោងប្រព័ន្ធ)' }, type: 'number', min: 1, required: true },
      { name: 'features', label: { en: 'Public features (one per line)', km: 'មុខងារសាធារណៈ (មួយក្នុងមួយបន្ទាត់)' }, type: 'textarea' },
      { name: 'status', label: { en: 'Publication (active = public)', km: 'ការផ្សព្វផ្សាយ (សកម្ម = សាធារណៈ)' }, type: 'select', options: ['active', 'archived'] },
      { name: 'card_style', label: { en: 'Card style on the Plans page', km: 'រចនាប័ទ្មកាតលើទំព័រគម្រោង' }, type: 'select', options: ['standard', 'popular', 'premium'] },
      // A '#rrggbb' colour (lowercase); checked in savePlatformRecord.
      { name: 'accent', label: { en: 'Card colour', km: 'ពណ៌កាត' } },
      // A comma-separated list that grows with every template, so it can't share the 200-character
      // text limit. Matches the database: up to 100 names of up to 60 characters each.
      { name: 'perks', label: { en: 'What the plan unlocks', km: 'អ្វីដែលគម្រោងបើកឱ្យប្រើ' }, maxLength: 6100 },
    ],
  },
  subscriptions: {
    table: 'platform_subscriptions', title: { en: 'Subscriptions & billing', km: 'ការជាវ និងវិក្កយបត្រ' }, description: { en: 'Maintain subscription and billing records. Recording a subscription does not charge a payment method.', km: 'រក្សាកំណត់ត្រាការជាវ និងវិក្កយបត្រ។ ការកត់ត្រាការជាវមិនកាត់ប្រាក់ពីវិធីទូទាត់ទេ។' },
    fields: [
      { name: 'restaurant_id', label: { en: 'Restaurant', km: 'ភោជនីយដ្ឋាន' }, type: 'select', source: 'clients', required: true },
      { name: 'plan_id', label: { en: 'Plan', km: 'គម្រោង' }, type: 'select', source: 'plans', required: true },
      { name: 'status', label: { en: 'Subscription status', km: 'ស្ថានភាពការជាវ' }, type: 'select', options: ['trial', 'active', 'past_due', 'cancelled'] },
      { name: 'period_end', label: { en: 'Trial / billing period ends', km: 'ការសាកល្បង / រយៈពេលវិក្កយបត្របញ្ចប់' }, type: 'date', required: true },
      { name: 'billing_reference', label: { en: 'Invoice or payment reference', km: 'លេខយោងវិក្កយបត្រ ឬការទូទាត់' } },
    ],
  },
  support: {
    table: 'platform_support_tickets', title: { en: 'Support', km: 'ជំនួយ' }, description: { en: 'Record client requests, assign priority, and track resolutions.', km: 'កត់ត្រាសំណើអតិថិជន កំណត់អាទិភាព និងតាមដានដំណោះស្រាយ។' },
    fields: [
      { name: 'restaurant_id', label: { en: 'Restaurant', km: 'ភោជនីយដ្ឋាន' }, type: 'select', source: 'clients', required: true },
      { name: 'subject', label: { en: 'Subject', km: 'ប្រធានបទ' }, required: true },
      { name: 'priority', label: { en: 'Priority', km: 'អាទិភាព' }, type: 'select', options: ['normal', 'high', 'urgent'] },
      { name: 'status', label: { en: 'Status', km: 'ស្ថានភាព' }, type: 'select', options: ['open', 'in_progress', 'resolved'] },
      { name: 'notes', label: { en: 'Request details / resolution', km: 'ព័ត៌មានលម្អិតនៃសំណើ / ដំណោះស្រាយ' }, type: 'textarea', required: true },
    ],
  },
  settings: {
    table: 'platform_settings', title: { en: 'System settings', km: 'ការកំណត់ប្រព័ន្ធ' }, description: { en: 'Manage platform identity and onboarding defaults. Changes apply to the platform workspace.', km: 'គ្រប់គ្រងអត្តសញ្ញាណប្រព័ន្ធ និងតម្លៃលំនាំដើមនៃការចុះឈ្មោះ។ ការផ្លាស់ប្តូរអនុវត្តចំពោះកន្លែងធ្វើការប្រព័ន្ធ។' },
    fields: [
      { name: 'name', label: { en: 'Platform name', km: 'ឈ្មោះប្រព័ន្ធ' }, required: true, placeholder: { en: 'e.g. Phnom Penh Ordering', km: 'ឧ. Phnom Penh Ordering' }, hint: { en: 'Shown to shop owners and on the public Plans page.', km: 'បង្ហាញដល់ម្ចាស់ហាង និងលើទំព័រគម្រោងសាធារណៈ។' } },
      { name: 'support_email', label: { en: 'Public support & subscription email', km: 'អ៊ីមែលជំនួយ និងការជាវសាធារណៈ' }, type: 'email', required: true, placeholder: { en: 'support@yourdomain.com', km: 'support@yourdomain.com' }, hint: { en: 'Visitors email this address to subscribe. Use an inbox someone checks every day.', km: 'អ្នកទស្សនាផ្ញើអ៊ីមែលទៅអាសយដ្ឋាននេះដើម្បីជាវ។ សូមប្រើប្រអប់សំបុត្រដែលមាននរណាម្នាក់ពិនិត្យរាល់ថ្ងៃ។' } },
      { name: 'trial_days', label: { en: 'Default trial days', km: 'ចំនួនថ្ងៃសាកល្បងលំនាំដើម' }, type: 'number', min: 0, max: 365, required: true, suffix: { en: 'days', km: 'ថ្ងៃ' }, hint: { en: 'Free days a new shop gets before its first payment. 0 means no trial.', km: 'ចំនួនថ្ងៃឥតគិតថ្លៃសម្រាប់ហាងថ្មី មុនការបង់ប្រាក់ដំបូង។ 0 មានន័យថាគ្មានការសាកល្បង។' } },
      { name: 'onboarding', label: { en: 'Client onboarding', km: 'ការចុះឈ្មោះអតិថិជន' }, type: 'select', options: ['open', 'paused'], hint: { en: 'Open shows the enquiry button on the Plans page. Paused hides it.', km: 'បើក បង្ហាញប៊ូតុងសាកសួរលើទំព័រគម្រោង។ ផ្អាក លាក់វា។' } },
    ],
  },
} satisfies Record<string, { table: string; title: Bilingual; description: Bilingual; fields: Field[] }>

export type PlatformSection = keyof typeof platformSections
export function isPlatformSection(value: string): value is PlatformSection {
  return Object.hasOwn(platformSections, value)
}

export async function loadPlatformRows(table: string, limit = 500) {
  // All tables here have RLS with no browser policies. Access is server-only.
  const result = await createAdminClient().from(table).select('*').order('created_at', { ascending: false }).limit(limit)
  return { rows: (result.data ?? []) as PlatformRow[], error: !!result.error }
}
