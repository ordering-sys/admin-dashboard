'use client'

import { ArrowUpRight, Menu, Moon, Sun } from 'lucide-react'

type AdminNavbarProps = {
  title: string
  siteUrl: string
  platform?: boolean
  theme: 'light' | 'dark'
  mobileOpen: boolean
  onOpenSidebar: () => void
  onToggleTheme: () => void
}

export function AdminNavbar({ title, siteUrl, platform, theme, mobileOpen, onOpenSidebar, onToggleTheme }: AdminNavbarProps) {
  return (
      <header className="admin-topbar">
        <div className="admin-page-location">
          <button className="admin-icon-button admin-mobile-toggle" aria-label="Open navigation" aria-expanded={mobileOpen}
            aria-controls="admin-navigation" onClick={onOpenSidebar}><Menu size={21} /></button>
          <div className="admin-page-heading">
            <p className="admin-page-title">{title}</p>
          </div>
        </div>
        <div className="admin-topbar-actions">
          <button className="admin-icon-button" onClick={onToggleTheme} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
          {!platform && siteUrl && <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="admin-site-link" aria-label="View shop website (opens in a new tab)">
            <span>View Website</span><ArrowUpRight size={17} aria-hidden="true" />
          </a>}
        </div>
      </header>
  )
}


