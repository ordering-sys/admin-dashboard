'use client'

import type { CSSProperties } from 'react'
import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { BarChart3, Building2, Check, Ellipsis, Globe, Pencil, ChevronRight, CirclePause, Clock3, Info, KeyRound, Plus, Search, ShieldCheck, ShieldOff, UserPlus, Users, X, Eye, LogOut, Download, Trash2 } from 'lucide-react'
import { PlatformForm } from '@/components/PlatformForm'
import { openForFirstPayment, activateWorkspace, createClientAdmin, deactivateWorkspace, resetClientAdminPassword, savePlatformRecord, setClientAdminAccess, setRestaurantSuspended } from '@/app/platform/actions'
import { optionLabel, type FormField } from '@/lib/platform-schema'
import { useI18n } from '@/components/LanguageProvider'
import { Select } from '@/components/Select'
import { AdminDomainForm } from '@/components/AdminDomainForm'
import { forceSignOut, startViewAsShop } from '@/app/platform/session-actions'
import { deleteRestaurantData } from '@/app/platform/data-actions'
import { RestaurantUsagePanel, UsageSummary, type PlanOption, type RestaurantUsage } from '@/components/platform/RestaurantUsage'
import styles from './PlatformClients.module.css'

export type { RestaurantUsage }

type Restaurant = { id: string; name: string; contact_email: string; status: string; operations_enabled: boolean; admin_domain: string | null; subscription: { plan: string; plan_id: string; status: string; period_end: string } | null; usage: RestaurantUsage | null; deleted?: boolean }
type Account = { id: string; name: string; email: string; restaurant_id: string | null; active: boolean }
type DialogState = { kind: 'restaurant'; row?: Restaurant } | { kind: 'admin'; restaurantId?: string } | { kind: 'access'; row: Account } | { kind: 'setup'; row: Restaurant } | { kind: 'domain'; row: Restaurant } | { kind: 'usage'; row: Restaurant } | { kind: 'suspend'; row: Restaurant } | { kind: 'view'; row: Restaurant } | { kind: 'signout'; row: Restaurant } | { kind: 'delete'; row: Restaurant }

export function PlatformClients({ restaurants, accounts, restaurantFields, planOptions = [], adminDomainRoot = null, adminMainDomain = null, isOwner = true }: { isOwner?: boolean; restaurants: Restaurant[]; accounts: Account[]; restaurantFields: FormField[]; planOptions?: PlanOption[]; adminDomainRoot?: string | null; adminMainDomain?: string | null }) {
  const { t } = useI18n()
  const [tab, setTab] = useState<'restaurants' | 'accounts'>('restaurants')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [dialogState, setDialog] = useState<DialogState | null>(null)
  const dialog = dialogState?.kind === 'setup' || dialogState?.kind === 'usage' || dialogState?.kind === 'suspend' || dialogState?.kind === 'view' || dialogState?.kind === 'signout' || dialogState?.kind === 'delete'
    ? { ...dialogState, row: restaurants.find(row => row.id === dialogState.row.id) ?? dialogState.row }
    : dialogState?.kind === 'access'
      ? { ...dialogState, row: accounts.find(row => row.id === dialogState.row.id) ?? dialogState.row }
      : dialogState
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const names = new Map(restaurants.map(row => [row.id, row.name]))
  const query = search.trim().toLowerCase()
  const visibleRestaurants = restaurants.filter(row => `${row.name} ${row.contact_email}`.toLowerCase().includes(query) && (status === 'all' || row.status === status))
  const visibleAccounts = accounts.filter(row => `${row.name} ${row.email} ${names.get(row.restaurant_id ?? '') ?? ''}`.toLowerCase().includes(query) && (status === 'all' || (row.active === false ? 'disabled' : 'enabled') === status))
  const lookups = { restaurant_id: restaurants.map(row => ({ id: row.id, name: row.name })) }
  const total = tab === 'restaurants' ? restaurants.length : accounts.length
  const shown = tab === 'restaurants' ? visibleRestaurants.length : visibleAccounts.length
  const dialogTitle = dialog?.kind === 'delete' ? t('Delete shop data', 'លុបទិន្នន័យហាង') : dialog?.kind === 'view' ? t('View as shop', 'មើលជាហាង') : dialog?.kind === 'signout' ? t('Sign everyone out', 'ចាកចេញគ្រប់គ្នា') : dialog?.kind === 'suspend' ? dialog.row.status === 'suspended' ? t('Reactivate restaurant', 'ដំណើរការភោជនីយដ្ឋានឡើងវិញ') : t('Suspend restaurant', 'ផ្អាកភោជនីយដ្ឋាន') : dialog?.kind === 'usage' ? t('Usage & staff', 'ការប្រើប្រាស់ និងបុគ្គលិក') : dialog?.kind === 'domain' ? t('Admin address', 'អាសយដ្ឋានអ្នកគ្រប់គ្រង') : dialog?.kind === 'setup' ? t('Workspace setup', 'ការរៀបចំកន្លែងធ្វើការ') : dialog?.kind === 'restaurant' ? dialog.row ? t('Edit restaurant', 'កែភោជនីយដ្ឋាន') : t('Add a restaurant', 'បន្ថែមភោជនីយដ្ឋាន') : dialog?.kind === 'admin' ? t('Create client admin', 'បង្កើតអ្នកគ្រប់គ្រងអតិថិជន') : t('Manage admin account', 'គ្រប់គ្រងគណនីអ្នកគ្រប់គ្រង')
  const setupAdmins = dialog?.kind === 'setup' ? accounts.filter(account => account.restaurant_id === dialog.row.id && account.active !== false) : []

  useEffect(() => {
    if (!dialogState) return
    const element = dialogRef.current
    const previousFocus = document.activeElement
    const overflow = document.body.style.overflow
    element?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = overflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [dialogState])

  function changeTab(next: 'restaurants' | 'accounts') { setTab(next); setSearch(''); setStatus('all') }
  function resetFilters() { setSearch(''); setStatus('all') }

  return <div className={styles.page}>
    <header className={styles.heading}>
      <div><span className="admin-eyebrow">{t('Client management', 'ការគ្រប់គ្រងអតិថិជន')}</span><h1>{t('Clients & restaurants', 'អតិថិជន និងភោជនីយដ្ឋាន')}</h1><p>{t('A home for every restaurant on your platform.', 'ផ្ទះសម្រាប់គ្រប់ភោជនីយដ្ឋាននៅលើប្រព័ន្ធរបស់អ្នក។')}</p></div>
      <div className={styles.actions}><button className={styles.secondary} onClick={() => setDialog({ kind: 'admin' })} disabled={!restaurants.length} title={!restaurants.length ? t('Add a restaurant first', 'សូមបន្ថែមភោជនីយដ្ឋានជាមុនសិន') : undefined}><UserPlus size={17} />{t('Create client admin', 'បង្កើតអ្នកគ្រប់គ្រងអតិថិជន')}</button><button className={styles.primary} onClick={() => setDialog({ kind: 'restaurant' })}><Plus size={18} />{t('Add restaurant', 'បន្ថែមភោជនីយដ្ឋាន')}</button></div>
    </header>

    <section aria-label={t('Client summary', 'សេចក្តីសង្ខេបអតិថិជន')} className={styles.metrics}>
      {[{ label: t('Restaurants', 'ភោជនីយដ្ឋាន'), value: restaurants.length, icon: Building2, hint: t('Registered on your platform', 'បានចុះឈ្មោះលើប្រព័ន្ធរបស់អ្នក'), tone: 'var(--primary)' }, { label: t('Active', 'សកម្ម'), value: restaurants.filter(row => row.status === 'active').length, icon: ShieldCheck, hint: t('Approved restaurants', 'ភោជនីយដ្ឋានដែលបានអនុម័ត'), tone: 'var(--fresh)' }, { label: t('Pending', 'កំពុងរង់ចាំ'), value: restaurants.filter(row => row.status === 'pending').length, icon: Clock3, hint: t('Awaiting approval', 'កំពុងរង់ចាំការអនុម័ត'), tone: '#d98e2b' }, { label: t('Client admins', 'អ្នកគ្រប់គ្រងអតិថិជន'), value: accounts.length, icon: Users, hint: t('Restaurant owner accounts', 'គណនីម្ចាស់ភោជនីយដ្ឋាន'), tone: 'var(--info)' }].map(({ label, value, icon: Icon, hint, tone }) => <div className={`${styles.metric} admin-stat-card`} style={{ '--tone': tone } as CSSProperties} key={label}><div><span>{label}</span><strong>{value}{value >= 500 ? '+' : ''}</strong><small>{hint}</small></div><span className={`${styles.metricIcon} admin-stat-icon`}><Icon size={21} strokeWidth={1.7} /></span></div>)}
    </section>

    <aside className={styles.notice}><Info size={18} /><div><strong>{t('Approval and workspace setup are separate steps', 'ការអនុម័ត និងការរៀបចំកន្លែងធ្វើការជាជំហានដាច់ដោយឡែក')}</strong><p>{t('Set a restaurant to Active to approve it. Its enabled admins can sign in, but will see a setup progress page until the workspace is ready. Select a restaurant’s workspace status to view its checklist.', 'កំណត់ភោជនីយដ្ឋានជា សកម្ម ដើម្បីអនុម័ត។ អ្នកគ្រប់គ្រងដែលបានបើកអាចចូលបាន ប៉ុន្តែនឹងឃើញទំព័រវឌ្ឍនភាពរហូតដល់កន្លែងធ្វើការរួចរាល់។ ជ្រើសរើសស្ថានភាពកន្លែងធ្វើការរបស់ភោជនីយដ្ឋាន ដើម្បីមើលបញ្ជីត្រួតពិនិត្យ។')}</p></div></aside>

    <section className={styles.directory} aria-label={t('Client directory', 'បញ្ជីអតិថិជន')}>
      <div className={styles.directoryHeader}><div><h2>{t('Client directory', 'បញ្ជីអតិថិជន')}</h2><p>{t('Manage restaurants and the people who run them.', 'គ្រប់គ្រងភោជនីយដ្ឋាន និងអ្នកដែលដំណើរការពួកវា។')}</p></div><span className={styles.directoryIcon}><Building2 size={21} /></span></div>
      <div className={styles.tabs} aria-label={t('Directory views', 'ទិដ្ឋភាពបញ្ជី')}><button aria-pressed={tab === 'restaurants'} onClick={() => changeTab('restaurants')}><Building2 size={16} />{t('Restaurants', 'ភោជនីយដ្ឋាន')}<span>{restaurants.length}</span></button><button aria-pressed={tab === 'accounts'} onClick={() => changeTab('accounts')}><Users size={16} />{t('Client admins', 'អ្នកគ្រប់គ្រងអតិថិជន')}<span>{accounts.length}</span></button></div>
      <div className={styles.toolbar}>
        <div className={styles.search}><Search size={18} aria-hidden="true" /><input aria-label={tab === 'restaurants' ? t('Search restaurants by name or email', 'ស្វែងរកភោជនីយដ្ឋានតាមឈ្មោះ ឬអ៊ីមែល') : t('Search admins by name, email, or restaurant', 'ស្វែងរកអ្នកគ្រប់គ្រងតាមឈ្មោះ អ៊ីមែល ឬភោជនីយដ្ឋាន')} placeholder={tab === 'restaurants' ? t('Search restaurants or email…', 'ស្វែងរកភោជនីយដ្ឋាន ឬអ៊ីមែល…') : t('Search admins or restaurants…', 'ស្វែងរកអ្នកគ្រប់គ្រង ឬភោជនីយដ្ឋាន…')} value={search} onChange={event => setSearch(event.target.value)} />{search && <button aria-label={t('Clear search', 'សម្អាតការស្វែងរក')} onClick={() => setSearch('')}><X size={16} /></button>}</div>
        <div className={styles.filter}><Select label={t('Filter by status', 'ត្រងតាមស្ថានភាព')} value={status} onChange={setStatus} align="right"
          options={[{ value: 'all', label: t('All statuses', 'គ្រប់ស្ថានភាព') }, ...(tab === 'restaurants' ? ['active', 'pending', 'suspended'] : ['enabled', 'disabled']).map(value => ({ value, label: t(optionLabel(value)) }))]} /></div>
      </div>

      {!shown ? <div className={styles.empty}>
        <span className={styles.emptyIcon}>{total ? <Search size={28} /> : tab === 'restaurants' ? <Building2 size={30} /> : <Users size={30} />}</span>
        <h3>{total ? t('No matches found', 'រកមិនឃើញលទ្ធផល') : tab === 'restaurants' ? t('Your first restaurant starts here', 'ភោជនីយដ្ឋានដំបូងរបស់អ្នកចាប់ផ្តើមនៅទីនេះ') : t('Give your clients a place to start', 'ផ្តល់កន្លែងចាប់ផ្តើមដល់អតិថិជនរបស់អ្នក')}</h3>
        <p>{total ? t('Try another search or clear your filters to see all records.', 'សូមសាកល្បងការស្វែងរកផ្សេង ឬសម្អាតតម្រង ដើម្បីមើលកំណត់ត្រាទាំងអស់។') : tab === 'restaurants' ? t('Add a restaurant, then create an admin account for its owner. Everything you need to manage the relationship lives here.', 'បន្ថែមភោជនីយដ្ឋាន រួចបង្កើតគណនីអ្នកគ្រប់គ្រងសម្រាប់ម្ចាស់។ អ្វីៗដែលអ្នកត្រូវការដើម្បីគ្រប់គ្រងទំនាក់ទំនងមាននៅទីនេះ។') : restaurants.length ? t('Create an admin account and connect it to a restaurant. You can manage their access here anytime.', 'បង្កើតគណនីអ្នកគ្រប់គ្រង ហើយភ្ជាប់វាទៅភោជនីយដ្ឋាន។ អ្នកអាចគ្រប់គ្រងសិទ្ធិរបស់ពួកគេនៅទីនេះគ្រប់ពេល។') : t('Add a restaurant first, then create an account for its owner.', 'បន្ថែមភោជនីយដ្ឋានជាមុនសិន រួចបង្កើតគណនីសម្រាប់ម្ចាស់។')}</p>
        {total ? <button className={styles.secondary} onClick={resetFilters}>{t('Clear filters', 'សម្អាតតម្រង')}</button> : tab === 'restaurants' || !restaurants.length ? <button className={styles.primary} onClick={() => setDialog({ kind: 'restaurant' })}><Plus size={17} />{t('Add your first restaurant', 'បន្ថែមភោជនីយដ្ឋានដំបូង')}</button> : <button className={styles.primary} onClick={() => setDialog({ kind: 'admin' })}><UserPlus size={17} />{t('Create client admin', 'បង្កើតអ្នកគ្រប់គ្រងអតិថិជន')}</button>}
        {!total && tab === 'restaurants' && <div className={styles.steps}><span><b>1</b>{t('Add restaurant', 'បន្ថែមភោជនីយដ្ឋាន')}</span><ChevronRight size={14} /><span><b>2</b>{t('Create admin', 'បង្កើតអ្នកគ្រប់គ្រង')}</span><ChevronRight size={14} /><span><b>3</b>{t('Complete setup', 'បញ្ចប់ការរៀបចំ')}</span></div>}
      </div> : tab === 'restaurants' ? <div className={styles.list}>
        <div className={styles.columnHead}><span>{t('Restaurant', 'ភោជនីយដ្ឋាន')}</span><span>{t('Status', 'ស្ថានភាព')}</span><span>{t('Workspace', 'កន្លែងធ្វើការ')}</span><span>{t('Actions', 'សកម្មភាព')}</span></div>
        {visibleRestaurants.map(row => <article key={row.id} className={styles.row}>
          <div className={styles.identity}><span className={styles.avatar}>{row.name.trim().slice(0, 1).toUpperCase() || 'R'}</span><div><h3>{row.name}</h3><p>{row.contact_email}</p><UsageSummary usage={row.usage} /></div></div>
          <div>{row.deleted ? <span className={styles.badge} data-status="suspended"><Trash2 size={12} />{t('Data deleted', 'ទិន្នន័យបានលុប')}</span> : <Status value={row.status} />}</div>
          <button className={styles.setupLink} onClick={() => setDialog({ kind: 'setup', row })} aria-label={t(`View workspace setup for ${row.name}`, `មើលការរៀបចំកន្លែងធ្វើការសម្រាប់ ${row.name}`)}><span>{row.operations_enabled ? <><Check size={15} />{t('Setup complete', 'ការរៀបចំរួចរាល់')}</> : <><Clock3 size={15} />{t('Setup required', 'ត្រូវការរៀបចំ')}</>}</span><small>{t('View setup', 'មើលការរៀបចំ')}<ChevronRight size={12} /></small></button>
          <div className={styles.rowActions}>
            <button className={styles.usageButton} onClick={() => setDialog({ kind: 'usage', row })}><BarChart3 size={15} aria-hidden />{t('Usage', 'ការប្រើប្រាស់')}<span className="sr-only"> {row.name}</span></button>
            <RowMenu label={t(`More actions for ${row.name}`, `សកម្មភាពបន្ថែមសម្រាប់ ${row.name}`)} items={row.deleted ? [
              ...(isOwner ? [{ icon: Download, label: t('Export data', 'នាំចេញទិន្នន័យ'), onSelect: () => downloadExport(row.id) }] : []),
            ] : [
              { icon: Pencil, label: t('Edit restaurant', 'កែភោជនីយដ្ឋាន'), onSelect: () => setDialog({ kind: 'restaurant', row }) },
              { icon: Globe, label: t('Admin address', 'អាសយដ្ឋានអ្នកគ្រប់គ្រង'), hint: row.admin_domain ?? undefined, onSelect: () => setDialog({ kind: 'domain', row }) },
              { icon: UserPlus, label: t('Create admin', 'បង្កើតអ្នកគ្រប់គ្រង'), onSelect: () => setDialog({ kind: 'admin', restaurantId: row.id }) },
              { icon: Eye, label: t('View as shop', 'មើលជាហាង'), hint: t('Read-only', 'មើលតែប៉ុណ្ណោះ'), onSelect: () => setDialog({ kind: 'view', row }) },
              { icon: LogOut, label: t('Sign everyone out', 'ចាកចេញគ្រប់គ្នា'), onSelect: () => setDialog({ kind: 'signout', row }) },
              row.status === 'suspended'
                ? { icon: ShieldCheck, label: t('Reactivate restaurant', 'ដំណើរការភោជនីយដ្ឋានឡើងវិញ'), onSelect: () => setDialog({ kind: 'suspend', row }) }
                : { icon: CirclePause, label: t('Suspend restaurant', 'ផ្អាកភោជនីយដ្ឋាន'), onSelect: () => setDialog({ kind: 'suspend', row }) },
              ...(isOwner ? [
                { icon: Download, label: t('Export data', 'នាំចេញទិន្នន័យ'), hint: 'JSON', onSelect: () => downloadExport(row.id) },
                { icon: Trash2, label: t('Delete shop data', 'លុបទិន្នន័យហាង'), onSelect: () => setDialog({ kind: 'delete', row }) },
              ] : []),
            ]} />
          </div>
        </article>)}
      </div> : <div className={styles.list}>
        <div className={styles.columnHead}><span>{t('Client admin', 'អ្នកគ្រប់គ្រងអតិថិជន')}</span><span>{t('Account', 'គណនី')}</span><span>{t('Restaurant', 'ភោជនីយដ្ឋាន')}</span><span>{t('Actions', 'សកម្មភាព')}</span></div>
        {visibleAccounts.map(row => <article key={row.id} className={styles.row}>
          <div className={styles.identity}><span className={styles.avatar}>{(row.name || row.email).slice(0, 1).toUpperCase()}</span><div><h3>{row.name || t('Client admin', 'អ្នកគ្រប់គ្រងអតិថិជន')}</h3><p>{row.email}</p></div></div>
          <div><Status value={row.active === false ? 'disabled' : 'enabled'} /></div>
          <span className={styles.workspace}>{names.get(row.restaurant_id ?? '') ?? t('Restaurant not assigned', 'មិនទាន់ភ្ជាប់ភោជនីយដ្ឋាន')}</span>
          <div className={styles.rowActions}><button onClick={() => setDialog({ kind: 'access', row })}>{t('Manage', 'គ្រប់គ្រង')}<span className="sr-only">{t(` access for ${row.name || row.email}`, ` សិទ្ធិសម្រាប់ ${row.name || row.email}`)}</span></button></div>
        </article>)}
      </div>}
      <footer className={styles.listFooter}><span role="status">{tab === 'restaurants' ? t(`${shown} of ${total} restaurants`, `${shown} ក្នុងចំណោម ${total} ភោជនីយដ្ឋាន`) : t(`${shown} of ${total} client admins`, `${shown} ក្នុងចំណោម ${total} អ្នកគ្រប់គ្រងអតិថិជន`)}</span><span>{total >= 500 ? t('Latest 500 records', 'កំណត់ត្រាចុងក្រោយ 500') : t('Only system owners can manage clients', 'មានតែម្ចាស់ប្រព័ន្ធទេ ដែលអាចគ្រប់គ្រងអតិថិជនបាន')}</span></footer>
    </section>

    {dialog && <dialog ref={dialogRef} className={`${styles.dialog} ${dialog.kind === 'usage' ? styles.dialogWide : ''}`} aria-labelledby={titleId} onCancel={() => setDialog(null)} onClick={event => { if (event.target === event.currentTarget) setDialog(null) }}>
      <div className={styles.dialogHeader}><div><span className={styles.dialogIcon}>{dialog.kind === 'usage' ? <Users size={22} /> : dialog.kind === 'restaurant' || dialog.kind === 'setup' || dialog.kind === 'domain' ? <Building2 size={22} /> : <UserPlus size={22} />}</span><h2 id={titleId}>{dialogTitle}</h2><p>{dialog.kind === 'usage' ? `${dialog.row.name}${dialog.row.subscription ? ` · ${dialog.row.subscription.plan}` : ''}` : dialog.kind === 'setup' || dialog.kind === 'domain' || dialog.kind === 'suspend' || dialog.kind === 'view' || dialog.kind === 'signout' || dialog.kind === 'delete' ? dialog.row.name : dialog.kind === 'restaurant' ? t('Keep the restaurant’s details and access status up to date.', 'រក្សាព័ត៌មាន និងស្ថានភាពសិទ្ធិរបស់ភោជនីយដ្ឋានឱ្យទាន់សម័យ។') : dialog.kind === 'admin' ? t('Connect a restaurant owner to their workspace.', 'ភ្ជាប់ម្ចាស់ភោជនីយដ្ឋានទៅកន្លែងធ្វើការរបស់ពួកគេ។') : `${dialog.row.name || ''}${dialog.row.name ? ' · ' : ''}${dialog.row.email}`}</p></div><button aria-label={t('Close dialog', 'បិទផ្ទាំង')} onClick={() => setDialog(null)}><X size={20} /></button></div>

      <div className={styles.dialogBody}>
        {dialog.kind === 'delete' ? <DeletePanel row={dialog.row} /> : dialog.kind === 'view' ? <ViewAsPanel row={dialog.row} /> : dialog.kind === 'signout' ? <SignOutPanel kind="restaurant" id={dialog.row.id} name={dialog.row.name} /> : dialog.kind === 'suspend' ? <SuspendPanel row={dialog.row} /> : dialog.kind === 'usage' ? <RestaurantUsagePanel usage={dialog.row.usage} restaurantId={dialog.row.id} subscription={dialog.row.subscription} plans={planOptions} /> : dialog.kind === 'domain' ? <AdminDomainForm key={dialog.row.id} restaurantId={dialog.row.id} domain={dialog.row.admin_domain} root={adminDomainRoot} mainDomain={adminMainDomain} /> : dialog.kind === 'setup' ? <div className={styles.setupGuide}>
          <ol className={styles.checklist}>
            {[
              { key: 'register', title: t('Register restaurant', 'ចុះឈ្មោះភោជនីយដ្ឋាន'), done: true, detail: t('The restaurant has been added to your platform.', 'ភោជនីយដ្ឋានត្រូវបានបន្ថែមទៅប្រព័ន្ធរបស់អ្នក។') },
              { key: 'admin', title: t('Create an enabled client admin', 'បង្កើតអ្នកគ្រប់គ្រងអតិថិជនដែលបានបើក'), done: setupAdmins.length > 0, detail: setupAdmins.length ? t(`${setupAdmins.length} enabled admin account${setupAdmins.length === 1 ? '' : 's'} linked to this restaurant.`, `គណនីអ្នកគ្រប់គ្រងដែលបានបើក ${setupAdmins.length} ភ្ជាប់នឹងភោជនីយដ្ឋាននេះ។`) : t('Create an admin account for the owner, or enable an existing linked account.', 'បង្កើតគណនីអ្នកគ្រប់គ្រងសម្រាប់ម្ចាស់ ឬបើកគណនីដែលភ្ជាប់រួច។') },
              { key: 'approve', title: t('Approve the restaurant', 'អនុម័តភោជនីយដ្ឋាន'), done: dialog.row.status === 'active', detail: dialog.row.status === 'active' ? t('Restaurant status is Active.', 'ស្ថានភាពភោជនីយដ្ឋានគឺ សកម្ម។') : t(`Current status: ${optionLabel(dialog.row.status).en}. Set it to Active when approved.`, `ស្ថានភាពបច្ចុប្បន្ន៖ ${optionLabel(dialog.row.status).km}។ កំណត់វាជា សកម្ម នៅពេលអនុម័ត។`) },
              { key: 'subscription', title: t('Add a subscription', 'បន្ថែមការជាវ'), done: !!dialog.row.subscription, detail: dialog.row.subscription ? t(`${dialog.row.subscription.plan} · ${optionLabel(dialog.row.subscription.status).en} until ${dialog.row.subscription.period_end}.`, `${dialog.row.subscription.plan} · ${optionLabel(dialog.row.subscription.status).km} រហូតដល់ ${dialog.row.subscription.period_end}។`) : t('Record a trial or active subscription for this restaurant in Subscriptions & billing.', 'កត់ត្រាការជាវសាកល្បង ឬសកម្មសម្រាប់ភោជនីយដ្ឋាននេះ នៅក្នុង ការជាវ និងវិក្កយបត្រ។') },
              { key: 'activate', title: t('Prepare and activate the workspace', 'រៀបចំ និងដំណើរការកន្លែងធ្វើការ'), done: dialog.row.operations_enabled, detail: dialog.row.operations_enabled ? t('Workspace setup has been marked complete.', 'ការរៀបចំកន្លែងធ្វើការត្រូវបានសម្គាល់ថារួចរាល់។') : t('Activate this restaurant’s workspace after approval, admin account, and subscription setup.', 'ដំណើរការកន្លែងធ្វើការរបស់ភោជនីយដ្ឋាននេះ ក្រោយការអនុម័ត គណនីអ្នកគ្រប់គ្រង និងការរៀបចំការជាវ។') },
            ].map((step, index) => <li key={step.key} data-complete={step.done}><span className={styles.stepMark}>{step.done ? <Check size={15} /> : index + 1}</span><div><h3>{step.title}</h3><p>{step.detail}</p></div></li>)}
          </ol>
          {!dialog.row.operations_enabled && <div className={styles.setupExplanation}><Info size={17} /><p>{t('Activation gives linked admins access to this restaurant’s menu, tables, orders, and staff. New restaurants start with an empty menu.', 'ការដំណើរការផ្តល់ឱ្យអ្នកគ្រប់គ្រងដែលភ្ជាប់ នូវសិទ្ធិចូលប្រើម៉ឺនុយ តុ ការកុម្ម៉ង់ និងបុគ្គលិករបស់ភោជនីយដ្ឋាននេះ។ ភោជនីយដ្ឋានថ្មីចាប់ផ្តើមដោយម៉ឺនុយទទេ។')}</p></div>}
          {dialog.row.operations_enabled && <details className="rounded-xl border border-(--bg-border) p-4">
            <summary className="min-h-10 cursor-pointer content-center text-sm font-semibold text-(--danger)">{t('Deactivate workspace', 'បិទកន្លែងធ្វើការ')}</summary>
            <p className="mb-4 mt-2 text-xs leading-5 text-(--text-secondary)">{t('Staff are sent to the setup page and guests can’t order until you activate it again. Menu, tables, orders and staff are kept. To block sign-in completely, suspend the restaurant instead.', 'បុគ្គលិកនឹងត្រូវបញ្ជូនទៅទំព័ររៀបចំ ហើយភ្ញៀវមិនអាចកុម្ម៉ង់បានទេ រហូតដល់អ្នកដំណើរការវាឡើងវិញ។ ម៉ឺនុយ តុ ការកុម្ម៉ង់ និងបុគ្គលិកត្រូវបានរក្សាទុក។ ដើម្បីរារាំងការចូលទាំងស្រុង សូមផ្អាកភោជនីយដ្ឋានជំនួសវិញ។')}</p>
            <PlatformForm key={`deactivate-${dialog.row.id}`} action={deactivateWorkspace.bind(null, dialog.row.id)} fields={[{ name: 'reason', label: { en: 'Reason', km: 'មូលហេតុ' }, required: true }]} label={t('Deactivate workspace', 'បិទកន្លែងធ្វើការ')} tone="danger" confirmMessage={t(`Deactivate the workspace for ${dialog.row.name}? Staff and guests lose access until you activate it again.`, `បិទកន្លែងធ្វើការសម្រាប់ ${dialog.row.name}? បុគ្គលិក និងភ្ញៀវនឹងបាត់សិទ្ធិរហូតដល់អ្នកដំណើរការវាឡើងវិញ។`)} />
          </details>}
          {!dialog.row.operations_enabled && !dialog.row.subscription && isOwner && dialog.row.status === 'active' && setupAdmins.length > 0 && planOptions.length > 0 && <section className="grid gap-3 rounded-xl border border-(--primary)/40 bg-(--primary-glow) p-4">
            <div><h3 className="text-sm font-semibold">{t('Owner pays first (recommended)', 'ម្ចាស់បង់ប្រាក់មុន (ណែនាំ)')}</h3>
              <p className="mt-1 text-xs leading-5 text-(--text-secondary)">{t('Pick their plan. When the owner signs in they pay with KHQR, get a receipt, set their own password and shop name, then their dashboard opens. No trial needed.', 'ជ្រើសគម្រោងរបស់ពួកគេ។ នៅពេលម្ចាស់ចូល ពួកគេបង់តាម KHQR ទទួលបង្កាន់ដៃ កំណត់ពាក្យសម្ងាត់ និងឈ្មោះហាងផ្ទាល់ខ្លួន បន្ទាប់មកផ្ទាំងគ្រប់គ្រងនឹងបើក។ មិនចាំបាច់សាកល្បងទេ។')}</p></div>
            <PlatformForm key={`first-pay-${dialog.row.id}`} action={openForFirstPayment.bind(null, dialog.row.id)} onSuccess={() => setDialog(null)}
              fields={[{ name: 'plan_id', label: { en: 'Plan', km: 'គម្រោង' }, type: 'select', required: true }]}
              lookups={{ plan_id: planOptions.map(plan => ({ id: plan.id, name: `${plan.name} · ${plan.price.toFixed(2)}/${plan.interval === 'yearly' ? t('year', 'ឆ្នាំ') : t('month', 'ខែ')}` })) }}
              label={t('Open for payment', 'បើកសម្រាប់ការបង់ប្រាក់')} />
            <p className="text-center text-[11px] text-(--text-secondary)">{t('Or add a trial in Subscriptions, then use Activate workspace below.', 'ឬបន្ថែមការសាកល្បងក្នុង ការជាវ រួចប្រើ ដំណើរការកន្លែងធ្វើការ ខាងក្រោម។')}</p>
          </section>}
          {!dialog.row.operations_enabled && <PlatformForm key={dialog.row.id} action={activateWorkspace.bind(null, dialog.row.id)} fields={[]} label={t('Activate workspace', 'ដំណើរការកន្លែងធ្វើការ')} disabled={dialog.row.status !== 'active' || !setupAdmins.length || !dialog.row.subscription} />}
          <p className={styles.setupOutcome}>{dialog.row.status !== 'active' ? t('Client sign-in is blocked until the restaurant is approved.', 'ការចូលរបស់អតិថិជនត្រូវបានរារាំង រហូតដល់ភោជនីយដ្ឋានត្រូវបានអនុម័ត។') : !setupAdmins.length ? t('Create or enable a linked admin account so the owner can sign in.', 'បង្កើត ឬបើកគណនីអ្នកគ្រប់គ្រងដែលភ្ជាប់ ដើម្បីឱ្យម្ចាស់អាចចូលបាន។') : dialog.row.operations_enabled ? t('Enabled client admins can open their restaurant workspace.', 'អ្នកគ្រប់គ្រងអតិថិជនដែលបានបើក អាចបើកកន្លែងធ្វើការភោជនីយដ្ឋានរបស់ពួកគេបាន។') : !dialog.row.subscription ? t('Add a trial or active subscription for this restaurant before activating its workspace.', 'បន្ថែមការជាវសាកល្បង ឬសកម្មសម្រាប់ភោជនីយដ្ឋាននេះ មុនដំណើរការកន្លែងធ្វើការ។') : t('Client admins can sign in now. They will see the setup progress page while the workspace is being prepared.', 'អ្នកគ្រប់គ្រងអតិថិជនអាចចូលបានឥឡូវនេះ។ ពួកគេនឹងឃើញទំព័រវឌ្ឍនភាព ខណៈកន្លែងធ្វើការកំពុងត្រូវបានរៀបចំ។')}</p>
          <div className={styles.setupActions}>{!setupAdmins.length && <button className={styles.primary} onClick={() => setDialog({ kind: 'admin', restaurantId: dialog.row.id })}><UserPlus size={16} />{t('Create client admin', 'បង្កើតអ្នកគ្រប់គ្រងអតិថិជន')}</button>}{dialog.row.status !== 'active' && <button className={styles.secondary} onClick={() => setDialog({ kind: 'restaurant', row: dialog.row })}>{t('Edit restaurant status', 'កែស្ថានភាពភោជនីយដ្ឋាន')}</button>}{!dialog.row.subscription && !dialog.row.operations_enabled && <Link className={styles.secondary} href="/platform/subscriptions">{t('Add subscription', 'បន្ថែមការជាវ')}</Link>}</div>
        </div> : dialog.kind === 'restaurant' ? <PlatformForm action={savePlatformRecord.bind(null, 'clients', dialog.row?.id ?? null)} fields={restaurantFields} values={dialog.row && { name: dialog.row.name, contact_email: dialog.row.contact_email, status: dialog.row.status }} label={dialog.row ? t('Save restaurant', 'រក្សាទុកភោជនីយដ្ឋាន') : t('Add restaurant', 'បន្ថែមភោជនីយដ្ឋាន')} onSuccess={() => setDialog(null)} /> : dialog.kind === 'admin' ? <PlatformForm action={createClientAdmin} onSuccess={() => setDialog(null)} values={{ restaurant_id: dialog.restaurantId ?? '' }} fields={[
          { name: 'restaurant_id', label: { en: 'Restaurant', km: 'ភោជនីយដ្ឋាន' }, type: 'select', required: true }, { name: 'name', label: { en: 'Full name', km: 'ឈ្មោះពេញ' }, required: true }, { name: 'email', label: { en: 'Email address', km: 'អាសយដ្ឋានអ៊ីមែល' }, type: 'email', required: true }, { name: 'password', label: { en: 'Initial password', km: 'ពាក្យសម្ងាត់ដំបូង' }, type: 'password', required: true },
        ]} lookups={lookups} label={t('Create client admin', 'បង្កើតអ្នកគ្រប់គ្រងអតិថិជន')} disabled={!restaurants.length} /> : <div className="grid gap-4">
          <section className="grid gap-3 rounded-xl border border-(--bg-border) p-4" aria-labelledby="access-title">
            <div className="flex items-start gap-3"><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${dialog.row.active === false ? 'bg-(--primary-glow) text-(--primary)' : 'bg-(--danger)/10 text-(--danger)'}`}>{dialog.row.active === false ? <ShieldCheck size={17} aria-hidden /> : <ShieldOff size={17} aria-hidden />}</span>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 id="access-title" className="text-sm font-semibold">{t('Account access', 'សិទ្ធិចូលគណនី')}</h3>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${dialog.row.active === false ? 'bg-(--danger)/10 text-(--danger)' : 'bg-(--fresh)/10 text-(--fresh)'}`}>{dialog.row.active === false ? t('Disabled', 'បានបិទ') : t('Active', 'សកម្ម')}</span></div>
                <p className="mt-1 text-xs leading-5 text-(--text-secondary)">{dialog.row.active === false ? t('This admin can’t sign in. Enable the account to restore access.', 'អ្នកគ្រប់គ្រងនេះមិនអាចចូលបានទេ។ បើកគណនីដើម្បីស្តារសិទ្ធិ។') : t('Disabling signs this admin out everywhere at once. Their data is kept.', 'ការបិទនឹងចាកចេញអ្នកគ្រប់គ្រងនេះពីគ្រប់ទីកន្លែងភ្លាមៗ។ ទិន្នន័យរបស់ពួកគេត្រូវបានរក្សាទុក។')}</p></div></div>
          <PlatformForm key={`access-${dialog.row.id}`} tone={dialog.row.active === false ? 'primary' : 'danger'} confirmMessage={dialog.row.active === false ? undefined : t(`Disable ${dialog.row.email}? They will be signed out and can't sign in until enabled again.`, `បិទ ${dialog.row.email}? ពួកគេនឹងត្រូវចាកចេញ ហើយមិនអាចចូលបានរហូតដល់បើកវិញ។`)} action={setClientAdminAccess.bind(null, dialog.row.id, dialog.row.active === false)} fields={[{ name: 'reason', label: { en: 'Reason for access change', km: 'មូលហេតុនៃការផ្លាស់ប្តូរសិទ្ធិ' }, required: true }]} label={dialog.row.active === false ? t('Enable account', 'បើកគណនី') : t('Disable account', 'បិទគណនី')} />
          </section>
          <section className="grid gap-3 rounded-xl border border-(--bg-border) p-4" aria-labelledby="signout-title">
            <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><LogOut size={17} aria-hidden /></span><div><h3 id="signout-title" className="text-sm font-semibold">{t('Sign out everywhere', 'ចាកចេញពីគ្រប់ទីកន្លែង')}</h3>
              <p className="mt-1 text-xs leading-5 text-(--text-secondary)">{t('For a lost phone or a shared password. Every device is signed out; the password and access stay the same.', 'សម្រាប់ទូរសព្ទបាត់ ឬពាក្យសម្ងាត់ដែលបានចែករំលែក។ គ្រប់ឧបករណ៍ត្រូវបានចាកចេញ ពាក្យសម្ងាត់ និងសិទ្ធិនៅដដែល។')}</p></div></div>
            <SignOutPanel kind="account" id={dialog.row.id} name={dialog.row.email} />
          </section>
          <section className="grid gap-3 rounded-xl border border-(--bg-border) p-4" aria-labelledby="reset-password-title">
            <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><KeyRound size={17} aria-hidden /></span><div><h3 id="reset-password-title" className="text-sm font-semibold">{t('Reset password', 'កំណត់ពាក្យសម្ងាត់ឡើងវិញ')}</h3>
              <p className="mt-1 text-xs leading-5 text-(--text-secondary)">{t('For an owner who can’t sign in. Their old password stops working immediately. Share the new one privately, never in a group chat.', 'សម្រាប់ម្ចាស់ដែលមិនអាចចូលបាន។ ពាក្យសម្ងាត់ចាស់ឈប់ដំណើរការភ្លាមៗ។ សូមចែករំលែកពាក្យសម្ងាត់ថ្មីជាឯកជន កុំផ្ញើក្នុងក្រុមជជែក។')}</p></div></div>
            <PlatformForm key={`reset-${dialog.row.id}`} action={resetClientAdminPassword.bind(null, dialog.row.id)} fields={[
              { name: 'password', label: { en: 'New password', km: 'ពាក្យសម្ងាត់ថ្មី' }, type: 'password', required: true },
              { name: 'confirm_password', label: { en: 'Confirm new password', km: 'បញ្ជាក់ពាក្យសម្ងាត់ថ្មី' }, type: 'password', required: true },
              { name: 'reason', label: { en: 'Reason for reset', km: 'មូលហេតុនៃការកំណត់ឡើងវិញ' }, required: true },
            ]} label={t('Reset password', 'កំណត់ពាក្យសម្ងាត់ឡើងវិញ')} confirmMessage={t(`Set a new password for ${dialog.row.email}? Their current password will stop working.`, `កំណត់ពាក្យសម្ងាត់ថ្មីសម្រាប់ ${dialog.row.email}? ពាក្យសម្ងាត់បច្ចុប្បន្នរបស់ពួកគេនឹងឈប់ដំណើរការ។`)} />
          </section>
        </div>}
      </div>
    </dialog>}
  </div>
}

/** Opens the shop's admin read-only, after saying what that means. */
function ViewAsPanel({ row }: { row: Restaurant }) {
  const { t } = useI18n()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function open() {
    setPending(true); setError('')
    // On success the action redirects to the shop's dashboard; it only returns on an error.
    const result = await startViewAsShop(row.id).catch(() => ({ error: t('Could not open the shop. Please try again.', 'មិនអាចបើកហាងបានទេ។ សូមព្យាយាមម្តងទៀត។') }))
    setPending(false)
    if (result?.error) setError(result.error)
  }
  return <div className="grid gap-4">
    <ul className="grid gap-2 rounded-xl border border-(--bg-border) p-4 text-sm leading-6">
      {[
        t('You see the shop’s admin exactly as the owner does: dashboard, menu, tables, orders, reports.', 'អ្នកឃើញផ្ទាំងគ្រប់គ្រងហាងដូចម្ចាស់ហាងឃើញ៖ ផ្ទាំងទូទៅ ម៉ឺនុយ តុ ការកុម្ម៉ង់ និងរបាយការណ៍។'),
        t('Read-only: every save, order change or setting is refused.', 'មើលតែប៉ុណ្ណោះ៖ ការរក្សាទុក ការផ្លាស់ប្តូរការកុម្ម៉ង់ ឬការកំណត់ទាំងអស់ត្រូវបានបដិសេធ។'),
        t('It ends after one hour, or when you choose Exit. Each view is written to the audit log.', 'វាបញ្ចប់បន្ទាប់ពីមួយម៉ោង ឬនៅពេលអ្នកចុច ចាកចេញ។ ការមើលនីមួយៗត្រូវបានកត់ត្រាក្នុងកំណត់ហេតុសវនកម្ម។'),
      ].map(line => <li key={line} className="flex gap-2"><span aria-hidden className="text-(--text-secondary)">•</span>{line}</li>)}
    </ul>
    {!row.operations_enabled && <p className="text-sm text-(--text-secondary)">{t('This shop’s workspace isn’t set up yet, so there is nothing to view.', 'កន្លែងធ្វើការរបស់ហាងនេះមិនទាន់រៀបចំនៅឡើយ ដូច្នេះគ្មានអ្វីត្រូវមើលទេ។')}</p>}
    {error && <p role="alert" className="text-sm text-(--danger)">{error}</p>}
    <button type="button" className={styles.primary} onClick={open} disabled={pending || !row.operations_enabled}><Eye size={16} aria-hidden />{pending ? t('Opening…', 'កំពុងបើក…') : t('Open shop admin', 'បើកផ្ទាំងគ្រប់គ្រងហាង')}</button>
  </div>
}

/** Starts the JSON download of one shop's data (the route sends it as an attachment). */
function downloadExport(id: string) {
  const link = document.createElement('a')
  link.href = `/platform/export/${id}`
  link.download = ''
  link.click()
}

/** Permanently deletes a suspended shop's data, after an export and with its name typed to confirm. */
function DeletePanel({ row }: { row: Restaurant }) {
  const { t } = useI18n()
  const ready = row.status === 'suspended'
  return <div className="grid gap-4">
    <ul className="grid gap-2 rounded-xl border border-(--danger)/40 p-4 text-sm leading-6">
      {[
        t('Deleted for good: menu, photos, tables, orders, owner and staff accounts, Telegram and website settings. This can’t be undone.', 'លុបជាអចិន្ត្រៃយ៍៖ ម៉ឺនុយ រូបភាព តុ ការកុម្ម៉ង់ គណនីម្ចាស់ និងបុគ្គលិក ការកំណត់ Telegram និងគេហទំព័រ។ មិនអាចត្រឡប់វិញបានទេ។'),
        t('Kept: payments and subscriptions (billing records the law asks you to keep), under the name “Deleted shop”, and the audit log.', 'រក្សាទុក៖ ការបង់ប្រាក់ និងការជាវ (កំណត់ត្រាវិក្កយបត្រដែលច្បាប់តម្រូវឱ្យរក្សាទុក) ក្រោមឈ្មោះ “ហាងដែលបានលុប” និងកំណត់ហេតុសវនកម្ម។'),
        t('Export the data first and give it to the owner if they asked for it.', 'សូមនាំចេញទិន្នន័យជាមុនសិន ហើយផ្តល់ឱ្យម្ចាស់ហាង ប្រសិនបើពួកគេបានស្នើ។'),
      ].map(line => <li key={line} className="flex gap-2"><span aria-hidden className="text-(--danger)">•</span>{line}</li>)}
    </ul>
    <a href={`/platform/export/${row.id}`} className={styles.secondary}><Download size={16} aria-hidden />{t('Export data first (JSON)', 'នាំចេញទិន្នន័យជាមុន (JSON)')}</a>
    {ready ? <PlatformForm key={`delete-${row.id}`} action={deleteRestaurantData.bind(null, row.id)} tone="danger"
      fields={[
        { name: 'confirm_name', label: { en: `Type the shop’s name to confirm: ${row.name}`, km: `វាយឈ្មោះហាងដើម្បីបញ្ជាក់៖ ${row.name}` }, required: true },
        { name: 'reason', label: { en: 'Reason (for the audit log)', km: 'មូលហេតុ (សម្រាប់កំណត់ហេតុសវនកម្ម)' }, required: true },
      ]}
      label={t('Delete shop data for good', 'លុបទិន្នន័យហាងជាអចិន្ត្រៃយ៍')}
      confirmMessage={t(`Delete all of ${row.name}’s data? This can’t be undone.`, `លុបទិន្នន័យទាំងអស់របស់ ${row.name}? មិនអាចត្រឡប់វិញបានទេ។`)} />
      : <p role="status" className="rounded-xl bg-(--bg-elevated) p-3 text-sm">{t('Suspend the shop first (⋯ → Suspend restaurant). That signs everyone out and stops orders before anything is deleted.', 'សូមផ្អាកហាងជាមុនសិន (⋯ → ផ្អាកភោជនីយដ្ឋាន)។ វានឹងចាកចេញគ្រប់គ្នា និងបញ្ឈប់ការកុម្ម៉ង់ មុនពេលលុបអ្វីៗ។')}</p>}
  </div>
}

/** Ends the sessions of one account or of every account in a shop; passwords stay the same. */
function SignOutPanel({ kind, id, name }: { kind: 'restaurant' | 'account'; id: string; name: string }) {
  const { t } = useI18n()
  return <div className="grid gap-4">
    {kind === 'restaurant' && <ul className="grid gap-2 rounded-xl border border-(--bg-border) p-4 text-sm leading-6">
      {[
        t('The owner and all staff are signed out on every phone and computer, on their next tap.', 'ម្ចាស់ និងបុគ្គលិកទាំងអស់ត្រូវបានចាកចេញពីគ្រប់ទូរសព្ទ និងកុំព្យូទ័រ នៅពេលចុចបន្ទាប់។'),
        t('Passwords and access don’t change: they can sign in again straight away.', 'ពាក្យសម្ងាត់ និងសិទ្ធិមិនផ្លាស់ប្តូរទេ៖ ពួកគេអាចចូលវិញភ្លាមៗ។'),
        t('Guest ordering keeps working. To stop someone signing in again, disable the account or reset its password.', 'ការកុម្ម៉ង់របស់ភ្ញៀវនៅតែដំណើរការ។ ដើម្បីរារាំងអ្នកណាម្នាក់មិនឱ្យចូលវិញ សូមបិទគណនី ឬកំណត់ពាក្យសម្ងាត់ឡើងវិញ។'),
      ].map(line => <li key={line} className="flex gap-2"><span aria-hidden className="text-(--text-secondary)">•</span>{line}</li>)}
    </ul>}
    <PlatformForm key={`signout-${kind}-${id}`} action={forceSignOut.bind(null, kind, id)} tone="danger"
      fields={[{ name: 'reason', label: { en: 'Reason (for the audit log)', km: 'មូលហេតុ (សម្រាប់កំណត់ហេតុសវនកម្ម)' }, required: true }]}
      label={kind === 'restaurant' ? t('Sign everyone out', 'ចាកចេញគ្រប់គ្នា') : t('Sign out everywhere', 'ចាកចេញពីគ្រប់ទីកន្លែង')}
      confirmMessage={kind === 'restaurant' ? t(`Sign out everyone at ${name}?`, `ចាកចេញគ្រប់គ្នានៅ ${name}?`) : t(`Sign out ${name} on every device?`, `ចាកចេញ ${name} ពីគ្រប់ឧបករណ៍?`)} />
  </div>
}

/** Suspend or reactivate one restaurant, with what happens spelled out before the button. */
function SuspendPanel({ row }: { row: Restaurant }) {
  const { t } = useI18n()
  const suspended = row.status === 'suspended'
  const reasonField = { name: 'reason', label: suspended ? { en: 'Reason for reactivating', km: 'មូលហេតុនៃការដំណើរការឡើងវិញ' } : { en: 'Reason (the owner sees this when signing in)', km: 'មូលហេតុ (ម្ចាស់ហាងនឹងឃើញនៅពេលចូល)' }, required: true, maxLength: 200 }
  return <div className="grid gap-4">
    <ul className="grid gap-2 rounded-xl border border-(--bg-border) p-4 text-sm leading-6">
      {(suspended ? [
        t('Owner and staff can sign in again, with the same accounts.', 'ម្ចាស់ និងបុគ្គលិកអាចចូលបានវិញ ដោយប្រើគណនីដដែល។'),
        t('Guests can order again if the plan is current and the workspace is set up.', 'ភ្ញៀវអាចកុម្ម៉ង់បានវិញ ប្រសិនបើគម្រោងនៅមានសុពលភាព ហើយកន្លែងធ្វើការត្រូវបានរៀបចំ។'),
        t('The subscription is not changed. Renew it separately if it has ended.', 'ការជាវមិនត្រូវបានផ្លាស់ប្តូរទេ។ សូមបន្តវាដោយឡែក ប្រសិនបើវាបានផុតកំណត់។'),
      ] : [
        t('Owner and staff are signed out now and can’t sign in. The owner sees your reason.', 'ម្ចាស់ និងបុគ្គលិកត្រូវបានចាកចេញឥឡូវនេះ ហើយមិនអាចចូលបានទេ។ ម្ចាស់ហាងនឹងឃើញមូលហេតុរបស់អ្នក។'),
        t('Guests can’t order; table QR codes show the shop as closed.', 'ភ្ញៀវមិនអាចកុម្ម៉ង់បានទេ។ QR កូដតុបង្ហាញថាហាងបិទ។'),
        t('Nothing is deleted: menu, tables, orders, staff and subscription are kept. Plan reminders stop.', 'គ្មានអ្វីត្រូវបានលុបទេ៖ ម៉ឺនុយ តុ ការកុម្ម៉ង់ បុគ្គលិក និងការជាវត្រូវបានរក្សាទុក។ ការរំលឹកគម្រោងឈប់។'),
      ]).map(line => <li key={line} className="flex gap-2"><span aria-hidden className="text-(--text-secondary)">•</span>{line}</li>)}
    </ul>
    <PlatformForm key={`suspend-${row.id}-${row.status}`} action={setRestaurantSuspended.bind(null, row.id, !suspended)} fields={[reasonField]}
      tone={suspended ? 'primary' : 'danger'} label={suspended ? t('Reactivate restaurant', 'ដំណើរការភោជនីយដ្ឋានឡើងវិញ') : t('Suspend restaurant', 'ផ្អាកភោជនីយដ្ឋាន')}
      confirmMessage={suspended ? undefined : t(`Suspend ${row.name}? Everyone there is signed out and guests can’t order until you reactivate it.`, `ផ្អាក ${row.name}? មនុស្សគ្រប់គ្នានៅទីនោះនឹងត្រូវចាកចេញ ហើយភ្ញៀវមិនអាចកុម្ម៉ង់បានរហូតដល់អ្នកដំណើរការវាឡើងវិញ។`)} />
  </div>
}

function Status({ value }: { value: string }) {
  const { t } = useI18n()
  const Icon = value === 'active' || value === 'enabled' ? Check : value === 'pending' ? Clock3 : CirclePause
  return <span className={styles.badge} data-status={value}><Icon size={12} />{t(optionLabel(value))}</span>
}

/** Compact "⋯" menu for less frequent row actions. Closes on outside click, Escape or a choice. */
function RowMenu({ label, items }: { label: string; items: { icon: typeof Pencil; label: string; hint?: string; onSelect: () => void }[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: Event) => { if (!ref.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape) }
  }, [open])
  return <div ref={ref} className={styles.menuWrap}>
    <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)}><Ellipsis size={17} /></button>
    {open && <div role="menu" className={styles.menu}>
      {items.map(({ icon: Icon, label: itemLabel, hint, onSelect }) => <button key={itemLabel} type="button" role="menuitem" onClick={() => { setOpen(false); onSelect() }}>
        <Icon size={16} aria-hidden /><span><b>{itemLabel}</b>{hint && <small>{hint}</small>}</span>
      </button>)}
    </div>}
  </div>
}
