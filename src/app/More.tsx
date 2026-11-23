import { ChevronRight, LogOut } from 'lucide-react'
import { Link } from 'react-router'
import { useApp } from '../components/state'
import { Btn, Card, Label } from '../components/ui'
import { MORE_PAGES } from './morePages'

export default function More() {
  const { signOut } = useApp()
  return (
    <div>
      <Card>
        {MORE_PAGES.map((p) => (
          <Link key={p.slug} to={`/o/more/${p.slug}`} className="flex min-h-16 w-full items-center gap-3 border-b border-line px-4 py-3 text-left last:border-0 active:bg-page">
            <p.icon size={20} strokeWidth={1.75} className="shrink-0 text-accent" />
            <div className="min-w-0 flex-1"><div className="font-medium">{p.label}</div><Label>{p.sub}</Label></div>
            <ChevronRight size={18} className="text-muted" />
          </Link>
        ))}
      </Card>
      <Btn block className="mt-6" onClick={signOut}><LogOut size={18} />Log out</Btn>
    </div>
  )
}
