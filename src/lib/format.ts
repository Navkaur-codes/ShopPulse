const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

export const rupees = (n: number) => `${n < 0 ? '−' : ''}₹${inr.format(Math.abs(Math.round(n)))}`

export const rupeesShort = (n: number) => {
  const a = Math.abs(n), s = n < 0 ? '−' : ''
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)}Cr`
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(a >= 1e6 ? 1 : 2)}L`
  if (a >= 1e3) return `${s}₹${(a / 1e3).toFixed(1)}k`
  return rupees(n)
}

/** Local calendar day, `YYYY-MM-DD`. */
export const dayKey = (d: Date | string) => {
  const x = typeof d === 'string' ? new Date(d) : d
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
export const monthKey = (d: Date | string) => dayKey(d).slice(0, 7)
export const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d || 1) }
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

export const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
export const dateShort = (iso: string | Date) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
export const dateLong = (iso: string | Date) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
export const monthLabel = (k: string) => fromKey(k).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

/** Percentage change from b to a. */
export const pct = (a: number, b: number) => (b === 0 ? (a === 0 ? 0 : 100) : Math.round(((a - b) / Math.abs(b)) * 100))

/** Keeps digits only, for ₹ and qty fields. */
export const digits = (v: string) => v.replace(/\D/g, '')
/** Upper-case letters and digits only, for stock and repair codes. */
export const cleanCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')
