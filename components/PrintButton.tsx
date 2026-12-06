'use client'

import { Printer } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'

/** Opens the browser's print dialog (also "Save as PDF"). Hidden on the printout itself. */
export function PrintButton() {
  const { t } = useI18n()
  return <button type="button" onClick={() => window.print()}
    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-(--text-invert) print:hidden">
    <Printer size={16} aria-hidden />{t('Print or save as PDF', 'បោះពុម្ព ឬរក្សាទុកជា PDF')}
  </button>
}
