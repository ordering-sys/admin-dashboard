'use client'

import { ArrowUpRight, Menu, Moon, Sun } from 'lucide-react'
import { AccentPicker } from '@/components/AccentPicker'
import { useI18n } from '@/components/LanguageProvider'
import { LanguageSwitch } from '@/components/LanguageSwitch'

type AdminNavbarProps = {
  title: string
  siteUrl: string
  platform?: boolean
  theme: 'light' | 'dark'
  mobileOpen: boolean
  onOpenSidebar: () => void
  onToggleTheme: (origin?: Element | null) => void
}

export function AdminNavbar({ title, siteUrl, platform, theme, mobileOpen, onOpenSidebar, onToggleTheme }: AdminNavbarProps) {
  const { t } = useI18n()
  const themeLabel = theme === 'dark' ? t('Switch to light theme', 'ប្តូរទៅរចនាប័ទ្មភ្លឺ') : t('Switch to dark theme', 'ប្តូរទៅរចនាប័ទ្មងងឹត')
  return (
      <header className="admin-topbar">
        <div className="admin-page-location">
          <button className="admin-icon-button admin-mobile-toggle" aria-label={t('Open navigation', 'បើកការរុករក')} aria-expanded={mobileOpen}
            aria-controls="admin-navigation" onClick={onOpenSidebar}><Menu size={21} /></button>
          <div className="admin-page-heading">
            <p className="admin-page-title">{title}</p>
          </div>
        </div>
        <div className="admin-topbar-actions">
          <LanguageSwitch />
          <AccentPicker />
          <button className="admin-icon-button" onClick={event => onToggleTheme(event.currentTarget)} title={themeLabel}
            aria-label={themeLabel}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
          {!platform && siteUrl && <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="admin-site-link" aria-label={t('View shop website (opens in a new tab)', 'មើលគេហទំព័រហាង (បើកក្នុងផ្ទាំងថ្មី)')}>
            <span>{t('View Website', 'មើលគេហទំព័រ')}</span><ArrowUpRight size={17} aria-hidden="true" />
          </a>}
        </div>
      </header>
  )
}


