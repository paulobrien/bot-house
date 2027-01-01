import * as THREE from 'three'
import { MODES } from './character.js'
import { KEYBOARD, makeFigure } from './figure.js'
import { furUniforms } from './fur.js'
import { BED, EDGE, blanketAt } from './bed.js'
import { gameAt } from './game.js'
import { HABITS, PLANT, SAME, STINTS } from './habits.js'
import { laptop, onKeys, onLap } from './laptop.js'
import { CHAIR, HIPS, PLACES, gentle, poseAt } from './places.js'
import { makeProps } from './props.js'
import { bunch } from './shapes.js'
import { makeSwing } from './tails.js'

/** Everything that a character can be doing. A file knows only about `MODES`. */
const DOING = new Set([...MODES, ...Object.keys(PLACES), ...Object.keys(HABITS), 'leave'])
/** What to wear for what a file does not know about. The rest are dressed as if standing still. */
const DRESSED = {
  desk: 'work',
  nap: 'work',
  book: 'work',
  eat: 'work',
  cuddle: 'work',
  play: 'work',
  loo: 'work',
  bathe: 'work',
  leave: 'walk',
  arrive: 'walk',
}
const CHEER = 2.6
/** How long a plate of food lasts, in seconds. */
const MEAL = STINTS.eat - 4
const isAtDesk = (place) => (SAME[place] ?? place) === 'desk'

/** Frees everything a character drew, so that changing characters does not use more and more memory. */
function discard(thing) {
  thing.traverse((m) => {
    m.geometry?.dispose()
    for (const material of [m.material].flat()) {
      material?.map?.dispose()
      material?.dispose()
    }
    if (m.isInstancedMesh) m.dispose()
    m.skeleton?.dispose()
  })
  thing.removeFromParent()
}

/** `routine` says what the character does next when left alone; `calm` moves without walking about. */
export function makeResident(look, { routine = () => 'walk', calm = false, layout, gone } = {}) {
  /** Where a pose is in the room it is in now. The poses are written for the first room. */
  const put = (mode, k, s = 0) => {
    const { frame, side = [0, 0] } = layout.use(mode)
    ;[k.x, k.z] = frame.point(k.x, k.z)
    // From beside a front corner, it hops across to the seat.
    const across = 1 - gentle(Math.min(1, Math.max(0, (s - 0.6) / 0.52)))
    k.x += side[0] * across
    k.z += side[1] * across
    k.face = frame.face(k.face)
    k.y -= frame.drop * Math.min(1, k.bend / 1.42)
    return k
  }
  const habitAt = (mode) => {
    const use = layout.use(mode)
    if (use)
      return { ...HABITS[mode], x: use.start[0], z: use.start[1], face: use.face, high: use.high }
    return { ...HABITS[mode], ...layout.spots[0], face: HABITS[mode].face }
  }
  const root = bunch()
  const tip = bunch() // leans back about the hips, to lie down
  tip.position.y = HIPS
  const hop = bunch() // moves up and leans
  root.add(tip)
  tip.add(hop)
  let fig
  let lap
  const props = makeProps()
  const swing = makeSwing()

  function wear(next) {
    // Built first, so that a character that cannot be made leaves the old one in place.
    const made = makeFigure(next)
    const desk = laptop(next.laptop)
    props.object.removeFromParent()
    if (fig) for (const old of [fig.body, ...fig.legs, lap]) discard(old)
    fig = made
    lap = desk
    onLap(lap, fig)
    hop.add(fig.body, lap)
    fig.body.add(props.object)
    tip.add(...fig.legs)
    look = next
    fig.show('normal')
  }
  wear(look)

  const at = {
    mode: 'idle',
    since: 0,
    blink: 2,
    heading: 0.75,
    want: 0.75,
    path: [],
    face: 0.75,
    next: 6,
    place: null,
    s: 0,
    way: 1,
    off: { x: 0, y: 0, z: 0, face: 0 },
    then: null,
    edge: EDGE.made,
    glance: 0,
    cheer: -9,
    chair: CHAIR.x,
    door: null,
    spin: 0,
    /** Whether it has the cat, and what it will do when it has put it down. */
    carry: false,
    after: null,
    /** Whether it has a plate of food, and how far its fork is on the way up. */
    plate: false,
    /** How much is left on it, where it goes on the table, and how far it is from its hands to there. */
    left: 1,
    table: null,
    laid: 0,
    pulled: 0,
    lift: 0,
  }
  const palms = [new THREE.Vector3(), new THREE.Vector3()]
  // Where each hand is reaching, in the body, and how much it is.
  const hands = [-1, 1].map((side) => ({
    side,
    amount: 0,
    to: new THREE.Vector3(),
    goal: new THREE.Vector3(),
  }))
  const rule = { edge: EDGE.made, body: 0, legs: 0, high: 0.53 }
  root.rotation.y = at.heading
  root.position.set(layout.spots[0].x, 0, layout.spots[0].z)

  const ease = (from, to, dt, speed) => from + (to - from) * (1 - Math.exp(-dt * speed))
  const within = (v, most) => Math.min(most, Math.max(-most, v))
  /** Turns the shorter way round, and no faster than `most` in a second. */
  const turn = (from, to, dt, speed, most = 5) =>
    from +
    within(
      Math.atan2(Math.sin(to - from), Math.cos(to - from)) * (1 - Math.exp(-dt * speed)),
      most * dt,
    )
  const SWINGS = new Set(['left', 'right', 'leftX', 'rightX'])
  const pose = {
    y: 0,
    lean: 0,
    tilt: 0,
    squash: 1,
    left: 0.3,
    right: 0.3,
    leftX: 0,
    rightX: 0,
    footL: 0,
    footR: 0,
    spin: 0,
    legL: 0,
    legR: 0,
    nod: 0,
    look: 0,
    hold: 0,
    lap: 0,
    tuck: 0,
    bendL: 0.1,
    bendR: 0.1,
  }

  const enter = (mode, now) => {
    at.mode = mode
    at.since = now
    at.next = now + 5 + Math.random() * 5
  }
  const walkTo = (x, z, face, then, now) => {
    at.path = layout.route([root.position.x, root.position.z], [x, z])
    at.face = face
    at.then = then
    enter('walk', now)
  }
  /** Starts on the way into a place, from wherever the character is standing. */
  const settle = (place, now) => {
    const k = put(place, poseAt(PLACES[place], 0))
    const p = root.position
    Object.assign(at, {
      place,
      s: 0,
      way: 1,
      off: {
        x: p.x - k.x,
        y: p.y - k.y,
        z: p.z - k.z,
        face: Math.atan2(Math.sin(at.heading - k.face), Math.cos(at.heading - k.face)),
      },
    })
    enter('settle', now)
  }

  /** What the character is asked to do: anything in `DOING`. */
  function set(mode, now) {
    // Walking may also be on the way to something, which a stroll takes the place of.
    if ((at.mode === mode && !(mode === 'walk' && at.then)) || !DOING.has(mode)) return
    // Nothing can be changed half way through a door.
    if (at.mode === 'leave' || at.mode === 'arrive') return
    if (mode === 'eat') at.plate = layout.has('eat')
    // One on the way to a table goes through doors, and one that has been used stays there.
    else if (mode !== 'leave' || at.place === 'eat') at.plate = false
    if (calm) at.carry = mode === 'cuddle' && layout.has(mode)
    else if (mode === 'cuddle' && !at.carry && layout.has(mode)) mode = 'lift'
    else if (at.carry && mode !== 'cuddle' && mode !== 'put') {
      // The cat goes back where it was first.
      at.after = mode
      if (at.mode === 'put') return
      mode = 'put'
    }
    if (PLACES[mode] && !layout.has(mode)) mode = 'idle'
    if (HABITS[mode] && mode !== 'note' && !layout.has(mode)) mode = 'idle'
    if (calm && !['wave', 'dance'].includes(mode)) {
      at.place = PLACES[mode] ? mode : null
      at.off = { x: 0, y: 0, z: 0, face: 0 }
      if (at.place) at.s = PLACES[mode].end
      else {
        at.want = at.heading = 0.75
        root.position.set(layout.spots[0].x, 0, layout.spots[0].z)
      }
      return enter(mode === 'walk' ? 'idle' : mode, now)
    }
    if (at.place) {
      if (calm) {
        set('idle', now)
        return enter(mode, now)
      }
      // The way out is the way in, backwards, so it can start from any point.
      at.way = at.place === mode ? 1 : -1
      at.then = at.place === mode ? null : mode
      if (at.mode !== 'settle') enter('settle', now)
    } else if (PLACES[mode]) {
      const { x, z, face } = put(mode, poseAt(PLACES[mode], 0))
      walkTo(x, z, face, mode, now)
    } else if (mode === 'leave') {
      walkTo(...(at.door.wait ?? at.door.before), at.door.face, 'leave', now)
    } else if (mode === 'walk') {
      const others = layout.spots.filter(
        (s) => Math.hypot(s.x - root.position.x, s.z - root.position.z) > 0.4,
      )
      const s = others[Math.floor(Math.random() * others.length)] ?? layout.spots[0]
      walkTo(s.x, s.z, s.face, null, now)
    } else if (HABITS[mode]) {
      const { x, z, face } = habitAt(mode)
      walkTo(x, z, face, mode, now)
    } else enter(mode, now)
  }

  /** Puts the character straight into a place or a mode, for a room that starts still. */
  function jump(mode, now) {
    // Not in a doorway, or on the stairs
    if (at.mode === 'leave' || at.mode === 'arrive')
      root.position.set(layout.spots[0].x, 0, layout.spots[0].z)
    calm = true
    at.mode = ''
    set(mode, now)
    calm = false
    at.way = 1
    at.then = null
    at.path = []
    if (at.place) at.edge = poseAt(PLACES[at.place], at.s).edge
    // Long enough for the arms to get where they are going.
    for (let i = 0; i < 40; i++) update(now, 1 / 30, 0)
  }

  /** The soil of the plant that it waters. */
  const soil = () => {
    const it = layout.uses.get('water')?.thing
    if (!it) return null
    const size = it.size[2] / 0.89
    return {
      x: it.x,
      z: it.z,
      soil: PLANT.soil * (size / PLANT.size),
      reach: PLANT.reach * (size / PLANT.size),
    }
  }
  /**
   * Goes out by a door. `gone` is called when it is through. A door with somewhere to `wait` is
   * opened from there, and `isOpen` says when that is done.
   */
  function leave(door, now) {
    if (at.mode === 'leave' || at.mode === 'arrive') return
    at.door = door
    set('leave', now)
  }
  /** Comes in to another room by a door, or is simply there if there is none. */
  function live(next, door, now) {
    layout = next
    Object.assign(at, { place: null, then: null, path: [], s: 0, way: 1, edge: EDGE.made })
    Object.assign(at, { carry: false, after: null, pulled: 0, laid: 0 })
    at.chair = CHAIR.x
    at.off = { x: 0, y: 0, z: 0, face: 0 }
    const from = door ? door.through.at(-1) : [layout.spots[0].x, layout.spots[0].z]
    root.position.set(from[0], door?.through.at(-1)[2] ?? 0, from[1])
    at.heading = at.want = door ? door.face + Math.PI : 0.75
    enter(door ? 'arrive' : 'idle', now)
    if (!door) return
    at.path = [...door.through.slice(0, -1).reverse(), door.before]
    at.face = at.heading
    at.next = now
  }

  /** Where the cat goes, in the body: in its arms, or on its lap when it sits. */
  const catAt = (out) => {
    const sitting = Math.min(1, pose.legL / 1.42)
    return out.set(0, 0.42 + (fig.desk.y - 0.02 - 0.42) * sitting, fig.desk.z + 0.13)
  }

  function update(now, dt, beat) {
    furUniforms.uTime.value = now
    const holding = fig.inHand.some(({ when }) => when.includes(at.mode))
    const { rest } = fig
    const breath = Math.sin(now * 2.1)
    const go = {
      y: 0,
      lean: 0,
      tilt: 0,
      squash: 1 + breath * 0.011,
      left: rest,
      right: rest,
      leftX: 0,
      rightX: 0,
      footL: 0,
      footR: 0,
      spin: 0,
      legL: 0,
      legR: 0,
      nod: 0,
      look: 0,
      hold: holding ? 1 : 0,
      lap: 0,
      tuck: holding ? 1 : 0,
      bendL: 0.1,
      bendR: 0.1,
    }
    let snap = 9
    let [inUse, pour, sup, glance, fork] = [null, 0, 0, 0, 0]
    const dish = { full: false }
    for (const hand of hands) hand.want = hand.tap = 0
    if (holding) {
      go.left = go.right = 0.09
      go.leftX = go.rightX = 0.98
    }

    if (at.mode === 'settle') {
      const { end, out, slow } = PLACES[at.place]
      at.s +=
        at.way *
        dt *
        (at.way < 0 && slow && at.s > slow[0] && at.s < slow[1] ? 0.85 : at.way < 0 ? 1.15 : 1)
      if (at.way > 0 && at.s >= end) {
        at.s = end
        enter(at.place, now)
      } else if (
        at.way < 0 &&
        at.s <= PLACES[at.place].sat &&
        PLACES[at.then]?.sat &&
        layout.use(at.then)?.thing === layout.use(at.place).thing
      ) {
        // Something else in the same seat
        Object.assign(at, { place: at.then, then: null, way: 1 })
      } else if (at.way < 0 && at.s <= out) {
        const then = at.then
        at.then = at.place = null
        at.want = at.heading
        enter('idle', now)
        if (then && then !== 'idle') set(then, now)
      }
    }
    const k = at.place && poseAt(PLACES[at.place], at.s)
    const fromKeys = {}
    if (isAtDesk(at.place)) {
      // Each character sits as high and as close as suits it.
      k.y += (fig.atDesk.y - CHAIR.y) * (k.bend / 1.42)
      const rolled = Math.max(0, (CHAIR.x - k.x) / (CHAIR.x - CHAIR.in))
      k.x = k.x > CHAIR.x ? k.x : CHAIR.x + (fig.atDesk.x - CHAIR.x) * rolled
      fromKeys.z = k.x - KEYBOARD.x
      fromKeys.chair = Math.min(CHAIR.x, k.x)
    }
    if (k) put(at.place, k, at.s)
    let showing = 'normal'
    const t = now - at.since

    if (at.mode === 'idle') {
      go.tilt = Math.sin(now * 0.7) * 0.02
      go.look = Math.sin(now * 0.43) * 0.22 * Math.max(0, Math.sin(now * 0.19))
      if (!holding) {
        go.left += breath * 0.03
        go.right += breath * 0.03
      }
      if (now > at.next && !calm) {
        const next = routine()
        at.next = now + 4
        if (next !== 'idle') set(next, now)
      }
    } else if (at.mode === 'leave' && at.door.wait && !at.door.isOpen()) {
      // It waits for the door, out of its way.
      at.want = at.door.face
    } else if (at.mode === 'walk' || at.mode === 'leave' || at.mode === 'arrive') {
      const [x, z, y = 0] = at.path[0]
      const [dx, dz] = [x - root.position.x, z - root.position.z]
      const left = Math.hypot(dx, dz)
      if (left < 0.03) {
        at.path.shift()
        root.position.y = y
        if (!at.path.length && at.mode === 'leave') {
          at.path = [[x, z, y]]
          gone?.(at.door)
        } else if (!at.path.length) {
          const came = at.mode === 'arrive'
          const then = at.then
          at.then = null
          at.want = at.face
          if (PLACES[then]) settle(then, now)
          else enter(then ?? 'idle', now)
          if (came) at.next = now + 0.2
          if (then === 'leave')
            at.path = [...(at.door.wait ? [at.door.before] : []), ...at.door.through]
        }
      } else {
        at.want = Math.atan2(dx, dz)
        const off = Math.abs(
          Math.atan2(Math.sin(at.want - at.heading), Math.cos(at.want - at.heading)),
        )
        const step = Math.min(left, 0.55 * dt * Math.max(0, 1 - off))
        root.position.x += (dx / left) * step
        root.position.z += (dz / left) * step
        root.position.y += ((y - root.position.y) / left) * step
        const s = Math.sin(now * 8)
        go.tilt = s * 0.075
        go.y = Math.abs(s) * 0.022
        go.footL = Math.max(0, s) * 0.07
        go.footR = Math.max(0, -s) * 0.07
        if (!holding) {
          go.leftX = s * 0.45
          go.rightX = -s * 0.45
          go.bendL = go.bendR = 0.3
        }
        snap = 18
      }
    } else if (at.mode === 'wave') {
      at.want = 0.78
      go.right = 2.55 + Math.sin(t * 13) * 0.32
      go.tilt = 0.07
      go.bendR = 0
      const jump = Math.max(0, Math.sin(Math.min(t, 0.5) * 2 * Math.PI))
      go.y = jump * 0.13
      go.squash += jump * 0.05
      snap = 14
      if (t > 2.1) enter('idle', now)
    } else if (at.mode === 'dance') {
      at.want = 0.78
      const pulse = Math.abs(Math.sin(beat * Math.PI))
      const sway = Math.sin(beat * Math.PI)
      const bar = Math.floor(beat / 8) % 4
      go.y = pulse * 0.085
      go.squash = 0.95 + pulse * 0.09
      go.tilt = sway * 0.13
      go.nod = pulse * 0.1
      go.footL = Math.max(0, sway) * 0.08
      go.footR = Math.max(0, -sway) * 0.08
      if (bar === 0) {
        go.left = 0.75 + sway * 0.55
        go.right = 0.75 - sway * 0.55
      } else if (bar === 1) {
        go.left = 2.45 + sway * 0.3
        go.right = 2.45 - sway * 0.3
      } else if (bar === 2) {
        go.left = 0.5
        go.right = 0.5
        go.leftX = sway * 1.15
        go.rightX = -sway * 1.15
        go.spin = Math.sin(beat * Math.PI * 0.5) * 0.55
      } else {
        go.left = go.right = 1.5 + pulse * 0.25
        // Two turns, starting and ending facing front.
        const p = (beat % 8) / 8
        go.spin = p * p * (3 - 2 * p) * Math.PI * 4
      }
      snap = 26
    } else if (at.mode === 'work') {
      // Types in bursts, and now and then looks up to think.
      const thinking = Math.sin(now * 0.37) > 0.8
      const tap = thinking ? 0 : Math.max(0, Math.sin(now * 0.9 + 1))
      go.nod = thinking ? -0.12 : 0.1
      go.look = thinking ? 0.3 : Math.sin(now * 0.6) * 0.05
      for (const [i, hand] of hands.entries()) {
        hand.want = 1
        onKeys(hand.goal, hand.side, fig, Math.sin(now * (1.7 + i * 0.6)) * 0.8 * tap)
        hand.tap = Math.max(0, Math.sin(now * (15 + i * 2.3) + i * 2)) * 0.034 * tap
      }
    } else if (at.mode === 'desk') {
      // Types, thinks, and now and then turns round to see who is there.
      const round = now % 26
      if (round > 22.5) {
        // Round to whoever is looking, whichever way the desk faces.
        const to = 0.18 - k.face
        glance = within(Math.atan2(Math.sin(to), Math.cos(to)), 2.4)
        if (round > 23.2) showing = 'smile'
      } else {
        const thinking = Math.sin(now * 0.31) > 0.85
        const tap = thinking ? 0 : Math.max(0, Math.sin(now * 0.8 + 2))
        go.nod = thinking ? -0.1 : 0.04
        go.look = Math.sin(now * 0.5) * 0.09
        for (const [i, hand] of hands.entries()) {
          hand.want = Math.abs(at.glance) < 0.12 ? 1 : 0
          hand.goal.set(
            hand.side * (0.1 + Math.sin(now * (1.7 + i * 0.6)) * 0.04 * tap),
            KEYBOARD.y + fig.hand.deep * 0.92 - k.y,
            fromKeys.z,
          )
          hand.tap = Math.max(0, Math.sin(now * (15 + i * 2.3) + i * 2)) * 0.03 * tap
        }
      }
    } else if (at.mode === 'play') {
      // Leans into the bends, winces at a close shave, and turns round to show off a win.
      const { steer, close, won } = gameAt(now)
      const lift = won ? 0.05 + Math.abs(Math.sin(now * 6)) * 0.05 : 0
      if (won) {
        const to = 0.35 - k.face
        glance = within(Math.atan2(Math.sin(to), Math.cos(to)), 2.4)
        go.nod = -0.05
      } else {
        go.tilt = steer * 0.07
        go.look = steer * 0.06
        go.nod = close ? -0.08 : 0.02
        if (close) go.lean = -0.06
      }
      showing = won ? 'grin' : close ? 'surprised' : 'normal'
      for (const [i, hand] of hands.entries()) {
        hand.want = 1
        hand.goal.set(
          hand.side * 0.15,
          fig.desk.y + 0.17 + lift - (won ? 0 : hand.side * steer * 0.03),
          fig.desk.z + 0.15,
        )
        hand.tap = won ? 0 : Math.max(0, Math.sin(now * (9 + i * 4))) * 0.006
      }
      inUse = 'play'
    } else if (at.mode === 'book') {
      // Now and then it looks up to think about it, or likes a part.
      const thinking = Math.sin(now * 0.33) > 0.86
      inUse = 'read'
      for (const hand of hands) {
        hand.want = 1
        hand.goal.set(hand.side * 0.12, fig.desk.y + 0.2, fig.desk.z + 0.17)
      }
      go.nod = thinking ? -0.08 : 0.16
      go.look = thinking ? 0.35 : Math.sin(now * 0.9) * 0.1
      if (thinking || Math.sin(now * 0.21 + 2) > 0.8) showing = 'smile'
    } else if (at.mode === 'eat') {
      // A forkful at a time, with a good chew after each.
      const bite = t % 3.6
      const { plate } = layout.use('eat')
      const [left, right] = hands
      fig.body.updateWorldMatrix(true, false)
      left.want = right.want = 1
      left.goal.set(plate[0], plate[1] + 0.035 + fig.hand.deep, plate[2])
      fig.body.worldToLocal(left.goal)
      right.goal.copy(left.goal)
      left.goal.x -= 0.2
      left.goal.z -= 0.07
      right.goal.x += 0.07
      right.goal.y += 0.06
      right.goal.z -= 0.06
      fork = bite > 1.1 && bite < 2.2 ? 1 : 0
      dish.full = bite > 0.9 && bite < 1.95 && t < MEAL
      if (fork) {
        right.goal.copy(fig.mouth)
        right.goal.x += 0.03
        right.goal.y -= 0.1
        right.goal.z += fig.hand.deep + 0.1
      } else if (bite < 1.1) {
        right.tap = Math.sin(bite * 12) * 0.008
        go.nod = 0.14
        go.lean = 0.04
      } else {
        go.squash += Math.sin(now * 13) * 0.007
        go.look = Math.sin(now * 0.7) * 0.2
        showing = 'smile'
      }
      if (t > MEAL) {
        // All gone
        right.want = 0
        fork = 0
        showing = 'grin'
      }
      at.left = Math.max(0, 1 - t / MEAL)
    } else if (at.mode === 'cuddle') {
      // Strokes the cat, and stops for a moment now and then.
      go.nod = 0.15
      go.look = 0.06 + Math.sin(now * 0.4) * 0.1
      go.tilt = Math.sin(now * 0.8) * 0.02
      showing = Math.sin(now * 0.27) > 0.7 ? 'asleep' : 'smile'
    } else if (HABITS[at.mode]) {
      const { long, face, turn, high } = habitAt(at.mode)
      const right = hands[1]
      // Fetches something, turns round with it, and puts it back.
      const first = at.mode === 'wash' ? 4.5 : 1.3
      const has = turn === undefined || (t > first && t < long - 1.3)
      at.want = turn !== undefined && has ? turn : face
      const fetching = turn !== undefined && !has
      if (fetching) {
        right.want = t > 0.4 && t < long - 0.3 ? 1 : 0
        right.goal.set(0.16, at.mode === 'read' ? 0.86 : (high ?? 0.56), 0.42)
        if (at.mode === 'wash') right.goal.set(0.2, 0.84, 0.38)
      }
      if (at.mode === 'water') {
        pour = t > 1.2 && t < long - 1.2 ? 1 : 0
        inUse = t < long - 0.3 ? 'water' : null
        right.want = 1
        right.goal.set(0.2, 0.72 + pour * 0.12, 0.42)
        go.lean = pour * 0.07
        go.nod = 0.12
      } else if (at.mode === 'read' && has) {
        inUse = 'read'
        for (const hand of hands) {
          hand.want = 1
          hand.goal.set(hand.side * 0.12, 0.56, 0.4)
        }
        go.nod = 0.16
        go.look = Math.sin(now * 0.9) * 0.1
      } else if (at.mode === 'sip' && has) {
        inUse = 'sip'
        sup = (t - 1.3) % 4 > 2.4 ? 1 : 0
        right.want = 1
        right.goal.set(0.13, 0.54, 0.44)
        if (sup) {
          right.goal.copy(fig.mouth)
          right.goal.x += 0.045
          right.goal.y -= 0.1
          right.goal.z += fig.hand.deep + 0.07
        } else if (t > 6) showing = 'smile'
      } else if (at.mode === 'wash') {
        if (has) {
          // Teeth, with great care
          inUse = 'wash'
          right.want = 1
          right.goal.copy(fig.mouth)
          right.goal.x += 0.11 + Math.sin(now * 17) * 0.025
          right.goal.y -= 0.035
          right.goal.z += fig.hand.deep + 0.02
          go.tilt = Math.sin(now * 2.1) * 0.04
          showing = Math.floor(t * 0.7) % 2 ? 'grin' : 'smile'
        } else if (t > 0.5 && t < 3.6) {
          // Hands first
          for (const hand of hands) {
            hand.want = 1
            hand.goal.set(hand.side * (0.045 + Math.sin(now * 9) * 0.02), 0.84, 0.42)
            hand.tap = Math.sin(now * 9 + hand.side) * 0.015
          }
          go.lean = 0.08
          go.nod = 0.16
        }
      } else if (at.mode === 'gaze') {
        go.look = Math.sin(now * 0.45) * 0.3
        go.nod = -0.06
        go.tilt = Math.sin(now * 0.8) * 0.03
      } else if (at.mode === 'stroke') {
        go.lean = t > 0.5 && t < long - 0.5 ? 0.3 : 0
        go.nod = 0.15
        right.want = go.lean ? 1 : 0
        right.goal.set(0.06 + Math.sin(now * 3.2) * 0.07, 0.3, 0.44)
        showing = 'smile'
      } else if (at.mode === 'lift' || at.mode === 'put') {
        // Bends down, and the cat hops in or out of its arms.
        const down = t > 0.25 && t < 0.95
        go.lean = down ? 0.26 : 0
        go.nod = 0.15
        at.carry = at.mode === 'lift' ? t > 0.7 : t < 0.55
        for (const hand of hands) {
          hand.want = down || at.carry ? 1 : 0
          hand.goal.set(hand.side * 0.16, 0.34, 0.42)
        }
        showing = 'smile'
      } else if (at.mode === 'cook') {
        // Stirs, and now and then has a taste.
        const tasting = t % 11 > 8.6
        inUse = 'cook'
        right.want = 1
        if (tasting) {
          // Round to whoever is looking
          at.want = 0.75
          right.goal.copy(fig.mouth)
          right.goal.x += 0.06
          right.goal.y += 0.06
          right.goal.z += fig.hand.deep + 0.02
          showing = t % 11 > 9.6 ? 'smile' : 'normal'
        } else {
          right.goal.set(0.1 + Math.sin(now * 3.4) * 0.05, 1.0, 0.43 + Math.cos(now * 3.4) * 0.05)
          go.nod = 0.14
          go.tilt = Math.sin(now * 3.4) * 0.015
        }
      } else if (at.mode === 'note') {
        inUse = 'note'
        right.want = 1
        right.goal.set(0.36, 0.9 + Math.sin(now * 2.4) * 0.015, 0.2)
        go.tilt = Math.sin(now * 1.2) * 0.03
        showing = 'smile'
      }
      if (t > long) {
        const cooked = at.mode === 'cook'
        const next = at.mode === 'lift' ? 'cuddle' : at.mode === 'put' ? at.after : null
        at.after = null
        enter('idle', now)
        if (next && next !== 'idle') set(next, now)
        // It does not leave its food to get cold.
        if (cooked) at.next = now
      }
    } else if (at.mode === 'loo') {
      // Catches up with its reading, swings its feet, and is then rather pleased.
      const done = t > 11.5
      if (t > 1 && !done) {
        inUse = 'read'
        for (const hand of hands) {
          hand.want = 1
          hand.goal.set(hand.side * 0.12, 0.66, 0.4)
        }
        go.nod = 0.12
        go.look = Math.sin(now * 0.8) * 0.12
        const strain = Math.sin(now * 0.9)
        if (strain > 0.75) {
          showing = 'surprised'
          go.squash = 0.95 + Math.sin(now * 24) * 0.008
          go.look = 0
        }
      }
      if (done) {
        showing = 'grin'
        go.tilt = Math.sin(now * 5) * 0.05
      }
      go.footL = Math.max(0, Math.sin(now * 2.6)) * 0.035
      go.footR = Math.max(0, -Math.sin(now * 2.6)) * 0.035
    } else if (at.mode === 'bathe') {
      // Splashes about, and then lies back.
      const splash = Math.sin(now * 0.5) > 0.2
      showing = splash ? 'smile' : 'asleep'
      go.look = splash ? Math.sin(now * 0.7) * 0.3 : 0.1
      go.nod = splash ? 0 : -0.08
      // Both hands stay in front of it, inside the bath.
      go.left = go.right = 0.12
      go.leftX = 1.3 + (splash ? Math.max(0, Math.sin(now * 7)) * 0.4 : 0)
      go.rightX = 1.3 + (splash ? Math.max(0, -Math.sin(now * 7)) * 0.4 : 0)
    } else if (at.mode === 'nap') {
      go.squash = 1 + Math.sin(now * 1.25) * 0.016
      showing = 'asleep'
      go.nod = 0.24
      go.look = 0.12
      go.tilt = 0.07
      snap = 3
    } else if (at.mode === 'sleep') {
      go.squash = 1 + Math.sin(now * 1.25) * 0.016
      showing = 'asleep'
      go.nod = 0.22
      go.look = 0.16
      snap = 5
    }

    const cheering = now - at.cheer
    if (cheering < CHEER && showing !== 'asleep' && at.place !== 'sleep') {
      const jump = k || at.carry ? 0 : Math.abs(Math.sin(cheering * 5))
      go.y = jump * 0.12
      go.squash = 0.97 + jump * 0.07
      go.left = go.right = 2.5 + Math.sin(cheering * 15) * 0.22
      go.leftX = go.rightX = go.bendL = go.bendR = 0
      for (const hand of hands) hand.want = hand.tap = 0
      inUse = null
      showing = 'grin'
      snap = 16
    }
    at.glance = ease(at.glance, glance, dt, 3)

    if (k) {
      for (const it of ['x', 'y', 'z', 'face']) at.off[it] *= Math.exp(-dt * 6)
      root.position.set(k.x + at.off.x, k.y + at.off.y, k.z + at.off.z)
      at.heading = at.want = k.face + at.off.face + (isAtDesk(at.place) ? at.glance : 0)
      go.tuck = k.tuck
      if (at.mode === 'settle') {
        go.squash *= k.squash
        go.lean = k.lean
        go.tilt = k.tilt
        go.left = go.right = rest + k.up
        go.leftX = go.rightX = -k.back
        snap = 16
        const { slow } = PLACES[at.place]
        if (slow && at.s > slow[0] && at.s < slow[1]) {
          const most = Math.sin((Math.PI * (at.s - slow[0])) / (slow[1] - slow[0]))
          if (most > 0.35) showing = 'yawn'
          go.nod = -0.16 * most
          snap = 8
          if (at.way > 0) {
            // A yawn on the way in, behind one hand.
            hands[1].want = most > 0.25 ? 1 : 0
            hands[1].goal.copy(fig.mouth)
            hands[1].goal.x += 0.05
            hands[1].goal.y -= 0.045
            hands[1].goal.z += fig.hand.deep + 0.03
          } else if (most > 0.25) {
            // A stretch on the way out.
            go.left = go.right = 2.5
            go.squash += 0.05 * most
          }
        } else if (at.place === 'sleep' && at.s > PLACES.sleep.end - 0.5)
          showing = at.way > 0 ? 'asleep' : 'normal'
      }
    }
    for (const key of Object.keys(pose)) {
      if (key === 'spin') pose.spin = turn(pose.spin, at.mode === 'dance' ? go.spin : 0, dt, 12, 6)
      else {
        const to = ease(pose[key], go[key], dt, snap)
        // Arms take a moment, however far they have to go.
        pose[key] = SWINGS.has(key) ? pose[key] + within(to - pose[key], 9 * dt) : to
      }
    }
    if (k) {
      // These keep time with where the body is.
      pose.legL = pose.legR = k.bend
      pose.lap = k.lap
    }
    if (!k) at.heading = turn(at.heading, at.want, dt, 5)
    root.rotation.y = at.heading + pose.spin
    tip.rotation.x = k ? k.tip : 0
    hop.position.y = pose.y - HIPS
    hop.rotation.set(pose.lean, 0, pose.tilt)
    const thin = 1 / Math.sqrt(pose.squash)
    fig.body.scale.set(thin, pose.squash, thin)
    if (fig.turn) fig.turn.rotation.set(pose.nod, pose.look, 0)
    for (const [i, [foot, bend]] of [
      [pose.footL, pose.legL],
      [pose.footR, pose.legR],
    ].entries()) {
      fig.legs[i].position.y = fig.hip + foot + pose.y * 0.8 - HIPS
      fig.legs[i].rotation.x = -bend
    }

    const seated = k ? Math.min(1, k.bend / 1.42) : 0
    const lying = at.place === 'sleep' && k ? k.legs : 0
    swing(
      fig.tails,
      {
        x: root.position.x,
        y: root.position.y + pose.y,
        z: root.position.z,
        face: root.rotation.y,
        lean: pose.lean + tip.rotation.x,
        tilt: pose.tilt,
        curl: {
          armchair: ['work', 'nap', 'book', 'cuddle', 'eat', 'loo', 'bathe'].includes(at.place)
            ? seated
            : 0,
          desk: isAtDesk(at.place) ? seated : 0,
          edge: at.place === 'sleep' ? seated * (1 - lying) : 0,
          lying,
        },
        wag: ['dance', 'wave'].includes(at.mode) || cheering < CHEER ? 1 : 0,
        calm: k !== null,
      },
      now,
      dt,
    )

    const inBed = k && at.place === 'sleep'
    // The blanket is made up again behind someone who has left.
    at.edge = inBed
      ? k.edge + (at.edge - k.edge) * Math.exp(-dt * 14)
      : ease(at.edge, EDGE.made, dt, 2.5)
    const bed = layout.uses.get('sleep')
    Object.assign(rule, {
      wide: bed ? bed.thing.size[0] - 0.02 : 1.04,
      shift: bed?.shift ?? 0,
      high: fig.high,
      edge: at.edge,
      body: inBed ? k.body : 0,
      legs: inBed ? k.legs : 0,
    })
    if (inBed && k.hold > 0.05) {
      fig.body.updateWorldMatrix(true, false)
      const cover = blanketAt(rule)
      for (const hand of hands) {
        const { wide = 1.04, shift = 0 } = rule
        const [across, y, z] = cover(0.5 + (shift + hand.side * 0.135) / wide, 0.03)
        const x = (across - shift) * (layout.uses.get('sleep').frame.flip ? -1 : 1)
        hand.want = k.hold
        const [wx, wz] = layout.uses.get('sleep').frame.point(BED.x + x, BED.z + z)
        fig.body.worldToLocal(hand.goal.set(wx, y + fig.hand.deep * 0.8, wz))
      }
    } else if (inBed && k.fold > 0.05) {
      for (const hand of hands) {
        hand.want = k.fold
        hand.goal.set(hand.side * 0.15 + 0.12 - k.sweep * 0.26, 0.54, 0.36)
      }
    }
    const plated = at.plate && !at.carry
    const laying = plated && at.place === 'eat' && at.s > 0.55
    if (laying) at.table = layout.use('eat').plate
    // One that has been left stays where it is while it goes.
    if (plated) at.laid += within((laying ? 1 : 0) - at.laid, 2.5 * dt)
    const pulled = at.place === 'eat' ? gentle(Math.min(1, at.s / 0.5)) : 0
    at.pulled += within(pulled - at.pulled, 3.5 * dt)
    if (plated && !laying)
      for (const hand of hands) {
        hand.want = 1
        hand.goal.set(hand.side * 0.15, 0.5, fig.desk.z + 0.16)
      }
    at.lift = ease(at.lift, fork, dt, 9)
    if (at.carry && at.mode !== 'lift') {
      catAt(palms[0])
      for (const hand of hands) {
        hand.want = 1
        hand.goal.copy(palms[0])
        hand.goal.x += hand.side * 0.17
        hand.goal.y += 0.07
        if (at.mode === 'cuddle' && hand.side > 0 && Math.sin(now * 0.5) > -0.7) {
          // From its shoulders to its tail
          hand.goal.x = 0.03 - Math.sin(now * 2.4) * 0.09
          hand.goal.y += 0.08 + fig.hand.deep
        }
      }
    }
    for (const [i, hand] of hands.entries()) {
      const arm = fig.arms[i]
      arm.swing(
        i ? pose.right : pose.left,
        i ? pose.rightX : pose.leftX,
        i ? pose.bendR : pose.bendL,
      )
      if (hand.want && hand.amount < 0.02) arm.hand(hand.to)
      if (hand.want) hand.to.lerp(hand.goal, 1 - Math.exp(-dt * 14))
      hand.amount += within(hand.want - hand.amount, 3.5 * dt)
      hand.to.y += hand.tap
      arm.reach(hand.to, gentle(hand.amount))
      hand.to.y -= hand.tap
      arm.hand(palms[i])
    }
    const shown = [inUse, plated && 'plate', at.mode === 'eat' && t < MEAL && 'fork']
    Object.assign(dish, { lift: at.lift, left: at.left, on: at.table, laid: gentle(at.laid) })
    props.update(shown, palms, { pour, tip: sup * 0.7, plant: soil(), dish }, now, dt)
    if (k && isAtDesk(at.place)) at.chair = fromKeys.chair
    fig.tuck(pose.tuck)
    lap.visible = pose.lap > 0.02
    lap.scale.setScalar(Math.max(0.01, pose.lap))
    const as = at.place ?? (at.mode === 'settle' ? 'idle' : at.mode)
    const doing = MODES.includes(as) ? as : (DRESSED[as] ?? 'idle')
    for (const { when, object, tail } of fig.items)
      object.visible = when.includes(doing) && (!tail || tail.fitsBed || lying < 0.5)
    if (fig.held) {
      // Each has times of its own, and the last one stays until it has been put away.
      if (holding)
        for (const { when, object } of fig.inHand) object.visible = when.includes(at.mode)
      fig.held.visible = pose.hold > 0.02
      fig.held.scale.setScalar(Math.max(0.01, pose.hold))
    }

    if (now > at.blink) at.blink = now + 2 + Math.random() * 3.5
    const left = at.blink - now
    const lid = left < 0.14 ? 0.1 + Math.abs(left - 0.07) * 9 : 1
    for (const eye of fig.eyes) eye.scale.y = Math.min(1, lid)
    fig.show(
      at.mode === 'dance'
        ? Math.floor(beat / 8) % 2
          ? 'grin'
          : 'smile'
        : at.mode === 'wave'
          ? t < 0.45
            ? 'surprised'
            : 'smile'
          : showing,
    )
  }

  return {
    root,
    update,
    set,
    jump,
    wear,
    get mode() {
      return at.mode
    },
    get look() {
      return look
    },
    /** The middle of the head, for the speech bubble and for taps. */
    head: (out) => tip.localToWorld(out.set(0, 0.95 - HIPS, 0)),
    /** Its lap, for when that is nobody's business. */
    seatOf: (out) => tip.localToWorld(out.set(0, 0.1, 0.2)),
    /** Gives it a plate of food, to take to the table. */
    serve: () => Object.assign(at, { plate: true, left: 1, laid: 0 }),
    /** Whether it has a plate, on the way to the table or at it. */
    get serving() {
      return at.plate
    },
    /** What it is on its way to do in this room, if anything. */
    get bound() {
      return at.after ?? at.then
    },
    /** How far the chair at the table is pulled out, 0 to 1. */
    get pulled() {
      return at.pulled
    },
    /** Whether it has the cat, and where that is held. */
    get carrying() {
      return at.carry
    },
    arms(out) {
      fig.body.updateWorldMatrix(true, false)
      return fig.body.localToWorld(catAt(out))
    },
    /** Throws its arms up, whatever it is doing, unless it is asleep. */
    cheer: (now) => (at.cheer = now),
    /** Where the chair at the desk is, and how high it is for whoever lives here. */
    get chair() {
      const { frame } = layout.uses.get('desk')
      const middle = frame.point(at.chair, CHAIR.z)
      return {
        x: middle[0],
        z: middle[1],
        turn: isAtDesk(at.place) && at.s > 1.1 ? at.heading : frame.face(CHAIR.face),
        high: fig.atDesk.y + 0.2,
        behind: fig.atDesk.behind,
      }
    },
    leave,
    live,
    get door() {
      return at.door
    },
    get layout() {
      return layout
    },
    /** Which way the head of the bed is, and how the blanket is shifted for a wide one. */
    get bed() {
      return layout.uses.get('sleep')
    },
    /** When it began what it is doing now. */
    get since() {
      return at.since
    },
    /** How far into a place the character is, 0 to 1. */
    get seat() {
      return at.place ? at.s / PLACES[at.place].end : 0
    },
    /** How the blanket lies. */
    get cover() {
      return rule
    },
    /** For checking: where the hands, head and feet are. */
    points: () => (
      root.updateMatrixWorld(true),
      [
        ...fig.arms.map((a) => fig.body.localToWorld(a.hand(new THREE.Vector3()))),
        tip.localToWorld(new THREE.Vector3(0, 0.95 - HIPS, 0)),
        ...fig.legs.map((l) => l.localToWorld(new THREE.Vector3(0, -HIPS, 0))),
      ]
    ),
    get inner() {
      return { fig, hands, lap, at }
    },
    get place() {
      return at.place
    },
  }
}
