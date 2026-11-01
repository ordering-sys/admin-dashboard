'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  Bell,
  BellOff,
  ChefHat,
  Clock,
  Printer,
  RefreshCw,
  Volume2,
} from 'lucide-react'
import {
  ACTIVE_ORDER_STATUSES,
  KDS_STATUS_LABELS,
  formatElapsed,
  nextOrderStatus,
  type ActiveOrderStatus,
  type Order,
} from '@/lib/kds/helpers'
import { playNewOrderChime } from '@/lib/kds/sound'

type KitchenDisplayProps = {
  supabase: SupabaseClient
  variant?: 'kitchen' | 'embedded'
}

const COLUMN_STYLES: Record<ActiveOrderStatus, { dot: string; badge: string; action: string }> = {
  pending: { dot: 'bg-blue-400', badge: 'bg-blue-500/15 text-blue-400', action: 'bg-blue-600 hover:bg-blue-500' },
  preparing: { dot: 'bg-amber-400', badge: 'bg-amber-500/15 text-amber-500', action: 'bg-amber-500 hover:bg-amber-400' },
  ready: { dot: 'bg-emerald-400', badge: 'bg-emerald-500/15 text-emerald-500', action: 'bg-emerald-600 hover:bg-emerald-500' },
}

const ACTION_LABELS: Record<ActiveOrderStatus, string> = {
  pending: 'Start preparing',
  preparing: 'Mark ready',
  ready: 'Complete order',
}

export function KitchenDisplay({
  supabase,
  variant = 'kitchen',
}: KitchenDisplayProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [clock, setClock] = useState(() => new Date())
  const knownPendingRef = useRef<Set<string>>(new Set())
  const isKitchen = variant === 'kitchen'

  const grouped = useMemo(() => {
    const map: Record<ActiveOrderStatus, Order[]> = {
      pending: [],
      preparing: [],
      ready: [],
    }
    for (const order of orders) {
      if (ACTIVE_ORDER_STATUSES.includes(order.status as ActiveOrderStatus)) {
        map[order.status as ActiveOrderStatus].push(order)
      }
    }
    for (const key of ACTIVE_ORDER_STATUSES) {
      map[key].sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      )
    }
    return map
  }, [orders])

  const loadOrders = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .in('status', ACTIVE_ORDER_STATUSES)
        .order('created_at', { ascending: true })

      if (error) throw error
      const list = (data ?? []) as Order[]
      setOrders(list)
      knownPendingRef.current = new Set(
        list.filter((o) => o.status === 'pending').map((o) => o.id)
      )
    } catch (err) {
      console.error('Failed to load kitchen orders:', err)
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    // Fetch the initial queue when the client becomes available.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadOrders()
  }, [loadOrders])

  useEffect(() => {
    const channel = supabase
      .channel('kitchen_orders')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        (payload) => {
          const order = payload.new as Order
          if (!ACTIVE_ORDER_STATUSES.includes(order.status as ActiveOrderStatus)) {
            return
          }
          setOrders((prev) => {
            if (prev.some((o) => o.id === order.id)) return prev
            return [...prev, order]
          })
          if (order.status === 'pending' && !knownPendingRef.current.has(order.id)) {
            knownPendingRef.current.add(order.id)
            if (soundEnabled) playNewOrderChime()
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders' },
        (payload) => {
          const order = payload.new as Order
          if (
            order.status === 'completed' ||
            order.status === 'cancelled'
          ) {
            setOrders((prev) => prev.filter((o) => o.id !== order.id))
            knownPendingRef.current.delete(order.id)
            return
          }
          if (!ACTIVE_ORDER_STATUSES.includes(order.status as ActiveOrderStatus)) {
            return
          }
          setOrders((prev) => {
            const idx = prev.findIndex((o) => o.id === order.id)
            if (idx === -1) return [...prev, order]
            const next = [...prev]
            next[idx] = order
            return next
          })
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [supabase, soundEnabled])

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  async function advanceStatus(order: Order) {
    if (!ACTIVE_ORDER_STATUSES.includes(order.status as ActiveOrderStatus)) {
      return
    }
    const next = nextOrderStatus(order.status as ActiveOrderStatus)
    setUpdatingId(order.id)
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: next, updated_at: new Date().toISOString() })
        .eq('id', order.id)

      if (error) throw error

      if (next === 'completed') {
        setOrders((prev) => prev.filter((o) => o.id !== order.id))
        knownPendingRef.current.delete(order.id)
      } else {
        setOrders((prev) =>
          prev.map((o) => (o.id === order.id ? { ...o, status: next } : o))
        )
      }
    } catch (err) {
      console.error('Failed to update order status:', err)
      alert('Could not update order. Please try again.')
    } finally {
      setUpdatingId(null)
    }
  }

  function printTicket(order: Order) {
    const lines = order.items
      .map(
        (item) =>
          `<tr><td>${item.quantity}x</td><td>${item.name_en}<br/><small>${item.name_km}</small></td><td>${item.sugar_level != null ? `Sugar: ${item.sugar_level}%<br/>` : ''}${item.notes ?? ''}</td></tr>`
      )
      .join('')
    const html = `<!DOCTYPE html><html><head><title>Order ${order.id.slice(0, 8)}</title>
      <style>body{font-family:sans-serif;padding:16px}h1{font-size:18px}table{width:100%;border-collapse:collapse}td{padding:4px 8px;border-bottom:1px solid #ddd}</style>
      </head><body>
      <h1>Table ${order.table_id} · #${order.id.slice(0, 8)}</h1>
      <p>${new Date(order.created_at).toLocaleString()}</p>
      <table><thead><tr><th>Qty</th><th>Item</th><th>Notes</th></tr></thead><tbody>${lines}</tbody></table>
      <p><strong>Total: $${order.total.toFixed(2)}</strong></p>
      </body></html>`
    const win = window.open('', '_blank', 'width=400,height=600')
    if (!win) return
    win.document.write(html)
    win.document.close()
    win.focus()
    win.print()
  }

  const surface = isKitchen ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-[var(--bg-border)] bg-[var(--bg-card)] text-[var(--text-primary)]'
  const muted = isKitchen ? 'text-slate-400' : 'text-[var(--text-secondary)]'
  const control = isKitchen ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' : 'border-[var(--bg-border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'

  return (
    <div className={isKitchen ? 'min-h-screen bg-slate-950 p-4 text-slate-100 sm:p-6' : 'text-[var(--text-primary)]'}>
      <div className="mx-auto max-w-[1600px]">
        <header className={`flex flex-wrap items-center justify-between gap-5 rounded-2xl border p-5 sm:p-6 ${surface}`}>
          <div className="flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-500"><ChefHat size={24} aria-hidden="true" /></span>
            <div><p className="text-[10px] font-bold tracking-[0.14em] text-amber-500">LIVE ORDER QUEUE</p><h1 className="mt-1 text-2xl font-semibold">Kitchen display</h1><p className={`mt-1 text-sm ${muted}`}>{orders.length} active {orders.length === 1 ? 'order' : 'orders'}</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm ${control}`}><Clock size={16} aria-hidden="true" />{clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            <button type="button" onClick={() => setSoundEnabled((v) => !v)} aria-pressed={soundEnabled} className={`inline-flex items-center gap-2 rounded-lg border px-3 text-sm font-medium ${control}`}>{soundEnabled ? <Bell size={16} aria-hidden="true" /> : <BellOff size={16} aria-hidden="true" />} Sound {soundEnabled ? 'on' : 'off'}</button>
            <button type="button" onClick={() => { if (soundEnabled) playNewOrderChime() }} disabled={!soundEnabled} className={`inline-flex items-center gap-2 rounded-lg border px-3 text-sm font-medium disabled:opacity-50 ${control}`} title="Test notification sound"><Volume2 size={16} aria-hidden="true" /> Test</button>
            <button type="button" onClick={() => void loadOrders()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-500 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-400"><RefreshCw size={16} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" /> Refresh</button>
          </div>
        </header>

        <main className="mt-6">
          {loading && orders.length === 0 ? <p role="status" className={`py-10 text-center ${muted}`}>Loading orders?</p> : (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
              {ACTIVE_ORDER_STATUSES.map((status) => (
                <section key={status} aria-labelledby={`kds-${status}`} className={`min-w-0 rounded-2xl border p-4 ${isKitchen ? 'border-slate-800 bg-slate-900/50' : 'border-[var(--bg-border)] bg-[var(--bg-surface)]'}`}>
                  <div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-2.5"><span className={`size-2.5 rounded-full ${COLUMN_STYLES[status].dot}`} aria-hidden="true" /><h2 id={`kds-${status}`} className="text-sm font-semibold">{KDS_STATUS_LABELS[status].en} <span className={`ml-1 font-normal ${muted}`}>{KDS_STATUS_LABELS[status].km}</span></h2></div><span aria-label={`${grouped[status].length} orders`} className={`rounded-full px-2.5 py-1 text-xs font-bold ${COLUMN_STYLES[status].badge}`}>{grouped[status].length}</span></div>
                  <div className="grid gap-3">
                    {grouped[status].length === 0 ? <p className={`rounded-xl border border-dashed px-4 py-8 text-center text-sm ${isKitchen ? 'border-slate-700' : 'border-[var(--bg-border)]'} ${muted}`}>No orders in this stage</p> : grouped[status].map((order) => <OrderCard key={order.id} order={order} status={status} isKitchen={isKitchen} updating={updatingId === order.id} onAdvance={() => void advanceStatus(order)} onPrint={() => printTicket(order)} />)}
                  </div>
                </section>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

function OrderCard({ order, status, isKitchen, updating, onAdvance, onPrint }: {
  order: Order
  status: ActiveOrderStatus
  isKitchen: boolean
  updating: boolean
  onAdvance: () => void
  onPrint: () => void
}) {
  // Recompute elapsed time whenever the board clock ticks.
  const elapsed = formatElapsed(order.created_at)

  const muted = isKitchen ? 'text-slate-400' : 'text-[var(--text-secondary)]'
  return (
    <article className={`overflow-hidden rounded-xl border shadow-sm ${isKitchen ? 'border-slate-700 bg-slate-800 text-slate-100' : 'border-[var(--bg-border)] bg-[var(--bg-card)] text-[var(--text-primary)]'}`}>
      <div className={`flex items-start justify-between gap-3 border-b p-4 ${isKitchen ? 'border-slate-700' : 'border-[var(--bg-border)]'}`}>
        <div className="min-w-0"><p className="text-lg font-bold">Table {order.table_id}</p><p className={`mt-0.5 text-xs ${muted}`}>Order #{order.id.slice(0, 8).toUpperCase()}</p></div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${COLUMN_STYLES[status].badge}`}><Clock size={13} aria-hidden="true" /><span className="sr-only">Elapsed time: </span>{elapsed}</span>
      </div>
      <ul className="grid gap-3 p-4">
        {order.items.map((item, idx) => <li key={`${item.id}-${idx}`} className="flex items-start gap-3">
          <span className={`grid min-h-8 min-w-8 shrink-0 place-items-center rounded-lg px-1 text-sm font-bold ${isKitchen ? 'bg-slate-700' : 'bg-[var(--bg-elevated)]'}`}>{item.quantity}?</span>
          <div className="min-w-0 text-sm"><p className="font-semibold">{item.name_en}</p><p className={`mt-0.5 text-xs ${muted}`}>{item.name_km}</p>{item.sugar_level != null && <p className="mt-1 text-xs font-semibold text-amber-500">Sugar: {item.sugar_level}%</p>}{item.notes && <p className="mt-1 break-words text-xs font-medium text-amber-500">Note: {item.notes}</p>}</div>
        </li>)}
      </ul>
      <div className={`flex gap-2 border-t p-3 ${isKitchen ? 'border-slate-700' : 'border-[var(--bg-border)]'}`}>
        <button type="button" disabled={updating} onClick={onAdvance} className={`min-h-11 flex-1 rounded-lg px-3 py-2 text-sm font-bold ${status === 'preparing' ? 'text-slate-950' : 'text-white'} transition disabled:opacity-50 ${COLUMN_STYLES[status].action}`}>{updating ? 'Saving?' : ACTION_LABELS[status]}</button>
        <button type="button" onClick={onPrint} aria-label={`Print ticket for table ${order.table_id}`} title="Print ticket" className={`grid min-h-11 min-w-11 place-items-center rounded-lg border ${isKitchen ? 'border-slate-600 text-slate-200 hover:bg-slate-700' : 'border-[var(--bg-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'}`}><Printer size={18} aria-hidden="true" /></button>
      </div>
    </article>
  )
}
