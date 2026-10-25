'use client'

import { useState } from 'react'
import type { Table } from '@/lib/types'
import { saveTableLocation } from './location-actions'

// Web Mercator coordinates used by OpenStreetMap raster tiles.
function project(lat: number, lng: number, zoom: number) {
  const sin = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180)
  const size = 256 * 2 ** zoom
  return { x: (lng + 180) / 360 * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size }
}

export default function LocationEditor({ table, onClose, onSaved }: {
  table: Table; onClose: () => void; onSaved: (latitude: number, longitude: number, radius: number) => void
}) {
  const [latitude, setLatitude] = useState(String(table.latitude ?? 11.5564))
  const [longitude, setLongitude] = useState(String(table.longitude ?? 104.9282))
  const [radius, setRadius] = useState(String(table.radius_meters ?? 100))
  const [zoom, setZoom] = useState(16)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lat = Number(latitude), lng = Number(longitude)
  const valid = latitude.trim() !== '' && longitude.trim() !== '' && Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
  const center = project(valid ? lat : 11.5564, valid ? lng : 104.9282, zoom)
  const tileX = Math.floor(center.x / 256), tileY = Math.floor(center.y / 256)
  const radiusPixels = Math.min(10000, Math.max(0, Number(radius) || 0) / (156543.03392 * Math.cos((valid ? Math.max(-85, Math.min(85, lat)) : 11.5564) * Math.PI / 180) / 2 ** zoom))

  function locate() {
    setError('')
    if (!navigator.geolocation) { setError('Location is not supported by this browser.'); return }
    setBusy(true)
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLatitude(coords.latitude.toFixed(6)); setLongitude(coords.longitude.toFixed(6)); setBusy(false)
    }, () => { setError('Unable to get location. Allow location access and use HTTPS.'); setBusy(false) },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })
  }

  return <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
    <section role="dialog" aria-modal="true" aria-label={`Location for ${table.number}`} className="bg-white rounded-2xl p-6 max-w-xl w-full max-h-[90vh] overflow-y-auto space-y-4">
      <h2 className="text-2xl font-bold">QR location · {table.number}</h2>
      <p className="text-sm text-gray-600">Click the map to place the pin, enter coordinates, or use your current location. All scans for this table must be within the allowed radius.</p>
      <div className="relative overflow-hidden rounded-lg bg-gray-100" style={{ height: 280 }}>
        <div role="button" tabIndex={0} aria-label="Select location on map. Coordinates can also be entered below."
          className="absolute inset-0 cursor-crosshair"
          onClick={event => {
            const rect = event.currentTarget.getBoundingClientRect()
            const x = center.x + event.clientX - rect.left - rect.width / 2
            const y = center.y + event.clientY - rect.top - rect.height / 2
            const size = 256 * 2 ** zoom
            setLongitude((((x / size * 360 + 180) % 360 + 360) % 360 - 180).toFixed(6))
            setLatitude((Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) * 180 / Math.PI).toFixed(6))
          }}>
          {[-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dy => {
            const x = tileX + dx, y = tileY + dy, count = 2 ** zoom
            if (y < 0 || y >= count) return null
            // eslint-disable-next-line @next/next/no-img-element
            return <img key={`${zoom}/${x}/${y}`} alt="" draggable={false} width={256} height={256}
              src={`https://tile.openstreetmap.org/${zoom}/${((x % count) + count) % count}/${y}.png`}
              style={{ position: 'absolute', maxWidth: 'none', left: `calc(50% + ${x * 256 - center.x}px)`, top: `calc(50% + ${y * 256 - center.y}px)` }} />
          }))}
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-amber-600 bg-amber-500/20 rounded-full pointer-events-none" style={{ width: radiusPixels * 2, height: radiusPixels * 2 }} />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 bg-red-600 border-2 border-white rounded-full shadow-lg pointer-events-none" />
        </div>
        <div className="absolute top-2 left-2 flex gap-2">
          <button type="button" aria-label="Zoom in" className="bg-white rounded p-2 shadow" onClick={() => setZoom(Math.min(19, zoom + 1))}>+</button>
          <button type="button" aria-label="Zoom out" className="bg-white rounded p-2 shadow" onClick={() => setZoom(Math.max(2, zoom - 1))}>−</button>
        </div>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute bottom-0 right-0 text-xs bg-white/90 px-1">© OpenStreetMap contributors</a>
      </div>
      <button type="button" onClick={locate} disabled={busy} className="text-amber-700 underline">Use my current location</button>
      <form className="space-y-4" onSubmit={async event => {
        event.preventDefault()
        if (!valid) { setError('Enter valid latitude and longitude.'); return }
        setBusy(true); setError('')
        try {
          const result = await saveTableLocation(table.id, lat, lng, Number(radius))
          if (result.error) setError(result.error)
          else onSaved(lat, lng, Number(radius))
        } catch { setError('Unable to save location. Please try again.') }
        finally { setBusy(false) }
      }}>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">Latitude<input className="block w-full border rounded p-2" type="number" step="any" min="-90" max="90" required value={latitude} onChange={e => setLatitude(e.target.value)} /></label>
          <label className="text-sm">Longitude<input className="block w-full border rounded p-2" type="number" step="any" min="-180" max="180" required value={longitude} onChange={e => setLongitude(e.target.value)} /></label>
        </div>
        <label className="block text-sm">Allowed radius (meters)<input className="block w-full border rounded p-2" type="number" min="10" max="1000" required value={radius} onChange={e => setRadius(e.target.value)} /></label>
        <p className="text-xs text-gray-500">100 meters is a useful starting point for indoor GPS. Existing printed QR codes use the latest saved location.</p>
        {error && <p role="alert" className="text-red-600">{error}</p>}
        <div className="flex gap-3"><button type="button" disabled={busy} onClick={onClose} className="border rounded px-4 py-3">Cancel</button><button disabled={busy} className="bg-amber-600 text-white rounded px-4 py-3">{busy ? 'Please wait…' : 'Save location'}</button></div>
      </form>
    </section>
  </div>
}
