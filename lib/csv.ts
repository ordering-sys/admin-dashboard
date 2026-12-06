/*
 * CSV for spreadsheets. Client-safe.
 * - Every cell is quoted, with quotes doubled, so commas and new lines stay inside their cell.
 * - Cells that start with = + - @ or a tab/return get a leading ' so Excel or Sheets never run
 *   them as formulas (CSV injection), since audit values can contain text typed by anyone.
 * - Starts with a byte-order mark so Excel opens Khmer text as UTF-8.
 */
const FORMULA_START = /^[=+\-@\t\r]/

export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (FORMULA_START.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return '﻿' + [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

/** Saves text as a file in the browser. */
export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
