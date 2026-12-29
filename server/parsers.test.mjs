// Real share texts recorded in apple/capture/fixtures/<gameId>.txt must each be recognized as
// that game. Run with: npm test (node --test server/parsers.test.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { detect, expectedDate, GAMES } from './parsers.js'

const dir = new URL('../apple/capture/fixtures/', import.meta.url)
const fixtures = fs.readdirSync(dir).filter((f) => f.endsWith('.txt'))

test('fixtures exist', () => {
  assert.ok(fixtures.length > 0)
})

for (const file of fixtures) {
  // <gameId>.txt, or <gameId>.<anything>.txt for another format of the same game
  const gameId = file.replace(/(\.[^.]+)?\.txt$/, '')
  test(`${file} is detected as ${gameId}`, () => {
    assert.ok(GAMES.some((g) => g.id === gameId), `no game with id "${gameId}"`)
    const text = fs.readFileSync(new URL(file, dir), 'utf8')
    const hit = detect(text)
    assert.ok(hit, 'not recognized by any parser')
    assert.equal(hit.game.id, gameId)
    assert.ok(Number.isFinite(hit.parsed.metric), 'metric is not a number')
  })
}

// Share formats built from each game's own share code (2026-11-11 audit), not real shares: the
// game, metric and puzzle date each must parse to. `null` means the text must not be recognized.
const SAMPLES = [
  ['👑 Queens Ultimate - Daily Mini #326\n⏱️ 00:49.08 | 💎 Brilliant\n\nhttps://www.queensultimate.com/play?ref=share', 'queensultimate', 49.08, '2026-12-03'],
  ['Queens Ultimate · Daily Mini No. 326 ⏱️ 01:02.5 | 💡 Hints: 2', 'queensultimate', 92.5, '2026-12-03'],
  ['👑 Queens Ultimate - Daily Max #326\n⏱️ 02:49.08 | 💎 Brilliant', null],
  ['👑 Queens Ultimate - 8×8 Hard\n⏱️ 02:49 | 💎 Brilliant', null],
  ['I scored 9 870 / 15 000 on timele #7 ⏱️\n🏅 Hourglass', 'timele', 9870, '2026-11-27'],
  ['Sumbreak #10 | 1:02:05 🔢', 'sumbreak', 3725, '2026-11-27'],
  ['I just solved the November 24, 2026 Mystery Mini in 1 minute and 5 seconds!', 'bonusmini', 65, '2026-11-24'],
  ['I solved the Thursday 11/27/2026 New York Times Mini Crossword in 0:42!', 'mini', 42, '2026-11-27'],
  ['Strands #997\n“Who ya gonna call?”\n💡🔵💡🔵\n🟡🔵🔵💡', 'strands', 3],
  ['nerdlegame 1764 3/6\n\n⬛🟪⬛🟩🟩🟩🟪⬛\n🟩🟪🟩🟩🟩🟩🟩⬛\n🟩🟩🟩🟩🟩🟩🟩🟩', 'nerdle', 3, '2026-11-18'],
  ['nerdlegame 1764 6/6\n\n' + '⬛🟪⬛🟩🟩🟩🟪⬛\n'.repeat(6), 'nerdle', 7, '2026-11-18'],
  ['mini nerdlegame 1764 3/6\n\n🟩🟩🟩🟩🟩🟩', null],
  ['maxi nerdlegame 1764 4/6', null],
  ['Costcodle Classic #1149 3/6\n⬆️🟥\n⬇️🟨\n✅\n\nPlay now at https://www.costcodle.com', 'costcodle', 3, '2026-11-11'],
  ['Costcodle #1149 X/6\n⬆️🟥', 'costcodle', 7, '2026-11-11'],
  ["Went full Bulk Buyer on today's Costcodle and walked out $21.40 off the mark!\n\nCostcodle Checkout #2\n1. Kirkland Olive Oil — off $3.10\n\nPlay now at https://www.costcodle.com", null],
  ['Krillion #119 🦐 365  🏮🦑🫧🐟🦑🦑🦑', 'krillion', 365, '2026-11-11'],
  ['Krillion #119 🦐 1,365  🏮🦑  https://krillion.io', 'krillion', 1365, '2026-11-11'],
  ['Krillion ∞ #12 🦐 365  🏮', null],
  ['#travle #1428 (hard mode) +2\n🟩🟩🟧\nhttps://travle.earth', 'travle', 2, '2026-11-11'],
  ['#travle #1428 (3 away)\n🟥', 'travle', 23, '2026-11-11'],
  ['#travle #1428 +0 (Perfect)', 'travle', 0, '2026-11-11'],
  ['#travle_usa #400 +1', 'travle', 1, null],
  ['Noillirk: The Daily Climb | No. 46 - 12 km\n\n🟩', 'noillirk', 12000, '2026-11-11'],
  ['Noillirk: The Daily Climb | No. 46 - 6 763m', 'noillirk', 6763, '2026-11-11'],
  ['Plain #25 — ✈️ 6.120 m\n🟢', 'plain', 6120, '2026-11-11'],
  ['Plain #26 ✈️ 4,158 m\n🟥🎯🟩🟧🟥🟧🟧\nTop 31% today\nCan you beat me? 👇\nhttps://playplain.app/c/AZEVJA', 'plain', 4158, '2026-11-12'],
  ['Plain #25 — ✈️ 6 120 m', 'plain', 6120, '2026-11-11'],
  ['Wordle 1.971 4/6\n\n🟩', 'wordle', 4, '2026-11-11'],
  ['Wordle 1 971 X/6*', 'wordle', 7, '2026-11-11'],
  ["Wordle 1'971 3/6", 'wordle', 3, '2026-11-11'],
  ['Wordle 1,971 2/6', 'wordle', 2, '2026-11-11'],
  ['#Worldle #1755 (11.11.2026) 😛/6 (93%)', 'worldle', 7, '2026-11-11'],
  ['#Worldle #1755 (11.11.2026) 2/6 (100%)', 'worldle', 2, '2026-11-11'],
  ['Pinpoint #925\n🤔 🤔 📌 ⬜ ⬜ (3/5)\nlnkd.in/pinpoint.', 'pinpoint', 3],
  ['Pinpoint #925\n🤔 🤔 🤔 🤔 🤔 (X/5)\nlnkd.in/pinpoint.', 'pinpoint', 6],
  ['Pinpoint #925 | 3 guesses\n1️⃣ | 13% match\nlnkd.in/pinpoint.', 'pinpoint', 3],
  ['www.maptap.gg November 11\n75🤗 69😁 80🥳 91🤩 88🤩\nFinal score: 812', 'maptap', 812],
  ['MapTap November 11\n🇺🇸83 🇫🇷70\nFinal score: 640\n🔥 4 day streak', 'maptap', 640],
  ['Capitals by someone\n75🤗 69😁\nFinal score: 812\nwww.maptap.gg/m/abc123', null],
  ['Fermi · No. 108\n01 ↑ 1.56×\n─────────\n1,234.5× score\n<https://fermi.gg/s/daily>', 'fermi', 1234.5, '2026-11-11'],
  ['Fermi · No. 108\n01 ↑ 1.56×\n─────────\n1.19× score · top 3%', 'fermi', 1.19, '2026-11-11'],
  ['GeoGuessr Daily · 11/11/2026 · 18,234 🥈\n🟪🟪🟪🟪🟪🟪🟪⬛⬛⬛\n3,612 pts · 1,204 km\n──────────\nNow it\'s your turn! 👇\nwww.geoguessr.com/dc/AbCd1234', 'geoguessr', 18234],
  ['GeoGuessr Daily · 2026/11/11 · 🌟 25,000 🌟\n🟨🟨🟨🟨🟨🟨🟨🟨🟨🟨 🎯', 'geoguessr', 25000, '2026-11-11'],
  ['⚾️ Immaculate Grid 1319 7/9:\nRarity: 412\n🟩🟩🟩\n🟩⬜️🟩\n🟩⬜️⬜️\nPlay at:\nhttps://www.sports-reference.com/immaculate-grid/play', 'gridmlb', 6 * 1000 + 488, '2026-11-11'],
  ['My WorldGuessr Daily Score · 11 Nov 6280 / 15000  ·  Beat 43% players worldwide 🔴🟡🟢 https://www.worldguessr.com/daily', 'worldguessr', 6280],
  ['My WorldGuessr Daily Score · Nov 11 6280 / 15000 🔴🟡🟢 https://www.worldguessr.com/daily', 'worldguessr', 6280],
  ['Daily Holes — Round #315 · ON FIRE\nBriarwood Links · E (36)\n🟩🟩\nLongest 280 yds', 'dailyholes', 0, '2026-11-11'],
  ['Poeltl #1721 | 4/8 | 00:01:23 \n\n🟩🟨⬛', 'poeltl', 4, '2026-11-11'],
  ['Poople #454 8/6\n⬜⬜⬜⬜\n\nhttps://poople.io/', 'poople', 2, '2026-11-11'],
  ['Connections\nPuzzle #1249\n🟨🟨🟨🟨\n🟩🟦🟩🟩\n🟩🟩🟩🟩\n🟦🟦🟦🟦\n🟪🟪🟪🟪', 'connections', 1, '2026-11-11'],
  ['Strands #983\n“Hello”\n💡🔵🔵🔵\n🟡🔵🔵🔵', 'strands', 1, '2026-11-11'],
  ['Eraly #27 · I travelled to 1582 AD\n▰▰▰▰▱▱▱▱▱▱ 395/700\n🟦🟨🟥\nhttps://eraly.io', 'eraly', 395, '2026-11-11'],
  ['Chainle #84 · 4,120 🔗\n🟩🟥🟨🟧🟩\nhttps://chainle.io', 'chainle', 4120, '2026-11-11'],
  ['Perceptle #117 - B (72)\n🔢 80\nhttps://perceptle.com', 'perceptle', 72, '2026-11-11'],
  ['TimeGuessr #1260 28,325/50,000\n🌎🟩🟩⬛', 'timeguessr', 28325, '2026-11-11'],
  ["I scored an average of 2417 over 10 rounds in today's EthnoGuessr! Can you beat my score of 4876 points on round 7? Play now at https://hbd.gg/play/", 'ethnoguessr', 2417],
  ['EthnoGuessr 4876 points', null],
  // reworded versions of real formats: the name, number and score are enough
  ['Wordle #1,971 — 3/6', 'wordle', 3, '2026-11-11'],
  ['Connections Puzzle #1249\n🟨🟨🟨🟨\n🟩🟩🟩🟩\n🟦🟦🟦🟦\n🟪🟪🟪🟪', 'connections', 0, '2026-11-11'],
  ['Queens No. 925 · 0:50 👑\nlnkd.in/queens', 'queens', 50],
  ['MiniSudoku #457 1:20', 'minisudoku', 80],
  ['🏀 Immaculate Grid (Women\'s) 300 4/9:', null],
  ['GeoGuessr Daily — 2026/11/11 — 18,234 🥈', 'geoguessr', 18234, '2026-11-11'],
  ['Minute Cryptic - November 11, 2026\n🟣🟣\n🏆 0 hints – 1 under the community par', 'minutecryptic', 0, '2026-11-11'],
  ['Daily Holes · Round #315\nBriar · +2 (38)', 'dailyholes', 2, '2026-11-11'],
  ['Daily Tens #919\n🏆 🏆\n🏆 🏆\n🏆 ❌\n🏆 🏆\n🏆 ❌', 'dailytens', 8, '2026-11-11'],
  ['Size It Up: Geography\n#40\n\nScore: 262/500', null],
  ['Size It Up\n#99\n\nScore: 262/500\n\nUnlimited', null],
  ['Plain · No. 30\n✈️ Flew 5 478m today', 'plain', 5478, '2026-11-16'],
  ['Plain #73 ✈️ 6,214 m\n🎯🟩🟨🟧🟥🟩🟨\nTop 12% today · 🔥 3-day streak\nCan you beat me? 👇\nhttps://jetish.com/c/AB12CD', 'plain', 6214, '2026-12-29'],
  ['Bandle #1595 1/6\n🟩⬜⬜⬜⬜⬜\nGefunden: 12/14 (85.7%)\n#Bandle ', 'bandle', 1, '2026-12-29'],
  ['Bandle #1595 x/6\n🟥🟥🟨🟥⬛🟥\nFound: 11/14 (78.6%)\n#Bandle ', 'bandle', 7, '2026-12-29'],
  ['Bandle #1595 4/5\n⬛🟥🟨🟩⬜', 'bandle', 4, '2026-12-29'],
  ['#Bandle is so fun', null],
  // 2026-12-29 audit of every game against its live share code
  ['Wordle 2.019 X/6*\n\n🟧🟦⬛⬛⬛', 'wordle', 7, '2026-12-29'],
  ['Connections\nPuzzle #1297\n🟨🟨🟨🟨\n🟩🟪🟩🟩\n🟩🟪🟩🟩\n🟩🟦🟩🟩\n🟩🟪🟩🟩', 'connections', 5, '2026-12-29'],
  ['Strands #1031\n“Ring in the new”\n💡🔵🔵🟡\n🔵🔵', 'strands', 1, '2026-12-29'],
  ['https://www.nytimes.com/badges/games/mini.html?d=2026-12-29&t=42&c=abc&smid=na-share', 'mini', 42, '2026-12-29'],
  ['https://www.nytimes.com/shared/v1/midi-xwd.html?d=2026-12-29&t=142&c=abc', null],
  ['Tango #813 | 1:12 and flawless 🌗\nlnkd.in/tango.', 'tango', 72, '2026-12-29'],
  ['Zip #652\n0:13 🏁\nWith 1 backtrack 🛑', 'zip', 13, '2026-12-29'],
  ['Queens #1.001 | 0:50 👑', 'queens', 50, '2027-01-26'],
  ['Queens #1\u202F001 | 0:50 👑', 'queens', 50, '2027-01-26'],
  ['Poople #502 9/6 (2 hints)\n⬜⬜⬜⬜\n🟫🟫🟫🟫\n\nhttps://poople.io/', 'poople', 5, '2026-12-29'],
  ['Poople #502 7/6\n⬜⬜⬜⬜', 'poople', 1, '2026-12-29'],
  ['Minute Cryptic - 29 December, 2026\n"Clue" (5)\n🟣🟣🟣\n🏁 Early solver! Just 1,234 people so far – I solved it with 0 hints.', 'minutecryptic', 0, '2026-12-29'],
  ['Minute Cryptic - 20 December, 2026\n"Clue" (5)\n🟣\nI scored: 2 under par', null],
  ['Noillirk 🎈 The Daily Climb · No. 94 · 6,763m\n🏆 #3 on the leaderboard\n\nClimb today\'s prompts: https://playdaily.org/noillirk', 'noillirk', 6763, '2026-12-29'],
  ['Noillirk 🎈 Endless · 5,000m\n🏆 #3 on the leaderboard', null],
  ['Perceptle #171 - C (60)\n🧩 40  ⚖️ 70  🍕 50  🎵 60  💍 80\nhttps://perceptle.com', 'perceptle', 60, '2027-01-04'],
  ['Size It Up\n#142\n\nScore: 262/500\n\n🟥🟥🟥⬜⬜ 64', 'sizeitup', 262, '2026-12-29'],
  ['Size It Up\n#120\n\nScore: 262/500', 'sizeitup', 262, '2026-12-07'],
  ['Size It Up: What If?\n#20\n\nScore: 262/500', null],
  ['👑 Queens Ultimate - Mini Diario #352\n⏱️ 00:49.08 | 💡 Pistas: 1\n\n¿Puedes superar mi tiempo?\nqueensultimate.com/es/', 'queensultimate', 64.08, '2026-12-29'],
  ['👑 Queens Ultimate - Tägliches Mini Nr. 352\n⏱️ 00:49.08 | 💡 Tipps: 2', 'queensultimate', 79.08, '2026-12-29'],
  ['👑 Queens Ultimate - Mini Diário nº 352\n⏱️ 00:49.08 | 💎 Brilhante', 'queensultimate', 49.08, '2026-12-29'],
  ['👑 Queens Ultimate - Max Diario #352\n⏱️ 03:49.08 | 💎 Brillante', null],
  ['Krillion 🎬 #12 🦐\n365\n\n🏮🦑\n\nhttps://krillion.io/movies?game=12', null],
  ['🏈 Immaculate Grid: Bonus Grid Powered by @FOXSportsPR: 7/9\nRarity: 300', null],
  ['I became a Costcodle Executive Member on Checkout #49 with a total off of $1.23!', null],
  ['Poeltl #1769 | 5/8 | 00:02:03  | 👤3', 'poeltl', 5, '2026-12-29'],
  ['Daily Holes — Celebrity Course Challenge\nPine Ridge · E (36)', null],
  ['EthnoGuessr Classic, 11 November\nAverage 1,133 over 10 rounds\n🟨🟧🟥⬛\nhttps://hbd.gg/play/?utm_source=share&utm_medium=copy', 'ethnoguessr', 1133],
  ['EthnoGuessr Countries, 11 November\nAverage 3,402 over 10 rounds\n🟨', null],
  ['I scored an average of 900 in today\'s EthnoGuessr countries! Can you beat it?', null],
  ['GeoGuessr Daily · 2026. 11. 11. · 18,234 🥈\n🟪🟪⬛\n3,612 pts · 1,204 km', 'geoguessr', 18234, '2026-11-11'],
  ['GeoGuessr Daily · 11. 11. 2026 · 18 234 🥈\n🟪🟪⬛\n3 612 pts', 'geoguessr', 18234, '2026-11-11'],
  ['<https://maptap.gg> November 11\n75🤗 69😁 80🥳 91🤩 88🤩\nFinal score: 812', 'maptap', 812],
  ['🌎 Nov 11, 2026 🌍\n🔥 5 | Avg. Guesses: 9.1\n🟧🟥🟩 = 6\n\nhttps://globle-game.com\n#globle', 'globle', 6, '2026-11-11'],
  ['#travle_practice +1\n✅🟧', null],
  ['TimeGuessr #1260 — 50,000/50,000\n\n1️⃣ 🏆10,000 · 📅 0y · 🌍 12m', 'timeguessr', 50000, '2026-11-11'],
  ['Mein WorldGuessr-Tagesergebnis · 29. Dez.\n6280 / 15000\nhttps://www.worldguessr.com/daily', 'worldguessr', 6280],
  ['Noillirk 🎈 The Daily Climb · No. 51 · 12 km', 'noillirk', 12000, '2026-11-16'],
  ['Noillirk 🎈 The Classic Climb · 1,048m', null],
  ['Chainle Unlimited · 4,120 🔗', null],
  ['TimeGuessr 28,325/50,000', null],
]

for (const [text, gameId, metric, date] of SAMPLES) {
  test(`sample: ${text.split('\n')[0].slice(0, 50)}`, () => {
    const hit = detect(text)
    if (gameId === null) return assert.equal(hit, null)
    assert.ok(hit, 'not recognized')
    assert.equal(hit.game.id, gameId)
    assert.equal(hit.parsed.metric, metric)
    if (date !== undefined) assert.equal(expectedDate(hit.game, hit.parsed), date)
  })
}
