'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { QrCode, Upload, Link, Trash2, CheckCircle2, AlertCircle, LoaderCircle } from 'lucide-react'
import { updateReceiptQr } from './actions'
import type { ProfileState } from './actions'
import { MAX_MENU_IMAGE_BYTES, MENU_IMAGE_TYPES } from '@/lib/menu-image'

const inputClass =
  'w-full rounded-xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--text-primary)] transition-[border-color,box-shadow] duration-150 focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]'

const INITIAL: ProfileState = { message: '', success: false }

export function ReceiptQrForm({ currentUrl }: { currentUrl: string | null }) {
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
      e.currentTarget.setCustomValidity('Choose a JPEG, PNG or WebP image up to 3 MB.')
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
      <label className="flex flex-col gap-2 text-xs font-semibold text-[var(--text-primary)]">
        <span className="flex items-center gap-1.5">
          <Upload size={13} aria-hidden="true" />
          Upload QR image
        </span>
        <input
          ref={fileInputRef}
          name="qr_file"
          type="file"
          accept={MENU_IMAGE_TYPES.join(',')}
          disabled={pending}
          onChange={handleFileChange}
          className="w-full min-w-0 rounded-xl! bg-[var(--bg-surface)]! text-xs! file:cursor-pointer file:font-semibold"
        />
        <span className="text-[11px] font-normal text-[var(--text-secondary)]">
          JPEG, PNG or WebP, up to 3 MB. Uploaded to your media storage.
        </span>
      </label>

      {/* URL input */}
      <label className="flex flex-col gap-2 text-xs font-semibold text-[var(--text-primary)]">
        <span className="flex items-center gap-1.5">
          <Link size={13} aria-hidden="true" />
          Or use an image URL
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
        <span className="text-[11px] font-normal text-[var(--text-secondary)]">
          A selected file replaces the URL. Must be a public HTTPS link.
        </span>
      </label>

      {/* Preview */}
      {displayImage && (
        <div className="flex items-start gap-4 rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displayImage}
            alt="QR code preview"
            className="size-24 shrink-0 rounded-xl border border-[var(--bg-border)] object-contain bg-white"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[var(--text-primary)]">QR preview</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              This image will appear at the bottom of every printed ticket.
            </p>
            <button
              type="button"
              onClick={handleClear}
              disabled={pending}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--bg-border)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--danger)] transition-colors"
            >
              <Trash2 size={12} aria-hidden="true" />
              Remove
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
              ? 'bg-[var(--fresh-glow)] text-[var(--fresh)]'
              : 'bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] text-[var(--danger)]'
          }`}
        >
          {state.success
            ? <CheckCircle2 size={15} className="shrink-0 mt-px" aria-hidden="true" />
            : <AlertCircle size={15} className="shrink-0 mt-px" aria-hidden="true" />}
          {state.message}
        </p>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--bg-border)] pt-5">
        {(displayImage || currentUrl) && (
          <button
            type="submit"
            name="qr_url"
            value=""
            disabled={pending}
            formNoValidate
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--bg-border)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--danger)] transition-colors"
            onClick={handleClear}
          >
            <Trash2 size={15} aria-hidden="true" />
            Remove QR
          </button>
        )}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--text-invert)] hover:opacity-90 transition-opacity"
        >
          {pending
            ? <LoaderCircle size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            : <QrCode size={15} aria-hidden="true" />}
          {pending ? 'Saving…' : 'Save QR code'}
        </button>
      </div>
    </form>
  )
}
