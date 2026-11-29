import type { ReactNode } from 'react'
import { Check, Lock, Palette, PartyPopper, Sparkles } from 'lucide-react'
import { getT } from '@/lib/i18n-server'
import type { PlanPerks } from '@/lib/plan-perks'
import { SEASONAL_TEMPLATES } from '@/lib/seasonal-templates'
import { SHOP_STATUS_BADGE, type FeatureStatus } from '@/lib/feature-status-shared'

/** "Your plan includes …" strip at the top of the Guest website page. */
export async function PlanSummary({ perks, colorsStatus, templateStatus }: { perks: PlanPerks; colorsStatus: FeatureStatus; templateStatus: Record<string, FeatureStatus> }) {
  const t = await getT()
  const included = new Set(perks.templates)
  const status = { on: t(' (included)', ' (រួមបញ្ចូល)'), off: t(' (locked)', ' (ជាប់សោ)') }
  return <section aria-label={t('What your plan includes', 'អ្វីដែលគម្រោងរបស់អ្នករួមបញ្ចូល')} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-(--bg-border) bg-(--bg-card) px-5 py-4">
    <p className="flex items-center gap-2 text-sm font-semibold">
      <Sparkles size={16} className="text-(--primary)" aria-hidden="true" />
      {perks.planName ? t(`Your plan: ${perks.planName}`, `គម្រោងរបស់អ្នក៖ ${perks.planName}`) : t('No current plan', 'មិនមានគម្រោងបច្ចុប្បន្ន')}
    </p>
    <ul className="flex flex-wrap gap-2 text-xs">
      {colorsStatus !== 'hidden' && <Perk on={perks.customColors && colorsStatus === 'available'} icon={<Palette size={12} aria-hidden="true" />} label={t('Custom colours', 'ពណ៌ផ្ទាល់ខ្លួន')} status={status} note={colorsStatus === 'available' ? null : t(SHOP_STATUS_BADGE[colorsStatus])} />}
      {SEASONAL_TEMPLATES.filter(template => templateStatus[template.key] !== 'hidden').map(template => {
        const state = templateStatus[template.key] ?? 'available'
        return <Perk key={template.key} on={included.has(template.key) && state === 'available'} icon={<PartyPopper size={12} aria-hidden="true" />} label={t(template.label)} status={status} note={state === 'available' || state === 'hidden' ? null : t(SHOP_STATUS_BADGE[state])} />
      })}
    </ul>
  </section>
}

function Perk({ on, icon, label, status, note }: { on: boolean; icon: ReactNode; label: string; status: { on: string; off: string }; note: string | null }) {
  return <li className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${on ? 'bg-(--fresh-glow) text-(--fresh)' : 'bg-(--bg-elevated) text-(--text-secondary)'}`}>
    {on ? <Check size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}{icon}<span>{label}</span>{note && <span className="rounded-full bg-(--bg-card) px-1.5 text-[10px]">{note}</span>}
    <span className="sr-only">{on ? status.on : status.off}</span>
  </li>
}

/** Replaces a settings form the shop's plan does not include. */
export async function LockedFeature({ planName, title, detail }: { planName: string | null; title: string; detail: string }) {
  const t = await getT()
  return <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-(--bg-border) bg-(--bg-surface) p-6">
    <span className="grid size-11 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Lock size={20} aria-hidden="true" /></span>
    <h3 className="text-base font-semibold">{title}</h3>
    <p className="max-w-xl text-sm leading-6 text-(--text-secondary)">{detail}</p>
    {planName && <p className="text-xs text-(--text-secondary)">{t(`Current plan: ${planName}`, `គម្រោងបច្ចុប្បន្ន៖ ${planName}`)}</p>}
  </div>
}
