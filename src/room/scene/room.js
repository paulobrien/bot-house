import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { readCharacter } from './character.js'
import jolly from './characters/jolly.json'
import { thin } from './fur.js'
import { OWN_HABITS, STINTS, partOfDay } from './habits.js'
import { makeMusic } from './music.js'
import { SEASON_NAMES, WEATHERS, seasonOf } from './outside.js'
import { proofSheet } from './proof.js'
import { makeResident } from './resident.js'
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
/** After slow frames that last this long together, more or less in a row, it goes down one. */
const SLOW_MS = 3000
/** The most that one frame counts for, as a page that was away for a while is not slow. */
const MOST_MS = 1000
// How far off, beside the usual distance
const NEAREST = 0.3
const FURTHEST = 1.2

export const timeOfDay = (hours) =>
  hours >= 8 && hours < 16
    ? 'day'
    : (hours >= 16 && hours < 19) || (hours >= 6 && hours < 8)
      ? 'evening'
      : 'night'

/** Where it is seen from at first, and how far one press of an arrow key turns it. */
const FRONT = { round: Math.PI / 4, up: 1.1 }
const TURN = 0.1

/**
 * Draws a room into an element, which it fills. Nothing is drawn until `play` is first called, even
 * to pause it, so that nobody sees it before it has its character and settings.
 *
 * - `clock` gives the time as `{ hours, minutes, month }`, with January as 1
 * - `bubble` is an element for what the character says, and `words` gives the text for `hello`,
 *   `work`, `sleep`, `busy`, `note` or `cheer`
 * - `view` is where it is seen from and whether the curtains are closed, as `viewed` gave it.
 *   `viewed` is called when that changes
 * - `pressed` is called with `record`, `board` or `note` when someone touches one. The room sees to
 *   the lamp, curtains, globe and cat itself
 * - `zoom` lets the wheel, two fingers or `+` and `-` zoom, for a room that has a page to itself
 * - `drawn` is called once it can be seen
 * - `lost` is called if the browser takes the drawing away. The room is then of no more use
 *
 * If the page lets the element have the keyboard, the arrow keys turn the room and Home puts it back.
 */
export function makeRoom(
  holder,
  { clock, bubble, words, drawn, lost, view, viewed, pressed, zoom = false },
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

  const stage = makeStage(renderer, clock)
  const { scene } = stage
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
  let last = null
  const pick = (choices) => choices[Math.floor(Math.random() * choices.length)]
  /** Where it works: at the desk in office hours, and otherwise in the armchair with a laptop. */
  const workplace = () => (part === 'office' ? 'desk' : 'work')
  const habit = () => {
    const others = OWN_HABITS.filter(
      (name) => name !== last && (name !== 'stroke' || stage.cat.root.visible),
    )
    return (last = pick(others))
  }
  /** What to do next when left alone: work, small things about the room, and sleep at night. */
  const routine = () => {
    if (wants !== 'routine') return wants === 'work' ? workplace() : wants
    if (busy) return 'desk'
    shownNote = noted && !shownNote
    if (shownNote) return 'note'
    if (part === 'bed') return 'sleep'
    rested = !rested
    if (rested) return habit()
    if (part === 'office') return 'desk'
    return pick(['work', 'work', 'walk', 'nap', habit()])
  }
  const resident = makeResident(readCharacter(jolly).character, { routine })
  scene.add(resident.root)
  const footing = stage.under(0, 0, 1.05, 0.95, 0.5)
  footing.position.y = 0.027
  footing.renderOrder = 2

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
  // Phones and tablets are small enough that finer fur would not be seen, and run on a battery.
  let level = matchMedia('(pointer: coarse)').matches ? 1 : 0
  let slow = 0
  let frames = 0
  let reach = 16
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
    camera.updateProjectionMatrix()
    const seen = Math.tan((camera.fov * Math.PI) / 360) * 2
    // The room is about 9.1 across from corner to corner, and 6.9 high.
    const whole = Math.max(9.1 / camera.aspect, 7.8) / seen
    reach = close ? Math.min(whole, Math.max(5.6, 2 / (seen * camera.aspect))) : whole
    reach *= near
    return true
  }
  /** Where the camera has to look, and how far from it. */
  function aim() {
    target.copy(close ? resident.root.position : middle)
    if (!close) return
    if (resident.place === 'sleep') target.z -= 0.45 * resident.seat
    target.y = resident.place === 'sleep' ? 0.75 : 0.68 + resident.root.position.y
  }
  function moveCamera(amount) {
    aim()
    const shift = target.sub(controls.target).multiplyScalar(amount)
    controls.target.add(shift)
    camera.position.add(shift)
    gap.copy(camera.position).sub(controls.target)
    const far = gap.length()
    camera.position
      .copy(controls.target)
      .addScaledVector(gap.normalize(), far + (reach - far) * amount)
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

  // ---- What it shows ----
  let now = 0
  /** Whether someone has turned the lamp on or off, until the light changes. Null if not. */
  let lamp = null
  let spin = 0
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
      if (wants === 'routine' && !busy && stint && t - resident.since > stint)
        resident.set(habit(), t)
      resident.update(t, dt, music.beat(t))
    }
    const soon = dt ? 1 - Math.exp(-dt * 2.6) : 1
    const atDesk = resident.place === 'desk'
    stage.light(time, soon, {
      lamp,
      // It turns the lamp down for bed.
      dim: resident.place === 'sleep' ? 1 - 0.8 * resident.seat : resident.mode === 'nap' ? 0.6 : 1,
      power: atDesk || part === 'office' ? 1 : 0,
    })
    stage.curtains(closed, dt ? 1 - Math.exp(-dt * 3) : 1)
    stage.seat.put(resident.chair)
    // Its mug is on the table until it is picked up.
    const sipping = resident.mode === 'sip' ? t - resident.since : 0
    stage.cup.visible = !(sipping > 1.3 && sipping < 9.7)
    spin *= Math.exp(-dt * 0.8)
    stage.globe.rotation.y += spin * dt
    if (resident.mode === 'stroke' && t - resident.since > 1) stage.cat.wake(t)
    stage.cat.update(t, dt)
    stage.confetti.update(t, dt)
    const { position } = resident.root
    footing.position.x = position.x
    footing.position.z = position.z
    footing.visible = position.y < 0.2
    const lying = resident.place === 'sleep' ? resident.seat : 0
    stage.fill.position.set(
      position.x + 0.95 - lying * 0.6,
      1.5 + lying * 0.25,
      position.z + 1.05 - lying * 1.1,
    )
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
    if (dancing) stage.record.rotation.y -= dt * 3.2
    stage.armOf.rotation.y += ((dancing ? -0.62 : 0) - stage.armOf.rotation.y) * Math.min(1, dt * 5)
    stage.outside.move(t, dt)

    moveCamera(dt ? 1 - Math.exp(-dt * 3.5) : 1)
    turnCamera(dt ? 1 - Math.exp(-dt * 9) : 1)
    controls.update()
    if (!dt || frames++ % LEVELS[level].shadows === 0) renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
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

  // ---- Playing and pausing ----
  function lighten(next) {
    level = Math.min(LEVELS.length - 1, next)
    slow = 0
    thin(scene, LEVELS[level].fur)
    size()
  }
  thin(scene, LEVELS[level].fur)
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
    return noted ? 'note' : workplace()
  }
  /** Follows a change of time or of what is wanted: by moving there, or at once in a still room. */
  function follow() {
    const mode = settle()
    if (playing) resident.set(mode, now)
    else resident.jump(mode, now)
    still()
  }
  function tick() {
    stage.tick()
    const { hours } = clock()
    const [light, now] = [choice === 'clock' ? timeOfDay(hours) : choice, partOfDay(hours, choice)]
    if (light !== time) lamp = null
    const moved = now !== part
    time = light
    part = now
    lookOut()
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
      round: controls.getAzimuthalAngle(),
      up: controls.getPolarAngle(),
      near,
      curtains: closed,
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
      asked.round = FRONT.round - controls.getAzimuthalAngle()
      asked.up = FRONT.up - controls.getPolarAngle()
      near = 1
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
  let down = [0, 0]
  /** What is under a point on the page: `character`, one of `stage.things`, or null. */
  function under(event) {
    const box = canvas.getBoundingClientRect()
    spot.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    )
    ray.setFromCamera(spot, camera)
    resident.head(tip).lerp(resident.root.position, 0.35)
    if (ray.ray.distanceToPoint(tip) < 0.42) return 'character'
    let [found, nearest] = [null, Infinity]
    for (const { name, box: around } of stage.things) {
      if (name === 'cat' && !stage.cat.root.visible) continue
      if (!ray.ray.intersectBox(around, tip)) continue
      const far = tip.distanceTo(ray.ray.origin)
      if (far < nearest) [found, nearest] = [name, far]
    }
    return found
  }
  const isLit = () => lamp ?? time !== 'day'
  function touch(thing) {
    if (thing === 'character') return greet()
    if (thing === 'lamp') lamp = !isLit()
    else if (thing === 'curtains') {
      closed = !closed
      tell()
    } else if (thing === 'globe') spin = 9
    else if (thing === 'cat') stage.cat.wake(now)
    else pressed?.(thing)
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
    if (mode === 'sleep' || mode === 'nap') return say('sleep')
    if (mode !== 'dance' && !place) resident.set('wave', now)
    say('hello')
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
  resident.jump(settle(), now)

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
    },
    /**
     * What is outside: a `season` in place of the one it is, `south` for the other half of the
     * world, and the `weather` if it is known, as one of `WEATHERS`.
     */
    setOutside(next) {
      sky = next ?? {}
      if (lookOut()) still()
    },
    /** What the owner has chosen from `DECOR`. */
    decorate(next) {
      if (stage.decorate(next)) still()
    },
    /** Puts these on the noticeboard. Null is for one with nothing to read. */
    pinUp(texts) {
      if (JSON.stringify(texts) === JSON.stringify(pinned)) return
      pinned = texts
      stage.pinUp(texts)
      still()
    },
    /** Whether its assistant is doing something, which it does at the desk. */
    setBusy(on) {
      if (on === busy) return
      busy = on
      if (wants !== 'routine') return
      follow()
      if (on && playing) say('busy')
    },
    /** Whether there is a note to hold up. It does not get out of bed for that. */
    setNote(on) {
      if (on === noted) return
      noted = on
      if (wants !== 'routine' || busy) return
      if (on ? part !== 'bed' : resident.mode === 'note') follow()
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
    /** What has been turned on or closed. */
    state: () => ({ lamp: isLit(), curtains: closed }),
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
      close = Boolean(on)
      size()
      still()
    },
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
      if (!playing) resident.jump(settle(), now)
      still()
      return []
    },
    /** The character from every side, as a picture to compare with those it was made from. */
    picture: () => proofSheet(renderer, resident.look, scene.environment),
    dispose() {
      if (gone) return
      api.play(false)
      gone = true
      clearTimeout(settling)
      document.removeEventListener('pointerup', touched)
      holder.removeEventListener('keydown', steer)
      watch.disconnect()
      controls.dispose()
      scene.traverse((thing) => {
        thing.geometry?.dispose()
        for (const material of [thing.material].flat()) {
          material?.map?.dispose()
          material?.dispose()
        }
      })
      scene.environment.dispose()
      renderer.dispose()
      // Browsers allow only a few 3D views at once, and are slow to notice that one is finished with.
      renderer.forceContextLoss()
      canvas.remove()
    },
    /** For checking it. */
    inside: {
      stage,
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
