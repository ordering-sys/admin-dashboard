'use client'

import { useEffect, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowDown, ArrowUp, ChevronDown, CircleCheck, History, LoaderCircle, Plus, Send, Trash2 } from 'lucide-react'
import { notify } from '@/components/Toast'
import { useI18n } from '@/components/LanguageProvider'
import { useConfirm } from '@/components/platform/PlatformUi'
import { loadLegalVersion, publishLegalDocument } from '@/app/platform/legal-actions'
import { LEGAL_LIMITS, type LegalContentData, type LegalKind, type LegalText } from '@/lib/legal-doc'

export type LegalHistoryRow = { id: string; version: number; note: string; publishedAt: string; by: string | null }

type Line = LegalText & { key: number }
type DraftSection = { key: number; id: string; title: LegalText; body: Line[]; list: Line[] }
type Draft = { eyebrow: LegalText; title: LegalText; intro: LegalText; sections: DraftSection[] }

const blank = (): LegalText => ({ en: '', km: '' })
// React list keys for rows being edited; never saved.
let lastKey = 0
const key = () => ++lastKey

/**
 * Editor for one legal page. Every text is an English + Khmer pair. Publishing sends the whole page
 * as the next version; the server checks it with the same rules the website uses.
 */
export function LegalEditor({ kind, version, initial, history }: { kind: LegalKind; version: number; initial: LegalContentData; history: LegalHistoryRow[] }) {
  const { t } = useI18n()
  const router = useRouter()
  const noteId = useId()
  const toDraft = (content: LegalContentData): Draft => ({
    eyebrow: content.eyebrow, title: content.title, intro: content.intro,
    sections: content.sections.map(section => ({ key: key(), id: section.id, title: section.title, body: section.body.map(line => ({ ...line, key: key() })), list: (section.list ?? []).map(line => ({ ...line, key: key() })) })),
  })
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial))
  // Sections start folded so the page reads as an outline; new sections open.
  const [open, setOpen] = useState<Set<number>>(() => new Set())
  const toggle = (sectionKey: number) => setOpen(current => { const next = new Set(current); if (next.has(sectionKey)) next.delete(sectionKey); else next.add(sectionKey); return next })
  const allOpen = draft.sections.length > 0 && draft.sections.every(section => open.has(section.key))
  const [dirty, setDirty] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [ask, confirmDialog] = useConfirm()
  const [loading, setLoading] = useState<string | null>(null)
  const [result, setResult] = useState<{ error?: string; success?: string } | null>(null)

  // Warn before leaving with unpublished changes.
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const change = (update: (current: Draft) => Draft) => { setDraft(update); setDirty(true); setResult(null) }
  const setSection = (sectionKey: number, update: (section: DraftSection) => DraftSection) =>
    change(current => ({ ...current, sections: current.sections.map(section => section.key === sectionKey ? update(section) : section) }))
  const moveSection = (index: number, by: -1 | 1) => change(current => {
    const sections = [...current.sections]
    const [moved] = sections.splice(index, 1)
    sections.splice(index + by, 0, moved)
    return { ...current, sections }
  })

  async function publish() {
    if (busy) return
    setBusy(true); setResult(null)
    try {
      const content = {
        eyebrow: draft.eyebrow, title: draft.title, intro: draft.intro,
        sections: draft.sections.map(section => ({
          id: section.id, title: section.title,
          body: section.body.map(({ en, km }) => ({ en, km })),
          ...(section.list.length ? { list: section.list.map(({ en, km }) => ({ en, km })) } : {}),
        })),
      }
      const response = await publishLegalDocument(kind, content, note, version)
      setResult(response)
      if (response.error) notify('error', response.error)
      if (response.success) { notify('success', response.success); setDirty(false); setNote(''); router.refresh() }
    } catch {
      setResult({ error: t('Could not reach the server. Your changes are still here. Try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ ការកែប្រែរបស់អ្នកនៅតែមាន។ សូមព្យាយាមម្តងទៀត។') })
    } finally { setBusy(false) }
  }

  async function restore(row: LegalHistoryRow) {
    if (dirty && !await ask({ title: t('Use this older version?', 'ប្រើកំណែចាស់នេះ?'), message: t('Replace your unpublished changes with this older version?', 'ជំនួសការកែប្រែដែលមិនទាន់ផ្សព្វផ្សាយ ដោយកំណែចាស់នេះឬ?'), confirmLabel: t('Replace', 'ជំនួស'), tone: 'warn' })) return
    setLoading(row.id); setResult(null)
    try {
      const response = await loadLegalVersion(row.id)
      if (response.content) {
        setDraft(toDraft(response.content)); setDirty(true)
        setNote(t(`Restored version ${row.version}`, `បានស្តារកំណែទី ${row.version}`))
        setOpen(new Set())
        setResult({ success: t(`Version ${row.version} is in the editor. Publish to make it the current version.`, `កំណែទី ${row.version} នៅក្នុងកម្មវិធីកែ។ សូមផ្សព្វផ្សាយ ដើម្បីធ្វើឱ្យវាជាកំណែបច្ចុប្បន្ន។`) })
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else setResult({ error: response.error })
    } catch {
      setResult({ error: t('Could not reach the server. Try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមព្យាយាមម្តងទៀត។') })
    } finally { setLoading(null) }
  }

  const card = 'rounded-2xl border border-(--bg-border) bg-(--bg-card)'
  const smallButton = 'inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-(--bg-border) bg-(--bg-card) px-3 text-xs font-semibold hover:border-(--primary) hover:text-(--primary) disabled:opacity-40'
  const iconButton = 'grid size-9 flex-none place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-elevated) hover:text-(--text-primary) disabled:opacity-30'

  return <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
    {confirmDialog}
    <div className={`sticky top-2 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border px-4 py-3 shadow-sm backdrop-blur sm:px-5 ${dirty ? 'border-(--primary)/50 bg-(--bg-card)/95' : 'border-(--bg-border) bg-(--bg-card)/95'}`}>
      <p role="status" className="min-w-0 flex-1 text-sm">
        {dirty
          ? <><strong className="font-semibold">{t('Unpublished changes', 'មានការកែប្រែមិនទាន់ផ្សព្វផ្សាយ')}</strong><span className="text-(--text-secondary)">{t(` · the website still shows version ${version}`, ` · គេហទំព័រនៅបង្ហាញកំណែទី ${version}`)}</span></>
          : <><strong className="font-semibold">{t(`Version ${version} is live`, `កំណែទី ${version} កំពុងបង្ហាញ`)}</strong><span className="text-(--text-secondary)">{t(' · edit any section below', ' · កែផ្នែកណាមួយខាងក្រោម')}</span></>}
      </p>
      <a href="#legal-publish" aria-disabled={!dirty} className={`inline-flex w-full justify-center sm:w-auto min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${dirty ? 'bg-(--primary) text-(--text-invert)' : 'pointer-events-none border border-(--bg-border) text-(--text-secondary)'}`}>
        <Send size={15} aria-hidden />{t('Review & publish', 'ពិនិត្យ និងផ្សព្វផ្សាយ')}
      </a>
    </div>

    <section aria-labelledby="legal-head" className={`${card} grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 p-5 sm:p-6`}>
      <h2 id="legal-head" className="font-semibold">{t('Top of the page', 'ផ្នែកខាងលើទំព័រ')}</h2>
      <Pair label={t('Small line above the title', 'បន្ទាត់តូចខាងលើចំណងជើង')} value={draft.eyebrow} max={LEGAL_LIMITS.short} onChange={value => change(current => ({ ...current, eyebrow: value }))} />
      <Pair label={t('Page title', 'ចំណងជើងទំព័រ')} value={draft.title} max={LEGAL_LIMITS.short} onChange={value => change(current => ({ ...current, title: value }))} />
      <Pair label={t('Introduction', 'សេចក្តីផ្តើម')} value={draft.intro} max={LEGAL_LIMITS.intro} multiline onChange={value => change(current => ({ ...current, intro: value }))} />
      <p className="text-xs text-(--text-secondary)">{t('The version number and date under the title are added automatically when you publish.', 'លេខកំណែ និងកាលបរិច្ឆេទនៅក្រោមចំណងជើង ត្រូវបានបន្ថែមដោយស្វ័យប្រវត្តិ នៅពេលអ្នកផ្សព្វផ្សាយ។')}</p>
    </section>

    <div className="flex flex-wrap items-end justify-between gap-2">
      <h2 className="font-semibold">{t(`Sections (${draft.sections.length})`, `ផ្នែក (${draft.sections.length})`)}</h2>
      <button type="button" className={smallButton} onClick={() => setOpen(allOpen ? new Set() : new Set(draft.sections.map(section => section.key)))}>
        <ChevronDown size={14} className={allOpen ? 'rotate-180' : ''} aria-hidden />{allOpen ? t('Collapse all', 'បង្រួមទាំងអស់') : t('Expand all', 'ពង្រីកទាំងអស់')}
      </button>
    </div>

    {draft.sections.map((section, index) => { const isOpen = open.has(section.key); const bodyId = `legal-section-${section.key}`; return <section key={section.key} aria-label={t(`Section ${index + 1}`, `ផ្នែកទី ${index + 1}`)} className={`${card} grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:px-6 ${isOpen ? 'sm:py-5' : ''}`}>
      <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
        <button type="button" onClick={() => toggle(section.key)} aria-expanded={isOpen} aria-controls={bodyId} className="-m-2 mr-auto flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left hover:bg-(--bg-hover)">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-(--bg-hover) text-sm font-semibold tabular-nums">{index + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{section.title.en || t('Untitled section', 'ផ្នែកគ្មានចំណងជើង')}</span>
            <span className="block truncate text-xs text-(--text-secondary)">{section.title.km || '—'} · {t(`${section.body.length} paragraphs, ${section.list.length} list items`, `${section.body.length} កថាខណ្ឌ, ${section.list.length} ធាតុបញ្ជី`)}</span>
          </span>
          <ChevronDown size={18} className={`shrink-0 text-(--text-secondary) transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
        </button>
        <button type="button" className={iconButton} disabled={index === 0} onClick={() => moveSection(index, -1)} aria-label={t(`Move section ${index + 1} up`, `ផ្លាស់ផ្នែកទី ${index + 1} ឡើងលើ`)}><ArrowUp size={16} aria-hidden /></button>
        <button type="button" className={iconButton} disabled={index === draft.sections.length - 1} onClick={() => moveSection(index, 1)} aria-label={t(`Move section ${index + 1} down`, `ផ្លាស់ផ្នែកទី ${index + 1} ចុះក្រោម`)}><ArrowDown size={16} aria-hidden /></button>
        <button type="button" className={`${iconButton} hover:text-(--danger)`} disabled={draft.sections.length === 1}
          onClick={async () => { if (await ask({ title: t('Remove this section?', 'លុបផ្នែកនេះ?'), message: t(`Remove section ${index + 1}, “${section.title.en}”?`, `លុបផ្នែកទី ${index + 1} “${section.title.km}” ឬ?`), confirmLabel: t('Remove', 'លុប'), tone: 'danger' })) change(current => ({ ...current, sections: current.sections.filter(item => item.key !== section.key) })) }}
          aria-label={t(`Remove section ${index + 1}`, `លុបផ្នែកទី ${index + 1}`)}><Trash2 size={16} aria-hidden /></button>
      </div>
      {isOpen && <div id={bodyId} className="grid gap-4 border-t border-(--bg-border) pt-4">
      <Pair label={t('Section title', 'ចំណងជើងផ្នែក')} value={section.title} max={LEGAL_LIMITS.short} onChange={value => setSection(section.key, current => ({ ...current, title: value }))} />

      {section.body.map((line, i) => <Row key={line.key} label={t(`Paragraph ${i + 1}`, `កថាខណ្ឌទី ${i + 1}`)} value={line} max={LEGAL_LIMITS.paragraph}
        onChange={value => setSection(section.key, current => ({ ...current, body: current.body.map(item => item.key === line.key ? { ...item, ...value } : item) }))}
        onRemove={() => setSection(section.key, current => ({ ...current, body: current.body.filter(item => item.key !== line.key) }))} />)}
      {section.list.map((line, i) => <Row key={line.key} label={t(`List item ${i + 1}`, `ធាតុបញ្ជីទី ${i + 1}`)} value={line} max={LEGAL_LIMITS.item}
        onChange={value => setSection(section.key, current => ({ ...current, list: current.list.map(item => item.key === line.key ? { ...item, ...value } : item) }))}
        onRemove={() => setSection(section.key, current => ({ ...current, list: current.list.filter(item => item.key !== line.key) }))} />)}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={smallButton} disabled={section.body.length >= LEGAL_LIMITS.paragraphs} onClick={() => setSection(section.key, current => ({ ...current, body: [...current.body, { ...blank(), key: key() }] }))}><Plus size={14} aria-hidden />{t('Add paragraph', 'បន្ថែមកថាខណ្ឌ')}</button>
        <button type="button" className={smallButton} disabled={section.list.length >= LEGAL_LIMITS.items} onClick={() => setSection(section.key, current => ({ ...current, list: [...current.list, { ...blank(), key: key() }] }))}><Plus size={14} aria-hidden />{t('Add list item', 'បន្ថែមធាតុបញ្ជី')}</button>
      </div>
      {section.body.length > 0 && section.list.length > 0 && <p className="text-xs text-(--text-secondary)">{t('On the website, paragraphs come first and the list follows them.', 'នៅលើគេហទំព័រ កថាខណ្ឌបង្ហាញមុន ហើយបញ្ជីបន្តពីក្រោយ។')}</p>}
      </div>}
    </section> })}

    <button type="button" className={`${smallButton} justify-self-start`} disabled={draft.sections.length >= LEGAL_LIMITS.sections}
      onClick={() => { const newKey = key(); setOpen(current => new Set(current).add(newKey)); change(current => ({ ...current, sections: [...current.sections, { key: newKey, id: '', title: blank(), body: [{ ...blank(), key: key() }], list: [] }] })) }}>
      <Plus size={14} aria-hidden />{t('Add section', 'បន្ថែមផ្នែក')}
    </button>

    <form id="legal-publish" onSubmit={event => { event.preventDefault(); void publish() }} className={`${card} scroll-mt-24 grid gap-3 p-5 sm:p-6 ${dirty ? 'border-(--primary)/50' : ''}`}>
      <h2 className="font-semibold">{t(`Publish as version ${version + 1}`, `ផ្សព្វផ្សាយជាកំណែទី ${version + 1}`)}</h2>
      <label htmlFor={noteId} className="text-xs font-semibold">{t('What changed? (shown in the version history and audit log)', 'តើមានអ្វីផ្លាស់ប្តូរ? (បង្ហាញក្នុងប្រវត្តិកំណែ និងកំណត់ត្រាសវនកម្ម)')}</label>
      <textarea id={noteId} value={note} onChange={event => setNote(event.target.value)} required minLength={3} maxLength={300} rows={2}
        placeholder={t('e.g. Added the refund rules for KHQR payments.', 'ឧ. បានបន្ថែមច្បាប់ប្រគល់ប្រាក់វិញសម្រាប់ការបង់ KHQR។')}
        className="w-full rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm" />
      <p className="text-xs text-(--text-secondary)">{t('Publishing changes the public page for everyone. Tell shop owners about important changes.', 'ការផ្សព្វផ្សាយប្តូរទំព័រសាធារណៈសម្រាប់អ្នកទាំងអស់។ សូមជូនដំណឹងម្ចាស់ហាងអំពីការផ្លាស់ប្តូរសំខាន់ៗ។')}</p>
      {!dirty && <p className="text-xs text-(--text-secondary)">{t('Make a change above to publish a new version.', 'កែអ្វីមួយខាងលើ ដើម្បីផ្សព្វផ្សាយកំណែថ្មី។')}</p>}
      <button disabled={busy || !dirty || note.trim().length < 3} className="inline-flex min-h-11 items-center justify-center gap-2 justify-self-start rounded-lg bg-(--primary) px-5 text-sm font-semibold text-(--text-invert) disabled:opacity-50">
        {busy && <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden />}{t(`Publish version ${version + 1}`, `ផ្សព្វផ្សាយកំណែទី ${version + 1}`)}
      </button>
      {result?.error && <p role="alert" className="flex items-start gap-2 text-sm text-(--danger)"><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />{result.error}</p>}
      {result?.success && <p role="status" className="flex items-start gap-2 text-sm font-semibold text-(--fresh)"><CircleCheck size={16} className="mt-0.5 shrink-0" aria-hidden />{result.success}</p>}
    </form>

    <section aria-labelledby="legal-history" className={card}>
      <h2 id="legal-history" className="flex items-center gap-2 border-b border-(--bg-border) px-5 py-4 font-semibold sm:px-6"><History size={18} className="text-(--primary)" aria-hidden />{t('Version history', 'ប្រវត្តិកំណែ')}</h2>
      <ol className="divide-y divide-(--bg-border)">{history.map((row, index) => <li key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold tabular-nums">{t(`Version ${row.version}`, `កំណែទី ${row.version}`)}
            {index === 0 && <span className="ml-2 rounded-full bg-(--fresh-glow) px-2 py-0.5 text-[11px] font-semibold text-(--fresh)">{t('On the website', 'នៅលើគេហទំព័រ')}</span>}</p>
          <p className="text-xs text-(--text-secondary) [overflow-wrap:anywhere]">{row.publishedAt}{row.by && <> · {row.by}</>} · {row.note}</p>
        </div>
        {index > 0 && <button type="button" className={smallButton} disabled={loading !== null} onClick={() => void restore(row)}>
          {loading === row.id && <LoaderCircle size={14} className="animate-spin motion-reduce:animate-none" aria-hidden />}{t('Open in editor', 'បើកក្នុងកម្មវិធីកែ')}
        </button>}
      </li>)}</ol>
    </section>
  </div>
}

/** One English + Khmer pair, side by side on wider screens. */
function Pair({ label, value, onChange, max, multiline = false }: { label: string; value: LegalText; onChange: (value: LegalText) => void; max: number; multiline?: boolean }) {
  const { t } = useI18n()
  const id = useId()
  const field = 'w-full rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm leading-6'
  const input = (lang: 'en' | 'km') => multiline
    ? <textarea id={`${id}-${lang}`} lang={lang} value={value[lang]} maxLength={max} rows={4} onChange={event => onChange({ ...value, [lang]: event.target.value })} className={field} />
    : <input id={`${id}-${lang}`} lang={lang} value={value[lang]} maxLength={max} onChange={event => onChange({ ...value, [lang]: event.target.value })} className={field} />
  return <fieldset className="grid min-w-0 gap-2">
    <legend className="mb-2 text-xs font-semibold">{label}</legend>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
      <div className="grid min-w-0 gap-1"><label htmlFor={`${id}-en`} className="text-[11px] text-(--text-secondary)">{t('English', 'អង់គ្លេស')}</label>{input('en')}</div>
      <div className="grid min-w-0 gap-1"><label htmlFor={`${id}-km`} className="text-[11px] text-(--text-secondary)">{t('Khmer', 'ខ្មែរ')}</label>{input('km')}</div>
    </div>
  </fieldset>
}

/** A paragraph or list item with a remove button. */
function Row({ label, value, onChange, onRemove, max }: { label: string; value: LegalText; onChange: (value: LegalText) => void; onRemove: () => void; max: number }) {
  const { t } = useI18n()
  return <div className="flex items-start gap-2 border-l-2 border-(--bg-border) pl-3">
    <div className="min-w-0 flex-1"><Pair label={label} value={value} max={max} multiline onChange={onChange} /></div>
    <button type="button" onClick={onRemove} aria-label={t(`Remove ${label}`, `លុប ${label}`)} className="mt-6 grid size-9 shrink-0 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-elevated) hover:text-(--danger)"><Trash2 size={16} aria-hidden /></button>
  </div>
}
