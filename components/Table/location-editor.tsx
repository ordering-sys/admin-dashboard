'use client'

import { useEffect, useRef, useState } from 'react'
import { MapPin, X, LocateFixed, Plus, Minus, ShieldCheck, Save, LoaderCircle, AlertCircle } from 'lucide-react'
import type { Table } from '@/lib/types'
import { saveTableLocation } from '@/types/tables/location-actions';
import { useI18n } from '@/components/LanguageProvider'


// Web Mercator coordinates used by OpenStreetMap raster tiles.
function project(lat: number, lng: number, zoom: number) {
  const sin = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180)
  const size = 256 * 2 ** zoom
  return { x: (lng + 180) / 360 * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size }
}

export default function LocationEditor({ table, onClose, onSaved }: {
  table: Table; onClose: () => void; onSaved: (latitude: number, longitude: number, radius: number) => void
}) {
  const { t } = useI18n()
  const [latitude, setLatitude] = useState(String(table.latitude ?? 11.5564))
  const [longitude, setLongitude] = useState(String(table.longitude ?? 104.9282))
  const [radius, setRadius] = useState(String(table.radius_meters ?? 100))
  const [zoom, setZoom] = useState(16)
  const [locating, setLocating] = useState(false)
  const [saving, setSaving] = useState(false)
  const busy = locating || saving
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const lat = Number(latitude), lng = Number(longitude)
  const valid = latitude.trim() !== '' && longitude.trim() !== '' && Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
  const center = project(valid ? lat : 11.5564, valid ? lng : 104.9282, zoom)
  const tileX = Math.floor(center.x / 256), tileY = Math.floor(center.y / 256)
  const radiusPixels = Math.min(10000, Math.max(0, Number(radius) || 0) / (156543.03392 * Math.cos((valid ? Math.max(-85, Math.min(85, lat)) : 11.5564) * Math.PI / 180) / 2 ** zoom))

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { dialog?.close(); document.body.style.overflow = previousOverflow }
  }, [])

  function locate() {
    if (busy) return
    setError('')
    if (!navigator.geolocation) { setError(t('Location is not supported by this browser.', 'កម្មវិធីរុករកនេះមិនគាំទ្រទីតាំងទេ។')); return }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLatitude(coords.latitude.toFixed(6)); setLongitude(coords.longitude.toFixed(6)); setLocating(false)
    }, () => { setError(t('Unable to get location. Allow location access and use HTTPS.', 'មិនអាចទទួលទីតាំងបានទេ។ សូមអនុញ្ញាតការចូលប្រើទីតាំង និងប្រើ HTTPS។')); setLocating(false) },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })
  }

  return (
    <dialog ref={dialogRef} aria-labelledby="location-title" aria-describedby="location-description"
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
      onClick={event => { if (event.target === event.currentTarget && !busy) onClose() }}
      className="fixed inset-0 m-auto max-h-[calc(92*var(--dvh))] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border-[1px] border-(--bg-border) bg-(--bg-surface) p-0 text-(--text-primary) shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm sm:max-h-[calc(90*var(--dvh))]">
      <header className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-(--bg-border) bg-(--bg-surface) px-5 py-5 sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><MapPin size={22} aria-hidden="true" /></span>
          <div className="min-w-0"><p className="text-[9px] font-semibold tracking-[0.14em] text-(--primary)">{t('TABLE LOCATION', 'ទីតាំងតុ')}</p><h2 id="location-title" className="mt-1 wrap-break-word text-xl font-semibold leading-snug">{t('QR location', 'ទីតាំង QR')} · {table.number}</h2><p id="location-description" className="mt-1 text-xs leading-relaxed text-(--text-secondary)">{t('Choose where guests can scan and place an order.', 'ជ្រើសរើសកន្លែងដែលភ្ញៀវអាចស្កេន និងកុម្ម៉ង់បាន។')}</p></div>
        </div>
        <button type="button" onClick={onClose} disabled={busy} aria-label={t('Close location settings', 'បិទការកំណត់ទីតាំង')} autoFocus className="grid size-11 shrink-0 place-items-center rounded-lg text-(--text-secondary) transition-colors hover:bg-(--bg-elevated)"><X size={20} /></button>
      </header>

      <form className="rounded-none! border-0!" onSubmit={async event => {
        event.preventDefault()
        if (busy) return
        if (!valid) { setError(t('Enter valid latitude and longitude.', 'សូមបញ្ចូលរយៈទទឹង និងរយៈបណ្តោយត្រឹមត្រូវ។')); return }
        setSaving(true); setError('')
        try {
          const result = await saveTableLocation(table.id, lat, lng, Number(radius))
          if (result.error) setError(result.error)
          else onSaved(lat, lng, Number(radius))
        } catch { setError(t('Unable to save location. Please try again.', 'មិនអាចរក្សាទុកទីតាំងបានទេ។ សូមព្យាយាមម្តងទៀត។')) }
        finally { setSaving(false) }
      }}>
        <div className="space-y-6 px-5 py-5 sm:px-6 sm:py-6">
          <section aria-labelledby="map-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-3"><h3 id="map-heading" className="text-sm font-semibold">{t('Shop location', 'ទីតាំងហាង')}</h3><span className="text-[10px] text-(--text-secondary)">{t('Click the map to move the pin', 'ចុចលើផែនទី ដើម្បីផ្លាស់ទីម្ជុល')}</span></div>
            <div className="relative h-60 overflow-hidden rounded-xl border-[1px] border-(--bg-border) bg-(--bg-elevated) sm:h-[290px]">
              <div className="absolute inset-0 cursor-crosshair" aria-label={t('Shop location map. Use the latitude and longitude fields below to set the pin with a keyboard.', 'ផែនទីទីតាំងហាង។ ប្រើវាលរយៈទទឹង និងរយៈបណ្តោយខាងក្រោម ដើម្បីកំណត់ម្ជុលដោយក្តារចុច។')}
                onClick={event => {
                  if (busy) return
                  const rect = event.currentTarget.getBoundingClientRect()
                  // Screen pixels → map pixels (the dashboard may be zoomed on wide screens).
                  const scale = rect.width ? event.currentTarget.offsetWidth / rect.width : 1
                  const x = center.x + (event.clientX - rect.left - rect.width / 2) * scale
                  const y = center.y + (event.clientY - rect.top - rect.height / 2) * scale
                  const size = 256 * 2 ** zoom
                  setLongitude((((x / size * 360 + 180) % 360 + 360) % 360 - 180).toFixed(6))
                  setLatitude((Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) * 180 / Math.PI).toFixed(6))
                }}>
                {[-2, -1, 0, 1, 2].flatMap(dx => [-1, 0, 1].map(dy => {
                  const x = tileX + dx, y = tileY + dy, count = 2 ** zoom
                  if (y < 0 || y >= count) return null
                  // eslint-disable-next-line @next/next/no-img-element
                  return <img key={zoom + '/' + x + '/' + y} alt="" draggable={false} width={256} height={256}
                    src={'https://tile.openstreetmap.org/' + zoom + '/' + ((x % count) + count) % count + '/' + y + '.png'}
                    style={{ position: 'absolute', maxWidth: 'none', left: 'calc(50% + ' + (x * 256 - center.x) + 'px)', top: 'calc(50% + ' + (y * 256 - center.y) + 'px)' }} />
                }))}
                <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2px] border-[#d97706] bg-[#f59e0b]/20" style={{ width: radiusPixels * 2, height: radiusPixels * 2 }} />
                <span className="pointer-events-none absolute left-1/2 top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] border-[#ffffff] bg-[#dc2626] text-[#ffffff] shadow-lg"><MapPin size={17} strokeWidth={2.5} aria-hidden="true" /></span>
              </div>
              <div className="absolute left-3 top-3 flex flex-col overflow-hidden rounded-lg border-[1px] border-[#e2e8f0] bg-[#ffffff] text-[#334155] shadow-md">
                <button type="button" aria-label={t('Zoom in', 'ពង្រីក')} title={t('Zoom in', 'ពង្រីក')} disabled={busy || zoom >= 19} className="grid size-11 place-items-center hover:bg-[#f1f5f9]" onClick={() => setZoom(Math.min(19, zoom + 1))}><Plus size={18} /></button>
                <button type="button" aria-label={t('Zoom out', 'បង្រួម')} title={t('Zoom out', 'បង្រួម')} disabled={busy || zoom <= 2} className="grid size-11 place-items-center border-t border-[#e2e8f0] hover:bg-[#f1f5f9]" onClick={() => setZoom(Math.max(2, zoom - 1))}><Minus size={18} /></button>
              </div>
              <span className="pointer-events-none absolute bottom-6 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#ffffff]/95 px-2.5 py-1.5 text-[10px] font-medium text-[#92400e] shadow-sm"><span className="size-1.5 rounded-full bg-[#d97706]" />{t(`${radius || '0'} m ordering area`, `តំបន់កុម្ម៉ង់ ${radius || '0'} ម`)}</span>
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute bottom-0 right-0 bg-[#ffffff]/95 px-1.5 py-0.5 text-[10px] text-[#334155]">{t('© OpenStreetMap contributors', '© អ្នករួមចំណែក OpenStreetMap')}</a>
            </div>
            <button type="button" onClick={locate} disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border-[1px] border-(--bg-border) bg-(--bg-elevated) px-4 py-2.5 text-xs font-semibold text-(--text-primary) transition-colors hover:border-(--primary) hover:text-(--primary)">
              {locating ? <LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <LocateFixed size={17} aria-hidden="true" />}{locating ? t('Finding your location…', 'កំពុងស្វែងរកទីតាំងរបស់អ្នក…') : t('Use my current location', 'ប្រើទីតាំងបច្ចុប្បន្នរបស់ខ្ញុំ')}
            </button>
          </section>

          <section aria-labelledby="coordinates-heading" className="space-y-3">
            <div><h3 id="coordinates-heading" className="text-sm font-semibold">{t('Exact coordinates', 'កូអរដោនេពិតប្រាកដ')}</h3><p className="mt-1 text-xs text-(--text-secondary)">{t('Fine-tune the pin by entering latitude and longitude.', 'កែសម្រួលម្ជុលដោយបញ្ចូលរយៈទទឹង និងរយៈបណ្តោយ។')}</p></div>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              <label htmlFor="qr-latitude" className="block text-xs text-(--text-secondary)">{t('Latitude', 'រយៈទទឹង')}<input id="qr-latitude" className="mt-1.5 block w-full font-mono tabular-nums" type="number" step="any" min="-90" max="90" required disabled={busy} value={latitude} onChange={event => setLatitude(event.target.value)} /></label>
              <label htmlFor="qr-longitude" className="block text-xs text-(--text-secondary)">{t('Longitude', 'រយៈបណ្តោយ')}<input id="qr-longitude" className="mt-1.5 block w-full font-mono tabular-nums" type="number" step="any" min="-180" max="180" required disabled={busy} value={longitude} onChange={event => setLongitude(event.target.value)} /></label>
            </div>
          </section>

          <section aria-labelledby="radius-heading" className="space-y-3 border-t border-(--bg-border) pt-5">
            <div><h3 id="radius-heading" className="text-sm font-semibold">{t('Allowed ordering radius', 'កាំកុម្ម៉ង់ដែលអនុញ្ញាត')}</h3><p id="radius-hint" className="mt-1 text-xs leading-relaxed text-(--text-secondary)">{t('Guests must be within this distance of your map pin.', 'ភ្ញៀវត្រូវនៅក្នុងចម្ងាយនេះពីម្ជុលលើផែនទីរបស់អ្នក។')}</p></div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label htmlFor="qr-radius" className="relative block min-w-0 flex-1"><span className="sr-only">{t('Allowed radius in meters', 'កាំដែលអនុញ្ញាតគិតជាម៉ែត្រ')}</span><input id="qr-radius" className="block w-full pr-20! font-mono tabular-nums" type="number" min="10" max="1000" required disabled={busy} value={radius} onChange={event => setRadius(event.target.value)} aria-describedby="radius-hint radius-note" /><span className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 text-xs font-normal text-(--text-secondary)">{t('meters', 'ម៉ែត្រ')}</span></label>
              <div className="flex gap-2" role="group" aria-label={t('Suggested ordering radii', 'កាំកុម្ម៉ង់ដែលណែនាំ')}>{[50, 100, 200].map(value => <button key={value} type="button" disabled={busy} aria-pressed={Number(radius) === value} onClick={() => setRadius(String(value))} className="flex-1 rounded-lg border-[1px] border-(--bg-border) px-3 py-2 text-xs font-medium text-(--text-secondary) transition-colors hover:border-(--primary) aria-pressed:border-(--primary) aria-pressed:bg-(--primary-glow) aria-pressed:text-(--primary)">{t(`${value} m`, `${value} ម`)}</button>)}</div>
            </div>
            <p id="radius-note" className="flex items-start gap-2 rounded-lg bg-(--primary-glow) p-3 text-[11px] leading-relaxed text-(--text-secondary)"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-(--primary)" aria-hidden="true" />{t('Start with 100 meters and test inside your shop. Indoor GPS accuracy can vary.', 'ចាប់ផ្តើមពី 100 ម៉ែត្រ ហើយសាកល្បងនៅក្នុងហាងរបស់អ្នក។ ភាពត្រឹមត្រូវ GPS ក្នុងអគារអាចប្រែប្រួល។')}</p>
          </section>
          {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-3 text-xs leading-relaxed text-(--danger)"><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{error}</p>}
        </div>

        <footer className="sticky bottom-0 z-20 flex flex-col gap-3 border-t border-(--bg-border) bg-(--bg-surface) px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-[10px] leading-relaxed text-(--text-secondary)">{t('Changes also apply to existing printed QR codes.', 'ការផ្លាស់ប្តូរក៏អនុវត្តចំពោះកូដ QR ដែលបានបោះពុម្ពរួចដែរ។')}</p>
          <div className="flex gap-3"><button type="button" disabled={busy} onClick={onClose} className="flex-1 rounded-lg border-[1px] border-(--bg-border) px-4 py-3 text-xs font-medium hover:bg-(--bg-elevated) sm:flex-none">{t('Cancel', 'បោះបង់')}</button><button type="submit" disabled={busy} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-(--primary) px-5 py-3 text-xs font-semibold text-(--text-invert) transition-[filter] hover:brightness-110 sm:flex-none">{saving ? <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}{saving ? t('Saving…', 'កំពុងរក្សាទុក…') : t('Save location', 'រក្សាទុកទីតាំង')}</button></div>
        </footer>
      </form>
    </dialog>
  )
}
