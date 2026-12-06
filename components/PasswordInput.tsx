'use client'

import { forwardRef, useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'

/**
 * A password box with a show/hide eye button. Takes the same props as <input>; the type is
 * managed here. The text goes back to hidden on submit so it isn't left on screen.
 */
export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(
  function PasswordInput({ className = '', ...props }, ref) {
    const { t } = useI18n()
    const [visible, setVisible] = useState(false)
    const label = visible ? t('Hide password', 'លាក់ពាក្យសម្ងាត់') : t('Show password', 'បង្ហាញពាក្យសម្ងាត់')
    return <span className="relative block">
      <input ref={ref} {...props} type={visible ? 'text' : 'password'} className={`${className} pr-12!`}
        autoCapitalize="none" autoCorrect="off" spellCheck={false}
        onKeyDown={event => { if (event.key === 'Enter') setVisible(false); props.onKeyDown?.(event) }} />
      <button type="button" onClick={() => setVisible(v => !v)} aria-label={label} title={label} aria-pressed={visible}
        disabled={props.disabled}
        className="absolute inset-y-0 right-1 my-auto grid size-10 place-items-center rounded-lg text-(--text-secondary) transition hover:text-(--text-primary) focus-visible:outline-2 focus-visible:outline-(--primary) disabled:opacity-50">
        {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
      </button>
    </span>
  },
)
