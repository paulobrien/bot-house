import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { readCharacter } from './character.js'
import jolly from './characters/jolly.json'
import { thin } from './fur.js'
import { makeDoorway } from './doorway.js'
import { OWN_HABITS, SAME, STINTS, mealAt, partOfDay, restsFor } from './habits.js'
import { makeMusic } from './music.js'
import { SEASON_NAMES, WEATHERS, seasonOf } from './outside.js'
import { proofSheet } from './proof.js'
import { houseOf } from './house.js'
import { makeMosaic } from './mosaic.js'
import { makeResident } from './resident.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { DECOR } from './decor.js'
import { EDGE } from './bed.js'
import { readHome, usualHome } from './home.js'
import { layoutOf } from './plan.js'
import { later } from './paint.js'
import { makeStage } from './stage.js'

export { DECOR } from './decor.js'

// This folder knows nothing about the page it is on. The Muse Room site and BotDeck's Room widget both use it.

/** The character that every room starts with, as a file. */
export const DEFAULT_CHARACTER = jolly

/**
 * How finely it draws: the share of the fur's layers, the most dots for each of the page's, how
 * many frames one drawing of the shadows lasts, and the least time between two frames. It goes down these on a device that cannot keep up.
 */
const LEVELS = [
  { fur: 1, ratio: 2, shadows: 1, frame: 31 }, // 30 a second at most
  { fur: 0.6, ratio: 2, shadows: 2, frame: 31 },
  { fur: 0.6, ratio: 1.5, shadows: 2, frame: 31 },
  { fur: 0.4, ratio: 1.2, shadows: 2, frame: 47 },
  { fur: 0.3, ratio: 0.8, shadows: 3, frame: 63 },
]
/** From this level on, a doorway has only a bit of passage behind it, as the next room is drawn too. */
const NO_VIEW = 3
/** After slow frames that last this long together, more or less in a row, it goes down one. */
const SLOW_MS = 3000
/** How long it paints for at a time, when a room is got ready while another is on show. */
const PAINT_MS = 8
/** The most that one frame counts for, as a page that was away for a while is not slow. */
const MOST_MS = 1000
// How far off, beside the usual distance
const NEAREST = 0.3
const FURTHEST = 1.2
const LEAST_HOUSE = 0.55

export const timeOfDay = (hours) =>
  hours >= 8 && hours < 16
    ? 'day'
    : (hours >= 16 && hours < 19) || (hours >= 6 && hours < 8)
      ? 'evening'
      : 'night'

/** Where it is seen from at first, and how far one press of an arrow key turns it. */
const FRONT = { round: Math.PI / 4, up: 1.1 }
/** The same for the whole house, which is open at the front. */
const AHEAD = { round: 0.24, up: 1.36 }
const TURN = 0.1

/**
 * Draws a room into an element, which it fills. Nothing is drawn until `play` is first called, even
 * to pause it, so that nobody sees it before it has its character and settings.
 *
 * - `clock` gives the time as `{ hours, minutes, month }`, with January as 1
 * - `bubble` is an element for what the character says, and `words` gives the text for `hello`,
 *   `work`, `sleep`, `busy`, `note`, `cheer`, `loo`, `bathe`, `play`, `book`, `eat` or `cuddle`
 * - `view` is where it is seen from and whether the curtains are closed, as `viewed` gave it.
 *   `viewed` is called when that changes
 * - `pressed` is called with `record`, `board` or `note` when someone touches one. The room sees to
 *   the lamp, curtains, globe and cat itself
 * - `whole`, in `view`, is for the whole house at once. It is only for a home of several rooms
 * - `zoom` lets the wheel, two fingers or `+` and `-` zoom, for a room that has a page to itself
 * - `drawn` is called once it can be seen
 * - `home` is a file of rooms, and `decor` what its owner chose from `DECOR`, to start with. They can be
 *   changed with `furnish` and `decorate`, which do nothing if they are given the same again
 * - `moved` is called when it shows another room
 * - `lost` is called if the browser takes the drawing away. The room is then of no more use
 *
 * If the page lets the element have the keyboard, the arrow keys turn the room and Home puts it back.
 */
export function makeRoom(
  holder,
  {
    clock,
    bubble,
    words,
    drawn,
    lost,
    view,
    viewed,
    pressed,
    moved,
    decor = {},
    home: firstHome = null,
    zoom = false,
  },
) {
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    stencil: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.setClearColor(0, 0)
  holder.append(canvas)

  const maker = new THREE.PMREMGenerator(renderer)
  const surroundings = new RoomEnvironment()
  const environment = maker.fromScene(surroundings, 0.04).texture
  surroundings.dispose()
  maker.dispose()

  // ---- The rooms ----
  /** What the owner has chosen for the usual room, and the file of their own rooms, if they have one. */
  const chosen = Object.fromEntries(Object.entries(DECOR).map(([name, [first]]) => [name, first]))
  /** Takes on new choices, and says whether any of them are. */
  function choose(next) {
    const fresh = Object.keys(DECOR).filter(
      (name) => DECOR[name].includes(next[name]) && next[name] !== chosen[name],
    )
    for (const name of fresh) chosen[name] = next[name]
    return fresh.length > 0
  }
  choose(decor)
  const known = (file) => (file ? JSON.stringify(file) : null)
  const first = firstHome && readHome(firstHome).home
  let ownHome = first ? known(firstHome) : null
  /** One for each room. Only the one it is in is drawn, and each is built when it is first needed. */
  const listed = (home) =>
    home.rooms.map((room) => ({ name: room.name, room, layout: layoutOf(room), stage: null }))
  let rooms = listed(first || readHome(usualHome(chosen)).home)
  let here = rooms[0]
  let house = houseOf(rooms.map(({ room }) => room))
  const placeOf = (one) => house.at.get(one.room)
  const doorOf = ({ has }, { thing }) => has.doors?.find((door) => door.thing === thing)
  const ways = new WeakMap()
  /** With `slowly`, its pictures are left for `paintSome`. Anyone else has it finished at once. */
  function build(one, slowly = false) {
    if (!slowly) one.ready = true
    if (one.stage) {
      if (!slowly) paintSome(one, Infinity)
      return one.stage
    }
    // Each room keeps shadows of its own, and there can be many rooms.
    const shadows = rooms.length > 1 && level > 0 ? 1024 : 2048
    ;[one.stage, one.pictures] = later(() =>
      makeStage(renderer, clock, one.room, environment, { shadows }),
    )
    if (!slowly) paintSome(one, Infinity)
    one.footing = one.stage.under(0, 0, 1.05, 0.95, 0.5)
    one.footing.position.y = 0.027
    one.footing.renderOrder = 2
    thin(one.stage.scene, LEVELS[level].fur)
    for (const door of one.layout.doors) doorOf(one.stage, door)?.hang(hanging(one, door).side)
    return one.stage
  }
  /** Paints what a room still needs, for about this many milliseconds. True once there is no more. */
  function paintSome(one, most) {
    const until = performance.now() + most
    for (const picture of one.pictures) {
      picture()
      one.pictures.delete(picture)
      if (performance.now() > until) break
    }
    return one.pictures.size === 0
  }
  /**
   * How a door hangs, which has to be the same from both of its rooms: the side its hinges are on,
   * and where to stand in this room to open it. There is nowhere if something would be in its way,
   * and then it opens in to the next room.
   */
  function hanging(one, door) {
    if (ways.has(door)) return ways.get(door)
    const there = rooms.find(({ name }) => name === door.to)
    const back = there.layout.doors.find((d) => d.to === one.name && d.thing.is === 'door')
    const ends = [{ of: one, door, sign: 1 }]
    if (back) ends.push({ of: there, door: back, sign: -1 })
    // The same answer from either room
    ends.sort((a, b) => rooms.indexOf(a.of) - rooms.indexOf(b.of))
    const cost = (side) =>
      ends.reduce((sum, { door: d, sign }) => {
        // From where the room is seen, a door on this side does not hide its doorway.
        const best = d.thing.wall === 'left' ? 1 : -1
        return sum + (d.pull(side * sign) ? 0 : 4) + (side * sign === best ? 0 : 1)
      }, 0)
    const first = ends[0].sign
    const side = cost(first) <= cost(-first) ? first : -first
    const way = { side, wait: door.pull(side) }
    ways.set(door, way)
    return way
  }
  /** The door to go through first, on the way to another room. */
  function doorTo(there) {
    const ways = here.layout.doors.map((door) => [door, door.to])
    const seen = new Set([here.name])
    for (const [door, name] of ways) {
      if (name === there.name) return door
      if (seen.has(name)) continue
      seen.add(name)
      for (const next of rooms.find((r) => r.name === name).layout.doors) ways.push([door, next.to])
    }
    return null
  }
  // Phones and tablets are small enough that finer fur would not be seen, and run on a battery.
  let level = matchMedia('(pointer: coarse)').matches ? 1 : 0
  // It is painted once it is known what there is to show.
  let stage = build(here, true)
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 80)

  let choice = 'clock'
  let wants = 'routine'
  let time = timeOfDay(clock().hours)
  let part = partOfDay(clock().hours)
  /** Whether its assistant is at work just now, and whether it has a note to hold up. */
  let busy = false
  let noted = false
  let shownNote = false
  let rested = false
  /** Whether it is told when its assistant is at work, so that typing can be kept for that. */
  let helps = false
  let sat = null
  let last = null
  const pick = (choices) => choices[Math.floor(Math.random() * choices.length)]
  /** Where it works: at the desk in office hours, and otherwise in the armchair with a laptop. */
  const workplace = () => (part === 'office' ? 'desk' : 'work')
  const INSTEAD = { desk: 'work', work: 'desk', sleep: 'nap', nap: 'work' }
  /** What it goes to another room for. */
  const isElsewhere = (mode) =>
    Boolean(INSTEAD[mode] || SAME[mode] || mode === 'eat') || OWN_HABITS.includes(mode)
  const isAnywhere = (mode) => rooms.some((r) => r.layout.has(mode))
  /** The meal that it is time for, and the last ones that it cooked and had. */
  const meal = () => mealAt(clock().hours, choice)
  let cooked = null
  let eaten = null
  /** What to do about a meal: cook it, and then eat it at a table. Null once it has. */
  const hungry = () => {
    const now = meal()
    if (!now || eaten === now) return null
    if (cooked !== now && isAnywhere('cook')) return 'cook'
    return isAnywhere('eat') ? 'eat' : null
  }
  /** Something to do, now and then in another room. If it can eat, it cooks only for a meal. */
  const habit = () => {
    const cooks = !isAnywhere('eat')
    const from = (list) =>
      OWN_HABITS.filter(
        (name) =>
          name !== last && (name !== 'cook' || cooks) && list.some((r) => r.layout.has(name)),
      )
    const [near, all] = [from([here]), from(rooms)]
    return (last = pick(near.length && Math.random() < 0.5 ? near : all) ?? 'walk')
  }
  /** Something to sit down to, or a stroll. Not the same twice running. */
  const rest = () =>
    (sat = pick(
      restsFor(part, helps).filter((mode) => mode === 'walk' || (mode !== sat && isAnywhere(mode))),
    ))
  /** What it is on its way to do in another room, and the room. */
  let errand = null
  /** Does something, going to another room for it if need be. */
  function go(mode) {
    const elsewhere = isElsewhere(mode)
    if (mode === 'eat' && resident.mode !== 'eat') resident.serve()
    if (elsewhere) {
      while (!isAnywhere(mode) && INSTEAD[mode]) {
        const next = INSTEAD[mode]
        if (next === 'desk' && !isAnywhere('desk')) return resident.set('idle', now)
        mode = next
      }
    }
    // On its way through a door, what can be done anywhere is for the room beyond.
    if (!elsewhere && isPassing()) return void (errand = { there: null, mode })
    const there = elsewhere && !here.layout.has(mode) ? nearest((r) => r.layout.has(mode)) : here
    head(there ?? here, mode)
  }
  function nearest(wanted) {
    const line = [here]
    for (const one of line) {
      if (wanted(one)) return one
      for (const { to } of one.layout.doors) {
        const next = rooms.find((r) => r.name === to)
        if (!line.includes(next)) line.push(next)
      }
    }
    return null
  }
  const isPassing = () => resident.mode === 'leave' || resident.mode === 'arrive'
  function head(there, mode) {
    if (there === here) {
      if (isPassing()) return void (errand = { there, mode })
      errand = null
      return resident.set(mode, now)
    }
    errand = { there, mode }
    if (!playing) {
      enter(there, null)
      errand = null
      return resident.jump(mode, now)
    }
    const door = doorTo(there)
    if (door.thing.is === 'door' && !door.thing.open) {
      const it = doorOf(stage, door)
      const { wait } = hanging(here, door)
      if (it.open < 0.01) it.inward = !!wait
      // One that is still closing the other way opens as it is walked up to, so there is no wait.
      const waits = it.inward ? wait : null
      resident.leave({ ...door, wait: waits, isOpen: () => it.open > 0.93 }, now)
    } else resident.leave(door, now)
    // If it cannot be, it is made ready as the door opens.
    if (playing) prepare(rooms.find(({ name }) => name === door.to))
  }
  /** Puts other rooms in place of these, and carries on with the day in them. */
  function refurnish(home) {
    const old = rooms
    const next = listed(home)
    // One room is no house to look at. This needs the rooms that are still here.
    const closes = whole && next.length < 2
    if (closes) showWhole(false, true)
    errand = null
    through = null
    fade = 0
    resident.root.removeFromParent()
    rooms = next
    house = houseOf(rooms.map(({ room }) => room))
    enter(rooms[0], null)
    for (const { stage } of old) {
      // What a game has taken the place of is not in the room to be found.
      stage?.play(false, now)
      if (stage) clear(stage.scene)
    }
    settleIn(settle())
    still()
    // Whoever is told may ask for these rooms again, so they have to be in place, and be kept.
    if (closes) queueMicrotask(() => gone || tell())
  }
  /** Lets the graphics card forget what was in a room. */
  const clear = (scene) =>
    scene.traverse((thing) => {
      thing.geometry?.dispose()
      thing.shadow?.dispose?.()
      if (thing.isInstancedMesh) thing.dispose()
      for (const material of [thing.material].flat()) {
        material?.map?.dispose()
        material?.dispose()
      }
    })
  /** Shows another room, with whoever lives here coming in by its door. */
  function enter(there, door) {
    through = null
    const from = here
    if (from.stage && from !== there) tidy(from)
    here = there
    stage = build(there, true)
    if (whole && from !== there && placeOf(from)) {
      // Everything is measured from the room it is in, so the camera moves to stay where it was.
      gap.copy(placeOf(from)).sub(placeOf(there))
      controls.target.add(gap)
      camera.position.add(gap)
    }
    stage.scene.add(resident.root)
    stage.outside.set(seenOutside)
    stage.pinUp(pinned)
    stage.tick()
    build(there)
    stage.curtains(closed, 1)
    stage.light(time, 1, { lamp, power: part === 'office' ? 1 : 0 })
    resident.live(there.layout, door, now)
    size()
    moved?.(there.name)
  }
  /** Leaves a room as it is when nobody is in it. */
  function tidy({ stage, footing, layout }) {
    footing.visible = false
    for (const z of stage.zeds) z.visible = false
    stage.fill.position.set(0, 1.5, 0)
    stage.drawBlanket({ edge: EDGE.made, body: 0, legs: 0 }, 0)
    if (stage.has.cup) stage.has.cup.visible = true
    stage.rest()
    stage.play(false, now)
    stage.pull(0)
    for (const { pet } of stage.has.pets ?? []) pet.hold?.(false, tip, 0, 0)
    stage.confetti.clear()
    for (const puff of stage.has.steam ?? []) puff.visible = false
    for (const run of stage.has.run ?? []) run(now, { bathing: 0, washing: false })
    // In the whole house it can still be seen, and closes by itself.
    if (!whole) for (const door of layout.doors) doorOf(stage, door)?.swing(0)
  }
  // Going through a door: the picture fades out near one door and in again near the other.
  const FADE = 0.38
  let fade = 0
  let through = null
  function pass(door) {
    if (through) return
    through = { to: rooms.find((r) => r.name === door.to), from: here.name }
  }
  function fading(dt) {
    if (through) {
      // In the whole house there is nothing to hide: it goes out of one room and into the next.
      fade = whole ? 1 : Math.min(1, fade + dt / FADE)
      if (fade === 1) {
        const { to, from } = through
        const back = to.layout.doors.find((d) => d.to === from)
        const out = resident.door
        enter(to, back)
        // It comes in through a door that is open already, on the side that it was opened from.
        if (back.thing.is === 'door') doorOf(stage, back)?.swing(1, !out.wait)
        if (whole) return void (fade = 0)
        focus.set(back.before[0], 1, back.before[1])
        push = 1
        moveCamera(1)
      }
    } else if (fade) fade = Math.max(0, fade - dt / FADE)
    canvas.style.opacity = fade ? String(1 - fade * fade * (3 - 2 * fade)) : ''
  }
  /** Ends a walk through a door at once, so that a room that stops is not left half faded. */
  function arrive() {
    if (through) {
      enter(through.to, null)
      resident.jump('idle', now)
    }
    fade = 0
    canvas.style.opacity = ''
  }
  /** Where the picture leans in to, at a door, and how much. */
  const focus = new THREE.Vector3()
  let push = 0
  /** What to do next when left alone: small things about the room, sitting down to something, and sleep at night. */
  const next = () => {
    if (wants !== 'routine') return wants === 'work' ? workplace() : wants
    if (busy) return 'desk'
    shownNote = noted && !shownNote
    if (shownNote) return 'note'
    if (part === 'bed') return 'sleep'
    const food = hungry()
    if (food) return food
    rested = !rested
    return rested ? habit() : rest()
  }
  const routine = () => {
    if (errand) head(errand.there ?? here, errand.mode)
    else go(next())
    return 'idle'
  }
  const resident = makeResident(readCharacter(jolly).character, {
    routine,
    layout: here.layout,
    gone: pass,
  })
  stage.scene.add(resident.root)

  // ---- The camera ----
  const controls = new OrbitControls(camera, canvas)
  Object.assign(controls, {
    enableDamping: true,
    dampingFactor: 0.07,
    enablePan: false,
    // Zooming is below, because the room follows whoever it is close to.
    enableZoom: false,
    minPolarAngle: 0.7,
    maxPolarAngle: 1.42,
    minAzimuthAngle: 0.12,
    maxAzimuthAngle: 1.45,
  })
  // A finger moving up or down scrolls the page that the room is on.
  canvas.style.touchAction = zoom ? 'none' : 'pan-y'
  const middle = new THREE.Vector3(0, 0.95, 0)
  const target = middle.clone()
  const gap = new THREE.Vector3()
  let close = false
  let slow = 0
  let frames = 0
  let reach = 16
  /** Whether the whole house is showing, how near it is, and which way its rooms were seen from before. */
  let whole = false
  let nearHouse = 1
  let seenBefore = null
  const within = (value, least, most, usual) =>
    Number.isFinite(value) ? Math.min(most, Math.max(least, value)) : usual
  let closed = view?.curtains === true
  let near = within(view?.near, NEAREST, FURTHEST, 1)
  gap.setFromSphericalCoords(
    reach,
    within(view?.up, controls.minPolarAngle, controls.maxPolarAngle, FRONT.up),
    within(view?.round, controls.minAzimuthAngle, controls.maxAzimuthAngle, FRONT.round),
  )
  camera.position.copy(middle).add(gap)
  controls.target.copy(middle)

  /** How far off a camera has to be to see the whole of a room. */
  function farFrom([wide, deep], { fov, aspect }) {
    // A room of 6 by 6 is about 9.1 across from corner to corner, and 6.9 high.
    const big = (wide + deep) / 12
    const seen = Math.tan((fov * Math.PI) / 360) * 2
    return Math.max((9.1 * big) / aspect, 7.8 * (0.25 + 0.75 * big)) / seen
  }
  /** How far off it has to be to see every corner of the house, from ahead. */
  function farFromHouse({ fov, aspect }) {
    const half = Math.tan((fov * Math.PI) / 360)
    const back = new THREE.Vector3().setFromSphericalCoords(1, AHEAD.up, AHEAD.round)
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize()
    const above = back.clone().cross(right)
    const corner = new THREE.Vector3()
    let far = 0
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5)
      corner.multiply(corner.clone().fromArray(house.size)).multiplyScalar(1.07)
      const across = Math.abs(corner.dot(right)) / (half * aspect)
      far = Math.max(far, corner.dot(back) + Math.max(across, Math.abs(corner.dot(above)) / half))
    }
    return far
  }
  /** What the picture was last made to fit. */
  let fitted = ''
  function size() {
    const { clientWidth: w, clientHeight: h } = holder
    if (!w || !h) return false
    const ratio = Math.min(devicePixelRatio, LEVELS[level].ratio)
    // Setting it clears the picture and makes room for a new one, even for the size it is already.
    if (
      renderer.getPixelRatio() !== ratio ||
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    )
      renderer.setDrawingBufferSize(w, h, ratio)
    fitted = `${w} ${h} ${ratio}`
    camera.aspect = w / h
    const seen = Math.tan((camera.fov * Math.PI) / 360) * 2
    if (whole) reach = farFromHouse(camera) * nearHouse
    // From far off, what is close to the camera is not worth the finer steps.
    camera.near = whole ? 1 : 0.1
    camera.far = whole ? 300 : 80
    camera.updateProjectionMatrix()
    if (whole) return true
    const all = farFrom(here.room.size, camera)
    reach = close ? Math.min(all, Math.max(5.6, 2 / (seen * camera.aspect))) : all
    reach *= near
    return true
  }
  /** Which way the head of the bed is. */
  const upBed = new THREE.Vector3()
  const headward = () => {
    const { angle } = resident.bed.thing
    return upBed.set(-Math.sin(angle), 0, -Math.cos(angle))
  }
  /** Where the camera has to look, and how far from it. */
  function aim() {
    if (whole) return void target.copy(house.middle).sub(placeOf(here))
    target.copy(close ? resident.root.position : middle)
    if (!close) return void target.lerp(focus, push * 0.55)
    if (resident.place === 'sleep') target.addScaledVector(headward(), 0.45 * resident.seat)
    target.y = resident.place === 'sleep' ? 0.75 : 0.68 + resident.root.position.y
  }
  function moveCamera(amount) {
    aim()
    const shift = target.sub(controls.target).multiplyScalar(amount)
    controls.target.add(shift)
    camera.position.add(shift)
    gap.copy(camera.position).sub(controls.target)
    const far = gap.length()
    const want = close || whole ? reach : reach * (1 - 0.3 * push)
    camera.position
      .copy(controls.target)
      .addScaledVector(gap.normalize(), far + (want - far) * amount)
  }

  /** How far the keys have asked it to turn, that it has not turned yet. */
  const asked = { round: 0, up: 0 }
  const angles = new THREE.Spherical()
  function turnCamera(amount) {
    if (!asked.round && !asked.up) return
    angles.setFromVector3(gap.copy(camera.position).sub(controls.target))
    angles.theta += asked.round * amount
    angles.phi += asked.up * amount
    // `controls` keeps it within the walls.
    camera.position.copy(controls.target).add(gap.setFromSpherical(angles))
    for (const way of ['round', 'up']) {
      asked[way] *= 1 - amount
      if (Math.abs(asked[way]) < 0.001) asked[way] = 0
    }
  }

  const ROOM_LIMITS = [0.12, 1.45, 0.7, 1.42]
  const limit = ([least, most, high, low]) =>
    Object.assign(controls, {
      minAzimuthAngle: least,
      maxAzimuthAngle: most,
      minPolarAngle: high,
      maxPolarAngle: low,
    })
  /** Goes out to see the whole house, or back in to the room that it is in. */
  function showWhole(on, quietly = false) {
    on = on && rooms.length > 1
    if (on === whole) return
    const angles = { round: controls.getAzimuthalAngle(), up: controls.getPolarAngle() }
    const to = on ? AHEAD : (seenBefore ?? FRONT)
    if (on) seenBefore = angles
    whole = on
    nearHouse = 1
    if (on) limit([0.03, 1.45, 0.7, 1.52])
    else {
      limit(ROOM_LIMITS)
      if (level > levelBefore) lighten(levelBefore)
    }
    levelBefore = level
    asked.round = to.round - angles.round
    asked.up = to.up - angles.up
    for (const one of rooms) one.stale = 2.5
    if (through) fade = 0
    push = 0
    size()
    if (!playing) {
      turnCamera(1)
      moveCamera(1)
    }
    if (quietly) return
    still()
    tell()
  }
  /** Builds a room that nobody is in, if it is not there yet. */
  function furnishEmpty(one, slowly) {
    if (!one.stage) {
      build(one, true)
      tidy(one)
      one.stage.outside.set(seenOutside)
      one.stage.pinUp(pinned)
      one.stage.tick()
      one.stale = 2.5
    }
    // Only now, so that nothing is painted twice.
    if (!slowly) build(one)
  }
  /** Moves a room on that nobody is in, before it is drawn. */
  function carryOn(one, dt) {
    // One that has not been seen for a while is at once as it should be.
    const by = (speed) => (dt && one.frame === frames - 1 ? 1 - Math.exp(-dt * speed) : 1)
    one.stage.light(time, by(2.6), { lamp, power: 0 })
    one.stage.curtains(closed, by(3))
    one.stage.outside.move(now, dt)
    for (const door of one.stage.has.doors ?? [])
      if (door.open) door.swing(door.open * (1 - by(3.2)))
    for (const { pet } of one.stage.has.pets ?? []) pet.update(now, dt)
    for (const run of one.stage.has.run ?? []) run(now, { bathing: 0, washing: false })
    one.frame = frames
    one.old ||= one.stale > 0 || (!dt && !redrawing)
    one.stale = dt ? Math.max(0, (one.stale ?? 0) - dt) : 0
  }
  /**
   * Gets a room ready to be seen while another is on show, a little at a time. Building, painting
   * and the graphics card would otherwise stop everything for a second as it is first drawn.
   */
  function prepare(one) {
    if (one.ready) return
    one.preparing ??= getReady(one)
      // What is left is done when it is first drawn.
      .catch(() => {
        if (one.stage) paintSome(one, Infinity)
        one.ready = !!one.stage
      })
      .finally(() => (one.preparing = null))
  }
  async function getReady(one) {
    const aside = () => gone || !playing || one.ready || !rooms.includes(one)
    const frame = () => new Promise((done) => requestAnimationFrame(done))
    furnishEmpty(one, true)
    const { scene } = one.stage
    do {
      await frame()
      // Whoever needs it now has painted the rest, or will.
      if (aside()) return
    } while (!paintSome(one, PAINT_MS))
    const pictures = new Set()
    scene.traverse(({ material }) => {
      for (const { map } of [material ?? []].flat()) if (map) pictures.add(map)
    })
    // The lights that are on decide what the graphics card needs.
    carryOn(one, 0)
    await renderer.compileAsync(scene, camera)
    for (const picture of pictures) {
      if (aside()) return
      const isNew = !sent.has(picture.source)
      renderer.initTexture(picture)
      sent.add(picture.source)
      if (isNew) await frame()
    }
    one.ready = true
  }
  /** The pictures that the graphics card has been sent. Rooms share many of them. */
  const sent = new WeakSet()
  const look = makeDoorway(renderer)
  /** What is behind a door that is open, or opening: the room, and the door that leads back. Null if nothing is drawn there. */
  function beyond(one, { thing, open }) {
    if (level >= NO_VIEW || !thing.to || !(thing.open || open > 0.002)) return null
    // In the whole house, the next room is there already.
    if (whole && thing.wall === 'left' && house.beside.has(one.room)) return null
    const there = rooms.find((r) => r.name === thing.to)
    const back = there?.layout.doors.find((d) => d.to === one.name && d.thing.is === 'door')
    // The whole house appears a room at a time, and the doors to those to come wait for them.
    if (whole && playing && !there?.ready) return null
    return back ? { there, back: back.thing } : null
  }
  /** Whether the shadows in a room have to be drawn again. They are kept until they are. */
  function needsShadows(one) {
    const { old } = one
    one.old = false
    return old
  }
  /** Draws what can be seen through the doors of a room, before the room itself. */
  function lookThrough(one, dt) {
    for (const door of one.stage.has.doors ?? []) {
      const seen = beyond(one, door)
      door.passage.visible = !seen
      if (!seen) continue
      const { there } = seen
      furnishEmpty(there)
      if (there !== here && there.frame !== frames) carryOn(there, dt)
      const back = there.stage.has.doors.find(({ thing }) => thing === seen.back)
      for (const { place } of [door, back]) place.updateWorldMatrix(true, false)
      renderer.shadowMap.needsUpdate = needsShadows(there)
      there.stage.opposite.visible = true
      look(camera, door.place.matrixWorld, back.place.matrixWorld, there.stage.scene)
      there.stage.opposite.visible = false
    }
  }

  let levelBefore = level
  const eye = new THREE.Vector3()
  /** Draws all of the rooms as one picture. Each has its own light, so each is drawn by itself, in its place. */
  function drawHouse(dt) {
    renderer.autoClear = false
    renderer.clear()
    const from = placeOf(here)
    eye.copy(camera.position)
    // They appear one after another, so that the page does not stop while they are all built.
    for (const one of rooms) {
      if (one.ready) continue
      if (!playing) furnishEmpty(one)
      else {
        prepare(one)
        break
      }
    }
    for (const one of rooms) if (one.ready && one !== here) carryOn(one, dt)
    const seeFrom = (one) => {
      camera.position.copy(eye).add(from).sub(placeOf(one))
      camera.updateMatrixWorld()
    }
    for (const one of rooms) {
      if (!one.ready) continue
      seeFrom(one)
      lookThrough(one, dt)
    }
    for (const one of rooms) {
      if (!one.ready) continue
      seeFrom(one)
      const doors = house.beside.has(one.room) ? (one.stage.has.doors ?? []) : []
      for (const { thing, passage } of doors) if (thing.wall === 'left') passage.visible = false
      renderer.shadowMap.needsUpdate = needsShadows(one)
      renderer.clearStencil()
      renderer.render(one.stage.scene, camera)
      for (const { thing, passage } of doors) if (thing.wall === 'left') passage.visible = true
    }
    camera.position.copy(eye)
    camera.updateMatrixWorld()
    renderer.autoClear = true
  }

  // ---- What it shows ----
  let now = 0
  /** Whether someone has turned the lamp on or off, until the light changes. Null if not. */
  let lamp = null
  let spin = 0
  let steamy = 0
  let saidUntil = 0
  const tip = new THREE.Vector3()
  const hush = () => {
    saidUntil = 0
    bubble.hidden = true
  }
  function say(what) {
    bubble.textContent = words(what)
    bubble.hidden = false
    saidUntil = now + 2.4
  }

  function draw(dt) {
    now += dt
    const t = now
    if (dt) {
      const { mode } = resident
      const stint = STINTS[mode]
      const over = stint && t - resident.since > stint
      if (mode === 'cook' && t - resident.since > 15) cooked = meal()
      if (over && mode === 'eat') eaten = meal()
      // Hands are washed, whoever asked.
      if (over && mode === 'loo') go(isAnywhere('wash') ? 'wash' : settle())
      else if (over && mode === 'bathe' && (wants !== 'routine' || busy)) go(settle())
      else if (wants === 'routine' && !busy && over) go(habit())
      resident.update(t, dt, music.beat(t))
    }
    fading(dt)
    // Doors open for whoever is close to them and on their way through.
    const passing = resident.mode === 'leave' || resident.mode === 'arrive'
    for (const door of stage.has.doors ?? []) {
      const far = Math.hypot(
        door.thing.x - resident.root.position.x,
        door.thing.z - resident.root.position.z,
      )
      const bound = errand || passing
      const mine = resident.door?.to === door.thing.to
      let open = (bound && mine && far < (passing ? 1.1 : 0.95)) || (passing && far < 0.75)
      // One that opens in to the room does so when it is out of the way, and stays open until it is again.
      if (door.inward)
        open = (resident.mode === 'leave' && mine) || (door.open > 0.02 && far < 1.25)
      door.swing(door.open + (open - door.open) * (dt ? 1 - Math.exp(-dt * 3.2) : 1))
    }
    if (resident.mode === 'leave') {
      const { x, z } = resident.door.thing
      focus.set(x, 1 + resident.root.position.y * 0.6, z)
    }
    push += ((resident.mode === 'leave' ? 1 : 0) - push) * (dt ? 1 - Math.exp(-dt * 2.2) : 1)
    const soon = dt ? 1 - Math.exp(-dt * 2.6) : 1
    const atDesk = ['desk', 'play'].includes(resident.place)
    stage.light(time, soon, {
      lamp,
      // It turns the lamp down for bed.
      dim: resident.place === 'sleep' ? 1 - 0.8 * resident.seat : resident.mode === 'nap' ? 0.6 : 1,
      power: atDesk || part === 'office' ? 1 : 0,
    })
    stage.play(resident.place === 'play' && resident.seat > 0.85, t)
    stage.curtains(closed, dt ? 1 - Math.exp(-dt * 3) : 1)
    stage.seat?.put(resident.chair)
    stage.pull(resident.pulled)
    // Its mug is on the table until it is picked up.
    const sipping = resident.mode === 'sip' ? t - resident.since : 0
    if (stage.has.cup) stage.has.cup.visible = !(sipping > 1.3 && sipping < 9.7)
    spin *= Math.exp(-dt * 0.8)
    const { globe, pets = [], record, armOf, steam } = stage.has
    if (globe) globe.rotation.y += spin * dt
    const cat = pets.find(({ is, stroked }) => stroked && is === 'cat')
    cat?.pet.hold(resident.carrying, resident.arms(tip), resident.root.rotation.y, dt)
    for (const { pet, stroked } of pets) {
      // It looks up when it is picked up, and now and then while it is stroked.
      const fuss = resident.mode === 'cuddle' && Math.sin(t * 0.45) > 0.4
      if (stroked && (resident.mode === 'lift' || fuss)) pet.wake(t)
      if (stroked && resident.mode === 'stroke' && t - resident.since > 1) pet.wake(t)
      const { x, z } = pet.root.position
      const near = Math.hypot(x - resident.root.position.x, z - resident.root.position.z) < 1.1
      pet.update(t, dt, near && !['sleep', 'nap'].includes(resident.mode))
    }
    const washed = t - resident.since
    for (const run of stage.has.run ?? [])
      run(t, {
        bathing: resident.place === 'bathe' ? Math.min(1, resident.seat * 1.5) : 0,
        washing: resident.mode === 'wash' && washed > 0.6 && washed < 3.8,
      })
    if (steam) {
      steamy += ((resident.mode === 'cook' ? 1 : 0.25) - steamy) * Math.min(1, dt)
      stage.has.pan.getWorldPosition(tip)
      steam.forEach((puff, i) => {
        const p = (t * 0.32 + i / 4) % 1
        puff.position.copy(tip)
        puff.position.x += Math.sin(p * 5 + i * 2) * 0.04
        puff.position.y += 0.14 + p * 0.5
        puff.scale.setScalar(0.1 + p * 0.2)
        puff.material.opacity = Math.sin(p * Math.PI) * 0.45 * steamy
        puff.visible = true
      })
    }
    stage.confetti.update(t, dt)
    const { position } = resident.root
    const { footing } = here
    footing.position.x = position.x
    footing.position.z = position.z
    footing.visible = position.y > -0.05 && position.y < 0.2 && resident.place !== 'bathe'
    const lying = resident.place === 'sleep' ? resident.seat : 0
    stage.fill.position.set(position.x + 0.95 - lying * 0.6, 1.5 + lying * 0.25, position.z + 1.05)
    if (lying) stage.fill.position.addScaledVector(headward(), lying * 1.1)
    stage.drawBlanket(resident.cover, t)
    const asleep = resident.mode === 'sleep' || resident.mode === 'nap'
    stage.zeds.forEach((z, i) => {
      const p = (t * 0.28 + i / 3) % 1
      z.visible = asleep
      if (!asleep) return
      resident.head(z.position)
      z.position.x += 0.2 + Math.sin(p * 5 + i) * 0.05
      z.position.y += 0.28 + p * 0.55
      z.scale.setScalar(0.1 + p * 0.1)
      z.material.opacity = Math.sin(p * Math.PI)
    })
    const dancing = resident.mode === 'dance'
    if (dancing && record) record.rotation.y -= dt * 3.2
    if (armOf) armOf.rotation.y += ((dancing ? -0.62 : 0) - armOf.rotation.y) * Math.min(1, dt * 5)
    stage.outside.move(t, dt)

    moveCamera(dt ? 1 - Math.exp(-dt * 3.5) : 1)
    turnCamera(dt ? 1 - Math.exp(-dt * 9) : 1)
    controls.update()
    frames++
    // Turning a still room moves nothing in it.
    here.old ||= dt ? frames % LEVELS[level].shadows === 0 : !redrawing
    if (whole) drawHouse(dt)
    else {
      renderer.autoClear = false
      renderer.clear()
      camera.updateMatrixWorld()
      const { toneMappingExposure } = renderer
      lookThrough(here, dt)
      renderer.toneMappingExposure = toneMappingExposure
      renderer.shadowMap.needsUpdate = needsShadows(here)
      renderer.render(stage.scene, camera)
      renderer.autoClear = true
    }
    guard()
    if (!seen) {
      seen = true
      drawn?.()
    }

    if (bubble.hidden) return
    if (t > saidUntil) return hush()
    resident.head(tip)
    tip.y += 0.47
    tip.project(camera)
    const x = ((tip.x + 1) / 2) * holder.clientWidth
    const y = ((1 - tip.y) / 2) * holder.clientHeight
    bubble.style.translate = `${x}px ${y}px`
  }

  const mosaic = makeMosaic(holder, canvas)
  /** Covers its lap while it is on the toilet. */
  function guard() {
    if (resident.place !== 'loo' || resident.seat < 0.38) return void mosaic.hide()
    resident.seatOf(tip)
    const far = tip.distanceTo(camera.position)
    tip.project(camera)
    const { clientWidth: w, clientHeight: h } = canvas
    // As wide as 60 cm is from here
    const wide = (0.6 * h) / (2 * far * Math.tan((camera.fov * Math.PI) / 360))
    mosaic.cover(((tip.x + 1) / 2) * w, ((1 - tip.y) / 2) * h, wide)
  }

  // ---- Playing and pausing ----
  function lighten(next) {
    level = Math.min(LEVELS.length - 1, next)
    slow = 0
    for (const one of rooms) if (one.stage) thin(one.stage.scene, LEVELS[level].fur)
    size()
  }
  thin(stage.scene, LEVELS[level].fur)
  let ready = false
  let seen = false
  let playing = false
  let gone = false
  let loud = false
  const music = makeMusic()
  let before = 0
  /** Draws once if nothing else is about to. */
  const still = () => {
    if (ready && !playing && !gone && holder.clientWidth) draw(0)
  }
  function frame(ms) {
    const { frame: least } = LEVELS[level]
    if (before && ms - before < least) return
    const passed = before ? ms - before : 16
    slow = passed > least * 1.55 ? slow + Math.min(passed, MOST_MS) : Math.max(0, slow - passed)
    if (slow > SLOW_MS && level < LEVELS.length - 1) lighten(level + 1)
    before = ms
    draw(Math.min(0.1, passed / 1000))
  }
  function sound() {
    // Browsers allow no sound before someone has touched the page.
    const allowed = navigator.userActivation?.hasBeenActive ?? true
    if (playing && wants === 'dance') music.start(loud && allowed, now)
    else music.stop()
  }
  const touched = () => loud && sound()
  document.addEventListener('pointerup', touched, { once: true })
  function settle() {
    if (wants !== 'routine') return wants === 'work' ? workplace() : wants
    if (busy) return 'desk'
    if (part === 'bed') return 'sleep'
    if (noted) return 'note'
    return helps ? rest() : workplace()
  }
  /** Is at once where it should be, for a room that is still. */
  function settleIn(mode) {
    errand = null
    while (INSTEAD[mode] && !isAnywhere(mode))
      mode = mode === 'work' && !isAnywhere('desk') ? 'idle' : INSTEAD[mode]
    const there =
      isElsewhere(mode) && isAnywhere(mode) && !here.layout.has(mode)
        ? nearest((r) => r.layout.has(mode))
        : here
    if (there !== here) enter(there, null)
    resident.jump(mode, now)
  }
  /** Follows a change of time or of what is wanted: by moving there, or at once in a still room. */
  function follow() {
    const mode = settle()
    if (playing) go(mode)
    else settleIn(mode)
    still()
  }
  function tick() {
    stage.tick()
    const { hours } = clock()
    const [light, now] = [choice === 'clock' ? timeOfDay(hours) : choice, partOfDay(hours, choice)]
    if (light !== time) {
      lamp = null
      for (const one of rooms) one.stale = 2.5
    }
    if (whole) for (const one of rooms) if (one !== here) one.stage?.tick()
    const moved = now !== part
    time = light
    part = now
    lookOut()
    // The same meal comes round again tomorrow.
    if (!meal()) cooked = eaten = null
    const follows = moved && (wants === 'routine' || wants === 'work')
    if (follows) follow()
    return follows
  }
  let sky = {}
  let seenOutside = { season: 'winter', weather: null }
  let pinned = null
  /** What the window shows: the season, and the weather if it is known. Returns whether it changed. */
  function lookOut() {
    const { month = new Date().getMonth() + 1 } = clock()
    const before = seenOutside
    seenOutside = {
      season: SEASON_NAMES.includes(sky.season) ? sky.season : seasonOf(month, sky.south),
      weather: WEATHERS.includes(sky.weather) ? sky.weather : null,
    }
    stage.outside.set(seenOutside)
    return seenOutside.season !== before.season || seenOutside.weather !== before.weather
  }
  let minutes

  let redrawing = false
  controls.addEventListener('change', () => {
    // A still room turns only while it is dragged. Drawing it moves the camera, which comes back here.
    if (playing || !turning || redrawing) return
    redrawing = true
    still()
    redrawing = false
  })
  let turning = false
  let settling
  controls.addEventListener('start', () => {
    turning = true
    controls.enableDamping = playing
  })
  const tell = () =>
    viewed?.({
      // How a room is seen is kept, and the house always starts from the front.
      ...(whole
        ? (seenBefore ?? FRONT)
        : { round: controls.getAzimuthalAngle(), up: controls.getPolarAngle() }),
      near,
      curtains: closed,
      whole,
    })
  /** It goes on turning for a moment after it is let go. */
  function tellSoon() {
    clearTimeout(settling)
    settling = setTimeout(tell, 500)
  }
  controls.addEventListener('end', () => {
    turning = false
    tellSoon()
  })
  function zoomBy(amount) {
    if (whole) {
      // All the way in is into the room.
      if (amount < 1 && nearHouse === LEAST_HOUSE) {
        near = 1
        return showWhole(false)
      }
      const next = within(nearHouse * amount, LEAST_HOUSE, 1.15, 1)
      if (next === nearHouse) return
      nearHouse = next
      size()
      return still()
    }
    // All the way out, and then more, is the whole house.
    if (amount > 1 && near === FURTHEST) return showWhole(true)
    const next = within(near * amount, NEAREST, FURTHEST, 1)
    if (next === near) return
    near = next
    size()
    still()
    tellSoon()
  }
  const fingers = new Map()
  const spread = () => {
    const [a, b] = [...fingers.values()]
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  if (zoom) {
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault()
        zoomBy(Math.exp(Math.max(-100, Math.min(100, event.deltaY)) * 0.0015))
      },
      { passive: false },
    )
    canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch')
        fingers.set(event.pointerId, [event.clientX, event.clientY])
    })
    canvas.addEventListener('pointermove', (event) => {
      if (!fingers.has(event.pointerId)) return
      const was = fingers.size === 2 && spread()
      fingers.set(event.pointerId, [event.clientX, event.clientY])
      if (was) zoomBy(was / Math.max(1, spread()))
    })
    for (const end of ['pointerup', 'pointercancel']) {
      canvas.addEventListener(end, (event) => fingers.delete(event.pointerId))
    }
  }

  /** Turns it the way that dragging does. */
  function steer(event) {
    if (event.target !== holder || event.ctrlKey || event.metaKey || event.altKey || !ready) return
    const { key } = event
    if (key === 'ArrowLeft') asked.round += TURN
    else if (key === 'ArrowRight') asked.round -= TURN
    else if (key === 'ArrowUp') asked.up += TURN
    else if (key === 'ArrowDown') asked.up -= TURN
    else if (key === 'Home') {
      const front = whole ? AHEAD : FRONT
      asked.round = front.round - controls.getAzimuthalAngle()
      asked.up = front.up - controls.getPolarAngle()
      near = nearHouse = 1
      size()
    } else if (zoom && ['+', '=', '-'].includes(key)) {
      event.preventDefault()
      return zoomBy(key === '-' ? 1.1 : 1 / 1.1)
    } else return
    event.preventDefault()
    still()
    tellSoon()
  }
  holder.addEventListener('keydown', steer)

  const ray = new THREE.Raycaster()
  const spot = new THREE.Vector2()
  const around = new THREE.Box3()
  let down = [0, 0]
  /** What is under a point on the page: `character`, one of `stage.things`, or null. */
  function under(event) {
    const page = canvas.getBoundingClientRect()
    spot.set(
      ((event.clientX - page.left) / page.width) * 2 - 1,
      1 - ((event.clientY - page.top) / page.height) * 2,
    )
    ray.setFromCamera(spot, camera)
    resident.head(tip).lerp(resident.root.position, 0.35)
    if (ray.ray.distanceToPoint(tip) < 0.42) return 'character'
    let [found, nearest] = [null, Infinity]
    if (whole) {
      for (const one of rooms) {
        const [w, d] = one.room.size
        const base = gap.copy(placeOf(one)).sub(placeOf(here))
        around.min.set(base.x - w / 2, base.y, base.z - d / 2)
        around.max.set(base.x + w / 2, base.y + 3.1, base.z + d / 2)
        if (!ray.ray.intersectBox(around, tip)) continue
        const far = tip.distanceTo(ray.ray.origin)
        if (far < nearest) [found, nearest] = [`room:${one.name}`, far]
      }
      return found
    }
    for (const { name, box } of stage.things) {
      if (name === 'cat' && resident.carrying) continue
      if (!ray.ray.intersectBox(box, tip)) continue
      const far = tip.distanceTo(ray.ray.origin)
      if (far < nearest) [found, nearest] = [name, far]
    }
    return found
  }
  const isLit = () => lamp ?? time !== 'day'
  const isBurning = () => (stage.has.fires ?? []).some((fire) => fire.visible)
  function touch(thing) {
    if (thing === 'character') return greet()
    for (const one of rooms) one.stale = 2.5
    if (thing === 'lamp') lamp = !isLit()
    else if (thing === 'curtains') {
      closed = !closed
      tell()
    } else if (thing === 'globe') spin = 9
    else if (thing === 'cat' || thing === 'dog') {
      for (const { is, pet } of stage.has.pets ?? []) if (is === thing) pet.wake(now)
    } else if (thing === 'fire') {
      const lit = isBurning()
      for (const fire of stage.has.fires ?? []) fire.visible = !lit
    } else if (thing === 'toilet' || thing === 'bath') {
      const mode = thing === 'toilet' ? 'loo' : 'bathe'
      if (here.layout.has(mode)) playing ? go(mode) : settleIn(mode)
    } else if (thing.startsWith('room:')) {
      // The room that it is in opens, and it goes to any other.
      const name = thing.slice(5)
      if (name === here.name) showWhole(false)
      else visit(name)
    } else if (thing.startsWith('door:')) visit(thing.slice(5))
    else pressed?.(thing)
    still()
  }
  /** Something to do in a room that it was sent to, so that it does not turn round and leave. */
  function somethingIn({ layout }) {
    if (wants !== 'routine' || busy) return 'walk'
    const can = [...OWN_HABITS, ...restsFor(part, helps)].filter(
      (mode) => mode !== 'walk' && mode !== last && mode !== sat && layout.has(mode),
    )
    return pick(can) ?? 'walk'
  }
  /** Goes to a room, and does something there. */
  function visit(name) {
    const there = rooms.find((r) => r.name === name)
    if (!there) return
    if (playing || there === here) head(there, somethingIn(there))
    else {
      errand = null
      enter(there, null)
      resident.jump('idle', now)
    }
    still()
  }
  canvas.addEventListener('pointerdown', (event) => (down = [event.clientX, event.clientY]))
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || event.buttons || !ready) return
    canvas.style.cursor = under(event) ? 'pointer' : ''
  })
  canvas.addEventListener('pointerup', (event) => {
    if (Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 6 || !ready) return
    const thing = under(event)
    if (thing) touch(thing)
  })
  function greet() {
    if (!playing) return
    const { mode, place } = resident
    if (mode === 'note') return pressed?.('note')
    if (mode === 'desk') return say(busy ? 'busy' : 'work')
    if (mode === 'work') return say('work')
    if (['loo', 'bathe', 'play', 'book', 'eat'].includes(mode)) return say(mode)
    if (resident.carrying) return say('cuddle')
    if (mode === 'sleep' || mode === 'nap') return say('sleep')
    if (mode !== 'dance' && !place && !resident.serving) resident.set('wave', now)
    say('hello')
  }
  function photo() {
    const [w, h, label] = [1000, 800, 40]
    const across = rooms.length > 1 ? 2 : 1
    const sheet = Object.assign(document.createElement('canvas'), {
      width: w * across,
      height: (h + label) * Math.ceil(rooms.length / across),
    })
    const c = sheet.getContext('2d')
    c.fillStyle = '#f4efe6'
    c.fillRect(0, 0, sheet.width, sheet.height)
    const lens = new THREE.PerspectiveCamera(camera.fov, w / h, 0.1, 80)
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    for (const [i, one] of rooms.entries()) {
      const { scene, light, curtains, tick } = build(one)
      tick()
      light('day', 1, { dim: 1, power: 0 })
      curtains(false, 1)
      for (const { passage } of one.stage.has.doors ?? []) passage.visible = true
      if (one !== here) {
        one.stage.outside.set(seenOutside)
        tidy(one)
      }
      const far = farFrom(one.room.size, lens)
      lens.position.setFromSphericalCoords(far, FRONT.up, FRONT.round).add(middle)
      lens.lookAt(middle)
      renderer.shadowMap.needsUpdate = true
      renderer.render(scene, lens)
      const [x, y] = [(i % across) * w, Math.floor(i / across) * (h + label)]
      c.drawImage(canvas, x, y + label)
      c.fillStyle = '#1b1b1b'
      c.font = '600 22px system-ui, sans-serif'
      c.fillText(one.name, x + 16, y + 28)
    }
    size()
    // The next drawing puts this room's light and curtains back, and those that follow the others'.
    for (const one of rooms) one.stale = 2.5
    stage.light(time, 1, { lamp })
    stage.curtains(closed, 1)
    if (!playing) still()
    return sheet
  }
  canvas.addEventListener('webglcontextlost', () => {
    if (gone) return
    api.dispose()
    lost()
  })

  const watch = new ResizeObserver(() => {
    const had = fitted
    if (!size()) return
    // It always says the size once at the start, which a still room has been drawn at already.
    if (fitted === had) return
    moveCamera(1)
    still()
  })
  watch.observe(holder)
  lookOut()
  settleIn(settle())
  build(here)
  // The room that it began with is built, but has never been drawn if it is in another.
  for (const one of rooms) if (one !== here) one.ready = false
  if (view?.whole) {
    size()
    // It does not know its own angles until it has been asked to look.
    controls.update()
    showWhole(true, true)
    turnCamera(1)
    moveCamera(1)
  }

  const api = {
    /** Moves, or stops moving and drawing. */
    play(on) {
      if (gone) return
      const first = !ready
      ready = true
      if (first && !on) {
        // Before the first picture, so that it is not drawn once more at the right size.
        if (size()) moveCamera(1)
        still()
      }
      if (on === playing) return
      if (!on) arrive()
      playing = on
      before = 0
      controls.enableDamping = on
      clearInterval(minutes)
      if (on) {
        minutes = setInterval(tick, 15_000)
        tick()
      } else hush()
      sound()
      renderer.setAnimationLoop(on ? frame : null)
      // It may have been half way through a door, and is now in the room beyond.
      if (!on) still()
    },
    /**
     * What is outside: a `season` in place of the one it is, `south` for the other half of the
     * world, and the `weather` if it is known, as one of `WEATHERS`.
     */
    setOutside(next) {
      sky = next ?? {}
      if (lookOut()) still()
    },
    /** The names of the rooms, and which is showing. */
    rooms: () => ({ names: rooms.map((r) => r.name), here: here.name }),
    /** Has it go to a room. */
    visit,
    /**
     * Changes the rooms for those in a file, or for the usual one if there is none. Returns what is
     * wrong with the file, if anything, and then leaves the rooms as they are.
     */
    furnish(file) {
      const next = known(file)
      if (next === ownHome) return []
      const { home, problems } = readHome(file ?? usualHome(chosen))
      if (!home) return problems
      ownHome = next
      refurnish(home)
      return []
    },
    /** What the owner has chosen from `DECOR`. It is only for the usual room. */
    decorate(next) {
      if (choose(next) && !ownHome) refurnish(readHome(usualHome(chosen)).home)
    },
    /** Every room by day, as one picture to compare with what it was made from. */
    photo,
    /** Puts these on the noticeboard. Null is for one with nothing to read. */
    pinUp(texts) {
      if (JSON.stringify(texts) === JSON.stringify(pinned)) return
      pinned = texts
      stage.pinUp(texts)
      still()
    },
    /**
     * Whether its assistant is doing something, which it does at the desk. Null is for not knowing,
     * and then it keeps office hours.
     */
    setBusy(next) {
      if (gone) return
      const changed = helps !== (next !== null)
      helps = next !== null
      const on = Boolean(next)
      if (on === busy) {
        if (changed && wants === 'routine' && part !== 'bed') follow()
        return
      }
      busy = on
      if (wants !== 'routine') return
      follow()
      if (on && playing) say('busy')
    },
    /** Whether there is a note to hold up. It does not get out of bed for that. */
    setNote(on) {
      if (gone || on === noted) return
      noted = on
      if (wants !== 'routine' || busy) return
      const showing = [resident.mode, resident.bound, errand?.mode].includes('note')
      if (on ? part !== 'bed' : showing) follow()
    },
    /** Something good has happened. */
    cheer() {
      if (!playing) return
      stage.confetti.burst(resident.head(tip))
      resident.cheer(now)
      if (resident.mode !== 'sleep') say('cheer')
    },
    /**
     * The same as clicking `character`, `lamp`, `curtains`, `record`, `globe`, `cat`, `board` or
     * `note`, for those who cannot.
     */
    touch,
    /** What has been turned on or closed, and the names of what there is to touch in this room. */
    state: () => ({
      lamp: isLit(),
      curtains: closed,
      fire: isBurning(),
      /** Whether it shows the whole house, which only a home of several rooms has. */
      whole,
      things: [...new Set(stage.things.map(({ name }) => name))].filter(
        (name) => !name.startsWith('door:'),
      ),
    }),
    /** `clock`, or always `day`, `evening` or `night`. */
    setTime(next) {
      if (next === choice) return
      choice = next
      // Following it has drawn it.
      if (!tick()) still()
    },
    /** `work`, `sleep` or `dance`, or `routine` for whatever suits the time. */
    ask(next) {
      if (next === wants) return
      wants = next
      sound()
      follow()
    },
    sound(on) {
      loud = on
      sound()
    },
    closeUp(on) {
      if (Boolean(on) === close) return
      if (on) showWhole(false)
      close = Boolean(on)
      size()
      still()
    },
    /** Shows the whole house at once, if there is more than one room. */
    wholeHouse: (on) => showWhole(on),
    /**
     * Changes the character for one from a file, or for Jolly if there is none. Returns what is wrong
     * with the file, if anything. How it looks is for `measure.js` to check, which takes seconds.
     */
    wear(file) {
      const { character, problems } = readCharacter(file ?? jolly)
      if (problems.length) return problems
      try {
        resident.wear(character)
        thin(resident.root, LEVELS[level].fur)
      } catch (error) {
        return [error.message]
      }
      if (!playing) settleIn(settle())
      still()
      return []
    },
    /** The character from every side, as a picture to compare with those it was made from. */
    picture: () => proofSheet(renderer, resident.look, environment),
    dispose() {
      if (gone) return
      // First of all, or stopping would draw it once more, and build any rooms that are not there yet.
      gone = true
      playing = false
      clearInterval(minutes)
      hush()
      sound()
      renderer.setAnimationLoop(null)
      clearTimeout(settling)
      document.removeEventListener('pointerup', touched)
      holder.removeEventListener('keydown', steer)
      watch.disconnect()
      mosaic.remove()
      controls.dispose()
      look.dispose()
      for (const { stage } of rooms) {
        // What a game has taken the place of is not in the room to be found.
        stage?.play(false, now)
        if (stage) clear(stage.scene)
      }
      environment.dispose()
      renderer.dispose()
      // Browsers allow only a few 3D views at once, and are slow to notice that one is finished with.
      renderer.forceContextLoss()
      canvas.remove()
    },
    /** For checking it. */
    inside: {
      get stage() {
        return stage
      },
      get rooms() {
        return rooms
      },
      go,
      errand: () => errand,
      resident,
      renderer,
      camera,
      controls,
      draw,
      under,
      lighten,
      now: () => now,
      level: () => level,
    },
  }
  return api
}
