'use client'

import { useEffect, useState } from 'react'
import { MAX_MENU_IMAGE_BYTES, MENU_IMAGE_TYPES } from '@/lib/menu-image'

export default function ImageField({ initialUrl }: { initialUrl?: string }) {
  const [url, setUrl] = useState(initialUrl ?? '')
  const [preview, setPreview] = useState('')

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview) }
  }, [preview])

  return <div className="grid gap-3 rounded-xl border-[1px] border-dashed border-[var(--bg-border)] bg-[var(--bg-elevated)] p-4 sm:col-span-2">
    <label className="grid gap-2">Upload a photo <span className="text-[10px] font-normal text-[var(--text-secondary)]">Optional · choose a clear photo of the item</span>
      <input name="image" type="file" accept={MENU_IMAGE_TYPES.join(',')} className="w-full min-w-0 bg-[var(--bg-surface)]! text-xs! file:cursor-pointer file:font-medium" onChange={event => {
        const input = event.currentTarget
        const selected = input.files?.[0] ?? null
        input.setCustomValidity('')
        if (selected && (!MENU_IMAGE_TYPES.includes(selected.type) || selected.size > MAX_MENU_IMAGE_BYTES || selected.size === 0)) {
          input.setCustomValidity('Choose a JPEG, PNG, or WebP image up to 3 MB.')
          input.reportValidity()
          setPreview('')
          return
        }
        setPreview(selected ? URL.createObjectURL(selected) : '')
      }} />
    </label>
    <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">JPEG, PNG, or WebP · up to 3 MB. Uploaded when you save the item.</p>
    <label className="mt-1 grid gap-2">Or use an image link
      <input name="image_url" type="url" maxLength={2048} value={url} onChange={event => setUrl(event.target.value)} placeholder="https://example.com/photo.jpg" className="w-full bg-[var(--bg-surface)]!" />
    </label>
    <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">A selected file replaces the link. Clear the link to remove the current image.</p>
    {(preview || url) && <div className="flex items-center gap-4 border-t border-[var(--bg-border)] pt-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={preview || url} alt="Menu item preview" className="size-24 shrink-0 rounded-xl border-[1px] border-[var(--bg-border)] object-cover" />
      <div><p className="text-xs font-semibold">Photo preview</p><p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">This photo appears on your customer menu.</p></div>
    </div>}
  </div>
}
