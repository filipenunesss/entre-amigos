import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { LoadingState } from '@/components/ui/states'
import { adminClient } from '@/lib/admin'
import { Dashboard } from './dashboard'
import { Login } from './login'

export function AdminPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    void adminClient.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = adminClient.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.append(meta)
    return () => meta.remove()
  }, [])

  if (session === undefined) return <LoadingState />
  if (!session) return <Login />
  return <Dashboard email={session.user.email ?? ''} />
}
