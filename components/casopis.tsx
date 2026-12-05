'use client'

import { useEffect, useMemo, useState } from 'react'
import { getSupabase } from '@/lib/supabase/client'
import { Leaderboard, type LeaderboardEntry } from '@/components/leaderboard'
import { SignOutButton } from '@/components/auth/sign-out-button'

type Lesson = { id: string; subject: string; title: string; content: string; author_name: string; author_id: string; image_url?: string | null; image_path?: string | null; file_name?: string | null; created_at?: string }
type Test = { id: string; subject: string; title: string; test_date: string; author_name: string; author_id: string; created_at?: string }
type Homework = { id: string; subject: string; title: string; content: string; due_date?: string | null; author_name: string; author_id: string; created_at?: string }
export type SchoolContext = { skola: string; smer: string; generacija: number; godina: number; godine: number[]; programYearId: string }
type CasopisProps = { subjects: string[]; context: SchoolContext; showRedari?: boolean; onYearChange: (godina: number) => void; onExit: () => void }
const allowedAbbreviations = ['Mat.', 'Fiz.', 'Srp.', 'Eng.', 'Maš. mat.', 'Osn. el.', 'Inf.', 'Ist.', 'Lik.', 'Prak.', 'Teh. crt.', 'Emp.']
const transliterate = (value: string) => value.toLowerCase().replace(/[АаБбВвГгДдЂђЕеЖжЗзИиЈјКкЛлЉљМмНнЊњОоПпРрСсТтЋћУуФфХхЦцЧчЏџШш]/g, (letter) => ({ А: 'a', а: 'a', Б: 'b', б: 'b', В: 'v', в: 'v', Г: 'g', г: 'g', Д: 'd', д: 'd', Ђ: 'đ', ђ: 'đ', Е: 'e', е: 'e', Ж: 'ž', ж: 'ž', З: 'z', з: 'z', И: 'i', и: 'i', Ј: 'j', ј: 'j', К: 'k', к: 'k', Л: 'l', л: 'l', Љ: 'lj', љ: 'lj', М: 'm', м: 'm', Н: 'n', н: 'n', Њ: 'nj', њ: 'nj', О: 'o', о: 'o', П: 'p', п: 'p', Р: 'r', р: 'r', С: 's', с: 's', Т: 't', т: 't', Ћ: 'ć', ћ: 'ć', У: 'u', у: 'u', Ф: 'f', ф: 'f', Х: 'h', х: 'h', Ц: 'c', ц: 'c', Ч: 'č', ч: 'č', Џ: 'dž', џ: 'dž', Ш: 'š', ш: 'š' } as Record<string, string>)[letter] || letter).normalize('NFD').replace(/[\u0300-\u036f]/g, '')

function validTitle(value: string) {
  const title = value.trim()
  const letters = title.match(/[\p{L}]/gu) || []
  const words = title.split(/\s+/).filter(Boolean)
  const normalized = transliterate(title)
  const repeatedNoise = /(.)\1{3,}/u.test(title)
  const keyboardNoise = /(?:asdf|qwer|zxcv|йцук|фыва|јкљч|абвг)/iu.test(normalized)
  return letters.length >= 2 && words.length <= 12 && !repeatedNoise && !keyboardNoise
}

const redariPoNedeljama = [
  ['Амбруш Огњен', 'Балоги Петер Тристан'],
  ['Бисак Давид', 'Величковић Андреј'],
  ['Ганчов Ернес', 'Грговски Михајло'],
  ['Дангубић Урош', 'Добратић Петар'],
  ['Илијевски Богдан', 'Дукић Лука'],
  ['Јанков Стефан', 'Јовић Урош'],
  ['Кајалић Вук', 'Коцић Петар'],
  ['Ени Марко', 'Милан Маринчев'],
  ['Миладиновић Марко', 'Милановић Лазар'],
  ['Петковић Филип', 'Пољак Алекса'],
  ['Рачуница Немања', 'Попов Коста'],
  ['Савић Лука', 'Савичић Софија'],
  ['Стојадиновић Ђорђе', 'Стојковић Огњен'],
  ['Цветановић Душан'],
]

export function Casopis({ subjects, context, showRedari = false, onYearChange, onExit }: CasopisProps) {
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [tests, setTests] = useState<Test[]>([])
  const [homework, setHomework] = useState<Homework[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [mode, setMode] = useState<'lesson' | 'test' | 'homework' | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [date, setDate] = useState('2026-09-30')
  const [file, setFile] = useState<File | null>(null)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [canSeeAll, setCanSeeAll] = useState(false)
  const [homeworkContent, setHomeworkContent] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [now, setNow] = useState(() => new Date())
  const [userName, setUserName] = useState('')
  const [titleSuggestion, setTitleSuggestion] = useState('')
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])

  const abbreviationSuggestions: Record<string, string> = {
    ma: 'Mat.', mat: 'Mat.', matematika: 'Matematika', fiz: 'Fiz.', fizika: 'Fizika',
    mas: 'Maš. mat.', materijali: 'Maš. mat.', s: 'Srpski', srp: 'Srp.', e: 'Eng.', eng: 'Eng.',
    oe: 'Osn. el.', elektrotehnika: 'Osn. el.', inf: 'Inf.', informatika: 'Inf.', ist: 'Ist.', istorija: 'Ist.',
    lik: 'Lik.', prak: 'Prak.', tehn: 'Teh. crt.',
  }

  function handleTitleChange(value: string) {
    setTitle(value)
    const key = value.trim().toLocaleLowerCase('sr-Latn').replace(/[.!?]+$/, '')
    const suggestion = abbreviationSuggestions[key]
    setTitleSuggestion(suggestion && !/[.!?]$/.test(value.trim()) ? suggestion : '')
  }

  useEffect(() => {
    let cancelled = false
    async function loadIdentity() {
      const { data, error } = await getSupabase().auth.getUser()
      if (cancelled) return
      if (error || !data.user) {
        window.location.assign('/auth/login')
        return
      }
      const displayName = data.user.user_metadata?.display_name
      setUserId(data.user.id)
      setUserName(typeof displayName === 'string' && displayName.trim() ? displayName.trim() : data.user.email?.split('@')[0] || 'Učenik')
    }
    void loadIdentity().catch(() => { if (!cancelled) setMessage('Nalog nije učitan. Prijavi se ponovo.') })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const redariZaNedelju = useMemo(() => {
    const monday = new Date(now)
    const day = monday.getDay()
    monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1))
    monday.setHours(0, 0, 0, 0)
    // 31.08.2026. je prva nedelja ciklusa, pa su trenutni redari Marinčev Milan i Marko Eni.
    const referentniPonedeljak = new Date('2026-08-31T00:00:00')
    const nedelja = Math.floor((monday.getTime() - referentniPonedeljak.getTime()) / (7 * 24 * 60 * 60 * 1000))
    const indeks = ((nedelja % redariPoNedeljama.length) + redariPoNedeljama.length) % redariPoNedeljama.length
    return redariPoNedeljama[indeks]
  }, [now])

  const vremeDoNovihRedara = useMemo(() => {
    const nextMonday = new Date(now)
    const day = nextMonday.getDay()
    nextMonday.setDate(nextMonday.getDate() + (day === 0 ? 1 : 8 - day))
    nextMonday.setHours(0, 0, 0, 0)
    const seconds = Math.max(0, Math.floor((nextMonday.getTime() - now.getTime()) / 1000))
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`
  }, [now])

  async function load() {
    const s = getSupabase()
    const [lessonResult, testResult, homeworkResult] = await Promise.all([
      s.from('lessons').select('id,subject,title,content,author_name,author_id,image_url,file_name,created_at').eq('program_year_id', context.programYearId).order('created_at', { ascending: false }),
      s.from('tests').select('id,subject,title,test_date,author_name,author_id,created_at').eq('program_year_id', context.programYearId).order('test_date'),
      s.from('homework').select('id,subject,title,content,due_date,author_name,author_id,created_at').eq('program_year_id', context.programYearId).order('created_at', { ascending: false }),
    ])
    if (lessonResult.error || testResult.error || homeworkResult.error) throw new Error('Zajednički sadržaj nije učitan.')
    const allLessons = await Promise.all(((lessonResult.data || []) as Lesson[]).map(async (item) => {
      if (!item.image_url) return item
      const imagePath = item.image_url
      const { data } = await s.storage.from('materials').createSignedUrl(imagePath, 3600)
      return { ...item, image_path: imagePath, image_url: data?.signedUrl ?? null }
    }))
    const allTests = (testResult.data || []) as Test[]
    const allHomework = (homeworkResult.data || []) as Homework[]
    const scores = new Map<string, LeaderboardEntry>()
    const tally = (authorName: string, kind: 'lessons' | 'tests' | 'homework') => {
      const name = authorName?.trim() || 'Učenik'
      const key = transliterate(name).replace(/\s+/g, ' ')
      const entry = scores.get(key) || { name, lessons: 0, tests: 0, homework: 0, total: 0 }
      entry[kind] += 1
      entry.total = entry.lessons * 3 + entry.homework * 2 + entry.tests
      scores.set(key, entry)
    }
    allLessons.forEach((item) => tally(item.author_name, 'lessons'))
    allTests.forEach((item) => tally(item.author_name, 'tests'))
    allHomework.forEach((item) => tally(item.author_name, 'homework'))
    setLeaderboard([...scores.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'sr')))
    const monday = new Date()
    const day = monday.getDay()
    monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1))
    monday.setHours(0, 0, 0, 0)
    const currentRedari = redariZaNedelju
    const redarNames = currentRedari.map((name) => transliterate(name))
    const normalizedUserName = transliterate(userName)
    const samePerson = (first: string, second: string) => {
      const firstParts = first.split(/\s+/).filter(Boolean)
      const secondParts = second.split(/\s+/).filter(Boolean)
      return firstParts.length > 0 && firstParts.every((part) => secondParts.includes(part)) && secondParts.every((part) => firstParts.includes(part))
    }
    const currentRedarName = redarNames.find((redarName) => samePerson(redarName, normalizedUserName))
    const currentUserIsRedar = Boolean(currentRedarName)
    const currentRedarSubmitted = [...allLessons, ...allTests, ...allHomework].some((item) => currentRedarName && samePerson(transliterate(item.author_name), normalizedUserName) && new Date((item as { created_at?: string }).created_at || 0) >= monday)
    const restrictedRedar = currentUserIsRedar && !currentRedarSubmitted
    setCanSeeAll(!restrictedRedar)
    const own = <T extends { author_id: string }>(items: T[]) => items.filter((item) => item.author_id === userId)
    // Restrikcija važi samo za redara koji nije uneo ništa; ostali korisnici vide sve.
    setLessons(restrictedRedar ? own(allLessons) : allLessons)
    setTests(restrictedRedar ? own(allTests) : allTests)
    setHomework(restrictedRedar ? own(allHomework) : allHomework)
  }
  useEffect(() => { if (userId) void load().catch((error) => setMessage(error instanceof Error ? error.message : 'Podaci nisu učitani.')) }, [userId, context.programYearId])

  useEffect(() => { setSelected(null); setMode(null) }, [context.godina])

  const inScope = <T extends { subject: string }>(item: T) => selected ? item.subject === selected : subjects.includes(item.subject)
  const visibleLessons = useMemo(() => lessons.filter(inScope), [lessons, selected, subjects])
  const visibleTests = useMemo(() => tests.filter(inScope), [tests, selected, subjects])
  const contextLabel = `${context.skola} · ${context.smer} · ${context.godina}. godina`
  const openLesson = () => { setMessage(''); setMode('lesson') }
  const openTest = () => { setMessage(''); setMode('test') }
  const openHomework = () => { setMessage(''); setMode('homework') }
  const goHome = () => { setSelected(null); setMode(null); setMessage('') }
  function reset(text: string) { setTitle(''); setTitleSuggestion(''); setContent(''); setHomeworkContent(''); setDueDate(''); setFile(null); setMode(null); setMessage(text) }

  async function saveLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validTitle(title)) { setMessage('Greška: unesi naslov sa najmanje dva slova i najviše 12 reči.'); return }
    setSaving(true)
    setMessage('')
    try {
      const s = getSupabase()
      if (!userId) throw new Error('Prijavi se ponovo da bi sačuvao/la materijal.')
      let imageUrl: string | null = null
      if (file) {
        const name = `${context.programYearId}/${userId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`
        const upload = await s.storage.from('materials').upload(name, file, { contentType: file.type || 'application/octet-stream', upsert: false })
        if (upload.error) throw new Error(`Slika nije sačuvana: ${upload.error.message}`)
        imageUrl = name
      }
      const { data: savedLesson, error } = await s.from('lessons').insert({ program_year_id: context.programYearId, subject: selected || subjects[0], title: title.trim(), content: content.trim(), image_url: imageUrl, file_name: file?.name || null }).select('id,subject,title,content,author_name,author_id,image_url').single()
      if (error) throw new Error(`Materijal nije sačuvan: ${error.message}`)
      if (!savedLesson) throw new Error('Materijal nije sačuvan: baza nije vratila dodat materijal.')
      reset('Materijal je sačuvan.')
      try {
        await load()
      } catch {
        setMessage('Materijal je sačuvan, ali lista nije osvežena. Osveži stranicu da ga prikažeš.')
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Materijal nije sačuvan.') } finally { setSaving(false) }
  }

  async function saveTest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validTitle(title)) { setMessage('Greška: unesi naslov sa najmanje dva slova i najviše 12 reči.'); return }
    setSaving(true)
    if (!userId) { setSaving(false); setMessage('Prijavi se ponovo da bi sačuvao/la kontrolni.'); return }
    const { error } = await getSupabase().from('tests').insert({ program_year_id: context.programYearId, subject: selected || subjects[0], title: title.trim(), test_date: date })
    setSaving(false)
    if (error) { setMessage(`Kontrolni nije sačuvan: ${error.message}`); return }
    reset('Kontrolni je sačuvan.')
    await load()
  }

  async function saveHomework(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validTitle(title)) { setMessage('Greška: unesi naslov sa najmanje dva slova i najviše 12 reči.'); return }
    setSaving(true)
    if (!userId) { setSaving(false); setMessage('Prijavi se ponovo da bi sačuvao/la domaći.'); return }
    const { error } = await getSupabase().from('homework').insert({ program_year_id: context.programYearId, subject: selected || subjects[0], title: title.trim(), content: homeworkContent.trim(), due_date: dueDate || null })
    setSaving(false)
    if (error) { setMessage(`Domaći nije sačuvan: ${error.message}`); return }
    reset('Domaći je sačuvan.')
    await load()
  }

  async function removeLesson(item: Lesson) {
    if (!confirm('Obrisati samo ovaj materijal?')) return
    const s = getSupabase()
    const { error } = await s.from('lessons').delete().eq('id', item.id)
    if (error) { setMessage('Materijal nije obrisan. Možeš brisati samo materijale koje si dodao/la.'); return }
    if (item.image_path) await s.storage.from('materials').remove([item.image_path])
    setLessons((items) => items.filter((current) => current.id !== item.id))
  }
  async function removeTest(item: Test) { if (!confirm('Obrisati samo ovaj kontrolni?')) return; const { error } = await getSupabase().from('tests').delete().eq('id', item.id); if (!error) setTests((items) => items.filter((x) => x.id !== item.id)) }
  async function removeHomework(item: Homework) { if (!confirm('Obrisati samo ovaj domaći?')) return; const { error } = await getSupabase().from('homework').delete().eq('id', item.id); if (!error) setHomework((items) => items.filter((x) => x.id !== item.id)) }

  if (!userId || !userName) return <main className="name-gate"><p aria-live="polite">{message || 'Učitavanje naloga…'}</p></main>

  return <><main className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark">Č</div><div><strong>Časopis</strong><span>školski planer</span></div></div><div className="school-context"><strong>{context.skola}</strong><span>{context.smer} · gen. {context.generacija}</span><div className="year-switch" role="group" aria-label="Godina">{context.godine.map((godina) => <button key={godina} type="button" className={godina === context.godina ? 'active' : ''} aria-pressed={godina === context.godina} onClick={() => onYearChange(godina)}>{godina}.</button>)}</div><button type="button" className="school-exit" onClick={onExit}>Promeni šifru</button><SignOutButton /></div><nav className="nav-list"><button className="nav-item active" onClick={goHome}>Početna <b>{tests.length}</b></button><button className="nav-item" onClick={openLesson}>+ Dodaj materijal</button><button className="nav-item" onClick={openTest}>+ Upiši kontrolni</button><button className="nav-item" onClick={openHomework}>+ Dodaj domaći</button></nav><p className="side-label">Predmeti</p>{subjects.map((subject) => <button className={`subject-mini-list ${selected === subject ? 'selected' : ''}`} key={subject} onClick={() => setSelected(subject)}>{subject}</button>)}</aside>
    <section className="content-area"><header className="topbar"><button className="home-button" onClick={goHome}>← Početna</button><strong>Časopis</strong><span>{context.godina}.</span></header><div className="content-inner"><div className="school-banner"><span>{`${context.skola} – ${context.smer} ${context.generacija}`}</span><span>{context.godina}. godina</span></div><div className="welcome-row"><div><p className="eyebrow">{contextLabel}</p><h1>{selected || 'Zajednički materijali.'}</h1><p className="intro">Skeniraj i dodaj materijal koji će svi moći da otvore.</p></div><div className="action-row"><button className="primary-action" onClick={openLesson}>+ Dodaj materijal</button><button className="secondary-action" onClick={openTest}>+ Kontrolni</button><button className="secondary-action" onClick={openHomework}>+ Domaći</button></div></div>{message && <p className="privacy-note">{message}</p>}{!selected && <section className="section-block"><div className="section-heading"><div><h2>Predmeti</h2><p className="redari-subtitle">Izaberi predmet za pregled sadržaja.</p></div><span className="top-date">Izaberi predmet</span></div><div className="subjects-grid">{subjects.map((subject, index) => <button className="subject-card" key={subject} onClick={() => setSelected(subject)}><span className="subject-icon sage">{String(index + 1).padStart(2, '0')}</span><span>{subject}</span><span>→</span></button>)}</div><div className="abbreviation-guide"><strong>Dozvoljene skraćenice:</strong> {allowedAbbreviations.join(' · ')}</div></section>}
      {!selected && <Leaderboard entries={leaderboard} currentUser={userName} />}
      {!selected && showRedari && <section className="redari-section"><div className="section-heading"><div><h2>Redari ove nedelje</h2><p className="redari-subtitle">Novi redari se upisuju svakog ponedeljka.</p></div><span className="redari-timer">{vremeDoNovihRedara}</span></div><div className="redari-grid">{redariZaNedelju.map((redar, index) => <div className="redar-card" key={redar}><span className="redar-number">{index + 1}</span><strong>{redar}</strong><small>Redar ove nedelje</small></div>)}</div></section>}
      <div className="dashboard-grid"><section className="panel"><div className="panel-heading"><h2>Beleške i materijali</h2><span>{visibleLessons.length}</span></div>{visibleLessons.length === 0 && <p className="empty-state">Još nema materijala.</p>}{visibleLessons.map((item) => <article className="lesson-card" key={item.id}><div><small>{item.subject} · {item.author_name}</small><h3>{item.title}</h3>{item.content && <p>{item.content}</p>}{item.image_url && (item.file_name?.toLowerCase().endsWith('.pdf') || (item.file_name && !/\.(?:jpe?g|png|webp|gif|avif|bmp)$/i.test(item.file_name)) ? <a className="material-file-link" href={item.image_url} target="_blank" rel="noreferrer">{item.file_name?.toLowerCase().endsWith('.pdf') ? 'Otvori PDF:' : 'Otvori fajl:'} {item.file_name || item.title}</a> : <a href={item.image_url} target="_blank" rel="noreferrer"><img className="material-image" src={item.image_url} alt={item.title} /></a>)}</div>{item.author_id === userId && <button className="delete-button" aria-label={`Obriši ${item.title}`} onClick={() => void removeLesson(item)}>×</button>}</article>)}</section><section className="panel"><div className="panel-heading"><h2>Kontrolni</h2><span>{visibleTests.length}</span></div>{visibleTests.length === 0 && <p className="empty-state">Još nema kontrolnih.</p>}{visibleTests.map((item) => <article className="test-card" key={item.id}><div><small>{item.subject} · {item.author_name}</small><h3>{item.title}</h3><p>{item.test_date}</p></div>{item.author_id === userId && <button className="delete-button" aria-label={`Obriši ${item.title}`} onClick={() => void removeTest(item)}>×</button>}</article>)}</section><section className="panel"><div className="panel-heading"><h2>Domaći zadaci</h2><span>{homework.filter(inScope).length}</span></div>{homework.filter(inScope).length === 0 && <p className="empty-state">Još nema domaćih zadataka.</p>}{homework.filter(inScope).map((item) => <article className="test-card" key={item.id}><div><small>{item.subject} · {item.author_name}</small><h3>{item.title}</h3>{item.content && <p>{item.content}</p>}{item.due_date && <p>Rok: {item.due_date}</p>}</div>{item.author_id === userId && <button className="delete-button" aria-label={`Obriši ${item.title}`} onClick={() => void removeHomework(item)}>×</button>}</article>)}</section></div></div></section>
    {mode && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMode(null) }}><div className="modal modal-card"><button className="modal-close" onClick={() => setMode(null)} aria-label="Zatvori">×</button><h2>{mode === 'lesson' ? 'Dodaj materijal' : mode === 'test' ? 'Dodaj kontrolni' : 'Dodaj domaći'}</h2><p className="modal-intro">Popuni podatke i pritisni dugme za čuvanje.</p>{message && <p className="modal-message" role="alert">{message}</p>}<form noValidate onSubmit={(event) => { void (mode === 'lesson' ? saveLesson(event) : mode === 'test' ? saveTest(event) : saveHomework(event)) }}><label>Predmet<select value={selected || subjects[0]} onChange={(event) => setSelected(event.target.value)}>{subjects.map((subject) => <option key={subject}>{subject}</option>)}</select></label><label>Naslov<input value={title} onChange={(event) => handleTitleChange(event.target.value)} aria-describedby={titleSuggestion ? 'title-suggestion' : undefined} placeholder={mode === 'lesson' ? 'Naziv lekcije' : mode === 'test' ? 'Naziv kontrolnog' : 'Naziv domaćeg'} />{titleSuggestion && <button id="title-suggestion" className="suggestion-button" type="button" onClick={() => { setTitle(titleSuggestion); setTitleSuggestion('') }}>Predlog: <strong>{titleSuggestion}</strong> — klikni da prihvatiš</button>}</label>{mode === 'lesson' && <><label>Beleška<textarea value={content} onChange={(event) => setContent(event.target.value)} rows={3} placeholder="Kratak opis..." /><div className="dropzone"><strong>{file ? `Izabrano: ${file.name}` : 'Dodaj sliku ili PDF'}</strong><label>Slika sa telefona<input type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label><label>PDF dokument<input type="file" accept=".pdf,application/pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label></div></label></>}{mode === 'test' && <label>Datum<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>}{mode === 'homework' && <><label>Opis domaćeg<textarea value={homeworkContent} onChange={(event) => setHomeworkContent(event.target.value)} rows={3} placeholder="Šta treba uraditi..." /></label><label>Rok<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label></>}<button className="primary-action full" type="submit" disabled={saving}>{saving ? 'Čuvanje...' : mode === 'homework' ? 'Dodaj domaći' : 'Dodaj'}</button></form></div></div>}
  </main>
    <style jsx>{`.material-image{display:block;width:100%;max-width:360px;max-height:220px;object-fit:cover;border-radius:12px;margin-top:12px;cursor:zoom-in}.material-file-link{display:inline-block;margin-top:12px;padding:10px 12px;border-radius:10px;background:#e8f0e9;color:#315c48;font-size:13px;font-weight:700}.modal-card{max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow-y:auto;overscroll-behavior:contain}.modal-card form button[type=submit]{position:sticky;bottom:0;z-index:2;box-shadow:0 0 0 8px #fff,0 10px 18px rgba(39,67,52,.12)}.dropzone{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:12px 14px;gap:5px}.dropzone>strong{grid-column:1/-1}.dropzone label{position:relative;display:block;margin-top:3px;padding:8px 10px;border:1px solid #c8d9cb;border-radius:8px;background:#fff;color:#315c48;text-align:center;font-size:11px;cursor:pointer}.dropzone label:focus-within{outline:2px solid #4e765b;outline-offset:2px}.dropzone input[type=file]{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;clip-path:inset(50%)}.modal-message{margin:12px 0;padding:10px 12px;border-radius:10px;background:#fff2e8;color:#7b3c1b;font-size:13px;line-height:1.5}.home-button{margin-right:auto;border:0;background:transparent;color:#60766a;font-size:12px;font-weight:700}.home-button:hover{color:#335c4a}.redari-section{margin:24px 0;background:#e8f0e9;border:1px solid #c8d9cb;border-radius:18px;padding:18px}.redari-subtitle{margin:4px 0 0;color:#5f7165;font-size:12px}.redari-timer{font-variant-numeric:tabular-nums;color:#315c48;font-size:12px;font-weight:800;background:#d5e5d8;border-radius:999px;padding:9px 12px;white-space:nowrap}.redari-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:16px}.redar-card{display:flex;flex-direction:column;gap:3px;background:#f8fbf8;border:1px solid #d7e4d9;border-radius:14px;padding:13px;color:#274334}.redar-card small{font-size:10px;color:#718276}.redar-number{color:#789581;font-size:11px;font-weight:800}.name-gate{min-height:100vh;display:grid;place-items:center;padding:24px;background:#edf3ee}.name-card{width:min(100%,420px);padding:32px;background:#fff;border:1px solid #d7e4d9;border-radius:24px;box-shadow:0 18px 45px rgba(39,67,52,.12)}.name-card .brand-mark{margin-bottom:20px}.name-card h1{margin:8px 0}.name-card p:not(.eyebrow){color:#5f7165;line-height:1.6}.name-card form{display:grid;gap:10px;margin-top:24px}.name-card label{font-weight:700;font-size:13px}.name-card input{width:100%;padding:13px 14px;border:1px solid #c8d9cb;border-radius:10px;font:inherit}.name-card small{display:block;margin-top:14px;color:#718276}.suggestion-button{border:1px solid #c8d9cb;background:#edf6ee;color:#315c48;border-radius:9px;padding:8px 10px;text-align:left;font-size:12px;cursor:pointer}.abbreviation-guide{margin-top:14px;padding:12px 14px;border-radius:10px;background:#f1f6f1;color:#5f7165;font-size:12px;line-height:1.6}.abbreviation-guide strong{color:#315c48}.suggestion-button:hover{background:#dcebdc}.redar-number{color:#789581;font-size:11px;font-weight:800}@media(max-width:560px){.redari-section{padding:14px}.redari-section .section-heading{align-items:flex-start;gap:10px;flex-direction:column}.redari-timer{align-self:stretch;text-align:center}.redari-grid{grid-template-columns:1fr}}`}</style></>
}
