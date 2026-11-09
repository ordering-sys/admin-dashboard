import 'server-only'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/current-user'
import { homeForRole } from '@/lib/roles'
import { createAdminClient } from '@/lib/supabase/admin'

export async function requirePlatformOwner() {
  const actor = await getCurrentUser()
  if (!actor) redirect('/auth/login')
  if (actor.role !== 'super_admin') redirect(homeForRole(actor.role))
  return actor
}

/** Today's date (YYYY-MM-DD) in the platform's time zone. */
export function platformToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
/** Subscription statuses that allow a restaurant workspace to be activated. */
export const usableSubscriptionStatuses = ['trial', 'active']

export type PlatformRow ={ id: string; [key: string]: string | number | boolean | null }
export type Field = { name: string; label: string; type?: 'text' | 'email' | 'number' | 'date' | 'textarea' | 'select' | 'password'; options?: string[]; source?: 'clients' | 'plans'; required?: boolean; min?: number; max?: number }
export const platformSections = {
  clients: {
    table: 'platform_restaurants', title: 'Clients & restaurants', description: 'Register restaurants and manage their platform access.',
    fields: [
      { name: 'name', label: 'Restaurant name', required: true },
      { name: 'contact_email', label: 'Contact email', type: 'email', required: true },
      { name: 'status', label: 'Access status', type: 'select', options: ['pending', 'active', 'suspended'] },
    ],
  },
  plans: {
    table: 'platform_plans', title: 'Plans & services', description: 'Price the complete system as a monthly plan, and offer maintenance or support as optional add-ons. Active offers appear on the public Plans page. Staff and table allowances are enforced for each subscribed restaurant.',
    fields: [
      { name: 'name', label: 'Plan / service name', required: true },
      { name: 'offering_type', label: 'Offer type', type: 'select', options: ['system', 'addon'] },
      { name: 'billing_interval', label: 'Payment frequency (system plans: monthly)', type: 'select', options: ['one_time', 'monthly', 'yearly'] },
      { name: 'price', label: 'Price per payment (USD)', type: 'number', min: 0, required: true },
      { name: 'staff_limit', label: 'Staff allowance (system plans)', type: 'number', min: 1, required: true },
      { name: 'table_limit', label: 'Table allowance (system plans)', type: 'number', min: 1, required: true },
      { name: 'features', label: 'Public features (one per line)', type: 'textarea' },
      { name: 'status', label: 'Publication (active = public)', type: 'select', options: ['active', 'archived'] },
    ],
  },
  subscriptions: {
    table: 'platform_subscriptions', title: 'Subscriptions & billing', description: 'Maintain subscription and billing records. Recording a subscription does not charge a payment method.',
    fields: [
      { name: 'restaurant_id', label: 'Restaurant', type: 'select', source: 'clients', required: true },
      { name: 'plan_id', label: 'Plan', type: 'select', source: 'plans', required: true },
      { name: 'status', label: 'Subscription status', type: 'select', options: ['trial', 'active', 'past_due', 'cancelled'] },
      { name: 'period_end', label: 'Trial / billing period ends', type: 'date', required: true },
      { name: 'billing_reference', label: 'Invoice or payment reference' },
    ],
  },
  support: {
    table: 'platform_support_tickets', title: 'Support', description: 'Record client requests, assign priority, and track resolutions.',
    fields: [
      { name: 'restaurant_id', label: 'Restaurant', type: 'select', source: 'clients', required: true },
      { name: 'subject', label: 'Subject', required: true },
      { name: 'priority', label: 'Priority', type: 'select', options: ['normal', 'high', 'urgent'] },
      { name: 'status', label: 'Status', type: 'select', options: ['open', 'in_progress', 'resolved'] },
      { name: 'notes', label: 'Request details / resolution', type: 'textarea', required: true },
    ],
  },
  settings: {
    table: 'platform_settings', title: 'System settings', description: 'Manage platform identity and onboarding defaults. Changes apply to the platform workspace.',
    fields: [
      { name: 'name', label: 'Platform name', required: true },
      { name: 'support_email', label: 'Public support & subscription email', type: 'email', required: true },
      { name: 'trial_days', label: 'Default trial days', type: 'number', min: 0, max: 365, required: true },
      { name: 'onboarding', label: 'Client onboarding', type: 'select', options: ['open', 'paused'] },
    ],
  },
} satisfies Record<string, { table: string; title: string; description: string; fields: Field[] }>

export type PlatformSection = keyof typeof platformSections
export function isPlatformSection(value: string): value is PlatformSection {
  return Object.hasOwn(platformSections, value)
}

export async function loadPlatformRows(table: string) {
  // All tables here have RLS with no browser policies. Access is server-only.
  const result = await createAdminClient().from(table).select('*').order('created_at', { ascending: false }).limit(500)
  return { rows: (result.data ?? []) as PlatformRow[], error: !!result.error }
}
