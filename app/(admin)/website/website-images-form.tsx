'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { ChevronDown, CircleCheck, CircleX, Grid2x2, ImagePlus, LoaderCircle, Moon, RotateCcw, Save, Sun, TriangleAlert, X } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateWebsiteImage } from './actions'
import type { ProfileState } from '../profile/actions'
import { useI18n } from '@/components/LanguageProvider'
import type { Bilingual } from '@/lib/i18n'
import { SHOP_IMAGE_SLOTS, edgeTransparency, imageHasAlphaChannel, reviewShopImage, shopImageTypes, type ImageCheck, type ShopImageSlot } from '@/lib/shop-images'

type SlotUrls = Record<ShopImageSlot, string | null>
type Backdrop = 'dark' | 'light' | 'checker'
type Picked = { file: File; preview: string; checks: ImageCheck[] | null }

const INITIAL: ProfileState = { message: '', success: false }

const PNG_WEBP: Bilingual = { en: 'PNG / WebP', km: 'PNG / WebP' }
const NO_BACKGROUND: Bilingual = { en: 'No background', km: 'គ្មានផ្ទៃខាងក្រោយ' }
const SQUARE: Bilingual = { en: 'Square', km: 'ការ៉េ' }
const slotCopy: Record<ShopImageSlot, { title: Bilingual; where: Bilingual; needs: Bilingual[] }> = {
  hero: { title: { en: 'Main image', km: 'រូបភាពចម្បង' }, where: { en: 'Top of Home page', km: 'ផ្នែកខាងលើទំព័រដើម' }, needs: [PNG_WEBP, NO_BACKGROUND, SQUARE] },
  hero_second: { title: { en: 'Second image', km: 'រូបភាពទីពីរ' }, where: { en: 'Optional · switches with main', km: 'ស្រេចចិត្ត · ប្តូរវេនជាមួយរូបចម្បង' }, needs: [PNG_WEBP, NO_BACKGROUND, SQUARE] },
  story: { title: { en: 'Shop photo', km: 'រូបថតហាង' }, where: { en: 'Home & About pages', km: 'ទំព័រដើម និងទំព័រអំពីយើង' }, needs: [{ en: 'JPG / PNG / WebP', km: 'JPG / PNG / WebP' }, { en: 'Landscape 4:3', km: 'ផ្តេក 4:3' }] },
}

const backdrops: { id: Backdrop; label: Bilingual; Icon: typeof Moon }[] = [
  { id: 'dark', label: { en: 'Preview on dark', km: 'មើលលើផ្ទៃងងឹត' }, Icon: Moon },
  { id: 'light', label: { en: 'Preview on light', km: 'មើលលើផ្ទៃភ្លឺ' }, Icon: Sun },
  { id: 'checker', label: { en: 'Show transparency', km: 'បង្ហាញភាពថ្លា' }, Icon: Grid2x2 },
]

const backdropStyle: Record<Backdrop, React.CSSProperties> = {
  dark: { background: 'radial-gradient(circle at 50% 45%, #5a3a1c 0%, #2a1a10 50%, #140d08 100%)' },
  light: { background: 'radial-gradient(circle at 50% 45%, #fff6e6 0%, #f5e6cc 55%, #ead6b3 100%)' },
  checker: { backgroundColor: '#ffffff', backgroundImage: 'conic-gradient(#d9d9d9 25%, #ffffff 0 50%, #d9d9d9 0 75%, #ffffff 0)', backgroundSize: '16px 16px' },
}

/** Decode the picked file and measure it in the browser, so owners see problems before uploading. */
async function inspect(slot: ShopImageSlot, file: File, preview: string): Promise<ImageCheck[]> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const image = new Image()
  image.src = preview
  await image.decode()
  const width = image.naturalWidth
  const height = image.naturalHeight
  let edgeClear = 0
  if (SHOP_IMAGE_SLOTS[slot].transparent) {
    const scale = Math.min(1, 256 / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context) {
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      edgeClear = edgeTransparency(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
    }
  }
  return reviewShopImage(slot, { type: file.type, size: file.size, width, height, hasAlpha: imageHasAlphaChannel(bytes), edgeClear })
}

const checkStyle = {
  pass: { Icon: CircleCheck, color: 'var(--fresh)', label: { en: 'OK', km: 'ល្អ' } },
  warn: { Icon: TriangleAlert, color: '#d97706', label: { en: 'Warning', km: 'ការព្រមាន' } },
  fail: { Icon: CircleX, color: 'var(--danger)', label: { en: 'Problem', km: 'បញ្ហា' } },
} as const

function CheckList({ checks }: { checks: ImageCheck[] }) {
  const { t } = useI18n()
  return <ul className="grid gap-1" aria-label={t('Image checks', 'ការពិនិត្យរូបភាព')}>
    {checks.map(check => {
      const { Icon, color, label } = checkStyle[check.level]
      return <li key={check.id} className="flex items-start gap-1.5 text-xs leading-5 text-(--text-secondary)">
        <Icon size={14} className="mt-0.75 shrink-0" style={{ color }} aria-label={t(label)} />
        <span className={check.level === 'fail' ? 'text-(--danger)' : undefined}>{t(check.text)}</span>
      </li>
    })}
  </ul>
}

const iconButton = 'grid size-10 shrink-0 place-items-center rounded-xl border border-(--bg-border) text-(--text-secondary) transition-colors hover:bg-(--bg-surface) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary) disabled:opacity-50'

function ImageSlotCard({ slot, currentUrl, defaultUrl, emptyText }: { slot: ShopImageSlot; currentUrl: string | null; defaultUrl: string | null; emptyText?: string }) {
  const { t } = useI18n()
  const [state, dispatch, pending] = useActionState(updateWebsiteImage, INITIAL)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [backdrop, setBackdrop] = useState<Backdrop>('dark')
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const inspection = useRef(0)
  const transparent = SHOP_IMAGE_SLOTS[slot].transparent
  const copy = slotCopy[slot]
  const inputId = `website-image-${slot}`

  // Free the blob URL only when the preview itself changes, not when the checks arrive.
  const previewUrl = picked?.preview
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  // A successful save ends the pending pick. Adjusting state during render (React's recommended
  // pattern) avoids an extra effect pass; the toast and the file input are outside React state.
  const [handledState, setHandledState] = useState(state)
  if (handledState !== state) {
    setHandledState(state)
    if (state.success) setPicked(null)
  }
  useEffect(() => {
    if (!state.message) return
    notify(state.success ? 'success' : 'error', state.message)
    if (state.success && fileInput.current) fileInput.current.value = ''
  }, [state])

  function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    const run = ++inspection.current
    if (!file) { setPicked(null); return }
    const preview = URL.createObjectURL(file)
    setPicked({ file, preview, checks: null })
    inspect(slot, file, preview)
      .then(checks => { if (inspection.current === run) setPicked(current => current?.preview === preview ? { ...current, checks } : current) })
      .catch(() => {
        if (inspection.current === run) setPicked(current => current?.preview === preview ? { ...current, checks: [{ id: 'decode', level: 'fail', text: { en: 'Can’t open this file. Export it again.', km: 'មិនអាចបើកឯកសារនេះបានទេ។ សូមនាំចេញវាម្តងទៀត។' } }] } : current)
      })
  }

  function cancel() {
    inspection.current++
    setPicked(null)
    if (fileInput.current) fileInput.current.value = ''
  }

  const showing = picked?.preview ?? (currentUrl && brokenUrl !== currentUrl ? currentUrl : defaultUrl)
  const status = picked ? { text: t('Not saved', 'មិនទាន់រក្សាទុក'), tone: 'bg-amber-500/90 text-black' } : currentUrl ? { text: t('Yours', 'របស់អ្នក'), tone: 'bg-(--fresh) text-white' } : { text: t('Built-in', 'លំនាំដើម'), tone: 'bg-black/55 text-white' }
  const blocked = !picked || !picked.checks || picked.checks.some(check => check.level === 'fail')

  return <form action={dispatch} className="flex min-w-0 flex-col overflow-hidden rounded-2xl! border border-(--bg-border) bg-(--bg-elevated)">
    <input type="hidden" name="slot" value={slot} />

    <div className="relative aspect-4/3 border-b border-(--bg-border)" style={transparent ? backdropStyle[backdrop] : { background: 'var(--bg-surface)' }}>
      {showing
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={showing} alt={t(`${copy.title.en} preview`, `មើល${copy.title.km}ជាមុន`)} className={`absolute inset-0 size-full ${transparent ? 'object-contain p-[7%] drop-shadow-xl' : 'object-cover'}`} onError={() => { if (!picked && showing === currentUrl) setBrokenUrl(currentUrl) }} />
        : <span className="absolute inset-0 grid place-items-center px-6 text-center text-xs text-(--text-secondary)">{emptyText ?? t('Built-in image', 'រូបភាពលំនាំដើម')}</span>}
      <span className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm ${status.tone}`}>{status.text}</span>
      {transparent && showing && <div className="absolute right-2 top-2 flex gap-0.5 rounded-xl bg-black/45 p-0.5 backdrop-blur-sm" role="group" aria-label={t('Preview background', 'ផ្ទៃខាងក្រោយសម្រាប់មើលជាមុន')}>
        {backdrops.map(({ id, label, Icon }) => <button key={id} type="button" onClick={() => setBackdrop(id)} aria-pressed={backdrop === id} aria-label={t(label)} title={t(label)} className={`grid size-8 place-items-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-white ${backdrop === id ? 'bg-white text-black' : 'text-white/80 hover:text-white'}`}><Icon size={15} aria-hidden="true" /></button>)}
      </div>}
    </div>

    <div className="flex flex-1 flex-col gap-3 p-4">
      <div>
        <h3 className="text-sm font-semibold">{t(copy.title)}</h3>
        <p className="mt-0.5 text-xs text-(--text-secondary)">{t(copy.where)}</p>
      </div>
      <ul className="flex flex-wrap gap-1.5" aria-label={t('Requirements', 'តម្រូវការ')}>
        {copy.needs.map(need => <li key={need.en} className="rounded-md bg-(--bg-surface) px-2 py-0.5 text-[11px] font-medium text-(--text-secondary)">{t(need)}</li>)}
      </ul>

      {picked && <div className="rounded-xl bg-(--bg-surface) p-2.5" aria-live="polite">
        {picked.checks ? <CheckList checks={picked.checks} /> : <p className="flex items-center gap-1.5 text-xs text-(--text-secondary)"><LoaderCircle size={14} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />{t('Checking…', 'កំពុងពិនិត្យ…')}</p>}
      </div>}

      <div className="mt-auto flex gap-2">
        <input ref={fileInput} id={inputId} name="image" type="file" accept={shopImageTypes(slot).join(',')} disabled={pending} onChange={choose} className="peer sr-only" />
        {picked ? <>
          <button type="submit" name="intent" value="upload" disabled={pending || blocked} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-(--primary) px-4 text-sm font-semibold text-(--text-invert) transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
            {pending ? <LoaderCircle size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}{pending ? t('Saving…', 'កំពុងរក្សាទុក…') : t('Save', 'រក្សាទុក')}
          </button>
          <button type="button" onClick={cancel} disabled={pending} aria-label={t('Cancel', 'បោះបង់')} title={t('Cancel', 'បោះបង់')} className={iconButton}><X size={16} aria-hidden="true" /></button>
        </> : <>
          <label htmlFor={inputId} className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-(--bg-border) px-4 text-sm font-medium transition-colors hover:border-(--primary) hover:text-(--primary) peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--primary)">
            <ImagePlus size={15} aria-hidden="true" />{currentUrl ? t('Replace', 'ជំនួស') : t('Upload', 'ផ្ទុកឡើង')}
          </label>
          {currentUrl && <button type="submit" name="intent" value="reset" disabled={pending} aria-label={t('Use built-in image', 'ប្រើរូបភាពលំនាំដើម')} title={t('Use built-in image', 'ប្រើរូបភាពលំនាំដើម')} className={`${iconButton} hover:text-(--danger)`}>
            {pending ? <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RotateCcw size={16} aria-hidden="true" />}
          </button>}
        </>}
      </div>
    </div>
  </form>
}

export function WebsiteImagesForm({ images, defaults }: { images: SlotUrls; defaults: SlotUrls }) {
  const { t } = useI18n()
  return <div className="grid gap-4">
    <div className="flex flex-col gap-3 rounded-2xl border border-(--bg-border) bg-(--bg-elevated) px-4 py-3 text-xs text-(--text-secondary) sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
      <span className="inline-flex items-center gap-1.5"><CircleCheck size={14} className="text-(--fresh)" aria-hidden="true" />{t('Hero: drink only, no background', 'រូបចម្បង៖ តែភេសជ្ជៈ គ្មានផ្ទៃខាងក្រោយ')}</span>
      <span className="inline-flex items-center gap-1.5"><CircleCheck size={14} className="text-(--fresh)" aria-hidden="true" />{t('Photo: landscape', 'រូបថត៖ ផ្តេក')}</span>
      <span className="inline-flex items-center gap-1.5"><CircleCheck size={14} className="text-(--fresh)" aria-hidden="true" />{t('Max 3 MB', 'អតិបរមា 3 MB')}</span>
      <details className="group sm:ml-auto">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-medium text-(--primary) [&::-webkit-details-marker]:hidden">
          {t('How to remove a background?', 'តើលុបផ្ទៃខាងក្រោយដោយរបៀបណា?')}<ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className="mt-2 max-w-sm leading-5">{t('Use Canva (Background Remover), remove.bg or Photoshop, then save as PNG.', 'ប្រើ Canva (Background Remover), remove.bg ឬ Photoshop រួចរក្សាទុកជា PNG។')}</p>
      </details>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <ImageSlotCard slot="hero" currentUrl={images.hero} defaultUrl={defaults.hero} />
      <ImageSlotCard slot="hero_second" currentUrl={images.hero_second} defaultUrl={images.hero ? null : defaults.hero_second} emptyText={t('Not used · only the main image shows', 'មិនបានប្រើ · បង្ហាញតែរូបភាពចម្បង')} />
      <ImageSlotCard slot="story" currentUrl={images.story} defaultUrl={defaults.story} />
    </div>
  </div>
}
