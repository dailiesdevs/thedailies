import { q } from './db.js'
import { gameById } from './parsers.js'
import { todayISO } from './util.js'

// Admin › Stats: how The Dailies is doing, from our own tables (no outside analytics). Days are US
// Eastern (the server's fallback day), so a score counts on the day it was posted there; a
// player's "active" day is any day they posted a score.
const TZ = 'America/New_York'
const day = (col) => `(${col} AT TIME ZONE '${TZ}')::date`
const iso = (d) => (typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10))

function addDays(isoDay, n) {
  const d = new Date(`${isoDay}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
// the Monday on or before a day
const weekOf = (isoDay) => addDays(isoDay, -((new Date(`${isoDay}T12:00:00Z`).getUTCDay() + 6) % 7))

// Where a score came from: newer apps say so in X-Dailies-Client; older ones are told apart by how
// they sign in (a device token is an Apple app) and the user agent (the Windows app's).
export function clientOf(req) {
  const said = String(req.get('X-Dailies-Client') || '').toLowerCase()
  if (['iphone', 'ipad', 'mac', 'share'].includes(said)) return said
  const ua = req.get('User-Agent') || ''
  if (/TheDailiesApp\/[^ ]* \(Windows\)/.test(ua)) return 'windows'
  if (/^Bearer dly_/.test(req.get('Authorization') || '')) return 'app'
  if (/TheDailiesApp\//.test(ua)) return 'mac'
  return 'web'
}

export async function buildStats(days = 30) {
  const today = todayISO(TZ)
  const from = addDays(today, -(days - 1))
  const weekAgo = addDays(today, -6)
  const twoWeeksAgo = addDays(today, -13)

  const [daily, signups, totals, games, cohorts, activity, sources, social] = await Promise.all([
    q(
      `SELECT ${day('created_at')} AS d, COUNT(DISTINCT user_id)::int AS players, COUNT(*)::int AS scores
       FROM submissions WHERE ${day('created_at')} >= $1 GROUP BY 1`,
      [from]
    ),
    q(`SELECT ${day('created_at')} AS d, COUNT(*)::int AS n FROM users WHERE ${day('created_at')} >= $1 GROUP BY 1`, [from]),
    q(
      `SELECT
         (SELECT COUNT(*)::int FROM users) AS users,
         (SELECT COUNT(*)::int FROM users WHERE email_verified_at IS NOT NULL) AS emails,
         (SELECT COUNT(DISTINCT user_id)::int FROM submissions WHERE ${day('created_at')} = $1) AS dau,
         (SELECT COUNT(DISTINCT user_id)::int FROM submissions WHERE ${day('created_at')} >= $2) AS wau,
         (SELECT COUNT(DISTINCT user_id)::int FROM submissions WHERE ${day('created_at')} >= $3) AS mau,
         (SELECT COUNT(*)::int FROM submissions WHERE ${day('created_at')} >= $2) AS scores7,
         (SELECT COUNT(DISTINCT user_id)::int FROM push_devices) AS push,
         (SELECT COUNT(*)::int FROM global_members) AS global`,
      [today, weekAgo, addDays(today, -29)]
    ),
    q(
      `SELECT game_id,
         COUNT(*) FILTER (WHERE ${day('created_at')} >= $1)::int AS scores,
         COUNT(DISTINCT user_id) FILTER (WHERE ${day('created_at')} >= $1)::int AS players,
         COUNT(*) FILTER (WHERE ${day('created_at')} < $1)::int AS before
       FROM submissions WHERE ${day('created_at')} >= $2 GROUP BY game_id`,
      [weekAgo, twoWeeksAgo]
    ),
    q(`SELECT id, ${day('created_at')} AS d FROM users WHERE ${day('created_at')} >= $1`, [addDays(weekOf(today), -7 * 7)]),
    q(
      `SELECT DISTINCT user_id, ${day('created_at')} AS d FROM submissions WHERE ${day('created_at')} >= $1`,
      [addDays(weekOf(today), -7 * 7)]
    ),
    q(
      `SELECT COALESCE(source, 'before') AS source, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE auto)::int AS auto
       FROM submissions WHERE ${day('created_at')} >= $1 GROUP BY 1`,
      [from]
    ),
    q(
      `SELECT
         (SELECT COUNT(*)::int FROM friendships WHERE ${day('created_at')} >= $1) AS requests,
         (SELECT COUNT(*)::int FROM friendships WHERE status = 'accepted' AND ${day('created_at')} >= $1) AS accepted,
         (SELECT COUNT(*)::int FROM day_kudos WHERE ${day('created_at')} >= $1) AS kudos`,
      [from]
    ),
  ])

  const byDay = Object.fromEntries(daily.rows.map((r) => [iso(r.d), r]))
  const signupsByDay = Object.fromEntries(signups.rows.map((r) => [iso(r.d), r.n]))
  const series = []
  for (let d = from; d <= today; d = addDays(d, 1)) {
    series.push({ date: d, players: byDay[d]?.players ?? 0, scores: byDay[d]?.scores ?? 0, signups: signupsByDay[d] ?? 0 })
  }

  // Weekly retention: each of the last 8 sign-up weeks, and the share of it that scored in each
  // week after (week 0 is the week they joined)
  const activeWeeks = new Map() // user id -> Set of week starts
  for (const r of activity.rows) {
    const w = weekOf(iso(r.d))
    if (!activeWeeks.has(r.user_id)) activeWeeks.set(r.user_id, new Set())
    activeWeeks.get(r.user_id).add(w)
  }
  const thisWeek = weekOf(today)
  const retention = []
  for (let i = 7; i >= 0; i--) {
    const week = addDays(thisWeek, -7 * i)
    const members = cohorts.rows.filter((u) => weekOf(iso(u.d)) === week).map((u) => u.id)
    const weeks = []
    for (let k = 0; k <= i; k++) {
      const w = addDays(week, 7 * k)
      weeks.push(members.length ? members.filter((id) => activeWeeks.get(id)?.has(w)).length / members.length : null)
    }
    retention.push({ week, size: members.length, weeks })
  }

  return {
    today, days,
    totals: totals.rows[0],
    series,
    games: games.rows
      .map((r) => ({ id: r.game_id, name: gameById[r.game_id]?.name ?? r.game_id, emoji: gameById[r.game_id]?.emoji ?? '', ...r }))
      .sort((a, b) => b.scores - a.scores || b.before - a.before),
    retention,
    sources: sources.rows.sort((a, b) => b.n - a.n),
    social: social.rows[0],
  }
}
