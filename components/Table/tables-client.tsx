'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Plus, Download, Trash2, RefreshCw, Eye, QrCode, MapPin, Search, X, ArrowUpRight, Printer, ShieldCheck, AlertCircle, LoaderCircle, Check } from 'lucide-react'
import QRCode from 'qrcode'
import LocationEditor from './location-editor'
import { createClient } from '@/lib/supabase/client'
import type { Table } from '@/lib/types'

export default function TablesClient() {
  const [tables, setTables] = useState<Table[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedTable, setSelectedTable] = useState<Table | null>(null)
  const [locationTable, setLocationTable] = useState<Table | null>(null)

  const [supabase] = useState(() => createClient())
  const [search, setSearch] = useState('')
  const [loadError, setLoadError] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  const loadTables = useCallback(() => {
    return Promise.resolve(supabase.from('tables').select('*').order('number', { ascending: true }))
      .then(({ data, error }) => {
        if (error) throw error
        setTables(data || [])
        setLoadError('')
      })
      .catch(error => {
        console.error('Failed to load tables:', error)
        setLoadError('Unable to load tables. Please try again.')
      })
      .finally(() => setLoading(false))
  }, [supabase])

  useEffect(() => {
    void loadTables()
  }, [loadTables])

  async function createTable(tableNumber: string) {
    if (creating) return
    setCreating(true)
    setCreateError('')
    const token = crypto.randomUUID()
    
    try {
      const { data, error } = await supabase
        .from('tables')
        .insert({
          number: tableNumber,
          token,
          active: true
        })
        .select()
        .single()

      if (error) {
        console.error('Supabase error:', error)
        setCreateError('Unable to create this table. Check that the name is unique and try again.')
        return
      }
      setTables(prev => [...prev, data])
      setShowAddModal(false)
      setLocationTable(data)
    } catch (error) {
      console.error('Failed to create table:', error)
      setCreateError('Unable to create this table. Please try again.')
    } finally {
      setCreating(false)
    }
  }

  async function deleteTable(id: string) {
    if (!confirm('Delete this table?')) return

    try {
      const { error } = await supabase
        .from('tables')
        .delete()
        .eq('id', id)

      if (error) throw error
      setTables(prev => prev.filter(t => t.id !== id))
    } catch (error) {
      console.error('Failed to delete table:', error)
      alert('Unable to delete this table. Please try again.')
    }
  }

  async function regenerateToken(table: Table) {
    if (!confirm(`Regenerate QR code for ${table.number}? Old QR codes will stop working.`)) return

    const newToken = crypto.randomUUID()

    try {
      const { error } = await supabase
        .from('tables')
        .update({ token: newToken })
        .eq('id', table.id)

      if (error) throw error
      
      setTables(prev => prev.map(t => 
        t.id === table.id ? { ...t, token: newToken } : t
      ))
    } catch (error) {
      console.error('Failed to regenerate token:', error)
      alert('Unable to regenerate the QR code. Please try again.')
    }
  }

  const filteredTables = tables.filter(table => table.number.toLowerCase().includes(search.trim().toLowerCase()))
  const locationCount = tables.filter(table => table.latitude != null && table.longitude != null).length

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-[var(--primary)]"><QrCode size={14} aria-hidden="true" /> GUEST EXPERIENCE</span>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text-primary)]">Tables & QR codes</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">A place for every guest. Set up your tables and let the ordering begin.</p>
        </div>
        <button onClick={() => { setCreateError(''); setShowAddModal(true) }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] transition-[filter] hover:brightness-110">
          <Plus size={18} aria-hidden="true" /> Add table
        </button>
      </header>

      <section aria-labelledby="tables-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="tables-heading" className="text-lg font-semibold text-[var(--text-primary)]">Your tables <span className="ml-1 text-sm font-normal text-[var(--text-secondary)]">{loading || loadError ? '' : '(' + filteredTables.length + ')'}</span></h2>
          <div className="relative w-full sm:max-w-xs">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[var(--text-secondary)]" aria-hidden="true" />
            <input type="search" aria-label="Search tables" placeholder="Search by table name…" value={search} onChange={event => setSearch(event.target.value)} className="w-full pl-10! pr-3! py-2.5!" />
          </div>
        </div>

        {loading ? <div role="status" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><span className="sr-only">Loading tables…</span>{[1, 2, 3].map(index => <div key={index} className="h-72 animate-pulse rounded-2xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-elevated)] motion-reduce:animate-none" />)}</div>
          : loadError ? <div role="alert" className="rounded-2xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-surface)] p-8 text-center"><AlertCircle className="mx-auto mb-3 text-[var(--danger)]" /><p>{loadError}</p><button onClick={() => { setLoading(true); void loadTables() }} className="mt-3 text-sm font-semibold text-[var(--primary)]">Try again</button></div>
          : filteredTables.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filteredTables.map(table => <TableCard key={table.id} table={table} onDelete={() => deleteTable(table.id)} onRegenerate={() => regenerateToken(table)} onView={() => table.latitude == null || table.longitude == null ? setLocationTable(table) : setSelectedTable(table)} onLocation={() => setLocationTable(table)} />)}</div>
          : <div className="rounded-2xl border-[1px] border-dashed border-[var(--bg-border)] bg-[var(--bg-surface)] px-6 py-14 text-center"><span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-[var(--primary-glow)] text-[var(--primary)]"><QrCode size={27} aria-hidden="true" /></span><h3 className="text-lg font-semibold">{tables.length ? 'No matching tables' : 'Welcome your first table'}</h3><p className="mt-2 text-sm text-[var(--text-secondary)]">{tables.length ? 'Try another table name or clear your search.' : 'Create a table, set its location and print a QR code for your guests.'}</p><button onClick={() => { if (tables.length) setSearch(''); else { setCreateError(''); setShowAddModal(true) } }} className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)]">{tables.length ? 'Clear search' : 'Add your first table'}</button></div>}
      </section>

      {locationTable && <LocationEditor table={locationTable} onClose={() => setLocationTable(null)} onSaved={(latitude, longitude, radius) => {
        setTables(previous => previous.map(t => t.id === locationTable.id ? { ...t, latitude, longitude, radius_meters: radius } : t))
        setLocationTable(null)
      }} />}
      {showAddModal && <AddTableModal onClose={() => setShowAddModal(false)} onCreate={createTable} busy={creating} error={createError} />}
      {selectedTable && <QRPreviewModal key={selectedTable.token} table={selectedTable} onClose={() => setSelectedTable(null)} />}
    </div>
  )
}

function TableDialog({ children, titleId, onClose }: { children: ReactNode; titleId: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { dialog?.close(); document.body.style.overflow = previousOverflow }
  }, [])
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === event.currentTarget) onClose() }}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm">
    {children}
  </dialog>
}

function TableCard({ table, onDelete, onRegenerate, onView, onLocation }: {
  table: Table; onDelete: () => void; onRegenerate: () => void; onLocation: () => void; onView: () => void
}) {
  const hasLocation = table.latitude != null && table.longitude != null
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-card)] p-5 transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--primary)_30%,var(--bg-border))] hover:shadow-[var(--shadow)] motion-reduce:transition-none">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]"><QrCode size={22} aria-hidden="true" /></span><div className="min-w-0"><p className="text-[10px] font-semibold tracking-widest text-[var(--text-secondary)]">TABLE</p><h3 className="break-words text-xl font-semibold leading-snug text-[var(--text-primary)]">{table.number}</h3></div></div>
        <span className={'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium ' + (table.active ? 'bg-[var(--fresh-glow)] text-[var(--fresh)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]')}><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{table.active ? 'Active' : 'Inactive'}</span>
      </div>
      <button onClick={onLocation} className="mb-4 flex w-full items-start gap-2.5 rounded-xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-elevated)] p-3 text-left transition-colors hover:border-[var(--primary)]" aria-label={'Edit location for ' + table.number}>
        <MapPin size={17} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
        <span className="min-w-0 flex-1"><span className={'block text-xs font-semibold ' + (hasLocation ? 'text-[var(--text-primary)]' : 'text-[var(--primary)]')}>{hasLocation ? 'Location configured' : 'Set location to enable ordering'}</span><span className="mt-1 block break-words text-[11px] leading-relaxed text-[var(--text-secondary)]">{hasLocation ? table.latitude!.toFixed(5) + ', ' + table.longitude!.toFixed(5) + ' · ' + table.radius_meters + ' m radius' : 'Choose your shop on the map and set a radius.'}</span></span><ArrowUpRight size={14} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
      </button>
      <details className="mb-5 text-[11px] text-[var(--text-secondary)]"><summary className="cursor-pointer rounded py-1 focus-visible:outline-2 focus-visible:outline-[var(--primary)]">QR token</summary><code className="mt-1 block break-all rounded-lg bg-[var(--bg-elevated)] p-2">{table.token}</code></details>
      <div className="mt-auto flex items-center gap-2 border-t border-[var(--bg-border)] pt-4">
        <button onClick={onView} className="inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-3 py-2.5 text-xs font-semibold text-[var(--text-invert)] transition-[filter] hover:brightness-110">{hasLocation ? <Eye size={16} aria-hidden="true" /> : <MapPin size={16} aria-hidden="true" />}{hasLocation ? 'View QR code' : 'Set location'}</button>
        <button onClick={onRegenerate} title="Regenerate QR code" aria-label={'Regenerate QR code for ' + table.number} className="grid size-11 shrink-0 place-items-center rounded-lg border-[1px] border-[var(--bg-border)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--primary)]"><RefreshCw size={16} /></button>
        <button onClick={onDelete} title="Delete table" aria-label={'Delete table ' + table.number} className="grid size-11 shrink-0 place-items-center rounded-lg border-[1px] border-[var(--bg-border)] text-[var(--text-secondary)] transition-colors hover:bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] hover:text-[var(--danger)]"><Trash2 size={16} /></button>
      </div>
    </article>
  )
}

function AddTableModal({ onClose, onCreate, busy, error }: {
  onClose: () => void; onCreate: (tableNumber: string) => Promise<void>; busy: boolean; error: string
}) {
  const [tableNumber, setTableNumber] = useState('')
  return (
    <TableDialog titleId="add-table-title" onClose={() => { if (!busy) onClose() }}>
      <div className="flex items-start justify-between gap-4 border-b border-[var(--bg-border)] px-6 py-5">
        <div><span className="mb-3 grid size-11 place-items-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]"><QrCode size={22} aria-hidden="true" /></span><h2 id="add-table-title" className="text-xl font-semibold">Add a new table</h2><p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">Give your guests a place to start.</p></div>
        <button onClick={onClose} disabled={busy} aria-label="Close add table" className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"><X size={20} /></button>
      </div>
      <form onSubmit={event => { event.preventDefault(); if (!busy && tableNumber.trim()) void onCreate(tableNumber.trim()) }} className="rounded-none! border-0! p-6">
        <label htmlFor="table-name" className="mb-2 block text-sm font-semibold">Table name</label>
        <input id="table-name" type="text" value={tableNumber} onChange={event => setTableNumber(event.target.value)} placeholder="e.g. T1, Table 5, VIP-A" className="w-full" autoFocus required disabled={busy} aria-describedby="table-name-hint" />
        <p id="table-name-hint" className="mt-2 text-xs text-[var(--text-secondary)]">This name appears on the printed QR code.</p>
        <p className="mt-5 flex items-start gap-2 rounded-lg bg-[var(--primary-glow)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]"><MapPin size={16} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />Next, choose the shop location and ordering radius for this table.</p>
        {error && <p role="alert" className="mt-4 text-xs text-[var(--danger)]">{error}</p>}
        <div className="mt-6 flex gap-3"><button type="button" onClick={onClose} disabled={busy} className="flex-1 rounded-lg border-[1px] border-[var(--bg-border)] px-4 py-3 text-sm hover:bg-[var(--bg-elevated)]">Cancel</button><button type="submit" disabled={busy || !tableNumber.trim()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-[var(--text-invert)]">{busy && <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}{busy ? 'Creating…' : 'Create table'}</button></div>
      </form>
    </TableDialog>
  )
}

function QRPreviewModal({ 
  table, 
  onClose 
}: { 
  table: Table
  onClose: () => void
}) {
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [qrUrl, setQrUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [qrError, setQrError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, '')
    const url = siteUrl + '/?' + new URLSearchParams({ table: table.number, token: table.token })
    QRCode.toDataURL(url, { width: 400, margin: 2, color: { dark: '#92400E', light: '#FFFFFF' } })
      .then(dataUrl => {
        if (cancelled) return
        setQrDataUrl(dataUrl)
        setQrUrl(url)
        setLoading(false)
      })
      .catch(error => {
        if (cancelled) return
        console.error('QR generation failed:', error)
        setQrError('Unable to generate the QR code. Please try again.')
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [table.number, table.token, attempt])

  async function downloadQR() {
    const link = document.createElement('a')
    link.download = `QR-${table.number}.png`
    link.href = qrDataUrl
    link.click()
  }

  async function printQR() {
    const escapedNumber = table.number.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
    const printWindow = window.open('', '_blank')
    if (!printWindow) { alert('Allow pop-ups in your browser to print the QR code.'); return }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Print QR Code - ${escapedNumber}</title>
          <style>
            body {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              font-family: system-ui, -apple-system, sans-serif;
            }
            .qr-container {
              text-align: center;
              padding: 40px;
              border: 2px solid #ddd;
              border-radius: 12px;
            }
            h1 {
              font-size: 48px;
              margin-bottom: 20px;
              color: #92400E;
            }
            p {
              font-size: 24px;
              margin-bottom: 30px;
              color: #666;
            }
            img {
              max-width: 400px;
            }
            @media print {
              body { margin: 0; }
              .qr-container { border: none; }
            }
          </style>
        </head>
        <body>
          <div class="qr-container">
            <h1>${escapedNumber}</h1>
            <p>Scan to Order</p>
            <p style="font-size: 18px;">ស្កេនដើម្បីកុម្ម៉ង់</p>
            <img src="${qrDataUrl}" alt="QR Code" />
          </div>
          <script>
            window.onload = () => {
              setTimeout(() => window.print(), 500)
            }
          </script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  return (
    <TableDialog titleId="qr-preview-title" onClose={onClose}>
      <div className="flex items-start justify-between gap-3 border-b border-[var(--bg-border)] px-6 py-5">
        <div><span className="text-[10px] font-semibold tracking-widest text-[var(--primary)]">READY TO WELCOME</span><h2 id="qr-preview-title" className="mt-1 break-words text-xl font-semibold">QR code · {table.number}</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">Download or print for your table.</p></div>
        <button onClick={onClose} aria-label="Close QR preview" className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"><X size={20} /></button>
      </div>
      <div className="space-y-5 p-6">
        {loading ? <div role="status" className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl bg-[var(--bg-elevated)] text-sm text-[var(--text-secondary)]"><LoaderCircle size={24} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />Generating your QR code…</div>
          : qrError ? <div role="alert" className="rounded-xl bg-[var(--bg-elevated)] p-8 text-center"><p className="text-sm text-[var(--danger)]">{qrError}</p><button onClick={() => { setQrError(''); setLoading(true); setAttempt(value => value + 1) }} className="mt-3 text-sm font-semibold text-[var(--primary)]">Try again</button></div>
          : <div className="rounded-xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-elevated)] p-5 text-center">
            <p className="mb-3 break-words text-lg font-semibold">{table.number}</p>
            <div className="mx-auto max-w-64 overflow-hidden rounded-xl bg-[#ffffff] p-2">
              {/* A data URL QR must preserve its exact pixels and white background. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt={'Ordering QR code for table ' + table.number} width={400} height={400} className="block h-auto w-full" />
            </div>
            <p className="mt-4 text-sm font-semibold">Scan to order</p><p className="mt-1 text-xs text-[var(--text-secondary)]">ស្កេនដើម្បីកុម្ម៉ង់</p>
          </div>}
        <p className="flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]"><MapPin size={15} className="shrink-0 text-[var(--primary)]" aria-hidden="true" />Location access required · {table.radius_meters} m radius</p>
        {qrUrl && <details className="text-xs text-[var(--text-secondary)]"><summary className="cursor-pointer rounded py-1">View ordering link</summary><p className="mt-2 break-all rounded-lg bg-[var(--bg-elevated)] p-3 font-mono text-[11px]">{qrUrl}</p></details>}
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <button onClick={downloadQR} disabled={loading || !!qrError || !qrDataUrl} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-3 text-xs font-semibold text-[var(--text-invert)]"><Download size={17} aria-hidden="true" />Download PNG</button>
          <button onClick={printQR} disabled={loading || !!qrError || !qrDataUrl} className="inline-flex items-center justify-center gap-2 rounded-lg border-[1px] border-[var(--bg-border)] px-4 py-3 text-xs font-semibold hover:bg-[var(--bg-elevated)]"><Printer size={17} aria-hidden="true" />Print QR code</button>
        </div>
      </div>
    </TableDialog>
  )
}
