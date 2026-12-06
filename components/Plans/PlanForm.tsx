'use client'

import { useActionState, useEffect, useState, type CSSProperties } from 'react'
import { Boxes, Check, Minus, Plus, Sparkles } from 'lucide-react'
import { savePlatformRecord } from '@/app/platform/actions'
import { useI18n } from '@/components/LanguageProvider'
import type { FormState } from '@/lib/platform-schema'
import { ACCENTS, CARD_STYLES, DEFAULT_ACCENT, accentHex, formatPlanPrice, featureLines, setFeatureLine, THEMES_FEATURE, toAccent, type Accent, type CardStyle, type Plan } from './plan-format'
import { FeaturePicker } from './FeaturePicker'
import { PlanPerks } from './PlanPerks'
import styles from './PlatformPlans.module.css'

/*
 * Create / edit form for a plan or add-on. Posts the same fields as the generic platform form
 * (savePlatformRecord validates everything again on the server), but with controls that fit each
 * field: type cards, frequency pills, a $ price field, steppers for allowances, and a publish switch.
 */

const INTERVALS = ['monthly', 'yearly', 'one_time'] as const

export function PlanForm({ plan, templates, styleReady, perksReady, onDone }: { plan?: Plan; templates: Plan[]; styleReady: boolean; perksReady: boolean; onDone: () => void }) {
  const { t, lang } = useI18n()
  const [state, submit, pending] = useActionState<FormState, FormData>(savePlatformRecord.bind(null, 'plans', plan?.id ?? null), {})
  const [name, setName] = useState(plan?.name ?? '')
  const [type, setType] = useState<'system' | 'addon'>(plan?.offering_type ?? 'system')
  const [interval, setBillingInterval] = useState<string>(plan?.billing_interval ?? 'monthly')
  const [price, setPrice] = useState(plan ? String(plan.price) : '')
  const [tables, setTables] = useState(plan?.table_limit ?? 10)
  const [staff, setStaff] = useState(plan?.staff_limit ?? 3)
  const [features, setFeatures] = useState(plan?.features ?? '')
  const [published, setPublished] = useState(plan ? plan.status === 'active' : true)
  const [cardStyle, setCardStyle] = useState<CardStyle>(plan?.card_style ?? 'standard')
  const [accent, setAccent] = useState<Accent>(toAccent(plan?.accent))
  const [customColors, setCustomColors] = useState(plan?.custom_colors ?? false)
  const [seasonalTemplates, setSeasonalTemplates] = useState<string[]>(plan?.seasonal_templates ?? [])

  useEffect(() => { if (state.success) onDone() }, [state.success, onDone])

  // System plans are billed monthly or yearly, never once (the server enforces this too).
  const effectiveInterval = type === 'system' && interval === 'one_time' ? 'monthly' : interval
  const priceNumber = Number(price)
  const priceValid = price.trim() !== '' && Number.isFinite(priceNumber) && priceNumber >= 0 && priceNumber <= 1_000_000
  // A yearly system plan is priced against the monthly plan with the same tables and staff.
  const monthlyMatch = type === 'system' && effectiveInterval === 'yearly'
    ? templates.find(other => other.id !== plan?.id && other.offering_type === 'system' && other.billing_interval === 'monthly' && other.table_limit === tables && other.staff_limit === staff && other.price > 0) ?? null
    : null
  const twelveMonths = monthlyMatch ? Math.round(monthlyMatch.price * 12 * 100) / 100 : 0
  const saving = monthlyMatch && priceValid && priceNumber > 0 ? Math.round((1 - priceNumber / twelveMonths) * 100) : null
  const money = (value: number) => value.toFixed(2).replace(/\.00$/, '')
  // On system plans the festival-themes line follows the Themes permissions, so the two can't disagree.
  const themesLinked = type === 'system' && perksReady
  const savedFeatures = themesLinked ? setFeatureLine(features, THEMES_FEATURE, seasonalTemplates.length > 0) : features
  const featureList = featureLines(savedFeatures)
  const ready = name.trim() !== '' && priceValid

  const intervalLabel = (value: string) => value === 'monthly' ? t('Monthly', 'ប្រចាំខែ') : value === 'yearly' ? t('Yearly', 'ប្រចាំឆ្នាំ') : t('One time', 'ម្តង')

  return <form action={submit} noValidate className={styles.form}>
    <input type="hidden" name="offering_type" value={type} />
    <input type="hidden" name="billing_interval" value={effectiveInterval} />
    <input type="hidden" name="status" value={published ? 'active' : 'archived'} />
    {/* Add-ons have no allowances; the server still expects a positive number. */}
    {type === 'addon' && <><input type="hidden" name="staff_limit" value="1" /><input type="hidden" name="table_limit" value="1" /></>}

    <fieldset disabled={pending} className={styles.fields}>
      <div className={styles.field}>
        <span className={styles.label}>{t('What are you offering?', 'អ្នកកំពុងផ្តល់អ្វី?')}</span>
        <div className={styles.typeCards} role="radiogroup" aria-label={t('Offer type', 'ប្រភេទការផ្តល់ជូន')}>
          {([
            { value: 'system', icon: Boxes, title: t('System plan', 'គម្រោងប្រព័ន្ធ'), hint: t('The full ordering system, billed monthly or yearly', 'ប្រព័ន្ធកុម្ម៉ង់ពេញលេញ បង់ប្រចាំខែ ឬប្រចាំឆ្នាំ') },
            { value: 'addon', icon: Sparkles, title: t('Add-on service', 'សេវាបន្ថែម'), hint: t('Setup, maintenance or support', 'ការរៀបចំ ការថែទាំ ឬជំនួយ') },
          ] as const).map(option => {
            const Icon = option.icon
            return <button key={option.value} type="button" role="radio" aria-checked={type === option.value} onClick={() => setType(option.value)} className={styles.typeCard}>
              <Icon size={18} aria-hidden="true" /><strong>{option.title}</strong><small>{option.hint}</small>
              {type === option.value && <Check size={15} className={styles.typeCheck} aria-hidden="true" />}
            </button>
          })}
        </div>
      </div>

      <label className={styles.field}>
        <span className={styles.label}>{type === 'system' ? t('Plan name', 'ឈ្មោះគម្រោង') : t('Service name', 'ឈ្មោះសេវាកម្ម')}</span>
        <input name="name" value={name} onChange={event => setName(event.target.value)} maxLength={200} autoComplete="off"
          placeholder={type === 'system' ? t('e.g. Standard', 'ឧ. ស្តង់ដារ') : t('e.g. Menu photo shoot', 'ឧ. ថតរូបមុខម្ហូប')} />
      </label>

      <div className={styles.field}>
        <span className={styles.label}>{t('Payment frequency', 'ភាពញឹកញាប់នៃការទូទាត់')}</span>
        <div className={styles.pills} role="radiogroup" aria-label={t('Payment frequency', 'ភាពញឹកញាប់នៃការទូទាត់')}>
          {INTERVALS.map(value => <button key={value} type="button" role="radio" aria-checked={effectiveInterval === value}
            disabled={type === 'system' && value === 'one_time'} onClick={() => setBillingInterval(value)}>{intervalLabel(value)}</button>)}
        </div>
        {type === 'system' && <small className={styles.hint}>{effectiveInterval === 'yearly'
          ? t('Paid once a year for 12 months. Give it the same tables and staff as a monthly plan, and owners see the saving.', 'បង់ម្តងក្នុងមួយឆ្នាំ សម្រាប់ ១២ ខែ។ ផ្តល់តុ និងបុគ្គលិកដូចគម្រោងប្រចាំខែមួយ ហើយម្ចាស់ហាងនឹងឃើញការសន្សំ។')
          : t('System plans are paid monthly or yearly.', 'គម្រោងប្រព័ន្ធបង់ប្រចាំខែ ឬប្រចាំឆ្នាំ។')}</small>}
      </div>

      <label className={styles.field}>
        <span className={styles.label}>{t('Price', 'តម្លៃ')}</span>
        <span className={styles.money}>
          <span aria-hidden="true">$</span>
          <input name="price" inputMode="decimal" value={price} onChange={event => setPrice(event.target.value.replace(/[^\d.]/g, ''))} placeholder="0.00" aria-invalid={price !== '' && !priceValid} />
          <span className={styles.per}>{effectiveInterval === 'monthly' ? t('/ month', '/ ខែ') : effectiveInterval === 'yearly' ? t('/ year', '/ ឆ្នាំ') : t('once', 'ម្តង')}</span>
        </span>
        {price !== '' && !priceValid && <small className={styles.error}>{t('Enter a price from 0 to 1,000,000.', 'សូមបញ្ចូលតម្លៃពី 0 ដល់ 1,000,000។')}</small>}
      </label>

      {type === 'system' && effectiveInterval === 'yearly' && <div className={styles.field} aria-live="polite">
        <span className={styles.label}>{t('Yearly discount', 'បញ្ចុះតម្លៃប្រចាំឆ្នាំ')}</span>
        {monthlyMatch ? <>
          <small className={styles.hint}>{t(`Compared with ${monthlyMatch.name}: 12 × $${money(monthlyMatch.price)} = $${money(twelveMonths)} a year.`, `ធៀបនឹង ${monthlyMatch.name}៖ ១២ × $${money(monthlyMatch.price)} = $${money(twelveMonths)} ក្នុងមួយឆ្នាំ។`)}
            {' '}{saving === null ? '' : saving >= 1
              ? t(`This price saves ${saving}% ($${money(twelveMonths - priceNumber)}).`, `តម្លៃនេះសន្សំ ${saving}% ($${money(twelveMonths - priceNumber)})។`)
              : t('This price gives no discount.', 'តម្លៃនេះមិនមានការបញ្ចុះតម្លៃទេ។')}</small>
          <div className={styles.pills} role="group" aria-label={t('Quick yearly prices', 'តម្លៃប្រចាំឆ្នាំរហ័ស')}>
            {[1, 2].map(free => <button key={free} type="button" onClick={() => setPrice(money(monthlyMatch.price * (12 - free)))}>
              {t(`${free} month${free > 1 ? 's' : ''} free ($${money(monthlyMatch.price * (12 - free))})`, `ឥតគិតថ្លៃ ${free} ខែ ($${money(monthlyMatch.price * (12 - free))})`)}</button>)}
          </div>
        </> : <small className={styles.hint}>{t(`No monthly plan has ${tables} tables and ${staff} staff, so owners won’t see a saving badge. Match a monthly plan’s limits to show one.`, `គ្មានគម្រោងប្រចាំខែណាមានតុ ${tables} និងបុគ្គលិក ${staff} ទេ ដូច្នេះម្ចាស់ហាងនឹងមិនឃើញស្លាកសន្សំ។ សូមកំណត់ដែនកំណត់ដូចគម្រោងប្រចាំខែមួយ ដើម្បីបង្ហាញវា។`)}</small>}
      </div>}

      {type === 'system' && <div className={styles.twoCols}>
        <Stepper name="table_limit" label={t('Tables', 'តុ')} value={tables} onChange={setTables} />
        <Stepper name="staff_limit" label={t('Staff accounts', 'គណនីបុគ្គលិក')} value={staff} onChange={setStaff} />
      </div>}

      <input type="hidden" name="features" value={savedFeatures} />
      <FeaturePicker value={features} onChange={setFeatures} templates={templates} linked={themesLinked ? [THEMES_FEATURE] : []} />

      {type === 'system' && (perksReady ? <PlanPerks customColors={customColors} onCustomColors={setCustomColors} templates={seasonalTemplates} onTemplates={setSeasonalTemplates} />
        : <p className={styles.notice}>{t('Plan permissions (custom colours, themes) are available after the database update (database/PLAN-PERKS-SETUP.sql). Until then every shop can use them.', 'សិទ្ធិគម្រោង (ពណ៌ផ្ទាល់ខ្លួន រចនាប័ទ្ម) អាចប្រើបានបន្ទាប់ពីធ្វើបច្ចុប្បន្នភាពមូលដ្ឋានទិន្នន័យ (database/PLAN-PERKS-SETUP.sql)។ រហូតដល់ពេលនោះ ហាងទាំងអស់អាចប្រើវាបាន។')}</p>)}

      {styleReady ? <div className={styles.field}>
        <input type="hidden" name="card_style" value={cardStyle} />
        <input type="hidden" name="accent" value={accent} />
        <span className={styles.label}>{t('Card look on the Plans page', 'រូបរាងកាតលើទំព័រគម្រោង')}</span>
        <div className={styles.styleCards} role="radiogroup" aria-label={t('Card style', 'រចនាប័ទ្មកាត')}>
          {CARD_STYLES.map(option => <button key={option.value} type="button" role="radio" aria-checked={cardStyle === option.value} onClick={() => setCardStyle(option.value)}
            className={styles.styleCard} data-style={option.value} style={{ '--accent': accentHex(accent) } as CSSProperties}>
            {/* Miniature of the public card in this style */}
            <span className={styles.miniCard} aria-hidden="true">{option.value === 'popular' && <i className={styles.miniBadge} />}<b /><em /><u /><u /></span>
            <strong>{lang === 'km' ? option.km : option.en}</strong>
            <small>{lang === 'km' ? option.hint.km : option.hint.en}</small>
          </button>)}
        </div>
        <div className={styles.swatches} role="radiogroup" aria-label={t('Card colour', 'ពណ៌កាត')}>
          {ACCENTS.map(option => <button key={option.value} type="button" role="radio" aria-checked={accent === option.value} onClick={() => setAccent(option.value)}
            className={styles.swatch} style={{ '--swatch': option.value } as CSSProperties} title={lang === 'km' ? option.km : option.en} aria-label={lang === 'km' ? option.km : option.en}>
            {accent === option.value && <Check size={14} strokeWidth={3} aria-hidden="true" />}
          </button>)}
          {/* Any other colour: the system colour picker, shown as one more swatch. */}
          <label className={styles.customSwatch} data-active={!ACCENTS.some(option => option.value === accent)}
            style={{ '--swatch': accent } as CSSProperties} title={t('Custom colour', 'ពណ៌ផ្ទាល់ខ្លួន')}>
            <input type="color" value={accent} onChange={event => setAccent(event.target.value.toLowerCase())} aria-label={t('Custom colour', 'ពណ៌ផ្ទាល់ខ្លួន')} />
            {ACCENTS.some(option => option.value === accent) ? <Plus size={16} aria-hidden="true" /> : <Check size={14} strokeWidth={3} aria-hidden="true" />}
          </label>
          {!ACCENTS.some(option => option.value === accent) && <span className={styles.hexLabel}>{accent.toUpperCase()}</span>}
        </div>
      </div> : <p className={styles.notice}>{t('Card styles and colours are available after the database update (database/PLAN-STYLE-SETUP.sql).', 'រចនាប័ទ្ម និងពណ៌កាតអាចប្រើបានបន្ទាប់ពីធ្វើបច្ចុប្បន្នភាពមូលដ្ឋានទិន្នន័យ (database/PLAN-STYLE-SETUP.sql)។')}</p>}

      <label className={styles.switchRow}>
        <span><strong>{t('Show on public Plans page', 'បង្ហាញលើទំព័រគម្រោងសាធារណៈ')}</strong><small>{published ? t('Visitors can see and choose it.', 'ភ្ញៀវអាចមើល និងជ្រើសរើសវា។') : t('Hidden draft or retired offer.', 'សេចក្តីព្រាង ឬការផ្តល់ជូនដែលបានលាក់។')}</small></span>
        <input type="checkbox" role="switch" checked={published} onChange={event => setPublished(event.target.checked)} className={styles.switch} />
      </label>

      {/* Live summary of what will be saved */}
      <div className={styles.preview} aria-live="polite" data-style={styleReady ? cardStyle : 'standard'} style={{ '--accent': accentHex(styleReady ? accent : DEFAULT_ACCENT) } as CSSProperties}>
        {styleReady && cardStyle === 'popular' && <span className={styles.ribbon}>{t('Most popular', 'ពេញនិយមបំផុត')}</span>}
        <span>{name.trim() || t('Untitled', 'គ្មានឈ្មោះ')}</span>
        <strong>{priceValid ? formatPlanPrice(priceNumber, effectiveInterval, lang) : '—'}</strong>
        <small>{[type === 'system' && t(`${tables} tables · ${staff} staff`, `តុ ${tables} · បុគ្គលិក ${staff}`), featureList.length > 0 && t(`${featureList.length} features`, `មុខងារ ${featureList.length}`)].filter(Boolean).join(' · ') || t('Add what’s included', 'បន្ថែមអ្វីដែលរួមបញ្ចូល')}</small>
      </div>
    </fieldset>

    {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
    <div className={styles.formActions}>
      <button type="button" className={styles.ghost} onClick={onDone}>{t('Cancel', 'បោះបង់')}</button>
      <button type="submit" className={styles.primary} disabled={!ready || pending} aria-busy={pending}>
        {pending ? t('Saving…', 'កំពុងរក្សាទុក…') : plan ? t('Save changes', 'រក្សាទុកការផ្លាស់ប្តូរ') : type === 'system' ? t('Create plan', 'បង្កើតគម្រោង') : t('Create service', 'បង្កើតសេវាកម្ម')}
      </button>
    </div>
  </form>
}

function Stepper({ name, label, value, onChange }: { name: string; label: string; value: number; onChange: (value: number) => void }) {
  const { t } = useI18n()
  const set = (next: number) => onChange(Math.min(9999, Math.max(1, Math.round(next) || 1)))
  return <div className={styles.field}>
    <span className={styles.label}>{label}</span>
    <div className={styles.stepper}>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= 1} aria-label={t(`Fewer ${label.toLowerCase()}`, `បន្ថយ${label}`)}><Minus size={15} /></button>
      <input name={name} inputMode="numeric" value={value} onChange={event => set(Number(event.target.value.replace(/\D/g, '')))} aria-label={label} />
      <button type="button" onClick={() => set(value + 1)} aria-label={t(`More ${label.toLowerCase()}`, `បន្ថែម${label}`)}><Plus size={15} /></button>
    </div>
  </div>
}
