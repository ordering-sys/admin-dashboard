// Customer receipts: the owner's design settings and the printable HTML built from them.
// Pure code (no React, no database), shared by the kitchen display's Print button, the live
// preview on the Profile → Receipt tab, and the server action that saves the settings.
import { code128Svg } from './code128'

export type ReceiptStyle = 'classic' | 'modern' | 'minimal'
export type ReceiptPaper = '80' | '58'
/** 'auto' follows the language of the staff member who prints. */
export type ReceiptLanguage = 'auto' | 'en' | 'km' | 'both'

export interface ReceiptSettings {
  style: ReceiptStyle
  paper: ReceiptPaper
  language: ReceiptLanguage
  /** Printed instead of the shop name when set. */
  title: string
  tagline: string
  phone: string
  address: string
  showLogo: boolean
  /** Adds each item's name in the other language under the main one. */
  showBothNames: boolean
  showNotes: boolean
  showBarcode: boolean
  showQr: boolean
  qrCaption: string
  footer: string
  wifi: string
  social: string
}

export const RECEIPT_STYLES: readonly ReceiptStyle[] = ['classic', 'modern', 'minimal']
export const RECEIPT_PAPERS: readonly ReceiptPaper[] = ['80', '58']
export const RECEIPT_LANGUAGES: readonly ReceiptLanguage[] = ['auto', 'en', 'km', 'both']

/** Longest text the owner can save in each field. */
export const RECEIPT_LIMITS = {
  title: 60, tagline: 80, phone: 40, address: 160, qrCaption: 50, footer: 240, wifi: 80, social: 80,
} as const
export const RECEIPT_FOOTER_MAX_LINES = 4

export const DEFAULT_RECEIPT_SETTINGS: ReceiptSettings = {
  style: 'classic',
  paper: '80',
  language: 'auto',
  title: '',
  tagline: '',
  phone: '',
  address: '',
  showLogo: true,
  showBothNames: false,
  showNotes: true,
  showBarcode: true,
  showQr: true,
  qrCaption: '',
  footer: 'Thank you for visiting!\nសូមអរគុណ! សូមអញ្ជើញមកម្តងទៀត។',
  wifi: '',
  social: '',
}

type TextKey = keyof typeof RECEIPT_LIMITS
const MULTILINE: ReadonlySet<TextKey> = new Set(['footer', 'address'])

function cleanText(value: unknown, key: TextKey): string | undefined {
  if (typeof value !== 'string') return undefined
  // Drop control characters (keeping line breaks where a field allows several lines).
  let text = value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
  if (MULTILINE.has(key)) {
    text = text.split('\n').map(line => line.trim()).filter(Boolean).slice(0, RECEIPT_FOOTER_MAX_LINES).join('\n')
  } else {
    text = text.replace(/\n/g, ' ').trim()
  }
  return Array.from(text).slice(0, RECEIPT_LIMITS[key]).join('').trim()
}

/**
 * Settings from untrusted input (a saved JSON value or a submitted form), keeping only known
 * fields with valid values and filling anything missing from `base`.
 */
export function parseReceiptSettings(raw: unknown, base: ReceiptSettings = DEFAULT_RECEIPT_SETTINGS): ReceiptSettings {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {}
  const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? value as T : fallback
  const flag = (value: unknown, fallback: boolean) => typeof value === 'boolean' ? value : fallback
  const text = (key: TextKey) => cleanText(input[key], key) ?? base[key]
  return {
    style: pick(input.style, RECEIPT_STYLES, base.style),
    paper: pick(input.paper, RECEIPT_PAPERS, base.paper),
    language: pick(input.language, RECEIPT_LANGUAGES, base.language),
    title: text('title'),
    tagline: text('tagline'),
    phone: text('phone'),
    address: text('address'),
    showLogo: flag(input.showLogo, base.showLogo),
    showBothNames: flag(input.showBothNames, base.showBothNames),
    showNotes: flag(input.showNotes, base.showNotes),
    showBarcode: flag(input.showBarcode, base.showBarcode),
    showQr: flag(input.showQr, base.showQr),
    qrCaption: text('qrCaption'),
    footer: text('footer'),
    wifi: text('wifi'),
    social: text('social'),
  }
}

/** The language the receipt's labels are printed in. */
export function receiptLabelLang(language: ReceiptLanguage, staffLang: 'en' | 'km'): 'en' | 'km' | 'both' {
  return language === 'auto' ? staffLang : language
}

export interface ReceiptItem {
  name_en: string
  name_km?: string | null
  quantity: number
  price?: number | null
  notes?: string | null
  sugar_level?: number | null
}

export interface ReceiptOrder {
  id: string
  table_id: string
  total: number
  items: ReceiptItem[]
}

export interface ReceiptInput {
  order: ReceiptOrder
  settings: ReceiptSettings
  /** The labels' language, from receiptLabelLang(). */
  lang: 'en' | 'km' | 'both'
  shopName: string
  /** Already formatted in Cambodia time by the caller, e.g. "Fri, Dec 4, 2026" and "5:37 PM". */
  dateText: string
  timeText: string
  /** data:image/… or https: image sources; anything else is ignored. */
  logoSrc?: string | null
  qrSrc?: string | null
}

const LABELS = {
  receipt: { en: 'Receipt', km: 'វិក្កយបត្រ' },
  receiptNo: { en: 'Receipt no.', km: 'លេខវិក្កយបត្រ' },
  date: { en: 'Date', km: 'កាលបរិច្ឆេទ' },
  time: { en: 'Time', km: 'ម៉ោង' },
  table: { en: 'Table', km: 'តុ' },
  item: { en: 'Item', km: 'មុខម្ហូប' },
  qty: { en: 'Qty', km: 'ចំនួន' },
  price: { en: 'Price', km: 'តម្លៃ' },
  amount: { en: 'Total', km: 'សរុប' },
  items: { en: 'Items', km: 'ចំនួនមុខ' },
  subtotal: { en: 'Subtotal', km: 'សរុបរង' },
  grandTotal: { en: 'Grand total', km: 'សរុបរួម' },
  sugar: { en: 'Sugar', km: 'ស្ករ' },
  tel: { en: 'Tel', km: 'ទូរស័ព្ទ' },
  scanToPay: { en: 'Scan to pay', km: 'ស្កេនដើម្បីទូទាត់' },
} as const
type LabelKey = keyof typeof LABELS

const KHMER = /[ក-៿᧠-᧿]/

export const escapeReceiptHtml = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)

/** Escaped text, marked as Khmer when it contains Khmer so letter-spacing never splits its clusters. */
function text(value: string): string {
  const safe = escapeReceiptHtml(value)
  return KHMER.test(value) ? `<span lang="km">${safe}</span>` : safe
}

/** Escaped multi-line text with line breaks kept. */
const lines = (value: string) => value.split('\n').map(text).join('<br>')

const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/]+=*$/i

/** Only inline images and HTTPS links may become an <img> source. */
export function safeImageSrc(src: string | null | undefined): string | null {
  if (!src) return null
  if (IMAGE_DATA_URL.test(src)) return src
  try {
    return new URL(src).protocol === 'https:' ? src : null
  } catch {
    return null
  }
}

const money = (value: number) => `$${(Number.isFinite(value) ? value : 0).toFixed(2)}`

/** The receipt number printed and encoded in the barcode: the order id's first 8 characters. */
export const receiptNumber = (orderId: string) => orderId.replace(/-/g, '').slice(0, 8).toUpperCase()

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{background:#fff;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{width:var(--paper);margin:0 auto;padding:6mm 0 8mm;font:var(--size)/1.45 var(--font);-webkit-font-smoothing:antialiased}
.p80{--paper:72mm;--size:12.5px}
.p58{--paper:48mm;--size:11px}
.classic{--font:'Cascadia Mono','JetBrains Mono',Consolas,'Courier New','Noto Sans Khmer','Khmer UI','Leelawadee UI',monospace}
.modern,.minimal{--font:Inter,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans Khmer','Khmer UI','Leelawadee UI',sans-serif}
.minimal.p80{--size:11.5px}
.minimal.p58{--size:10.5px}
:lang(km){letter-spacing:0!important;text-transform:none!important}
img{display:block}
.km{display:block;font-size:.8em;font-weight:inherit}
.head{text-align:center}
.logo{max-width:48%;max-height:26mm;margin:0 auto 2.5mm;object-fit:contain;filter:grayscale(1) contrast(1.1)}
.p58 .logo{max-width:56%;max-height:20mm}
.shop{font-size:1.6em;font-weight:800;line-height:1.2;overflow-wrap:anywhere}
.classic .shop{font-size:1.4em;letter-spacing:.06em;text-transform:uppercase}
.minimal .shop{font-size:1.35em}
.tag{margin-top:.8mm;font-style:italic}
.info{margin-top:.6mm;overflow-wrap:anywhere}
.title{margin:4mm 0 3mm;text-align:center;font-weight:800;letter-spacing:.3em;text-transform:uppercase}
.classic .title{padding:1.4mm 0;border-top:3px double #000;border-bottom:3px double #000;font-size:1.12em}
.modern .title span.pill{display:inline-block;padding:.9mm 4mm;border-radius:99px;background:#000;color:#fff;font-size:.82em;letter-spacing:.26em}
.modern .title .km{color:#000;margin-top:.8mm}
.minimal .title{margin:3mm 0 2mm;font-size:.82em;letter-spacing:.22em}
.meta{display:grid;grid-template-columns:auto 1fr;gap:.5mm 3mm}
.meta dd{text-align:right;font-weight:700;overflow-wrap:break-word}
.meta .km{display:inline;font-size:.9em;font-weight:400}
.meta .km::before{content:' · '}
.p58 .meta .km{display:block;font-size:.82em}
.p58 .meta .km::before{content:none}
.rule{border:0;border-top:1px dashed #000;margin:2.6mm 0}
.modern .rule{border-top-style:solid}
.minimal .rule{border-top-style:dotted}
.rule.heavy{border-top:2px solid #000}
table{width:100%;border-collapse:collapse}
th{padding:0 0 1.2mm;border-bottom:1px dashed #000;font-weight:800;text-align:right;white-space:nowrap;vertical-align:bottom}
th:first-child,td:first-child{text-align:left}
td{padding:1.2mm 0 0;text-align:right;white-space:nowrap;vertical-align:top}
th+th,td+td{padding-left:2.2mm}
td.name{width:100%;white-space:normal;overflow-wrap:anywhere}
.sub{display:block;font-size:.84em}
.note{font-style:italic}
.item{padding:1.3mm 0}
.modern .item+.item{border-top:1px dotted #000}
.minimal .item{padding:.8mm 0}
.item-top{display:flex;justify-content:space-between;gap:3mm;font-weight:700}
.item-top>span:first-child{overflow-wrap:anywhere}
.item-top>span:last-child{white-space:nowrap}
.item-calc{font-size:.88em}
.count{margin-top:1.8mm;font-weight:700;font-size:.92em}
.row{display:flex;justify-content:space-between;gap:3mm;padding:.5mm 0}
.grand{align-items:center;margin-top:1.6mm;font-size:1.3em;font-weight:800}
.grand .km{font-size:.62em}
.classic .grand{padding:2mm 3mm;border:2px solid #000}
.modern .grand{padding:2.4mm 3.2mm;border-radius:2.2mm;background:#000;color:#fff}
.minimal .count+.rule{display:none}
.minimal .grand{padding-top:1.6mm;border-top:2px solid #000;font-size:1.15em}
.p58 .grand{font-size:1.15em}
.foot{margin-top:4.5mm;text-align:center}
.msg{font-weight:700;line-height:1.6}
.extra{margin-top:1.2mm;overflow-wrap:anywhere}
.barcode{width:88%;margin:4.5mm auto 0}
.barcode svg{display:block;width:100%;height:12mm}
.p58 .barcode{width:100%}
.p58 .barcode svg{height:10mm}
.barcode p{margin-top:.8mm;text-align:center;font-size:.85em;letter-spacing:.35em}
.qr{margin-top:4.5mm;text-align:center}
.qr img{width:34mm;height:34mm;margin:0 auto;object-fit:contain}
.p58 .qr img{width:28mm;height:28mm}
.qr p{margin-top:1mm;font-size:.86em;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
@media print{body{padding:3mm 0 6mm}}
`

/** A complete printable HTML page for one order. Every value from the order or settings is escaped here. */
export function renderReceiptHtml({ order, settings, lang, shopName, dateText, timeText, logoSrc, qrSrc }: ReceiptInput): string {
  const s = settings
  const primary: 'en' | 'km' = lang === 'km' ? 'km' : 'en'
  /** A block label; in 'both' mode the Khmer sits under the English. */
  const label = (key: LabelKey) => lang === 'both'
    ? `${escapeReceiptHtml(LABELS[key].en)}<span class="km" lang="km">${escapeReceiptHtml(LABELS[key].km)}</span>`
    : text(LABELS[key][lang])
  /** A label inside a sentence, e.g. "Sugar / ស្ករ 50%". */
  const inline = (key: LabelKey) => lang === 'both'
    ? `${escapeReceiptHtml(LABELS[key].en)} / <span lang="km">${escapeReceiptHtml(LABELS[key].km)}</span>`
    : text(LABELS[key][lang])

  const number = receiptNumber(order.id)
  const name = (s.title || shopName).trim()
  const logo = s.showLogo ? safeImageSrc(logoSrc) : null
  const qr = s.showQr ? safeImageSrc(qrSrc) : null
  const stacked = s.style !== 'classic' || s.paper === '58'

  const items = order.items.map(item => {
    const qty = Math.max(0, Math.trunc(Number(item.quantity) || 0))
    const unit = Number(item.price ?? 0)
    const en = item.name_en?.trim() || item.name_km?.trim() || ''
    const km = item.name_km?.trim() || en
    const main = primary === 'km' ? km : en
    const other = primary === 'km' ? en : km
    const subs: string[] = []
    if (s.showBothNames && other && other !== main) subs.push(`<span class="sub">${text(other)}</span>`)
    if (s.showNotes) {
      const notes: string[] = []
      if (item.sugar_level != null && Number.isFinite(Number(item.sugar_level))) notes.push(`${inline('sugar')} ${Number(item.sugar_level)}%`)
      if (item.notes?.trim()) notes.push(text(item.notes.trim()))
      if (notes.length) subs.push(`<span class="sub note">${notes.join(' · ')}</span>`)
    }
    if (stacked) {
      return `<div class="item"><div class="item-top"><span>${text(main)}</span><span>${money(unit * qty)}</span></div>`
        + `<div class="item-calc">${qty} × ${money(unit)}</div>${subs.join('')}</div>`
    }
    return `<tr><td class="name">${text(main)}${subs.join('')}</td><td>${qty}</td><td>${money(unit)}</td><td>${money(unit * qty)}</td></tr>`
  }).join('')

  const itemsBlock = stacked
    ? `<section class="items">${items}</section>`
    : `<table><thead><tr><th>${label('item')}</th><th>${label('qty')}</th><th>${label('price')}</th><th>${label('amount')}</th></tr></thead><tbody>${items}</tbody></table>`

  const itemCount = order.items.reduce((sum, item) => sum + Math.max(0, Math.trunc(Number(item.quantity) || 0)), 0)
  const subtotal = order.items.reduce((sum, item) => sum + Number(item.price ?? 0) * Math.max(0, Math.trunc(Number(item.quantity) || 0)), 0)
  const subtotalRow = Math.abs(subtotal - order.total) >= 0.005
    ? `<div class="row"><span>${label('subtotal')}</span><span>${money(subtotal)}</span></div>` : ''

  const head = [
    logo ? `<img class="logo" src="${escapeReceiptHtml(logo)}" alt="">` : '',
    name ? `<h1 class="shop">${text(name)}</h1>` : '',
    s.tagline ? `<p class="tag">${text(s.tagline)}</p>` : '',
    s.address ? `<p class="info">${lines(s.address)}</p>` : '',
    s.phone ? `<p class="info">${inline('tel')}: ${text(s.phone)}</p>` : '',
  ].join('')

  const title = s.style === 'modern'
    ? `<span class="pill">${escapeReceiptHtml(lang === 'km' ? LABELS.receipt.km : LABELS.receipt.en)}</span>${lang === 'both' ? `<span class="km" lang="km">${LABELS.receipt.km}</span>` : ''}`
    : label('receipt')

  const metaRow = (key: LabelKey, value: string) => `<dt>${label(key)}</dt><dd>${value}</dd>`
  const footExtras = [
    s.wifi ? `<p class="extra">Wi-Fi: ${text(s.wifi)}</p>` : '',
    s.social ? `<p class="extra">${text(s.social)}</p>` : '',
  ].join('')
  const barcode = s.showBarcode ? code128Svg(number) : ''
  const caption = s.qrCaption || (lang === 'both' ? `${LABELS.scanToPay.en} · ${LABELS.scanToPay.km}` : LABELS.scanToPay[lang])

  return `<!DOCTYPE html>
<html lang="${primary}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeReceiptHtml(lang === 'km' ? LABELS.receipt.km : LABELS.receipt.en)} #${number}</title>
<style>${CSS}@page{size:${s.paper}mm auto;margin:0}</style>
</head>
<body class="${s.style} p${s.paper}">
<header class="head">${head}</header>
<div class="title">${title}</div>
<dl class="meta">
${metaRow('receiptNo', `#${number}`)}
${metaRow('date', text(dateText))}
${metaRow('time', text(timeText))}
${metaRow('table', text(order.table_id))}
</dl>
<hr class="rule${s.style === 'classic' ? '' : ' heavy'}">
${itemsBlock}
<p class="count">${inline('items')}: ${itemCount}</p>
<hr class="rule">
<section class="totals">
${subtotalRow}
<div class="row grand"><span>${label('grandTotal')}</span><span>${money(order.total)}</span></div>
</section>
${s.footer || footExtras ? `<footer class="foot">${s.footer ? `<p class="msg">${lines(s.footer)}</p>` : ''}${footExtras}</footer>` : ''}
${barcode ? `<div class="barcode">${barcode}<p>${number}</p></div>` : ''}
${qr ? `<div class="qr"><img src="${escapeReceiptHtml(qr)}" alt=""><p>${text(caption)}</p></div>` : ''}
</body>
</html>`
}

/** A believable order for the settings preview and test prints. */
export function sampleReceiptOrder(): ReceiptOrder {
  return {
    id: '7c41e9a2-58b0-4d1f-9a3e-2b6c8d0f1e47',
    table_id: 'A3',
    total: 9.75,
    items: [
      { name_en: 'Iced Latte', name_km: 'ឡាតេទឹកកក', quantity: 2, price: 2.5, sugar_level: 50 },
      { name_en: 'Mango Smoothie', name_km: 'ទឹកក្រឡុកស្វាយ', quantity: 1, price: 2.75, notes: 'Less ice' },
      { name_en: 'Butter Croissant', name_km: 'នំក្រូសង់ប៊ឺ', quantity: 1, price: 2 },
    ],
  }
}
