import * as THREE from 'three'
import { DOOR } from './things.js'

const RAD = Math.PI / 180

/** Furniture that the first room does not have. Each is drawn with its back at -z and its front at +z. */
export function addMore(make, o) {
  const { P, add, block, rod, lathe, mat, shade, woodOf, mug, moves, touch, has, inUse } = o
  const { lampShade, glowAt, oak, walnut, cream, brass, dark, bulbMat } = o
  const steel = mat({ color: '#c9cdcf', metalness: 0.6, roughness: 0.35 })
  const legs = (it, w, d, high, material, r = 0.02) => {
    for (const x of [-w / 2, w / 2])
      for (const z of [-d / 2, d / 2]) add(rod(r, high, r * 1.3), material, [x, high / 2, z], it)
  }
  const cloth = (colour, repeat = [6, 6]) => mat({ map: P.weave(colour, repeat), roughness: 1 })
  const paintOf = (t, usual) => (t.colour ? mat({ color: t.colour, roughness: 0.6 }) : usual)
  /** A row of fronts with handles. */
  const fronts = (it, w, y, high, z, each, material, { handle = 'knob', down = false } = {}) => {
    const many = Math.max(1, Math.round(w / each))
    const wide = w / many
    for (let i = 0; i < many; i++) {
      const x = (i - (many - 1) / 2) * wide
      add(block(wide - 0.022, high - 0.022, 0.026, 0.01), material, [x, y, z], it)
      if (handle === 'bar')
        add(rod(0.008, wide * 0.4), brass, [x, y + high * 0.34, z + 0.03], it, {
          turn: [0, 0, Math.PI / 2],
        })
      else
        add(
          new THREE.SphereGeometry(0.017, 14, 10),
          brass,
          [down ? x + (i % 2 ? -1 : 1) * (wide / 2 - 0.06) : x, y, z + 0.028],
          it,
        )
    }
  }

  Object.assign(make, {
    sofa(t, it) {
      const w = t.size[0]
      shade(t, w + 0.6, 1.6, 0.5)
      const plush = cloth(t.colour ?? '#7d93a6', [10, 6])
      add(block(w, 0.26, 0.86, 0.09), plush, [0, 0.3, 0], it)
      const seats = Math.max(2, Math.round((w - 0.4) / 0.75))
      const each = (w - 0.36) / seats
      for (let i = 0; i < seats; i++) {
        const x = (i - (seats - 1) / 2) * each
        add(block(each - 0.01, 0.18, 0.7, 0.07), plush, [x, 0.47, 0.06], it)
        add(block(each - 0.01, 0.5, 0.2, 0.09), plush, [x, 0.78, -0.3], it, { turn: [-0.14, 0, 0] })
      }
      add(block(w - 0.06, 0.7, 0.18, 0.08), plush, [0, 0.62, -0.4], it, { turn: [-0.08, 0, 0] })
      for (const side of [-1, 1])
        add(block(0.2, 0.42, 0.84, 0.09), plush, [side * (w / 2 - 0.1), 0.45, 0.02], it)
      legs(it, w - 0.3, 0.6, 0.18, woodOf(t, walnut))
    },
    drawers(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.4, d + 0.5)
      const body = paintOf(t, woodOf(t, oak))
      add(block(w, h - 0.1, d, 0.02), body, [0, 0.1 + (h - 0.1) / 2, 0], it)
      legs(it, w - 0.12, d - 0.12, 0.1, walnut)
      const rows = Math.max(1, Math.round((h - 0.12) / 0.23))
      const high = (h - 0.16) / rows
      for (let i = 0; i < rows; i++)
        fronts(
          it,
          w - 0.05,
          0.13 + high * (i + 0.5),
          high,
          d / 2,
          0.75,
          t.colour ? body : woodOf(t, oak),
        )
    },
    wardrobe(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.5, d + 0.6, 0.5)
      const body = paintOf(t, woodOf(t, oak))
      add(block(w, h - 0.08, d, 0.025), body, [0, 0.08 + (h - 0.08) / 2, 0], it)
      add(block(w + 0.05, 0.05, d + 0.04, 0.015), body, [0, h - 0.025, 0], it)
      legs(it, w - 0.14, d - 0.14, 0.08, walnut, 0.03)
      fronts(it, w - 0.06, h / 2 + 0.02, h - 0.2, d / 2, 0.55, body, { down: true })
    },
    table(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.4, d + 0.4, 0.36)
      const top = paintOf(t, woodOf(t, oak))
      if (t.round) {
        add(rod(w / 2, 0.035), top, [0, h - 0.018, 0], it)
        add(rod(0.035, h - 0.04), woodOf(t, oak), [0, h / 2, 0], it)
        add(rod(w * 0.28, 0.025, w * 0.24), woodOf(t, oak), [0, 0.013, 0], it)
      } else {
        add(block(w, 0.045, d, 0.018), top, [0, h - 0.023, 0], it)
        legs(it, w - 0.12, d - 0.12, h - 0.04, woodOf(t, oak))
      }
    },
    chair(t, it) {
      shade(t, 0.75, 0.75, 0.32)
      const body = woodOf(t, oak)
      const seat = paintOf(t, body)
      add(block(0.42, 0.04, 0.4, 0.018), seat, [0, 0.42, 0.02], it)
      legs(it, 0.34, 0.32, 0.41, body, 0.014)
      for (const x of [-0.18, 0.18])
        add(rod(0.014, 0.44), body, [x, 0.63, -0.18], it, { turn: [-0.08, 0, 0] })
      for (const y of [0.62, 0.72, 0.82])
        add(block(0.37, 0.05, 0.02, 0.008), seat, [0, y, -0.18 - (y - 0.63) * 0.08], it)
    },
    stool(t, it) {
      const h = t.size[2]
      shade(t, 0.55, 0.55, 0.32)
      add(rod(0.165, 0.035), paintOf(t, woodOf(t, oak)), [0, h - 0.018, 0], it)
      legs(it, 0.2, 0.2, h - 0.03, woodOf(t, oak), 0.013)
    },
    counter(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.4, d + 0.6)
      const doors = paintOf(t, mat({ color: '#6f8f86', roughness: 0.6 }))
      add(block(w, h - 0.12, d - 0.04, 0.012), doors, [0, 0.08 + (h - 0.12) / 2, -0.02], it)
      add(block(w - 0.04, 0.08, d - 0.12, 0.005), dark, [0, 0.04, -0.03], it)
      const slab = woodOf(t, oak)
      fronts(it, w - 0.02, 0.36, 0.5, d / 2 - 0.035, 0.5, doors, { handle: 'bar' })
      if (!t.sink) return void add(block(w + 0.01, 0.045, d, 0.012), slab, [0, h - 0.022, 0], it)
      // The top goes round the basin.
      const [bw, bd] = [0.52, 0.34]
      const side = (w + 0.01 - bw) / 2
      for (const s of [-1, 1])
        add(block(side, 0.045, d, 0.01), slab, [s * (bw / 2 + side / 2), h - 0.022, 0], it)
      for (const s of [-1, 1])
        add(
          block(bw + 0.02, 0.045, (d - bd) / 2, 0.01),
          slab,
          [0, h - 0.022, s * (bd / 2 + (d - bd) / 4)],
          it,
        )
      add(block(bw + 0.02, 0.02, bd + 0.02, 0.005), steel, [0, h - 0.028, 0], it)
      add(
        block(bw - 0.04, 0.012, bd - 0.04, 0.005),
        mat({ color: '#8e9598', metalness: 0.5, roughness: 0.45 }),
        [0, h - 0.018, 0],
        it,
      )
      const tap = new THREE.CatmullRomCurve3(
        [
          [0, h, -0.22],
          [0, h + 0.22, -0.22],
          [0, h + 0.27, -0.14],
          [0, h + 0.2, -0.07],
        ].map((p) => new THREE.Vector3(...p)),
      )
      add(new THREE.TubeGeometry(tap, 30, 0.013, 10), steel, [0, 0, 0], it)
      for (const s of [-1, 1]) add(rod(0.018, 0.05), steel, [s * 0.1, h + 0.025, -0.22], it)
    },
    cooker(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.4, d + 0.6)
      const body = paintOf(t, mat({ color: '#efe9dd', roughness: 0.45 }))
      add(block(w, h, d, 0.02), body, [0, h / 2, 0], it)
      add(block(w - 0.12, 0.34, 0.02, 0.02), dark, [0, 0.3, d / 2 + 0.004], it)
      add(rod(0.011, w - 0.16), steel, [0, 0.52, d / 2 + 0.04], it, { turn: [0, 0, Math.PI / 2] })
      for (let i = 0; i < 4; i++)
        add(rod(0.022, 0.03), brass, [(i - 1.5) * 0.12, h - 0.09, d / 2 + 0.012], it, {
          turn: [Math.PI / 2, 0, 0],
        })
      add(block(w - 0.03, 0.012, d - 0.04, 0.005), dark, [0, h + 0.004, 0], it)
      for (const x of [-0.14, 0.14])
        for (const z of [-0.14, 0.13])
          add(new THREE.TorusGeometry(0.075, 0.007, 8, 28), steel, [x, h + 0.014, z], it, {
            turn: [Math.PI / 2, 0, 0],
          })
      // A pan of something, which it stirs
      const pan = new THREE.Group()
      pan.position.set(-0.1, h + 0.02, 0.12)
      it.add(pan)
      const red = mat({ color: '#c4553c', roughness: 0.35, side: THREE.DoubleSide })
      add(
        lathe([
          [0, 0],
          [0.12, 0],
          [0.13, 0.01],
          [0.132, 0.12],
          [0.14, 0.125],
          [0.126, 0.125],
          [0.12, 0.015],
          [0, 0.015],
        ]),
        red,
        [0, 0, 0],
        pan,
      )
      add(rod(0.121, 0.006), mat({ color: '#e0a04a', roughness: 0.5 }), [0, 0.085, 0], pan)
      for (const s of [-1, 1])
        add(new THREE.TorusGeometry(0.025, 0.008, 8, 18), red, [s * 0.145, 0.09, 0], pan, {
          turn: [Math.PI / 2, 0, 0],
        })
      if (!inUse('cook', t)) return
      // Steam
      has.pan = pan
      has.steam = Array.from({ length: 4 }, () => {
        const puff = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: P.puff(),
            transparent: true,
            depthWrite: false,
            opacity: 0,
          }),
        )
        puff.visible = false
        o.scene.add(puff)
        return puff
      })
    },
    fridge(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.4, d + 0.6, 0.5)
      const body = paintOf(t, mat({ color: '#dfe7e4', roughness: 0.35 }))
      add(block(w, h - 0.05, d, 0.06), body, [0, 0.05 + (h - 0.05) / 2, 0], it)
      const split = h > 1.2 ? h * 0.68 : h * 0.9
      add(block(w - 0.03, 0.012, 0.02, 0.003), dark, [0, split, d / 2 - 0.004], it)
      add(
        block(0.022, h * 0.22, 0.03, 0.01),
        steel,
        [-w / 2 + 0.09, split - h * 0.17, d / 2 + 0.02],
        it,
      )
      if (h > 1.2)
        add(
          block(0.022, h * 0.13, 0.03, 0.01),
          steel,
          [-w / 2 + 0.09, split + h * 0.11, d / 2 + 0.02],
          it,
        )
      for (const [x, y, c] of [
        [0.05, 0.86, '#e3b65f'],
        [0.17, 0.8, '#c96f4a'],
        [0.1, 0.76, '#5f7f73'],
      ])
        add(block(0.06, 0.06, 0.008, 0.003), mat({ color: c }), [x, h * y, d / 2 + 0.003], it)
    },
    pendant(t, it) {
      // Hung from where a ceiling would be.
      const up = 2.15
      add(rod(0.006, 0.95), dark, [0, up + 0.62, 0], it, { cast: false })
      lampShade(it, [0, up, 0], [0.06, 0.26, 0.24], t.colour)
      add(new THREE.SphereGeometry(0.05, 18, 12), bulbMat, [0, up - 0.05, 0], it, { cast: false })
      glowAt(t, up - 0.02, true, 0.34)
      touch('lamp', it.children[1], 0.05)
    },
    'table-lamp'(t, it) {
      add(
        lathe([
          [0, 0],
          [0.07, 0],
          [0.075, 0.02],
          [0.035, 0.07],
          [0.06, 0.13],
          [0.015, 0.2],
          [0, 0.2],
        ]),
        mat({ color: t.colour ?? '#5f7f73', roughness: 0.4 }),
        [0, 0, 0],
        it,
      )
      lampShade(it, [0, 0.3, 0], [0.08, 0.135, 0.18])
      glowAt(t, 0.42)
      touch('lamp', it, 0.03)
    },
    kettle(t, it) {
      const tin = mat({ color: t.colour ?? '#c4553c', roughness: 0.3 })
      add(
        lathe([
          [0, 0],
          [0.085, 0],
          [0.095, 0.02],
          [0.085, 0.09],
          [0.045, 0.13],
          [0, 0.135],
        ]),
        tin,
        [0, 0, 0],
        it,
      )
      add(new THREE.SphereGeometry(0.014, 14, 10), dark, [0, 0.145, 0], it)
      add(new THREE.TorusGeometry(0.075, 0.009, 8, 26, Math.PI), dark, [0, 0.105, 0], it)
      add(rod(0.012, 0.09, 0.018), tin, [0.105, 0.085, 0], it, { turn: [0, 0, -0.9] })
      const cup = mug(it, [-0.2, 0, 0.05], '#f3ead9')
      if (inUse('sip', t)) has.cup = cup
      cup.traverse((m) => moves.add(m))
      mug(it, [-0.24, 0, -0.09], '#8fb5a7')
    },
    tv(t, it) {
      const frame = paintOf(t, dark)
      const w = t.size[0]
      const h = w * 0.56
      const [y, z] = t.wall ? [0, 0.035] : [h / 2 + 0.07, 0]
      add(block(w, h, 0.035, 0.012), frame, [0, y, z], it)
      add(
        new THREE.PlaneGeometry(w - 0.04, h - 0.04),
        mat({ color: '#26343b', roughness: 0.15 }),
        [0, y, z + 0.0185],
        it,
        { cast: false },
      )
      if (t.wall) return void add(block(w * 0.4, h * 0.4, 0.03, 0.005), dark, [0, 0, 0.01], it)
      for (const s of [-1, 1])
        add(block(0.03, 0.07, 0.18, 0.008), frame, [s * w * 0.32, 0.035, 0], it)
    },
    books(t, it) {
      const tints = t.colour ? [t.colour, '#f0e6d2', t.colour] : ['#5f7f73', '#e3b65f', '#c96f4a']
      tints.forEach((c, i) =>
        add(
          block(0.28 - i * 0.03, 0.036, 0.19 - i * 0.015, 0.006),
          mat({ color: c, roughness: 0.75 }),
          [0, 0.018 + i * 0.037, 0],
          it,
          { turn: [0, (i - 1) * 0.16, 0] },
        ),
      )
    },
    mirror(t, it) {
      const [w, , h] = t.size
      add(block(w, h, 0.035, 0.012), woodOf(t, brass), [0, 0, 0.018], it)
      add(
        new THREE.PlaneGeometry(w - 0.07, h - 0.07),
        mat({ color: '#cfdde0', metalness: 0.25, roughness: 0.18 }),
        [0, 0, 0.037],
        it,
        { cast: false },
      )
    },
    shelf(t, it) {
      const w = t.size[0]
      const board = woodOf(t, oak)
      add(block(w, 0.035, 0.22, 0.01), board, [0, -0.13, 0.11], it)
      for (const s of [-1, 1])
        add(block(0.02, 0.1, 0.16, 0.006), brass, [s * (w / 2 - 0.1), -0.19, 0.09], it)
      // It has jars of its own only if nothing in the file stands on it.
      if (t.holds) return
      const tints = ['#c96f4a', '#e3b65f', '#5f7f73', '#f0e6d2', '#8fb5a7', '#d8a48a']
      // Jars, bowls and books, as many as there is room for
      for (let x = -w / 2 + 0.1, i = 0; x < w / 2 - 0.06; i++) {
        const c = mat({ color: tints[(i * 5 + 1) % 6], roughness: 0.5 })
        const y = -0.112
        if (i % 4 === 3) {
          add(
            lathe([
              [0, 0],
              [0.04, 0],
              [0.085, 0.06],
              [0.078, 0.06],
              [0, 0.012],
            ]),
            c,
            [x + 0.04, y, 0.11],
            it,
          )
          x += 0.21
        } else {
          const tall = 0.1 + ((i * 7) % 4) * 0.022
          add(rod(0.042, tall, 0.04), c, [x, y + tall / 2, 0.11], it)
          add(rod(0.036, 0.018), oak, [x, y + tall + 0.009, 0.11], it)
          x += i % 4 === 2 ? 0.14 : 0.105
        }
      }
    },
    door(t, it) {
      const { wide, high } = DOOR
      const frame = woodOf(t, cream)
      for (const s of [-1, 1])
        add(
          block(0.07, high + 0.07, 0.24, 0.012),
          frame,
          [s * (wide / 2 + 0.015), (high + 0.07) / 2 - 1, -0.08],
          it,
        )
      add(block(wide + 0.1, 0.07, 0.24, 0.012), frame, [0, high - 1 + 0.02, -0.08], it)
      // The sill, as neither floor goes under the wall
      add(block(wide, 0.04, 0.24, 0.008), oak, [0, -1.014, -0.1], it)
      // It hangs in the middle of the wall, so it is in the same place from both rooms. An open
      // doorway has none.
      const hung = new THREE.Group()
      const leaf = new THREE.Group()
      hung.add(leaf)
      if (!t.open) it.add(hung)
      const panel = paintOf(t, mat({ color: '#c98a5a', roughness: 0.6 })).clone()
      const metal = brass.clone()
      const parts = [panel, metal]
      for (const part of parts) Object.assign(part, { stencilWrite: true, stencilRef: 8 })
      const across = wide / 2 - 0.02
      add(block(wide - 0.05, high - 0.02, 0.045, 0.01), panel, [across, 0, 0], leaf)
      for (const [y, h] of [
        [-0.48, 0.78],
        [0.45, 0.88],
      ])
        for (const s of [-1, 1])
          add(block(wide - 0.3, h, 0.014, 0.012), panel, [across, y, s * 0.025], leaf)
      for (const s of [-1, 1]) {
        const knob = [across + 0.35, -0.12, s * 0.05]
        add(new THREE.SphereGeometry(0.03, 18, 12), metal, knob, leaf)
      }
      for (const y of [-0.7, 0.7]) add(rod(0.014, 0.1), metal, [-0.004, y, -0.022], leaf)
      leaf.traverse((m) => moves.add(m))
      // The sun does not shine in from another room, or on a door that is open.
      const dim = new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      moves.add(add(new THREE.BoxGeometry(1.4, high + 0.3, 1.1), dim, [0, 0, -0.75], it))
      // A bit of passage beyond it, for when the next room is not drawn
      const [long, back] = [0.62, -0.18]
      // Seen only through the door, as the end of a wall may not hide it
      const seen = { stencilWrite: true, stencilRef: 8, stencilFunc: THREE.EqualStencilFunc }
      const hall = new THREE.MeshBasicMaterial({ color: '#8a6b52', ...seen })
      const step = new THREE.MeshBasicMaterial({ color: '#5d4534', ...seen })
      const passage = new THREE.Group()
      it.add(passage)
      const sheet = (w, h, m, at, turn) =>
        moves.add(add(new THREE.PlaneGeometry(w, h), m, at, passage, { turn }))
      const mask = new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        stencilWrite: true,
        stencilRef: 8,
        stencilZPass: THREE.ReplaceStencilOp,
      })
      const hole = add(new THREE.PlaneGeometry(wide, high), mask, [0, 0, 0], it)
      hole.renderOrder = -2
      moves.add(hole)
      sheet(wide, high, hall, [0, 0, back - long])
      for (const s of [-1, 1])
        sheet(long, high, hall, [(s * wide) / 2, 0, back - long / 2], [0, (-s * Math.PI) / 2, 0])
      sheet(wide, long + 0.2, step, [0, -0.996, back - long / 2 + 0.1], [-Math.PI / 2, 0, 0])
      sheet(wide, long, hall, [0, high - 1, back - long / 2], [Math.PI / 2, 0, 0])
      const [a, b] = [hall.color.clone(), step.color.clone()]
      ;(has.lit ??= []).push((time) => {
        const much = { day: 1, evening: 0.75, night: 0.42 }[time]
        hall.color.copy(a).multiplyScalar(much)
        step.color.copy(b).multiplyScalar(much)
      })
      ;(has.doors ??= []).push({
        thing: t,
        passage,
        place: it,
        open: 0,
        /** Whether it opens in to this room, and not away from it. */
        inward: false,
        side: -1,
        /** Puts its hinges on the left, -1, or on the right, 1, as seen from this room. */
        hang(side) {
          this.side = side
          hung.position.set(side * (wide / 2 - 0.02), 0, -0.09)
          leaf.rotation.y = side > 0 ? Math.PI : 0
        },
        swing(amount, inward = this.inward) {
          this.open = amount
          this.inward = inward
          hung.rotation.y = amount * 1.52 * this.side * (inward ? 1 : -1)
          // One that is open in the next room is only seen through the doorway.
          const how = inward ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc
          for (const part of parts) part.stencilFunc = how
        },
      })
      has.doors.at(-1).hang(-1)
      if (t.to) touch(`door:${t.to}`, it, 0)
    },
    made(t, it) {
      if (!t.wall && !(t.low > 1)) shade(t, t.size[0] + 0.3, t.size[1] + 0.3, 0.32)
      for (const {
        shape,
        size: [w, h, d],
        at,
        turn,
        colour,
        glows,
        shiny,
      } of t.parts) {
        const geometry = {
          box: () => block(w, h, d, 0.012),
          soft: () => block(w, h, d, Math.min(w, h, d) * 0.42),
          round: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 36).scale(w, h, d),
          ball: () => new THREE.SphereGeometry(0.5, 32, 22).scale(w, h, d),
          cone: () => new THREE.ConeGeometry(0.5, 1, 36).scale(w, h, d),
        }[shape]()
        const material = mat({
          color: colour,
          roughness: shiny ? 0.25 : 0.75,
          ...(glows && { emissive: colour, emissiveIntensity: 0.7 }),
        })
        add(geometry, material, at, it, { turn: turn.map((a) => a * RAD) })
      }
    },
  })
}
