'use client'

import { useId, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { reportCsv, type ReportSummary } from '@/lib/reports'
import { printReport } from '@/lib/report-print'

function download(content: string, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ReportChart({ summary }: { summary: ReportSummary }) {
  const [metric, setMetric] = useState<'value' | 'orders'>('value')
  const [notice, setNotice] = useState('')
  const svg = useRef<SVGSVGElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const label = metric === 'value' ? 'Completed order value (USD)' : 'Total orders'
  const max = Math.max(1, ...summary.daily.map(day => day[metric]))
  const step = Math.max(1, Math.ceil(max / 4))
  const ceiling = step * 4
  const width = Math.max(700, summary.daily.length * 28 + 90)
  const plotWidth = width - 90
  const column = plotWidth / summary.daily.length
  const filename = `cafe-report-${summary.daily[0]?.date}-${summary.daily.at(-1)?.date}`
  const buttonClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--bg-border)] px-4 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]'

  function exportChart() {
    if (!svg.current) return
    const styles = getComputedStyle(svg.current)
    const markup = new XMLSerializer().serializeToString(svg.current)
      .replace(/var\((--[\w-]+)\)/g, (_, name: string) => styles.getPropertyValue(name).trim())
    download(markup, 'image/svg+xml;charset=utf-8', `${filename}-${metric}.svg`)
    setNotice('Chart SVG exported.')
  }

  return <section aria-labelledby="report-chart-title" className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h2 id="report-chart-title" className="text-lg font-semibold">Daily performance</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">{label} · Cambodia time · {summary.daily[0]?.date} – {summary.daily.at(-1)?.date}</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={() => {
          if (!svg.current) return
          const opened = printReport(summary, svg.current, label)
          setNotice(opened ? 'Print-ready report opened. Choose “Save as PDF” in the print dialog.' : 'Please allow pop-ups for this site, then try Export PDF again.')
        }}><Download size={15} aria-hidden="true" />Export PDF</button>
        <button type="button" className={buttonClass} onClick={() => { download(reportCsv(summary), 'text/csv;charset=utf-8', `${filename}.csv`); setNotice('Report CSV exported.') }}><Download size={15} aria-hidden="true" />Export CSV</button>
        <button type="button" className={buttonClass} onClick={exportChart}><Download size={15} aria-hidden="true" />Save chart (SVG)</button>
      </div>
    </div>
    <div role="group" aria-label="Chart metric" className="mt-5 flex w-fit flex-wrap gap-1 rounded-xl bg-[var(--bg-elevated)] p-1">{(['value', 'orders'] as const).map(option => <button key={option} type="button" aria-pressed={metric === option} onClick={() => setMetric(option)} className={`min-h-11 rounded-lg px-4 text-xs font-medium ${metric === option ? 'bg-[var(--primary-glow)] text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`}>{option === 'value' ? 'Completed value' : 'Order count'}</button>)}</div>
    <div tabIndex={0} role="region" aria-label="Daily bar chart; scroll horizontally for longer periods" className="mt-5 overflow-x-auto rounded-lg">
      <svg ref={svg} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} 340`} width={width} height={340} role="img" aria-labelledby={`${titleId} ${descriptionId}`} className="block min-w-full" style={{ fontFamily: 'Arial, sans-serif' }}>
        <title id={titleId}>{`${label}, ${summary.daily[0]?.date} to ${summary.daily.at(-1)?.date}`}</title>
        <desc id={descriptionId}>Daily bar chart. Exact values are in the daily order trends table below. Completed values exclude active and cancelled orders.</desc>
        <rect width={width} height={340} fill="var(--bg-card)" />
        <text x={62} y={20} fill="var(--text-secondary)" fontSize={12}>{label}</text>
        {Array.from({ length: 5 }, (_, index) => {
          const value = step * index
          const y = 270 - index * 55
          return <g key={index}><line x1={62} x2={width - 20} y1={y} y2={y} stroke="var(--bg-border)" /><text x={52} y={y + 4} textAnchor="end" fontSize={11} fill="var(--text-secondary)">{`${metric === 'value' ? '$' : ''}${value.toLocaleString('en-US')}`}</text></g>
        })}
        {summary.daily.map((day, index) => {
          const barHeight = day[metric] / ceiling * 220
          const x = 62 + index * column + column * 0.18
          const formatted = metric === 'value' ? `$${day.value.toFixed(2)}` : `${day.orders} orders`
          return <g key={day.date}>
            <rect x={x} y={270 - barHeight} width={column * 0.64} height={barHeight} rx={3} fill="var(--primary)"><title>{`${day.date}: ${formatted}`}</title></rect>
            <text x={x + column * 0.32} y={290} textAnchor="end" transform={`rotate(-40 ${x + column * 0.32} 290)`} fontSize={10} fill="var(--text-secondary)">{day.date.slice(5)}</text>
          </g>
        })}
        {!summary.daily.some(day => day[metric] > 0) && <text x={width / 2} y={150} textAnchor="middle" fill="var(--text-secondary)" fontSize={14}>No {metric === 'value' ? 'completed order value' : 'orders'} in this period</text>}
      </svg>
    </div>
    <p className="mt-3 text-xs text-[var(--text-secondary)]">Hover over a bar for its value. Scroll horizontally on smaller screens. CSV includes daily figures, status totals, and top items.</p>
    <p role="status" className="mt-2 text-xs text-[var(--fresh)]">{notice}</p>
  </section>
}
