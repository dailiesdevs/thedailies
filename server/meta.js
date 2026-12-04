import { q } from './db.js'
import { APP_STORE_ID } from './applinks.js'
import { sharePreview } from './share.js'

// Link previews (iMessage, WhatsApp, Slack, X…) read <meta> tags from the page's HTML and don't
// run its JavaScript, so the server writes them into index.html for every page. An invite link
// (/?add=username) gets its own title, so a shared invite says who it's from.
const DESCRIPTION = 'One leaderboard for Wordle, Connections, Queens and every other daily you play. Paste your results and beat your friends.'

const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

async function inviter(raw) {
  const name = String(raw || '').toLowerCase()
  if (!/^[a-z0-9_]{2,20}$/.test(name)) return null // the same rule as signing up
  const { rows } = await q('SELECT username FROM users WHERE username = $1', [name])
  return rows[0]?.username ?? null
}

/** The tags for a page at `origin` (`add` is the invite's username, `s` a shared score, if any). */
export async function metaFor(origin, add, s) {
  const name = await inviter(add).catch(() => null)
  const shared = name ? await sharePreview(s).catch(() => null) : null
  const fromThem = shared && shared.from === name ? shared : null
  let title = name ? `Add @${name} on The Dailies` : 'The Dailies: beat your friends at every daily game'
  let description = name
    ? `@${name} wants to be friends on The Dailies. Tap to add them and compare scores on Wordle, Connections, Queens and more.`
    : DESCRIPTION
  if (fromThem?.kind === 'game') {
    title = `@${name} got ${fromThem.display} on ${fromThem.gameName}. Can you beat it?`
    description = `See how everyone did on ${fromThem.gameName} and take @${name} on. The Dailies is one leaderboard for every daily game.`
  } else if (fromThem?.kind === 'crown') {
    title = `@${name} is on the board at The Dailies 👑`
    description = `Wordle, Connections, Queens and more, all on one leaderboard. Tap to take @${name} on.`
  }
  const url = name ? `${origin}/?add=${name}${fromThem ? `&s=${encodeURIComponent(s)}` : ''}` : `${origin}/`
  const tags = [
    `<meta name="description" content="${escape(description)}" />`,
    '<meta property="og:site_name" content="The Dailies" />',
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:url" content="${escape(url)}" />`,
    `<meta property="og:image" content="${escape(`${origin}/og.png`)}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${escape(name ? title : 'The Dailies')}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    // Safari on iPhone: "Open" in the app (with this page, so an invite carries over) or "Get" it
    `<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}, app-argument=${escape(url)}" />`,
  ].join('\n    ')
  return { title: escape(title), tags }
}

// Website analytics (Umami, self-hosted in its own Railway project, no cookies): only when both
// are set, and only counted on the real site's addresses (data-domains), so local dev and the
// Railway fallback address never show up. The in-app pages (Mac, Windows) count too.
function analyticsTag() {
  const src = process.env.UMAMI_SRC
  const id = process.env.UMAMI_WEBSITE_ID
  if (!src || !id) return ''
  return `\n    <script defer src="${escape(src)}" data-website-id="${escape(id)}" data-domains="www.thedailies.lol,thedailies.lol" data-do-not-track="true"></script>`
}

export function withMeta(html, { title, tags }) {
  return html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`).replace('<!-- server meta -->', tags + analyticsTag())
}

// links in previews always name the www address: the bare thedailies.lol forwards to it and drops the path
const SITE = 'https://www.thedailies.lol'

export async function pageWithMeta(html, req) {
  const origin = process.env.NODE_ENV === 'production' ? SITE : `${req.get('x-forwarded-proto') || req.protocol}://${req.get('host')}`
  return withMeta(html, await metaFor(origin, req.query.add, req.query.s))
}
