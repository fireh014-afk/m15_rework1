'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getSupabase } from '@/lib/supabase/client'
import { Casopis } from '@/components/casopis'

type Godina = { id: string; godina: number; predmeti: string[] }
type Pristup = { skola: string; smer: string; generacija: number; godine: Godina[] }

const yearKey = (slug: string) => `casopis-godina-${slug}`

async function verify(slug: string, sifra: string) {
  const { data, error } = await getSupabase().rpc('pristup_smeru', { p_slug: slug, p_sifra: sifra })
  if (error) throw new Error('Provera šifre nije uspela. Pokušaj ponovo.')
  return (data as Pristup | null) ?? null
}

export function SchoolGate({ slug }: { slug: string }) {
  const [schoolName, setSchoolName] = useState<string | null>(null)
  const [status, setStatus] = useState<'loading' | 'missing' | 'locked' | 'open' | 'unconfigured'>('loading')
  const [access, setAccess] = useState<Pristup | null>(null)
  const [godina, setGodina] = useState(1)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  function open(data: Pristup) {
    const savedYear = Number(window.localStorage.getItem(yearKey(slug)))
    const years = data.godine.map((item) => item.godina)
    setGodina(years.includes(savedYear) ? savedYear : years[0] ?? 1)
    setAccess(data)
    setStatus(data.godine.length ? 'open' : 'unconfigured')
  }

  useEffect(() => {
    let cancelled = false
    async function init() {
      const supabase = getSupabase()
      const [{ data: school, error: schoolError }, { data: savedAccess, error: accessError }] = await Promise.all([
        supabase.rpc('get_skola', { p_slug: slug }),
        supabase.rpc('get_my_school_access', { p_slug: slug }),
      ])
      if (cancelled) return
      if (schoolError || accessError) throw new Error('Podaci nisu učitani.')
      if (!school) { setStatus('missing'); return }
      setSchoolName((school as { naziv: string }).naziv)
      if (savedAccess) open(savedAccess as Pristup)
      else setStatus('locked')
    }
    void init().catch(() => { if (!cancelled) { setError('Podaci nisu učitani. Osveži stranicu i pokušaj ponovo.'); setStatus('locked') } })
    return () => { cancelled = true }
  }, [slug])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const sifra = code.trim().toLowerCase()
    if (!sifra) return
    setChecking(true)
    setError('')
    try {
      const result = await verify(slug, sifra)
      if (result) open(result)
      else setError('Šifra nije ispravna ili je broj pokušaja premašen. Proveri je i pokušaj ponovo kasnije.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Provera šifre nije uspela.')
    } finally {
      setChecking(false)
    }
  }

  function changeYear(next: number) {
    window.localStorage.setItem(yearKey(slug), String(next))
    setGodina(next)
  }

  async function exit() {
    const { error: leaveError } = await getSupabase().rpc('leave_school_program', { p_slug: slug })
    if (leaveError) { setError('Nije moguće promeniti pristup. Pokušaj ponovo.'); return }
    window.localStorage.removeItem(yearKey(slug))
    setAccess(null)
    setCode('')
    setError('')
    setStatus('locked')
  }

  if ((status === 'open' || status === 'unconfigured') && access) {
    if (status === 'unconfigured') {
      return (
        <main className="name-gate">
          <section className="name-card">
            <div className="brand-mark" aria-hidden="true">Č</div>
            <p className="eyebrow">{access.skola}</p>
            <h1>Smer još nije podešen</h1>
            <p>Školski podaci za ovaj smer još nisu uneti. Pristup će biti dostupan kada program i predmeti budu podešeni.</p>
            <button className="primary-action full" type="button" onClick={() => void exit()}>Promeni šifru</button>
          </section>
        </main>
      )
    }
    const selectedYear = access.godine.find((item) => item.godina === godina)
    const subjects = selectedYear?.predmeti ?? []
    return (
      <Casopis
        subjects={subjects}
        showRedari={slug === 'masinska'}
        context={{ skola: access.skola, smer: access.smer, generacija: access.generacija, godina, godine: access.godine.map((item) => item.godina), programYearId: selectedYear?.id ?? '' }}
        onYearChange={changeYear}
        onExit={exit}
      />
    )
  }

  return (
    <main className="name-gate">
      <div className="name-card">
        <div className="brand-mark">Č</div>
        {status === 'loading' && <p aria-live="polite">Učitavanje…</p>}
        {status === 'missing' && (
          <>
            <h1>Škola nije pronađena</h1>
            <p>Ova adresa ne postoji. Vrati se i izaberi svoju školu.</p>
            <Link className="primary-action full" href="/">Izbor škole</Link>
          </>
        )}
        {status === 'locked' && (
          <>
            <p className="eyebrow">{schoolName}</p>
            <h1>Unesi šifru smera</h1>
            <p>Šifru dobijaš od razrednog. Pristup smera čuva se uz tvoj nalog, bez pamćenja šifre u pregledaču.</p>
            <form onSubmit={submit}>
              <label htmlFor="school-code">Šifra</label>
              <input
                id="school-code"
                value={code}
                onChange={(event) => { setCode(event.target.value); setError('') }}
                placeholder="npr. giza2026pm"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'school-code-error' : undefined}
                autoFocus
                required
              />
              {error && <p id="school-code-error" className="gate-error" role="alert">{error}</p>}
              <button className="primary-action full" type="submit" disabled={checking}>{checking ? 'Proveravam…' : 'Uđi'}</button>
            </form>
            <Link className="gate-back" href="/">← Druga škola</Link>
          </>
        )}
      </div>
    </main>
  )
}
