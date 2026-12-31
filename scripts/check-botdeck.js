// Checks that BotDeck's copy of the room is the same as the one here. Git gives a folder's
// contents one hash, so two folders with the same hash are the same in every file.
import { execFileSync } from 'node:child_process'
import { setTimeout } from 'node:timers/promises'

const COPY = 'src/modules/room/muse-room'
const here = execFileSync('git', ['rev-parse', 'HEAD:src/room'], { encoding: 'utf8' }).trim()

const token = process.env.GH_TOKEN
async function look() {
  const reply = await fetch(
    `https://api.github.com/repos/paulobrien/bot-deck/git/trees/${encodeURIComponent(`main:${COPY}`)}`,
    { headers: { 'User-Agent': 'muse-room', ...(token && { Authorization: `Bearer ${token}` }) } },
  )
  if (!reply.ok) throw new Error(`GitHub answered ${reply.status} for BotDeck's copy.`)
  return (await reply.json()).sha
}

// The room is pushed here first, so just after that BotDeck cannot have it yet.
const until = Date.now() + (Number(process.env.WAIT_MINUTES) || 0) * 60_000
let there = await look()
while (here !== there && Date.now() < until) {
  await setTimeout(60_000)
  there = await look()
}

if (here === there) {
  console.log('BotDeck has the same room.')
} else {
  console.error(
    `BotDeck has a different room. In BotDeck, run "npm run room:update", test it and push.\nHere:  ${here}\nThere: ${there}`,
  )
  process.exitCode = 1
}
