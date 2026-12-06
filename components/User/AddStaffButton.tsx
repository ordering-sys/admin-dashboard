'use client'

import { useState } from 'react'
import { Users } from 'lucide-react'
import { CreateUserModal } from '@/components/User/CreateUserModal'
import { ContactDialog } from '@/components/ContactDialog'
import { QuotaChip } from '@/components/QuotaChip'
import { useI18n } from '@/components/LanguageProvider'
import type { SupportContact } from '@/lib/support-contact'
import type { PlanChoice, PlanSummary } from '@/lib/plan-summary'

/** Staff count against the plan, and Add staff. When the plan is full, Add opens the upgrade box instead. */
export function AddStaffButton({ used, limit, planName, contact, restaurantName, plans = [], openRequest = null, canPay = false }: {
  used: number | null; limit: number | null; planName: string; contact: SupportContact | null; restaurantName: string; plans?: PlanChoice[]; openRequest?: PlanSummary['openRequest']
  /** Owner only, Bakong set up: Pay with KHQR in the upgrade box. */
  canPay?: boolean
}) {
  const { t } = useI18n()
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const full = used !== null && limit !== null && used >= limit
  return <div className="flex flex-wrap items-center gap-2">
    {used !== null && limit !== null && <QuotaChip icon={Users} label={t('Staff', 'បុគ្គលិក')} used={used} limit={limit} />}
    <CreateUserModal canCreateAdmin={false} onBlocked={full ? () => setUpgradeOpen(true) : undefined} />
    {upgradeOpen && <ContactDialog contact={contact} plans={plans} need="staff" canRequest canPay={canPay} openRequest={openRequest} subject={`Upgrade plan: ${restaurantName}`} onClose={() => setUpgradeOpen(false)}
      title={t('Your plan is full', 'គម្រោងរបស់អ្នកពេញហើយ')}
      message={t(`${planName} allows ${limit} accounts, including you. Upgrade to add more, or pause someone who doesn’t need access.`, `${planName} អនុញ្ញាត ${limit} គណនី រួមទាំងអ្នក។ ដំឡើងគម្រោងដើម្បីបន្ថែម ឬផ្អាកអ្នកដែលមិនត្រូវការសិទ្ធិ។`)} />}
  </div>
}
