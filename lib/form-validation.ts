import type { Translate } from '@/lib/i18n'

/**
 * Reads the browser's built-in validity (required, minLength, type=email, min/max) and turns it
 * into short bilingual messages, so forms can show inline errors instead of browser bubbles.
 * Use with <form noValidate>. Returns the messages by field name and the first invalid field.
 */
export function collectFieldErrors(form: HTMLFormElement, t: Translate) {
  const errors: Record<string, string> = {}
  let first: HTMLElement | null = null
  for (const el of Array.from(form.elements)) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !el.name || el.type === 'hidden' || el.disabled || el.validity.valid) continue
    const v = el.validity
    errors[el.name] = v.valueMissing ? t('This field is required.', 'ត្រូវបំពេញប្រអប់នេះ។')
      : v.tooShort ? t(`Use at least ${el.minLength} characters.`, `សូមប្រើយ៉ាងហោចណាស់ ${el.minLength} តួអក្សរ។`)
      : v.typeMismatch ? t('Enter a valid email address.', 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលត្រឹមត្រូវ។')
      : v.rangeUnderflow || v.rangeOverflow ? t('This number is out of range.', 'លេខនេះលើសដែនកំណត់។')
      : v.stepMismatch ? t('Use at most 2 decimal places.', 'ប្រើខ្ទង់ទសភាគមិនលើសពី ២។')
      : v.badInput ? t('Enter a number.', 'សូមបញ្ចូលលេខ។')
      : t('Check this value.', 'សូមពិនិត្យតម្លៃនេះ។')
    first ??= el
  }
  return { errors, first }
}
