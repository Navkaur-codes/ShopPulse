import { CheckCircle2, Cloud, Languages, Printer, RotateCcw, ScanBarcode, Users, Wrench } from 'lucide-react'
import { resetDemo, useDB } from '../lib/db'
import { Card, PageHeader } from '../components/ui'

const NEXT = [
  { icon: Cloud, title: 'Online sync & backup', text: 'Data saved safely online, same data on phone and computer.' },
  { icon: Users, title: 'Login for owner & staff', text: 'Staff can add sales; only owner sees profit.' },
  { icon: ScanBarcode, title: 'Barcode scanning', text: 'Scan an item with the phone camera to sell or restock.' },
  { icon: Printer, title: 'Bills on WhatsApp / print', text: 'Send a bill to the customer in one tap.' },
  { icon: Wrench, title: 'Repair job tracking', text: 'Phones left for repair, status, and pickup reminders.' },
  { icon: Languages, title: 'Hindi / Punjabi', text: 'Use the app in your own language.' },
]

export default function Settings() {
  const db = useDB()
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Prototype" title="Settings" subtitle="Prototype controls and what's coming next." />

      <Card title="Demo data">
        <p className="muted text-sm">
          This prototype runs entirely in your browser with sample data: {db.models.length} phone models, {db.products.length} items, {db.preorders.length} pre-orders and {db.ledger.length} ledger entries.
          Anything you add is kept in this browser only.
        </p>
        <button
          className="btn-ghost mt-4"
          onClick={() => { if (confirm('Reset all data back to the original demo data?')) resetDemo() }}
        >
          <RotateCcw size={16} /> Reset demo data
        </button>
      </Card>

      <Card title="Coming in the full version">
        <div className="grid gap-3 sm:grid-cols-2">
          {NEXT.map((n) => (
            <div key={n.title} className="flex gap-3 rounded-xl border border-slate-100 p-3 dark:border-white/5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><n.icon size={18} /></span>
              <div><p className="text-sm font-semibold">{n.title}</p><p className="muted text-xs">{n.text}</p></div>
            </div>
          ))}
        </div>
        <p className="muted mt-4 flex items-center gap-1.5 text-xs"><CheckCircle2 size={14} /> Tell us which of these matter most to you.</p>
      </Card>
    </div>
  )
}
