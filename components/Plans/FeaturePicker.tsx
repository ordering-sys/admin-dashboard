'use client'

import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { Select } from '@/components/Select'
import { CATALOG_FEATURES, FEATURE_GROUPS, featureLines, type Plan } from './plan-format'
import styles from './PlatformPlans.module.css'

/*
 * "What's included" as a checklist of the system's real features, so the owner sees at a glance what
 * a plan has and lacks. Lines that aren't in the catalog (taglines like "For small cafés…" or
 * "Everything in Starter") are kept as custom lines, listed first, so the public card reads naturally.
 * The value is the same newline-separated text the public Plans page already reads.
 */
/** `linked` lines are set elsewhere in the form (e.g. by the Themes permissions) and are not shown as checkboxes here. */
export function FeaturePicker({ value, onChange, templates, linked = [] }: { value: string; onChange: (value: string) => void; templates: Plan[]; linked?: string[] }) {
  const { t, lang } = useI18n()
  const [draft, setDraft] = useState('')
  const lines = featureLines(value)
  const chosen = new Set(lines)
  const custom = lines.filter(line => !CATALOG_FEATURES.includes(line))
  const pickable = CATALOG_FEATURES.filter(feature => !linked.includes(feature))
  const included = pickable.filter(feature => chosen.has(feature)).length
  const groups = FEATURE_GROUPS.map(group => ({ ...group, items: group.items.filter(item => !linked.includes(item.en)) })).filter(group => group.items.length > 0)

  // Custom lines first (in their order), then ticked catalog features in catalog order.
  const save = (customLines: string[], catalog: Set<string>) =>
    onChange([...customLines, ...CATALOG_FEATURES.filter(feature => catalog.has(feature))].join('\n'))
  const catalogSet = () => new Set(lines.filter(line => CATALOG_FEATURES.includes(line)))

  function toggle(feature: string) {
    const next = catalogSet()
    if (next.has(feature)) next.delete(feature)
    else next.add(feature)
    save(custom, next)
  }

  function toggleGroup(items: readonly { en: string }[], on: boolean) {
    const next = catalogSet()
    for (const item of items) if (on) next.add(item.en); else next.delete(item.en)
    save(custom, next)
  }

  function addCustom() {
    const line = draft.trim().slice(0, 200)
    if (!line || chosen.has(line)) { setDraft(''); return }
    if (CATALOG_FEATURES.includes(line)) toggle(line)
    else save([...custom, line], catalogSet())
    setDraft('')
  }

  return <div className={styles.field}>
    <div className={styles.featureHead}>
      <span className={styles.label}>{t('What’s included', 'អ្វីដែលរួមបញ្ចូល')}
        <small>{t(`${included} of ${pickable.length} system features`, `មុខងារប្រព័ន្ធ ${included} ក្នុងចំណោម ${pickable.length}`)}</small></span>
      {templates.length > 0 && <div className={styles.copyFrom}>
        <Select label={t('Copy features from another plan', 'ចម្លងមុខងារពីគម្រោងផ្សេង')} value={null} align="right"
          placeholder={t('Copy from plan…', 'ចម្លងពីគម្រោង…')}
          options={templates.map(plan => ({ value: plan.id, label: plan.name, detail: t(`${featureLines(plan.features).length} items`, `${featureLines(plan.features).length} ធាតុ`) }))}
          onChange={id => { const source = templates.find(plan => plan.id === id); if (source) onChange(featureLines(source.features).join('\n')) }} />
      </div>}
    </div>
    <p className={styles.hint}>{t('Ticked items appear on the public Plans page in English, in this order.', 'ធាតុដែលបានធីកបង្ហាញលើទំព័រគម្រោងសាធារណៈជាភាសាអង់គ្លេស តាមលំដាប់នេះ។')}</p>
    {linked.length > 0 && <p className={styles.hint}>{t('Festival website themes are listed automatically when you tick any theme under “What this plan unlocks”.', 'រចនាប័ទ្មគេហទំព័របុណ្យត្រូវបានរាយបញ្ជីដោយស្វ័យប្រវត្តិ នៅពេលអ្នកធីករចនាប័ទ្មណាមួយក្រោម “អ្វីដែលគម្រោងនេះបើកឱ្យប្រើ”។')}</p>}

    <div className={styles.featureGroups}>
      {groups.map(group => {
        const on = group.items.filter(item => chosen.has(item.en)).length
        const all = on === group.items.length
        return <fieldset key={group.key} className={styles.featureGroup}>
          <legend>
            <span>{lang === 'km' ? group.km : group.en}<small>{on}/{group.items.length}</small></span>
            <button type="button" className={styles.linkButton} onClick={() => toggleGroup(group.items, !all)}>{all ? t('Clear', 'សម្អាត') : t('Select all', 'ជ្រើសទាំងអស់')}</button>
          </legend>
          {group.items.map(item => {
            const checked = chosen.has(item.en)
            return <label key={item.en} className={styles.featureItem} data-checked={checked}>
              <input type="checkbox" checked={checked} onChange={() => toggle(item.en)} className="sr-only" />
              <span className={styles.checkbox} aria-hidden="true">{checked && <Check size={13} strokeWidth={3} />}</span>
              <span className={styles.featureText}>{lang === 'km' ? item.km : item.en}{lang === 'km' && <small>{item.en}</small>}</span>
            </label>
          })}
        </fieldset>
      })}

      <fieldset className={styles.featureGroup}>
        <legend><span>{t('Custom lines', 'បន្ទាត់ផ្ទាល់ខ្លួន')}<small>{custom.length}</small></span></legend>
        {custom.map((line, index) => <div key={line} className={styles.customItem}>
          <span>{line}</span>
          <button type="button" onClick={() => save(custom.filter((_, i) => i !== index), catalogSet())} aria-label={t(`Remove "${line}"`, `ដក "${line}"`)}><X size={14} /></button>
        </div>)}
        <div className={styles.customAdd}>
          <input value={draft} maxLength={200} onChange={event => setDraft(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addCustom() } }}
            placeholder={t('e.g. For small cafés and street-side shops', 'ឧ. For small cafés and street-side shops')} aria-label={t('Add a custom line', 'បន្ថែមបន្ទាត់ផ្ទាល់ខ្លួន')} />
          <button type="button" onClick={addCustom} disabled={!draft.trim()} aria-label={t('Add line', 'បន្ថែមបន្ទាត់')}><Plus size={16} /></button>
        </div>
        <small className={styles.hint}>{t('Use for a short tagline or “Everything in Starter”. Shown first.', 'ប្រើសម្រាប់ឃ្លាខ្លី ឬ “Everything in Starter”។ បង្ហាញមុនគេ។')}</small>
      </fieldset>
    </div>
  </div>
}
