import { LogOut } from 'lucide-react'
import { useApp } from '../../components/state'
import { Btn, Empty } from '../../components/ui'

// Placeholder from Main. Session A replaces it in Stage 1 (spec: docs/context/context-A.md); keep the Log out button.
export default function MyDayPage() {
  const { signOut } = useApp()
  return (
    <div>
      <Empty text="My day · coming in Stage 1" />
      <Btn block className="mt-6" onClick={signOut}><LogOut size={18} />Log out</Btn>
    </div>
  )
}
