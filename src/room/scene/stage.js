import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BED, EDGE, blanketAt } from './bed.js'
import { DECOR, POSTERS, RUGS, WALLS } from './decor.js'
import { PLANT } from './habits.js'
import { makeOutside } from './outside.js'
import * as P from './paint.js'
import { CAT, makeCat } from './pet.js'
import { makeChair, makeConfetti } from './props.js'
import { sheet } from './shapes.js'

const W = 6 // the floor, each way
const H = 3.1

/** Builds the room, its furniture and its lights. `clock` gives the time as `{ hours, minutes }`. */
export function makeStage(renderer, clock) {
  const scene = new THREE.Scene()
  const maker = new THREE.PMREMGenerator(renderer)
  const surroundings = new RoomEnvironment()
  scene.environment = maker.fromScene(surroundings, 0.04).texture
  surroundings.dispose()
  maker.dispose()
  const made = new Map()
  /** Plain colours are shared, so that things of the same colour can be drawn together. */
  const mat = (options) => {
    const known = JSON.stringify(options)
    if (options.map || !made.has(known)) {
      const material = new THREE.MeshStandardMaterial({ roughness: 0.8, ...options })
      if (options.map) return material
      made.set(known, material)
    }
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

  // ---- The shell ----
  add(block(W + 0.36, 0.3, W + 0.36, 0.03), walnut, [-0.0, -0.158, 0])
  add(new THREE.PlaneGeometry(W, W), mat({ map: P.floor(), roughness: 0.55 }), [0, 0, 0], scene, {
    cast: false,
    turn: [-Math.PI / 2, 0, 0],
  })
  /** What the owner has chosen, by the same names as in `DECOR`. */
  const chosen = Object.fromEntries(Object.entries(DECOR).map(([name, [first]]) => [name, first]))
  const wallPaint = P.plaster(() => WALLS[chosen.walls])
  wallPaint.wrapS = wallPaint.wrapT = THREE.RepeatWrapping
  const wallMat = mat({ map: wallPaint, roughness: 0.95 })
  add(block(0.18, H, W + 0.18, 0.015), wallMat, [-W / 2 - 0.09, H / 2, -0.09])

  const hole = { x: 0.25, y: 1.72, w: 1.9, h: 1.45 }
  const wall = new THREE.Shape()
  wall
    .moveTo(-W / 2, 0)
    .lineTo(W / 2, 0)
    .lineTo(W / 2, H)
    .lineTo(-W / 2, H)
    .closePath()
  const cut = new THREE.Path()
  cut
    .moveTo(hole.x - hole.w / 2, hole.y - hole.h / 2)
    .lineTo(hole.x - hole.w / 2, hole.y + hole.h / 2)
    .lineTo(hole.x + hole.w / 2, hole.y + hole.h / 2)
    .lineTo(hole.x + hole.w / 2, hole.y - hole.h / 2)
    .closePath()
  wall.holes.push(cut)
  const wallShape = new THREE.ExtrudeGeometry(wall, { depth: 0.18, bevelEnabled: false })
  const wallUv = wallShape.attributes.uv
  for (let i = 0; i < wallUv.count; i++) wallUv.setXY(i, wallUv.getX(i) / 5, wallUv.getY(i) / 5)
  add(wallShape, wallMat, [0, 0, -W / 2 - 0.18])
  // Panelling and skirting
  add(block(W, 0.13, 0.035, 0.012), cream, [0, 0.065, -W / 2 + 0.017])
  add(block(0.035, 0.13, W, 0.012), cream, [-W / 2 + 0.017, 0.065, 0])

  // ---- The window ----
  const frame = (w, h, x, y, z = -W / 2 - 0.05, d = 0.09) =>
    add(block(w, h, d, 0.012), cream, [x, y, z])
  for (const side of [-1, 1]) {
    frame(0.08, hole.h, hole.x + side * (hole.w / 2 - 0.04), hole.y)
    frame(hole.w, 0.08, hole.x, hole.y + side * (hole.h / 2 - 0.04))
  }
  frame(0.05, hole.h, hole.x, hole.y)
  frame(hole.w, 0.045, hole.x, hole.y + 0.2)
  frame(hole.w + 0.22, 0.06, hole.x, hole.y - hole.h / 2 - 0.02, -W / 2 + 0.06, 0.26)
  const outside = makeOutside(scene, hole, -W / 2)

  // Curtains
  const drapes = []
  add(rod(0.018, 2.75), brass, [hole.x, 2.66, -W / 2 + 0.13], scene, {
    turn: [0, 0, Math.PI / 2],
  })
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(0.038, 20, 14), brass, [hole.x + side * 1.39, 2.66, -W / 2 + 0.13])
    const cloth = new THREE.PlaneGeometry(0.5, 1.86, 60, 14)
    const at = cloth.attributes.position
    for (let i = 0; i < at.count; i++) {
      const [x, y] = [at.getX(i), at.getY(i)]
      const down = 0.5 - y / 1.86
      at.setZ(i, Math.sin(x * 62) * (0.03 + down * 0.018))
      at.setX(i, x * (1 + down * 0.12))
    }
    cloth.computeVertexNormals()
    const drape = add(
      cloth,
      mat({ map: P.weave('#e8d6b4', [5, 14]), side: THREE.DoubleSide, roughness: 1 }),
      [hole.x + side * 1.13, 1.72, -W / 2 + 0.13],
    )
    drapes.push({ drape, side })
  }
  let drawn = 0
  /** Moves the curtains: to 1 when they are closed. */
  function curtains(closed, amount) {
    drawn += ((closed ? 1 : 0) - drawn) * amount
    for (const { drape, side } of drapes) {
      // The outer edge stays where it is.
      drape.scale.x = 1 + drawn * 1.85
      drape.position.x = hole.x + side * (1.38 - 0.25 * drape.scale.x)
    }
  }

  // ---- Under the window: a long low cabinet with a record player ----
  const cabinet = group(0.25, 0, -2.66)
  under(0.25, -2.55, 2.7, 1.1)
  add(block(2.1, 0.44, 0.52, 0.025), walnut, [0, 0.42, 0], cabinet)
  for (const x of [-0.68, 0, 0.68]) {
    add(block(0.655, 0.36, 0.03, 0.012), oak, [x, 0.42, 0.262], cabinet)
    add(new THREE.SphereGeometry(0.017, 14, 10), brass, [x + 0.24, 0.47, 0.29], cabinet)
  }
  for (const x of [-0.92, 0.92])
    for (const z of [-0.18, 0.18]) add(rod(0.016, 0.2, 0.026), walnut, [x, 0.1, z], cabinet)
  const player = new THREE.Group()
  player.position.set(-0.5, 0.64, 0.02)
  cabinet.add(player)
  add(
    block(0.52, 0.09, 0.4, 0.025),
    mat({ color: '#c96f4a', roughness: 0.5 }),
    [0, 0.045, 0],
    player,
  )
  const record = add(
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
    player,
  )
  const armOf = new THREE.Group()
  armOf.position.set(0.18, 0.12, -0.12)
  player.add(armOf)
  add(rod(0.007, 0.25), brass, [0, 0, 0.12], armOf, { turn: [Math.PI / 2, 0, 0] })
  add(rod(0.026, 0.05), brass, [0, -0.01, 0], armOf)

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
  plant(cabinet, [0.78, 0.64, 0], { size: 0.55, leaves: 16, pot: '#f0e6d2' })
  add(
    lathe([
      [0, 0],
      [0.05, 0],
      [0.075, 0.06],
      [0.06, 0.14],
      [0.028, 0.19],
      [0.034, 0.22],
    ]),
    mat({ color: '#5f7f73', roughness: 0.35 }),
    [0.36, 0.64, 0.05],
    cabinet,
  )

  // ---- The desk, along the left wall ----
  const desk = group(-2.56, 0, 0.55)
  under(-2.5, 0.55, 1.25, 2.5)
  add(block(0.8, 0.045, 1.9, 0.018), oak, [0, 0.62, 0], desk)
  for (const x of [-0.32, 0.32])
    for (const z of [-0.85, 0.85]) add(rod(0.018, 0.6, 0.028), oak, [x, 0.3, z], desk)
  add(block(0.6, 0.15, 0.46, 0.015), oak, [-0.04, 0.53, 0.55], desk)
  add(new THREE.SphereGeometry(0.016, 14, 10), brass, [0.27, 0.53, 0.55], desk)
  const screenArt = P.dashboard(clock)
  add(block(0.035, 0.56, 0.86, 0.02), dark, [-0.17, 1.06, -0.05], desk)
  const screen = add(
    new THREE.PlaneGeometry(0.82, 0.512),
    new THREE.MeshBasicMaterial({ map: screenArt }),
    [-0.15, 1.06, -0.05],
    desk,
    { cast: false, turn: [0, Math.PI / 2, 0] },
  )
  add(rod(0.02, 0.2), dark, [-0.18, 0.74, -0.05], desk)
  add(rod(0.12, 0.014), dark, [-0.17, 0.65, -0.05], desk)
  add(block(0.15, 0.02, 0.42, 0.01), cream, [0.305, 0.653, -0.08], desk)
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 10; k++)
      add(
        block(0.032, 0.012, 0.032, 0.005),
        k === 9 && r === 1 ? mat({ color: '#c96f4a' }) : mat({ color: '#fffaf0' }),
        [0.265 + r * 0.04, 0.667, -0.25 + k * 0.038],
        desk,
        { cast: false },
      )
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
  mug(desk, [0.12, 0.645, 0.32], '#5f7f73')
  // An open notebook and pencil
  const book = new THREE.Group()
  book.position.set(0.1, 0.65, 0.62)
  book.rotation.y = 0.2
  desk.add(book)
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

  // The noticeboard above it
  const board = group(-W / 2 + 0.03, 1.98, 0.55)
  add(block(0.045, 0.86, 1.5, 0.015), oak, [0, 0, 0], board)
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
    board,
  )
  // From the top left, as somebody in the room reads them
  const cards = [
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
      for (let k = 0; k < 3; k++) c.fillRect(84, 80 + k * 48, 68 + ((i * 13 + k * 23) % 40) * 2, 12)
      c.strokeStyle = 'rgba(50,50,45,.7)'
      c.lineWidth = 6
      for (let k = 0; k < 3; k++) c.strokeRect(36, 72 + k * 48, 26, 26)
    })
    card.redraw = map.redraw
    card.paper = add(block(0.008, 0.27, 0.26, 0.003), mat({ map }), [0.036, y, z], board, {
      turn: [tilt, 0, 0],
    })
    card.pin = add(
      new THREE.SphereGeometry(0.014, 14, 10),
      mat({ color: ['#c4603c', '#5f7f73', '#e3b65f'][i % 3], roughness: 0.35 }),
      [0.046, y + 0.11, z],
      board,
    )
    return card
  })
  /** Puts words on the cards, and takes the rest down. Null is for a board that is only a picture. */
  function pinUp(texts) {
    for (const [i, card] of cards.entries()) {
      const text = texts ? (texts[i] ?? '') : null
      card.paper.visible = card.pin.visible = text !== ''
      if (text === card.text || text === '') continue
      card.text = text
      card.redraw()
    }
  }

  // ---- The bookcase, in the corner ----
  const shelves = group(-2.76, 0, -1.75)
  under(-2.72, -1.75, 0.95, 2.0)
  const tall = 2.15
  for (const z of [-0.68, 0.68]) add(block(0.38, tall, 0.04, 0.01), oak, [0, tall / 2, z], shelves)
  add(
    block(0.02, tall - 0.06, 1.34, 0.005),
    mat({ map: P.wood(28, 47) }),
    [-0.18, tall / 2, 0],
    shelves,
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
  for (let level = 0; level < 5; level++) {
    const y = 0.06 + level * 0.515
    add(block(0.38, 0.035, 1.34, 0.008), oak, [0, y, 0], shelves)
    if (level === 4) break
    let z = -0.62
    const end = [0.6, 0.1, 0.6, -0.05][level]
    while (z < end) {
      const thick = 0.032 + P.random() * 0.038
      const high = 0.26 + P.random() * 0.14
      const deep = 0.2 + P.random() * 0.06
      const last = z + thick > end - 0.05
      const b = add(
        block(deep, high, thick, 0.006),
        mat({ color: spines[Math.floor(P.random() * spines.length)], roughness: 0.75 }),
        [0.04, y + 0.018 + high / 2, z + thick / 2 + (last ? 0.03 : 0)],
        shelves,
        { turn: last ? [-0.16, 0, 0] : undefined },
      )
      if (P.random() > 0.4)
        add(
          block(0.004, 0.02, thick * 0.7, 0.001),
          brass,
          [0.042 + deep / 2, b.position.y + high * 0.28, b.position.z],
          shelves,
          { cast: false },
        )
      z += thick + 0.003
    }
  }
  plant(shelves, [0.03, 0.06 + 0.515 + 0.018, 0.42], { size: 0.38, leaves: 12, pot: '#c96f4a' })
  // A globe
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
    [0.03, 1.605 + 0.21, 0.28],
    shelves,
  )
  add(
    new THREE.TorusGeometry(0.14, 0.008, 10, 40, Math.PI * 1.1),
    brass,
    [0.03, 1.605 + 0.21, 0.28],
    shelves,
    { turn: [0.4, Math.PI / 2, 1.2] },
  )
  add(rod(0.07, 0.03, 0.02), brass, [0.03, 1.64, 0.28], shelves)

  // ---- The armchair, lamp and side table ----
  const chair = group(2.05, 0, -1.75, 0.35)
  under(2.05, -1.72, 1.75, 1.6, 0.5)
  const plush = mat({ map: P.weave('#d49a45', [6, 6]), roughness: 1 })
  add(block(1.02, 0.26, 0.86, 0.09), plush, [0, 0.3, 0], chair)
  add(block(0.7, 0.18, 0.7, 0.08), plush, [0, 0.47, 0.06], chair)
  add(block(1.0, 0.78, 0.24, 0.11), plush, [0, 0.66, -0.36], chair, { turn: [-0.14, 0, 0] })
  for (const side of [-1, 1])
    add(block(0.2, 0.42, 0.84, 0.09), plush, [side * 0.46, 0.45, 0.02], chair)
  for (const x of [-0.4, 0.4])
    for (const z of [-0.32, 0.32]) add(rod(0.018, 0.18, 0.028), walnut, [x, 0.09, z], chair)

  const lamp = group(2.68, 0, -2.62)
  under(2.68, -2.62, 0.5, 0.5)
  add(rod(0.15, 0.03), brass, [0, 0.015, 0], lamp)
  add(rod(0.013, 1.72), brass, [0, 0.87, 0], lamp)
  const shadeMat = mat({
    color: '#f7e7c6',
    emissive: '#ffb765',
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
    roughness: 1,
  })
  add(new THREE.CylinderGeometry(0.17, 0.27, 0.34, 48, 1, true), shadeMat, [0, 1.76, 0], lamp, {
    cast: false,
  })

  const side = group(1.22, 0, -1.92)
  under(1.22, -1.92, 0.75, 0.75)
  add(rod(0.26, 0.03), walnut, [0, 0.48, 0], side)
  add(rod(0.022, 0.46), walnut, [0, 0.24, 0], side)
  add(rod(0.17, 0.025), walnut, [0, 0.013, 0], side)
  const cup = mug(side, [0.06, 0.495, 0.08], '#f3ead9')
  add(block(0.2, 0.03, 0.15, 0.008), mat({ color: '#5f7f73' }), [-0.08, 0.512, -0.05], side, {
    turn: [0, 0.4, 0],
  })

  // Wall clock and a picture
  const dial = P.clock(clock)
  add(rod(0.23, 0.05), walnut, [2.1, 2.3, -W / 2 + 0.03], scene, { turn: [Math.PI / 2, 0, 0] })
  add(new THREE.CircleGeometry(0.2, 48), mat({ map: dial }), [2.1, 2.3, -W / 2 + 0.057], scene, {
    cast: false,
  })
  add(block(0.6, 0.76, 0.04, 0.01), oak, [-1.85, 1.95, -W / 2 + 0.02])
  const poster = P.paint(384, 512, (c, w, h) => POSTERS[chosen.poster](c, w, h))
  add(
    new THREE.PlaneGeometry(0.52, 0.68),
    mat({ map: poster }),
    [-1.85, 1.95, -W / 2 + 0.043],
    scene,
    { cast: false },
  )

  // Rug and big plant
  const rugArt = P.rug((c, w) => RUGS[chosen.rug](c, w))
  add(
    new THREE.CylinderGeometry(1.42, 1.42, 0.022, 128),
    [mat({ color: '#e0d0b2' }), mat({ map: rugArt, roughness: 1 }), cream],
    [0.6, 0.012, 0.95],
    scene,
    { cast: false },
  )
  under(-2.35, 2.35, 1.05, 1.05)
  plant(scene, [PLANT.x, 0, PLANT.z], {
    size: PLANT.size,
    leaves: 20,
    long: 0.72,
    wide: 0.24,
    pot: '#f0e6d2',
  })

  // ---- The bed, at the front on the right ----
  const bed = group(BED.x, 0, BED.z)
  under(2.46, 1.36, 1.5, 2.6, 0.5)
  add(block(1.0, 0.16, 1.9, 0.03), oak, [0, 0.2, 0], bed)
  add(block(1.06, 0.78, 0.07, 0.035), oak, [0, 0.41, -0.96], bed)
  add(block(1.06, 0.42, 0.07, 0.035), oak, [0, 0.23, 0.96], bed)
  add(
    block(0.95, 0.18, 1.84, 0.07),
    mat({ map: P.weave('#f6efe2', [8, 14]), roughness: 1 }),
    [0, 0.35, 0],
    bed,
  )
  const pillow = new THREE.SphereGeometry(1, 40, 24)
  {
    const at = pillow.attributes.position
    const soft = (v) => Math.sign(v) * Math.abs(v) ** 0.55
    for (let i = 0; i < at.count; i++)
      at.setXYZ(i, soft(at.getX(i)) * 0.36, at.getY(i) * 0.085, soft(at.getZ(i)) * 0.2)
    pillow.computeVertexNormals()
  }
  add(pillow, mat({ map: P.weave('#fffaf0', [5, 4]), roughness: 1 }), [0, 0.5, -0.68], bed, {
    turn: [0.2, 0, 0],
  })
  // The blanket follows whoever is getting into it.
  const BN = 60
  const flatBed = { edge: EDGE.made, body: 0, legs: 0 }
  const blanket = add(
    sheet(BN, BN, blanketAt(flatBed)),
    new THREE.MeshStandardMaterial({
      map: P.weave('#c96f4a', [9, 11]),
      roughness: 1,
      side: THREE.DoubleSide,
    }),
    [0, 0, 0],
    bed,
  )
  let lain = ''
  function drawBlanket({ edge, body, legs, high }, t) {
    // It breathes in steps too small to see, because each one works out the whole blanket.
    const breath = Math.round(Math.sin(t * 1.25) * 10) / 10
    const now = `${edge.toFixed(3)},${body.toFixed(3)},${legs.toFixed(3)},${high},${body && breath}`
    if (now === lain) return
    lain = now
    const rule = blanketAt({ edge, body, legs, high, breath })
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

  // String lights along the back wall
  const wire = new THREE.CatmullRomCurve3(
    Array.from(
      { length: 21 },
      (_, i) =>
        new THREE.Vector3(
          -2.85 + i * 0.285,
          2.94 - (i % 5 === 0 ? 0 : [0, 0.09, 0.13, 0.13, 0.09][i % 5]),
          -W / 2 + 0.05,
        ),
    ),
  )
  add(new THREE.TubeGeometry(wire, 120, 0.005, 6), dark, [0, 0, 0], scene, { cast: false })
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff1cf',
    emissive: '#ffc26b',
    emissiveIntensity: 0,
  })
  for (let i = 0; i < 26; i++) {
    const p = wire.getPoint((i + 0.5) / 26)
    add(new THREE.SphereGeometry(0.026, 14, 10), bulbMat, [p.x, p.y - 0.03, p.z + 0.01], scene, {
      cast: false,
    })
  }

  // What moves about, or comes and goes
  const seat = makeChair()
  const cat = makeCat()
  const confetti = makeConfetti()
  scene.add(seat.object, cat.root, confetti.object)

  // Draws everything that never moves in as few pieces as possible.
  scene.updateMatrixWorld(true)
  const moves = new Set([record, screen, blanket, globe])
  for (const { drape } of drapes) moves.add(drape)
  for (const { paper, pin } of cards) moves.add(paper).add(pin)
  for (const group of [armOf, cup, seat.object, cat.root]) group.traverse((m) => moves.add(m))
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
    [sun, 2048],
    [key, 2048],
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
  // Keeps the sun out, except through the window. It stands behind the back wall, so that it is in
  // the way of no other light.
  const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  for (const [w, h, x, y] of [
    [24, 9, 0, H + 4.5],
    [9, H, W / 2 + 4.5, H / 2],
    [9, H, -W / 2 - 4.5, H / 2],
  ]) {
    add(new THREE.BoxGeometry(w, h, 0.1), hidden, [x, y, -W / 2 - 0.1]).receiveShadow = false
  }
  const sky = new THREE.HemisphereLight('#fff', '#a87b52', 1)
  scene.add(sky)
  const glow = new THREE.PointLight('#ffb060', 0, 9, 1.6)
  glow.position.set(2.62, 1.72, -2.5)
  glow.castShadow = true
  glow.shadow.mapSize.set(1024, 1024)
  glow.shadow.bias = -0.003
  glow.shadow.normalBias = 0.03
  glow.shadow.radius = 5
  scene.add(glow)
  const fairy = new THREE.PointLight('#ffbf70', 0, 6, 1.8)
  fairy.position.set(-1, 2.6, -2.3)
  const fromScreen = new THREE.PointLight('#cfe6df', 0, 3, 1.8)
  fromScreen.position.set(-2.25, 1.15, 0.5)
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
  /** Moves the light towards a time of day: all the way for 1. */
  function light(time, amount, { lamp = null, dim = 1, power = 1 } = {}) {
    const to = { ...TIMES[time] }
    if (lamp === false) to.glow = to.lamp = 0
    if (lamp) {
      to.glow = Math.max(to.glow, 7)
      to.lamp = Math.max(to.lamp, 1.1)
    }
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
    sun.position.set(...now.at)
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
    shadeMat.emissiveIntensity = now.lamp
    renderer.toneMappingExposure = now.exposure
    outside.show(time, amount)
    screen.material.color.setScalar((0.72 + now.screen * 0.2) * (0.05 + 0.95 * now.power))
  }

  return {
    scene,
    light,
    under,
    record,
    armOf,
    drawBlanket,
    zeds,
    fill,
    /** The clock on the wall, and the one on the screen. */
    tick() {
      dial.redraw()
      screenArt.redraw()
    },
    outside,
    curtains,
    pinUp,
    seat,
    cup,
    globe,
    cat,
    confetti,
    /** Changes what the owner has chosen. Says whether anything is different. */
    decorate(next) {
      const wanted = Object.keys(DECOR).filter(
        (name) => DECOR[name].includes(next[name]) && next[name] !== chosen[name],
      )
      for (const name of wanted) chosen[name] = next[name]
      const arts = { walls: wallPaint, rug: rugArt, poster }
      for (const name of wanted) arts[name]?.redraw()
      cat.root.visible = chosen.pet === 'cat'
      return wanted.length > 0
    },
    /** What can be touched, and the space it takes up. */
    things: [
      ['lamp', [2.38, 1.45, -2.92], [2.98, 2.0, -2.32]],
      ['record', [-0.53, 0.6, -2.88], [0.03, 0.86, -2.4]],
      ['curtains', [-1.2, 0.95, -3.1], [1.7, 2.66, -2.82]],
      ['globe', [-2.9, 1.62, -1.65], [-2.54, 1.99, -1.29]],
      ['board', [-3, 1.55, -0.2], [-2.9, 2.41, 1.3]],
      ['cat', [CAT.x - 0.27, 0, CAT.z - 0.27], [CAT.x + 0.27, 0.3, CAT.z + 0.27]],
    ].map(([name, from, to]) => ({
      name,
      box: new THREE.Box3(new THREE.Vector3(...from), new THREE.Vector3(...to)),
    })),
  }
}
