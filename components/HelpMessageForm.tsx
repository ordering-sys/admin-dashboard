'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CircleCheck, CircleHelp, CreditCard, LoaderCircle, MessageSquare, Send, Wrench } from 'lucide-react'
import { sendSupportMessage } from '@/app/actions/plan-request'
import { useI18n } from '@/components/LanguageProvider'
import type { HelpTopic } from '@/lib/support-contact'

const TOPICS: { value: HelpTopic; icon: typeof CircleHelp; label: { en: string; km: string } }[] = [
  { value: 'question', icon: CircleHelp, label: { en: 'Question', km: 'សំណួរ' } },
  { value: 'problem', icon: Wrench, label: { en: 'Problem', km: 'បញ្ហា' } },
  { value: 'billing', icon: CreditCard, label: { en: 'Billing', km: 'ការទូទាត់' } },
  { value: 'other', icon: MessageSquare, label: { en: 'Other', km: 'ផ្សេងៗ' } },
]
const MAX = 1000

/** Owner → platform message. Lands on the super admin Support page; the list below refreshes after sending. */
export function HelpMessageForm() {
  const { t } = useI18n()
  const router = useRouter()
  const [topic, setTopic] = useState<HelpTopic>('question')
  const [message, setMessage] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ error?: string; success?: string } | null>(null)
  const tooShort = message.trim().length < 10

  async function send() {
    if (sending) return
    if (tooShort) { setResult({ error: t('Please write a little more (at least 10 characters).', 'សូមសរសេរបន្ថែមបន្តិច (យ៉ាងហោចណាស់ ១០ តួអក្សរ)។') }); return }
    setSending(true)
    setResult(null)
    try {
      const response = await sendSupportMessage(topic, message, urgent)
      setResult(response)
      if (response.success) { setMessage(''); setUrgent(false); router.refresh() }
    } catch {
      setResult({ error: t('Could not send. Check your connection and try again.', 'មិនអាចផ្ញើបានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។') })
    } finally { setSending(false) }
  }

  return <form noValidate onSubmit={event => { event.preventDefault(); void send() }} className="grid gap-4">
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-xs font-semibold">{t('Topic', 'ប្រធានបទ')}</legend>
      <div className="grid grid-cols-2 gap-2">
        {TOPICS.map(({ value, icon: Icon, label }) => <button key={value} type="button" aria-pressed={topic === value} onClick={() => setTopic(value)}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${topic === value ? 'border-(--primary) bg-(--primary-glow) text-(--primary)' : 'border-(--bg-border) text-(--text-secondary) hover:text-(--text-primary)'}`}>
          <Icon size={16} aria-hidden />{t(label)}
        </button>)}
      </div>
    </fieldset>
    <label className="grid gap-1.5 text-xs font-semibold">{t('Message', 'សារ')}
      <textarea value={message} onChange={event => { setMessage(event.target.value); if (result?.error) setResult(null) }} maxLength={MAX} rows={5}
        placeholder={t('Tell us what you need. For a problem, say what you did and what happened.', 'ប្រាប់យើងពីអ្វីដែលអ្នកត្រូវការ។ បើជាបញ្ហា សូមប្រាប់ពីអ្វីដែលអ្នកបានធ្វើ និងអ្វីដែលកើតឡើង។')}
        className="w-full rounded-xl border border-(--bg-border) bg-(--bg-surface) px-3 py-2.5 text-sm font-normal leading-6" />
      <span className="justify-self-end text-[11px] font-normal tabular-nums text-(--text-secondary)">{message.length} / {MAX}</span>
    </label>
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-(--bg-border) px-3 text-sm">
      <input type="checkbox" checked={urgent} onChange={event => setUrgent(event.target.checked)} className="size-4 accent-(--danger)" />
      <span><span className="font-semibold">{t('Urgent', 'បន្ទាន់')}</span> <span className="text-(--text-secondary)">{t('· my shop can’t take orders', '· ហាងខ្ញុំមិនអាចទទួលការកុម្ម៉ង់បាន')}</span></span>
    </label>
    <button disabled={sending} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 text-sm font-semibold text-(--text-invert) transition-[filter] hover:brightness-110 disabled:opacity-60">
      {sending ? <LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Send size={17} aria-hidden />}
      {sending ? t('Sending…', 'កំពុងផ្ញើ…') : t('Send message', 'ផ្ញើសារ')}
    </button>
    {result && <p role={result.error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl p-3 text-sm ${result.error ? 'bg-(--danger)/10 text-(--danger)' : 'bg-(--fresh-glow) text-(--fresh)'}`}>
      {result.error ? <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden /> : <CircleCheck size={16} className="mt-0.5 shrink-0" aria-hidden />}{result.error ?? result.success}</p>}
  </form>
}
