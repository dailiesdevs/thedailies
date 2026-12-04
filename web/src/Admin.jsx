import { useEffect, useState } from 'react'
import { api } from './api.js'

// Admins only (the server checks too): hiding a category or a game, each game's scoring values, the game
// suggestions, and deleting a user's account.
export default function Admin() {
  return (
    <div className="admin">
      <StatsAdmin />
      <SpotlightAdmin />
      <CategoriesAdmin />
      <ScoringEditor />
      <SuggestionsAdmin />
      <UsersAdmin />
    </div>
  )
}

// How The Dailies is doing, from our own tables (server/stats.js): players, sign-ups, games,
// retention, where scores come from. Days are US Eastern.
const SOURCE_NAMES = {
  web: 'Website', iphone: 'iPhone', ipad: 'iPad', mac: 'Mac app', share: 'iPhone share sheet',
  windows: 'Windows app', app: 'Apple app (before 1.7.2)', before: 'Before tracking',
}
function StatsAdmin() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    setError(null)
    api.get(`/admin/stats?days=${days}`).then(setData).catch((err) => setError(err.message))
  }, [days])
  const t = data?.totals
  const sourceTotal = (data?.sources ?? []).reduce((n, s) => n + s.n, 0)
  const autoTotal = (data?.sources ?? []).reduce((n, s) => n + s.auto, 0)
  const pct = (x) => `${Math.round(x * 100)}%`
  return (
    <div className="card stats">
      <div className="statshead">
        <h3 className="sectiontitle">📈 Stats</h3>
        <div className="statsrange" role="group" aria-label="Range">
          {[7, 30, 90].map((d) => (
            <button key={d} className={`scopechip${days === d ? ' active' : ''}`} aria-pressed={days === d} onClick={() => setDays(d)}>
              {d} days
            </button>
          ))}
        </div>
      </div>
      {error && <div className="flash err">{error}</div>}
      {!data && !error && <div className="hint">loading…</div>}
      {data && (
        <>
          <div className="stattiles">
            <Tile label="Played today" value={t.dau} />
            <Tile label="Played this week" value={t.wau} />
            <Tile label="Played this month" value={t.mau} />
            <Tile label="Accounts" value={t.users} />
            <Tile label="Scores this week" value={t.scores7} />
            <Tile label="Scores per player this week" value={t.wau ? (t.scores7 / t.wau).toFixed(1) : '–'} />
            <Tile label="Get notifications" value={t.push} />
            <Tile label="Confirmed emails" value={t.emails} />
          </div>

          <h4 className="spothead">Players per day</h4>
          <Bars series={data.series} field="players" unit="player" />
          <h4 className="spothead">Sign-ups per day</h4>
          <Bars series={data.series} field="signups" unit="sign-up" />

          <h4 className="spothead">Games this week</h4>
          <p className="hint small">Scores in the last 7 days, and the change from the 7 days before.</p>
          {data.games.length === 0 ? <p className="hint small">No scores in the last two weeks.</p> : (
            <table className="statstable">
              <thead><tr><th>Game</th><th>Scores</th><th>Players</th><th>vs last week</th></tr></thead>
              <tbody>
                {data.games.map((g) => {
                  const change = g.before ? (g.scores - g.before) / g.before : null
                  return (
                    <tr key={g.id}>
                      <td>{g.emoji} {g.name}</td>
                      <td>{g.scores}</td>
                      <td>{g.players}</td>
                      <td className={change == null ? 'muted' : change >= 0 ? 'up' : 'down'}>
                        {change == null ? (g.scores ? 'new' : '–') : `${change >= 0 ? '▲' : '▼'} ${pct(Math.abs(change))}`}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}

          <h4 className="spothead">Do new players come back?</h4>
          <p className="hint small">Each row is the people who joined that week (weeks start Monday; weeks nobody joined are left out); each column the share of them who played that many weeks later (week 0 is the week they joined).</p>
          <div className="retentionwrap">
            <table className="statstable retention">
              <thead><tr><th>Joined</th><th>People</th>{[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <th key={k}>Wk {k}</th>)}</tr></thead>
              <tbody>
                {data.retention.filter((r) => r.size > 0).map((r) => (
                  <tr key={r.week}>
                    <td>{new Date(`${r.week}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                    <td>{r.size}</td>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
                      const v = r.weeks[k]
                      return (
                        <td key={k} className="cell" style={v != null ? { background: `rgba(107, 85, 199, ${0.06 + v * 0.44})` } : undefined}
                          title={v != null ? `${Math.round(v * r.size)} of ${r.size} played in week ${k}` : undefined}>
                          {v == null ? '' : pct(v)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4 className="spothead">Where scores come from</h4>
          <p className="hint small">Last {days} days. {sourceTotal ? `${pct(autoTotal / sourceTotal)} saved themselves in the app (auto-save).` : ''}</p>
          <ul className="sourcelist">
            {data.sources.map((s) => (
              <li key={s.source}>
                <span>{SOURCE_NAMES[s.source] ?? s.source}</span>
                <span className="sourcebar"><span style={{ width: pct(s.n / sourceTotal) }} /></span>
                <span className="num">{s.n} · {pct(s.n / sourceTotal)}</span>
              </li>
            ))}
            {data.sources.length === 0 && <li className="hint small">No scores in this range.</li>}
          </ul>

          <h4 className="spothead">Friends</h4>
          <div className="stattiles">
            <Tile label={`Friend requests (${days} days)`} value={data.social.requests} />
            <Tile label="…of them accepted" value={data.social.accepted} />
            <Tile label={`Kudos (${days} days)`} value={data.social.kudos} />
            <Tile label="On the global board" value={t.global} />
          </div>
        </>
      )}
    </div>
  )
}

function Tile({ label, value }) {
  return (
    <div className="stattile">
      <div className="statvalue">{value}</div>
      <div className="statlabel">{label}</div>
    </div>
  )
}

// One series of daily bars; hover (or tap) a bar for its day and value.
function Bars({ series, field, unit }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...series.map((d) => d[field]))
  const total = series.reduce((n, d) => n + d[field], 0)
  const label = (d) => `${new Date(`${d.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}: ${d[field]} ${unit}${d[field] === 1 ? '' : 's'}`
  const shown = hover != null ? series[hover] : null
  return (
    <div className="bars">
      <div className="barsnote">{shown ? label(shown) : `Peak ${max} · ${total} in all`}</div>
      <div className="barsplot" onMouseLeave={() => setHover(null)} role="img" aria-label={`${unit}s per day, peak ${max}`}>
        {series.map((d, i) => (
          <div key={d.date} className={`barslot${hover === i ? ' on' : ''}`} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} title={label(d)}>
            <div className="bar" style={{ height: `${(d[field] / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="barsaxis">
        <span>{series[0] && new Date(`${series[0].date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
        <span>Today</span>
      </div>
    </div>
  )
}

// The New and Trending groups at the top of Today: tap a game to put it in or take it out. A group
// with no games doesn't show. New can end by itself on a day; Trending shows each game's scores in
// the last 7 days to help pick.
function SpotlightAdmin() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)
  const [until, setUntil] = useState('') // the end day for games put in New from here on
  const load = () => api.get('/admin/spotlight').then(setData).catch((err) => setError(err.message))
  useEffect(() => {
    load()
  }, [])

  const save = async (key, path, body) => {
    setBusy(key)
    setError(null)
    try {
      await api.put(path, body)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }
  const games = (data?.games ?? []).filter((g) => !g.hidden)
  const byPlays = [...games].sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name))
  const shortDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const chip = (g, on, key, onClick, extra) => (
    <button
      key={g.id}
      className={`admingame spotchip${on ? ' picked' : ''}`}
      aria-pressed={on}
      onClick={onClick}
      disabled={busy === key}
    >
      {g.emoji} {g.name}
      {extra && <span className="offtag">{extra}</span>}
    </button>
  )

  return (
    <div className="card">
      <h3 className="sectiontitle">✨ New and 🔥 Trending</h3>
      <p className="hint small">
        Tap a game to put it in the group at the top of everyone’s Today, or tap again to take it out. It stays in
        its own category too, and a group with nothing in it doesn’t show. Bonus puzzles only show on their day.
      </p>
      {error && <div className="flash err">{error}</div>}
      {!data && !error && <div className="hint">loading…</div>}
      {data && (
        <>
          <h4 className="spothead">✨ New</h4>
          <label className="hint small spotuntil">
            Games you add leave New by themselves on{' '}
            <input type="date" value={until} min={data.today} onChange={(e) => setUntil(e.target.value)} />{' '}
            {until ? <button className="linkbtn" onClick={() => setUntil('')}>never mind</button> : '(blank: until you take them out)'}
          </label>
          <div className="admingames">
            {games.map((g) => chip(g, g.isNew, `new:${g.id}`,
              () => save(`new:${g.id}`, `/admin/games/${g.id}/new`, { on: !g.isNew, until: until || null }),
              g.isNew && g.newUntil ? `until ${shortDay(g.newUntil)}` : null))}
          </div>
          <h4 className="spothead">🔥 Trending</h4>
          <p className="hint small">Most played this week first.</p>
          <div className="admingames">
            {byPlays.map((g) => chip(g, g.trending, `hot:${g.id}`,
              () => save(`hot:${g.id}`, `/admin/games/${g.id}/trending`, { on: !g.trending }),
              `${g.plays} score${g.plays === 1 ? '' : 's'} · ${g.players} player${g.players === 1 ? '' : 's'}`))}
          </div>
        </>
      )}
    </div>
  )
}

// Hide a whole category or a single game (it leaves Today and stops counting toward any score) or
// bring it back. Scores aren't deleted, so showing it again restores its boards and points.
function CategoriesAdmin() {
  const [list, setList] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)
  const load = () => api.get('/admin/categories').then((d) => setList(d.categories)).catch((err) => setError(err.message))
  useEffect(() => {
    load()
  }, [])

  // kind is 'categories' or 'games'
  const toggle = async (kind, item) => {
    setBusy(item.id)
    setError(null)
    try {
      await api.put(`/admin/${kind}/${item.id}`, { hidden: !item.hidden })
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="card">
      <h3 className="sectiontitle">🗂️ Categories and games</h3>
      <p className="hint small">
        Hide a whole category, or tap a game to hide just that one. Hidden games leave Today, can’t be scored, and
        drop out of every board, crown, feed and stat. Nobody’s scores are deleted: showing it again brings them back.
      </p>
      {error && <div className="flash err">{error}</div>}
      {!list && !error && <div className="hint">loading…</div>}
      {list && (
        <ul className="admincats">
          {list.map((c) => (
            <li key={c.id} className={c.hidden ? 'hidden' : undefined}>
              <div className="what">
                <div>
                  <b>{c.emoji} {c.name}</b>
                  {c.hidden && <span className="hiddentag">Hidden</span>}
                </div>
                {c.changed?.by && c.changed.by !== 'setup' && (
                  <div className="sub">{c.hidden ? 'Hidden' : 'Shown'} by {c.changed.by} · {when(c.changed.at)}</div>
                )}
              </div>
              <button
                className={`btn small${c.hidden ? '' : ' ghost'}`}
                onClick={() => toggle('categories', c)}
                disabled={busy === c.id}
              >
                {c.hidden ? 'Show' : 'Hide'}
              </button>
              <div className="admingames">
                {c.games.map((g) => (
                  <button
                    key={g.id}
                    className={`admingame${g.hidden ? ' off' : ''}`}
                    aria-pressed={!g.hidden}
                    onClick={() => toggle('games', g)}
                    disabled={busy === g.id}
                    title={
                      (g.hidden ? `Hidden${g.changed?.by ? ` by ${g.changed.by} · ${when(g.changed.at)}` : ''}. Tap to show` : 'Tap to hide') +
                      (c.hidden ? ` (the whole ${c.name} category is hidden too)` : '')
                    }
                  >
                    {g.emoji} {g.name}
                    {g.hidden && <span className="offtag">Hidden</span>}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const when = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'never'

// Look an account up first, then type its name to delete it and everything it has (the same as
// Delete account on its own You tab). It can't be undone, so the lookup says what goes with it.
function UsersAdmin() {
  const [name, setName] = useState('')
  const [user, setUser] = useState(null)
  const [confirm, setConfirm] = useState('')
  const [flash, setFlash] = useState(null)
  const [busy, setBusy] = useState(false)
  const [temp, setTemp] = useState(null) // { username, password } just handed out

  const lookUp = async (e) => {
    e.preventDefault()
    setFlash(null)
    setUser(null)
    setTemp(null)
    setConfirm('')
    try {
      setUser(await api.get(`/admin/users/${encodeURIComponent(name.trim().replace(/^@/, ''))}`))
    } catch (err) {
      setFlash({ kind: 'err', msg: err.message })
    }
  }

  const remove = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const d = await api.del(`/admin/users/${encodeURIComponent(user.username)}`, { confirm })
      setFlash({ kind: 'ok', msg: `Deleted @${d.username} and everything tied to the account.` })
      setUser(null)
      setName('')
      setConfirm('')
    } catch (err) {
      setFlash({ kind: 'err', msg: err.message })
    } finally {
      setBusy(false)
    }
  }

  // for someone locked out who wrote to support: check it's really them first
  const resetPassword = async () => {
    if (!confirm(`Give @${user.username} a temporary password? This signs them out everywhere.`)) return
    setFlash(null)
    try {
      const d = await api.post(`/admin/users/${encodeURIComponent(user.username)}/reset-password`)
      setTemp({ username: d.username, password: d.password })
    } catch (err) {
      setFlash({ kind: 'err', msg: err.message })
    }
  }

  return (
    <div className="card">
      <h3 className="sectiontitle">🧹 Users</h3>
      <p className="hint small">
        Look someone up by username to reset their password or delete their account. Deleting removes their scores,
        friendships, kudos, suggestions and devices for good.
      </p>
      <form className="adminfind" onSubmit={lookUp}>
        <input className="input" placeholder="username" value={name} onChange={(e) => setName(e.target.value)} aria-label="Username to look up" />
        <button className="btn" disabled={!name.trim()}>Look up</button>
      </form>
      {flash && <div className={`flash ${flash.kind}`} style={{ marginTop: 10 }}>{flash.msg}</div>}
      {user && (
        <div className="adminuser">
          <div className="who">
            <div className="avatar">{user.username[0]}</div>
            <div>
              <b>@{user.username}</b>
              <div className="sub">Joined {when(user.createdAt)} · last score {when(user.lastScoreAt)}</div>
            </div>
          </div>
          <ul className="adminfacts">
            <li><b>{user.scores}</b> scores</li>
            <li><b>{user.friends.length}</b> friends{user.friends.length ? `: ${user.friends.join(', ')}` : ''}</li>
            {user.pending.length > 0 && <li><b>{user.pending.length}</b> pending: {user.pending.join(', ')}</li>}
            <li><b>{user.kudos}</b> kudos given or received</li>
            <li><b>{user.suggestions}</b> game suggestions</li>
            <li><b>{user.devices}</b> signed-in app devices</li>
            <li>{user.email ? <>Email <b>{user.email}</b> (they can use Forgot password)</> : 'No email on the account'}</li>
            {user.mustChangePassword && <li>Still on a temporary password</li>}
          </ul>
          {!user.admin && (
            <div className="adminreset">
              <button className="btn small" onClick={resetPassword}>Reset password</button>
              {temp && temp.username === user.username && (
                <div className="flash ok">
                  Temporary password for @{temp.username}: <code className="temppass">{temp.password}</code>
                  <br />
                  Send it to them. It's shown only now; they'll be asked to choose their own after signing in.
                </div>
              )}
            </div>
          )}
          {user.admin ? (
            <p className="hint">Admins can't be deleted here.</p>
          ) : (
            <form className="adminfind" onSubmit={remove}>
              <input
                className="input"
                placeholder={`type ${user.username} to confirm`}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                aria-label={`Type ${user.username} to confirm`}
              />
              <button className="btn danger" disabled={busy || confirm.trim().toLowerCase() !== user.username}>
                {busy ? 'Deleting…' : 'Delete for good'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}

// Same curve as server/points.js, so the preview matches what a score would get.
function pointsFor(r, metric) {
  const span = r.zero - r.perfect
  const u = (metric - r.perfect) / span
  if (!Number.isFinite(u)) return null
  if (u <= 0) return 100
  if (u >= 1) return 0
  const a = (r.par - r.perfect) / span
  return Math.round(u <= a ? 100 - 50 * (u / a) ** 1.5 : 50 * (1 - ((u - a) / (1 - a)) ** 1.5))
}

// times are typed as m:ss, everything else as plain numbers
const isTime = (g) => g.metricLabel === 'time'
const show = (g, v) => (isTime(g) ? `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}` : String(v))
function read(g, text) {
  const t = String(text).trim()
  if (isTime(g)) {
    const m = t.match(/^(\d+):(\d{1,2})$/)
    if (m) return Number(m[1]) * 60 + Number(m[2])
  }
  return t === '' ? NaN : Number(t.replace(/,/g, ''))
}

function ScoringEditor() {
  const [games, setGames] = useState(null)
  const [categories, setCategories] = useState([])
  const [error, setError] = useState(null)
  const load = () =>
    api
      .get('/admin/scoring')
      .then((d) => {
        setGames(d.games)
        setCategories(d.categories ?? [])
      })
      .catch((err) => setError(err.message))
  useEffect(() => {
    load()
  }, [])

  return (
    <div className="card">
      <h3 className="sectiontitle">⚙️ Scoring</h3>
      <p className="hint small">
        Each score is worth 0 to 100: <b>perfect</b> or better is 100, <b>par</b> is 50, <b>zero</b> or worse is 0.
        Changes only apply to scores posted after you save; earlier scores keep their points. Times are m:ss.
      </p>
      {error && <div className="flash err">{error}</div>}
      {!games && !error && <div className="hint">loading…</div>}
      {games &&
        categories.map((c) => (
          <section key={c.id} className="admingroup">
            <h4>{c.emoji} {c.name}{c.hidden && <span className="hint"> · hidden</span>}</h4>
            {games.filter((g) => g.category === c.id).map((g) => (
              <ScoringRow key={g.id} game={g} onSaved={load} />
            ))}
          </section>
        ))}
    </div>
  )
}

function ScoringRow({ game, onSaved }) {
  const [form, setForm] = useState({ perfect: show(game, game.perfect), par: show(game, game.par), zero: show(game, game.zero) })
  const [tryText, setTryText] = useState('')
  const [msg, setMsg] = useState(null)
  const values = { perfect: read(game, form.perfect), par: read(game, form.par), zero: read(game, form.zero) }
  const changed = values.perfect !== game.perfect || values.par !== game.par || values.zero !== game.zero
  const tryValue = read(game, tryText)
  const tryPoints = tryText && Number.isFinite(tryValue) ? pointsFor(values, tryValue) : null

  const save = async () => {
    setMsg(null)
    try {
      await api.put(`/admin/scoring/${game.id}`, values)
      setMsg({ kind: 'ok', text: 'Saved. New scores use these values.' })
      onSaved()
    } catch (err) {
      setMsg({ kind: 'err', text: err.message })
    }
  }
  const reset = async () => {
    setMsg(null)
    await api.del(`/admin/scoring/${game.id}`)
    setForm({ perfect: show(game, game.defaults.perfect), par: show(game, game.defaults.par), zero: show(game, game.defaults.zero) })
    setMsg({ kind: 'ok', text: 'Back to the default values.' })
    onSaved()
  }

  const field = (key, label) => (
    <label className="adminfield">
      <span>{label}</span>
      <input
        className="input"
        inputMode={isTime(game) ? 'text' : 'decimal'}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
      />
    </label>
  )

  return (
    <div className="adminrow">
      <div className="adminname">
        <b>{game.emoji} {game.name}</b>
        <span className="sub">
          {game.metricLabel}, {game.better} is better{game.failAt != null ? ` · ${show(game, game.failAt)}+ is a fail` : ''}
        </span>
        {game.custom && game.edited && (
          <span className="sub">changed by {game.edited.by} · default {show(game, game.defaults.perfect)} / {show(game, game.defaults.par)} / {show(game, game.defaults.zero)}</span>
        )}
      </div>
      <div className="adminfields">
        {field('perfect', 'Perfect (100)')}
        {field('par', 'Par (50)')}
        {field('zero', 'Zero (0)')}
        <label className="adminfield">
          <span>Try a result</span>
          <input className="input" value={tryText} placeholder={isTime(game) ? '1:05' : ''} onChange={(e) => setTryText(e.target.value)} />
        </label>
        <span className="trypoints" aria-live="polite">{tryPoints != null ? `${tryPoints} pts` : ''}</span>
      </div>
      <div className="adminactions">
        <button className="btn small" disabled={!changed} onClick={save}>Save</button>
        {game.custom && <button className="linklike" onClick={reset}>Reset to default</button>}
        {msg && <span className={`flash inline ${msg.kind}`}>{msg.text}</span>}
      </div>
    </div>
  )
}

function SuggestionsAdmin() {
  const [list, setList] = useState(null)
  const [error, setError] = useState(null)
  const [confirming, setConfirming] = useState(null)
  const load = () =>
    api.get('/admin/suggestions').then((d) => setList(d.suggestions)).catch((err) => setError(err.message))
  useEffect(() => {
    load()
  }, [])

  const setStatus = async (s, status) => {
    await api.patch(`/admin/suggestions/${s.id}`, { status })
    load()
  }
  const remove = async (s) => {
    setConfirming(null)
    await api.del(`/admin/suggestions/${s.id}`)
    load()
  }

  return (
    <div className="card">
      <h3 className="sectiontitle">💡 Game suggestions</h3>
      <p className="hint small">Everyone's suggestions, most votes first. Added ones show “Added ✓” to players.</p>
      {error && <div className="flash err">{error}</div>}
      {list?.length === 0 && <p className="hint">No suggestions yet.</p>}
      {list?.length > 0 && (
        <ul className="suggestlist">
          {list.map((s) => (
            <li key={s.id} className={s.status === 'added' ? 'added' : undefined}>
              <span className="votecount" title="Votes">▲ {s.votes}</span>
              <div className="what">
                <div>
                  {s.url ? <a href={s.url} target="_blank" rel="noreferrer nofollow">{s.name}</a> : <b>{s.name}</b>}
                  <span className="sub"> · {s.by}</span>
                  {s.status === 'added' && <span className="addedtag">Added ✓</span>}
                </div>
                {s.note && <div className="sub">{s.note}</div>}
              </div>
              <div className="adminactions">
                {s.status === 'added' ? (
                  <button className="btn small ghost" onClick={() => setStatus(s, 'open')}>Reopen</button>
                ) : (
                  <button className="btn small" onClick={() => setStatus(s, 'added')}>Mark added</button>
                )}
                {confirming === s.id ? (
                  <button className="btn small danger" onClick={() => remove(s)}>Delete for good?</button>
                ) : (
                  <button className="btn small ghost" onClick={() => setConfirming(s.id)}>Remove</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
