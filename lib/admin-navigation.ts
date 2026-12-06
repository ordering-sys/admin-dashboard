import { Bell, ChartNoAxesCombined, ClipboardList, Globe, LayoutDashboard, QrCode, Receipt, Users, Utensils, Building2, CreditCard, Layers, LifeBuoy, Palette, ScrollText, Settings, UserRound, FileText, ShieldCheck, Megaphone, Wallet, HeartPulse } from 'lucide-react'
import type { Bilingual } from '@/lib/i18n'
import type { Role } from '@/lib/roles'

const GROUPS = {
  platform: { en: 'Platform', km: 'ប្រព័ន្ធ' },
  business: { en: 'Business', km: 'អាជីវកម្ម' },
  workspace: { en: 'Workspace', km: 'កន្លែងធ្វើការ' },
  operations: { en: 'Operations', km: 'ប្រតិបត្តិការ' },
  management: { en: 'Management', km: 'ការគ្រប់គ្រង' },
} satisfies Record<string, Bilingual>

export const platformNavigation = [
  { href: '/platform', label: { en: 'Platform overview', km: 'ទិដ្ឋភាពប្រព័ន្ធ' }, description: { en: 'Clients, subscriptions & activity', km: 'អតិថិជន ការជាវ និងសកម្មភាព' }, group: GROUPS.platform, icon: LayoutDashboard },
  { href: '/platform/clients', label: { en: 'Clients & restaurants', km: 'អតិថិជន និងភោជនីយដ្ឋាន' }, description: { en: 'Client accounts & access', km: 'គណនីអតិថិជន និងសិទ្ធិចូលប្រើ' }, group: GROUPS.platform, icon: Building2 },
  { href: '/platform/subscriptions', label: { en: 'Subscriptions & billing', km: 'ការជាវ និងវិក្កយបត្រ' }, description: { en: 'Plans, trials & billing records', km: 'គម្រោង ការសាកល្បង និងកំណត់ត្រាវិក្កយបត្រ' }, group: GROUPS.business, icon: CreditCard },
  { href: '/platform/revenue', label: { en: 'Revenue', km: 'ចំណូល' }, description: { en: 'Money received, renewals due & ended shops', km: 'ប្រាក់ដែលបានទទួល ការបន្តដែលត្រូវដល់ និងហាងដែលផុតកំណត់' }, group: GROUPS.business, icon: Wallet },
  { href: '/platform/payments', label: { en: 'KHQR payments', km: 'ការបង់ប្រាក់ KHQR' }, description: { en: 'Online plan payments & reviews', km: 'ការបង់ថ្លៃគម្រោងអនឡាញ និងការពិនិត្យ' }, group: GROUPS.business, icon: Receipt },
  { href: '/platform/plans', label: { en: 'Plans & services', km: 'គម្រោង និងសេវាកម្ម' }, description: { en: 'Monthly system plans & add-ons', km: 'គម្រោងប្រចាំខែ និងសេវាបន្ថែម' }, group: GROUPS.business, icon: Layers },
  { href: '/platform/themes', label: { en: 'Themes & features', km: 'រចនាប័ទ្ម និងមុខងារ' }, description: { en: 'Turn colours & themes on or off', km: 'បើក ឬបិទពណ៌ និងរចនាប័ទ្ម' }, group: GROUPS.business, icon: Palette },
  { href: '/platform/support', label: { en: 'Support', km: 'ជំនួយ' }, description: { en: 'Client requests & resolutions', km: 'សំណើអតិថិជន និងដំណោះស្រាយ' }, group: GROUPS.management, icon: LifeBuoy },
  { href: '/platform/legal', label: { en: 'Legal pages', km: 'ទំព័រច្បាប់' }, description: { en: 'Terms & privacy, with versions', km: 'លក្ខខណ្ឌ និងឯកជនភាព មានកំណែ' }, group: GROUPS.management, icon: FileText },
  { href: '/platform/notices', label: { en: 'Notices', km: 'សេចក្តីជូនដំណឹង' }, description: { en: 'Banners for shop owners & staff', km: 'ផ្ទាំងជូនដំណឹងសម្រាប់ម្ចាស់ហាង និងបុគ្គលិក' }, group: GROUPS.management, icon: Megaphone },
  { href: '/platform/rate-limits', label: { en: 'Rate limits', km: 'ដែនកំណត់សំណើ' }, description: { en: 'Sign-in protection & unblocking', km: 'ការការពារការចូល និងការដោះការរារាំង' }, group: GROUPS.management, icon: ShieldCheck },
  { href: '/platform/health', label: { en: 'Health', km: 'សុខភាពប្រព័ន្ធ' }, description: { en: 'Payments, Telegram and daily job problems', km: 'បញ្ហាការបង់ប្រាក់ Telegram និងការងារប្រចាំថ្ងៃ' }, group: GROUPS.management, icon: HeartPulse },
  { href: '/platform/audit', label: { en: 'Audit logs', km: 'កំណត់ត្រាសវនកម្ម' }, description: { en: 'Platform changes & actors', km: 'ការផ្លាស់ប្តូរ និងអ្នកធ្វើ' }, group: GROUPS.management, icon: ScrollText },
  { href: '/platform/settings', label: { en: 'System settings', km: 'ការកំណត់ប្រព័ន្ធ' }, description: { en: 'Platform identity & defaults', km: 'អត្តសញ្ញាណប្រព័ន្ធ និងតម្លៃលំនាំដើម' }, group: GROUPS.management, icon: Settings },
  { href: '/platform/account', label: { en: 'My account', km: 'គណនីរបស់ខ្ញុំ' }, description: { en: 'Your sign-in & password', km: 'ការចូល និងពាក្យសម្ងាត់របស់អ្នក' }, group: GROUPS.management, icon: UserRound },
]

export function navigationForRole(role: Role) {
  return role === 'super_admin' ? platformNavigation : adminNavigation
}

export const adminNavigation = [
  { href: '/dashboard', label: { en: 'Overview', km: 'ទិដ្ឋភាពទូទៅ' }, description: { en: 'Your café at a glance', km: 'មើលហាងរបស់អ្នកភ្លាមៗ' }, group: GROUPS.workspace, icon: LayoutDashboard },
  { href: '/menu', label: { en: 'Menu items', km: 'មុខម្ហូប' }, description: { en: 'Dishes, prices & availability', km: 'មុខម្ហូប តម្លៃ និងស្ថានភាពលក់' }, group: GROUPS.operations, icon: Utensils },
  { href: '/tables', label: { en: 'Tables & QR', km: 'តុ និង QR' }, description: { en: 'Table codes & locations', km: 'កូដតុ និងទីតាំង' }, group: GROUPS.operations, icon: QrCode },
  { href: '/kds', label: { en: 'Orders', km: 'ការកុម្ម៉ង់' }, description: { en: 'Follow incoming orders', km: 'តាមដានការកុម្ម៉ង់ថ្មីៗ' }, group: GROUPS.operations, icon: ClipboardList },
  { href: '/users', label: { en: 'Staff members', km: 'បុគ្គលិក' }, description: { en: 'Staff accounts & permissions', km: 'គណនីបុគ្គលិក និងសិទ្ធិ' }, group: GROUPS.management, icon: Users },
  { href: '/reports', label: { en: 'Reports', km: 'របាយការណ៍' }, description: { en: 'Sales trends & order insights', km: 'និន្នាការលក់ និងព័ត៌មានការកុម្ម៉ង់' }, group: GROUPS.management, icon: ChartNoAxesCombined },
  { href: '/website', label: { en: 'Guest website', km: 'គេហទំព័រភ្ញៀវ' }, description: { en: 'Info, images, colors & themes', km: 'ព័ត៌មាន រូបភាព ពណ៌ និងរចនាប័ទ្ម' }, group: GROUPS.management, icon: Globe },
  { href: '/profile', label: { en: 'My profile', km: 'ប្រវត្តិរូបរបស់ខ្ញុំ' }, description: { en: 'Your account & shop', km: 'គណនី និងហាងរបស់អ្នក' }, group: GROUPS.management, icon: UserRound },
  { href: '/notifications', label: { en: 'Telegram alerts', km: 'ការជូនដំណឹង Telegram' }, description: { en: 'Connect your staff chat', km: 'ភ្ជាប់ការជជែករបស់បុគ្គលិក' }, group: GROUPS.management, icon: Bell },
  { href: '/help', label: { en: 'Plan & help', km: 'គម្រោង និងជំនួយ' }, description: { en: 'Upgrade, contact & requests', km: 'ដំឡើង ទាក់ទង និងសំណើ' }, group: GROUPS.management, icon: LifeBuoy },
]

export function isAdminRouteActive(pathname: string, href: string) {
  if (href === '/platform') return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}
