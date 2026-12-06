// Opens already-escaped HTML in a new window and prints it once everything (images included) has loaded.
// Loading it as a Blob URL avoids document.write. Callers must still escape any data they put in the HTML.
const PRINT_ON_LOAD = '<script>addEventListener("load",function(){focus();print()})</script>'

export function openPrintWindow(html: string, features?: string): boolean {
  const page = html.includes('</body>') ? html.replace('</body>', `${PRINT_ON_LOAD}</body>`) : html + PRINT_ON_LOAD
  const url = URL.createObjectURL(new Blob([page], { type: 'text/html;charset=utf-8' }))
  const win = window.open(url, '_blank', features)
  // The window has started loading by the next minute; free the Blob URL then.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return win !== null
}
