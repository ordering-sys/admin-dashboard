import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import { ArrowRight, ArrowUpRight, Coffee, QrCode, Utensils, ChefHat, Users, MapPin, ReceiptText, ShieldCheck } from 'lucide-react'

export default async function DashboardPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (actor.role === 'super_admin') redirect('/platform')
  if (actor.role === 'chef') redirect('/kds')
  const isAdmin = actor.role === 'admin'
  const cards = [
    ...(isAdmin ? [{ href: '/menu', icon: Utensils, title: 'Menu & availability', description: 'Keep dishes, photos, prices and availability up to date.', category: 'YOUR MENU', action: 'Manage menu', accent: 'mint' }] : []),
    { href: '/tables', icon: QrCode, title: 'Tables & QR codes', description: 'Create tables, set shop locations and prepare QR codes for your guests.', category: 'GUEST EXPERIENCE', action: 'Manage tables', accent: 'amber' },
    ...(isAdmin ? [
      { href: '/kds', icon: ChefHat, title: 'Kitchen display', description: 'Follow incoming orders and move each ticket through the kitchen.', category: 'DAILY OPERATIONS', action: 'Open kitchen', accent: 'blue' },
      { href: '/users', icon: Users, title: 'Team members', description: 'Create staff accounts and give everyone the access they need.', category: 'YOUR PEOPLE', action: 'Manage team', accent: 'neutral' },
    ] : []),
  ]
  const steps = [
    { icon: QrCode, title: 'Prepare your tables', description: 'Add a table and give it a name your team will recognize.' },
    { icon: MapPin, title: 'Set the shop location', description: 'Save a map pin and allowed radius before sharing the table QR.' },
    { icon: ReceiptText, title: 'Print, place & welcome', description: 'Place the QR on the table so guests can scan it and start ordering.' },
  ]

  return (
    <div className="grid gap-8 max-[681px]:gap-[26px]">
      <section className="relative grid grid-cols-[minmax(0,1.3fr)_minmax(240px,0.8fr)] items-center gap-8 overflow-hidden rounded-[22px] border-[1px] border-[var(--bg-border)] bg-[radial-gradient(ellipse_at_95%_0,var(--primary-glow),transparent_65%)] bg-[color:var(--bg-surface)] px-[42px] py-[38px] max-[951px]:grid-cols-[minmax(0,1fr)_210px] max-[951px]:gap-6 max-[951px]:p-[30px] max-[681px]:grid-cols-1 max-[681px]:rounded-[17px] max-[681px]:px-6 max-[681px]:py-7" aria-labelledby="dashboard-title">
        <div className="[&_h1]:mt-[17px] [&_h1]:mb-4 [&_h1]:text-[clamp(34px,3.6vw,48px)] [&_h1]:leading-[1.12] [&_h1]:font-semibold max-[681px]:[&_h1]:text-[38px] [&>p]:m-0 [&>p]:max-w-[425px] [&>p]:text-[13px] [&>p]:leading-[1.85] [&>p]:text-[var(--text-secondary)] max-[681px]:[&>p]:text-xs">
          <span className="inline-flex items-center gap-2 text-[10px] leading-[1.6] font-semibold tracking-[0.14em] text-[var(--primary)]"><Coffee size={15} aria-hidden="true" /> {actor.restaurantName ?? 'YOUR RESTAURANT'}</span>
          <h1 id="dashboard-title">A good day<br />starts here.</h1>
          <p>Your cafÃ©, thoughtfully managed. Keep the menu fresh, welcome your guests and help your team serve with care.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 max-[951px]:gap-x-3.5 max-[951px]:gap-y-1.5 max-[461px]:flex-col max-[461px]:items-stretch">
            <Link href={isAdmin ? '/menu' : '/tables'} className="inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-[10px] bg-[var(--primary)] px-[18px] py-3 text-xs font-semibold text-[var(--text-invert)] transition-[filter] duration-180 hover:brightness-[1.08] motion-reduce:transition-none">
              {isAdmin ? 'Manage menu' : 'Manage tables'}<ArrowRight size={17} aria-hidden="true" />
            </Link>
            {isAdmin && <Link href="/tables" className="inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-[10px] px-0.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--primary)]">Tables & QR codes<ArrowUpRight size={16} aria-hidden="true" /></Link>}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-3 max-[681px]:hidden [&>p]:mt-6 [&>p]:mb-4 [&>p]:text-[21px] [&>p]:leading-[1.4] [&>p]:font-semibold [&>p]:text-[var(--text-primary)] [&>p]:[font-family:Playfair_Display,Georgia,serif] max-[951px]:[&>p]:text-lg" aria-hidden="true">
          <div className="relative grid size-[132px] place-items-center rounded-full border-[1px] border-[color-mix(in_srgb,var(--primary)_24%,transparent)] bg-[var(--primary-glow)] text-[var(--primary)] shadow-[0_0_0_14px_color-mix(in_srgb,var(--primary)_3%,transparent)] after:absolute after:top-2 after:right-[9px] after:size-[11px] after:rounded-full after:border-[3px] after:border-[var(--bg-surface)] after:bg-[var(--fresh)] after:content-['']"><Coffee size={64} strokeWidth={1.2} /></div>
          <p>A simpler way to serve.</p>
          <div className="flex items-center gap-3.5 text-[var(--text-secondary)] [&>span]:flex [&>span]:flex-col [&>span]:items-center [&>span]:gap-[7px] [&>span]:text-[10px] [&>span>svg]:text-[var(--primary)] [&>svg]:-mt-[18px] [&>svg]:opacity-45">
            <span><QrCode size={19} />Scan</span><ArrowRight size={14} />
            <span><Utensils size={19} />Choose</span><ArrowRight size={14} />
            <span><Coffee size={19} />Enjoy</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)_290px] items-start gap-6 max-[1251px]:grid-cols-1">
        <section aria-labelledby="workspace-title">
          <div className="mb-5 flex items-center justify-between gap-3 [&_h2]:mt-[5px] [&_h2]:text-[22px] [&_h2]:leading-[1.3] [&_h2]:font-semibold [&_h2]:tracking-[-0.035em] [&_h2]:text-[var(--text-primary)] [&_div>span]:text-[9px] max-[681px]:[&_h2]:text-[21px] max-[461px]:items-end">
            <div><span className="inline-flex items-center gap-2 text-[10px] leading-[1.6] font-semibold tracking-[0.14em] text-[var(--primary)]">THE EVERYDAY ESSENTIALS</span><h2 id="workspace-title">Your workspace</h2></div>
            <span className="shrink-0 rounded-[7px] border-[1px] border-[var(--bg-border)] bg-[var(--bg-surface)] px-[9px] py-[5px] text-[10px] text-[var(--text-secondary)] max-[461px]:text-[9px]">{isAdmin ? 'Admin' : 'Cashier'} access</span>
          </div>
          <div className={`grid gap-4 max-[681px]:gap-3 ${isAdmin ? 'grid-cols-1 min-[461px]:grid-cols-2' : 'grid-cols-1'}`}>
            {cards.map(({ href, icon: Icon, title, description, category, action, accent }) => (
              <Link href={href} key={href} className="group flex min-w-0 flex-col rounded-2xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-card)] p-[23px] [--accent:var(--primary)] [--accent-bg:var(--primary-glow)] data-[accent=mint]:[--accent:var(--fresh)] data-[accent=mint]:[--accent-bg:var(--fresh-glow)] data-[accent=blue]:[--accent:var(--info)] data-[accent=blue]:[--accent-bg:color-mix(in_srgb,var(--info)_11%,transparent)] data-[accent=neutral]:[--accent:var(--text-primary)] data-[accent=neutral]:[--accent-bg:var(--bg-elevated)] transition-[border-color,box-shadow,transform] duration-180 hover:-translate-y-[3px] hover:border-[color-mix(in_srgb,var(--accent)_50%,var(--bg-border))] hover:shadow-[var(--shadow)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 max-[681px]:p-[18px] max-[461px]:p-[22px] [&_h3]:mt-[7px] [&_h3]:mb-2 [&_h3]:text-base [&_h3]:leading-[1.4] [&_h3]:font-semibold [&_h3]:tracking-[-0.02em] [&_h3]:text-[var(--text-primary)] max-[681px]:[&_h3]:text-[15px] [&>p]:mt-0 [&>p]:mb-[22px] [&>p]:text-xs [&>p]:leading-[1.8] [&>p]:text-[var(--text-secondary)] max-[681px]:[&>p]:text-[11px] max-[461px]:[&>p]:text-xs" data-accent={accent}>
                <div className="flex items-center justify-between gap-3"><span className="grid size-[46px] place-items-center rounded-[13px] bg-[var(--accent-bg)] text-[var(--accent)]"><Icon size={23} aria-hidden="true" /></span><ArrowUpRight className="text-[var(--text-secondary)] opacity-60 transition-[color,opacity] duration-180 group-hover:text-[var(--accent)] group-hover:opacity-100 motion-reduce:transition-none" size={19} aria-hidden="true" /></div>
                <span className="mt-[22px] text-[8px] font-semibold tracking-[0.12em] text-[var(--text-secondary)] max-[461px]:mt-[18px]">{category}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <span className="mt-auto flex items-center justify-between gap-2.5 border-t border-[var(--bg-border)] pt-[15px] text-[11px] font-semibold text-[var(--accent)]">{action}<ArrowRight size={16} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        </section>

        <aside className="rounded-2xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-surface)] p-6 max-[1251px]:grid max-[1251px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] max-[1251px]:gap-x-7 max-[681px]:block [&_h2]:mt-2 [&_h2]:mb-2.5 [&_h2]:text-[25px] [&_h2]:leading-[1.3] [&_h2]:font-semibold [&_h2]:tracking-[-0.025em] [&_h2]:[font-family:Playfair_Display,Georgia,serif]" aria-labelledby="guide-title">
          <div className="[&>span:last-of-type]:text-[8px] [&>p]:m-0 [&>p]:text-[11px] [&>p]:leading-[1.8] [&>p]:text-[var(--text-secondary)]">
            <span className="mb-[18px] grid size-[42px] place-items-center rounded-xl border-[1px] border-[color-mix(in_srgb,var(--primary)_20%,var(--bg-border))] bg-[var(--primary-glow)] text-[var(--primary)]"><QrCode size={21} aria-hidden="true" /></span>
            <span className="inline-flex items-center gap-2 text-[10px] leading-[1.6] font-semibold tracking-[0.14em] text-[var(--primary)]">A WARM WELCOME</span>
            <h2 id="guide-title">Ready for your<br />next guest?</h2>
            <p>A few small steps for a smooth first order.</p>
          </div>
          <ol className="mt-[26px] mb-6 grid list-none gap-[22px] p-0 max-[1251px]:col-start-2 max-[1251px]:row-span-3 max-[1251px]:m-0 max-[681px]:mt-6 [&>li]:relative [&>li]:flex [&>li]:gap-3 [&>li:not(:last-child)]:after:absolute [&>li:not(:last-child)]:after:top-[34px] [&>li:not(:last-child)]:after:bottom-[-14px] [&>li:not(:last-child)]:after:left-3 [&>li:not(:last-child)]:after:border-l [&>li:not(:last-child)]:after:border-dashed [&>li:not(:last-child)]:after:border-[var(--bg-border)] [&>li:not(:last-child)]:after:content-[''] [&_h3]:mt-[3px] [&_h3]:mb-1.5 [&_h3]:flex [&_h3]:items-center [&_h3]:gap-1.5 [&_h3]:text-[11px] [&_h3]:leading-[1.5] [&_h3]:font-semibold [&_h3_svg]:shrink-0 [&_h3_svg]:text-[var(--text-secondary)] [&_p]:m-0 [&_p]:text-[11px] [&_p]:leading-[1.8] [&_p]:text-[var(--text-secondary)]">
            {steps.map(({ icon: Icon, title, description }, index) => (
              <li key={title}>
                <span className="grid size-[26px] shrink-0 place-items-center rounded-full border-[1px] border-[color-mix(in_srgb,var(--primary)_20%,transparent)] bg-[var(--primary-glow)] text-[10px] font-semibold text-[var(--primary)]" aria-hidden="true">{index + 1}</span>
                <div><h3><Icon size={14} aria-hidden="true" />{title}</h3><p>{description}</p></div>
              </li>
            ))}
          </ol>
          <Link href="/tables" className="flex min-h-11 items-center justify-between gap-2 rounded-[9px] border-[1px] border-[var(--bg-border)] px-3 py-2.5 text-[11px] font-semibold text-[var(--text-primary)] transition-[border-color,color] duration-180 hover:border-[var(--primary)] hover:text-[var(--primary)] motion-reduce:transition-none max-[1251px]:mt-[18px]">Set up table QR codes<ArrowRight size={16} aria-hidden="true" /></Link>
          <div className="mt-5 flex gap-[9px] border-t border-[var(--bg-border)] pt-[18px] text-[var(--text-secondary)] max-[1251px]:mt-4 [&>svg]:mt-[3px] [&>svg]:shrink-0 [&>svg]:text-[var(--fresh)] [&>p]:m-0 [&>p]:text-[10px] [&>p]:leading-[1.8]"><ShieldCheck size={17} aria-hidden="true" /><p>Guests need a valid table QR and location access to place an order in your shop.</p></div>
        </aside>
      </div>
    </div>
  )
}

