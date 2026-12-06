'use client'

import { useI18n } from '@/components/LanguageProvider'
import { legalUrls } from '@/lib/legal-links'

/**
 * Terms & Conditions and Privacy Policy links, opened in a new tab so a sign-in or a payment
 * in progress isn't lost. 'links' shows the two links; 'payment' puts them in a sentence for
 * the KHQR panel. Renders nothing until NEXT_PUBLIC_SITE_URL is set.
 */
export function LegalLinks({ variant, className = '' }: { variant: 'links' | 'payment'; className?: string }) {
  const { t } = useI18n()
  const urls = legalUrls(process.env.NEXT_PUBLIC_SITE_URL)
  if (!urls) return null
  const link = (href: string, label: string) => <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--primary)">{label}<span className="sr-only">{t(' (opens in a new tab)', ' (បើកក្នុងផ្ទាំងថ្មី)')}</span></a>
  const terms = link(urls.terms, t('Terms & Conditions', 'លក្ខខណ្ឌប្រើប្រាស់'))
  const privacy = link(urls.privacy, t('Privacy Policy', 'គោលការណ៍ឯកជនភាព'))
  if (variant === 'links') return <p className={className}>{terms} {t('&', 'និង')} {privacy}</p>
  return <p className={className}>{t('By paying you agree to the', 'ដោយបង់ប្រាក់ អ្នកយល់ព្រមនឹង')} {terms} {t('and', 'និង')} {privacy}{t('.', '។')}</p>
}
