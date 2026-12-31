import { WALLS } from './decor.js'
import usual from './homes/usual.json' with { type: 'json' }
import { halves, hits, jutOf, layoutOf, overlap, turnBy } from './plan.js'
import {
  DOOR,
  EITHER,
  FLOORS,
  HIGH,
  KINDS,
  PAPERS,
  PATTERNS,
  PICTURES,
  SHAPES,
  WOODS,
  hasColour,
  hasWood,
  isFlat,
} from './things.js'

// Reads a file of rooms. It is plain data, and nothing in it is ever run. As for a character, every
// problem says what to change, because whoever wrote it may not be able to see the result.

export const HOME_FORMAT = 'botdeck-home/1'
export const HOME_LIMITS = {
  bytes: 50_000,
  rooms: 8,
  size: [2, 7],
  levels: [-1, 3],
  things: 60,
  parts: 40,
  partsInRoom: 300,
  windows: 4,
}
/** More than this is no help to whoever has to put it right. */
const MOST_PROBLEMS = 30

const RAD = Math.PI / 180
const isColour = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v)
const isName = (v) =>
  typeof v === 'string' && v.trim() !== '' && /^[\p{L}\p{M}\p{N} .,!?&+'’#/:()_-]{1,40}$/u.test(v)
const NAMED = '1 to 40 letters, numbers, spaces or simple punctuation'
const round = (v) => Math.round(v * 100) / 100
/** Something from the file, short enough to repeat in a message. */
const text = (v) => {
  const said = JSON.stringify(v) ?? 'nothing'
  return said.length > 40 ? `${said.slice(0, 40)}…` : said
}

/**
 * The room that everyone starts with, as a file. `decor` is what its owner has chosen from `DECOR`.
 */
export function usualHome({ walls = 'sage', rug = 'rings', poster = 'sunset', pet = 'cat' } = {}) {
  const file = structuredClone(usual)
  const [room] = file.rooms
  room.walls.colour = WALLS[walls] ?? WALLS.sage
  room.things = room.things.filter(({ is }) => is !== 'cat' || pet !== 'none')
  for (const thing of room.things) {
    if (thing.is === 'cat' && pet === 'dog') Object.assign(thing, { is: 'dog', turn: 50 })
    if (thing.is === 'rug') thing.pattern = rug
    if (thing.is === 'picture') thing.pattern = poster
  }
  return file
}

/**
 * Reads a file of rooms. `home` is null if there is anything in `problems`. `notes` are worth a
 * look, but nothing is wrong.
 */
export function readHome(file) {
  const problems = []
  const notes = []
  const bad = (problem) => void (problems.length < MOST_PROBLEMS && problems.push(problem))
  const note = (line) => void (notes.length < MOST_PROBLEMS && notes.push(line))
  const refused = () => ({ home: null, problems, notes })
  if (!isObject(file) || file.format !== HOME_FORMAT) {
    bad(`The file has to start with "format": "${HOME_FORMAT}".`)
    return refused()
  }
  let letters
  try {
    letters = JSON.stringify(file).length
  } catch {
    // Lists inside lists, thousands deep
    letters = Infinity
  }
  if (letters > HOME_LIMITS.bytes) {
    bad(`The file is too long. The most is ${HOME_LIMITS.bytes} letters, without spaces.`)
    return refused()
  }
  only(file, ['format', 'rooms'], 'the file', bad)
  const given = Array.isArray(file.rooms) ? file.rooms : []
  if (given.length < 1 || given.length > HOME_LIMITS.rooms) {
    bad(`"rooms" has to be a list of 1 to ${HOME_LIMITS.rooms} rooms.`)
    return refused()
  }
  const rooms = given.map((room, i) => readRoom(room, i, bad))
  const names = rooms.map(({ name }) => name)
  for (const [i, name] of names.entries())
    if (names.indexOf(name) !== i) bad(`Two rooms are called "${name}". Give each its own name.`)
  // What could be read is checked as well, so that everything can be put right in one go.
  for (const room of rooms) {
    if (problems.length >= MOST_PROBLEMS) return refused()
    for (const thing of room.things) {
      const { is, to } = thing
      if (to === undefined) continue
      const other = rooms.find(({ name }) => name === to && name !== room.name)
      const [one, goes] = is === 'stairs' ? ['stairs', 'the stairs go'] : ['a door', 'a door goes']
      if (!other) {
        bad(`${room.name}: ${goes} to "${to}", which is not another room here.`)
        continue
      }
      if (!other.things.some((there) => there.to === room.name && there.is === is))
        bad(`${other.name}: needs ${one} back to "${room.name}".`)
      const up = other.level - room.level
      if (is === 'door' && up)
        bad(
          `${room.name}: a door goes to "${to}", which is on another level. Use stairs, or give both the same "level".`,
        )
      if (is !== 'stairs') continue
      // Once for the two of them, from the lower one
      if (Math.abs(up) !== 1 && (up > 0 || (!up && rooms.indexOf(room) < rooms.indexOf(other))))
        bad(
          `${room.name}: the stairs go to "${to}", which has to be one level up or down. ${
            room.level < HOME_LIMITS.levels[1]
              ? `If that is upstairs, give "${to}" "level": ${room.level + 1}.`
              : `No room can be higher, so if that is upstairs, give "${room.name}" "level": ${room.level - 1}.`
          }`,
        )
      // Going down is a hole in the floor with a rail round it.
      if (up < 0) Object.assign(thing, { down: true, size: [...thing.size.slice(0, 2), 0.8] })
    }
    check(room, bad, note, () => problems.length >= MOST_PROBLEMS)
  }
  const reached = new Set([names[0]])
  for (const name of reached)
    for (const { to } of rooms.find((room) => room.name === name)?.things ?? [])
      if (to !== undefined) reached.add(to)
  for (const name of names)
    if (!reached.has(name)) bad(`${name}: no door or stairs lead here from "${names[0]}".`)
  if (problems.length) return refused()

  const uses = new Set(rooms.flatMap((room) => [...layoutOf(room).uses.keys()]))
  if (!uses.has('desk') && !uses.has('work'))
    bad(
      'It has nowhere to work. Add a desk, an armchair, a sofa or a chair with room in front of it to one of the rooms.',
    )
  else if (!uses.has('desk')) note('There is no desk, so it works in a chair or on a sofa.')
  if (!uses.has('sleep'))
    note('There is no bed that it can get into, so it naps or works at night.')
  // One place to eat is enough for a home.
  if (!uses.has('eat'))
    for (const room of rooms) {
      const { hungry } = layoutOf(room)
      const [best] = WHY_HUNGRY.flatMap((why) => hungry.filter((one) => one.why === why))
      if (best) note(`${room.name}: ${sayHungry(best)}`)
    }
  return problems.length ? refused() : { home: { rooms }, problems, notes }
}

/** Says which settings there are none of, so that a slip in a name is not just ignored. */
function only(object, names, what, bad) {
  for (const key of Object.keys(object).slice(0, 100))
    if (!names.includes(key))
      bad(`${what} has ${text(key)}, which it cannot. It can have: ${names.join(', ')}.`)
}

/** What each kind of thing can have, beside what they all can. */
const settingsOf = (is) => {
  const { can = {}, wall, small, hangs, own } = KINDS[is]
  return [
    'is',
    'id',
    'at',
    ...(wall ? ['wall'] : ['turn']),
    ...(hangs ? ['wall'] : []),
    ...(small ? ['on'] : []),
    ...Object.keys(can),
    ...(own ? ['parts'] : []),
    ...(hasColour(is) ? ['colour'] : []),
    ...(hasWood(is) ? ['wood'] : []),
    ...({
      rug: ['pattern', 'square'],
      picture: ['pattern'],
      bed: ['sheets'],
      'bunk-bed': ['sheets'],
      cot: ['sheets'],
      cat: ['second'],
      dog: ['second'],
      fireplace: ['lit'],
      stairs: ['to'],
      table: ['round'],
      counter: ['sink'],
      window: ['curtains', 'blind'],
      door: ['to', 'open'],
    }[is] ?? []),
  ]
}

function readRoom(file, index, bad) {
  const name = isName(file?.name) ? file.name.trim() : `Room ${index + 1}`
  const say = (problem) => bad(`${name}: ${problem}`)
  const room = { name, level: 0, size: [6, 6], things: [] }
  if (!isObject(file)) {
    say('has to be an object.')
    return room
  }
  if (!isName(file.name)) say(`needs a "name" of ${NAMED}.`)
  only(file, ['name', 'level', 'size', 'walls', 'floor', 'things'], name, bad)
  const tint = (value, usual, what) => {
    if (value === undefined) return usual
    if (isColour(value)) return value.toLowerCase()
    say(`${what} has to be a colour such as "#a9bfae", not ${text(value)}.`)
    return usual
  }
  const flag = (value, what) => {
    if (value !== undefined && typeof value !== 'boolean') say(`${what} has to be true or false.`)
    return value === true
  }
  const choice = (value, choices, usual, what) => {
    if (value === undefined || choices.includes(value)) return value ?? usual
    say(`${what} has to be one of ${choices.join(', ')}, not ${text(value)}.`)
    return usual
  }
  if (file.size !== undefined) {
    const { size } = file
    const [least, most] = HOME_LIMITS.size
    if (
      Array.isArray(size) &&
      size.length === 2 &&
      size.every((n) => isNumber(n) && n >= least && n <= most)
    )
      room.size = [...size]
    else say(`"size" has to be [wide, deep], each from ${least} to ${most} metres.`)
  }
  if (file.level !== undefined) {
    const [least, most] = HOME_LIMITS.levels
    if (Number.isInteger(file.level) && file.level >= least && file.level <= most)
      room.level = file.level
    else
      say(
        `"level" has to be a whole number from ${least} to ${most}. The ground floor is 0, and upstairs is 1.`,
      )
  }
  const part = (key, names) => {
    if (file[key] === undefined) return {}
    if (!isObject(file[key])) {
      say(`"${key}" has to be an object with ${names.join(' and ')}.`)
      return {}
    }
    only(file[key], names, `${name}: "${key}"`, bad)
    return file[key]
  }
  const walls = part('walls', ['colour', 'left', 'pattern', 'second', 'only'])
  const back = tint(walls.colour, WALLS.sage, '"colour" of the walls')
  room.walls = {
    back,
    left: tint(walls.left, back, '"left" of the walls'),
    pattern: choice(walls.pattern, PAPERS, 'plain', '"pattern" of the walls'),
    second: tint(walls.second, null, '"second" of the walls'),
    only: choice(walls.only, ['back', 'left'], null, '"only" of the walls'),
  }
  if (room.walls.pattern === 'plain' && (walls.second !== undefined || walls.only !== undefined))
    say('"second" and "only" of the walls are for a "pattern", which it has none of.')
  const floor = part('floor', ['kind', 'colour'])
  room.floor = {
    kind: choice(floor.kind, FLOORS, 'boards', '"kind" of the floor'),
    colour: tint(floor.colour, null, '"colour" of the floor'),
  }

  const things = Array.isArray(file.things) ? file.things : []
  if (!Array.isArray(file.things)) say('needs "things", a list of what is in it.')
  if (things.length > HOME_LIMITS.things)
    say(`has ${things.length} things. The most is ${HOME_LIMITS.things}.`)
  const ids = new Map()
  let parts = 0
  for (const [i, it] of things.slice(0, HOME_LIMITS.things).entries()) {
    if (!isObject(it) || typeof it.is !== 'string' || !Object.hasOwn(KINDS, it.is)) {
      say(`thing ${i + 1} has "is": ${text(it?.is)}. Choose from ${Object.keys(KINDS).join(', ')}.`)
      continue
    }
    const kind = KINDS[it.is]
    if (it.id !== undefined && !isName(it.id)) say(`"id" of thing ${i + 1} has to be ${NAMED}.`)
    const id = isName(it.id) ? it.id : it.is
    const who = `the ${id}`
    only(it, settingsOf(it.is), `${name}: ${who}`, bad)
    const size = [...kind.size]
    for (const [k, side] of ['wide', 'deep', 'high'].entries()) {
      const [least, most] = kind.can?.[side] ?? []
      if (it[side] === undefined || least === undefined) continue
      if (!isNumber(it[side]) || it[side] < least || it[side] > most)
        say(`"${side}" of ${who} has to be from ${least} to ${most}, not ${text(it[side])}.`)
      else size[k] = it[side]
    }
    if (it.round === true && it.is === 'table') {
      if (it.deep !== undefined) say(`${who} is round, so give it "wide" and not "deep".`)
      size[1] = size[0]
    }
    if (it.is === 'rug' && it.deep === undefined) size[1] = size[0]
    const thing = { is: it.is, id, size, turn: 0 }
    if (it.turn !== undefined && !kind.wall) {
      if (isNumber(it.turn) && Math.abs(it.turn) <= 360) thing.turn = it.turn
      else say(`"turn" of ${who} has to be from -360 to 360 degrees.`)
    }
    if (hasColour(it.is)) thing.colour = tint(it.colour, null, `"colour" of ${who}`)
    if (!hasWood(it.is)) thing.wood = undefined
    else if (it.wood === undefined || WOODS.includes(it.wood) || isColour(it.wood))
      thing.wood = it.wood
    else say(`"wood" of ${who} has to be ${WOODS.join(', ')} or a colour, not ${text(it.wood)}.`)
    if (thing.colour && thing.wood && EITHER.includes(it.is))
      say(`"colour" of ${who} paints all of its wood, so leave out "colour" or "wood".`)
    switch (it.is) {
      case 'rug':
        thing.pattern = choice(
          it.pattern,
          PATTERNS,
          thing.colour ? 'plain' : 'rings',
          `"pattern" of ${who}`,
        )
        if (thing.colour && thing.pattern !== 'plain')
          say(`"colour" of ${who} is only for the "plain" pattern.`)
        thing.square = flag(it.square, `"square" of ${who}`)
        break
      case 'picture':
        thing.pattern = choice(
          it.pattern,
          PICTURES,
          thing.colour ? 'plain' : 'sunset',
          `"pattern" of ${who}`,
        )
        if (thing.colour && !['plain', 'blocks'].includes(thing.pattern))
          say(`"colour" of ${who} is only for the "plain" and "blocks" patterns.`)
        break
      case 'cat':
      case 'dog':
        thing.second = tint(it.second, null, `"second" of ${who}`)
        break
      case 'fireplace':
        thing.lit = it.lit === undefined || flag(it.lit, `"lit" of ${who}`)
        break
      case 'bed':
      case 'bunk-bed':
      case 'cot':
        thing.sheets = tint(it.sheets, null, `"sheets" of ${who}`)
        break
      case 'table':
        thing.round = flag(it.round, `"round" of ${who}`)
        break
      case 'counter':
        thing.sink = flag(it.sink, `"sink" of ${who}`)
        break
      case 'window':
        for (const [what, usual, given] of [
          ['blind', '#efe6d3', it.blind ?? false],
          // A window with a blind has no curtains unless it says so.
          ['curtains', '#e8d6b4', it.curtains ?? !it.blind],
        ])
          thing[what] =
            given === false
              ? null
              : tint(given === true ? undefined : given, usual, `"${what}" of ${who}`)
        break
      case 'door':
        thing.open = flag(it.open, `"open" of ${who}`)
        if (thing.open && thing.colour)
          say(`${who} is open, so there is no door for a "colour". Its frame is "wood".`)
      // falls through
      case 'stairs':
        if (isName(it.to)) thing.to = it.to.trim()
        else if (it.to !== undefined) say(`"to" of ${who} has to be the name of a room.`)
        break
      case 'made':
        thing.parts = readParts(it.parts, say, who, { tint, flag, bad, name })
        parts += thing.parts.length
    }
    if (it.is === 'made' && (it.wall === undefined || !thing.parts.length)) measureParts(thing)
    if (!place(thing, it, room, ids, say, who)) continue
    ids.set(id, ids.has(id) ? 'several' : thing)
    room.things.push(thing)
  }
  if (parts > HOME_LIMITS.partsInRoom)
    say(
      `its "made" things have ${parts} parts in all. The most is ${HOME_LIMITS.partsInRoom}. Leave out the smallest.`,
    )
  return room
}

/** Works out where a thing is, with the middle of the room as nothing. Says if it cannot. */
function place(thing, it, room, ids, say, who) {
  const kind = KINDS[thing.is]
  const [w, d] = room.size
  const spot = Array.isArray(it.at) && it.at.length === 2 && it.at.every(isNumber) ? it.at : null
  if (it.at !== undefined && !spot) return say(`"at" of ${who} has to be two numbers.`)
  if (it.on !== undefined) {
    if (!kind.small) return
    const base = ids.get(it.on)
    if (!base) return say(`${who} is on ${text(it.on)}, which has to come before it in the list.`)
    if (base === 'several')
      return say(`${who} is on ${text(it.on)}, but there are several. Give each its own "id".`)
    const { top } = KINDS[base.is]
    if (!top) return say(`nothing can stand on the ${base.id}.`)
    if (it.wall !== undefined) return say(`${who} cannot be both on something and on a wall.`)
    const [dx, dz] = spot ?? [0, 0]
    const over = base.round
      ? Math.hypot(dx, dz) > base.size[0] / 2
      : Math.abs(dx) > base.size[0] / 2 || Math.abs(dz) > base.size[1] / 2
    if (over)
      return say(`${who} is over the edge of the ${base.id}. "at" is measured from its middle.`)
    // The middle of a shelf is a little way out from the wall.
    const [x, z] = turnBy([dx, dz + (base.is === 'shelf' ? 0.11 : 0)], base.angle)
    base.holds = true
    return Object.assign(thing, {
      on: base,
      x: base.x + x,
      z: base.z + z,
      y: base.y + (top === 'high' ? base.size[2] : top),
      angle: base.angle + thing.turn * RAD,
    })
  }
  if (!spot) return say(`${who} needs "at", as two numbers.`)
  if (!kind.wall && it.wall === undefined)
    return Object.assign(thing, {
      x: spot[0] - w / 2,
      z: spot[1] - d / 2,
      y: 0,
      angle: thing.turn * RAD,
    })
  if (it.wall !== 'back' && it.wall !== 'left')
    return say(`${who} needs "wall", which is "back" or "left".`)
  if (thing.turn) return say(`${who} is on a wall, so it cannot have "turn".`)
  const [along, up] = thing.is === 'door' ? [spot[0], DOOR.high / 2] : spot
  if (thing.is === 'tv') thing.size = [thing.size[0], 0.06, thing.size[0] * 0.56]
  if (thing.is === 'made' && thing.parts.length) hangParts(thing, up)
  return Object.assign(thing, {
    wall: it.wall,
    along,
    y: up,
    ...(it.wall === 'back'
      ? { x: along - w / 2, z: -d / 2, angle: 0 }
      : { x: -w / 2, z: along - d / 2, angle: 90 * RAD }),
  })
}

function readParts(parts, say, who, { tint, flag, bad, name }) {
  if (!Array.isArray(parts) || !parts.length || parts.length > HOME_LIMITS.parts) {
    say(`${who} needs "parts", a list of 1 to ${HOME_LIMITS.parts} shapes.`)
    return []
  }
  const three = (v, most) =>
    Array.isArray(v) && v.length === 3 && v.every((n) => isNumber(n) && Math.abs(n) <= most)
  const good = []
  for (const [i, part] of parts.entries()) {
    const what = `part ${i + 1} of ${who}`
    if (!isObject(part) || !SHAPES.includes(part.shape)) {
      say(`${what} needs a "shape": ${SHAPES.join(', ')}.`)
      continue
    }
    only(part, ['shape', 'size', 'at', 'turn', 'colour', 'glows', 'shiny'], `${name}: ${what}`, bad)
    if (!three(part.size, 3) || part.size.some((n) => n < 0.005))
      say(`${what} needs "size" as [wide, high, deep], each from 0.005 to 3.`)
    else if (part.at !== undefined && !three(part.at, 3))
      say(`"at" of ${what} has to be [to the right, up, forwards], each from -3 to 3.`)
    else if (part.turn !== undefined && !three(part.turn, 360))
      say(`"turn" of ${what} has to be three numbers of degrees.`)
    else
      good.push({
        shape: part.shape,
        size: part.size,
        at: part.at ?? [0, part.size[1] / 2, 0],
        turn: part.turn ?? [0, 0, 0],
        colour: tint(part.colour, '#c9b48d', `"colour" of ${what}`),
        glows: flag(part.glows, `"glows" of ${what}`),
        shiny: flag(part.shiny, `"shiny" of ${what}`),
      })
  }
  return good
}
/** How far a shape goes each way from its middle, turned in the order that three.js turns it. */
function spread({ shape, size, turn }) {
  const [w, h, d] = size.map((n) => n / 2)
  const [a, b, c] = turn.map((n) => n * RAD)
  const [ca, sa, cb, sb, cc, sc] = [a, b, c].flatMap((n) => [Math.cos(n), Math.sin(n)])
  return [
    [cb * cc, -cb * sc, sb],
    [ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb],
    [sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb],
  ].map(([x, y, z]) => {
    if (shape === 'ball') return Math.hypot(x * w, y * h, z * d)
    if (shape === 'round' || shape === 'cone') return Math.abs(y * h) + Math.hypot(x * w, z * d)
    return Math.abs(x * w) + Math.abs(y * h) + Math.abs(z * d)
  })
}
const farOf = (thing) => thing.parts.map((part) => ({ at: part.at, by: spread(part) }))
/** The size of one on a wall. Its parts are measured from where it hangs, and `mid` is the middle of them. */
function hangParts(thing, up) {
  const far = farOf(thing)
  const most = (k, way) => Math.max(...far.map(({ at, by }) => way * at[k] + by[k]))
  const [top, low] = [most(1, 1), -most(1, -1)]
  thing.size = [2 * Math.max(most(0, 1), most(0, -1)), Math.max(0.02, most(2, 1)), top - low]
  thing.behind = most(2, -1)
  thing.mid = up + (top + low) / 2
}
/** The outlines of something small that stands on another, each with how high it starts and ends. */
function outlines(t) {
  if (t.is !== 'made') {
    // The pot of a plant, as its leaves can go round what is beside it
    const [w, d] = t.is === 'plant' ? [t.size[2] * 0.27, t.size[2] * 0.27] : t.size
    return [
      { is: t.is, x: t.x, z: t.z, angle: t.angle, size: [w, d], low: t.y, high: t.y + t.size[2] },
    ]
  }
  return farOf(t).map(({ at, by }) => {
    const [x, z] = turnBy([at[0], at[2]], t.angle)
    return {
      is: 'made',
      x: t.x + x,
      z: t.z + z,
      angle: t.angle,
      size: [by[0] * 2, by[2] * 2],
      low: t.y + at[1] - by[1],
      high: t.y + at[1] + by[1],
    }
  })
}
/** Whether a rug that may be round goes over something. */
function covers(rug, t) {
  if (overlap(rug, t) <= 0.05) return false
  if (rug.is !== 'rug' || rug.square) return true
  const [w, d] = t.size
  for (let i = 0; i <= 16; i++)
    for (let j = 0; j <= 16; j++) {
      const [x, z] = turnBy([(i / 16 - 0.5) * w, (j / 16 - 0.5) * d], t.angle)
      const [dx, dz] = turnBy([t.x + x - rug.x, t.z + z - rug.z], -rug.angle)
      if (Math.hypot(dx / (rug.size[0] / 2), dz / (rug.size[1] / 2)) < 0.97) return true
    }
  return false
}
/** Its size is that of its parts, so that nobody walks through them. */
function measureParts(thing) {
  const far = farOf(thing)
  const reach = (k) => Math.max(0.05, ...far.map(({ at, by }) => Math.abs(at[k]) + by[k]))
  const top = Math.max(0.05, ...far.map(({ at, by }) => at[1] + by[1]))
  thing.size = [reach(0) * 2, reach(2) * 2, top]
  thing.under = Math.min(...far.map(({ at, by }) => at[1] - by[1]))
  thing.low = Math.max(0, Math.min(3, ...far.map(({ at, by }) => at[1] - by[1])))
}

// ---- Whether it makes sense ----

const DOES = {
  desk: 'get to the desk chair',
  work: 'sit down',
  nap: 'sit down',
  sleep: 'get into bed from either side',
  water: 'water it',
  read: 'reach the books',
  sip: 'reach the mug',
  stroke: 'stroke it',
  cook: 'stand at it',
  loo: 'sit on it',
  bathe: 'get into it',
  wash: 'stand at it',
}

/** What can stop somebody eating at a table, starting with what is easiest to put right. */
const WHY_HUNGRY = ['side', 'behind', 'far', 'away']
const sayHungry = ({ why, chair, table, far }) =>
  ({
    side: `nobody can eat at the ${table?.id}, as there is no way on to the ${chair.id}. Leave 0.9 m clear at one side of it.`,
    behind: `nobody can eat at the ${table?.id}, as the ${chair.id} cannot be pulled out. Leave 0.3 m clear behind it.`,
    far: `nobody can eat at the ${table?.id}, as the ${chair.id} is ${round(far)} m from it. Move it to within 0.3 m.`,
    away: 'nobody can eat at the table, as no chair faces it. Turn one towards it, within 0.3 m.',
  })[why]

const clearFor = (mode, thing) => {
  if (mode === 'desk') return 'Leave about 1.4 m clear in front of it, for the chair.'
  if (thing.on) return `Leave about 0.8 m clear in front of the ${thing.on.id}.`
  if (['armchair', 'sofa'].includes(thing.is))
    return 'Leave about 0.8 m clear in front of it, or 0.3 m if there is room to stand beside a front corner.'
  if (['read', 'cook', 'work', 'nap', 'loo', 'bathe', 'wash'].includes(mode))
    return 'Leave about 0.8 m clear in front of it.'
  return 'Leave about 0.8 m clear beside it.'
}

const blocker = (thing) => (thing ? ` by the ${thing.id}` : '')

/** Whether everything fits, and somebody can get to it. */
function check(room, bad, note, full) {
  const [w, d] = room.size
  const say = (text) => bad(`${room.name}: ${text}`)
  const lying = room.things.filter((t) => !t.wall && !t.on)
  const floor = lying.filter((t) => !isFlat(t))
  for (const t of lying) {
    const [across, along] = halves(t)
    const over = [
      ['left', t.x - across + w / 2],
      ['back', t.z - along + d / 2],
      ['right', w / 2 - t.x - across],
      ['front', d / 2 - t.z - along],
    ]
    for (const [side, gap] of over)
      if (gap < -0.04)
        say(`the ${t.id} goes ${round(-gap)} m out of the room at the ${side}. Move it in.`)
  }
  floor.forEach((a, i) => {
    for (const b of floor.slice(i + 1)) {
      if ((a.low ?? 0) >= b.size[2] - 0.02 || (b.low ?? 0) >= a.size[2] - 0.02) continue
      const deep = hits(a, b)
      if (deep > 0.08)
        say(`the ${a.id} and the ${b.id} are ${round(deep)} m into each other. Move them apart.`)
    }
  })
  const small = room.things.filter((t) => t.on)
  for (const t of [...lying, ...small]) {
    if (t.y + t.size[2] > HIGH + 0.01 && t.is !== 'pendant')
      say(`the ${t.id} goes up to ${round(t.y + t.size[2])} m, and the walls are ${HIGH} m high.`)
    if (t.under !== undefined && t.y + t.under < -0.03)
      say(
        `the ${t.id} goes ${round(-t.y - t.under)} m below the floor. The second number of "at" of a part is how high its middle is.`,
      )
  }
  const shapes = small.map(outlines)
  for (const [i, t] of small.entries()) {
    const wall = t.on.wall
    for (const [side, gap] of [
      ['left', (o) => o.x - halves(o)[0] + w / 2],
      ['back', (o) => o.z - halves(o)[1] + d / 2],
      ['right', (o) => w / 2 - o.x - halves(o)[0]],
      ['front', (o) => d / 2 - o.z - halves(o)[1]],
    ]) {
      const least = Math.min(...shapes[i].map(gap))
      // Whatever is on a shelf may touch the wall that it is on.
      if (least < (side === wall ? -0.08 : -0.04))
        say(
          `the ${t.id} on the ${t.on.id} goes ${round(-least)} m through the wall or out of the room at the ${side}. Move or turn it.`,
        )
    }
    const over = Math.max(
      ...shapes[i].map((o) => {
        const [dx, dz] = turnBy([o.x - t.on.x, o.z - t.on.z], -t.on.angle)
        const [a, b] = halves({ ...o, angle: o.angle - t.on.angle })
        return Math.max(Math.abs(dx) + a - t.on.size[0] / 2, Math.abs(dz) + b - t.on.size[1] / 2)
      }),
    )
    if (over > 0.3)
      say(
        `the ${t.id} sticks out ${round(over)} m over the edge of the ${t.on.id}. Make it smaller.`,
      )
    for (const [k, other] of small.entries()) {
      if (k <= i || other.on !== t.on) continue
      const deep = Math.max(
        0,
        ...shapes[i].flatMap((a) =>
          shapes[k].map((b) =>
            a.low < b.high - 0.02 && b.low < a.high - 0.02 ? overlap(a, b) : 0,
          ),
        ),
      )
      if (deep > 0.05)
        say(
          `the ${t.id} and the ${other.id} are in the same place on the ${t.on.id}. Give each an "at", measured from its middle.`,
        )
    }
  }
  const holes = floor.filter((t) => t.down)
  for (const [i, a] of holes.entries())
    for (const b of holes.slice(i + 1))
      if (overlap({ ...a, size: a.size.map((n) => n + 0.1) }, b) > 0)
        say(`the ${a.id} and the ${b.id} both go down. Leave 0.1 m of floor between their holes.`)
  for (const rug of lying.filter((t) => isFlat(t) && t.is !== 'pendant'))
    if (holes.some((t) => covers(rug, t)))
      say(`the ${rug.id} lies over the stairs, which are a hole in the floor. Move it off them.`)
  const hung = room.things.filter((t) => t.wall)
  for (const [i, a] of hung.entries()) {
    const long = a.wall === 'back' ? w : d
    if (a.along - a.size[0] / 2 < -0.01 || a.along + a.size[0] / 2 > long + 0.01)
      say(`the ${a.id} goes past the end of the ${a.wall} wall, which is ${long} m long.`)
    const middle = a.mid ?? a.y
    if (middle - a.size[2] / 2 < -0.01 || middle + a.size[2] / 2 > HIGH)
      say(`the ${a.id} goes past the top or bottom of the wall, which is ${HIGH} m high.`)
    if (a.behind > 0.15)
      say(
        `the ${a.id} goes ${round(a.behind)} m into the wall. On a wall, the last number of "at" of a part is how far out it is.`,
      )
    if (['made', 'cupboard', 'shelf', 'tv'].includes(a.is)) {
      const jut = jutOf(a)
      if (a.size[1] > 1)
        say(`the ${a.id} sticks out ${round(a.size[1])} m from the wall. The most is 1.`)
      for (const t of floor)
        if (
          jut.low < t.size[2] - 0.02 &&
          jut.high > (t.low ?? 0) + 0.02 &&
          hits(jut, t) > (a.is === 'tv' ? 0.03 : 0.08)
        )
          say(`the ${a.id} on the wall and the ${t.id} are in the same place. Move one of them.`)
      for (const [k, t] of small.entries())
        if (
          t.on !== a &&
          shapes[k].some(
            (o) => jut.low < o.high - 0.02 && jut.high > o.low + 0.02 && overlap(jut, o) > 0.08,
          )
        )
          say(
            `the ${t.id} on the ${t.on.id} goes through the ${a.id} on the wall. Move one of them, or make it lower.`,
          )
    }
    for (const b of hung.slice(i + 1)) {
      if (a.wall !== b.wall || KINDS[a.is].loose || KINDS[b.is].loose) continue
      const across = (a.size[0] + b.size[0]) / 2 - Math.abs(a.along - b.along)
      const up = (a.size[2] + b.size[2]) / 2 - Math.abs((a.mid ?? a.y) - (b.mid ?? b.y))
      // Holes in a wall may not touch.
      const slack = [a, b].every((t) => t.is === 'door' || t.is === 'window') ? -0.02 : 0.02
      if (across > slack && up > slack)
        say(`the ${a.id} and the ${b.id} are in the same place on the wall.`)
    }
    for (const t of floor) {
      if (
        !['window', 'picture', 'mirror', 'noticeboard', 'clock', 'shelf', 'tv', 'door'].includes(
          a.is,
        )
      )
        continue
      const behind = { x: a.x, z: a.z, angle: a.angle, size: [a.size[0], 0.7] }
      if (t.size[2] > a.y - a.size[2] / 2 + 0.25 && overlap(behind, t) > 0.15 && t.is !== 'desk')
        note(`${room.name}: the ${t.id} stands in front of the ${a.id}.`)
    }
  }
  for (const pane of hung.filter((t) => t.curtains))
    for (const t of hung) {
      if (t.wall !== pane.wall || t === pane || ['window', 'lights', 'radiator'].includes(t.is))
        continue
      const across = Math.abs(t.along - pane.along) - (t.size[0] + pane.size[0]) / 2
      if (across < 0.35 && Math.abs((t.mid ?? t.y) - pane.y) < (t.size[2] + pane.size[2]) / 2)
        note(
          `${room.name}: the curtains of the ${pane.id} hang over part of the ${t.id}. They need 0.45 m at each side.`,
        )
    }
  if (room.things.filter((t) => t.is === 'window').length > HOME_LIMITS.windows)
    say(`has too many windows. The most is ${HOME_LIMITS.windows}. Keep the largest.`)
  for (const t of floor)
    if (t.size[2] > 1.2 && t.x / w + t.z / d > 0.3)
      note(`${room.name}: the ${t.id} is tall and near the front, so it hides part of the room.`)

  // Nobody uses these, so it only looks wrong.
  for (const t of floor) {
    if (!['fridge', 'washing-machine', 'wardrobe'].includes(t.is)) continue
    const out = t.size[1] / 2 + 0.25
    const [x, z] = [t.x + Math.sin(t.angle) * out, t.z + Math.cos(t.angle) * out]
    const front = { is: 'stool', x, z, angle: t.angle, size: [t.size[0], 0.5] }
    for (const other of floor)
      if (other !== t && !['cat', 'dog'].includes(other.is) && hits(front, other) > 0.05)
        note(
          `${room.name}: the ${other.id} is in front of the door of the ${t.id}. Leave 0.5 m clear there.`,
        )
  }

  // Finding ways about is the slow part, and there is enough to put right first.
  if (full()) return
  const layout = layoutOf(room)
  for (const { desk, x, z } of layout.chairs)
    for (const t of floor)
      if (t !== desk && hits({ is: 'stool', x, z, angle: 0, size: [0.42, 0.42] }, t) > 0.08)
        say(
          `the ${t.id} is where the chair of the ${desk.id} goes. ${
            ['chair', 'stool'].includes(t.is)
              ? 'A desk comes with its chair, so leave this one out, or move it.'
              : 'Move it.'
          }`,
        )
  if (!layout.open) return say('there is nowhere to stand. Leave more of the floor clear.')
  for (const { to, before, thing } of layout.doors)
    if (!layout.reach(before))
      say(
        `the way to the ${thing.is} to "${to}" is blocked${blocker(layout.inWay(before, thing))}. Keep 0.7 m clear in front of ${thing.is === 'door' ? 'it' : 'them'}.`,
      )
  const told = new Set()
  for (const { thing, mode, by } of layout.blocked) {
    if (told.has(thing)) continue
    told.add(thing)
    say(
      `it cannot ${DOES[mode]} (${thing.id})${by ? `, because of the ${by.id}` : ''}. ${clearFor(mode, thing)}`,
    )
  }
}
