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
import { useI18n } from '@/components/LanguageProvider'
import { cambodiaDate, formatCambodiaDateTime, formatCambodiaTime, formatDate } from '@/lib/calendar'
import { OrderColumnBones, SkeletonRegion } from '@/components/PageSkeleton'
import type { Bilingual } from '@/lib/i18n'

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
    pillText: Bilingual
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
    pillText: { en: 'New Order', km: 'ការកុម្ម៉ង់ថ្មី' },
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
    pillText: { en: 'In Kitchen', km: 'កំពុងរៀបចំ' },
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
    pillText: { en: 'Ready', km: 'រួចរាល់' },
    dot: 'bg-emerald-400',
    action: 'bg-emerald-600 hover:bg-emerald-500',
    actionText: 'text-white',
    accentBar: 'bg-emerald-500',
    iconBg: 'bg-emerald-500/15',
    iconText: 'text-emerald-400',
  },
}

const ACTION_LABELS: Record<ActiveOrderStatus, Bilingual> = {
  pending: { en: 'Start preparing', km: 'ចាប់ផ្តើមរៀបចំ' },
  preparing: { en: 'Mark ready', km: 'សម្គាល់ថារួចរាល់' },
  ready: { en: 'Complete order', km: 'បញ្ចប់ការកុម្ម៉ង់' },
}

const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!
  )

export function KitchenDisplay({ variant = 'kitchen', role, receiptQrUrl }: KitchenDisplayProps) {
  const { lang, t } = useI18n()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<Bilingual | null>(null)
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
      setLoadError(null)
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
      setLoadError({ en: 'Unable to load orders. Check your restaurant access and try again.', km: 'មិនអាចផ្ទុកការកុម្ម៉ង់បានទេ។ សូមពិនិត្យសិទ្ធិចូលប្រើភោជនីយដ្ឋាន ហើយព្យាយាមម្តងទៀត។' })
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
      notify('error', t('Could not update order. Please try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពការកុម្ម៉ង់បានទេ។ សូមព្យាយាមម្តងទៀត។'))
    } finally {
      setUpdatingId(null)
    }
  }

  async function printTicket(order: Order) {
    // Cambodia time with built-in Khmer names (browsers may lack Khmer date data or sit in another timezone).
    const dateStr = formatDate(cambodiaDate(order.created_at), lang, { withYear: true })
    const timeStr = formatCambodiaTime(order.created_at, lang)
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
      if (item.sugar_level != null) notes.push(t(`Sugar ${escapeHtml(item.sugar_level)}%`, `ស្ករ ${escapeHtml(item.sugar_level)}%`))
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
           <img src="${resolvedQrDataUrl}" alt="${escapeHtml(t('Payment QR code', 'កូដ QR សម្រាប់ទូទាត់'))}" class="qr-img" />
           <p class="qr-label">${escapeHtml(t('Scan to pay', 'ស្កេនដើម្បីទូទាត់'))}</p>
         </div>`
      : ''

    const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(t('Receipt', 'វិក្កយបត្រ'))} #${shortId}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Courier New', Courier, 'Noto Sans Khmer', 'Khmer UI', monospace;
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
    <p class="shop-label">${escapeHtml(t('Order Receipt', 'វិក្កយបត្រការកុម្ម៉ង់'))}</p>
    <p class="order-id">#${shortId}</p>
    <p class="table-name">${escapeHtml(t('Table', 'តុ'))} ${escapeHtml(order.table_id)}</p>
  </div>

  <hr class="divider-solid" />

  <div class="meta">
    <span>${dateStr}</span>
    <span>${timeStr}</span>
  </div>

  <div class="items-header">
    <span>${escapeHtml(t('Item', 'មុខម្ហូប'))}</span>
    <span class="col-price">${escapeHtml(t('Amount', 'ចំនួនទឹកប្រាក់'))}</span>
  </div>

  <div class="items-list">
    ${itemRows}
  </div>

  <div class="totals">
    <div class="total-row">
      <span>${escapeHtml(t(`Subtotal (${order.items.length} item${order.items.length !== 1 ? 's' : ''})`, `សរុបរង (${order.items.length} មុខ)`))}</span>
      <span>$${subtotal.toFixed(2)}</span>
    </div>
    <div class="total-row grand">
      <span class="label">${escapeHtml(t('TOTAL', 'សរុប'))}</span>
      <span>$${order.total.toFixed(2)}</span>
    </div>
  </div>

  ${qrSection}

  <p class="footer">${escapeHtml(t('Thank you!', 'សូមអរគុណ!'))}</p>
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
  const bg = isKitchen ? 'bg-slate-950' : 'bg-(--bg-surface)'
  const cardBg = isKitchen ? 'bg-slate-900' : 'bg-(--bg-card)'
  const cardBorder = isKitchen ? 'border-slate-800' : 'border-(--bg-border)'
  const headerBg = isKitchen ? 'bg-slate-900 border-slate-800' : 'bg-(--bg-card) border-(--bg-border)'
  const textPrimary = isKitchen ? 'text-slate-100' : 'text-(--text-primary)'
  const textMuted = isKitchen ? 'text-slate-400' : 'text-(--text-secondary)'
  const ctrlBase = isKitchen
    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
    : 'border-(--bg-border) bg-(--bg-elevated) text-(--text-primary) hover:bg-(--bg-card)'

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
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-500">{t('Live Order Queue', 'ជួរការកុម្ម៉ង់ផ្ទាល់')}</p>
              <h1 className="text-lg font-semibold leading-tight">
                {isKitchen ? t('Kitchen Display', 'អេក្រង់ផ្ទះបាយ') : t('Orders', 'ការកុម្ម៉ង់')}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Clock — read-only badge */}
            <span className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm tabular-nums ${ctrlBase}`}>
              <Clock size={13} aria-hidden="true" className="opacity-60" />
              {formatCambodiaTime(clock, lang)}
            </span>

            {/* Divider */}
            <span className={`hidden sm:block h-5 w-px ${isKitchen ? 'bg-slate-700' : 'bg-(--bg-border)'}`} aria-hidden="true" />

            {/* Sound toggle — shows active state clearly */}
            {(() => {
              const soundOnClass = isKitchen
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                : 'border-(--primary)/30 bg-(--primary-glow) text-(--primary) hover:opacity-80'
              const soundClass = soundEnabled ? soundOnClass : ctrlBase
              return (
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  aria-pressed={soundEnabled}
                  title={soundEnabled ? t('Mute order alerts', 'បិទសំឡេងជូនដំណឹងការកុម្ម៉ង់') : t('Unmute order alerts', 'បើកសំឡេងជូនដំណឹងការកុម្ម៉ង់')}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors ${soundClass}`}
                >
                  {soundEnabled
                    ? <Bell size={14} aria-hidden="true" />
                    : <BellOff size={14} aria-hidden="true" />}
                  <span className="hidden sm:inline text-xs">
                    {soundEnabled ? t('Sound on', 'បើកសំឡេង') : t('Muted', 'បិទសំឡេង')}
                  </span>
                </button>
              )
            })()}

            {/* Test chime — icon-only, subtle */}
            <button
              type="button"
              onClick={() => { if (soundEnabled) playNewOrderChime() }}
              disabled={!soundEnabled}
              title={t('Preview alert sound', 'សាកស្តាប់សំឡេងជូនដំណឹង')}
              aria-label={t('Preview alert sound', 'សាកស្តាប់សំឡេងជូនដំណឹង')}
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
              <span className="hidden sm:inline">{t('Refresh', 'ផ្ទុកឡើងវិញ')}</span>
            </button>
          </div>
        </header>

        {/* ── Status summary pills ── */}
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold ${cardBg} ${cardBorder} ${textPrimary}`}>
            {t('All', 'ទាំងអស់')}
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
              {t(KDS_STATUS_LABELS[s])}
              <span className={`rounded-full px-1.5 py-0.5 text-xs font-bold ${STATUS_TOKENS[s].pill}`}>
                {grouped[s].length}
              </span>
            </span>
          ))}
        </div>

        {/* ── Error banner ── */}
        {loadError && (
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500">
            {t(loadError)}
          </p>
        )}

        {/* ── Order columns ── */}
        {loading && orders.length === 0 ? (
          isKitchen
            ? <output className={`block py-16 text-center text-sm ${textMuted}`}>{t('Loading orders…', 'កំពុងផ្ទុកការកុម្ម៉ង់…')}</output>
            /* Same bones as the route skeleton (app/(admin)/kds/loading.tsx), so the hand-over doesn't jump. */
            : <SkeletonRegion delayed={false} label={t('Loading orders…', 'កំពុងផ្ទុកការកុម្ម៉ង់…')}><OrderColumnBones /></SkeletonRegion>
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
                        {t(KDS_STATUS_LABELS[status])}
                      </h2>
                    </div>
                    <span
                      aria-label={t(`${grouped[status].length} orders`, `${grouped[status].length} ការកុម្ម៉ង់`)}
                      className={`min-w-6 rounded-full px-2 py-0.5 text-center text-xs font-bold ${tokens.pill}`}
                    >
                      {grouped[status].length}
                    </span>
                  </div>

                  <div className="divide-y divide-inherit">
                    {grouped[status].length === 0 ? (
                      <p className={`px-4 py-10 text-center text-sm ${textMuted}`}>
                        {t('No orders in this stage', 'គ្មានការកុម្ម៉ង់នៅដំណាក់កាលនេះទេ')}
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
  const { lang, t } = useI18n()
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
  if (isCashier && status !== 'ready') advanceTitle = t('Only the kitchen can advance this order', 'មានតែផ្ទះបាយទេ ដែលអាចបន្តការកុម្ម៉ង់នេះ')
  else if (isChef && status === 'ready') advanceTitle = t('Only the cashier can complete orders', 'មានតែអ្នកគិតលុយទេ ដែលអាចបញ្ចប់ការកុម្ម៉ង់')

  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0)

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="order-sheet-heading"
      onCancel={(e) => { e.preventDefault(); if (!updating) onClose() }}
      onClick={(e) => { if (e.target === e.currentTarget && !updating) onClose() }}
      className="menu-editor-sheet border-(--bg-border) bg-(--bg-surface) text-(--text-primary)"
    >
      {/* ── Sticky header ── */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-(--bg-border) bg-(--bg-card) px-5 py-5 sm:px-8 sm:py-6">
        <div className="flex items-center gap-3">
          <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${tokens.iconBg} ${tokens.iconText}`}>
            <ClipboardList size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="order-sheet-heading" className="text-xl font-semibold tracking-tight">
              {t('Table', 'តុ')} {order.table_id}
            </h2>
            <p className="mt-1 font-mono text-xs text-(--text-secondary)">
              {t('Order', 'ការកុម្ម៉ង់')} #{order.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* Status pill */}
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${tokens.pill}`}>
            <span className={`size-1.5 rounded-full ${tokens.dot}`} aria-hidden="true" />
            {t(tokens.pillText)}
          </span>
          {/* Close */}
          <button
            type="button"
            disabled={updating}
            onClick={onClose}
            aria-label={t('Close order detail', 'បិទព័ត៌មានលម្អិតការកុម្ម៉ង់')}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-elevated)"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="px-5 py-6 sm:px-8 sm:py-7 space-y-6">

        {/* Meta row */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-(--text-secondary)">
          <span className="inline-flex items-center gap-1.5">
            <Clock size={14} aria-hidden="true" />
            {t(`${formatElapsed(order.created_at, 'en')} ago`, `${formatElapsed(order.created_at, 'km')} មុន`)}
          </span>
          <span>
            {formatCambodiaDateTime(order.created_at, lang, { withYear: false })}
          </span>
        </div>

        {/* Items */}
        <section aria-label={t('Ordered items', 'មុខម្ហូបដែលបានកុម្ម៉ង់')}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-(--text-primary)">{t('Ordered Items', 'មុខម្ហូបដែលបានកុម្ម៉ង់')}</h3>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tokens.pill}`}>
              {totalQty}
            </span>
          </div>
          <ul className="divide-y divide-(--bg-border) rounded-2xl border border-(--bg-border) bg-(--bg-elevated)">
            {order.items.map((item, idx) => (
              <li key={`${item.id}-${idx}`} className="flex items-start gap-3 px-4 py-3.5">
                <span className="grid min-h-8 min-w-8 shrink-0 place-items-center rounded-lg bg-(--bg-card) text-xs font-bold text-(--text-primary)">
                  {item.quantity}×
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold leading-snug text-(--text-primary)" lang={lang === 'km' && item.name_km ? 'km' : 'en'}>{lang === 'km' && item.name_km ? item.name_km : item.name_en}</p>
                  <p className="text-xs text-(--text-secondary)" lang={lang === 'km' && item.name_km ? 'en' : 'km'}>{lang === 'km' && item.name_km ? item.name_en : item.name_km}</p>
                  {item.sugar_level != null && (
                    <span className="mt-1.5 inline-flex items-center rounded-md bg-amber-500/10 px-1.5 py-0.5 text-xs font-medium text-amber-500">
                      {t(`Sugar ${item.sugar_level}%`, `ស្ករ ${item.sugar_level}%`)}
                    </span>
                  )}
                  {item.notes && (
                    <p className="mt-1 wrap-break-word text-xs italic text-(--text-secondary)">
                      &quot;{item.notes}&quot;
                    </p>
                  )}
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums text-(--primary)">
                  ${(item.price * item.quantity).toFixed(2)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Payment summary */}
        <section aria-label={t('Payment summary', 'សេចក្តីសង្ខេបការទូទាត់')} className="rounded-2xl border border-(--bg-border) bg-(--bg-elevated) px-5 py-4 space-y-2">
          <h3 className="mb-3 text-sm font-semibold text-(--text-primary)">{t('Payment Summary', 'សេចក្តីសង្ខេបការទូទាត់')}</h3>
          <div className="flex items-center justify-between text-sm">
            <span className="text-(--text-secondary)">
              {t(`Subtotal (${totalQty} item${totalQty !== 1 ? 's' : ''})`, `សរុបរង (${totalQty} មុខ)`)}
            </span>
            <span className="font-medium text-(--text-primary)">${order.total.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-(--bg-border) pt-2 text-base font-bold">
            <span className="text-(--text-primary)">{t('Total', 'សរុប')}</span>
            <span className="text-(--primary)">${order.total.toFixed(2)}</span>
          </div>
        </section>
      </div>

      {/* ── Sticky footer actions ── */}
      <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 border-t border-(--bg-border) bg-(--bg-card) px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
        <button
          type="button"
          disabled={updating}
          onClick={onPrint}
          aria-label={t(`Print ticket for table ${order.table_id}`, `បោះពុម្ពប័ណ្ណសម្រាប់តុ ${order.table_id}`)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-(--bg-border) px-5 py-3 text-sm font-medium hover:bg-(--bg-surface)"
        >
          <Printer size={16} aria-hidden="true" />
          {t('Print ticket', 'បោះពុម្ពប័ណ្ណ')}
        </button>
        <button
          type="button"
          disabled={advanceDisabled}
          onClick={onAdvance}
          title={advanceTitle}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${tokens.action} ${tokens.actionText}`}
        >
          {updating ? t('Saving…', 'កំពុងរក្សាទុក…') : t(ACTION_LABELS[status])}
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
  const { lang, t } = useI18n()
  const elapsed = formatElapsed(order.created_at, lang)
  const tokens = STATUS_TOKENS[status]
  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0)

  const textPrimary = isKitchen ? 'text-slate-100' : 'text-(--text-primary)'
  const textMuted = isKitchen ? 'text-slate-400' : 'text-(--text-secondary)'
  const selectedBg = isKitchen ? 'bg-slate-800' : 'bg-(--bg-elevated)'
  const hoverBg = isKitchen ? 'hover:bg-slate-800/60' : 'hover:bg-(--bg-elevated)/60'
  const footerBorder = isKitchen ? 'border-slate-700/60' : 'border-(--bg-border)'

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      aria-label={t(`Order for table ${order.table_id}, ${totalQty} items, ${elapsed}`, `ការកុម្ម៉ង់សម្រាប់តុ ${order.table_id}, ${totalQty} មុខ, ${elapsed}`)}
      className={`w-full border-l-4 text-left transition-colors ${tokens.border} ${isSelected ? selectedBg : hoverBg}`}
    >
      <div className="flex items-start justify-between gap-2 px-4 pb-1.5 pt-3.5">
        <div className="min-w-0">
          <p className={`font-bold leading-tight ${textPrimary}`}>{t('Table', 'តុ')} {order.table_id}</p>
          <p className={`mt-0.5 font-mono text-xs ${textMuted}`}>
            #{order.id.slice(0, 8).toUpperCase()}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${tokens.pill}`}>
            {t(tokens.pillText)}
          </span>
          <span className={`flex items-center gap-1 text-xs ${textMuted}`}>
            <Clock size={10} aria-hidden="true" />
            {elapsed}
          </span>
        </div>
      </div>

      <div className="px-4 pb-3">
        <p className={`truncate text-xs ${textMuted}`}>
          {order.items.slice(0, 3).map((i) => `${i.quantity}× ${lang === 'km' && i.name_km ? i.name_km : i.name_en}`).join(' · ')}
          {order.items.length > 3 && t(` +${order.items.length - 3} more`, ` +${order.items.length - 3} ទៀត`)}
        </p>
      </div>

      <div className={`flex items-center justify-between border-t px-4 py-2 text-xs ${footerBorder} ${textMuted}`}>
        <span>{t(`${totalQty} item${totalQty !== 1 ? 's' : ''}`, `${totalQty} មុខ`)}</span>
        <div className="flex items-center gap-1.5">
          <span className={`font-semibold ${textPrimary}`}>${order.total.toFixed(2)}</span>
          <ChevronRight size={13} className="opacity-40" aria-hidden="true" />
        </div>
      </div>
    </button>
  )
}
