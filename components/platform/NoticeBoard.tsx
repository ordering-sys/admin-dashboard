'use client'

import { useActionState, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, CalendarClock, Info, Megaphone, Pencil, Plus, RotateCcw, Square, Store, Trash2 } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { notify } from '@/components/Toast'
import { Badge, Chips, EmptyState, PageHeading, SearchBox, card, ghostButton, primaryButton, useConfirm, type Tone } from '@/components/platform/PlatformUi'
import { deleteNotice, endNotice, saveNotice } from '@/app/platform/notice-actions'
import { NOTICE_LIMITS, NOTICE_TONES, TONE_LABELS, isoToCambodiaInput, noticeState, type ManagedNotice, type NoticeState, type NoticeTone } from '@/lib/platform-notices'
import type { NoticeLoad } from '@/lib/platform-notices-server'
import type { FormState } from '@/lib/platform-schema'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { DateTimePicker } from '@/components/DateTimePicker'

type Shop = { id: string; name: string; active: boolean }
type Ask = ReturnType<typeof useConfirm>[0]

const field = 'min-h-11 w-full rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm font-normal text-(--text-primary) transition focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-(--primary-glow)'
const TONE_BADGE: Record<NoticeTone, Tone> = { info: 'info', warning: 'warn', urgent: 'danger' }
const TONE_ICON: Record<NoticeTone, typeof Info> = { info: Megaphone, warning: Info, urgent: AlertTriangle }
const TONE_HELP: Record<NoticeTone, { en: string; km: string }> = {
  info: { en: 'News and tips. Shops can hide it.', km: 'ព័ត៌មាន និងគន្លឹះ។ ហាងអាចលាក់វាបាន។' },
  warning: { en: 'Something they should plan for. Shops can hide it.', km: 'អ្វីដែលពួកគេគួររៀបចំ។ ហាងអាចលាក់វាបាន។' },
  urgent: { en: 'Affects their work now. Can’t be hidden.', km: 'ប៉ះពាល់ការងាររបស់ពួកគេឥឡូវនេះ។ មិនអាចលាក់បានទេ។' },
}
const BANNER_TONE: Record<NoticeTone, string> = { info: 'info', warning: 'warning', urgent: 'danger' }

export function NoticeBoard({ load, shops, shopsFailed, now }: { load: NoticeLoad; shops: Shop[]; shopsFailed: boolean; now: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [ask, confirmDialog] = useConfirm()
  const [editing, setEditing] = useState<ManagedNotice | 'new' | null>(null)
  const nowMs = Date.parse(now)
  const byState = (state: NoticeState) => load.notices.filter(notice => noticeState(notice, nowMs) === state)
  const counts = { live: byState('live').length, scheduled: byState('scheduled').length, ended: byState('ended').length }
  const [view, setView] = useState<NoticeState>(counts.live || !counts.scheduled ? 'live' : 'scheduled')
  const ready = load.status === 'ready'
  const shown = byState(view)

  return <div className="grid gap-6">
    {confirmDialog}
    <PageHeading icon={Megaphone} title={t('Notices', 'សេចក្តីជូនដំណឹង')}
      description={t('Tell shop owners and staff something, like planned maintenance or a new feature. Notices show at the top of their dashboard. Guests never see them.', 'ប្រាប់ម្ចាស់ហាង និងបុគ្គលិកអំពីអ្វីមួយ ដូចជាការថែទាំដែលបានគ្រោងទុក ឬមុខងារថ្មី។ សេចក្តីជូនដំណឹងបង្ហាញនៅខាងលើផ្ទាំងគ្រប់គ្រងរបស់ពួកគេ។ ភ្ញៀវមិនដែលឃើញវាទេ។')}
      action={ready && editing === null ? <button type="button" className={primaryButton} onClick={() => setEditing('new')}><Plus size={16} aria-hidden />{t('New notice', 'សេចក្តីជូនដំណឹងថ្មី')}</button> : undefined} />

    {load.status === 'missing' && <section className={`${card} p-5 sm:p-6`}>
      <h2 className="font-semibold">{t('One step before you start', 'ជំហានមួយមុនពេលចាប់ផ្តើម')}</h2>
      <p className="mt-2 text-sm leading-6 text-(--text-secondary)">{t('In Supabase, open the SQL editor, run database/PLATFORM-NOTICES-SETUP.sql, then reload this page.', 'នៅក្នុង Supabase សូមបើក SQL editor ដំណើរការ database/PLATFORM-NOTICES-SETUP.sql រួចផ្ទុកទំព័រនេះឡើងវិញ។')}</p>
    </section>}
    {load.status === 'unavailable' && <section role="alert" className={`${card} flex flex-wrap items-center justify-between gap-3 border-(--danger)/40 p-4 sm:px-6`}>
      <p className="text-sm">{t('Couldn’t load notices. Reload to try again.', 'មិនអាចផ្ទុកសេចក្តីជូនដំណឹងបានទេ។ សូមផ្ទុកឡើងវិញដើម្បីព្យាយាមម្តងទៀត។')}</p>
      <button type="button" onClick={() => router.refresh()} className={ghostButton}><RotateCcw size={15} aria-hidden />{t('Reload', 'ផ្ទុកឡើងវិញ')}</button>
    </section>}

    {editing !== null && <NoticeEditor key={editing === 'new' ? 'new' : editing.id} notice={editing === 'new' ? null : editing} ended={editing !== 'new' && noticeState(editing, nowMs) === 'ended'} shops={shops} shopsFailed={shopsFailed}
      onClose={() => setEditing(null)} />}

    {ready && <section className="grid gap-4" aria-label={t('Notices', 'សេចក្តីជូនដំណឹង')}>
      <Chips label={t('Show', 'បង្ហាញ')} value={view} onChange={setView} items={[
        { id: 'live', label: t('Showing now', 'កំពុងបង្ហាញ'), count: counts.live },
        { id: 'scheduled', label: t('Scheduled', 'បានកំណត់ពេល'), count: counts.scheduled },
        { id: 'ended', label: t('Ended', 'បានបញ្ចប់'), count: counts.ended },
      ]} />
      {shown.length === 0
        ? <EmptyState icon={Megaphone}
            title={view === 'live' ? t('Nothing is showing to shops', 'គ្មានអ្វីកំពុងបង្ហាញដល់ហាងទេ') : view === 'scheduled' ? t('Nothing scheduled', 'គ្មានអ្វីបានកំណត់ពេលទេ') : t('No ended notices', 'គ្មានសេចក្តីជូនដំណឹងដែលបានបញ្ចប់ទេ')}
            text={view === 'ended' ? t('Notices you end, or that pass their end time, stay here for your records.', 'សេចក្តីជូនដំណឹងដែលអ្នកបញ្ចប់ ឬហួសពេលបញ្ចប់ នៅទីនេះសម្រាប់កំណត់ត្រារបស់អ្នក។') : t('Write a notice to tell every shop, or just a few, something important.', 'សរសេរសេចក្តីជូនដំណឹង ដើម្បីប្រាប់ហាងទាំងអស់ ឬតែហាងខ្លះ អំពីអ្វីដែលសំខាន់។')} />
        : <ul className={`${card} divide-y divide-(--bg-border) overflow-hidden`}>
            {shown.map(notice => <NoticeRow key={notice.id} notice={notice} state={view} shops={shops} ask={ask} onEdit={() => { setEditing(notice); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />)}
          </ul>}
    </section>}
  </div>
}

function useRun() {
  const { t } = useI18n()
  const router = useRouter()
  const [pending, start] = useTransition()
  const run = (action: () => Promise<FormState>) => start(async () => {
    const result = await action()
    if (result.error) notify('error', result.error)
    else { notify('success', result.success || t('Done.', 'រួចរាល់។')); router.refresh() }
  })
  return [pending, run] as const
}

function NoticeRow({ notice, state, shops, ask, onEdit }: { notice: ManagedNotice; state: NoticeState; shops: Shop[]; ask: Ask; onEdit: () => void }) {
  const { t, lang } = useI18n()
  const [pending, run] = useRun()
  const names = notice.shopIds.map(id => shops.find(shop => shop.id === id)?.name).filter(Boolean) as string[]
  const audience = notice.audience === 'all'
    ? t('All shops', 'ហាងទាំងអស់')
    : t(`${names.length} shop${names.length === 1 ? '' : 's'}: ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}`, `ហាង ${names.length}៖ ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}`)
  const from = formatCambodiaDateTime(notice.startsAt, lang)
  const until = notice.endsAt ? formatCambodiaDateTime(notice.endsAt, lang) : null
  const when = state === 'scheduled'
    ? (until ? t(`Starts ${from} · ends ${until}`, `ចាប់ផ្តើម ${from} · បញ្ចប់ ${until}`) : t(`Starts ${from} · no end`, `ចាប់ផ្តើម ${from} · គ្មានពេលបញ្ចប់`))
    : state === 'ended'
      ? t(`Ended ${until ?? ''}`, `បានបញ្ចប់ ${until ?? ''}`)
      : (until ? t(`Since ${from} · ends ${until}`, `ចាប់ពី ${from} · បញ្ចប់ ${until}`) : t(`Since ${from} · until you end it`, `ចាប់ពី ${from} · រហូតដល់អ្នកបញ្ចប់`))

  const end = async () => {
    if (await ask({ title: t('End this notice now?', 'បញ្ចប់សេចក្តីជូនដំណឹងនេះឥឡូវនេះ?'), message: t('Shops stop seeing it on their next page load. It stays under Ended.', 'ហាងនឹងលែងឃើញវានៅពេលផ្ទុកទំព័របន្ទាប់។ វានៅតែមាននៅក្រោម បានបញ្ចប់។'), confirmLabel: t('End now', 'បញ្ចប់ឥឡូវនេះ'), tone: 'warn' })) run(() => endNotice(notice.id))
  }
  const remove = async () => {
    if (await ask({ title: t('Delete this notice?', 'លុបសេចក្តីជូនដំណឹងនេះ?'), message: t('It disappears from every shop and from this list. The audit log keeps a record.', 'វានឹងបាត់ពីហាងទាំងអស់ និងពីបញ្ជីនេះ។ កំណត់ត្រាសវនកម្មរក្សាទុកកំណត់ត្រា។'), confirmLabel: t('Delete', 'លុប'), tone: 'danger' })) run(() => deleteNotice(notice.id))
  }

  return <li className="flex flex-wrap items-start gap-3 px-4 py-4 sm:px-6">
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={TONE_BADGE[notice.tone]} icon={TONE_ICON[notice.tone]}>{t(TONE_LABELS[notice.tone])}</Badge>
        <h3 className="min-w-0 font-semibold">{t(notice.title)}</h3>
      </div>
      {notice.body && <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-(--text-secondary)">{t(notice.body)}</p>}
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--text-secondary)">
        <span className="inline-flex items-center gap-1.5"><Store size={13} aria-hidden />{audience}</span>
        <span className="inline-flex items-center gap-1.5"><CalendarClock size={13} aria-hidden />{when}</span>
      </p>
    </div>
    <div className="flex shrink-0 flex-wrap gap-2">
      <button type="button" className={ghostButton} onClick={onEdit} disabled={pending}><Pencil size={14} aria-hidden />{t('Edit', 'កែ')}<span className="sr-only">: {t(notice.title)}</span></button>
      {state === 'live' && <button type="button" className={ghostButton} onClick={end} disabled={pending}><Square size={14} aria-hidden />{t('End now', 'បញ្ចប់ឥឡូវនេះ')}<span className="sr-only">: {t(notice.title)}</span></button>}
      <button type="button" className={`${ghostButton} text-(--danger) hover:border-(--danger) hover:text-(--danger)`} onClick={remove} disabled={pending}><Trash2 size={14} aria-hidden />{t('Delete', 'លុប')}<span className="sr-only">: {t(notice.title)}</span></button>
    </div>
  </li>
}

function NoticeEditor({ notice, ended, shops, shopsFailed, onClose }: { notice: ManagedNotice | null; ended: boolean; shops: Shop[]; shopsFailed: boolean; onClose: () => void }) {
  const { t, lang } = useI18n()
  const [tone, setTone] = useState<NoticeTone>(notice?.tone ?? 'info')
  const [titleEn, setTitleEn] = useState(notice?.title.en ?? '')
  const [titleKm, setTitleKm] = useState(notice?.title.km ?? '')
  const [bodyEn, setBodyEn] = useState(notice?.body?.en ?? '')
  const [bodyKm, setBodyKm] = useState(notice?.body?.km ?? '')
  const [audience, setAudience] = useState<'all' | 'chosen'>(notice?.audience ?? 'all')
  const [chosen, setChosen] = useState<Set<string>>(new Set(notice?.shopIds ?? []))
  const [search, setSearch] = useState('')
  const [state, submit, pending] = useActionState(async (previous: FormState, form: FormData) => {
    const result = await saveNotice(notice?.id ?? null, previous, form)
    if (result.success) { notify('success', result.success); onClose() }
    return result
  }, {})
  const query = search.trim().toLowerCase()
  const visibleShops = shops.filter(shop => shop.name.toLowerCase().includes(query))
  const toggle = (id: string) => setChosen(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const previewTitle = (lang === 'km' ? titleKm || titleEn : titleEn || titleKm).trim()
  const previewBody = (lang === 'km' ? bodyKm || bodyEn : bodyEn || bodyKm).trim()
  const PreviewIcon = TONE_ICON[tone]

  return <section className={`${card} overflow-hidden`} aria-labelledby="notice-editor-title">
    <div className="border-b border-(--bg-border) px-4 py-4 sm:px-6">
      <h2 id="notice-editor-title" className="text-base font-semibold">{notice ? t('Edit notice', 'កែសេចក្តីជូនដំណឹង') : t('New notice', 'សេចក្តីជូនដំណឹងថ្មី')}</h2>
      <p className="mt-0.5 text-xs text-(--text-secondary)">{t('Write it in both languages. Each person sees the language they chose.', 'សូមសរសេរជាភាសាទាំងពីរ។ ម្នាក់ៗនឹងឃើញភាសាដែលពួកគេបានជ្រើសរើស។')}</p>
    </div>
    <form action={submit} noValidate className="grid gap-5 p-4 sm:p-6">
      <fieldset disabled={pending} className="grid gap-5 disabled:opacity-60">
        <div className="grid gap-2">
          <span id="notice-tone-label" className="text-xs font-semibold">{t('How important', 'កម្រិតសំខាន់')}</span>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-labelledby="notice-tone-label">
            {NOTICE_TONES.map(option => {
              const Icon = TONE_ICON[option]
              return <label key={option} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${tone === option ? 'border-(--primary) ring-2 ring-(--primary-glow)' : 'border-(--bg-border) hover:border-(--primary)'}`}>
                <input type="radio" name="tone" value={option} checked={tone === option} onChange={() => setTone(option)} className="mt-1 accent-(--primary)" />
                <span className="min-w-0"><span className="flex items-center gap-1.5 text-sm font-semibold"><Icon size={14} aria-hidden />{t(TONE_LABELS[option])}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-(--text-secondary)">{t(TONE_HELP[option])}</span></span>
              </label>
            })}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-semibold">{t('Headline (English)', 'ចំណងជើង (អង់គ្លេស)')}
            <input name="title_en" required maxLength={NOTICE_LIMITS.title} value={titleEn} onChange={event => setTitleEn(event.target.value)} placeholder="System update tonight at 11 PM" className={field} />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold">{t('Headline (Khmer)', 'ចំណងជើង (ខ្មែរ)')}
            <input name="title_km" required maxLength={NOTICE_LIMITS.title} value={titleKm} onChange={event => setTitleKm(event.target.value)} placeholder="ការធ្វើបច្ចុប្បន្នភាពប្រព័ន្ធយប់នេះម៉ោង ១១" className={field} />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold">{t('Details (English, optional)', 'ព័ត៌មានលម្អិត (អង់គ្លេស ស្រេចចិត្ត)')}
            <textarea name="body_en" rows={3} maxLength={NOTICE_LIMITS.body} value={bodyEn} onChange={event => setBodyEn(event.target.value)} className={field} />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold">{t('Details (Khmer, optional)', 'ព័ត៌មានលម្អិត (ខ្មែរ ស្រេចចិត្ត)')}
            <textarea name="body_km" rows={3} maxLength={NOTICE_LIMITS.body} value={bodyKm} onChange={event => setBodyKm(event.target.value)} className={field} />
          </label>
        </div>

        <div className="grid gap-2">
          <span className="text-xs font-semibold">{t('Who sees it', 'អ្នកដែលឃើញវា')}</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Who sees it', 'អ្នកដែលឃើញវា')}>
            {(['all', 'chosen'] as const).map(option => <label key={option} className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm ${audience === option ? 'border-(--primary) bg-(--primary-glow) font-semibold text-(--primary)' : 'border-(--bg-border) hover:border-(--primary)'}`}>
              <input type="radio" name="audience" value={option} checked={audience === option} onChange={() => setAudience(option)} className="accent-(--primary)" />
              {option === 'all' ? t('All shops', 'ហាងទាំងអស់') : t('Chosen shops', 'ហាងដែលបានជ្រើសរើស')}
            </label>)}
          </div>
          {audience === 'chosen' && <div className="grid gap-2 rounded-xl border border-(--bg-border) p-3">
            {shopsFailed
              ? <p className="text-sm text-(--danger)">{t('Couldn’t load the shops. Reload the page to choose them.', 'មិនអាចផ្ទុកហាងបានទេ។ សូមផ្ទុកទំព័រឡើងវិញដើម្បីជ្រើសរើស។')}</p>
              : <>
                  <div className="flex flex-wrap items-center gap-3">
                    <SearchBox value={search} onChange={setSearch} label={t('Search shops', 'ស្វែងរកហាង')} placeholder={t('Search shops', 'ស្វែងរកហាង')} />
                    <span className="text-xs font-semibold text-(--text-secondary)" aria-live="polite">{t(`${chosen.size} chosen`, `បានជ្រើសរើស ${chosen.size}`)}</span>
                  </div>
                  <ul className="grid max-h-60 gap-1 overflow-y-auto sm:grid-cols-2">
                    {visibleShops.map(shop => <li key={shop.id}>
                      <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-(--bg-hover)">
                        <input type="checkbox" name="shops" value={shop.id} checked={chosen.has(shop.id)} onChange={() => toggle(shop.id)} className="size-4 accent-(--primary)" />
                        <span className="min-w-0 truncate">{shop.name}</span>
                        {!shop.active && <span className="shrink-0 text-[11px] text-(--text-secondary)">{t('not active', 'មិនសកម្ម')}</span>}
                      </label>
                    </li>)}
                    {!visibleShops.length && <li className="px-2 py-3 text-sm text-(--text-secondary)">{t('No shop matches.', 'គ្មានហាងត្រូវគ្នាទេ។')}</li>}
                  </ul>
                  {/* Chosen shops hidden by the search still count. */}
                  {[...chosen].filter(id => !visibleShops.some(shop => shop.id === id)).map(id => <input key={id} type="hidden" name="shops" value={id} />)}
                </>}
          </div>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 text-xs font-semibold">{t('Show from (Cambodia time)', 'បង្ហាញចាប់ពី (ម៉ោងកម្ពុជា)')}
            <DateTimePicker name="starts_at" label={t('Show from', 'បង្ហាញចាប់ពី')} initial={isoToCambodiaInput(notice?.startsAt ?? null)} defaultTime="08:00" />
            <span className="font-normal text-(--text-secondary)">{t('Leave empty to show it now.', 'ទុកទទេ ដើម្បីបង្ហាញវាឥឡូវនេះ។')}</span>
          </div>
          <div className="grid gap-1.5 text-xs font-semibold">{t('Until (Cambodia time, optional)', 'រហូតដល់ (ម៉ោងកម្ពុជា ស្រេចចិត្ត)')}
            <DateTimePicker name="ends_at" label={t('Until', 'រហូតដល់')} initial={ended ? '' : isoToCambodiaInput(notice?.endsAt ?? null)} defaultTime="23:30" />
            <span className="font-normal text-(--text-secondary)">{ended
              ? t('It has ended. Saving shows it again: set a new end, or leave empty.', 'វាបានបញ្ចប់។ ការរក្សាទុកនឹងបង្ហាញវាម្តងទៀត៖ កំណត់ពេលបញ្ចប់ថ្មី ឬទុកទទេ។')
              : t('Leave empty to keep it until you end it.', 'ទុកទទេ ដើម្បីរក្សាវារហូតដល់អ្នកបញ្ចប់។')}</span>
          </div>
        </div>
      </fieldset>

      <div className="grid gap-2">
        <span className="text-xs font-semibold">{t('What shops see', 'អ្វីដែលហាងឃើញ')}</span>
        <div className="rounded-xl bg-(--bg-surface) py-3">
          {previewTitle
            ? <div className="admin-subscription-banner admin-notice" data-tone={BANNER_TONE[tone]} style={{ margin: '0 12px' }}>
                <PreviewIcon size={17} aria-hidden />
                <div className="min-w-0 flex-1"><p>{previewTitle}</p>{previewBody && <p className="admin-notice-body">{previewBody}</p>}</div>
              </div>
            : <p className="px-4 text-sm text-(--text-secondary)">{t('Write a headline to see the preview.', 'សរសេរចំណងជើង ដើម្បីមើលការមើលជាមុន។')}</p>}
        </div>
      </div>

      {state.error && <p role="alert" className="text-sm text-(--danger)">{state.error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={ghostButton} onClick={onClose} disabled={pending}>{t('Cancel', 'បោះបង់')}</button>
        <button className={primaryButton} disabled={pending}>{pending ? t('Saving…', 'កំពុងរក្សាទុក…') : notice ? t('Save changes', 'រក្សាទុកការផ្លាស់ប្តូរ') : t('Publish notice', 'ផ្សព្វផ្សាយសេចក្តីជូនដំណឹង')}</button>
      </div>
    </form>
  </section>
}
