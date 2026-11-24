import type { ReportSummary } from '@/lib/reports'
import { ORDER_STATUS_LABELS } from '@/lib/types'
import { createT, type Lang } from '@/lib/i18n'
import { formatCambodiaDateTime, formatRange } from '@/lib/calendar'

// Use textContent for report data so item names cannot inject printable HTML.
export function printReport(summary: ReportSummary, chart: SVGSVGElement, metricLabel: string, lang: Lang): boolean {
  const t = createT(lang)
  const popup = window.open('', '_blank')
  if (!popup) return false
  popup.opener = null
  const doc = popup.document
  const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
  const start = summary.daily[0]?.date ?? ''
  const end = summary.daily.at(-1)?.date ?? ''
  doc.title = t(`Cafe report ${start} to ${end}`, `របាយការណ៍ហាង ${start} ដល់ ${end}`)
  doc.documentElement.lang = lang
  const meta = doc.createElement('meta')
  meta.setAttribute('charset', 'utf-8')
  doc.head.appendChild(meta)
  const style = doc.createElement('style')
  style.textContent = `
    @page { size: A4 portrait; margin: 16mm; }
    * { box-sizing: border-box; }
    body { max-width: 850px; margin: 32px auto; padding: 0 28px; font: 12px/1.5 Arial, 'Noto Sans Khmer', 'Khmer UI', 'Khmer OS', sans-serif; color: #17212e; background: white; }
    h1 { margin: 8px 0; font-size: 27px; font-weight: 600; letter-spacing: -.6px; } h2 { margin: 26px 0 10px; padding-bottom: 8px; border-bottom: 1px solid #cbd5e1; font-size: 14px; break-after: avoid; }
    p { margin: 6px 0; } .muted { color: #526072; }
    .report-header { display: flex; justify-content: space-between; align-items: start; gap: 24px; padding-bottom: 20px; border-bottom: 3px solid #17212e; }
    .brand { font-size: 11px; font-weight: 700; letter-spacing: 1.8px; } .document-label { padding: 6px 10px; border: 1px solid #cbd5e1; font-size: 10px; letter-spacing: 1px; white-space: nowrap; }
    .report-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; margin: 18px 0 22px; font-size: 11px; }
    .report-meta span { display: block; margin-bottom: 3px; font-size: 9px; font-weight: bold; letter-spacing: .8px; text-transform: uppercase; color: #64748b; }
    .metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 16px 0 24px; border: 1px solid #cbd5e1; break-inside: avoid; }
    .metric { padding: 12px 10px; font-size: 10px; color: #526072; border-right: 1px solid #cbd5e1; } .metric:last-child { border-right: 0; }
    .metric strong { display: block; font-size: 20px; margin-top: 8px; color: #17212e; font-variant-numeric: tabular-nums; }
    figure { margin: 16px 0; break-inside: avoid; } svg { display: block; width: 100%; height: auto; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 24px; table-layout: fixed; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; overflow-wrap: anywhere; }
    th { background: #eef2f6; font-size: 10px; font-weight: 600; } thead { display: table-header-group; } tr { break-inside: avoid; }
    td:not(:first-child), th:not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; }
    tbody tr:nth-child(even) { background: #f8fafc; } tfoot { display: table-row-group; font-weight: bold; border-top: 2px solid #94a3b8; }
    .report-notes { margin-top: 24px; padding: 14px; border: 1px solid #e2e8f0; font-size: 10px; line-height: 1.7; break-inside: avoid; }
    .report-footer { display: flex; justify-content: space-between; gap: 16px; border-top: 1px solid #cbd5e1; margin-top: 24px; padding-top: 10px; font-size: 9px; color: #64748b; }
    .toolbar { display: flex; align-items: center; gap: 16px; padding: 14px; margin-bottom: 24px; background: #f3f5f7; border-radius: 8px; }
    button { cursor: pointer; border: none; padding: 12px 18px; border-radius: 6px; background: #945b0e; color: white; font-weight: bold; }
    @media print { body { max-width: none; margin: 0; padding: 0; } .toolbar { display: none; } * { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
    @media screen and (max-width: 600px) { body { padding: 0 16px; } .metrics { grid-template-columns: repeat(2, 1fr); } .metric { border-bottom: 1px solid #cbd5e1; } .report-header { flex-wrap: wrap; } }
  `
  doc.head.appendChild(style)
  function element(tag: string, text?: string, className?: string) {
    const node = doc.createElement(tag)
    if (text !== undefined) node.textContent = text
    if (className) node.className = className
    return node
  }
  const toolbar = element('div', undefined, 'toolbar')
  const printButton = element('button', t('Print / Save as PDF', 'បោះពុម្ព / រក្សាទុកជា PDF'))
  printButton.addEventListener('click', () => popup.print())
  toolbar.append(printButton, element('span', t('Choose “Save as PDF” as your print destination.', 'សូមជ្រើស “Save as PDF” ជាគោលដៅបោះពុម្ព។')))
  const header = element('header', undefined, 'report-header')
  const heading = element('div')
  heading.append(element('p', 'THE BEAN HAVEN', 'brand'), element('h1', t('Performance Report', 'របាយការណ៍លទ្ធផល')), element('p', t('Sales activity & order operations', 'សកម្មភាពលក់ និងប្រតិបត្តិការការកុម្ម៉ង់'), 'muted'))
  header.append(heading, element('span', t('ADMIN REPORT', 'របាយការណ៍អ្នកគ្រប់គ្រង'), 'document-label'))
  const metadata = element('div', undefined, 'report-meta')
  const generatedAt = formatCambodiaDateTime(new Date(), lang)
  for (const [label, value] of [[t('Reporting period', 'រយៈពេលរបាយការណ៍'), start && end ? formatRange(start, end, lang) : ''], [t('Generated on', 'បានបង្កើតនៅ'), `${generatedAt} (UTC+7)`], [t('Reporting timezone', 'ល្វែងម៉ោងរបាយការណ៍'), t('Asia/Phnom_Penh · Cambodia', 'Asia/Phnom_Penh · កម្ពុជា')], [t('Currency / basis', 'រូបិយប័ណ្ណ / មូលដ្ឋាន'), t('USD · Orders placed within the period', 'USD · ការកុម្ម៉ង់ក្នុងរយៈពេលនេះ')]]) {
    const entry = element('div')
    entry.append(element('span', label), doc.createTextNode(value))
    metadata.appendChild(entry)
  }
  doc.body.append(toolbar, header, metadata, element('h2', t('01  Executive summary', '01  សេចក្តីសង្ខេប')))
  const metrics = element('div', undefined, 'metrics')
  for (const [label, value] of [
    [t('Completed order value', 'តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់'), money(summary.completedValue)],
    [t('Total orders', 'ការកុម្ម៉ង់សរុប'), String(Object.values(summary.statuses).reduce((sum, count) => sum + count, 0))],
    [t('Completed orders', 'ការកុម្ម៉ង់ដែលបានបញ្ចប់'), String(summary.statuses.completed)],
    [t('Average completed order', 'មធ្យមក្នុងមួយការកុម្ម៉ង់ដែលបានបញ្ចប់'), money(summary.averageValue)],
  ]) {
    const card = element('div', label, 'metric')
    card.appendChild(element('strong', value))
    metrics.appendChild(card)
  }
  doc.body.appendChild(metrics)
  const figure = element('figure')
  figure.appendChild(element('h2', t('02  Daily performance', '02  លទ្ធផលប្រចាំថ្ងៃ')))
  figure.appendChild(element('p', metricLabel, 'muted'))
  const clonedChart = doc.importNode(chart, true)
  const palette: Record<string, string> = { '--bg-card': '#ffffff', '--text-secondary': '#526072', '--bg-border': '#d9dfe6', '--primary': '#334e68' }
  for (const node of [clonedChart, ...Array.from(clonedChart.querySelectorAll('*'))]) {
    for (const attribute of Array.from(node.attributes)) {
      if (attribute.value.includes('var(')) node.setAttribute(attribute.name, attribute.value.replace(/var\((--[\w-]+)\)/g, (_, key: string) => palette[key] ?? '#17212e'))
    }
  }
  figure.appendChild(clonedChart)
  doc.body.appendChild(figure)
  function table(title: string, headings: string[], rows: (string | number)[][], totals?: (string | number)[]) {
    doc.body.appendChild(element('h2', title))
    const table = element('table')
    const head = element('thead')
    const headerRow = element('tr')
    for (const heading of headings) {
      const cell = element('th', heading)
      cell.setAttribute('scope', 'col')
      headerRow.appendChild(cell)
    }
    head.appendChild(headerRow)
    const body = element('tbody')
    for (const row of rows) {
      const line = element('tr')
      for (const value of row) line.appendChild(element('td', String(value)))
      body.appendChild(line)
    }
    if (!rows.length) {
      const line = element('tr')
      const cell = element('td', t('No data in this period.', 'គ្មានទិន្នន័យក្នុងរយៈពេលនេះទេ។'))
      cell.setAttribute('colspan', String(headings.length))
      line.appendChild(cell)
      body.appendChild(line)
    }
    table.append(head, body)
    if (totals) {
      const foot = element('tfoot')
      const line = element('tr')
      for (const value of totals) line.appendChild(element('td', String(value)))
      foot.appendChild(line)
      table.appendChild(foot)
    }
    doc.body.appendChild(table)
  }
  const totalOrders = summary.daily.reduce((sum, day) => sum + day.orders, 0)
  table(t('03  Daily order breakdown', '03  ការកុម្ម៉ង់ប្រចាំថ្ងៃលម្អិត'), [t('Date', 'កាលបរិច្ឆេទ'), t('Orders', 'ការកុម្ម៉ង់'), t('Completed value (USD)', 'តម្លៃបានបញ្ចប់ (USD)')], summary.daily.map(day => [day.date, day.orders, money(day.value)]), [t('Total', 'សរុប'), totalOrders, money(summary.completedValue)])
  table(t('04  Order status breakdown', '04  ការកុម្ម៉ង់តាមស្ថានភាព'), [t('Status', 'ស្ថានភាព'), t('Orders', 'ការកុម្ម៉ង់')], Object.entries(summary.statuses).map(([status, count]) => [t(ORDER_STATUS_LABELS[status as keyof typeof ORDER_STATUS_LABELS]), count]))
  table(t('05  Top-selling items', '05  មុខម្ហូបលក់ដាច់បំផុត'), [t('Item · completed orders only', 'មុខម្ហូប · តែការកុម្ម៉ង់ដែលបានបញ្ចប់'), t('Quantity', 'បរិមាណ'), t('Item value (USD)', 'តម្លៃមុខម្ហូប (USD)')], summary.topItems.map(item => [item.name, item.quantity, money(item.value)]))
  const notes = element('div', undefined, 'report-notes')
  notes.append(element('strong', t('Reporting notes', 'កំណត់សម្គាល់របាយការណ៍')), element('p', t('Amounts represent order values, not confirmed payments or profit. Completed values exclude active and cancelled orders. Average order value is completed order value divided by completed orders. Item rankings show up to eight items by quantity sold.', 'ចំនួនទឹកប្រាក់តំណាងឱ្យតម្លៃការកុម្ម៉ង់ មិនមែនការទូទាត់ដែលបានបញ្ជាក់ ឬប្រាក់ចំណេញទេ។ តម្លៃបានបញ្ចប់មិនរាប់បញ្ចូលការកុម្ម៉ង់កំពុងដំណើរការ និងបានបោះបង់ទេ។ តម្លៃមធ្យមគឺតម្លៃបានបញ្ចប់ចែកនឹងចំនួនការកុម្ម៉ង់ដែលបានបញ្ចប់។ ចំណាត់ថ្នាក់បង្ហាញមុខម្ហូបរហូតដល់ ៨ តាមបរិមាណលក់។')), element('p', t('Orders are grouped by placement date in Cambodia time. Reports include today so far and reflect order statuses at generation time.', 'ការកុម្ម៉ង់ត្រូវបានដាក់ជាក្រុមតាមថ្ងៃកុម្ម៉ង់ តាមម៉ោងកម្ពុជា។ របាយការណ៍រួមបញ្ចូលថ្ងៃនេះរហូតមកដល់ពេលនេះ និងបង្ហាញស្ថានភាពនៅពេលបង្កើត។')))
  const footer = element('footer', undefined, 'report-footer')
  footer.append(element('span', t('The Bean Haven · Internal management report', 'The Bean Haven · របាយការណ៍គ្រប់គ្រងផ្ទៃក្នុង')), element('span', `${start} – ${end} | USD`))
  doc.body.append(notes, footer)
  void doc.fonts.ready.then(() => {
    if (!popup.closed) popup.requestAnimationFrame(() => popup.requestAnimationFrame(() => { if (!popup.closed) { popup.focus(); popup.print() } }))
  })
  return true
}
