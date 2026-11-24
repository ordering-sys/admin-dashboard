'use client'

import { useEffect, useState } from 'react'
import { MAX_MENU_IMAGE_BYTES, MENU_IMAGE_TYPES } from '@/lib/menu-image'
import { useI18n } from '@/components/LanguageProvider'

export default function ImageField({ initialUrl }: { initialUrl?: string }) {
  const { t } = useI18n()
  const [url, setUrl] = useState(initialUrl ?? '')
  const [preview, setPreview] = useState('')

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview) }
  }, [preview])

  return <div className="grid gap-4 sm:col-span-2">
    <label className="grid gap-2 text-xs font-semibold">{t('Upload a photo', 'ផ្ទុករូបថតឡើង')} <span className="text-xs font-normal text-(--text-secondary)">{t('Choose a clear image of your item.', 'ជ្រើសរើសរូបភាពច្បាស់នៃមុខម្ហូបរបស់អ្នក។')}</span>
      <input name="image" type="file" accept={MENU_IMAGE_TYPES.join(',')} className="w-full min-w-0 rounded-xl! bg-(--bg-surface)! text-xs! file:cursor-pointer file:font-semibold" onChange={event => {
        const input = event.currentTarget
        const selected = input.files?.[0] ?? null
        input.setCustomValidity('')
        if (selected && (!MENU_IMAGE_TYPES.includes(selected.type) || selected.size > MAX_MENU_IMAGE_BYTES || selected.size === 0)) {
          input.setCustomValidity(t('Choose a JPEG, PNG, or WebP image up to 3 MB.', 'សូមជ្រើសរើសរូបភាព JPEG, PNG ឬ WebP មិនលើសពី 3 MB។'))
          input.reportValidity()
          setPreview('')
          return
        }
        setPreview(selected ? URL.createObjectURL(selected) : '')
      }} />
    </label>
    <p className="text-[11px] leading-relaxed text-(--text-secondary)">{t('JPEG, PNG or WebP, up to 3 MB. The image uploads when you save.', 'JPEG, PNG ឬ WebP មិនលើសពី 3 MB។ រូបភាពនឹងផ្ទុកឡើងនៅពេលអ្នករក្សាទុក។')}</p>
    <label className="grid gap-2 text-xs font-semibold">{t('Or use an image link', 'ឬប្រើតំណរូបភាព')}
      <input name="image_url" type="url" maxLength={2048} value={url} onChange={event => setUrl(event.target.value)} placeholder="https://example.com/photo.jpg" className="w-full bg-(--bg-surface)!" />
    </label>
    <p className="text-[11px] leading-relaxed text-(--text-secondary)">{t('A selected file replaces the link. Clear the link to remove the current image.', 'ឯកសារដែលបានជ្រើសនឹងជំនួសតំណ។ សម្អាតតំណ ដើម្បីដករូបភាពបច្ចុប្បន្នចេញ។')}</p>
    {(preview || url) && <div className="flex items-center gap-4 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={preview || url} alt={t('Menu item preview', 'មើលរូបមុខម្ហូបជាមុន')} className="size-20 shrink-0 rounded-lg border-[1px] border-(--bg-border) object-cover" />
      <div><p className="text-xs font-semibold">{t('Photo preview', 'មើលរូបថតជាមុន')}</p><p className="mt-1 text-[11px] leading-relaxed text-(--text-secondary)">{t('This photo appears on your customer menu.', 'រូបថតនេះបង្ហាញនៅលើម៉ឺនុយរបស់ភ្ញៀវ។')}</p></div>
    </div>}
  </div>
}
