import * as THREE from 'three'
import { paint } from './paint.js'
import { bunch, spot, tube, turned } from './shapes.js'

const PI = Math.PI
const plain = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more })
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)

function wateringCan() {
  const tin = plain('#5f8fa3', { roughness: 0.4 })
  const water = plain('#bfe0ee', { roughness: 0.15 })
  const can = bunch(
    spot(new THREE.CylinderGeometry(0.055, 0.065, 0.11, 28), tin, [0, -0.09, 0.02]),
    spot(
      tube(
        [
          [0, -0.12, 0.07],
          [0, -0.08, 0.13],
          [0, -0.02, 0.18],
        ],
        0.012,
      ),
      tin,
    ),
    spot(new THREE.CylinderGeometry(0.026, 0.014, 0.025, 20), tin, [0, -0.01, 0.19], [0.7, 0, 0]),
    spot(
      tube(
        [
          [0, -0.05, -0.04],
          [0, 0, -0.03],
          [0, 0.005, 0.03],
          [0, -0.035, 0.06],
        ],
        0.009,
      ),
      tin,
    ),
  )
  const drops = Array.from({ length: 6 }, () => {
    const drop = spot(new THREE.SphereGeometry(0.008, 10, 8), water)
    drop.castShadow = false
    return drop
  })
  const object = bunch(bunch(can, ...drops))
  object.children[0].scale.setScalar(1.3)
  return { object, can, drops }
}

function openBook() {
  const cover = plain('#8c4a3a')
  const page = new THREE.MeshStandardMaterial({
    roughness: 1,
    map: paint(128, 160, (c, w, h) => {
      c.fillStyle = '#fffaf0'
      c.fillRect(0, 0, w, h)
      c.fillStyle = 'rgba(70,70,70,.5)'
      for (let y = 20; y < h - 14; y += 13) c.fillRect(14, y, 72 + ((y * 7) % 28), 4)
    }),
  })
  const half = (side) => {
    const g = bunch(
      spot(box(0.12, 0.17, 0.008), cover, [side * 0.06, 0, 0.008]),
      spot(box(0.112, 0.158, 0.012), page, [side * 0.056, 0, 0]),
    )
    g.rotation.y = side * 0.28
    return g
  }
  const book = bunch(half(-1), half(1))
  // Its pages are towards the reader.
  book.rotation.set(0.42, 0, 0)
  book.scale.setScalar(1.4)
  return bunch(book)
}

function mug() {
  const clay = plain('#f3ead9', { roughness: 0.4 })
  return bunch(
    spot(
      turned(
        [
          [0, 0],
          [0.045, 0],
          [0.05, 0.01],
          [0.052, 0.1],
          [0.046, 0.1],
          [0.044, 0.02],
          [0, 0.02],
        ],
        { loose: true },
      ),
      clay,
      [0, -0.05, 0],
    ),
    spot(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 24), plain('#5b3521'), [0, 0.035, 0]),
    spot(new THREE.TorusGeometry(0.03, 0.008, 10, 24), clay, [0.058, 0.002, 0]),
  )
}

/** An envelope with a heart, held up for whoever is looking. */
function note() {
  const paper = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    map: paint(256, 176, (c, w, h) => {
      c.fillStyle = '#fffaf0'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#c9b48d'
      c.lineWidth = 6
      c.strokeRect(3, 3, w - 6, h - 6)
      c.beginPath()
      c.moveTo(4, 4)
      c.lineTo(w / 2, h * 0.6)
      c.lineTo(w - 4, 4)
      c.stroke()
      const [x, y, s] = [w / 2, h * 0.52, 30]
      c.fillStyle = '#c4603c'
      c.beginPath()
      c.moveTo(x, y + s)
      c.bezierCurveTo(x - s * 1.7, y, x - s * 0.8, y - s * 1.1, x, y - s * 0.3)
      c.bezierCurveTo(x + s * 0.8, y - s * 1.1, x + s * 1.7, y, x, y + s)
      c.fill()
    }),
  })
  return bunch(spot(box(0.25, 0.172, 0.01), paper, [0, 0.1, 0.035], [0, 0, -0.08]))
}

/** A toothbrush, with rather a lot on it. */
function brush() {
  const foam = plain('#ffffff', { roughness: 0.4 })
  return bunch(
    spot(
      new THREE.CylinderGeometry(0.008, 0.01, 0.2, 14),
      plain('#c4603c'),
      [-0.045, 0.03, 0.05],
      [0, 0, PI / 2],
    ),
    spot(box(0.055, 0.03, 0.022), foam, [-0.12, 0.03, 0.036]),
    ...[-0.1, -0.125, -0.145].map((x, i) =>
      spot(new THREE.SphereGeometry(0.014 + i * 0.003, 12, 8), foam, [x, 0.035 + i * 0.006, 0.03]),
    ),
  )
}

/** A wooden spoon, for the pan. */
function spoon() {
  const wood = plain('#c08a52')
  return bunch(
    spot(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 14), wood, [0, -0.05, 0.05], [-0.5, 0, 0]),
    spot(new THREE.SphereGeometry(0.03, 16, 12).scale(1, 0.5, 1.3), wood, [0, -0.18, 0.12]),
  )
}

/** Dinner, which goes down as it is eaten. */
function plate() {
  const china = plain('#f7f4ec', { roughness: 0.3 })
  const food = bunch()
  const ball = (r, colour, at, scale = [1, 1, 1]) =>
    food.add(spot(new THREE.SphereGeometry(r, 16, 12).scale(...scale), plain(colour), at))
  ball(0.045, '#f3dc9a', [-0.035, 0.012, -0.02], [1, 0.75, 1])
  ball(0.04, '#a8583a', [0.035, 0.012, -0.025], [1.1, 0.6, 0.8])
  for (let i = 0; i < 13; i++) {
    const [a, far] = [i * 2.4, 0.007 * Math.sqrt(i) * 1.35]
    ball(0.0095, '#6da544', [
      -0.01 + Math.cos(a) * far * 1.6,
      0.013 + (i < 4 ? 0.008 : 0),
      0.038 + Math.sin(a) * far,
    ])
  }
  for (const [x, z] of [
    [0.05, 0.025],
    [0.062, 0.012],
    [0.043, 0.04],
  ])
    ball(0.012, '#ee8a35', [x, 0.013, z], [1.3, 0.7, 1])
  const object = bunch(
    spot(
      turned(
        [
          [0, 0],
          [0.07, 0],
          [0.115, 0.016],
          [0.112, 0.021],
          [0.07, 0.008],
          [0, 0.008],
        ],
        { loose: true },
      ),
      china,
    ),
    food,
  )
  object.scale.setScalar(1.25)
  return { object: bunch(object), food }
}

function fork() {
  const steel = plain('#cfd3d6', { roughness: 0.25, metalness: 0.4 })
  const bite = spot(new THREE.SphereGeometry(0.014, 12, 10), plain('#f3dc9a'), [0, 0.008, 0.118])
  const object = bunch(
    spot(new THREE.CylinderGeometry(0.006, 0.007, 0.13, 10), steel, [0, 0, 0.01], [PI / 2, 0, 0]),
    spot(box(0.03, 0.005, 0.02), steel, [0, 0, 0.082]),
    ...[-0.012, 0, 0.012].map((x) => spot(box(0.005, 0.005, 0.036), steel, [x, 0, 0.108])),
    bite,
  )
  object.scale.setScalar(1.25)
  return { object: bunch(object), bite }
}

/** A controller for the game at the desk. */
function controller() {
  const shell = plain('#343a56', { roughness: 0.45 })
  const dark = plain('#c9cede', { roughness: 0.5 })
  const half = (side) => [
    spot(new THREE.SphereGeometry(0.036, 20, 14).scale(1, 0.62, 1.5), shell, [
      side * 0.062,
      0,
      -0.012,
    ]),
    spot(new THREE.CylinderGeometry(0.013, 0.01, 0.022, 16), dark, [side * 0.03, 0.026, -0.01]),
  ]
  const buttons = ['#ff4f9a', '#37c6c0', '#ffd27a', '#8d7bff'].map((colour, i) =>
    spot(new THREE.SphereGeometry(0.0065, 10, 8), plain(colour), [
      0.062 + Math.cos((i * PI) / 2) * 0.013,
      0.023,
      0.012 + Math.sin((i * PI) / 2) * 0.013,
    ]),
  )
  const pad = bunch(
    spot(box(0.12, 0.034, 0.066), shell, [0, 0.002, 0.008]),
    spot(box(0.026, 0.006, 0.009), dark, [-0.062, 0.024, 0.012]),
    spot(box(0.009, 0.006, 0.026), dark, [-0.062, 0.024, 0.012]),
    ...half(-1),
    ...half(1),
    ...buttons,
  )
  pad.scale.setScalar(1.6)
  return bunch(pad)
}

/** Things to carry, each put where the hands are. Only what is in use is shown. */
export function makeProps() {
  const water = wateringCan()
  const [meal, cutlery] = [plate(), fork()]
  const all = {
    water: water.object,
    read: openBook(),
    sip: mug(),
    note: note(),
    cook: spoon(),
    wash: brush(),
    play: controller(),
    plate: meal.object,
    fork: cutlery.object,
  }
  const amounts = Object.fromEntries(Object.keys(all).map((name) => [name, 0]))
  const object = bunch(...Object.values(all))
  const middle = new THREE.Vector3()
  const spout = new THREE.Vector3()
  const table = new THREE.Vector3()
  const soil = new THREE.Vector3()
  return {
    object,
    /**
     * `inUse` is the names of those to show. `dish` is where the plate goes on a table, how far it is
     * from the hands to there, how much is left, how far the fork is on its way up, and whether there is something on it.
     * `pour` is how far the can is tipped, and `hands` are points.
     */
    update(inUse, hands, { pour = 0, tip = 0, plant = null, dish = {} }, now, dt) {
      for (const [name, it] of Object.entries(all)) {
        const amount = (amounts[name] +=
          ((inUse.includes(name) ? 1 : 0) - amounts[name]) * (1 - Math.exp(-dt * 9)))
        it.visible = amount > 0.03
        it.scale.setScalar(Math.max(0.01, amount))
        if (['read', 'play', 'plate'].includes(name))
          it.position.copy(middle.lerpVectors(...hands, 0.5))
        else it.position.copy(hands[1])
      }
      all.read.position.y += 0.07
      all.read.position.z += 0.06
      // Seen from where it sits, it is tipped up, and turns with the hands.
      all.play.position.z += 0.02
      all.play.rotation.set(0.35, 0, Math.atan2(hands[1].y - hands[0].y, hands[1].x - hands[0].x))
      const { on = null, laid = 0, left = 1, lift = 0, full = false } = dish
      all.plate.position.y += 0.02
      if (on && laid) all.plate.position.lerp(object.parent.worldToLocal(table.set(...on)), laid)
      meal.food.visible = left > 0.03
      meal.food.scale.set(0.45 + left * 0.55, Math.max(0.01, left), 0.45 + left * 0.55)
      all.fork.rotation.x = 0.75 - lift * 3
      cutlery.bite.visible = full
      all.sip.position.z += 0.085
      all.sip.position.y += 0.02
      all.sip.rotation.x = -tip
      water.can.rotation.x = pour * 0.75
      const pouring = plant && pour > 0.6 && amounts.water > 0.9
      for (const drop of water.drops) drop.visible = pouring
      if (!pouring) return
      // From the spout to the soil, wherever this character's hand is.
      water.can.updateWorldMatrix(true, false)
      water.can.localToWorld(spout.set(0, -0.01, 0.2))
      const far = Math.hypot(spout.x - plant.x, spout.z - plant.z)
      const near = Math.min(1, (plant.reach * 0.5) / far)
      soil.set(
        plant.x + (spout.x - plant.x) * near,
        plant.soil,
        plant.z + (spout.z - plant.z) * near,
      )
      for (const [i, drop] of water.drops.entries()) {
        const p = (now * 1.6 + i / water.drops.length) % 1
        drop.position.lerpVectors(spout, soil, p)
        drop.position.y = spout.y + (soil.y - spout.y) * p * p
        drop.position.x += Math.sin(i * 5) * 0.015
        drop.parent.worldToLocal(drop.position)
      }
    },
  }
}

/** The chair at the desk. It turns, rolls, and goes up and down to suit whoever is on it. */
export function makeChair() {
  const plush = plain('#5f7f73', { roughness: 1 })
  const metal = plain('#2b2d2c', { roughness: 0.4 })
  const cushion = (points) => turned(points, { smooth: 24, round: 40 })
  const top = bunch()
  const back = bunch()
  top.add(
    back,
    spot(
      cushion([
        [0, -0.075],
        [0.2, -0.07],
        [0.245, -0.035],
        [0.2, -0.004],
        [0, 0],
      ]),
      plush,
    ),
  )
  back.add(
    spot(
      cushion([
        [0, -0.03],
        [0.19, -0.028],
        [0.22, 0],
        [0.19, 0.028],
        [0, 0.03],
      ]),
      plush,
      [0, 0.34, -0.035],
      [PI / 2 - 0.1, 0, 0],
    ),
    spot(
      tube(
        [
          [0, -0.06, 0.3],
          [0, -0.05, 0],
          [0, 0.08, -0.085],
          [0, 0.3, -0.075],
        ],
        0.014,
      ),
      metal,
    ),
  )
  const column = spot(new THREE.CylinderGeometry(0.02, 0.028, 1, 18), metal)
  const feet = bunch()
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2
    const [x, z] = [Math.sin(a) * 0.21, Math.cos(a) * 0.21]
    feet.add(
      spot(
        tube(
          [
            [0, 0.075, 0],
            [x * 0.6, 0.066, z * 0.6],
            [x, 0.052, z],
          ],
          0.013,
          { steps: 10 },
        ),
        metal,
      ),
      spot(new THREE.SphereGeometry(0.024, 14, 10), metal, [x, 0.024, z]),
    )
  }
  const object = bunch(feet, column, top)
  return {
    object,
    put({ x, z, turn, high, behind }) {
      back.position.z = -behind
      object.position.set(x, 0, z)
      top.position.y = high
      top.rotation.y = turn
      column.scale.y = high - 0.13
      column.position.y = 0.065 + column.scale.y / 2
    },
  }
}

const PIECES = 110
/** Paper that bursts out over someone and flutters down. */
export function makeConfetti() {
  const at = new Float32Array(PIECES * 3)
  const speed = new Float32Array(PIECES * 3)
  const tints = new Float32Array(PIECES * 3)
  const tint = new THREE.Color()
  for (let i = 0; i < PIECES; i++) {
    tint.set(['#e08a4f', '#e3b65f', '#5f9f8a', '#c96f8a', '#6f8fc0'][i % 5])
    tints.set([tint.r, tint.g, tint.b], i * 3)
  }
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.BufferAttribute(at, 3))
  shape.setAttribute('color', new THREE.BufferAttribute(tints, 3))
  const object = new THREE.Points(
    shape,
    new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true }),
  )
  object.frustumCulled = false
  object.visible = false
  let age = Infinity
  return {
    object,
    burst(from) {
      age = 0
      for (let i = 0; i < PIECES; i++) {
        at.set([from.x, from.y + 0.35, from.z], i * 3)
        const a = Math.random() * PI * 2
        const out = 0.3 + Math.random() * 0.9
        speed.set([Math.cos(a) * out, 1.2 + Math.random() * 1.5, Math.sin(a) * out], i * 3)
      }
      shape.attributes.position.needsUpdate = true
    },
    clear() {
      age = Infinity
      object.visible = false
    },
    update(now, dt) {
      age += dt
      object.visible = age < 4
      if (!object.visible) return
      object.material.opacity = Math.min(1, 4 - age)
      const drag = Math.exp(-dt * 1.6)
      for (let i = 0; i < PIECES * 3; i += 3) {
        speed[i] *= drag
        speed[i + 1] = Math.max(-0.55, speed[i + 1] - dt * 3.2)
        speed[i + 2] *= drag
        at[i] += (speed[i] + Math.sin(now * 4 + i) * 0.15) * dt
        at[i + 1] = Math.max(0.03, at[i + 1] + speed[i + 1] * dt)
        at[i + 2] += speed[i + 2] * dt
      }
      shape.attributes.position.needsUpdate = true
    },
  }
}
