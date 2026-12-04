import { useEffect, useRef, useState } from 'react'
import { inApp } from './native.js'
import { track } from './track.js'

// New players' first minutes on the website, after onboarding research (short tours finish far more
// often than long ones; never block the product; the first real win matters most; ask for friends
// after that win, not before):
// - Welcome: three short pages for an account made in the last two days, once per browser, skip
//   any time. It ends on "Play your first game", which closes it onto the Start here card.
// - FirstScore: the moment a player's first score ever saves (`first` from POST /submissions):
//   their score and points, then friends, since the board means more with someone to beat.

const WELCOME_KEY = (username) => `dailies.welcome.${username}`

/** Shares my invite link: the share sheet on phones, else copied. 'shared' | 'copied' | 'failed' */
export async function shareInvite(username, text = 'Play the daily games with me on The Dailies, the leaderboard for Wordle, Connections and more:') {
  const link = `${import.meta.env.PROD ? 'https://www.thedailies.lol' : window.location.origin}/?add=${username}`
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text, url: link })
      return 'shared'
    } catch (err) {
      if (err.name === 'AbortError') return 'shared'
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${link}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export function welcomeSeen(username) {
  try {
    return localStorage.getItem(WELCOME_KEY(username)) === 'seen'
  } catch {
    return true // no storage: don't risk showing it every visit
  }
}

function markSeen(username) {
  try {
    localStorage.setItem(WELCOME_KEY(username), 'seen')
  } catch {
    // storage unavailable
  }
}

const PAGES = [
  {
    art: <div className="welcome-tiles" aria-hidden="true">{['🟩', '🟪', '👑', '🗺️', '🧵', '🏁'].map((e) => <span key={e}>{e}</span>)}</div>,
    title: 'All your daily games',
    text: 'Wordle, Connections, Queens, geography games and more, on one leaderboard with your friends.',
  },
  {
    art: (
      <div className="welcome-steps" aria-hidden="true">
        <span className="welcome-step">▶ Play</span>
        <span className="welcome-arrow">→</span>
        <span className="welcome-step">⤴ Share</span>
        <span className="welcome-arrow">→</span>
        <span className="welcome-step paste">📋 Paste</span>
      </div>
    ),
    title: 'Play, then paste',
    text: inApp
      ? 'Play any game here. When you finish, tap the game’s Share or Copy button, then press Paste. Your score lands on the board.'
      : 'Tap Play on any game. When you finish, tap the game’s Share or Copy button, come back and press Paste. Your score lands on the board.',
  },
  {
    art: (
      <div className="welcome-crown" aria-hidden="true">
        <span className="welcome-crownicon">👑</span>
        <span className="welcome-row"><b>maya</b><span>186 pts</span></span>
        <span className="welcome-row me"><b>you</b><span>174 pts</span></span>
      </div>
    ),
    title: 'Beat your friends',
    text: 'Every score earns up to 100 points. The most points across the day takes the crown.',
  },
]

export function Welcome({ username, starter, onDone, onPlay, onFriends }) {
  const [page, setPage] = useState(0)
  const primary = useRef(null)
  useEffect(() => {
    primary.current?.focus()
  }, [page])
  const close = (how) => {
    markSeen(username)
    track(`Welcome: ${how}`)
    onDone()
  }
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close('skip')
      if (e.key === 'ArrowRight') setPage((p) => Math.min(PAGES.length - 1, p + 1))
      if (e.key === 'ArrowLeft') setPage((p) => Math.max(0, p - 1))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })
  const last = page === PAGES.length - 1
  const p = PAGES[page]
  return (
    <div className="welcome-backdrop" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="card welcome">
        <button className="welcome-skip" onClick={() => close('skip')} style={{ visibility: last ? 'hidden' : 'visible' }}>
          Skip
        </button>
        <div className="welcome-art" key={page}>{p.art}</div>
        <h2 id="welcome-title">{p.title}</h2>
        <p>{p.text}</p>
        <div className="welcome-dots" aria-label={`Page ${page + 1} of ${PAGES.length}`}>
          {PAGES.map((_, i) => (
            <button key={i} className={i === page ? 'on' : ''} aria-label={`Page ${i + 1}`} onClick={() => setPage(i)} />
          ))}
        </div>
        <button
          ref={primary}
          className="btn welcome-next"
          onClick={(e) => {
            if (!last) return setPage(page + 1)
            close('play')
            if (starter) onPlay(starter, e)
          }}
        >
          {last ? (starter ? `Play ${starter.name}` : 'Start playing') : 'Next'}
        </button>
        {last && (
          <button className="linklike welcome-friends" onClick={() => { close('friends'); onFriends() }}>
            Add friends first
          </button>
        )}
      </div>
    </div>
  )
}

// A little burst of game squares, CSS only; none with Reduce Motion (styles.css)
const BITS = ['🟩', '🟨', '🟪', '🟦', '⭐', '👑', '🟩', '🟨', '🟪', '⭐', '🟦', '🟩']

export function FirstScore({ score, username, onClose }) {
  const [copied, setCopied] = useState(false)
  const keep = useRef(null)
  useEffect(() => {
    keep.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const link = `${import.meta.env.PROD ? 'https://www.thedailies.lol' : window.location.origin}/?add=${username}`
  const invite = async () => {
    track('First score: invite')
    const how = await shareInvite(username, `I just put my ${score.gameName} on The Dailies. Add me and let’s see who wins today:`)
    setCopied(how === 'copied' ? true : how === 'failed' ? null : false)
  }

  return (
    <div className="welcome-backdrop" role="dialog" aria-modal="true" aria-labelledby="first-title">
      <div className="card welcome firstscore">
        <div className="confetti" aria-hidden="true">
          {BITS.map((b, i) => <span key={i} style={{ '--i': i }}>{b}</span>)}
        </div>
        <div className="firstscore-emoji" aria-hidden="true">{score.emoji}</div>
        <h2 id="first-title">Your first score is in!</h2>
        <div className="firstscore-score">
          <b>{score.gameName} {score.display}</b>
          {score.points != null && <span className="firstscore-points">+{score.points} pts</span>}
        </div>
        <p>You’re on today’s board. Play more games to go for the crown 👑, and bring friends so there’s someone to beat.</p>
        <button className="btn welcome-next" onClick={invite}>
          {copied ? 'Invite link copied ✓' : 'Invite friends'}
        </button>
        {copied === null && <p className="hint small">Copy your link from the Friends tab: {link}</p>}
        <button ref={keep} className="linklike welcome-friends" onClick={onClose}>Keep playing</button>
      </div>
    </div>
  )
}
