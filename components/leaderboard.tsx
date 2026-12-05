export type LeaderboardEntry = { name: string; lessons: number; tests: number; homework: number; total: number }

export function Leaderboard({ entries, currentUser }: { entries: LeaderboardEntry[]; currentUser: string }) {
  const top = entries.slice(0, 10)
  return (
    <section className="leaderboard-section" aria-labelledby="leaderboard-title">
      <div className="section-heading">
        <div>
          <h2 id="leaderboard-title">Leaderboard</h2>
          <p className="redari-subtitle">Najaktivniji učenici po broju dodatih materijala, kontrolnih i domaćih.</p>
        </div>
        <span className="top-date">Top {top.length || 0}</span>
      </div>
      {top.length === 0 ? (
        <p className="empty-state">Još niko nije ništa dodao. Budi prvi!</p>
      ) : (
        <ol className="leaderboard-list">
          {top.map((entry, index) => {
            const isMe = entry.name.trim().toLowerCase() === currentUser.trim().toLowerCase()
            return (
              <li key={entry.name} className={`leaderboard-row ${index < 3 ? `podium-${index + 1}` : ''} ${isMe ? 'is-me' : ''}`}>
                <span className="leaderboard-rank" aria-label={`Mesto ${index + 1}`}>{index + 1}</span>
                <div className="leaderboard-name">
                  <strong>{entry.name}{isMe && <em> (ti)</em>}</strong>
                  <small>{entry.lessons} materijala · {entry.tests} kontrolnih · {entry.homework} domaćih</small>
                </div>
                <span className="leaderboard-score">{entry.total}<small>poena</small></span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
