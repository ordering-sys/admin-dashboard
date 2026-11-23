'use client'

import { notify } from '@/components/Toast'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { listKitchenOrders } from '@/app/actions/kitchen'
import { advanceOrderStatus } from '@/app/actions/order'
import {
  Bell,
  BellOff,
  ChefHat,
  Clock,
  ClipboardList,
  Printer,
  RefreshCw,
  Volume2,
  X,
  ChevronRight,
} from 'lucide-react'
import {
  ACTIVE_ORDER_STATUSES,
  KDS_STATUS_LABELS,
  formatElapsed,
  type ActiveOrderStatus,
  type Order,
} from '@/lib/kds/helpers'
import { playNewOrderChime } from '@/lib/kds/sound'
import type { Role } from '@/lib/roles'

type KitchenDisplayProps = Readonly<{
  variant?: 'kitchen' | 'embedded'
  role?: Role
  receiptQrUrl?: string | null
}>

const STATUS_TOKENS: Record<
  ActiveOrderStatus,
  {
    border: string
    pill: string
    pillText: string
    dot: string
    action: string
    actionText: string
    accentBar: string
    iconBg: string
    iconText: string
  }
> = {
  pending: {
    border: 'border-l-blue-400',
    pill: 'bg-blue-50 text-blue-600 ring-1 ring-blue-200',
    pillText: 'New Order',
    dot: 'bg-blue-400',
    action: 'bg-blue-600 hover:bg-blue-500',
    actionText: 'text-white',
    accentBar: 'bg-blue-500',
    iconBg: 'bg-blue-500/15',
    iconText: 'text-blue-400',
  },
  preparing: {
    border: 'border-l-amber-400',
    pill: 'bg-amber-50 text-amber-600 ring-1 ring-amber-200',
    pillText: 'In Kitchen',
    dot: 'bg-amber-400',
    action: 'bg-amber-500 hover:bg-amber-400',
    actionText: 'text-slate-900',
    accentBar: 'bg-amber-400',
    iconBg: 'bg-amber-500/15',
    iconText: 'text-amber-400',
  },
  ready: {
    border: 'border-l-emerald-400',
    pill: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200',
    pillText: 'Ready',
    dot: 'bg-emerald-400',
    action: 'bg-emerald-600 hover:bg-emerald-500',
    actionText: 'text-white',
    accentBar: 'bg-emerald-500',
    iconBg: 'bg-emerald-500/15',
    iconText: 'text-emerald-400',
  },
}

const ACTION_LABELS: Record<ActiveOrderStatus, string> = {
  pending: 'Start preparing',
  preparing: 'Mark ready',
  ready: 'Complete order',
}

const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!
  )

export function KitchenDisplay({ variant = 'kitchen', role, receiptQrUrl }: KitchenDisplayProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [clock, setClock] = useState(() => new Date())
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const knownPendingRef = useRef<Set<string>>(new Set())
  const hasLoadedRef = useRef(false)
  const soundEnabledRef = useRef(soundEnabled)
  const requestRef = useRef(0)
  const isKitchen = variant === 'kitchen'

  const grouped = useMemo(() => {
    const map: Record<ActiveOrderStatus, Order[]> = { pending: [], preparing: [], ready: [] }
    for (const order of orders) {
      if (ACTIVE_ORDER_STATUSES.includes(order.status as ActiveOrderStatus)) {
        map[order.status as ActiveOrderStatus].push(order)
      }
    }
    for (const key of ACTIVE_ORDER_STATUSES) {
      map[key].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      )
    }
    return map
  }, [orders])

  const loadOrders = useCallback(async () => {
    const req = ++requestRef.current
    try {
      const { data, error } = await listKitchenOrders()
      if (req !== requestRef.current) return
      if (error) throw error
      const list = (data ?? []) as Order[]
      const newPending = list.filter(
        (o) => o.status === 'pending' && !knownPendingRef.current.has(o.id)
      )
      if (hasLoadedRef.current && newPending.length && soundEnabledRef.current) playNewOrderChime()
      hasLoadedRef.current = true
      setLoadError('')
      setOrders(list)
      setSelectedOrder((prev) => {
        if (!prev) return null
        return list.find((o) => o.id === prev.id) ?? null
      })
      knownPendingRef.current = new Set(list.filter((o) => o.status === 'pending').map((o) => o.id))
    } catch (err) {
      if (req !== requestRef.current) return
      console.error('Failed to load kitchen orders:', err)
      setOrders([])
      knownPendingRef.current.clear()
      setLoadError('Unable to load orders. Check your restaurant access and try again.')
    } finally {
      if (req === requestRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      await loadOrders()
      if (!stopped) timer = setTimeout(poll, 4000)
    }
    void poll()
    const requests = requestRef
    return () => {
      stopped = true
      clearTimeout(timer)
      requests.current++ // invalidates a request still in flight
    }
  }, [loadOrders])

  useEffect(() => { soundEnabledRef.current = soundEnabled }, [soundEnabled])

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  async function handleAdvance(order: Order) {
    if (!ACTIVE_ORDER_STATUSES.includes(order.status as ActiveOrderStatus)) return
    setUpdatingId(order.id)
    try {
      const result = await advanceOrderStatus(order.id)
      if (!result.success) throw new Error(result.error)
      await loadOrders()
      const next = (result as Record<string, unknown>).nextStatus as string | undefined
      if (next === 'completed' || next === 'cancelled') setSelectedOrder(null)
    } catch (err) {
      console.error('Failed to update order status:', err)
      notify('error', 'Could not update order. Please try again.')
    } finally {
      setUpdatingId(null)
    }
  }

  async function printTicket(order: Order) {
    const date = new Date(order.created_at)
    const dateStr = date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const shortId = order.id.slice(0, 8).toUpperCase()

    // Resolve the QR image as a base64 data URL via the server proxy so the
    // print popup can embed it inline — no CORS issues, no load-timing race.
    let resolvedQrDataUrl: string | null = null
    if (receiptQrUrl) {
      try {
        const res = await fetch('/api/receipt-qr-image')
        if (res.ok) {
          const json = (await res.json()) as { dataUrl?: string | null }
          resolvedQrDataUrl = json.dataUrl ?? null
        }
      } catch {
        // Non-fatal — print without QR rather than blocking the ticket
      }
    }

    const itemRows = order.items.map((item) => {
      const notes: string[] = []
      if (item.sugar_level != null) notes.push(`Sugar ${escapeHtml(item.sugar_level)}%`)
      if (item.notes) notes.push(escapeHtml(item.notes))
      const noteHtml = notes.length
        ? `<div class="item-note">${notes.join(' · ')}</div>`
        : ''
      return `
        <div class="item-row">
          <span class="item-qty">${escapeHtml(item.quantity)}×</span>
          <div class="item-name">
            <span>${escapeHtml(item.name_en)}</span>
            <span class="item-km">${escapeHtml(item.name_km)}</span>
            ${noteHtml}
          </div>
          <span class="item-price">$${(item.price != null ? item.price * item.quantity : 0).toFixed(2)}</span>
        </div>`
    }).join('')

    const subtotal = order.items.reduce(
      (sum, it) => sum + (it.price != null ? it.price * it.quantity : 0),
      0
    )

    const qrSection = resolvedQrDataUrl
      ? `<div class="qr-block">
           <img src="${resolvedQrDataUrl}" alt="Payment QR code" class="qr-img" />
           <p class="qr-label">Scan to pay</p>
         </div>`
      : ''

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Receipt #${shortId}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 13px;
      color: #111;
      background: #fff;
      width: 340px;
      margin: 0 auto;
      padding: 24px 20px 32px;
    }

    /* ── Header ── */
    .header { text-align: center; margin-bottom: 18px; }
    .shop-label {
      font-size: 11px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #666;
      margin-bottom: 6px;
    }
    .order-id {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin-bottom: 4px;
    }
    .table-name {
      font-size: 13px;
      color: #444;
    }

    /* ── Dividers ── */
    .divider-solid { border: none; border-top: 1px solid #222; margin: 12px 0; }
    .divider-dash  { border: none; border-top: 1px dashed #bbb; margin: 10px 0; }

    /* ── Meta row ── */
    .meta {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #555;
      margin-bottom: 14px;
    }

    /* ── Items ── */
    .items-header {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #888;
      padding-bottom: 6px;
    }
    .items-header .col-price { text-align: right; }

    .item-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 7px 0;
      border-bottom: 1px dashed #e0e0e0;
    }
    .item-qty {
      min-width: 26px;
      font-weight: 700;
      color: #333;
      padding-top: 1px;
    }
    .item-name { flex: 1; }
    .item-name span { display: block; line-height: 1.4; }
    .item-km { font-size: 11px; color: #777; }
    .item-note {
      font-size: 11px;
      color: #888;
      margin-top: 3px;
      font-style: italic;
    }
    .item-price {
      min-width: 52px;
      text-align: right;
      font-weight: 600;
      padding-top: 1px;
    }

    /* ── Totals ── */
    .totals { margin-top: 2px; }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      font-size: 12px;
      color: #444;
    }
    .total-row.grand {
      font-size: 16px;
      font-weight: 700;
      color: #111;
      padding-top: 10px;
      margin-top: 4px;
      border-top: 1px solid #222;
    }
    .total-row.grand .label { letter-spacing: 0.06em; }

    /* ── QR ── */
    .qr-block {
      text-align: center;
      margin-top: 22px;
      padding-top: 18px;
      border-top: 1px dashed #bbb;
    }
    .qr-img {
      width: 150px;
      height: 150px;
      object-fit: contain;
      display: block;
      margin: 0 auto 8px;
    }
    .qr-label {
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #888;
    }

    /* ── Footer ── */
    .footer {
      text-align: center;
      margin-top: 20px;
      font-size: 11px;
      color: #aaa;
      letter-spacing: 0.06em;
    }

    @media print {
      body { width: 100%; padding: 0; }
      @page { margin: 12mm 8mm; size: 80mm auto; }
    }
  </style>
</head>
<body>
  <div class="header">
    <p class="shop-label">Order Receipt</p>
    <p class="order-id">#${shortId}</p>
    <p class="table-name">Table ${escapeHtml(order.table_id)}</p>
  </div>

  <hr class="divider-solid" />

  <div class="meta">
    <span>${dateStr}</span>
    <span>${timeStr}</span>
  </div>

  <div class="items-header">
    <span>Item</span>
    <span class="col-price">Amount</span>
  </div>

  <div class="items-list">
    ${itemRows}
  </div>

  <div class="totals">
    <div class="total-row">
      <span>Subtotal (${order.items.length} item${order.items.length !== 1 ? 's' : ''})</span>
      <span>$${subtotal.toFixed(2)}</span>
    </div>
    <div class="total-row grand">
      <span class="label">TOTAL</span>
      <span>$${order.total.toFixed(2)}</span>
    </div>
  </div>

  ${qrSection}

  <p class="footer">Thank you!</p>
</body>
</html>`

    const win = window.open('', '_blank', 'width=420,height=700')
    if (!win) return
    win.document.open()
    win.document.write(html)
    win.document.close()
    win.focus()
    // Image is embedded as a data URL so it's already present — print immediately
    win.print()
  }

  // Theme tokens
  const bg = isKitchen ? 'bg-slate-950' : 'bg-[var(--bg-surface)]'
  const cardBg = isKitchen ? 'bg-slate-900' : 'bg-[var(--bg-card)]'
  const cardBorder = isKitchen ? 'border-slate-800' : 'border-[var(--bg-border)]'
  const headerBg = isKitchen ? 'bg-slate-900 border-slate-800' : 'bg-[var(--bg-card)] border-[var(--bg-border)]'
  const textPrimary = isKitchen ? 'text-slate-100' : 'text-[var(--text-primary)]'
  const textMuted = isKitchen ? 'text-slate-400' : 'text-[var(--text-secondary)]'
  const ctrlBase = isKitchen
    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
    : 'border-[var(--bg-border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-card)]'

  // Derive sheet status outside render for the nested ternary warning
  let sheetStatus: ActiveOrderStatus | null = null
  if (selectedOrder && ACTIVE_ORDER_STATUSES.includes(selectedOrder.status as ActiveOrderStatus)) {
    sheetStatus = selectedOrder.status as ActiveOrderStatus
  }

  return (
    <div className={`min-h-[calc(100*var(--vh))] ${bg} ${textPrimary} ${isKitchen ? 'p-4 sm:p-6' : 'p-4'}`}>
      <div className="mx-auto max-w-[1600px] space-y-5">

        {/* ── Header ── */}
        <header className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 ${headerBg}`}>
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-500">
              <ChefHat size={20} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-500">Live Order Queue</p>
              <h1 className="text-lg font-semibold leading-tight">
                {isKitchen ? 'Kitchen Display' : 'Orders'}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Clock — read-only badge */}
            <span className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm tabular-nums ${ctrlBase}`}>
              <Clock size={13} aria-hidden="true" className="opacity-60" />
              {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>

            {/* Divider */}
            <span className={`hidden sm:block h-5 w-px ${isKitchen ? 'bg-slate-700' : 'bg-[var(--bg-border)]'}`} aria-hidden="true" />

            {/* Sound toggle — shows active state clearly */}
            {(() => {
              const soundOnClass = isKitchen
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                : 'border-[var(--primary)]/30 bg-[var(--primary-glow)] text-[var(--primary)] hover:opacity-80'
              const soundClass = soundEnabled ? soundOnClass : ctrlBase
              return (
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  aria-pressed={soundEnabled}
                  title={soundEnabled ? 'Mute order alerts' : 'Unmute order alerts'}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${soundClass}`}
                >
                  {soundEnabled
                    ? <Bell size={14} aria-hidden="true" />
                    : <BellOff size={14} aria-hidden="true" />}
                  <span className="hidden sm:inline text-xs">
                    {soundEnabled ? 'Sound on' : 'Muted'}
                  </span>
                </button>
              )
            })()}

            {/* Test chime — icon-only, subtle */}
            <button
              type="button"
              onClick={() => { if (soundEnabled) playNewOrderChime() }}
              disabled={!soundEnabled}
              title="Preview alert sound"
              aria-label="Preview alert sound"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-medium disabled:opacity-30 transition-colors ${ctrlBase}`}
            >
              <Volume2 size={14} aria-hidden="true" />
            </button>

            {/* Refresh — primary action */}
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-500 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-400 active:scale-95 transition-all"
            >
              <RefreshCw
                size={14}
                className={loading ? 'animate-spin motion-reduce:animate-none' : ''}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        {/* ── Status summary pills ── */}
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold ${cardBg} ${cardBorder} ${textPrimary}`}>
            All
            <span className="rounded-full bg-slate-500/20 px-2 py-0.5 text-xs font-bold">
              {orders.length}
            </span>
          </span>
          {ACTIVE_ORDER_STATUSES.map((s) => (
            <span
              key={s}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium ${cardBg} ${cardBorder} ${textMuted}`}
            >
              <span className={`size-2 rounded-full ${STATUS_TOKENS[s].dot}`} aria-hidden="true" />
              {KDS_STATUS_LABELS[s].en}
              <span className={`rounded-full px-1.5 py-0.5 text-xs font-bold ${STATUS_TOKENS[s].pill}`}>
                {grouped[s].length}
              </span>
            </span>
          ))}
        </div>

        {/* ── Error banner ── */}
        {loadError && (
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500">
            {loadError}
          </p>
        )}

        {/* ── Order columns ── */}
        {loading && orders.length === 0 ? (
          <output className={`block py-16 text-center text-sm ${textMuted}`}>Loading orders…</output>
        ) : (
          <main className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
            {ACTIVE_ORDER_STATUSES.map((status) => {
              const tokens = STATUS_TOKENS[status]
              return (
                <section
                  key={status}
                  aria-labelledby={`kds-col-${status}`}
                  className={`overflow-hidden rounded-2xl border ${cardBorder} ${cardBg}`}
                >
                  <div className={`flex items-center justify-between border-b px-4 py-3 ${cardBorder}`}>
                    <div className="flex items-center gap-2">
                      <span className={`size-2.5 rounded-full ${tokens.dot}`} aria-hidden="true" />
                      <h2 id={`kds-col-${status}`} className={`text-sm font-semibold ${textPrimary}`}>
                        {KDS_STATUS_LABELS[status].en}
                        <span className={`ml-1.5 text-xs font-normal ${textMuted}`}>
                          {KDS_STATUS_LABELS[status].km}
                        </span>
                      </h2>
                    </div>
                    <span
                      aria-label={`${grouped[status].length} orders`}
                      className={`min-w-[1.5rem] rounded-full px-2 py-0.5 text-center text-xs font-bold ${tokens.pill}`}
                    >
                      {grouped[status].length}
                    </span>
                  </div>

                  <div className="divide-y divide-inherit">
                    {grouped[status].length === 0 ? (
                      <p className={`px-4 py-10 text-center text-sm ${textMuted}`}>
                        No orders in this stage
                      </p>
                    ) : (
                      grouped[status].map((order) => (
                        <OrderRow
                          key={order.id}
                          order={order}
                          status={status}
                          isKitchen={isKitchen}
                          isSelected={selectedOrder?.id === order.id}
                          onSelect={() =>
                            setSelectedOrder((prev) => prev?.id === order.id ? null : order)
                          }
                        />
                      ))
                    )}
                  </div>
                </section>
              )
            })}
          </main>
        )}
      </div>

      {/* ── Detail sheet (dialog, same pattern as MenuItemModal) ── */}
      {selectedOrder && sheetStatus && (
        <OrderDetailSheet
          key={selectedOrder.id}
          order={selectedOrder}
          status={sheetStatus}
          role={role}
          updating={updatingId === selectedOrder.id}
          onClose={() => setSelectedOrder(null)}
          onAdvance={() => void handleAdvance(selectedOrder)}
          onPrint={() => void printTicket(selectedOrder)}
        />
      )}
    </div>
  )
}

// ── Order detail sheet (mirrors MenuItemModal pattern) ─────────────────────

type OrderDetailSheetProps = Readonly<{
  order: Order
  status: ActiveOrderStatus
  role?: Role
  updating: boolean
  onClose: () => void
  onAdvance: () => void
  onPrint: () => void
}>

function OrderDetailSheet({
  order,
  status,
  role,
  updating,
  onClose,
  onAdvance,
  onPrint,
}: OrderDetailSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  // Same lifecycle as MenuItemModal — open as modal, restore focus and scroll on unmount
  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  const tokens = STATUS_TOKENS[status]

  const isCashier = role === 'cashier'
  const isChef = role === 'chef'
  const advanceDisabled =
    updating ||
    (isCashier && status !== 'ready') ||
    (isChef && status === 'ready')

  let advanceTitle: string | undefined
  if (isCashier && status !== 'ready') advanceTitle = 'Only the kitchen can advance this order'
  else if (isChef && status === 'ready') advanceTitle = 'Only the cashier can complete orders'

  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0)

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="order-sheet-heading"
      onCancel={(e) => { e.preventDefault(); if (!updating) onClose() }}
      onClick={(e) => { if (e.target === e.currentTarget && !updating) onClose() }}
      className="menu-editor-sheet border-[var(--bg-border)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
    >
      {/* ── Sticky header ── */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[var(--bg-border)] bg-[var(--bg-card)] px-5 py-5 sm:px-8 sm:py-6">
        <div className="flex items-center gap-3">
          <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${tokens.iconBg} ${tokens.iconText}`}>
            <ClipboardList size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="order-sheet-heading" className="text-xl font-semibold tracking-tight">
              Table {order.table_id}
            </h2>
            <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
              Order #{order.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* Status pill */}
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${tokens.pill}`}>
            <span className={`size-1.5 rounded-full ${tokens.dot}`} aria-hidden="true" />
            {tokens.pillText}
          </span>
          {/* Close */}
          <button
            type="button"
            disabled={updating}
            onClick={onClose}
            aria-label="Close order detail"
            className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="px-5 py-6 sm:px-8 sm:py-7 space-y-6">

        {/* Meta row */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <Clock size={14} aria-hidden="true" />
            {formatElapsed(order.created_at)} ago
          </span>
          <span>
            {new Date(order.created_at).toLocaleString([], {
              month: 'short', day: 'numeric',
              hour: '2-digit', minute: '2-digit',
            })}
          </span>
        </div>

        {/* Items */}
        <section aria-label="Ordered items">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Ordered Items</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tokens.pill}`}>
              {totalQty}
            </span>
          </div>
          <ul className="divide-y divide-[var(--bg-border)] rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-elevated)]">
            {order.items.map((item, idx) => (
              <li key={`${item.id}-${idx}`} className="flex items-start gap-3 px-4 py-3.5">
                <span className="grid min-h-8 min-w-8 shrink-0 place-items-center rounded-lg bg-[var(--bg-card)] text-xs font-bold text-[var(--text-primary)]">
                  {item.quantity}×
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold leading-snug text-[var(--text-primary)]">{item.name_en}</p>
                  <p className="text-xs text-[var(--text-secondary)]">{item.name_km}</p>
                  {item.sugar_level != null && (
                    <span className="mt-1.5 inline-flex items-center rounded-md bg-amber-500/10 px-1.5 py-0.5 text-xs font-medium text-amber-500">
                      Sugar {item.sugar_level}%
                    </span>
                  )}
                  {item.notes && (
                    <p className="mt-1 break-words text-xs italic text-[var(--text-secondary)]">
                      &quot;{item.notes}&quot;
                    </p>
                  )}
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums text-[var(--primary)]">
                  ${(item.price * item.quantity).toFixed(2)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Payment summary */}
        <section aria-label="Payment summary" className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-5 py-4 space-y-2">
          <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">Payment Summary</h3>
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--text-secondary)]">
              Subtotal ({totalQty} item{totalQty !== 1 ? 's' : ''})
            </span>
            <span className="font-medium text-[var(--text-primary)]">${order.total.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--bg-border)] pt-2 text-base font-bold">
            <span className="text-[var(--text-primary)]">Total</span>
            <span className="text-[var(--primary)]">${order.total.toFixed(2)}</span>
          </div>
        </section>
      </div>

      {/* ── Sticky footer actions ── */}
      <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 border-t border-[var(--bg-border)] bg-[var(--bg-card)] px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
        <button
          type="button"
          disabled={updating}
          onClick={onPrint}
          aria-label={`Print ticket for table ${order.table_id}`}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--bg-border)] px-5 py-3 text-sm font-medium hover:bg-[var(--bg-surface)]"
        >
          <Printer size={16} aria-hidden="true" />
          Print ticket
        </button>
        <button
          type="button"
          disabled={advanceDisabled}
          onClick={onAdvance}
          title={advanceTitle}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${tokens.action} ${tokens.actionText}`}
        >
          {updating ? 'Saving…' : ACTION_LABELS[status]}
        </button>
      </div>
    </dialog>
  )
}

// ── Compact ticket row in the Kanban columns ───────────────────────────────

type OrderRowProps = Readonly<{
  order: Order
  status: ActiveOrderStatus
  isKitchen: boolean
  isSelected: boolean
  onSelect: () => void
}>

function OrderRow({ order, status, isKitchen, isSelected, onSelect }: OrderRowProps) {
  const elapsed = formatElapsed(order.created_at)
  const tokens = STATUS_TOKENS[status]
  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0)

  const textPrimary = isKitchen ? 'text-slate-100' : 'text-[var(--text-primary)]'
  const textMuted = isKitchen ? 'text-slate-400' : 'text-[var(--text-secondary)]'
  const selectedBg = isKitchen ? 'bg-slate-800' : 'bg-[var(--bg-elevated)]'
  const hoverBg = isKitchen ? 'hover:bg-slate-800/60' : 'hover:bg-[var(--bg-elevated)]/60'
  const footerBorder = isKitchen ? 'border-slate-700/60' : 'border-[var(--bg-border)]'

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      aria-label={`Order for table ${order.table_id}, ${totalQty} items, ${elapsed}`}
      className={`w-full border-l-4 text-left transition-colors ${tokens.border} ${isSelected ? selectedBg : hoverBg}`}
    >
      <div className="flex items-start justify-between gap-2 px-4 pb-1.5 pt-3.5">
        <div className="min-w-0">
          <p className={`font-bold leading-tight ${textPrimary}`}>Table {order.table_id}</p>
          <p className={`mt-0.5 font-mono text-xs ${textMuted}`}>
            #{order.id.slice(0, 8).toUpperCase()}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${tokens.pill}`}>
            {tokens.pillText}
          </span>
          <span className={`flex items-center gap-1 text-xs ${textMuted}`}>
            <Clock size={10} aria-hidden="true" />
            {elapsed}
          </span>
        </div>
      </div>

      <div className="px-4 pb-3">
        <p className={`truncate text-xs ${textMuted}`}>
          {order.items.slice(0, 3).map((i) => `${i.quantity}× ${i.name_en}`).join(' · ')}
          {order.items.length > 3 && ` +${order.items.length - 3} more`}
        </p>
      </div>

      <div className={`flex items-center justify-between border-t px-4 py-2 text-xs ${footerBorder} ${textMuted}`}>
        <span>{totalQty} item{totalQty !== 1 ? 's' : ''}</span>
        <div className="flex items-center gap-1.5">
          <span className={`font-semibold ${textPrimary}`}>${order.total.toFixed(2)}</span>
          <ChevronRight size={13} className="opacity-40" aria-hidden="true" />
        </div>
      </div>
    </button>
  )
}
