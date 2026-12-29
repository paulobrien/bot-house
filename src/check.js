/** Checks a character file: node check-character.mjs file.json */
import { list, readGiven } from './print.js'
import { check } from './room/scene/measure.js'

const raw = readGiven('check-character.mjs')
const { problems, warnings, report, triangles } = check(raw)
list('Where each part is', report)
list(`Look at these ${warnings.length}`, warnings)
list(`Fix these ${problems.length}`, problems)
console.log(
  problems.length
    ? 'NOT READY'
    : `READY: ${raw.parts.length} parts, ${Math.round(triangles / 1000)} thousand triangles`,
)
process.exitCode = problems.length ? 1 : 0
