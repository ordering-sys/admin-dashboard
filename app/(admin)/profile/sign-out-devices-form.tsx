'use client'

import { useActionState, useEffect, useRef } from 'react'
import { LogOut } from 'lucide-react'
import { notify } from '@/components/Toast'
import { signOutOtherDevices } from './actions'
import { useI18n } from '@/components/LanguageProvider'
import { useConfirm } from '@/components/platform/PlatformUi'

/** "Sign out all other devices" for the owner's own account; this device stays signed in. */
export function SignOutDevicesForm() {
  const { t } = useI18n()
  const [state, action, pending] = useActionState(signOutOtherDevices, { message: '', success: false })
  const [ask, confirmDialog] = useConfirm()
  const confirmed = useRef(false)
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])
  return <>
  <form action={action} onSubmit={async event => {
    if (confirmed.current) { confirmed.current = false; return }
    event.preventDefault()
    const form = event.currentTarget
    const ok = await ask({
      icon: LogOut, tone: 'danger',
      title: t('Sign out other devices?', 'ចាកចេញពីឧបករណ៍ផ្សេងទៀត?'),
      message: t('Every other phone and computer signed in to your account is signed out. This device stays signed in.', 'ទូរសព្ទ និងកុំព្យូទ័រផ្សេងទៀតដែលបានចូលគណនីរបស់អ្នក នឹងត្រូវចាកចេញ។ ឧបករណ៍នេះនៅតែចូលដដែល។'),
      confirmLabel: t('Sign them out', 'ចាកចេញពួកវា'),
    })
    if (ok) { confirmed.current = true; form.requestSubmit() }
  }}
    className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
    <p className="text-sm leading-6 text-(--text-secondary)">{t('Lost a phone, or signed in on someone else’s computer? This signs you out everywhere except here. Your password stays the same; change it too if someone may know it.', 'បាត់ទូរសព្ទ ឬបានចូលលើកុំព្យូទ័ររបស់អ្នកផ្សេង? វានឹងចាកចេញអ្នកពីគ្រប់ទីកន្លែង លើកលែងតែទីនេះ។ ពាក្យសម្ងាត់របស់អ្នកនៅដដែល។ សូមប្តូរវាផងដែរ ប្រសិនបើមាននរណាម្នាក់អាចដឹង។')}</p>
    <button type="submit" disabled={pending} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-(--bg-border) px-5 py-3 text-sm font-semibold text-(--text-primary) transition-colors hover:border-(--danger) hover:text-(--danger) disabled:cursor-not-allowed disabled:opacity-60">
      <LogOut size={16} aria-hidden="true" />{pending ? t('Signing out…', 'កំពុងចាកចេញ…') : t('Sign out other devices', 'ចាកចេញពីឧបករណ៍ផ្សេងទៀត')}
    </button>
  </form>
  {confirmDialog}
  </>
}
