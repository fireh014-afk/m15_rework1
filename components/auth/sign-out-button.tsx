'use client'

import { useState } from 'react'
import { getSupabase } from '@/lib/supabase/client'

export function SignOutButton({ className = 'school-exit' }: { className?: string }) {
  const [busy, setBusy] = useState(false)

  async function signOut() {
    if (busy) return
    setBusy(true)
    const { error } = await getSupabase().auth.signOut()
    if (error) {
      setBusy(false)
      return
    }
    window.location.assign('/auth/login')
  }

  return <button className={className} type="button" onClick={() => void signOut()} disabled={busy}>{busy ? 'Odjavljujem…' : 'Odjavi se'}</button>
}
