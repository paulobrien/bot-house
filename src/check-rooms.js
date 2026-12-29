/** Checks a rooms file: node check-rooms.mjs file.json */
import { list, readGiven } from './print.js'
import { readHome } from './room/scene/home.js'
import { floorPlan } from './room/scene/plan.js'

const { home, problems, notes } = readHome(readGiven('check-rooms.mjs'))
// Everything in a plan has been checked by now, and it is laid out in lines.
for (const room of home?.rooms ?? []) console.log(`${floorPlan(room)}\n`)
list(`Look at these ${notes.length}`, notes)
list(`Fix these ${problems.length}`, problems)
console.log(home ? 'READY' : 'NOT READY')
process.exitCode = home ? 0 : 1
