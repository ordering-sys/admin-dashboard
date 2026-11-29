import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import { readTelegramSettings, type TelegramSettings } from '@/lib/telegram-settings'
import { TelegramSetup } from '@/components/TelegramSetup'
import { getT } from '@/lib/i18n-server'

export default async function NotificationsPage() {
  const actor = await requireRestaurantUser()
  if (actor.role !== 'admin') redirect('/dashboard')
  const t = await getT()
  let saved: TelegramSettings | null = null
  let unavailable = false
  try { saved = await readTelegramSettings(actor.restaurantId) } catch { unavailable = true }
  if (unavailable) return <div role="alert" className="rounded-xl border border-(--bg-border) bg-(--bg-card) p-6"><h1 className="text-xl font-semibold">{t('Telegram alerts need a one-time setup', 'ការជូនដំណឹង Telegram ត្រូវការការរៀបចំម្តង')}</h1><p className="mt-3 text-sm">{t('Ask the platform owner to apply database/TELEGRAM-SETUP.sql in Supabase, then refresh this page.', 'សូមស្នើម្ចាស់ប្រព័ន្ធឱ្យអនុវត្ត database/TELEGRAM-SETUP.sql នៅក្នុង Supabase រួចផ្ទុកទំព័រនេះឡើងវិញ។')}</p></div>
  return <TelegramSetup key={actor.restaurantId} restaurantName={actor.restaurantName ?? t('Your restaurant', 'ភោជនីយដ្ឋានរបស់អ្នក')} connection={saved ? { botUsername: saved.bot_username, chatId: saved.chat_id, chatTitle: saved.chat_title, enabled: saved.enabled } : null} />
}
