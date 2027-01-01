import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { EDGE, blanketAt } from './bed.js'
import { POSTERS, RUGS } from './decor.js'
import { makeOutside } from './outside.js'
import * as P from './paint.js'
import { makeGame } from './game.js'
import { addFittings } from './fittings.js'
import { makeCat, makeDog } from './pet.js'
import { addMore } from './pieces.js'
import { CHAIR } from './places.js'
import { frameOf, layoutOf, turnBy } from './plan.js'
import { DOOR, HIGH as H, KINDS } from './things.js'
import { makeChair, makeConfetti } from './props.js'
import { sheet } from './shapes.js'

const RAD = Math.PI / 180

/** Builds a room from its file, with its furniture and lights. `clock` gives the time as `{ hours, minutes }`. */
export function makeStage(renderer, clock, room, environment, { shadows = 2048 } = {}) {
  const [W, D] = room.size
  const scene = new THREE.Scene()
  scene.environment = environment
  const made = new Map()
  /** Plain colours are shared, so that things of the same colour can be drawn together. */
  const mat = (options) => {
    const make = () => new THREE.MeshStandardMaterial({ roughness: 0.8, ...options })
    // Writing out one with a picture would write out all of the picture.
    if (options.map) return make()
    const known = JSON.stringify(options)
    if (!made.has(known)) made.set(known, make())
    return made.get(known)
  }
  const add = (
    geometry,
    material,
    [x, y, z] = [0, 0, 0],
    parent = scene,
    { cast = true, turn } = {},
  ) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    if (turn) mesh.rotation.set(...turn)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const block = (w, h, d, r = 0.02) =>
    new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01))
  const rod = (r, h, top = r) => new THREE.CylinderGeometry(top, r, h, 28)
  const group = (x, y, z, turn = 0) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = turn
    scene.add(g)
    return g
  }
  const lathe = (points, segments = 48) =>
    new THREE.LatheGeometry(
      points.map(([x, y]) => new THREE.Vector2(x, y)),
      segments,
    )

  const oak = mat({ map: P.wood(28, 60), roughness: 0.6 })
  const walnut = mat({ map: P.wood(20, 34), roughness: 0.55 })
  const cream = mat({ color: '#f3ead9' })
  const brass = mat({ color: '#c99a4a', metalness: 0.75, roughness: 0.35 })
  const dark = mat({ color: '#2b2d2c', roughness: 0.5 })
  /** A soft smudge under furniture, where little light reaches. */
  const smudge = P.soft()
  const under = (x, z, w, d, strength = 0.42, turn = 0) => {
    const m = add(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        map: smudge,
        transparent: true,
        opacity: strength,
        depthWrite: false,
      }),
      [x, 0.006, z],
      scene,
      { cast: false, turn: [-Math.PI / 2, 0, turn] },
    )
    m.receiveShadow = false
    m.renderOrder = 1
    return m
  }

  /** Where the shape of a thing goes: a group that stands where the file says. */
  const put = (t) => group(t.x, t.y ?? 0, t.z, t.angle - (KINDS[t.is].made ?? 0) * RAD)
  const shade = (t, w, d, strength) => (t.on ? null : under(t.x, t.z, w, d, strength, t.angle))
  const woods = { oak, walnut }
  const woodOf = (t, usual) =>
    t.wood === undefined ? usual : (woods[t.wood] ?? mat({ color: t.wood, roughness: 0.6 }))
  const moves = new Set()
  const touchable = []
  /** Something to touch. Its space is worked out before the shapes are joined together. */
  const touch = (name, object, spare = 0.02) => touchable.push([name, object, spare])
  const has = {}
  /** Whether this is the one that gets used, where there are several of a kind. */
  const inUse = (mode, t) => (layoutOf(room).uses.get(mode)?.thing ?? t) === t

  // ---- The shell ----
  const wells = room.things.filter((t) => t.down)
  /** A flat shape with the holes that stairs go down through. It is drawn standing up, and then laid flat. */
  const pierced = (w, d) => {
    const [x, z] = [w / 2, d / 2]
    const shape = new THREE.Shape()
    shape.moveTo(-x, -z).lineTo(x, -z).lineTo(x, z).lineTo(-x, z).closePath()
    for (const t of wells) {
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => {
        const [dx, dz] = turnBy([(a * t.size[0]) / 2, (b * t.size[1]) / 2], t.angle)
        const kept = (v, long) => Math.min(long / 2 - 0.004, Math.max(0.004 - long / 2, v))
        return new THREE.Vector2(kept(t.x + dx, W), -kept(t.z + dz, D))
      })
      shape.holes.push(new THREE.Path(corners))
    }
    return shape
  }
  const flooring = () => {
    if (!wells.length) return new THREE.PlaneGeometry(W, D)
    const g = new THREE.ShapeGeometry(pierced(W, D))
    const { uv, position } = g.attributes
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, position.getX(i) / W + 0.5, position.getY(i) / D + 0.5)
    return g
  }
  if (wells.length)
    add(
      new THREE.ExtrudeGeometry(pierced(W + 0.36, D + 0.36), { depth: 0.3, bevelEnabled: false }),
      walnut,
      [0, -0.308, 0],
      scene,
      { turn: [-Math.PI / 2, 0, 0] },
    )
  else add(block(W + 0.36, 0.3, D + 0.36, 0.03), walnut, [-0.0, -0.158, 0])
  add(
    flooring(),
    room.floor.kind === 'boards' && !room.floor.colour
      ? mat({ map: P.floor(), roughness: 0.55 })
      : mat({
          map: P.flooring(room.floor.kind, room.floor.colour, [W, D]),
          roughness: room.floor.kind === 'carpet' ? 1 : 0.5,
        }),
    [0, 0, 0],
    scene,
    { cast: false, turn: [-Math.PI / 2, 0, 0] },
  )
  const paints = new Map()
  const wallOf = (colour) => {
    if (!paints.has(colour)) {
      const map = P.plaster(() => colour)
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      paints.set(colour, mat({ map, roughness: 0.95 }))
    }
    return paints.get(colour)
  }
  /** The wallpaper of a wall, or null if it is only painted. */
  const { pattern, second, only } = room.walls
  const papers = new Map()
  const paperOf = (name) => {
    if (pattern === 'plain' || (only && only !== name)) return null
    const colour = room.walls[name]
    if (!papers.has(colour))
      papers.set(colour, mat({ map: P.wallpaper(pattern, colour, second), roughness: 0.95 }))
    return papers.get(colour)
  }
  /** Things in a wall are made for the back one, and turned round for the left one. */
  const sides = {
    back: { long: W, far: D / 2, x: (along) => along - W / 2, object: group(0, 0, 0) },
    left: { long: D, far: W / 2, x: (along) => D / 2 - along, object: group(0, 0, 0, Math.PI / 2) },
  }
  const openings = room.things.filter((t) => t.is === 'window' || t.is === 'door')
  for (const [name, { long, far, x, object }] of Object.entries(sides)) {
    const holes = openings.filter((t) => t.wall === name)
    const paper = paperOf(name)
    const wallMat = paper ?? wallOf(room.walls[name])
    if (name === 'left' && !holes.length && !paper)
      add(block(0.18, H, D + 0.18, 0.015), wallMat, [-W / 2 - 0.09, H / 2, -0.09])
    else {
      const wall = new THREE.Shape()
      const end = name === 'left' ? long / 2 + 0.18 : long / 2
      wall.moveTo(-long / 2, 0)
      // A door goes down to the floor, so it is a notch in the edge and not a hole.
      const gaps = holes
        .filter((t) => t.is === 'door')
        .map((t) => x(t.along))
        .sort((a, b) => a - b)
      for (const at of gaps)
        wall
          .lineTo(at - DOOR.wide / 2, 0)
          .lineTo(at - DOOR.wide / 2, DOOR.high)
          .lineTo(at + DOOR.wide / 2, DOOR.high)
          .lineTo(at + DOOR.wide / 2, 0)
      wall
        .lineTo(end, 0)
        .lineTo(end, H)
        .lineTo(-long / 2, H)
        .closePath()
      for (const t of holes.filter((h) => h.is === 'window')) {
        const most = long / 2 - 0.01
        const [l, r] = [
          Math.max(-most, x(t.along) - t.size[0] / 2),
          Math.min(most, x(t.along) + t.size[0] / 2),
        ]
        // A hole that reaches the edge of the wall could not be cut out of it.
        const [b, u] = [
          Math.max(0.01, t.y - t.size[2] / 2),
          Math.min(H - 0.01, t.y + t.size[2] / 2),
        ]
        const cut = new THREE.Path()
        cut.moveTo(l, b).lineTo(l, u).lineTo(r, u).lineTo(r, b).closePath()
        wall.holes.push(cut)
      }
      const shape = new THREE.ExtrudeGeometry(wall, { depth: 0.18, bevelEnabled: false })
      const uv = shape.attributes.uv
      // The paint does not repeat without a seam, so the seam goes behind the window or off the end.
      const over = holes.some((t) => t.is === 'window' && Math.abs(x(t.along)) < t.size[0] / 2)
      const [start, across] = over ? [0, 5] : [long / 2, long + 0.4]
      // Wallpaper does repeat, and is the same size on every wall.
      for (let i = 0; i < uv.count; i++)
        if (paper) uv.setXY(i, uv.getX(i) / P.PAPER, uv.getY(i) / P.PAPER)
        else uv.setXY(i, (uv.getX(i) + start) / across, uv.getY(i) / 5)
      add(shape, wallMat, [0, 0, -far - 0.18], object)
    }
    // Skirting, up to each side of a door
    let from = -long / 2
    const doors = holes
      .filter((t) => t.is === 'door')
      .map((t) => x(t.along))
      .sort((a, b) => a - b)
    for (const at of [...doors, null]) {
      const to = at === null ? long / 2 : at - DOOR.wide / 2 - 0.06
      if (to - from > 0.05)
        add(
          block(to - from, 0.13, 0.035, 0.012),
          cream,
          [(from + to) / 2, 0.065, -far + 0.017],
          object,
        )
      if (at !== null) from = at + DOOR.wide / 2 + 0.06
    }
  }

  // The two sides that are open to whoever looks in. They are there only for a look through a door.
  const opposite = group(0, 0, 0)
  opposite.visible = false
  for (const [wide, at, turn, name] of [
    [W, [0, H / 2, D / 2], Math.PI, 'back'],
    [D, [W / 2, H / 2, 0], -Math.PI / 2, 'left'],
  ])
    moves.add(
      add(
        new THREE.PlaneGeometry(wide, H),
        mat({ color: room.walls[name], roughness: 0.95 }),
        at,
        opposite,
        { turn: [0, turn, 0], cast: false },
      ),
    )

  // ---- The windows ----
  const area = ({ size }) => size[0] * size[2]
  const panes = openings.filter((t) => t.is === 'window').sort((a, b) => area(b) - area(a))
  // The sun comes in through the wall with the largest one, and only that one shows it.
  const windowed = sides[panes[0]?.wall ?? 'back']
  const outsides = []
  const blinds = []
  const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const curtained = []
  for (const pane of panes) {
    const { object, far, x } = sides[pane.wall]
    const hole = { x: x(pane.along), y: pane.y, w: pane.size[0], h: pane.size[2] }
    const frame = (w, h, fx, y, z = -far - 0.05, d = 0.09) =>
      add(block(w, h, d, 0.012), woodOf(pane, cream), [fx, y, z], object)

    for (const side of [-1, 1]) {
      frame(0.08, hole.h, hole.x + side * (hole.w / 2 - 0.04), hole.y)
      frame(hole.w, 0.08, hole.x, hole.y + side * (hole.h / 2 - 0.04))
    }
    frame(0.05, hole.h, hole.x, hole.y)
    frame(hole.w, 0.045, hole.x, hole.y + 0.2)
    frame(hole.w + 0.22, 0.06, hole.x, hole.y - hole.h / 2 - 0.02, -far + 0.06, 0.26)
    outsides.push(
      makeOutside(object, hole, -far, { number: outsides.length + 1, like: outsides[1] }),
    )
    if (pane.blind) {
      const [w, h] = [hole.w - 0.14, hole.h - 0.1]
      const top = hole.y + hole.h / 2 - 0.05
      add(rod(0.03, w), cream, [hole.x, top - 0.02, -far + 0.02], object, {
        turn: [0, 0, Math.PI / 2],
      })
      const cloth = add(
        new THREE.PlaneGeometry(w, h).translate(0, -h / 2, 0),
        mat({ color: pane.blind, side: THREE.DoubleSide, roughness: 1 }),
        [hole.x, top, -far + 0.02],
        object,
      )
      const bar = add(block(w + 0.02, 0.035, 0.02, 0.008), cream, [hole.x, 0, -far + 0.02], object)
      blinds.push({ cloth, bar, top, high: h })
      // The space that it can hang in
      const all = add(
        new THREE.BoxGeometry(hole.w, hole.h, 0.12),
        hidden,
        [hole.x, hole.y, -far],
        object,
        {
          cast: false,
        },
      )
      all.receiveShadow = false
      touch('curtains', all, 0)
    }
    if (pane.curtains)
      curtained.push({
        wall: pane.wall,
        colour: pane.curtains,
        left: hole.x - hole.w / 2,
        right: hole.x + hole.w / 2,
        low: hole.y - hole.h / 2,
        high: hole.y + hole.h / 2,
      })
  }
  const outside = {
    set: (next) => outsides.map((one) => one.set(next)).some(Boolean),
    get sun() {
      return outsides[0]?.sun ?? 1
    },
    show: (time, amount) => outsides.forEach((one) => one.show(time, amount)),
    move: (t, dt) => outsides.forEach((one) => one.move(t, dt)),
  }

  // Windows too close for curtains of their own share a pair, in the colour of the largest.
  const pairs = []
  for (const next of curtained) {
    let pair = { ...next }
    for (;;) {
      const k = pairs.findIndex(
        (p) => p.wall === pair.wall && p.left - pair.right < 1 && pair.left - p.right < 1,
      )
      if (k < 0) break
      const [other] = pairs.splice(k, 1)
      pair = {
        ...other,
        left: Math.min(pair.left, other.left),
        right: Math.max(pair.right, other.right),
        low: Math.min(pair.low, other.low),
        high: Math.max(pair.high, other.high),
      }
    }
    pairs.push(pair)
  }
  const drapes = []
  for (const { wall, colour, left, right, low, high } of pairs) {
    const { object, far, long: most } = sides[wall]
    const [middle, wide] = [(left + right) / 2, right - left]
    const top = Math.min(H - 0.1, high + 0.215)
    const long = Math.min(top - 0.02, high - low + 0.41)
    // How far it goes past the window on each side, which is less near the end of a wall
    const out = [-1, 1].map((side) =>
      Math.max(0.02, Math.min(0.43, most / 2 - side * middle - wide / 2 - 0.05)),
    )
    const across = wide + out[0] + out[1] - 0.01
    add(rod(0.018, across), brass, [middle + (out[1] - out[0]) / 2, top, -far + 0.13], object, {
      turn: [0, 0, Math.PI / 2],
    })
    const both = [-1, 1].map((side, i) => {
      const past = out[i]
      const small = Math.min(1, (past + 0.17) / 0.6)
      add(
        new THREE.SphereGeometry(0.038, 20, 14),
        brass,
        [middle + side * (wide / 2 + past + 0.01), top, -far + 0.13],
        object,
      )
      const cloth = new THREE.PlaneGeometry(0.5, long, 60, 14)
      const at = cloth.attributes.position
      for (let i = 0; i < at.count; i++) {
        const [x, y] = [at.getX(i), at.getY(i)]
        const down = 0.5 - y / long
        at.setZ(i, Math.sin(x * 62) * (0.03 + down * 0.018))
        at.setX(i, x * (1 + down * 0.12))
      }
      cloth.computeVertexNormals()
      const drape = add(
        cloth,
        mat({ map: P.weave(colour, [5, 14]), side: THREE.DoubleSide, roughness: 1 }),
        [middle + side * (wide / 2 + past - 0.25), top - 0.01 - long / 2, -far + 0.13],
        object,
      )
      drapes.push({ drape, side, middle, wide, past, small })
      return drape
    })
    touch('curtains', both)
  }
  let drawn = 0
  /** Moves the curtains: to 1 when they are closed. */
  function curtains(closed, amount) {
    drawn += ((closed ? 1 : 0) - drawn) * amount
    for (const { cloth, bar, top, high } of blinds) {
      cloth.scale.y = 0.2 + drawn * 0.8
      bar.position.y = top - high * cloth.scale.y
    }
    for (const { drape, side, middle, wide, past, small } of drapes) {
      // The outer edge stays where it is.
      drape.scale.x = small + (drawn * 1.85 * wide) / 1.9
      drape.position.x = middle + side * (wide / 2 + past - 0.25 * drape.scale.x)
    }
  }

  const leafMat = mat({ color: '#4f7f5b', roughness: 0.6, side: THREE.DoubleSide })
  const leafShape = (long, wide) => {
    const g = new THREE.PlaneGeometry(wide, long, 6, 12)
    g.translate(0, long / 2, 0)
    const at = g.attributes.position
    for (let i = 0; i < at.count; i++) {
      const t = at.getY(i) / long
      const x = at.getX(i) * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05)) ** 0.75
      at.setXYZ(i, x, at.getY(i) * (1 - t * 0.12), -t * t * long * 0.42 + Math.abs(x) * 0.32)
    }
    g.computeVertexNormals()
    return g
  }
  function plant(
    parent,
    [x, y, z],
    { size = 1, leaves = 14, long = 0.5, wide = 0.17, pot = '#d9b48a' } = {},
  ) {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.scale.setScalar(size)
    parent.add(g)
    add(
      lathe([
        [0, 0],
        [0.14, 0],
        [0.16, 0.02],
        [0.2, 0.3],
        [0.205, 0.32],
        [0.18, 0.32],
        [0.175, 0.27],
        [0, 0.27],
      ]),
      mat({ color: pot, roughness: 0.7 }),
      [0, 0, 0],
      g,
    )
    add(rod(0.17, 0.01), mat({ color: '#4a3527', roughness: 1 }), [0, 0.272, 0], g)
    for (let i = 0; i < leaves; i++) {
      const high = 0.75 + P.random() * 0.45
      const a = i * 2.4
      const tilt = 0.18 + (i / leaves) * 0.75
      const holder = new THREE.Group()
      holder.position.y = 0.26
      holder.rotation.y = a
      g.add(holder)
      add(leafShape(long * high, wide * high), leafMat, [0, 0.0, -0.02], holder, {
        turn: [-tilt, 0, 0],
      })
    }
    return g
  }
  const mug = (parent, at, colour) => {
    const g = new THREE.Group()
    g.position.set(...at)
    parent.add(g)
    add(
      lathe([
        [0, 0],
        [0.045, 0],
        [0.05, 0.01],
        [0.052, 0.1],
        [0.046, 0.1],
        [0.044, 0.02],
        [0, 0.02],
      ]),
      mat({ color: colour, roughness: 0.4 }),
      [0, 0, 0],
      g,
    )
    add(
      new THREE.TorusGeometry(0.03, 0.008, 10, 24),
      mat({ color: colour, roughness: 0.4 }),
      [0.058, 0.052, 0],
      g,
    )
    add(rod(0.045, 0.004), mat({ color: '#5b3521', roughness: 0.3 }), [0, 0.085, 0], g)
    return g
  }

  // ---- The furniture ----
  const make = {
    cabinet(t, it) {
      shade(t, t.size[0] + 0.6, 1.1)
      const doors = Math.max(1, Math.round((t.size[0] - 0.06) / 0.68))
      const each = (t.size[0] - 0.06) / doors
      const body = woodOf(t, walnut)
      const front = t.colour ? mat({ color: t.colour, roughness: 0.6 }) : t.wood ? body : oak
      add(block(t.size[0], 0.44, 0.52, 0.025), body, [0, 0.42, 0], it)
      for (let i = 0; i < doors; i++) {
        const x = (i - (doors - 1) / 2) * each
        add(block(each - 0.025, 0.36, 0.03, 0.012), front, [x, 0.42, 0.262], it)
        add(new THREE.SphereGeometry(0.017, 14, 10), brass, [x + each / 2 - 0.1, 0.47, 0.29], it)
      }
      for (const x of [-t.size[0] / 2 + 0.13, t.size[0] / 2 - 0.13])
        for (const z of [-0.18, 0.18]) add(rod(0.016, 0.2, 0.026), body, [x, 0.1, z], it)
    },
    'record-player'(t, it) {
      add(
        block(0.52, 0.09, 0.4, 0.025),
        mat({ color: t.colour ?? '#c96f4a', roughness: 0.5 }),
        [0, 0.045, 0],
        it,
      )
      has.record = add(
        rod(0.165, 0.012),
        mat({
          roughness: 0.32,
          map: P.paint(512, 512, (c, w) => {
            c.fillStyle = '#17181a'
            c.fillRect(0, 0, w, w)
            for (let r = 100; r < 250; r += 5) {
              c.strokeStyle = `rgba(255,255,255,${0.04 + (r % 3) * 0.03})`
              c.beginPath()
              c.arc(w / 2, w / 2, r, 0, 7)
              c.stroke()
            }
            c.fillStyle = '#e3b65f'
            c.beginPath()
            c.arc(w / 2, w / 2, 84, 0, 7)
            c.fill()
            c.fillStyle = '#5f7f73'
            c.fillRect(w / 2 - 50, w / 2 - 30, 100, 16)
          }),
        }),
        [-0.06, 0.098, 0],
        it,
      )
      const armOf = new THREE.Group()
      armOf.position.set(0.18, 0.12, -0.12)
      it.add(armOf)
      add(rod(0.007, 0.25), brass, [0, 0, 0.12], armOf, { turn: [Math.PI / 2, 0, 0] })
      add(rod(0.026, 0.05), brass, [0, -0.01, 0], armOf)
      has.armOf = armOf
      touch('record', it)
      moves.add(has.record)
      armOf.traverse((m) => moves.add(m))
    },
    plant(t, it) {
      const size = t.size[2] / 0.89
      const big = size >= 1
      shade(t, 0.78 * size, 0.78 * size)
      plant(it, [0, 0, 0], {
        size,
        leaves: big ? 20 : 16,
        ...(big && { long: 0.72, wide: 0.24 }),
        pot: t.colour ?? '#f0e6d2',
      })
    },
    vase(t, it) {
      add(
        lathe([
          [0, 0],
          [0.05, 0],
          [0.075, 0.06],
          [0.06, 0.14],
          [0.028, 0.19],
          [0.034, 0.22],
        ]),
        mat({ color: t.colour ?? '#5f7f73', roughness: 0.35 }),
        [0, 0, 0],
        it,
      )
    },
    desk(t, it) {
      const half = t.size[0] / 2
      shade(t, t.size[0] + 0.6, 1.25)
      const used = inUse('desk', t)
      if (used) has.desk = it
      const body = woodOf(t, oak)
      const paint = t.colour ? mat({ color: t.colour, roughness: 0.6 }) : body
      add(block(0.8, 0.045, t.size[0], 0.018), paint, [0, 0.62, 0], it)
      for (const x of [-0.32, 0.32])
        for (const z of [0.1 - half, half - 0.1]) add(rod(0.018, 0.6, 0.028), body, [x, 0.3, z], it)
      // A narrow desk has a narrow drawer, to leave room for knees.
      const drawer = half < 0.8 ? 0.28 : 0.46
      const along = half - 0.17 - drawer / 2
      add(block(0.6, 0.15, drawer, 0.015), paint, [-0.04, 0.53, along], it)
      add(new THREE.SphereGeometry(0.016, 14, 10), brass, [0.27, 0.53, along], it)
      has.screenArt ??= P.dashboard(clock)
      add(block(0.035, 0.56, 0.86, 0.02), dark, [-0.17, 1.06, -0.05], it)
      const screen = add(
        new THREE.PlaneGeometry(0.82, 0.512),
        new THREE.MeshBasicMaterial({ map: has.screenArt }),
        [-0.15, 1.06, -0.05],
        it,
        { cast: false, turn: [0, Math.PI / 2, 0] },
      )
      add(rod(0.02, 0.2), dark, [-0.18, 0.74, -0.05], it)
      add(rod(0.12, 0.014), dark, [-0.17, 0.65, -0.05], it)
      add(block(0.15, 0.02, 0.42, 0.01), cream, [0.305, 0.653, -0.08], it)
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 10; k++)
          add(
            block(0.032, 0.012, 0.032, 0.005),
            k === 9 && r === 1 ? mat({ color: '#c96f4a' }) : mat({ color: '#fffaf0' }),
            [0.265 + r * 0.04, 0.667, -0.25 + k * 0.038],
            it,
            { cast: false },
          )
      mug(it, [0.12, 0.645, 0.32], '#5f7f73')
      // An open notebook and pencil, if there is room
      const book = new THREE.Group()
      book.position.set(0.1, 0.65, 0.62)
      book.rotation.y = 0.2
      if (half > 0.83) it.add(book)
      const page = mat({
        map: P.paint(256, 256, (c, w, h) => {
          c.fillStyle = '#fffaf0'
          c.fillRect(0, 0, w, h)
          c.fillStyle = 'rgba(80,100,130,.55)'
          for (let y = 40; y < h - 20; y += 24) c.fillRect(24, y, 120 + ((y * 7) % 80), 4)
        }),
      })
      add(block(0.3, 0.012, 0.42, 0.005), mat({ color: '#c96f4a' }), [0, 0, 0], book)
      for (const side of [-1, 1])
        add(block(0.27, 0.014, 0.19, 0.006), page, [0, 0.012, side * 0.098], book)
      add(rod(0.006, 0.2), mat({ color: '#e3b65f' }), [0.02, 0.026, 0.09], book, {
        turn: [Math.PI / 2, 0, 0.5],
      })
      moves.add(screen)
      if (used) has.deskScreen = screen
      ;(has.screens ??= []).push(screen)
    },
    noticeboard(t, it) {
      it.position.addScaledVector(facing(t), 0.03)
      add(block(0.045, 0.86, 1.5, 0.015), woodOf(t, oak), [0, 0, 0], it)
      add(
        block(0.03, 0.77, 1.41, 0.005),
        mat({
          map: P.paint(512, 256, (c, w, h) => {
            c.fillStyle = '#c99d6b'
            c.fillRect(0, 0, w, h)
            P.grain(c, w, h, 0.35, 9000)
          }),
          roughness: 1,
        }),
        [0.014, 0, 0],
        it,
      )
      // From the top left, as somebody in the room reads them
      has.cards = [
        ['#f4d58a', 0.5, 0.19],
        ['#bcd6c8', 0.17, 0.15],
        ['#f3b9a0', -0.17, 0.2],
        ['#fff6dc', -0.5, 0.17],
        ['#bcd6c8', 0.53, -0.17],
        ['#f4d58a', 0.22, -0.2],
        ['#fff6dc', -0.12, -0.16],
        ['#cfdcec', -0.47, -0.18],
      ].map(([colour, z, y], i) => {
        const card = { text: null }
        const tilt = ((i * 37) % 13) / 100 - 0.06
        const map = P.paint(256, 256, (c, w, h) => {
          c.fillStyle = colour
          c.fillRect(0, 0, w, h)
          if (card.text !== null) return P.written(c, card.text, w, h)
          c.fillStyle = 'rgba(50,50,45,.55)'
          for (let k = 0; k < 3; k++)
            c.fillRect(84, 80 + k * 48, 68 + ((i * 13 + k * 23) % 40) * 2, 12)
          c.strokeStyle = 'rgba(50,50,45,.7)'
          c.lineWidth = 6
          for (let k = 0; k < 3; k++) c.strokeRect(36, 72 + k * 48, 26, 26)
        })
        card.redraw = map.redraw
        card.paper = add(block(0.008, 0.27, 0.26, 0.003), mat({ map }), [0.036, y, z], it, {
          turn: [tilt, 0, 0],
        })
        card.pin = add(
          new THREE.SphereGeometry(0.014, 14, 10),
          mat({ color: ['#c4603c', '#5f7f73', '#e3b65f'][i % 3], roughness: 0.35 }),
          [0.046, y + 0.11, z],
          it,
        )
        return card
      })
      for (const { paper, pin } of has.cards) moves.add(paper).add(pin)
      touch('board', it)
    },
    bookcase(t, it) {
      shade(t, t.size[0] + 0.6, 0.95)
      const tall = t.size[2]
      const half = t.size[0] / 2
      const body = t.colour ? mat({ color: t.colour, roughness: 0.6 }) : woodOf(t, oak)
      const levels = Math.round((tall - 0.09) / 0.515)
      const step = levels === 4 && tall === 2.15 ? 0.515 : (tall - 0.09) / levels
      for (const z of [-half + 0.02, half - 0.02])
        add(block(0.38, tall, 0.04, 0.01), body, [0, tall / 2, z], it)
      add(
        block(0.02, tall - 0.06, half * 2 - 0.06, 0.005),
        t.wood || t.colour ? body : mat({ map: P.wood(28, 47) }),
        [-0.18, tall / 2, 0],
        it,
      )
      const spines = [
        '#c96f4a',
        '#e3b65f',
        '#5f7f73',
        '#f0e6d2',
        '#8c4a3a',
        '#8fb5a7',
        '#33524a',
        '#d8a48a',
        '#6b7fa0',
      ]
      for (let level = 0; level <= levels; level++) {
        const y = 0.06 + level * step
        add(block(0.38, 0.035, half * 2 - 0.06, 0.008), body, [0, y, 0], it)
        if (level === levels) break
        let z = -half + 0.08
        const end = [half - 0.1, half * 0.143, half - 0.1, -half * 0.0715][level % 4]
        while (z < end) {
          const thick = 0.032 + P.random() * 0.038
          const high = 0.26 + P.random() * 0.14
          const deep = 0.2 + P.random() * 0.06
          const last = z + thick > end - 0.05
          const b = add(
            block(deep, high, thick, 0.006),
            mat({ color: spines[Math.floor(P.random() * spines.length)], roughness: 0.75 }),
            [0.04, y + 0.018 + high / 2, z + thick / 2 + (last ? 0.03 : 0)],
            it,
            { turn: last ? [-0.16, 0, 0] : undefined },
          )
          if (P.random() > 0.4)
            add(
              block(0.004, 0.02, thick * 0.7, 0.001),
              brass,
              [0.042 + deep / 2, b.position.y + high * 0.28, b.position.z],
              it,
              { cast: false },
            )
          z += thick + 0.003
        }
      }
      plant(it, [0.03, 0.06 + step + 0.018, half * 0.6], { size: 0.38, leaves: 12, pot: '#c96f4a' })
      // A globe
      if (levels < 4) return
      const globe = add(
        new THREE.SphereGeometry(0.12, 32, 24),
        mat({
          roughness: 0.4,
          map: P.paint(256, 128, (c, w, h) => {
            c.fillStyle = '#8fb5a7'
            c.fillRect(0, 0, w, h)
            c.fillStyle = '#e3c98a'
            for (const [x, y, a, b] of [
              [50, 44, 26, 15],
              [70, 84, 13, 22],
              [138, 40, 24, 13],
              [146, 74, 16, 21],
              [200, 46, 32, 17],
              [222, 90, 14, 9],
            ]) {
              c.beginPath()
              c.ellipse(x, y, a, b, 0.3, 0, 7)
              c.fill()
            }
          }),
        }),
        [0.03, 0.06 + step * 3 + 0.21, 0.28],
        it,
      )
      add(
        new THREE.TorusGeometry(0.14, 0.008, 10, 40, Math.PI * 1.1),
        brass,
        [0.03, 0.06 + step * 3 + 0.21, 0.28],
        it,
        { turn: [0.4, Math.PI / 2, 1.2] },
      )
      add(rod(0.07, 0.03, 0.02), brass, [0.03, 0.095 + step * 3, 0.28], it)
      has.globe = globe
      moves.add(globe)
      touch('globe', globe, 0.05)
    },
    armchair(t, it) {
      shade(t, 1.75, 1.6, 0.5)
      const plush = mat({ map: P.weave(t.colour ?? '#d49a45', [6, 6]), roughness: 1 })
      add(block(1.02, 0.26, 0.86, 0.09), plush, [0, 0.3, 0], it)
      add(block(0.7, 0.18, 0.7, 0.08), plush, [0, 0.47, 0.06], it)
      add(block(1.0, 0.78, 0.24, 0.11), plush, [0, 0.66, -0.36], it, { turn: [-0.14, 0, 0] })
      for (const side of [-1, 1])
        add(block(0.2, 0.42, 0.84, 0.09), plush, [side * 0.46, 0.45, 0.02], it)
      for (const x of [-0.4, 0.4])
        for (const z of [-0.32, 0.32])
          add(rod(0.018, 0.18, 0.028), woodOf(t, walnut), [x, 0.09, z], it)
    },
    lamp(t, it) {
      const metal = t.colour ? mat({ color: t.colour, roughness: 0.5 }) : brass
      shade(t, 0.5, 0.5)
      add(rod(0.15, 0.03), metal, [0, 0.015, 0], it)
      add(rod(0.013, 1.72), metal, [0, 0.87, 0], it)
      lampShade(it, [0, 1.76, 0], [0.17, 0.27, 0.34])
      glowAt(t, 1.72, true)

      touch('lamp', it.children.at(-1), 0.05)
    },
    'side-table'(t, it) {
      shade(t, 0.75, 0.75)
      add(
        rod(0.26, 0.03),
        t.colour ? mat({ color: t.colour, roughness: 0.6 }) : woodOf(t, walnut),
        [0, 0.48, 0],
        it,
      )
      add(rod(0.022, 0.46), woodOf(t, walnut), [0, 0.24, 0], it)
      add(rod(0.17, 0.025), woodOf(t, walnut), [0, 0.013, 0], it)
      const cup = mug(it, [0.06, 0.495, 0.08], '#f3ead9')
      if (inUse('sip', t)) has.cup = cup
      add(block(0.2, 0.03, 0.15, 0.008), mat({ color: '#5f7f73' }), [-0.08, 0.512, -0.05], it, {
        turn: [0, 0.4, 0],
      })
      cup.traverse((m) => moves.add(m))
    },
    clock(t, it) {
      has.dial ??= P.clock(clock)
      add(rod(0.23, 0.05), woodOf(t, walnut), [0, 0, 0.03], it, { turn: [Math.PI / 2, 0, 0] })
      add(new THREE.CircleGeometry(0.2, 48), mat({ map: has.dial }), [0, 0, 0.057], it, {
        cast: false,
      })
    },
    picture(t, it) {
      const [w, , h] = t.size
      add(block(w, h, 0.04, 0.01), woodOf(t, oak), [0, 0, 0.02], it)
      const draw = POSTERS[t.pattern] ?? P.PLAIN_PICTURES[t.pattern](t.colour)
      const map = P.paint(
        Math.round((512 * w) / Math.max(w, h)),
        Math.round((512 * h) / Math.max(w, h)),
        draw,
      )
      add(new THREE.PlaneGeometry(w - 0.08, h - 0.08), mat({ map }), [0, 0, 0.043], it, {
        cast: false,
      })
    },
    rug(t, it) {
      const [w, d] = t.size
      const plain = (c, size) => {
        c.fillStyle = t.colour ?? '#c96f4a'
        c.fillRect(0, 0, size, size)
      }
      const art = mat({
        map: P.rug(RUGS[t.pattern] ?? plain, RUGS[t.pattern] ? t.pattern : t.colour),
        roughness: 1,
      })
      const edge = mat({ color: t.pattern === 'plain' ? (t.colour ?? '#c96f4a') : '#e0d0b2' })
      if (t.square) {
        const flat = new THREE.PlaneGeometry(w, d)
        // The patterns are round, so a square rug shows the middle of one.
        const uv = flat.attributes.uv
        for (let i = 0; i < uv.count; i++)
          uv.setXY(i, 0.15 + uv.getX(i) * 0.7, 0.15 + uv.getY(i) * 0.7)
        add(block(w, 0.022, d, 0.01), edge, [0, 0.012, 0], it, { cast: false })
        add(flat, art, [0, 0.0245, 0], it, { cast: false, turn: [-Math.PI / 2, 0, 0] })
      } else {
        const round = add(
          new THREE.CylinderGeometry(1, 1, 0.022, 128),
          [edge, art, cream],
          [0, 0.012, 0],
          it,
          { cast: false },
        )
        round.scale.set(w / 2, 1, d / 2)
      }
    },
    bed(t, it) {
      const wide = t.size[0]
      shade(t, wide + 0.44, 2.6, 0.5)
      add(block(wide - 0.06, 0.16, 1.9, 0.03), woodOf(t, oak), [0, 0.2, 0], it)
      add(block(wide, 0.78, 0.07, 0.035), woodOf(t, oak), [0, 0.41, -0.96], it)
      add(block(wide, 0.42, 0.07, 0.035), woodOf(t, oak), [0, 0.23, 0.96], it)
      add(
        block(wide - 0.11, 0.18, 1.84, 0.07),
        mat({ map: P.weave(t.sheets ?? '#f6efe2', [8, 14]), roughness: 1 }),
        [0, 0.35, 0],
        it,
      )
      const pillow = new THREE.SphereGeometry(1, 40, 24)
      {
        const at = pillow.attributes.position
        const soft = (v) => Math.sign(v) * Math.abs(v) ** 0.55
        for (let i = 0; i < at.count; i++)
          at.setXYZ(i, soft(at.getX(i)) * 0.36, at.getY(i) * 0.085, soft(at.getZ(i)) * 0.2)
        pillow.computeVertexNormals()
      }
      for (const px of wide > 1.4 ? [-1, 1].map((s) => (s * (wide - 1.06)) / 2) : [0])
        add(
          pillow,
          mat({ map: P.weave(t.sheets ?? '#fffaf0', [5, 4]), roughness: 1 }),
          [px, 0.5, -0.68],
          it,
          {
            turn: [0.2, 0, 0],
          },
        )
      // The blanket follows whoever is getting into it.
      const flatBed = { edge: EDGE.made, body: 0, legs: 0, wide: wide - 0.02, shift: 0 }
      const blanket = add(
        sheet(BN, BN, blanketAt(flatBed)),
        new THREE.MeshStandardMaterial({
          map: P.weave(t.colour ?? '#c96f4a', [9, 11]),
          roughness: 1,
          side: THREE.DoubleSide,
        }),
        [0, 0, 0],
        it,
      )
      if (inUse('sleep', t)) Object.assign(has, { blanket, wide: wide - 0.02 })
      moves.add(blanket)
    },
    lights(t, it) {
      const [wide] = t.size
      // It hangs in loops of about 1.4 m, with a pin between them.
      const steps = Math.max(1, Math.round(wide / 1.425)) * 5
      const wire = new THREE.CatmullRomCurve3(
        Array.from(
          { length: steps + 1 },
          (_, i) =>
            new THREE.Vector3(
              -wide / 2 + (i * wide) / steps,
              0 - (i % 5 === 0 ? 0 : [0, 0.09, 0.13, 0.13, 0.09][i % 5]),
              0.05,
            ),
        ),
      )
      add(new THREE.TubeGeometry(wire, 120, 0.005, 6), dark, [0, 0, 0], it, { cast: false })
      has.lights = true
      const bulbs = Math.round(wide * 4.56)
      for (let i = 0; i < bulbs; i++) {
        const p = wire.getPoint((i + 0.5) / bulbs)
        add(new THREE.SphereGeometry(0.026, 14, 10), bulbMat, [p.x, p.y - 0.03, p.z + 0.01], it, {
          cast: false,
        })
      }
    },
    cat(t) {
      pet(t, makeCat({ coat: t.colour, pale: t.second }))
    },
    dog(t) {
      pet(t, makeDog({ coat: t.colour, pale: t.second }))
    },
  }
  function pet(t, cat) {
    cat.root.position.set(t.x, 0.024, t.z)
    // A cat was drawn facing a little to one side.
    cat.root.rotation.y += t.angle
    const stroked = layoutOf(room).uses.get('stroke')?.thing === t
    ;(has.pets ??= []).push({ is: t.is, pet: cat, stroked })
    scene.add(cat.root)
    cat.root.traverse((m) => moves.add(m))
    touch(t.is, cat.root)
  }
  const BN = 60
  const shadeMat = mat({
    color: '#f7e7c6',
    emissive: '#ffb765',
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
    roughness: 1,
  })
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff1cf',
    emissive: '#ffc26b',
    emissiveIntensity: 0,
  })
  const shades = [shadeMat]
  const lampShade = (parent, at, [top, bottom, high], colour) => {
    let material = shadeMat
    if (colour) {
      material = shadeMat.clone()
      material.color.set(colour)
      material.emissive.set(colour)
      shades.push(material)
    }
    return add(new THREE.CylinderGeometry(top, bottom, high, 48, 1, true), material, at, parent, {
      cast: false,
    })
  }
  /** The brightest lamp in the room is the one that lights it. */
  const lit = { at: null, best: -1 }
  function glowAt(t, up, strong = false, power = strong ? 1 : 0.6, out = 0.13, fire = null) {
    const score = strong ? 2 : 1
    if (score <= lit.best) return
    lit.best = score
    lit.power = power
    lit.fire = fire
    // A little towards the middle, so that it is not inside its own stand.
    const inwards = new THREE.Vector3(-t.x, 0, -t.z).normalize().multiplyScalar(out)
    lit.at = new THREE.Vector3(t.x + inwards.x, (t.y ?? 0) + up, t.z + inwards.z)
  }
  const facing = (t) => new THREE.Vector3(Math.sin(t.angle), 0, Math.cos(t.angle))
  const kit = {
    THREE,
    P,
    add,
    block,
    rod,
    lathe,
    mat,
    shade,
    woodOf,
    mug,
    plant,
    moves,
    touch,
    has,
    inUse,
    lampShade,
    glowAt,
    sides,
    oak,
    walnut,
    cream,
    brass,
    dark,
    bulbMat,
    scene,
  }
  addMore(make, kit)
  addFittings(make, kit)
  const eating = layoutOf(room).uses.get('eat')
  for (const t of room.things) {
    if (t.is === 'window') continue
    const object = ['cat', 'dog'].includes(t.is) ? null : put(t)
    make[t.is](t, object)
    if (t !== eating?.thing) continue
    const by = facing(t).multiplyScalar(-eating.pull)
    has.diner = { object, from: object.position.clone(), by }
    object.traverse((m) => moves.add(m))
  }

  let lain = ''
  function drawBlanket({ edge, body, legs, high, shift = 0 }, t) {
    if (!has.blanket) return
    const { blanket, wide } = has
    // It breathes in steps too small to see, because each one works out the whole blanket.
    const breath = Math.round(Math.sin(t * 1.25) * 10) / 10
    const now = `${edge.toFixed(3)},${body.toFixed(3)},${legs.toFixed(3)},${high},${body && breath}`
    if (now === lain) return
    lain = now
    const rule = blanketAt({ edge, body, legs, high, breath, wide, shift })
    const at = blanket.geometry.attributes.position
    for (let j = 0, k = 0; j <= BN; j++)
      for (let i = 0; i <= BN; i++, k++) at.setXYZ(k, ...rule(i / BN, j / BN))
    at.needsUpdate = true
    blanket.geometry.computeVertexNormals()
  }
  // Letters that drift up from someone asleep.
  const zeds = Array.from({ length: 3 }, () => {
    const z = new THREE.Sprite(
      new THREE.SpriteMaterial({
        transparent: true,
        depthWrite: false,
        map: P.paint(64, 64, (c, w) => {
          c.font = '700 52px system-ui, sans-serif'
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.fillStyle = '#fff6df'
          c.strokeStyle = 'rgba(60,45,35,.55)'
          c.lineWidth = 6
          c.strokeText('z', w / 2, w / 2)
          c.fillText('z', w / 2, w / 2)
        }),
      }),
    )
    z.visible = false
    scene.add(z)
    return z
  })
  // What moves about, or comes and goes
  const chairs = layoutOf(room).chairs.map(({ desk, x, z }) => {
    const chair = makeChair()
    // Pushed out a little, as whoever works here leaves it.
    chair.put({ x, z, turn: frameOf(desk).face(CHAIR.face), high: CHAIR.y + 0.2, behind: 0.02 })
    return { chair, desk }
  })
  const seat = chairs.find(({ desk }) => inUse('desk', desk))?.chair ?? null
  /** Puts the chair at the desk back where it was found. */
  const rest = () => {
    for (const { chair, desk } of chairs) {
      const [x, z] = frameOf(desk).point(CHAIR.x, CHAIR.z)
      chair.put({ x, z, turn: frameOf(desk).face(CHAIR.face), high: CHAIR.y + 0.2, behind: 0.02 })
    }
  }
  const confetti = makeConfetti()
  scene.add(confetti.object)
  for (const { chair } of chairs) {
    scene.add(chair.object)
    chair.object.traverse((m) => moves.add(m))
  }

  // Draws everything that never moves in as few pieces as possible.
  scene.updateMatrixWorld(true)
  for (const { drape } of drapes) moves.add(drape)
  for (const { cloth, bar } of blinds) moves.add(cloth).add(bar)
  const things = touchable.map(([name, object, spare]) => {
    const box = new THREE.Box3()
    if (Array.isArray(object)) for (const each of object) box.expandByObject(each)
    else box.setFromObject(object).expandByScalar(spare)
    return { name, box }
  })
  const piles = new Map()
  scene.traverse((m) => {
    if (!m.isMesh || moves.has(m) || Array.isArray(m.material) || m.material.transparent) return
    const pile = `${m.material.uuid} ${m.castShadow}`
    piles.set(pile, [...(piles.get(pile) ?? []), m])
  })
  for (const pile of piles.values()) {
    if (pile.length < 2) continue
    const shapes = pile.map((m) => {
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(
        m.matrixWorld,
      )
      for (const name of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
      return g
    })
    const one = new THREE.Mesh(mergeGeometries(shapes), pile[0].material)
    one.castShadow = pile[0].castShadow
    one.receiveShadow = true
    for (const m of pile) m.removeFromParent()
    scene.add(one)
  }
  // ---- Light ----
  const sun = new THREE.DirectionalLight('#fff', 1)
  sun.castShadow = true
  const key = new THREE.DirectionalLight('#fff', 1)
  key.position.set(5.5, 7.5, 6)
  key.castShadow = true
  for (const [light, size] of [
    [sun, shadows],
    [key, shadows],
  ]) {
    light.shadow.mapSize.set(size, size)
    Object.assign(light.shadow.camera, {
      left: -5,
      right: 5,
      top: 5,
      bottom: -5,
      near: 0.5,
      far: 24,
    })
    light.shadow.bias = -0.0004
    light.shadow.normalBias = 0.025
    light.shadow.radius = light === key ? 7 : 3
    scene.add(light, light.target)
  }
  // Keeps the sun out, except through the windows. It stands behind the back wall, so that it is in
  // the way of no other light.
  for (const [w, h, x, y] of [
    [24, 9, 0, H + 4.5],
    [9, H, windowed.long / 2 + 4.5, H / 2],
    [9, H, -windowed.long / 2 - 4.5, H / 2],
  ]) {
    add(
      new THREE.BoxGeometry(w, h, 0.1),
      hidden,
      [x, y, -windowed.far - 0.1],
      windowed.object,
    ).receiveShadow = false
  }
  const sky = new THREE.HemisphereLight('#fff', '#a87b52', 1)
  scene.add(sky)
  const glow = new THREE.PointLight('#ffb060', 0, 9, 1.6)
  glow.position.copy(lit.at ?? new THREE.Vector3(0.4, H - 0.5, 0.2))
  glow.castShadow = true
  glow.shadow.mapSize.set(1024, 1024)
  glow.shadow.bias = -0.003
  glow.shadow.normalBias = 0.03
  glow.shadow.radius = 5
  scene.add(glow)
  const fairy = new THREE.PointLight('#ffbf70', 0, 6, 1.8)
  fairy.position.set(-1, 2.6, -2.3)
  const fromScreen = new THREE.PointLight('#cfe6df', 0, 3, 1.8)
  if (has.desk)
    fromScreen.position.copy(has.desk.localToWorld(new THREE.Vector3(0.31, 1.15, -0.05)))
  // Follows the character, so that the face is never in the dark.
  const fill = new THREE.PointLight('#ffdcb8', 0, 3.4, 1.4)
  scene.add(fairy, fromScreen, fill)

  const TIMES = {
    day: {
      sun: '#fff0d2',
      sunI: 4.4,
      at: [2.2, 5.4, -7],
      key: '#fff8ec',
      keyI: 1.15,
      sky: '#f4f7fb',
      skyI: 0.7,
      env: 0.3,
      glow: 0,
      fairy: 0,
      bulbs: 0.35,
      lamp: 0,
      fill: 0,
      screen: 0,
      exposure: 1.16,
    },
    evening: {
      sun: '#ff9a4c',
      sunI: 6.5,
      at: [3.4, 3.6, -7],
      key: '#ffd0ae',
      keyI: 0.62,
      sky: '#e6bfcf',
      skyI: 0.5,
      env: 0.2,
      glow: 9,
      fairy: 2,
      bulbs: 2.4,
      lamp: 1.1,
      fill: 1.5,
      screen: 0.4,
      exposure: 1.05,
    },
    night: {
      sun: '#8fb0ff',
      sunI: 1.5,
      at: [2.2, 5.4, -7],
      key: '#8ea4d8',
      keyI: 0.22,
      sky: '#7288bd',
      skyI: 0.22,
      env: 0.07,
      glow: 26,
      fairy: 5,
      bulbs: 4,
      lamp: 1.7,
      fill: 1.9,
      screen: 1.1,
      exposure: 1.12,
    },
  }
  const now = { ...structuredClone(TIMES.day), power: 1 }
  for (const k of ['sun', 'key', 'sky']) now[k] = new THREE.Color(TIMES.day[k])
  const tint = new THREE.Color()
  const up = new THREE.Vector3(0, 1, 0)
  const extra = has.lit ?? []
  let begun = false
  /** Moves the light towards a time of day: all the way for 1, and the first time it is asked. */
  function light(time, much, { lamp = null, dim = 1, power = 1 } = {}) {
    const amount = begun ? much : 1
    begun = true
    const to = { ...TIMES[time] }
    if (lamp === false) to.glow = to.lamp = 0
    if (lamp) {
      to.glow = Math.max(to.glow, 7)
      to.lamp = Math.max(to.lamp, 1.1)
    }
    // With no lamp there is still a little light in the evening.
    if (!lit.at) to.glow *= 0.45
    else if (lit.fire && !lit.fire.visible) to.glow *= 0.2
    else to.glow *= lit.power
    if (!has.lights) to.fairy *= 0.25
    to.glow *= dim
    to.lamp *= dim
    to.screen *= power
    to.power = power
    to.sunI *= outside.sun
    for (const k of ['sun', 'key', 'sky']) now[k].lerp(tint.set(to[k]), amount)
    for (const k of [
      'sunI',
      'keyI',
      'skyI',
      'env',
      'glow',
      'fairy',
      'bulbs',
      'lamp',
      'screen',
      'fill',
      'exposure',
      'power',
    ])
      now[k] += (to[k] - now[k]) * amount
    now.at = now.at.map((v, i) => v + (to.at[i] - v) * amount)
    sun.color.copy(now.sun)
    sun.intensity = now.sunI
    // The sun is always behind the wall with the largest window.
    sun.position.set(...now.at)
    if (windowed === sides.left) sun.position.applyAxisAngle(up, Math.PI / 2)
    key.color.copy(now.key)
    key.intensity = now.keyI
    sky.color.copy(now.sky)
    sky.intensity = now.skyI
    scene.environmentIntensity = now.env
    glow.intensity = now.glow
    glow.shadow.autoUpdate = now.glow > 0.05
    fairy.intensity = now.fairy
    fromScreen.intensity = now.screen
    fill.intensity = now.fill
    bulbMat.emissiveIntensity = now.bulbs
    for (const shade of shades) shade.emissiveIntensity = now.lamp
    renderer.toneMappingExposure = now.exposure
    outside.show(time, amount)
    for (const run of extra) run(time, now)
    for (const { material } of has.screens ?? [])
      material.color.setScalar((0.72 + now.screen * 0.2) * (0.05 + 0.95 * now.power))
  }

  /** Pulls the chair at the table out, from 0 to 1. */
  function pull(amount) {
    if (!has.diner) return
    const { object, from, by } = has.diner
    object.position.copy(from).addScaledVector(by, amount)
  }

  let game = null
  let shown = 0
  /** Has a game on the screen at the desk, or what is usually there. */
  function play(on, t) {
    const screen = has.deskScreen
    if (!screen || (!on && !game)) return
    if (on && game) {
      // Smooth enough for a small screen, and much less work than every frame.
      if (Math.abs(t - shown) > 1 / 16) game.show((shown = t))
      return
    }
    if (on) game = makeGame((shown = t))
    else {
      game.map.dispose()
      game = null
    }
    screen.material.map = on ? game.map : has.screenArt
    fromScreen.color.set(on ? '#ff9ab8' : '#cfe6df')
  }

  /** Puts words on the cards, and takes the rest down. Null is for a board that is only a picture. */
  function pinUp(texts) {
    for (const [i, card] of (has.cards ?? []).entries()) {
      const text = texts ? (texts[i] ?? '') : null
      card.paper.visible = card.pin.visible = text !== ''
      if (text === card.text || text === '') continue
      card.text = text
      card.redraw()
    }
  }

  return {
    scene,
    light,
    under,
    has,
    drawBlanket,
    zeds,
    fill,
    /** The clock on the wall, and the one on the screen. */
    tick() {
      has.dial?.redraw()
      has.screenArt?.redraw()
    },
    outside,
    curtains,
    pinUp,
    play,
    pull,
    seat,
    rest,
    confetti,
    things,
    opposite,
  }
}
