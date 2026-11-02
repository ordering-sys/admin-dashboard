import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import { readTelegramSettings, type TelegramSettings } from '@/lib/telegram-settings'
import { TelegramSetup } from '@/components/TelegramSetup'

export default async function NotificationsPage() {
  const actor = await requireRestaurantUser()
  if (actor.role !== 'admin') redirect('/dashboard')
  let saved: TelegramSettings | null = null
  let unavailable = false
  try { saved = await readTelegramSettings(actor.restaurantId) } catch { unavailable = true }
  if (unavailable) return <div role="alert" className="rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-6"><h1 className="text-xl font-semibold">Telegram alerts need a one-time setup</h1><p className="mt-3 text-sm">Ask the platform owner to apply database/TELEGRAM-SETUP.sql in Supabase, then refresh this page.</p></div>
  return <TelegramSetup key={actor.restaurantId} restaurantName={actor.restaurantName ?? 'Your restaurant'} connection={saved ? { botUsername: saved.bot_username, chatId: saved.chat_id, chatTitle: saved.chat_title, enabled: saved.enabled } : null} />
}
