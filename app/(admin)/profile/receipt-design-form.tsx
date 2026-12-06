'use client'

import { useActionState, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, ImagePlus, LoaderCircle, Printer, RotateCcw, Save, Trash2 } from 'lucide-react'
import { updateReceiptDesign, type ProfileState } from './actions'
import { useI18n } from '@/components/LanguageProvider'
import { notify } from '@/components/Toast'
import { openPrintWindow } from '@/lib/print-window'
import { cambodiaDate, formatCambodiaTime, formatDate } from '@/lib/calendar'
import { MAX_MENU_IMAGE_BYTES, MENU_IMAGE_TYPES } from '@/lib/menu-image'
import type { Bilingual } from '@/lib/i18n'
import {
  RECEIPT_FOOTER_MAX_LINES, RECEIPT_LIMITS, receiptLabelLang, renderReceiptHtml, sampleReceiptOrder,
  type ReceiptLanguage, type ReceiptPaper, type ReceiptSettings, type ReceiptStyle,
} from '@/lib/receipt'

const INITIAL: ProfileState = { message: '', success: false }
// A fixed sample time keeps the server and browser preview identical (no hydration mismatch).
const SAMPLE_TIME = '2026-12-04T10:37:00Z'

const inputClass =
  'w-full rounded-xl border border-(--bg-border) bg-(--bg-surface) px-3.5 py-2.5 text-sm text-(--text-primary) transition-[border-color,box-shadow] duration-150 placeholder:text-(--text-secondary)/70 focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]'

const styleOptions: { id: ReceiptStyle; name: Bilingual; hint: Bilingual }[] = [
  { id: 'classic', name: { en: 'Classic', km: 'បុរាណ' }, hint: { en: 'Typewriter type, item columns, boxed total', km: 'អក្សរម៉ាស៊ីនអង្គុលីលេខ ជួរឈរមុខម្ហូប សរុបក្នុងប្រអប់' } },
  { id: 'modern', name: { en: 'Modern', km: 'ទំនើប' }, hint: { en: 'Clean type, bold black total bar', km: 'អក្សរស្អាត របារសរុបពណ៌ខ្មៅដិត' } },
  { id: 'minimal', name: { en: 'Minimal', km: 'សាមញ្ញ' }, hint: { en: 'Small and compact, saves paper', km: 'តូច និងបង្រួម សន្សំក្រដាស' } },
]
const paperOptions: { id: ReceiptPaper; name: Bilingual }[] = [
  { id: '80', name: { en: '80 mm', km: '80 mm' } },
  { id: '58', name: { en: '58 mm', km: '58 mm' } },
]
const languageOptions: { id: ReceiptLanguage; name: Bilingual }[] = [
  { id: 'auto', name: { en: 'Staff language', km: 'តាមភាសាបុគ្គលិក' } },
  { id: 'en', name: { en: 'English', km: 'អង់គ្លេស' } },
  { id: 'km', name: { en: 'Khmer', km: 'ខ្មែរ' } },
  { id: 'both', name: { en: 'Both', km: 'ទាំងពីរ' } },
]

type Props = Readonly<{
  initial: ReceiptSettings
  /** Phone and address from the guest website, used when the owner resets the design. */
  defaults: ReceiptSettings
  shopName: string
  logoUrl: string | null
  qrUrl: string | null
}>

export function ReceiptDesignForm({ initial, defaults, shopName, logoUrl, qrUrl }: Props) {
  const { lang, t } = useI18n()
  const [state, dispatch, pending] = useActionState(updateReceiptDesign, INITIAL)
  const [settings, setSettings] = useState(initial)
  const [savedSettings, setSavedSettings] = useState(initial)
  const [pickedLogo, setPickedLogo] = useState<string | null>(null)
  const [removeLogo, setRemoveLogo] = useState(false)
  const [previewHeight, setPreviewHeight] = useState(640)
  const fileRef = useRef<HTMLInputElement>(null)

  // After a successful save the page re-renders with the stored values; start from those
  // (adjusting state during render instead of in an effect).
  const [seenState, setSeenState] = useState(state)
  if (seenState !== state) {
    setSeenState(state)
    if (state.success) {
      setSavedSettings(settings)
      setPickedLogo(null)
      setRemoveLogo(false)
    }
  }
  const [seenInitial, setSeenInitial] = useState(initial)
  if (seenInitial !== initial) {
    setSeenInitial(initial)
    setSettings(initial)
    setSavedSettings(initial)
  }

  const set = <K extends keyof ReceiptSettings>(key: K, value: ReceiptSettings[K]) =>
    setSettings(current => ({ ...current, [key]: value }))

  const logoSrc = removeLogo ? null : pickedLogo ?? logoUrl
  const dirty = JSON.stringify(settings) !== JSON.stringify(savedSettings) || pickedLogo !== null || removeLogo

  const html = useMemo(() => {
    const labelLang = receiptLabelLang(settings.language, lang)
    const dateLang = labelLang === 'km' ? 'km' : 'en'
    return renderReceiptHtml({
      order: sampleReceiptOrder(),
      settings,
      lang: labelLang,
      shopName,
      dateText: formatDate(cambodiaDate(SAMPLE_TIME), dateLang, { withYear: true }),
      timeText: formatCambodiaTime(SAMPLE_TIME, dateLang),
      logoSrc,
      qrSrc: qrUrl,
    })
  }, [settings, lang, shopName, logoSrc, qrUrl])

  function pickLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.setCustomValidity('')
    setPickedLogo(null)
    if (!file) return
    if (!MENU_IMAGE_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_MENU_IMAGE_BYTES) {
      input.setCustomValidity(t('Choose a JPEG, PNG or WebP image up to 3 MB.', 'សូមជ្រើសរើសរូបភាព JPEG, PNG ឬ WebP មិនលើសពី 3 MB។'))
      input.reportValidity()
      input.value = ''
      return
    }
    // A data URL (not a blob: URL) so the sandboxed preview frame can show it.
    const reader = new FileReader()
    reader.onload = () => { if (typeof reader.result === 'string') { setPickedLogo(reader.result); setRemoveLogo(false) } }
    reader.readAsDataURL(file)
  }

  function clearLogo() {
    if (fileRef.current) fileRef.current.value = ''
    setPickedLogo(null)
    setRemoveLogo(Boolean(logoUrl))
  }

  function printTest() {
    if (!openPrintWindow(html, 'width=420,height=760')) {
      notify('error', t('Allow pop-ups in your browser to print a test receipt.', 'សូមអនុញ្ញាតផ្ទាំងលោត (pop-up) ក្នុងកម្មវិធីរុករក ដើម្បីបោះពុម្ពវិក្កយបត្រសាកល្បង។'))
    }
  }

  const footerLines = settings.footer.split('\n').length

  return <form action={dispatch} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] xl:gap-8">
    <input type="hidden" name="settings" value={JSON.stringify(settings)} />
    <input type="hidden" name="remove_logo" value={removeLogo ? '1' : ''} />

    <div className="min-w-0 space-y-7">
      <Group title={t('Look', 'រូបរាង')}>
        <fieldset>
          <legend className="mb-2 text-xs font-semibold">{t('Style', 'រចនាប័ទ្ម')}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {styleOptions.map(option => <label key={option.id} className="relative flex cursor-pointer flex-col gap-1 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-3.5 transition-colors hover:bg-(--bg-elevated) has-checked:border-(--primary) has-checked:bg-(--primary-glow) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--primary)">
              <input type="radio" name="receipt-style" value={option.id} checked={settings.style === option.id} onChange={() => set('style', option.id)} className="sr-only" />
              <span className="text-sm font-semibold">{t(option.name)}</span>
              <span className="text-[11px] leading-snug text-(--text-secondary)">{t(option.hint)}</span>
            </label>)}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
          <Segmented legend={t('Paper width', 'ទទឹងក្រដាស')} name="receipt-paper" options={paperOptions} value={settings.paper} onChange={value => set('paper', value)} />
          <Segmented legend={t('Receipt language', 'ភាសាវិក្កយបត្រ')} name="receipt-language" options={languageOptions} value={settings.language} onChange={value => set('language', value)} />
        </div>
      </Group>

      <Group title={t('Header', 'ក្បាលវិក្កយបត្រ')}>
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-(--bg-border) bg-white">
            {logoSrc
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={logoSrc} alt={t('Receipt logo', 'ឡូហ្គោវិក្កយបត្រ')} className="size-full object-contain grayscale" />
              : <ImagePlus size={22} className="text-zinc-400" aria-hidden="true" />}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <label className="block text-xs font-semibold">
              {t('Logo', 'ឡូហ្គោ')}
              <input ref={fileRef} name="logo_file" type="file" accept={MENU_IMAGE_TYPES.join(',')} disabled={pending} onChange={pickLogo} className="mt-1.5 block w-full min-w-0 text-xs file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-(--bg-elevated) file:px-3 file:py-2 file:font-semibold file:text-(--text-primary)" />
            </label>
            <p className="text-[11px] text-(--text-secondary)">{t('JPEG, PNG or WebP up to 3 MB. Prints in black and white.', 'JPEG, PNG ឬ WebP មិនលើសពី 3 MB។ បោះពុម្ពជាសខ្មៅ។')}</p>
            {logoSrc && <button type="button" onClick={clearLogo} disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg border border-(--bg-border) px-2.5 py-1.5 text-xs font-medium text-(--text-secondary) transition-colors hover:text-(--danger)"><Trash2 size={12} aria-hidden="true" />{t('Remove logo', 'ដកឡូហ្គោចេញ')}</button>}
          </div>
        </div>
        <Toggle label={t('Print the logo', 'បោះពុម្ពឡូហ្គោ')} checked={settings.showLogo} onChange={value => set('showLogo', value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Name on receipt', 'ឈ្មោះលើវិក្កយបត្រ')} hint={t('Leave empty to use your shop name.', 'ទុកទទេ ដើម្បីប្រើឈ្មោះហាងរបស់អ្នក។')}>
            <input value={settings.title} onChange={e => set('title', e.target.value)} maxLength={RECEIPT_LIMITS.title} placeholder={shopName} className={inputClass} />
          </Field>
          <Field label={t('Tagline', 'ឃ្លាស្លាក')}>
            <input value={settings.tagline} onChange={e => set('tagline', e.target.value)} maxLength={RECEIPT_LIMITS.tagline} placeholder={t('Fresh coffee, every day', 'កាហ្វេស្រស់ រាល់ថ្ងៃ')} className={inputClass} />
          </Field>
          <Field label={t('Phone', 'លេខទូរស័ព្ទ')}>
            <input type="tel" value={settings.phone} onChange={e => set('phone', e.target.value)} maxLength={RECEIPT_LIMITS.phone} placeholder="012 345 678" className={inputClass} />
          </Field>
          <Field label={t('Address', 'អាសយដ្ឋាន')}>
            <textarea rows={2} value={settings.address} onChange={e => set('address', e.target.value)} maxLength={RECEIPT_LIMITS.address} className={`${inputClass} resize-none`} />
          </Field>
        </div>
      </Group>

      <Group title={t('Items', 'មុខម្ហូប')}>
        <Toggle label={t('Show item names in both languages', 'បង្ហាញឈ្មោះមុខម្ហូបជាពីរភាសា')} checked={settings.showBothNames} onChange={value => set('showBothNames', value)} />
        <Toggle label={t('Show sugar level and guest notes', 'បង្ហាញកម្រិតស្ករ និងកំណត់ចំណាំភ្ញៀវ')} checked={settings.showNotes} onChange={value => set('showNotes', value)} />
      </Group>

      <Group title={t('Footer', 'ផ្នែកខាងក្រោម')}>
        <Field label={t('Message', 'សារ')} hint={t(`Up to ${RECEIPT_FOOTER_MAX_LINES} lines. Write it in any language.`, `មិនលើសពី ${RECEIPT_FOOTER_MAX_LINES} បន្ទាត់។ សរសេរជាភាសាណាក៏បាន។`)} counter={`${footerLines}/${RECEIPT_FOOTER_MAX_LINES}`}>
          <textarea rows={3} value={settings.footer} onChange={e => set('footer', e.target.value.split('\n').slice(0, RECEIPT_FOOTER_MAX_LINES).join('\n'))} maxLength={RECEIPT_LIMITS.footer} className={`${inputClass} resize-none`} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Wi-Fi line', 'បន្ទាត់ Wi-Fi')} hint={t('Printed for every guest. Leave empty to hide.', 'បោះពុម្ពសម្រាប់ភ្ញៀវគ្រប់គ្នា។ ទុកទទេ ដើម្បីលាក់។')}>
            <input value={settings.wifi} onChange={e => set('wifi', e.target.value)} maxLength={RECEIPT_LIMITS.wifi} placeholder={t('MyCafe · pass: coffee123', 'MyCafe · ពាក្យសម្ងាត់: coffee123')} className={inputClass} />
          </Field>
          <Field label={t('Social media', 'បណ្តាញសង្គម')}>
            <input value={settings.social} onChange={e => set('social', e.target.value)} maxLength={RECEIPT_LIMITS.social} placeholder="Facebook: MyCafe" className={inputClass} />
          </Field>
        </div>
        <Toggle label={t('Print a barcode of the receipt number', 'បោះពុម្ពបាកូដលេខវិក្កយបត្រ')} checked={settings.showBarcode} onChange={value => set('showBarcode', value)} />
        <Toggle
          label={t('Print the payment QR code', 'បោះពុម្ពកូដ QR ទូទាត់')}
          hint={qrUrl ? undefined : t('No QR code yet. Add one in “Payment QR code” below.', 'មិនទាន់មានកូដ QR ទេ។ សូមបន្ថែមនៅក្នុង “កូដ QR ទូទាត់” ខាងក្រោម។')}
          checked={settings.showQr}
          onChange={value => set('showQr', value)}
        />
        {settings.showQr && <Field label={t('QR caption', 'ចំណងជើង QR')} hint={t('Leave empty for “Scan to pay”.', 'ទុកទទេ សម្រាប់ “ស្កេនដើម្បីទូទាត់”។')}>
          <input value={settings.qrCaption} onChange={e => set('qrCaption', e.target.value)} maxLength={RECEIPT_LIMITS.qrCaption} placeholder={t('Scan to pay', 'ស្កេនដើម្បីទូទាត់')} className={inputClass} />
        </Field>}
      </Group>

      {state.message && !dirty && <p role="alert" className={`flex items-start gap-2 rounded-xl px-4 py-3 text-xs leading-relaxed ${state.success ? 'bg-(--fresh-glow) text-(--fresh)' : 'bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] text-(--danger)'}`}>
        {state.success ? <CheckCircle2 size={15} className="mt-px shrink-0" aria-hidden="true" /> : <AlertCircle size={15} className="mt-px shrink-0" aria-hidden="true" />}
        {state.message}
      </p>}
      {state.message && !state.success && dirty && <p role="alert" className="flex items-start gap-2 rounded-xl bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] px-4 py-3 text-xs text-(--danger)"><AlertCircle size={15} className="mt-px shrink-0" aria-hidden="true" />{state.message}</p>}

      <div className="flex flex-wrap items-center gap-3 border-t border-(--bg-border) pt-5">
        <button type="button" onClick={() => { setSettings(defaults); if (fileRef.current) fileRef.current.value = ''; setPickedLogo(null); setRemoveLogo(false) }} disabled={pending} className="inline-flex items-center gap-2 rounded-xl border border-(--bg-border) px-4 py-2.5 text-xs font-semibold text-(--text-secondary) transition-colors hover:bg-(--bg-elevated) hover:text-(--text-primary)">
          <RotateCcw size={14} aria-hidden="true" />{t('Reset to default', 'កំណត់ឡើងវិញ')}
        </button>
        <span className="ml-auto text-xs text-(--text-secondary)" aria-live="polite">{dirty ? t('Unsaved changes', 'មានការផ្លាស់ប្តូរមិនទាន់រក្សាទុក') : ''}</span>
        <button type="submit" disabled={pending || !dirty} className="inline-flex items-center gap-2 rounded-xl bg-(--primary) px-5 py-2.5 text-xs font-semibold text-(--text-invert) transition-opacity disabled:cursor-not-allowed disabled:opacity-50">
          {pending ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}
          {pending ? t('Saving…', 'កំពុងរក្សាទុក…') : t('Save design', 'រក្សាទុកការរចនា')}
        </button>
      </div>
    </div>

    <aside className="lg:sticky lg:top-6" aria-label={t('Receipt preview', 'មើលវិក្កយបត្រជាមុន')}>
      <div className="rounded-2xl border border-(--bg-border) bg-(--bg-elevated) p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">{t('Live preview', 'មើលផ្ទាល់')}</p>
            <p className="text-[11px] text-(--text-secondary)">{t(`Sample order · ${settings.paper} mm paper`, `ការកុម្ម៉ង់គំរូ · ក្រដាស ${settings.paper} mm`)}</p>
          </div>
          <button type="button" onClick={printTest} className="inline-flex items-center gap-1.5 rounded-lg border border-(--bg-border) bg-(--bg-card) px-3 py-2 text-xs font-semibold transition-colors hover:bg-(--bg-surface)">
            <Printer size={14} aria-hidden="true" />{t('Test print', 'បោះពុម្ពសាកល្បង')}
          </button>
        </div>
        <div className="max-h-[calc(100*var(--dvh)-11rem)] overflow-auto rounded-xl bg-[repeating-linear-gradient(135deg,transparent_0_10px,rgb(0_0_0/3%)_10px_20px)] px-2 py-5">
          {/* No scripts run in the frame; same-origin only so its height can be measured. */}
          <iframe
            title={t('Receipt preview', 'មើលវិក្កយបត្រជាមុន')}
            srcDoc={html}
            sandbox="allow-same-origin"
            onLoad={event => {
              const doc = event.currentTarget.contentDocument
              if (doc) setPreviewHeight(Math.ceil(doc.documentElement.scrollHeight))
            }}
            style={{ width: `${settings.paper}mm`, height: previewHeight }}
            className="mx-auto block max-w-full bg-white shadow-[0_1px_2px_rgb(0_0_0/8%),0_12px_28px_-8px_rgb(0_0_0/28%)]"
          />
        </div>
      </div>
    </aside>
  </form>
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-4">
    <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-(--text-secondary)">{title}</h3>
    {children}
  </section>
}

function Field({ label, hint, counter, children }: { label: string; hint?: string; counter?: string; children: ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">
    <span className="flex items-baseline justify-between gap-2">{label}{counter && <span className="font-normal tabular-nums text-(--text-secondary)">{counter}</span>}</span>
    {children}
    {hint && <span className="text-[11px] font-normal text-(--text-secondary)">{hint}</span>}
  </label>
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-(--bg-border) bg-(--bg-surface) px-3.5 py-3">
    <span className="min-w-0">
      <span className="block text-sm font-medium">{label}</span>
      {hint && <span className="mt-0.5 block text-[11px] text-(--text-secondary)">{hint}</span>}
    </span>
    <input type="checkbox" role="switch" checked={checked} onChange={e => onChange(e.target.checked)} className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-(--bg-border) transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white before:shadow before:transition-transform checked:bg-(--primary) checked:before:translate-x-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary) motion-reduce:transition-none motion-reduce:before:transition-none" />
  </label>
}

function Segmented<T extends string>({ legend, name, options, value, onChange }: { legend: string; name: string; options: { id: T; name: Bilingual }[]; value: T; onChange: (value: T) => void }) {
  const { t } = useI18n()
  return <fieldset className="min-w-0">
    <legend className="mb-2 text-xs font-semibold">{legend}</legend>
    <div className="flex flex-wrap gap-1 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-1">
      {options.map(option => <label key={option.id} className="flex min-h-9 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-3 text-xs font-medium text-(--text-secondary) transition-colors hover:text-(--text-primary) has-checked:bg-(--primary-glow) has-checked:font-semibold has-checked:text-(--primary) has-focus-visible:outline-2 has-focus-visible:outline-(--primary)">
        <input type="radio" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} className="sr-only" />
        {t(option.name)}
      </label>)}
    </div>
  </fieldset>
}
