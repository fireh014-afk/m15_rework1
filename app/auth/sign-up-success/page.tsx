import Link from 'next/link'

export default function SignUpSuccessPage() {
  return (
    <main className="name-gate">
      <section className="name-card auth-card">
        <div className="brand-mark" aria-hidden="true">Č</div>
        <p className="eyebrow">Još jedan korak</p>
        <h1>Proveri email</h1>
        <p>Poslali smo ti link za potvrdu adrese. Kada potvrdiš nalog, možeš se prijaviti i uneti šifru svog smera.</p>
        <Link className="primary-action full auth-link-button" href="/auth/login">Idi na prijavu</Link>
      </section>
    </main>
  )
}
