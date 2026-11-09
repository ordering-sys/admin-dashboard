'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { Building2, Check, ChevronRight, CirclePause, Clock3, Info, Plus, Search, ShieldCheck, UserPlus, Users, X } from 'lucide-react'
import { PlatformForm } from '@/components/PlatformForm'
import { activateWorkspace, createClientAdmin, savePlatformRecord, setClientAdminAccess } from '@/app/platform/actions'
import type { FormField } from '@/lib/platform-schema'
import styles from './PlatformClients.module.css'

type Restaurant = { id: string; name: string; contact_email: string; status: string; operations_enabled: boolean; subscription: { plan: string; status: string; period_end: string } | null }
type Account = { id: string; name: string; email: string; restaurant_id: string | null; active: boolean }
type DialogState = { kind: 'restaurant'; row?: Restaurant } | { kind: 'admin'; restaurantId?: string } | { kind: 'access'; row: Account } | { kind: 'setup'; row: Restaurant }

export function PlatformClients({ restaurants, accounts, restaurantFields }: { restaurants: Restaurant[]; accounts: Account[]; restaurantFields: FormField[] }) {
  const [tab, setTab] = useState<'restaurants' | 'accounts'>('restaurants')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [dialogState, setDialog] = useState<DialogState | null>(null)
  const dialog = dialogState?.kind === 'setup'
    ? { ...dialogState, row: restaurants.find(row => row.id === dialogState.row.id) ?? dialogState.row }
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
  const dialogTitle = dialog?.kind === 'setup' ? 'Workspace setup' : dialog?.kind === 'restaurant' ? dialog.row ? 'Edit restaurant' : 'Add a restaurant' : dialog?.kind === 'admin' ? 'Create client admin' : dialog?.row.active === false ? 'Enable admin account' : 'Disable admin account'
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
      <div><span className="admin-eyebrow">CLIENT MANAGEMENT</span><h1>Clients & restaurants</h1><p>A home for every restaurant on your platform.</p></div>
      <div className={styles.actions}><button className={styles.secondary} onClick={() => setDialog({ kind: 'admin' })} disabled={!restaurants.length} title={!restaurants.length ? 'Add a restaurant first' : undefined}><UserPlus size={17} />Create client admin</button><button className={styles.primary} onClick={() => setDialog({ kind: 'restaurant' })}><Plus size={18} />Add restaurant</button></div>
    </header>

    <section aria-label="Client summary" className={styles.metrics}>
      {[{ label: 'Restaurants', value: restaurants.length, icon: Building2, hint: 'Registered on your platform' }, { label: 'Active', value: restaurants.filter(row => row.status === 'active').length, icon: ShieldCheck, hint: 'Approved restaurants' }, { label: 'Pending', value: restaurants.filter(row => row.status === 'pending').length, icon: Clock3, hint: 'Awaiting approval' }, { label: 'Client admins', value: accounts.length, icon: Users, hint: 'Restaurant owner accounts' }].map(({ label, value, icon: Icon, hint }) => <div className={styles.metric} key={label}><div><span>{label}</span><strong>{value}{value >= 500 ? '+' : ''}</strong><small>{hint}</small></div><span className={styles.metricIcon}><Icon size={21} strokeWidth={1.7} /></span></div>)}
    </section>

    <aside className={styles.notice}><Info size={18} /><div><strong>Approval and workspace setup are separate steps</strong><p>Set a restaurant to Active to approve it. Its enabled admins can sign in, but will see a setup progress page until the workspace is ready. Select a restaurant’s workspace status to view its checklist.</p></div></aside>

    <section className={styles.directory} aria-label="Client directory">
      <div className={styles.directoryHeader}><div><h2>Client directory</h2><p>Manage restaurants and the people who run them.</p></div><span className={styles.directoryIcon}><Building2 size={21} /></span></div>
      <div className={styles.tabs} aria-label="Directory views"><button aria-pressed={tab === 'restaurants'} onClick={() => changeTab('restaurants')}><Building2 size={16} />Restaurants<span>{restaurants.length}</span></button><button aria-pressed={tab === 'accounts'} onClick={() => changeTab('accounts')}><Users size={16} />Client admins<span>{accounts.length}</span></button></div>
      <div className={styles.toolbar}>
        <div className={styles.search}><Search size={18} aria-hidden="true" /><input aria-label={tab === 'restaurants' ? 'Search restaurants by name or email' : 'Search admins by name, email, or restaurant'} placeholder={tab === 'restaurants' ? 'Search restaurants or email…' : 'Search admins or restaurants…'} value={search} onChange={event => setSearch(event.target.value)} />{search && <button aria-label="Clear search" onClick={() => setSearch('')}><X size={16} /></button>}</div>
        <select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)}><option value="all">All statuses</option>{(tab === 'restaurants' ? ['active', 'pending', 'suspended'] : ['enabled', 'disabled']).map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select>
      </div>

      {!shown ? <div className={styles.empty}>
        <span className={styles.emptyIcon}>{total ? <Search size={28} /> : tab === 'restaurants' ? <Building2 size={30} /> : <Users size={30} />}</span>
        <h3>{total ? 'No matches found' : tab === 'restaurants' ? 'Your first restaurant starts here' : 'Give your clients a place to start'}</h3>
        <p>{total ? 'Try another search or clear your filters to see all records.' : tab === 'restaurants' ? 'Add a restaurant, then create an admin account for its owner. Everything you need to manage the relationship lives here.' : restaurants.length ? 'Create an admin account and connect it to a restaurant. You can manage their access here anytime.' : 'Add a restaurant first, then create an account for its owner.'}</p>
        {total ? <button className={styles.secondary} onClick={resetFilters}>Clear filters</button> : tab === 'restaurants' || !restaurants.length ? <button className={styles.primary} onClick={() => setDialog({ kind: 'restaurant' })}><Plus size={17} />Add your first restaurant</button> : <button className={styles.primary} onClick={() => setDialog({ kind: 'admin' })}><UserPlus size={17} />Create client admin</button>}
        {!total && tab === 'restaurants' && <div className={styles.steps}><span><b>1</b>Add restaurant</span><ChevronRight size={14} /><span><b>2</b>Create admin</span><ChevronRight size={14} /><span><b>3</b>Complete setup</span></div>}
      </div> : tab === 'restaurants' ? <div className={styles.list}>
        <div className={styles.columnHead}><span>Restaurant</span><span>Status</span><span>Workspace</span><span>Actions</span></div>
        {visibleRestaurants.map(row => <article key={row.id} className={styles.row}>
          <div className={styles.identity}><span className={styles.avatar}>{row.name.trim().slice(0, 1).toUpperCase() || 'R'}</span><div><h3>{row.name}</h3><p>{row.contact_email}</p></div></div>
          <div><Status value={row.status} /></div>
          <button className={styles.setupLink} onClick={() => setDialog({ kind: 'setup', row })} aria-label={`View workspace setup for ${row.name}`}><span>{row.operations_enabled ? <><Check size={15} />Setup complete</> : <><Clock3 size={15} />Setup required</>}</span><small>View setup<ChevronRight size={12} /></small></button>
          <div className={styles.rowActions}><button onClick={() => setDialog({ kind: 'restaurant', row })}>Edit<span className="sr-only"> {row.name}</span></button><button onClick={() => setDialog({ kind: 'admin', restaurantId: row.id })} aria-label={`Create admin for ${row.name}`} title="Create admin"><UserPlus size={17} /></button></div>
        </article>)}
      </div> : <div className={styles.list}>
        <div className={styles.columnHead}><span>Client admin</span><span>Account</span><span>Restaurant</span><span>Actions</span></div>
        {visibleAccounts.map(row => <article key={row.id} className={styles.row}>
          <div className={styles.identity}><span className={styles.avatar}>{(row.name || row.email).slice(0, 1).toUpperCase()}</span><div><h3>{row.name || 'Client admin'}</h3><p>{row.email}</p></div></div>
          <div><Status value={row.active === false ? 'disabled' : 'enabled'} /></div>
          <span className={styles.workspace}>{names.get(row.restaurant_id ?? '') ?? 'Restaurant not assigned'}</span>
          <div className={styles.rowActions}><button onClick={() => setDialog({ kind: 'access', row })}>Manage<span className="sr-only"> access for {row.name || row.email}</span></button></div>
        </article>)}
      </div>}
      <footer className={styles.listFooter}><span role="status">{shown} of {total} {tab === 'restaurants' ? 'restaurants' : 'client admins'}</span><span>{total >= 500 ? 'Latest 500 records' : 'Only system owners can manage clients'}</span></footer>
    </section>

    {dialog && <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} onCancel={() => setDialog(null)} onClick={event => { if (event.target === event.currentTarget) setDialog(null) }}>
      <div className={styles.dialogHeader}><div><span className={styles.dialogIcon}>{dialog.kind === 'restaurant' || dialog.kind === 'setup' ? <Building2 size={22} /> : <UserPlus size={22} />}</span><h2 id={titleId}>{dialogTitle}</h2><p>{dialog.kind === 'setup' ? dialog.row.name : dialog.kind === 'restaurant' ? 'Keep the restaurant’s details and access status up to date.' : dialog.kind === 'admin' ? 'Connect a restaurant owner to their workspace.' : `Change account access for ${dialog.row.name || dialog.row.email}.`}</p></div><button aria-label="Close dialog" onClick={() => setDialog(null)}><X size={20} /></button></div>
      <div className={styles.dialogBody}>
        {dialog.kind === 'setup' ? <div className={styles.setupGuide}>
          <ol className={styles.checklist}>
            {[
              { title: 'Register restaurant', done: true, detail: 'The restaurant has been added to your platform.' },
              { title: 'Create an enabled client admin', done: setupAdmins.length > 0, detail: setupAdmins.length ? `${setupAdmins.length} enabled admin account${setupAdmins.length === 1 ? '' : 's'} linked to this restaurant.` : 'Create an admin account for the owner, or enable an existing linked account.' },
              { title: 'Approve the restaurant', done: dialog.row.status === 'active', detail: dialog.row.status === 'active' ? 'Restaurant status is Active.' : `Current status: ${dialog.row.status}. Set it to Active when approved.` },
              { title: 'Add a subscription', done: !!dialog.row.subscription, detail: dialog.row.subscription ? `${dialog.row.subscription.plan} · ${dialog.row.subscription.status} until ${dialog.row.subscription.period_end}.` : 'Record a trial or active subscription for this restaurant in Subscriptions & billing.' },
              { title: 'Prepare and activate the workspace', done: dialog.row.operations_enabled, detail: dialog.row.operations_enabled ? 'Workspace setup has been marked complete.' : 'Activate this restaurant’s workspace after approval, admin account, and subscription setup.' },
            ].map((step, index) => <li key={step.title} data-complete={step.done}><span className={styles.stepMark}>{step.done ? <Check size={15} /> : index + 1}</span><div><h3>{step.title}</h3><p>{step.detail}</p></div></li>)}
          </ol>
          {!dialog.row.operations_enabled && <div className={styles.setupExplanation}><Info size={17} /><p>Activation gives linked admins access to this restaurant’s menu, tables, orders, and staff. New restaurants start with an empty menu.</p></div>}
          {!dialog.row.operations_enabled && <PlatformForm key={dialog.row.id} action={activateWorkspace.bind(null, dialog.row.id)} fields={[]} label="Activate workspace" disabled={dialog.row.status !== 'active' || !setupAdmins.length || !dialog.row.subscription} />}
          <p className={styles.setupOutcome}>{dialog.row.status !== 'active' ? 'Client sign-in is blocked until the restaurant is approved.' : !setupAdmins.length ? 'Create or enable a linked admin account so the owner can sign in.' : dialog.row.operations_enabled ? 'Enabled client admins can open their restaurant workspace.' : !dialog.row.subscription ? 'Add a trial or active subscription for this restaurant before activating its workspace.' : 'Client admins can sign in now. They will see the setup progress page while the workspace is being prepared.'}</p>
          <div className={styles.setupActions}>{!setupAdmins.length && <button className={styles.primary} onClick={() => setDialog({ kind: 'admin', restaurantId: dialog.row.id })}><UserPlus size={16} />Create client admin</button>}{dialog.row.status !== 'active' && <button className={styles.secondary} onClick={() => setDialog({ kind: 'restaurant', row: dialog.row })}>Edit restaurant status</button>}{!dialog.row.subscription && !dialog.row.operations_enabled && <Link className={styles.secondary} href="/platform/subscriptions">Add subscription</Link>}</div>
        </div> : dialog.kind === 'restaurant' ? <PlatformForm action={savePlatformRecord.bind(null, 'clients', dialog.row?.id ?? null)} fields={restaurantFields} values={dialog.row && { name: dialog.row.name, contact_email: dialog.row.contact_email, status: dialog.row.status }} label={dialog.row ? 'Save restaurant' : 'Add restaurant'} /> : dialog.kind === 'admin' ? <PlatformForm action={createClientAdmin} values={{ restaurant_id: dialog.restaurantId ?? '' }} fields={[
          { name: 'restaurant_id', label: 'Restaurant', type: 'select', required: true }, { name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email address', type: 'email', required: true }, { name: 'password', label: 'Initial password', type: 'password', required: true },
        ]} lookups={lookups} label="Create client admin" disabled={!restaurants.length} /> : <PlatformForm action={setClientAdminAccess.bind(null, dialog.row.id, dialog.row.active === false)} fields={[{ name: 'reason', label: 'Reason for access change', required: true }]} label={dialog.row.active === false ? 'Enable account' : 'Disable account'} />}
      </div>
    </dialog>}
  </div>
}

function Status({ value }: { value: string }) {
  const Icon = value === 'active' || value === 'enabled' ? Check : value === 'pending' ? Clock3 : CirclePause
  return <span className={styles.badge} data-status={value}><Icon size={12} />{value}</span>
}
