import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { SignOutButton } from '@/components/auth/sign-out-button'

type School = { slug: string; naziv: string }

export default async function Page() {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_skole')
  const schools = (data ?? []) as School[]

  return (
    <main className="name-gate">
      <div className="name-card">
        <div className="brand-mark" aria-hidden="true">Č</div>
        <p className="eyebrow">Školski planer</p>
        <h1>Izaberi školu</h1>
        <p>Posle izbora unosiš šifru svog smera. Pristup je vezan za tvoj nalog.</p>
        {error ? (
          <p className="gate-error" role="alert">Škole trenutno nisu učitane. Osveži stranicu i pokušaj ponovo.</p>
        ) : schools.length ? (
          <nav className="school-picker" aria-label="Škole">
            {schools.map((school) => (
              <Link key={school.slug} href={`/${school.slug}`} className="subject-card">
                <span><strong>{school.naziv}</strong></span>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </nav>
        ) : (
          <p className="empty-state">Lista škola još nije podešena. Kada podaci budu uneti, škole će se pojaviti ovde.</p>
        )}
        <p className="auth-switch">Prijavljen nalog je aktivan.<SignOutButton className="auth-switch-button" /></p>
      </div>
    </main>
  )
}
