'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { getSupabase } from '@/lib/supabase/client'

type AuthMode = 'login' | 'sign-up'

function authMessage(error: { code?: string; message?: string; status?: number }, mode: AuthMode) {
  if (error.status === 429 || error.code === 'over_email_send_rate_limit') return 'Previše pokušaja. Sačekaj malo pa pokušaj ponovo.'
  if (error.code === 'email_not_confirmed') return 'Potvrdi svoju email adresu preko linka koji smo ti poslali.'
  if (error.code === 'weak_password') return 'Lozinka treba da ima najmanje 8 karaktera.'
  if (error.code === 'invalid_credentials' || error.code === 'email_exists' || error.code === 'user_already_exists') {
    return mode === 'login' ? 'Email ili lozinka nisu ispravni.' : 'Nalog nije moguće napraviti sa tim podacima. Proveri email i pokušaj ponovo.'
  }
  if (error.code === 'email_address_invalid') return 'Unesi važeću email adresu.'
  return mode === 'login' ? 'Prijava trenutno nije uspela. Pokušaj ponovo.' : 'Nalog trenutno nije moguće napraviti. Pokušaj ponovo.'
}

function safeNext(value: string | null) {
  return value?.startsWith('/') && !value.startsWith('//') ? value : '/'
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const signingUp = mode === 'sign-up'

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')

    try {
      const supabase = getSupabase()
      if (signingUp) {
        const { error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
            data: { display_name: displayName.trim() },
          },
        })
        if (signUpError) throw signUpError
        router.push('/auth/sign-up-success')
        return
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (signInError) throw signInError
      const next = safeNext(new URLSearchParams(window.location.search).get('next'))
      router.replace(next)
      router.refresh()
    } catch (cause) {
      const authError = cause as { code?: string; message?: string; status?: number }
      setError(authMessage(authError, mode))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="name-gate">
      <div className="name-card auth-card">
        <div className="brand-mark" aria-hidden="true">Č</div>
        <p className="eyebrow">Školski planer</p>
        <h1 className="font-serif">{signingUp ? 'Napravi nalog' : 'Dobro došao/la nazad'}</h1>
        <p>{signingUp ? 'Jedan nalog čuva tvoj pristup školi i zajedničkim materijalima.' : 'Prijavi se da nastaviš do svojih školskih materijala.'}</p>
        <form onSubmit={submit}>
          {signingUp && (
            <label htmlFor="display-name">Ime i prezime
              <input id="display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoComplete="name" minLength={2} maxLength={80} required />
            </label>
          )}
          <label htmlFor="email">Email adresa
            <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" inputMode="email" required />
          </label>
          <label htmlFor="password">Lozinka
            <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={signingUp ? 'new-password' : 'current-password'} minLength={8} required />
          </label>
          {error && <p className="gate-error" role="alert">{error}</p>}
          <button className="primary-action full" type="submit" disabled={busy}>
            {busy ? 'Sačekaj…' : signingUp ? 'Napravi nalog' : 'Prijavi se'}
          </button>
        </form>
        <p className="auth-switch">
          {signingUp ? 'Već imaš nalog? ' : 'Nemaš nalog? '}
          <Link href={signingUp ? '/auth/login' : '/auth/sign-up'}>{signingUp ? 'Prijavi se' : 'Napravi nalog'}</Link>
        </p>
      </div>
    </main>
  )
}
