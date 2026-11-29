'use client'

import { Check, Palette, PartyPopper } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { SEASONAL_TEMPLATES } from '@/lib/seasonal-templates'
import { PERK_CUSTOM_COLORS, templatePerk } from '@/lib/perks'
import styles from './PlatformPlans.module.css'

/*
 * "What this plan unlocks" on the shop's Guest website: custom colours, and each seasonal template
 * one by one. Templates come from lib/seasonal-templates.ts, so a new template shows up here as a
 * new checkbox without changing this form. Shops see anything not ticked as locked.
 */
export function PlanPerks({ customColors, onCustomColors, templates, onTemplates }: {
  customColors: boolean
  onCustomColors: (value: boolean) => void
  templates: string[]
  onTemplates: (value: string[]) => void
}) {
  const { t } = useI18n()
  const chosen = new Set(templates)
  const all = SEASONAL_TEMPLATES.every(template => chosen.has(template.key))
  const toggle = (key: string) => onTemplates(chosen.has(key) ? templates.filter(value => value !== key) : [...templates, key])

  return <div className={styles.field}>
    {/* One list of permission names, e.g. "custom_colors,template:christmas" (lib/perks.ts). */}
    <input type="hidden" name="perks" value={[...(customColors ? [PERK_CUSTOM_COLORS] : []), ...templates.map(templatePerk)].join(',')} />
    <span className={styles.label}>{t('What this plan unlocks', 'អ្វីដែលគម្រោងនេះបើកឱ្យប្រើ')}
      <small>{t('on the shop’s Guest website · anything not ticked is shown locked', 'លើគេហទំព័រភ្ញៀវរបស់ហាង · អ្វីដែលមិនបានធីកនឹងបង្ហាញជាជាប់សោ')}</small></span>

    <div className={styles.featureGroups}>
      <fieldset className={styles.featureGroup}>
        <legend><span><Palette size={13} aria-hidden="true" />{t('Colours', 'ពណ៌')}</span></legend>
        <label className={styles.featureItem} data-checked={customColors}>
          <input type="checkbox" checked={customColors} onChange={event => onCustomColors(event.target.checked)} className="sr-only" />
          <span className={styles.checkbox} aria-hidden="true">{customColors && <Check size={13} strokeWidth={3} />}</span>
          <span className={styles.featureText}>{t('Custom colours', 'ពណ៌ផ្ទាល់ខ្លួន')}
            <small>{t('Full access to the Colors tab: any accent and glass colour.', 'ប្រើផ្ទាំងពណ៌បានពេញលេញ៖ ពណ៌សង្កត់ និងពណ៌កញ្ចក់ណាមួយ។')}</small></span>
        </label>
      </fieldset>

      <fieldset className={styles.featureGroup}>
        <legend>
          <span><PartyPopper size={13} aria-hidden="true" />{t('Themes', 'រចនាប័ទ្ម')}<small>{chosen.size}/{SEASONAL_TEMPLATES.length}</small></span>
          <button type="button" className={styles.linkButton} onClick={() => onTemplates(all ? [] : SEASONAL_TEMPLATES.map(template => template.key))}>{all ? t('Clear', 'សម្អាត') : t('Select all', 'ជ្រើសទាំងអស់')}</button>
        </legend>
        {SEASONAL_TEMPLATES.map(template => {
          const checked = chosen.has(template.key)
          return <label key={template.key} className={styles.featureItem} data-checked={checked}>
            <input type="checkbox" checked={checked} onChange={() => toggle(template.key)} className="sr-only" />
            <span className={styles.checkbox} aria-hidden="true">{checked && <Check size={13} strokeWidth={3} />}</span>
            <span className={styles.templateDot} style={{ background: `linear-gradient(135deg, ${template.accent}, ${template.secondary})` }} aria-hidden="true" />
            <span className={styles.featureText}>{t(template.label)}<small>{t(template.detail)}</small></span>
          </label>
        })}
      </fieldset>
    </div>
  </div>
}
