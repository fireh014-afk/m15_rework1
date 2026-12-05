import Link from 'next/link'

export default function AuthErrorPage() {
  return (
    <main className="name-gate">
      <section className="name-card auth-card">
        <div className="brand-mark" aria-hidden="true">Č</div>
        <p className="eyebrow">Provera naloga</p>
        <h1>Link nije važeći</h1>
        <p>Link je možda istekao ili je već iskorišćen. Prijavi se ili zatraži novi link za potvrdu naloga.</p>
        <Link className="primary-action full auth-link-button" href="/auth/login">Idi na prijavu</Link>
      </section>
    </main>
  )
}
