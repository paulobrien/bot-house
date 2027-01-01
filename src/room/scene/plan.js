import { HABITS, SAME } from './habits.js'
import { CHAIR, PLACES } from './places.js'
import { DOOR, HIGH, KINDS, isFlat } from './things.js'

// Where everything in a room is, and how to walk about in it. Nothing here draws.

const RAD = Math.PI / 180
/** How far the middle of somebody walking keeps from furniture. */
const KEEP = 0.27
const STEP = 0.1
/** Walks keep this far away where they can. */
const WIDE = 0.45
/** The middle of somebody as wide as Jolly has to keep this far away not to brush against things. */
const GIRTH = 0.42

/** Turns a point the way that three.js turns things about the upright. */
export const turnBy = ([x, z], a) => [
  x * Math.cos(a) + z * Math.sin(a),
  z * Math.cos(a) - x * Math.sin(a),
]

// ---- Shapes on the floor ----

/** How deep two outlines are in each other, or 0. */
export function overlap(a, b) {
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  let least = Infinity
  for (const { angle } of [a, b]) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    least = Math.min(
      least,
      halfAlong(a, c, -s) + halfAlong(b, c, -s) - Math.abs(dx * c - dz * s),
      halfAlong(a, s, c) + halfAlong(b, s, c) - Math.abs(dx * s + dz * c),
    )
  }
  return Math.max(0, least)
}
/** Half of how long something is in a direction. */
function halfAlong({ angle, size: [w, d] }, ax, az) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  return (Math.abs(ax * c - az * s) * w + Math.abs(ax * s + az * c) * d) / 2
}
/** Half of how much room something takes, from left to right and from back to front. */
export function halves(t) {
  if (!isRound(t) && (t.is !== 'rug' || t.square)) return [halfAlong(t, 1, 0), halfAlong(t, 0, 1)]
  const [w, d] = [t.size[0] / 2, t.size[1] / 2]
  const [c, s] = [Math.cos(t.angle), Math.sin(t.angle)]
  return [Math.hypot(c * w, s * d), Math.hypot(s * w, c * d)]
}
const isRound = (t) => KINDS[t.is].round || t.round
export const hits = (a, b) => {
  // Most things are nowhere near each other, and there can be very many pairs.
  const near = Math.hypot(a.size[0], a.size[1]) + Math.hypot(b.size[0], b.size[1])
  if (Math.hypot(a.x - b.x, a.z - b.z) * 2 >= near) return 0
  if (isRound(a) && isRound(b))
    return Math.max(0, (a.size[0] + b.size[0]) / 2 - Math.hypot(a.x - b.x, a.z - b.z))
  // A round thing does not fill its corners.
  const [r, o] = isRound(a) ? [a, b] : [b, a]
  return isRound(r) ? Math.max(0, r.size[0] / 2 - apart(o, r.x, r.z)) : overlap(a, b)
}
/** How far a point is from the edge of something. Nothing if it is inside. */
function apart({ x, z, angle, size: [w, d] }, px, pz) {
  const [dx, dz] = turnBy([px - x, pz - z], -angle)
  return Math.hypot(Math.max(0, Math.abs(dx) - w / 2), Math.max(0, Math.abs(dz) - d / 2))
}

/** Something on a wall as if it stood on the floor, for what sticks out of it. */
export function jutOf(t) {
  const [w, d, h] = t.size
  const [x, z] = turnBy([0, d / 2], t.angle)
  const middle = t.mid ?? t.y
  return {
    ...t,
    x: t.x + x,
    z: t.z + z,
    size: [w, d, h],
    low: middle - h / 2,
    high: middle + h / 2,
  }
}
/** The same as `apart` and for round things too, for asking about one thing many times. */
function edgeOf(t) {
  const { x: tx, z: tz, angle, size } = t
  const [half, deep] = [size[0] / 2, size[1] / 2]
  if (isRound(t)) return (x, z) => Math.sqrt((tx - x) ** 2 + (tz - z) ** 2) - half
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return (x, z) => {
    const [px, pz] = [x - tx, z - tz]
    const dx = Math.max(0, Math.abs(px * cos - pz * sin) - half)
    const dz = Math.max(0, Math.abs(pz * cos + px * sin) - deep)
    return Math.sqrt(dx * dx + dz * dz)
  }
}

// ---- Where everything is, and how to get there ----

const known = new WeakMap()
/** Works out where things are done in a room, and the ways between them. */
export function layoutOf(room) {
  if (!known.has(room)) known.set(room, arrange(room))
  return known.get(room)
}

/** Moves poses from where something was in the first room to where it is in this one. */
export function frameOf(thing, { flip = false, shift = 0, home = KINDS[thing.is].home } = {}) {
  const [hx, hz, turn] = home
  const from = turn * RAD
  const by = thing.angle
  const [sx, sz] = turnBy([shift, 0], by)
  const point = (x, z) => {
    const [lx, lz] = turnBy([x - hx, z - hz], -from)
    const [wx, wz] = turnBy([flip ? -lx : lx, lz], by)
    return [thing.x + sx + wx, thing.z + sz + wz]
  }
  return {
    drop: KINDS[thing.is].drop ?? 0,
    point,
    face: (f) => (flip ? -(f - from) : f - from) + by,
    flip,
  }
}

/** Numbers that come out by how low their score is, the lowest first, and -1 when there are no more. */
function makeQueue() {
  const heap = [] // each is no lower than the one at half its place
  const swap = (i, k) => ([heap[i], heap[k]] = [heap[k], heap[i]])
  return {
    add(what, score) {
      let i = heap.push({ what, score }) - 1
      for (let up; i > 0 && heap[(up = (i - 1) >> 1)].score > heap[i].score; i = up) swap(i, up)
    },
    next() {
      if (!heap.length) return -1
      swap(0, heap.length - 1)
      const { what } = heap.pop()
      for (let i = 0; ;) {
        let low = i
        for (const k of [2 * i + 1, 2 * i + 2])
          if (k < heap.length && heap[k].score < heap[low].score) low = k
        if (low === i) return what
        swap(i, low)
        i = low
      }
    },
  }
}

/** How far the middle of a chair is from the edge of its table when somebody sits there. */
const SAT_UP = 0.52

function arrange(room) {
  const [w, d] = room.size
  const solid = room.things.filter((t) => !t.wall && !t.on && !isFlat(t) && !(t.low > 1.25))
  for (const t of room.things) {
    if (!t.wall || !['made', 'cupboard', 'shelf'].includes(t.is) || t.size[1] < 0.15) continue
    const jut = jutOf(t)
    if (jut.low < 1.25) solid.push(jut)
  }
  // The chair at a desk is in the way too.
  const chairs = []
  for (const desk of solid.filter((t) => t.is === 'desk')) {
    const [x, z] = frameOf(desk).point(CHAIR.x, CHAIR.z)
    chairs.push({ desk, x, z })
    solid.push({ is: 'stool', id: 'desk chair', x, z, angle: 0, size: [0.42, 0.42, 0.8] })
  }
  const edges = solid.map(edgeOf)
  const gapAt = (x, z) =>
    Math.min(
      x + w / 2,
      z + d / 2,
      w / 2 - x + 0.12,
      d / 2 - z + 0.12,
      ...edges.map((edge) => edge(x, z)),
    )
  const [nx, nz] = [Math.floor(w / STEP) + 1, Math.floor(d / STEP) + 1]
  const at = (i) => [(i % nx) * STEP - w / 2, Math.floor(i / nx) * STEP - d / 2]
  // Only the floor near a thing is measured from it, as this has to be quick on a server. Beyond
  // `WIDE` it makes no difference how far off something is.
  const gaps = new Float64Array(nx * nz)
  for (let cz = 0, i = 0; cz < nz; cz++)
    for (let cx = 0; cx < nx; cx++, i++) {
      const [x, z] = [cx * STEP, cz * STEP]
      gaps[i] = Math.min(x, z, w - x + 0.12, d - z + 0.12)
    }
  for (const [k, { x, z, size }] of solid.entries()) {
    const far = Math.hypot(size[0], size[1]) / 2 + WIDE
    const cell = (v, long, many) =>
      Math.min(many - 1, Math.max(0, Math.round((v + long / 2) / STEP)))
    const [x0, x1] = [cell(x - far, w, nx), cell(x + far, w, nx)]
    const [z0, z1] = [cell(z - far, d, nz), cell(z + far, d, nz)]
    for (let cz = z0; cz <= z1; cz++)
      for (let cx = x0; cx <= x1; cx++) {
        const i = cz * nx + cx
        // One that nobody can stand in already needs no more.
        if (gaps[i] > 0) gaps[i] = Math.min(gaps[i], edges[k](cx * STEP - w / 2, cz * STEP - d / 2))
      }
  }
  const isFree = (i) => gaps[i] >= KEEP

  // The largest piece of floor that is all joined up
  const area = new Int32Array(nx * nz).fill(-1)
  let main = { id: -1, many: 0 }
  const near = [-nx - 1, -nx, -nx + 1, -1, 1, nx - 1, nx, nx + 1]
  // Nobody can stand at the very edge, so what is open always has eight squares round it.
  const around = (i) => near.map((step) => i + step)
  for (let i = 0; i < area.length; i++) {
    if (area[i] >= 0 || !isFree(i)) continue
    const pile = [i]
    area[i] = i
    let many = 0
    while (pile.length) {
      many++
      const from = pile.pop()
      for (const step of near) {
        const n = from + step
        if (area[n] < 0 && isFree(n)) {
          area[n] = i
          pile.push(n)
        }
      }
    }
    if (many > main.many) main = { id: i, many }
  }
  /** The nearest open floor to a point, if it is close. */
  function step([x, z], most = 0.35) {
    let [best, least] = [-1, most]
    const range = (v, long, many) => [
      Math.max(0, Math.floor((v + long / 2 - most) / STEP)),
      Math.min(many - 1, Math.ceil((v + long / 2 + most) / STEP)),
    ]
    const [[x0, x1], [z0, z1]] = [range(x, w, nx), range(z, d, nz)]
    for (let i = z0 * nx + x0; i <= z1 * nx + x1; i++) {
      if (i % nx < x0 || i % nx > x1 || area[i] !== main.id) continue
      const [px, pz] = at(i)
      const far = Math.hypot(px - x, pz - z)
      if (far < least) [best, least] = [i, far]
    }
    return best
  }
  /** What is nearest to a point that cannot be got to, or nothing if that is a wall. */
  const inWay = ([x, z], but) => {
    let [found, least] = [null, 0.6]
    for (const [k, edge] of edges.entries())
      if (solid[k] !== but && edge(x, z) < least) [found, least] = [solid[k], edge(x, z)]
    return found
  }
  const reach = (point) => gapAt(...point) >= 0.13 && step(point) >= 0

  const isClear = (a, b) => {
    const many = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)
    for (let i = 1; i < many; i++) {
      const p = i / many
      if (gapAt(a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p) < KEEP - 0.03) return false
    }
    return true
  }
  const girthAt = ([x, z]) => Math.min(GIRTH, gapAt(x, z))
  /** Whether a straight walk is clear, and goes about as far from things as its ends are. */
  const isOpen = (a, b) => {
    if (!isClear(a, b)) return false
    const least = Math.min(girthAt(a), girthAt(b)) - 0.01
    const many = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)
    for (let i = 1; i < many; i++) {
      const p = i / many
      if (girthAt([a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p]) < least) return false
    }
    return true
  }
  /** The way round what is there, as the points to walk to. */
  function route(from, to) {
    if (isOpen(from, to)) return [to]
    const [a, b] = [step(from, 9), step(to, 9)]
    if (a < 0 || b < 0) return [to]
    const far = new Float64Array(area.length).fill(Infinity)
    const before = new Int32Array(area.length).fill(-1)
    const [bx, bz] = at(b)
    const open = makeQueue()
    const look = (i) => open.add(i, far[i] + Math.hypot(at(i)[0] - bx, at(i)[1] - bz))
    const done = new Uint8Array(area.length)
    far[a] = 0
    look(a)
    for (let i = open.next(); i >= 0 && i !== b; i = open.next()) {
      // It is in the queue once for each shorter way to it that was found.
      if (done[i]) continue
      done[i] = 1
      for (const n of around(i)) {
        if (area[n] !== main.id) continue
        const [p, q] = [at(i), at(n)]
        // Keeping well away is worth a slightly longer walk.
        const cost =
          far[i] +
          Math.hypot(p[0] - q[0], p[1] - q[1]) *
            (1 + Math.max(0, WIDE - gaps[n]) + 20 * Math.max(0, GIRTH - gaps[n]))
        if (cost < far[n] - 1e-9) {
          far[n] = cost
          before[n] = i
          done[n] = 0
          look(n)
        }
      }
    }
    const steps = [to]
    for (let i = b; i >= 0; i = before[i]) steps.unshift(at(i))
    const way = []
    let here = from
    while (steps.length) {
      let k = steps.length - 1
      while (k > 0 && !isOpen(here, steps[k])) k--
      here = steps[k]
      way.push(here)
      steps.splice(0, k + 1)
    }
    return way
  }

  /** Places to stroll to: open floor, well apart, starting near the front. */
  let found = null
  function findSpots() {
    const spots = []
    const open = [...area.keys()].filter((i) => area[i] === main.id)
    const roomy = open.filter((i) => gaps[i] >= WIDE)
    const choices = roomy.length ? roomy : open
    const front = [w * 0.09, d * 0.16]
    while (spots.length < 5 && choices.length) {
      let [best, score] = [null, -Infinity]
      for (const i of choices) {
        const [x, z] = at(i)
        const far = spots.length
          ? Math.min(...spots.map((s) => Math.hypot(s.x - x, s.z - z)))
          : -Math.hypot(x - front[0], z - front[1])
        if (far > score) [best, score] = [[x, z], far]
      }
      if (spots.length && score < 0.7) break
      spots.push({ x: best[0], z: best[1], face: 0.75 - spots.length * 0.1 })
    }
    return spots
  }

  // What can be done here
  const uses = new Map()
  const blocked = []
  const towards = ({ x, z }, [px, pz]) => Math.atan2(x - px, z - pz)
  const front2 = (t, far, across = 0) => {
    const [x, z] = turnBy([across, far], t.angle)
    return [t.x + x, t.z + z]
  }
  const offer = (mode, thing, options) => {
    // Away from everything else, if there is somewhere.
    const roomy = ({ start }) =>
      edges.every((edge, k) => solid[k] === thing || edge(...start) >= GIRTH - 0.06)
    const can = options.filter((o) => reach(o.start))
    const use = can.find(roomy) ?? can[0]
    const { spare } = KINDS[thing.is]
    const now = uses.get(mode)
    if (!use) {
      if (!spare) blocked.push({ mode, thing, by: inWay(options[0].start, thing) })
    } else if (
      !now ||
      (KINDS[now.thing.is].spare && !spare) ||
      // Only a cat can be picked up as well.
      (mode === 'stroke' && thing.is === 'cat' && now.thing.is !== 'cat')
    )
      uses.set(mode, { mode, thing, ...use })
  }
  /**
   * Ways to sit down where there is less room in front, as at a low table: at either end of a sofa, or
   * from beside a front corner. `side` is how far that is from where it would stand otherwise.
   */
  function squeeze(t, [first]) {
    const [wide, deep] = t.size
    const end = Math.max(0, (wide - 1.1) / 2)
    const shifts = end > 0.05 ? [0, end, -end] : [0]
    // Its legs have to go somewhere.
    const fits = shifts.filter((x) => gapAt(...front2(t, deep / 2 + 0.13, x)) >= 0.13)
    const from = (shift, across, back) => {
      const frame = frameOf(t, { shift })
      const [x, z] = frame.point(first.x, first.z)
      const side = turnBy([across, back], t.angle)
      return { frame, shift, side, start: [x + side[0], z + side[1]] }
    }
    return [
      ...fits.map((shift) => from(shift, 0, 0)),
      ...[0.55, -0.55, 0.75, -0.75].flatMap((across) =>
        fits.flatMap((shift) => [from(shift, across, 0), from(shift, across, -0.3)]),
      ),
    ]
  }
  const isTable = (t) => t.is === 'table' && t.size[2] > 0.5
  /**
   * A chair that faces a table is one to eat at. It is pulled out, to leave room for a tummy. Returns
   * why that cannot be done, if it cannot.
   */
  function sitUp(chair) {
    let far = 0.05
    let table = null
    for (; far < 1.6 && !table; far += 0.01) {
      const point = front2(chair, far)
      table = solid.find((t, k) => isTable(t) && edges[k](...point) < 0.005)
    }
    if (!table) return { why: 'away' }
    const pull = Math.max(0, SAT_UP - far)
    if (SAT_UP - far < -0.12) return { why: 'far', table, far: far - chair.size[1] / 2 }
    const back = front2(chair, -0.24 - pull)
    if (
      !solid.every((t, k) => t === chair || edges[k](...back) > 0) ||
      (pull && (back[0] < -w / 2 || back[1] < -d / 2))
    )
      return { why: 'behind', table }
    const [first] = PLACES.eat.keys
    const [x, z] = front2(chair, far + 0.17)
    offer(
      'eat',
      chair,
      [false, true].map((flip) => {
        const frame = frameOf(chair, { flip, home: [0, 0, 0] })
        const point = (px, pz) => frame.point(px, pz - pull)
        return {
          frame: { ...frame, point, drop: 0 },
          start: point(first.x, first.z),
          pull,
          plate: [x, table.size[2], z],
        }
      }),
    )
    return uses.has('eat') ? null : { why: 'side', table }
  }
  /** Why nobody can eat here, for each chair, if there is a table for it. */
  const hungry = []
  for (const t of room.things) {
    for (const mode of KINDS[t.is].uses ?? []) {
      if (PLACES[mode]) {
        const [first] = PLACES[mode].keys
        const spare = mode === 'sleep' ? (t.size[0] - 1.06) / 2 : 0
        const ways = mode === 'sleep' ? [false, true] : [false]
        const options = ways.map((flip) => {
          const shift = flip ? spare : -spare
          const frame = frameOf(t, { flip, shift })
          return { frame, shift, start: frame.point(first.x, first.z) }
        })
        const isTight = ['armchair', 'sofa'].includes(t.is) && !reach(options[0].start)
        offer(mode, t, isTight ? [...options, ...squeeze(t, PLACES[mode].keys)] : options)
      } else if (mode === 'water' || mode === 'stroke') {
        // A small plant on a shelf or a table looks after itself.
        if (t.on || (mode === 'water' && t.size[2] < 0.8)) continue
        const { x, z } = HABITS[mode]
        const frame = frameOf(t)
        const first = frame.point(x, z)
        const far = Math.hypot(first[0] - t.x, first[1] - t.z)
        const turn =
          HABITS[mode].face - towards({ x: KINDS[t.is].home[0], z: KINDS[t.is].home[1] }, [x, z])
        const start = Math.atan2(first[0] - t.x, first[1] - t.z)
        offer(
          mode,
          t,
          Array.from({ length: 12 }, (_, i) => {
            const a = start + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6)
            const p = [t.x + Math.sin(a) * far, t.z + Math.cos(a) * far]
            return { start: p, face: towards(t, p) + turn }
          }),
        )
      } else if (mode === 'read') {
        offer(
          mode,
          t,
          [0, 0.25, -0.25].map((x) => ({ start: front2(t, 0.81, x), face: t.angle + Math.PI })),
        )
      } else if (mode === 'cook') {
        offer(mode, t, [{ start: front2(t, 0.68), face: t.angle + Math.PI }])
      } else if (mode === 'wash') {
        offer(mode, t, [{ start: front2(t, 0.6), face: t.angle + Math.PI }])
      } else if (mode === 'sip') {
        const base = t.on ?? t
        const high = t.y + (t.is === 'kettle' ? 0.06 : 0.56)
        // One on a shelf is out of reach.
        if (high > 1.05) continue
        if (t.is === 'side-table') {
          const frame = frameOf(t)
          const { x, z, face } = HABITS.sip
          const options = [0, 1, -1, 2, -2].map((k) => {
            const [px, pz] = turnBy(
              [x - KINDS[t.is].home[0], z - KINDS[t.is].home[1]],
              t.angle + k * 0.7,
            )
            return { start: [t.x + px, t.z + pz], face: frame.face(face) + k * 0.7, high }
          })
          offer(mode, t, options)
        } else {
          // In front of whatever the kettle stands on.
          const [across] = turnBy([t.x - base.x, t.z - base.z], -base.angle)
          offer(mode, t, [
            {
              start: front2(base, base.size[1] / 2 + 0.38, across),
              face: base.angle + Math.PI,
              high,
            },
          ])
        }
      }
    }
    if (t.is === 'chair' && solid.some(isTable)) hungry.push({ chair: t, ...sitUp(t) })
    if (t.is === 'window') {
      const options = [1.15, 0.95, 0.75, 1.4, 1.7].map((far) => ({
        start: front2(t, far),
        face: t.angle + Math.PI,
      }))
      if (options.some((o) => reach(o.start))) offer('gaze', t, options)
    }
  }
  /**
   * Where to stand to open a door towards oneself, out of its way. `side` is where its hinges are,
   * as seen from this room: -1 for the left. Nothing if something is in the way of the door.
   */
  function pull(t, side) {
    const hinge = (side * DOOR.wide) / 2
    for (let far = 0.15; far < DOOR.wide; far += 0.1)
      for (let turn = 0; turn <= 90; turn += 15) {
        const a = (turn * Math.PI) / 180
        const p = front2(t, far * Math.sin(a), hinge - side * far * Math.cos(a))
        if (edges.some((edge) => edge(...p) < 0.02)) return undefined
      }
    const before = front2(t, 0.55)
    return [
      [0, 1.3],
      [-0.25, 1.15],
      [-0.5, 1],
      [0, 1.5],
    ]
      .map(([across, far]) => front2(t, far, across * side))
      .find((p) => reach(p) && isClear(p, before))
  }
  const doors = room.things
    .filter((t) => t.to)
    .map((t) => {
      const way = { thing: t, to: t.to, face: t.angle + Math.PI }
      if (t.is === 'door')
        return {
          ...way,
          before: front2(t, 0.55),
          through: [[...front2(t, -0.42), 0]],
          pull: (side) => pull(t, side),
        }
      // Up or down the first half of the flight
      const [foot, far] = [t.size[1] / 2, t.size[1] * 0.5]
      return {
        ...way,
        before: front2(t, foot + 0.45),
        through: [
          [...front2(t, foot + 0.05), 0],
          [...front2(t, foot - far), (t.down ? -0.5 : 0.5) * HIGH],
        ],
      }
    })
  /** Where something is done, if it can be. */
  const use = (mode) =>
    mode === 'cuddle' && uses.get('stroke')?.thing.is !== 'cat'
      ? undefined
      : uses.get(SAME[mode] ?? mode)
  return {
    room,
    /** Whether there is any floor to stand on. */
    open: main.many > 0,
    get spots() {
      return (found ??= findSpots())
    },
    uses,
    use,
    blocked,
    /** Why nobody can eat at each chair. Only for a room where nobody can. */
    hungry: uses.has('eat') ? [] : hungry,
    /** Where the chair of each desk stands when nobody is using it. */
    chairs,
    doors,
    reach,
    inWay,
    route,
    isClear,
    gapAt,
    has: (mode) => use(mode) !== undefined,
  }
}

// ---- A picture in words ----

/** The room from above, as text: each square is 25 cm. `.` is clear floor, and `o` is where it cannot walk. */
export function floorPlan(room) {
  const [w, d] = room.size
  const { gapAt, uses } = layoutOf(room)
  const solid = room.things.filter((t) => !t.wall && !t.on && !KINDS[t.is].flat)
  const letters = 'ABCEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnpqrstuvwxyz'
  const cell = 0.25
  const [nx, nz] = [Math.round(w / cell), Math.round(d / cell)]
  const onWall = (wall, i) =>
    room.things.find(
      (t) =>
        t.wall === wall &&
        ['door', 'window'].includes(t.is) &&
        Math.abs((i + 0.5) * cell - t.along) < t.size[0] / 2,
    )
  const mark = (t) => (t ? (t.is === 'door' ? 'D' : 'W') : '#')
  const lines = [`#${Array.from({ length: nx }, (_, i) => mark(onWall('back', i))).join('')}`]
  for (let j = 0; j < nz; j++) {
    let line = mark(onWall('left', j))
    for (let i = 0; i < nx; i++) {
      const [x, z] = [(i + 0.5) * cell - w / 2, (j + 0.5) * cell - d / 2]
      const k = solid.findIndex((t) =>
        isRound(t)
          ? Math.hypot(t.x - x, t.z - z) <= Math.max(0.17, t.size[0] / 2)
          : apart(t, x, z) < 0.01,
      )
      line += k >= 0 ? letters[k % letters.length] : gapAt(x, z) < KEEP ? 'o' : '.'
    }
    lines.push(line)
  }
  const list = solid.map((t, k) => `${letters[k % letters.length]} ${t.id}`).join(', ')
  return [
    `${room.name}, ${w} by ${d} m${room.level ? `, on level ${room.level}` : ''}, from above. The back wall is at the top and the left wall is on the left.`,
    ...lines,
    `${list}. In the walls, D is a door and W is a window.`,
    `It can: ${[...uses.keys()].join(', ') || 'only walk about'}.`,
  ].join('\n')
}
