// A cell starting with = + - @ (or tab/CR) would run as a formula in Excel; prefix it with ' so it stays text.
const safe = (v: string | number) => {
  const s = String(v)
  return /^[=+\-@\t\r]/.test(s) && typeof v !== 'number' ? `'${s}` : s
}

export const toCsv = (rows: (string | number)[][]) =>
  rows.map((r) => r.map((c) => `"${safe(c).replace(/"/g, '""')}"`).join(',')).join('\r\n')

/** Saves `text` as a file through a temporary link. */
export function download(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
