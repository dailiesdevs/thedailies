// Direct links to this week's NYT bonus puzzles, so Play opens the puzzle itself rather than the
// Bonus Puzzles hub. NYT drops a new set every Wednesday and lists it at
// /svc/games/bonus/week/v1/<drop date>.json: each puzzle's game, variant and web_url
// ("/games/bonus/wordle-in-one/standard/2026-11-25-15"). A game's `bonus: { game, variant? }` in
// parsers.js says which puzzle it is. Lists are cached per week; when NYT can't be reached the
// hub for that week is the link, as before.
const NYT = 'https://www.nytimes.com'
const OK_FOR = 6 * 3600 * 1000 // a week's list rarely changes once it's out
const RETRY_AFTER = 10 * 60 * 1000
const cache = new Map() // drop date -> { at, puzzles | null, pending }

// The Wednesday on or before a YYYY-MM-DD day
export function dropDate(today) {
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() - 3 + 7) % 7))
  return d.toISOString().slice(0, 10)
}

async function load(drop) {
  try {
    const res = await fetch(`${NYT}/svc/games/bonus/week/v1/${drop}.json`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (The Dailies)' },
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const puzzles = data?.bonus_puzzles_week?.puzzles
    if (!Array.isArray(puzzles)) throw new Error('no puzzles')
    return puzzles
  } catch (e) {
    console.warn(`bonus puzzles for ${drop}: ${e.message}`)
    return null
  }
}

function week(drop) {
  const hit = cache.get(drop)
  if (hit && (hit.pending || Date.now() - hit.at < (hit.puzzles ? OK_FOR : RETRY_AFTER))) return hit
  const entry = { at: Date.now(), puzzles: hit?.puzzles ?? null, pending: null }
  entry.pending = load(drop).then((puzzles) => {
    entry.puzzles = puzzles ?? entry.puzzles
    entry.at = Date.now()
    entry.pending = null
  })
  cache.set(drop, entry)
  return entry
}

/** This week's links for the bonus games (by game id), waiting up to `wait` ms for NYT. */
export async function bonusLinks(games, today, wait = 1500) {
  const drop = dropDate(today)
  const entry = week(drop)
  if (entry.pending && !entry.puzzles) {
    await Promise.race([entry.pending, new Promise((r) => setTimeout(r, wait))])
  }
  const links = {}
  for (const g of games) {
    if (!g.bonus) continue
    const p = entry.puzzles?.find((x) => x.game === g.bonus.game && (!g.bonus.variant || x.variant === g.bonus.variant))
    links[g.id] = p?.web_url ? new URL(p.web_url, NYT).href : `${NYT}/games/bonus/hub/${drop}`
  }
  return links
}
