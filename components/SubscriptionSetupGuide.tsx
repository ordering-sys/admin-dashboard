import Link from 'next/link'
import { ExternalLink } from 'lucide-react'

export function SubscriptionSetupGuide() {
  let pricingUrl: string | null = null
  try {
    const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? '')
    if (['http:', 'https:'].includes(site.protocol)) pricingUrl = new URL('/pricing', site).href
  } catch { /* Show configuration guidance when the website URL is absent. */ }

  return <section className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-6" aria-label="Subscription setup">
    <h2 className="text-lg font-semibold">Publish a system build & optional services</h2>
    <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-7 text-[var(--text-secondary)]">
      <li><Link className="font-semibold text-[var(--primary)]" href="/platform/settings">System settings</Link>: set the platform name and public support email. Set onboarding to Open to enable subscription enquiries; Paused hides the plan enquiry buttons.</li>
      <li><Link className="font-semibold text-[var(--primary)]" href="/platform/plans">Plans & services</Link>: choose System and One time for building the whole system. Enter the total build price in USD and list the included scope, such as the public website, admin dashboard, ordering, kitchen display, and deployment.</li>
      <li>Create maintenance or support separately: choose Addon, select One time, Monthly, or Yearly, and enter the price per payment. List exactly what the service includes. Save drafts as Archived; set Active to publish.</li>
      <li>Review the public Plans page. Visitors email your support address with the selected plan and their shop details.</li>
      <li>Agree scope, delivery, and payment arrangements with the shop, and register it in <Link className="font-semibold text-[var(--primary)]" href="/platform/clients">Clients & restaurants</Link>. Invoice one-time builds and add-on services separately. The existing <Link className="font-semibold text-[var(--primary)]" href="/platform/subscriptions">Subscriptions & billing</Link> form remains for recurring system plans.</li>
    </ol>
    <p className="mt-4 text-xs leading-6 text-[var(--text-secondary)]">Apply database/PLAN-PRICING-SETUP.sql before creating these offers. Plan changes appear when the public page is reloaded. A one-time build does not promise lifetime support. Payments, invoices, and service agreements remain manual. Subscription records do not charge customers or enforce allowances. Create a new offer to change payment frequency on an assigned plan.</p>
    {pricingUrl ? <a href={pricingUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--primary)]">View public plans<ExternalLink size={16} /><span className="sr-only"> (opens in a new tab)</span></a> : <p className="mt-4 text-sm text-[var(--text-secondary)]">Set NEXT_PUBLIC_SITE_URL in the admin app to your public website URL to enable the preview link.</p>}
  </section>
}
