'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { QrCode, Upload, Link, Trash2, CheckCircle2, AlertCircle, LoaderCircle } from 'lucide-react'
import { updateReceiptQr } from './actions'
import type { ProfileState } from './actions'
import { MAX_MENU_IMAGE_BYTES, MENU_IMAGE_TYPES } from '@/lib/menu-image'
import { useI18n } from '@/components/LanguageProvider'

const inputClass =
  'w-full rounded-xl border border-(--bg-border) bg-(--bg-surface) px-4 py-2.5 text-sm text-(--text-primary) transition-[border-color,box-shadow] duration-150 focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]'

const INITIAL: ProfileState = { message: '', success: false }

export function ReceiptQrForm({ currentUrl }: { currentUrl: string | null }) {
  const { t } = useI18n()
  const [state, dispatch, pending] = useActionState(updateReceiptQr, INITIAL)
  const [preview, setPreview] = useState<string>('')
  const [urlValue, setUrlValue] = useState(currentUrl ?? '')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Revoke blob URL on cleanup
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  // Sync the URL field when the server revalidates with a new value (adjusting state during
  // render, React's recommended pattern, instead of an effect that renders twice).
  const [syncedUrl, setSyncedUrl] = useState(currentUrl)
  if (syncedUrl !== currentUrl) {
    setSyncedUrl(currentUrl)
    setUrlValue(currentUrl ?? '')
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0] ?? null
    e.currentTarget.setCustomValidity('')
    if (preview) { URL.revokeObjectURL(preview); setPreview('') }
    if (!file) return
    if (!MENU_IMAGE_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_MENU_IMAGE_BYTES) {
      e.currentTarget.setCustomValidity(t('Choose a JPEG, PNG or WebP image up to 3 MB.', 'សូមជ្រើសរើសរូបភាព JPEG, PNG ឬ WebP មិនលើសពី 3 MB។'))
      e.currentTarget.reportValidity()
      return
    }
    setPreview(URL.createObjectURL(file))
    // Clear the URL field — file takes priority
    setUrlValue('')
  }

  function handleClear() {
    if (preview) { URL.revokeObjectURL(preview); setPreview('') }
    if (fileInputRef.current) fileInputRef.current.value = ''
    setUrlValue('')
  }

  const displayImage = preview || urlValue || null

  return (
    <form action={dispatch} className="rounded-none! border-0! space-y-5">
      {/* File upload */}
      <label className="flex flex-col gap-2 text-xs font-semibold text-(--text-primary)">
        <span className="flex items-center gap-1.5">
          <Upload size={13} aria-hidden="true" />
          {t('Upload QR image', 'ផ្ទុករូបភាព QR ឡើង')}
        </span>
        <input
          ref={fileInputRef}
          name="qr_file"
          type="file"
          accept={MENU_IMAGE_TYPES.join(',')}
          disabled={pending}
          onChange={handleFileChange}
          className="w-full min-w-0 rounded-xl! bg-(--bg-surface)! text-xs! file:cursor-pointer file:font-semibold"
        />
        <span className="text-[11px] font-normal text-(--text-secondary)">
          {t('JPEG, PNG or WebP, up to 3 MB. Uploaded to your media storage.', 'JPEG, PNG ឬ WebP មិនលើសពី 3 MB។ ផ្ទុកឡើងទៅកន្លែងផ្ទុកឯកសាររបស់អ្នក។')}
        </span>
      </label>

      {/* URL input */}
      <label className="flex flex-col gap-2 text-xs font-semibold text-(--text-primary)">
        <span className="flex items-center gap-1.5">
          <Link size={13} aria-hidden="true" />
          {t('Or use an image URL', 'ឬប្រើ URL រូបភាព')}
        </span>
        <input
          name="qr_url"
          type="url"
          placeholder="https://example.com/qr-code.png"
          value={urlValue}
          onChange={(e) => setUrlValue(e.target.value)}
          disabled={pending}
          maxLength={2048}
          className={inputClass}
        />
        <span className="text-[11px] font-normal text-(--text-secondary)">
          {t('A selected file replaces the URL. Must be a public HTTPS link.', 'ឯកសារដែលបានជ្រើសនឹងជំនួស URL។ ត្រូវតែជាតំណ HTTPS សាធារណៈ។')}
        </span>
      </label>

      {/* Preview */}
      {displayImage && (
        <div className="flex items-start gap-4 rounded-2xl border border-(--bg-border) bg-(--bg-elevated) p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displayImage}
            alt={t('QR code preview', 'មើលកូដ QR ជាមុន')}
            className="size-24 shrink-0 rounded-xl border border-(--bg-border) object-contain bg-white"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-(--text-primary)">{t('QR preview', 'មើល QR ជាមុន')}</p>
            <p className="mt-1 text-xs leading-relaxed text-(--text-secondary)">
              {t('This image will appear at the bottom of every printed ticket.', 'រូបភាពនេះនឹងបង្ហាញនៅខាងក្រោមប័ណ្ណដែលបានបោះពុម្ពនីមួយៗ។')}
            </p>
            <button
              type="button"
              onClick={handleClear}
              disabled={pending}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-(--bg-border) px-3 py-1.5 text-xs font-medium text-(--text-secondary) hover:bg-(--bg-surface) hover:text-(--danger) transition-colors"
            >
              <Trash2 size={12} aria-hidden="true" />
              {t('Remove', 'ដកចេញ')}
            </button>
          </div>
        </div>
      )}

      {/* Feedback */}
      {state.message && (
        <p
          role="alert"
          className={`flex items-start gap-2 rounded-xl px-4 py-3 text-xs leading-relaxed ${
            state.success
              ? 'bg-(--fresh-glow) text-(--fresh)'
              : 'bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] text-(--danger)'
          }`}
        >
          {state.success
            ? <CheckCircle2 size={15} className="shrink-0 mt-px" aria-hidden="true" />
            : <AlertCircle size={15} className="shrink-0 mt-px" aria-hidden="true" />}
          {state.message}
        </p>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-(--bg-border) pt-5">
        {(displayImage || currentUrl) && (
          <button
            type="submit"
            name="qr_url"
            value=""
            disabled={pending}
            formNoValidate
            className="inline-flex items-center gap-2 rounded-xl border border-(--bg-border) px-4 py-2.5 text-sm font-medium text-(--text-secondary) hover:bg-(--bg-surface) hover:text-(--danger) transition-colors"
            onClick={handleClear}
          >
            <Trash2 size={15} aria-hidden="true" />
            {t('Remove QR', 'ដក QR ចេញ')}
          </button>
        )}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-xl bg-(--primary) px-5 py-2.5 text-sm font-semibold text-(--text-invert) hover:opacity-90 transition-opacity"
        >
          {pending
            ? <LoaderCircle size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            : <QrCode size={15} aria-hidden="true" />}
          {pending ? t('Saving…', 'កំពុងរក្សាទុក…') : t('Save QR code', 'រក្សាទុកកូដ QR')}
        </button>
      </div>
    </form>
  )
}
