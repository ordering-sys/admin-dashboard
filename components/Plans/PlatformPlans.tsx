'use client'

import { useActionState, useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { Archive, Boxes, Check, Eye, ExternalLink, Layers, Lock, Palette, PartyPopper, Pencil, Plus, Sparkles, Star, Table2, Trash2, Users, X } from 'lucide-react'
import { SEASONAL_TEMPLATES } from '@/lib/seasonal-templates'
import { PERK_CUSTOM_COLORS, templatePerk } from '@/lib/perks'
import { deletePlan, savePlatformRecord } from '@/app/platform/actions'
import { useI18n } from '@/components/LanguageProvider'
import type { FormState } from '@/lib/platform-schema'
import { PlanForm } from './PlanForm'
import { accentHex, featureLabel, featureLines, priceParts, type Plan } from './plan-format'
import base from '../PlatformClients.module.css'
import styles from './PlatformPlans.module.css'

type Filter = 'all' | 'system' | 'addon' | 'archived'
type Dialog = { kind: 'edit'; plan?: Plan } | { kind: 'delete'; plan: Plan }

const FEATURE_PREVIEW = 5

export function PlatformPlans({ plans, pricingUrl, styleReady, perksReady }: { plans: Plan[]; pricingUrl: string | null; styleReady: boolean; perksReady: boolean }) {
  const { t, lang } = useI18n()
  const [filter, setFilter] = useState<Filter>('all')
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const close = useCallback(() => setDialog(null), [])

  useEffect(() => {
    if (!dialog) return
    const element = dialogRef.current
    const previousFocus = document.activeElement
    const overflow = document.body.style.overflow
    element?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = overflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [dialog])

  // Published system plans first, cheapest first — the order visitors see on the Plans page.
  const sorted = [...plans].sort((a, b) => Number(a.status === 'archived') - Number(b.status === 'archived')
    || Number(a.offering_type === 'addon') - Number(b.offering_type === 'addon') || a.price - b.price)
  const visible = sorted.filter(plan => filter === 'all' || (filter === 'archived' ? plan.status === 'archived' : plan.status === 'active' && plan.offering_type === filter))
  const count = (f: Filter) => plans.filter(plan => f === 'all' || (f === 'archived' ? plan.status === 'archived' : plan.status === 'active' && plan.offering_type === f)).length
  const editing = dialog?.kind === 'edit' ? dialog.plan : undefined

  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: t('All', 'ទាំងអស់') },
    { value: 'system', label: t('System plans', 'គម្រោងប្រព័ន្ធ') },
    { value: 'addon', label: t('Add-ons', 'សេវាបន្ថែម') },
    { value: 'archived', label: t('Hidden', 'បានលាក់') },
  ]

  return <div className={base.page}>
    <header className={base.heading}>
      <div>
        <span className="admin-eyebrow">{t('Business', 'អាជីវកម្ម')}</span>
        <h1>{t('Plans & services', 'គម្រោង និងសេវាកម្ម')}</h1>
        <p>{t('What restaurants pay for. Published offers appear on your public Plans page; table and staff allowances are enforced for every subscribed shop.', 'អ្វីដែលភោជនីយដ្ឋានបង់ប្រាក់។ ការផ្តល់ជូនដែលបានផ្សព្វផ្សាយបង្ហាញលើទំព័រគម្រោងសាធារណៈ ហើយចំនួនតុ និងបុគ្គលិកត្រូវបានកំណត់សម្រាប់ហាងនីមួយៗដែលបានជាវ។')}</p>
      </div>
      <div className={base.actions}>
        {pricingUrl && <a className={base.secondary} href={pricingUrl} target="_blank" rel="noopener noreferrer"><Eye size={17} />{t('View public page', 'មើលទំព័រសាធារណៈ')}<ExternalLink size={13} aria-hidden="true" /></a>}
        <button className={base.primary} onClick={() => setDialog({ kind: 'edit' })}><Plus size={17} />{t('New plan or service', 'គម្រោង ឬសេវាថ្មី')}</button>
      </div>
    </header>

    <section aria-label={t('Plan summary', 'សេចក្តីសង្ខេបគម្រោង')} className={base.metrics}>
      {[
        { label: t('Published plans', 'គម្រោងបានផ្សព្វផ្សាយ'), value: count('system'), icon: Boxes, hint: t('Monthly system plans on sale', 'គម្រោងប្រចាំខែកំពុងលក់') },
        { label: t('Add-on services', 'សេវាបន្ថែម'), value: count('addon'), icon: Sparkles, hint: t('Optional extras on sale', 'សេវាស្រេចចិត្តកំពុងលក់') },
        { label: t('Subscriptions', 'ការជាវ'), value: plans.reduce((sum, plan) => sum + plan.subscriptions, 0), icon: Users, hint: t('Records across all plans', 'កំណត់ត្រាលើគម្រោងទាំងអស់') },
        { label: t('Hidden', 'បានលាក់'), value: count('archived'), icon: Archive, hint: t('Drafts and retired offers', 'សេចក្តីព្រាង និងការផ្តល់ជូនចាស់') },
      ].map(({ label, value, icon: Icon, hint }) => <article key={label} className={base.metric}><div><span>{label}</span><strong>{value}</strong><small>{hint}</small></div><span className={base.metricIcon}><Icon size={19} /></span></article>)}
    </section>

    <div className={styles.filters} role="tablist" aria-label={t('Filter plans', 'ត្រងគម្រោង')}>
      {filters.map(option => <button key={option.value} role="tab" aria-selected={filter === option.value} onClick={() => setFilter(option.value)}>
        {option.label}<span>{count(option.value)}</span>
      </button>)}
    </div>

    {!visible.length ? <div className={`${base.directory} ${base.empty}`}>
      <span className={base.emptyIcon}><Layers size={30} /></span>
      <h3>{plans.length ? t('Nothing here yet', 'មិនទាន់មានអ្វីនៅទីនេះទេ') : t('Create your first plan', 'បង្កើតគម្រោងដំបូងរបស់អ្នក')}</h3>
      <p>{plans.length ? t('No offers match this filter.', 'គ្មានការផ្តល់ជូនត្រូវនឹងតម្រងនេះទេ។') : t('Most platforms start with three monthly plans — small, medium and large — then add optional services.', 'ប្រព័ន្ធភាគច្រើនចាប់ផ្តើមដោយគម្រោងប្រចាំខែបី — តូច មធ្យម និងធំ — រួចបន្ថែមសេវាស្រេចចិត្ត។')}</p>
      {plans.length ? <button className={base.secondary} onClick={() => setFilter('all')}>{t('Show all', 'បង្ហាញទាំងអស់')}</button>
        : <button className={base.primary} onClick={() => setDialog({ kind: 'edit' })}><Plus size={17} />{t('New plan', 'គម្រោងថ្មី')}</button>}
    </div> : <section className={styles.grid} aria-label={t('Plans', 'គម្រោង')}>
      {visible.map(plan => {
        const features = featureLines(plan.features).map(line => featureLabel(line, lang))
        const archived = plan.status === 'archived'
        return <article key={plan.id} className={styles.card} data-archived={archived} data-style={plan.card_style} style={{ '--accent': accentHex(plan.accent) } as CSSProperties}>
          <div className={styles.cardTop}>
            <span className={styles.type} data-type={plan.offering_type}>{plan.offering_type === 'system' ? <><Boxes size={12} />{t('System plan', 'គម្រោងប្រព័ន្ធ')}</> : <><Sparkles size={12} />{t('Add-on', 'សេវាបន្ថែម')}</>}</span>
            <span className={styles.status} data-status={plan.status}>{archived ? t('Hidden', 'បានលាក់') : <><span className={styles.dot} />{t('Published', 'បានផ្សព្វផ្សាយ')}</>}</span>
          </div>
          {plan.card_style === 'popular' && <span className={styles.ribbon}><Star size={11} aria-hidden="true" />{t('Most popular', 'ពេញនិយមបំផុត')}</span>}
          <h2>{plan.name}</h2>
          <p className={styles.price}>{priceParts(plan.price, plan.billing_interval, lang).amount}<small>{priceParts(plan.price, plan.billing_interval, lang).per}</small></p>

          {plan.offering_type === 'system' && <div className={styles.limits}>
            <span><Table2 size={15} aria-hidden="true" /><strong>{plan.table_limit}</strong>{t('tables', 'តុ')}</span>
            <span><Users size={15} aria-hidden="true" /><strong>{plan.staff_limit}</strong>{t('staff', 'បុគ្គលិក')}</span>
          </div>}

          {perksReady && plan.offering_type === 'system' && <div className={styles.perks} aria-label={t('Guest website extras', 'មុខងារបន្ថែមគេហទំព័រភ្ញៀវ')}>
            <span data-on={plan.custom_colors}>{plan.custom_colors ? <Palette size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}{t('Custom colours', 'ពណ៌ផ្ទាល់ខ្លួន')}</span>
            <span data-on={plan.seasonal_templates.length > 0}>{plan.seasonal_templates.length ? <PartyPopper size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}{t(`Themes ${plan.seasonal_templates.length}/${SEASONAL_TEMPLATES.length}`, `រចនាប័ទ្ម ${plan.seasonal_templates.length}/${SEASONAL_TEMPLATES.length}`)}</span>
          </div>}
          {features.length > 0 ? <ul className={styles.features}>
            {features.slice(0, FEATURE_PREVIEW).map(feature => <li key={feature}><Check size={14} aria-hidden="true" />{feature}</li>)}
            {features.length > FEATURE_PREVIEW && <li className={styles.more}>{t(`+ ${features.length - FEATURE_PREVIEW} more`, `+ ${features.length - FEATURE_PREVIEW} ទៀត`)}</li>}
          </ul> : <p className={styles.noFeatures}>{t('No features listed yet.', 'មិនទាន់មានមុខងារទេ។')}</p>}

          <footer className={styles.cardFooter}>
            <span className={styles.usage}>{plan.subscriptions ? t(`${plan.subscriptions} subscription${plan.subscriptions === 1 ? '' : 's'}`, `ការជាវ ${plan.subscriptions}`) : t('Not used yet', 'មិនទាន់ប្រើ')}</span>
            <div className={styles.cardActions}>
              <PublishToggle plan={plan} />
              <button className={styles.iconButton} onClick={() => setDialog({ kind: 'edit', plan })} aria-label={t(`Edit ${plan.name}`, `កែ ${plan.name}`)} title={t('Edit', 'កែ')}><Pencil size={15} /></button>
              <button className={`${styles.iconButton} ${styles.danger}`} onClick={() => setDialog({ kind: 'delete', plan })} aria-label={t(`Delete ${plan.name}`, `លុប ${plan.name}`)} title={t('Delete', 'លុប')}><Trash2 size={15} /></button>
            </div>
          </footer>
        </article>
      })}
    </section>}

    {dialog && <dialog ref={dialogRef} className={`${base.dialog} ${dialog.kind === 'edit' ? styles.wideDialog : ''}`} aria-labelledby={titleId} onCancel={close} onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className={base.dialogHeader}>
        <div>
          <span className={`${base.dialogIcon} ${dialog.kind === 'delete' ? styles.dangerIcon : ''}`}>{dialog.kind === 'delete' ? <Trash2 size={21} /> : <Layers size={21} />}</span>
          <h2 id={titleId}>{dialog.kind === 'delete' ? t('Delete plan', 'លុបគម្រោង') : editing ? t('Edit plan', 'កែគម្រោង') : t('New plan or service', 'គម្រោង ឬសេវាថ្មី')}</h2>
          <p>{dialog.kind === 'delete' ? dialog.plan.name : editing ? t('Changes apply to new and existing subscribers.', 'ការផ្លាស់ប្តូរអនុវត្តចំពោះអ្នកជាវថ្មី និងចាស់។') : t('Set the price and what’s included.', 'កំណត់តម្លៃ និងអ្វីដែលរួមបញ្ចូល។')}</p>
        </div>
        <button onClick={close} aria-label={t('Close', 'បិទ')}><X size={18} /></button>
      </div>
      <div className={base.dialogBody}>
        {dialog.kind === 'edit' ? <PlanForm key={editing?.id ?? 'new'} plan={editing} styleReady={styleReady} perksReady={perksReady} templates={plans.filter(plan => plan.id !== editing?.id && featureLines(plan.features).length > 0)} onDone={close} /> : <DeleteForm plan={dialog.plan} onDone={close} />}
      </div>
    </dialog>}
  </div>
}

/** One-click publish / hide. Re-saves the plan with every field unchanged except its status. */
function PublishToggle({ plan }: { plan: Plan }) {
  const { t } = useI18n()
  const [state, submit, pending] = useActionState<FormState, FormData>(savePlatformRecord.bind(null, 'plans', plan.id), {})
  const archived = plan.status === 'archived'
  const values: Record<string, string | number> = { name: plan.name, offering_type: plan.offering_type, billing_interval: plan.billing_interval, price: plan.price, staff_limit: plan.staff_limit, table_limit: plan.table_limit, features: plan.features, status: archived ? 'active' : 'archived', card_style: plan.card_style, accent: plan.accent, perks: [...(plan.custom_colors ? [PERK_CUSTOM_COLORS] : []), ...plan.seasonal_templates.map(templatePerk)].join(',') }
  return <form action={submit} className={styles.inlineForm}>
    {Object.entries(values).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    <button className={styles.textButton} disabled={pending} aria-busy={pending} title={state.error}>
      {pending ? t('Saving…', 'កំពុងរក្សាទុក…') : archived ? t('Publish', 'ផ្សព្វផ្សាយ') : t('Hide', 'លាក់')}
    </button>
    {state.error && <span role="alert" className="sr-only">{state.error}</span>}
  </form>
}

function DeleteForm({ plan, onDone }: { plan: Plan; onDone: () => void }) {
  const { t } = useI18n()
  const [state, submit, pending] = useActionState<FormState, FormData>(deletePlan.bind(null, plan.id), {})
  const [reason, setReason] = useState('')
  useEffect(() => { if (state.success) onDone() }, [state.success, onDone])

  if (plan.subscriptions > 0) return <div className={styles.fields}>
    <p className={styles.notice}>{t(`${plan.name} has ${plan.subscriptions} subscription record${plan.subscriptions === 1 ? '' : 's'}. Deleting it would erase billing history, so it can only be hidden.`, `${plan.name} មានកំណត់ត្រាការជាវ ${plan.subscriptions}។ ការលុបវានឹងលុបប្រវត្តិវិក្កយបត្រ ដូច្នេះអាចលាក់បានតែប៉ុណ្ណោះ។`)}</p>
    <div className={styles.formActions}>
      <button type="button" className={styles.ghost} onClick={onDone}>{t('Close', 'បិទ')}</button>
      {plan.status === 'active' && <PublishToggle plan={plan} />}
    </div>
  </div>

  return <form action={submit} noValidate className={styles.form}>
    <fieldset disabled={pending} className={styles.fields}>
      <p className={styles.notice}>{t('This permanently removes the plan from the dashboard and the public Plans page. The audit log keeps a copy.', 'វាលុបគម្រោងជាអចិន្ត្រៃយ៍ពីផ្ទាំងគ្រប់គ្រង និងទំព័រគម្រោងសាធារណៈ។ កំណត់ត្រាសវនកម្មរក្សាច្បាប់ចម្លងមួយ។')}</p>
      <label className={styles.field}>
        <span className={styles.label}>{t('Reason for deleting', 'មូលហេតុនៃការលុប')}</span>
        <input name="reason" value={reason} onChange={event => setReason(event.target.value)} maxLength={200} placeholder={t('e.g. Created by mistake', 'ឧ. បង្កើតដោយច្រឡំ')} autoFocus />
      </label>
    </fieldset>
    {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
    <div className={styles.formActions}>
      <button type="button" className={styles.ghost} onClick={onDone}>{t('Cancel', 'បោះបង់')}</button>
      <button type="submit" className={`${styles.primary} ${styles.dangerFill}`} disabled={!reason.trim() || pending} aria-busy={pending}>{pending ? t('Deleting…', 'កំពុងលុប…') : t('Delete permanently', 'លុបជាអចិន្ត្រៃយ៍')}</button>
    </div>
  </form>
}
