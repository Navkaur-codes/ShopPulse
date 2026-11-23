import { BrowserRouter } from 'react-router'
import { AppStateProvider, useApp } from '../components/state'
import Login from './Login'
import Shell from './Shell'

export default function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AppStateProvider>
  )
}

/** Shell only for a signed-in worker, or an owner whose device passed the email code. */
function Gate() {
  const { session } = useApp()
  if (session === undefined) return null
  if (!session || (session.role === 'owner' && !session.verified)) return <Login />
  return <Shell key={session.userId} />
}
