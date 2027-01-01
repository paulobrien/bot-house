import * as THREE from 'three'
import { HIGH } from './things.js'

/** What only shows through a hole in the floor. The windows use the numbers up to 4. */
const HOLE = 9
const inHole = { stencilWrite: true, stencilRef: HOLE, stencilFunc: THREE.EqualStencilFunc }

/** Bathrooms, fires, bunks and stairs. Each is drawn with its back at -z and its front at +z. */
export function addFittings(make, o) {
  const { P, add, block, rod, lathe, mat, shade, woodOf, moves, touch, has, inUse, glowAt } = o
  const { oak, cream, brass, dark } = o
  const steel = mat({ color: '#c9cdcf', metalness: 0.6, roughness: 0.35 })
  const china = mat({ color: '#f6f4ee', roughness: 0.22 })
  const water = mat({ color: '#a9d3dc', roughness: 0.08 })
  const paintOf = (t, usual, roughness = 0.6) =>
    t.colour ? mat({ color: t.colour, roughness }) : usual
  const cloth = (colour, repeat) => mat({ map: P.weave(colour, repeat), roughness: 1 })
  const run = (each) => (has.run ??= []).push(each)
  const still = { cast: false }
  const tube = (points, thick, material, it) =>
    add(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        24,
        thick,
        10,
      ),
      material,
      [0, 0, 0],
      it,
    )
  /** An oval bowl or rim, from how wide it is at each height. */
  const oval = (points, deep, material, at, it) => {
    const g = lathe(points)
    g.scale(1, 1, deep)
    return add(g, material, at, it)
  }

  Object.assign(make, {
    bath(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.5, d + 0.5, 0.5)
      const side = paintOf(t, china, 0.35)
      const [thick, floor] = [0.07, 0.1]
      add(block(w, h - 0.04, thick, 0.02), side, [0, h / 2 - 0.02, d / 2 - thick / 2], it)
      add(block(w, h - 0.04, thick, 0.02), side, [0, h / 2 - 0.02, -d / 2 + thick / 2], it)
      for (const s of [-1, 1])
        add(block(thick, h - 0.04, d, 0.02), side, [s * (w / 2 - thick / 2), h / 2 - 0.02, 0], it)
      add(block(w - 0.06, 0.04, d - 0.06, 0.01), china, [0, floor, 0], it)
      for (const s of [-1, 1]) {
        add(block(w + 0.03, 0.05, 0.1, 0.024), china, [0, h - 0.02, s * (d / 2 - 0.04)], it)
        add(block(0.1, 0.05, d + 0.03, 0.024), china, [s * (w / 2 - 0.04), h - 0.02, 0], it)
      }
      add(block(w - 0.12, 0.01, d - 0.12, 0.004), water, [0, h - 0.17, 0], it, still)
      // The taps are at the left, and stand on the edge.
      tube(
        [
          [-w / 2 + 0.05, h, 0],
          [-w / 2 + 0.05, h + 0.14, 0],
          [-w / 2 + 0.12, h + 0.17, 0],
          [-w / 2 + 0.17, h + 0.1, 0],
        ],
        0.014,
        steel,
        it,
      )
      for (const s of [-1, 1]) add(rod(0.022, 0.05), steel, [-w / 2 + 0.05, h + 0.03, s * 0.11], it)

      // A duck, which bobs about, and foam for whoever gets in.
      const duck = new THREE.Group()
      const yellow = mat({ color: '#f0c43c', roughness: 0.4 })
      add(new THREE.SphereGeometry(0.05, 20, 14).scale(1.25, 0.8, 1), yellow, [0, 0.03, 0], duck)
      add(new THREE.SphereGeometry(0.032, 18, 12), yellow, [-0.035, 0.085, 0], duck)
      add(
        new THREE.ConeGeometry(0.014, 0.03, 12),
        mat({ color: '#e0762f' }),
        [-0.07, 0.082, 0],
        duck,
        {
          turn: [0, 0, Math.PI / 2],
        },
      )
      const foam = new THREE.Group()
      const suds = mat({ color: '#ffffff', roughness: 0.55 })
      for (let i = 0; i < 90; i++) {
        const r = 0.035 + P.random() * 0.05
        const x = (P.random() - 0.5) * (w - 0.3)
        const z = (P.random() - 0.5) * (d - 0.3)
        // Heaped up in the middle, round whoever is in it
        const up = 0.16 * Math.exp(-(((x - 0.2) / 0.45) ** 2)) * P.random()
        add(new THREE.SphereGeometry(r, 12, 8), suds, [x, h - 0.15 + up, z], foam, still)
      }
      it.add(duck, foam)
      for (const each of [duck, foam]) each.traverse((m) => moves.add(m))
      const used = inUse('bathe', t)
      run((now, { bathing }) => {
        const much = used ? bathing : 0
        foam.visible = much > 0.02
        foam.scale.set(1, Math.max(0.01, much), 1)
        foam.position.y = (1 - much) * (h - 0.16)
        const lift = much * 0.07 + Math.sin(now * 1.7) * 0.008
        duck.position.set(-w / 2 + 0.42, h - 0.165 + lift, 0.12 + Math.sin(now * 0.4) * 0.04)
        duck.rotation.set(0, Math.sin(now * 0.3) * 0.6, Math.sin(now * 1.3) * 0.07)
      })
      touch('bath', it, 0)
    },
    shower(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.3, d + 0.3)
      const frame = paintOf(t, steel, 0.4)
      add(block(w, 0.09, d, 0.02), china, [0, 0.045, 0], it)
      add(rod(0.035, 0.006), steel, [0, 0.093, 0], it, still)
      const glass = new THREE.MeshStandardMaterial({
        color: '#d9eef0',
        transparent: true,
        opacity: 0.2,
        roughness: 0.05,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      const pane = (wide, at, turn) =>
        add(new THREE.PlaneGeometry(wide, h - 0.12), glass, at, it, {
          cast: false,
          turn: [0, turn, 0],
        })
      pane(w, [0, h / 2 + 0.04, d / 2 - 0.015], 0)
      for (const s of [-1, 1]) pane(d, [s * (w / 2 - 0.015), h / 2 + 0.04, 0], Math.PI / 2)
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          add(
            rod(0.012, h - 0.09),
            frame,
            [x * (w / 2 - 0.015), h / 2 + 0.045, z * (d / 2 - 0.015)],
            it,
          )
      for (const z of [-1, 1])
        add(block(w, 0.03, 0.03, 0.008), frame, [0, h - 0.015, z * (d / 2 - 0.015)], it)
      for (const x of [-1, 1])
        add(block(0.03, 0.03, d, 0.008), frame, [x * (w / 2 - 0.015), h - 0.015, 0], it)
      add(rod(0.012, 0.26), frame, [w * 0.12, 1.05, d / 2 + 0.02], it)
      tube(
        [
          [0, 0.95, -d / 2 + 0.05],
          [0, h - 0.3, -d / 2 + 0.05],
          [0, h - 0.16, -d / 2 + 0.12],
          [0, h - 0.2, -d / 2 + 0.26],
        ],
        0.012,
        steel,
        it,
      )
      add(rod(0.1, 0.02, 0.085), steel, [0, h - 0.215, -d / 2 + 0.27], it)
      add(block(0.18, 0.06, 0.05, 0.02), steel, [0, 0.95, -d / 2 + 0.05], it)
    },
    toilet(t, it) {
      shade(t, 0.8, 0.95)
      const seat = paintOf(t, china, 0.35)
      add(block(0.4, 0.36, 0.17, 0.04), china, [0, 0.57, -0.235], it)
      add(block(0.43, 0.04, 0.2, 0.018), china, [0, 0.765, -0.23], it)
      add(rod(0.024, 0.014), steel, [0, 0.79, -0.23], it)
      add(block(0.2, 0.36, 0.3, 0.06), china, [0, 0.18, -0.13], it)
      oval(
        [
          [0, 0],
          [0.12, 0],
          [0.115, 0.12],
          [0.19, 0.3],
          [0.2, 0.36],
          [0.15, 0.36],
          [0.11, 0.26],
          [0, 0.2],
        ],
        1.22,
        china,
        [0, 0, 0.08],
        it,
      )
      const ring = new THREE.TorusGeometry(0.155, 0.038, 12, 40)
      ring.rotateX(Math.PI / 2)
      ring.scale(1, 0.5, 1.22)
      add(ring, seat, [0, 0.375, 0.08], it)
      // The lid leans back against the tank.
      const lid = new THREE.CylinderGeometry(0.19, 0.19, 0.022, 36)
      lid.scale(1, 1, 1.2)
      add(lid, seat, [0, 0.6, -0.125], it, { turn: [Math.PI / 2 - 0.1, 0, 0] })
      // A roll of paper on a stand of its own
      add(rod(0.07, 0.012), steel, [0.3, 0.006, 0.12], it)
      add(rod(0.007, 0.5), steel, [0.3, 0.25, 0.12], it)
      for (const y of [0.08, 0.19, 0.46])
        add(rod(0.052, 0.1), mat({ color: '#fffdf6', roughness: 1 }), [0.3, y, 0.12], it)
      touch('toilet', it, 0)
    },
    basin(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.25, d + 0.35)
      const stand = paintOf(t, china, 0.4)
      if (w > 0.7) {
        // A wide one stands on a cupboard.
        add(
          block(w - 0.04, h - 0.16, d - 0.06, 0.012),
          stand,
          [0, 0.06 + (h - 0.16) / 2, -0.02],
          it,
        )
        const doors = Math.max(2, Math.round(w / 0.5))
        for (let i = 0; i < doors; i++) {
          const each = (w - 0.06) / doors
          const x = (i - (doors - 1) / 2) * each
          add(
            block(each - 0.02, h - 0.24, 0.02, 0.008),
            stand,
            [x, h / 2 - 0.02, d / 2 - 0.045],
            it,
          )
          add(
            new THREE.SphereGeometry(0.014, 12, 8),
            brass,
            [x + each * 0.32, h * 0.62, d / 2 - 0.02],
            it,
          )
        }
      } else {
        add(rod(0.11, h - 0.12, 0.075), stand, [0, (h - 0.12) / 2, -0.04], it)
      }
      // Four sides round the bowl, which is a hollow with water in it
      const [bw, bd] = [Math.min(0.42, w - 0.12), d - 0.18]
      const rim = 0.11
      const side = (w - bw) / 2
      for (const s of [-1, 1])
        add(block(side, rim, d, 0.03), china, [s * (bw / 2 + side / 2), h - rim / 2, 0], it)
      add(block(bw + 0.03, rim, 0.12, 0.03), china, [0, h - rim / 2, -d / 2 + 0.06], it)
      add(block(bw + 0.03, rim, 0.06, 0.028), china, [0, h - rim / 2, d / 2 - 0.03], it)
      add(block(bw + 0.03, 0.02, bd + 0.03, 0.005), china, [0, h - rim + 0.02, 0.03], it)
      add(rod(0.02, 0.006), steel, [0, h - rim + 0.034, 0.03], it, still)
      tube(
        [
          [0, h, -d / 2 + 0.06],
          [0, h + 0.13, -d / 2 + 0.06],
          [0, h + 0.16, -d / 2 + 0.12],
          [0, h + 0.1, -d / 2 + 0.17],
        ],
        0.012,
        steel,
        it,
      )
      const flow = add(rod(0.008, 0.17), water, [0, h + 0.015, -d / 2 + 0.17], it, still)
      moves.add(flow)
      flow.visible = false
      const used = inUse('wash', t)
      run((now, { washing }) => {
        flow.visible = used && washing
        if (flow.visible) flow.scale.x = 1 + Math.sin(now * 30) * 0.12
      })
      // A cup with a toothbrush, and some soap
      const right = w / 2 - Math.min(0.06, side / 2)
      add(
        rod(0.026, 0.07),
        mat({ color: '#8fb5a7', roughness: 0.4 }),
        [right, h + 0.035, -d / 2 + 0.07],
        it,
      )
      add(
        rod(0.005, 0.15),
        mat({ color: '#c4603c' }),
        [right + 0.006, h + 0.09, -d / 2 + 0.07],
        it,
        {
          turn: [0, 0, -0.2],
        },
      )
      add(
        block(0.06, 0.025, 0.04, 0.012),
        mat({ color: '#e6b8a8' }),
        [-right, h + 0.012, -d / 2 + 0.07],
        it,
      )
    },
    cupboard(t, it) {
      const [w, d, h] = t.size
      const body = paintOf(t, woodOf(t, oak))
      add(block(w, h, d - 0.03, 0.012), body, [0, 0, d / 2 - 0.015], it)
      const doors = Math.max(1, Math.round(w / 0.45))
      const each = w / doors
      for (let i = 0; i < doors; i++) {
        const x = (i - (doors - 1) / 2) * each
        add(block(each - 0.018, h - 0.02, 0.026, 0.008), body, [x, 0, d - 0.013], it)
        const hand = doors === 1 ? 1 : i % 2 ? -1 : 1
        add(rod(0.008, 0.12), brass, [x + hand * (each / 2 - 0.06), -h / 2 + 0.13, d + 0.018], it)
      }
    },
    radiator(t, it) {
      const [w, d, h] = t.size
      const metal = paintOf(t, mat({ color: '#f4f1e8', roughness: 0.4 }), 0.4)
      const bars = Math.max(3, Math.round(w / 0.085))
      for (let i = 0; i < bars; i++)
        add(
          block(0.062, h, d - 0.03, 0.028),
          metal,
          [((i + 0.5) / bars - 0.5) * w, 0, d / 2 + 0.01],
          it,
        )
      for (const y of [-h / 2 + 0.07, h / 2 - 0.07])
        add(rod(0.016, w), metal, [0, y, d / 2 + 0.01], it, { turn: [0, 0, Math.PI / 2] })
      add(rod(0.022, 0.06), brass, [w / 2 + 0.01, -h / 2 + 0.06, d / 2 + 0.01], it, {
        turn: [0, 0, Math.PI / 2],
      })
    },
    'washing-machine'(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.35, d + 0.5)
      const body = paintOf(t, china, 0.4)
      add(block(w, h, d, 0.025), body, [0, h / 2, 0], it)
      add(block(w - 0.04, 0.11, 0.012, 0.004), cream, [0, h - 0.09, d / 2 + 0.002], it)
      add(rod(0.032, 0.03), steel, [0.16, h - 0.09, d / 2 + 0.015], it, {
        turn: [Math.PI / 2, 0, 0],
      })
      add(block(0.13, 0.05, 0.01, 0.004), dark, [-0.14, h - 0.09, d / 2 + 0.008], it)
      add(new THREE.TorusGeometry(0.18, 0.028, 14, 44), steel, [0, h * 0.44, d / 2 + 0.008], it)
      add(
        rod(0.165, 0.012),
        mat({ color: '#3a4a52', roughness: 0.12 }),
        [0, h * 0.44, d / 2 + 0.006],
        it,
        {
          turn: [Math.PI / 2, 0, 0],
        },
      )
      // The washing behind the glass
      for (const [x, y, r, c] of [
        [-0.06, -0.06, 0.07, '#c96f4a'],
        [0.05, -0.08, 0.075, '#8fb5a7'],
        [0, -0.02, 0.05, '#e3b65f'],
      ])
        add(
          new THREE.CircleGeometry(r, 24),
          mat({ color: c }),
          [x, h * 0.44 + y, d / 2 + 0.0135],
          it,
          still,
        )
    },
    fireplace(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.5, d + 0.7, 0.5)
      const stone = paintOf(t, mat({ color: '#efe6d6', roughness: 0.75 }), 0.75)
      const [mouth, high] = [w * 0.5, h * 0.6]
      const side = (w - mouth) / 2
      for (const s of [-1, 1])
        add(
          block(side, h - 0.07, d - 0.06, 0.015),
          stone,
          [s * (mouth / 2 + side / 2), (h - 0.07) / 2, -0.03],
          it,
        )
      add(
        block(mouth + 0.02, h - 0.07 - high, d - 0.06, 0.01),
        stone,
        [0, high + (h - 0.07 - high) / 2, -0.03],
        it,
      )
      add(block(w + 0.08, 0.07, d, 0.015), woodOf(t, stone), [0, h - 0.035, 0], it)
      const soot = mat({ color: '#2a2320', roughness: 1 })
      add(block(mouth, high, 0.03, 0.004), soot, [0, high / 2, -d / 2 + 0.03], it)
      add(block(mouth, 0.03, d - 0.02, 0.004), soot, [0, 0.015, 0], it)
      const bark = mat({ color: '#6b4a33', roughness: 0.95 })
      for (const [y, z, a] of [
        [0.08, 0.02, 0.12],
        [0.08, -0.07, -0.1],
        [0.155, -0.02, 0.3],
      ])
        add(rod(0.038, mouth * 0.66), bark, [0, y, z], it, { turn: [0, a, Math.PI / 2] })
      const flames = new THREE.Group()
      it.add(flames)
      const tongues = [
        [-0.16, 0.24, '#e8622a'],
        [0.15, 0.27, '#e8622a'],
        [0, 0.36, '#f08a2c'],
        [-0.07, 0.24, '#ffc94d'],
        [0.07, 0.21, '#ffd970'],
      ].map(([x, tall, c]) => {
        const drop = lathe(
          [
            [0, 0],
            [0.32, 0.12],
            [0.36, 0.3],
            [0.22, 0.62],
            [0.06, 0.9],
            [0, 1],
          ],
          20,
        )
        const flame = add(
          drop,
          new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.88 }),
          [x * mouth * 1.5, 0.12, x ? 0.02 : -0.02],
          flames,
          still,
        )
        flame.receiveShadow = false
        return { flame, tall: tall * Math.min(1.25, high / 0.62) }
      })
      flames.traverse((m) => moves.add(m))
      flames.visible = t.lit
      run((now) => {
        if (!flames.visible) return
        tongues.forEach(({ flame, tall }, i) => {
          const s = 1 + Math.sin(now * (7 + i * 1.3) + i * 2) * 0.13 + Math.sin(now * 13 + i) * 0.06
          flame.scale.set(tall * 0.62, tall * s, tall * 0.5)
          flame.rotation.z = Math.sin(now * (3 + i * 0.6) + i) * 0.1
        })
      })
      has.fires = [...(has.fires ?? []), flames]
      glowAt(t, 0.5, false, 0.55, d / 2 + 0.3, flames)
      touch('fire', it, 0)
    },
    'bunk-bed'(t, it) {
      // The one below is a bed like any other, with a blanket that moves.
      make.bed(t, it)
      const [w, d, h] = t.size
      const body = woodOf(t, oak)
      const deck = 1.52
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          add(
            block(0.07, h, 0.07, 0.02),
            body,
            [x * (w / 2 - 0.035), h / 2, z * (d / 2 - 0.035)],
            it,
          )
      add(block(w - 0.06, 0.08, d - 0.08, 0.015), body, [0, deck, 0], it)
      add(
        block(w - 0.13, 0.15, d - 0.13, 0.06),
        cloth(t.sheets ?? '#f6efe2', [8, 14]),
        [0, deck + 0.1, 0],
        it,
      )
      add(
        block(0.6, 0.12, 0.32, 0.06),
        cloth(t.sheets ?? '#fffaf0', [5, 4]),
        [0, deck + 0.21, -d / 2 + 0.28],
        it,
      )
      add(
        block(w - 0.1, 0.07, d * 0.66, 0.035),
        cloth(t.colour ?? '#c96f4a', [9, 11]),
        [0, deck + 0.175, d * 0.13],
        it,
      )
      for (const y of [h - 0.05, h - 0.21]) {
        for (const x of [-1, 1])
          add(block(0.035, 0.07, d - 0.1, 0.012), body, [x * (w / 2 - 0.035), y, 0], it)
        for (const z of [-1, 1])
          add(block(w - 0.1, 0.07, 0.035, 0.012), body, [0, y, z * (d / 2 - 0.035)], it)
      }
      // The ladder is at the foot, so that both sides are clear.
      for (const x of [-0.17, 0.17])
        add(block(0.035, h - 0.1, 0.035, 0.01), body, [x, h / 2 - 0.05, d / 2 + 0.015], it)
      for (let y = 0.3; y < deck + 0.1; y += 0.28)
        add(rod(0.015, 0.34), body, [0, y, d / 2 + 0.015], it, { turn: [0, 0, Math.PI / 2] })
    },
    cot(t, it) {
      const [w, d, h] = t.size
      shade(t, w + 0.4, d + 0.4)
      const body = paintOf(t, woodOf(t, cream))
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          add(rod(0.026, h), body, [x * (w / 2 - 0.03), h / 2, z * (d / 2 - 0.03)], it)
      for (const y of [0.24, h - 0.04]) {
        for (const x of [-1, 1])
          add(block(0.03, 0.045, d - 0.06, 0.012), body, [x * (w / 2 - 0.03), y, 0], it)
        for (const z of [-1, 1])
          add(block(w - 0.06, 0.045, 0.03, 0.012), body, [0, y, z * (d / 2 - 0.03)], it)
      }
      const bars = (many, long, at) => {
        for (let i = 1; i < many; i++)
          add(rod(0.008, h - 0.28), body, at((i / many - 0.5) * long), it)
      }
      for (const s of [-1, 1]) {
        bars(12, d - 0.06, (v) => [s * (w / 2 - 0.03), h / 2 + 0.1, v])
        bars(6, w - 0.06, (v) => [v, h / 2 + 0.1, s * (d / 2 - 0.03)])
      }
      add(
        block(w - 0.08, 0.1, d - 0.08, 0.04),
        cloth(t.sheets ?? '#f6efe2', [5, 9]),
        [0, 0.31, 0],
        it,
      )
      add(
        block(w - 0.1, 0.06, d * 0.55, 0.03),
        cloth(t.colour ?? '#8fb5a7', [6, 6]),
        [0, 0.37, d * 0.17],
        it,
      )
      // A soft toy at the other end
      const plush = mat({ color: '#c08a5a', roughness: 1 })
      add(new THREE.SphereGeometry(0.07, 18, 14), plush, [0.04, 0.42, -d * 0.27], it)
      add(new THREE.SphereGeometry(0.052, 18, 14), plush, [0.04, 0.52, -d * 0.27], it)
      for (const s of [-1, 1])
        add(new THREE.SphereGeometry(0.02, 12, 8), plush, [0.04 + s * 0.04, 0.565, -d * 0.27], it)
    },
    stairs(t, it) {
      if (t.down) return down(t, it)
      const [w, d] = t.size
      shade(t, w + 0.4, d + 0.4, 0.5)
      const tread = woodOf(t, oak)
      const paint = paintOf(t, cream, 0.7)
      const many = 13
      const [rise, go] = [HIGH / many, d / many]
      for (let i = 0; i < many; i++) {
        const z = d / 2 - (i + 0.5) * go
        add(block(w - 0.06, 0.045, go + 0.035, 0.012), tread, [0, (i + 1) * rise - 0.022, z], it)
        add(block(w - 0.1, rise, 0.02, 0.004), paint, [0, (i + 0.5) * rise, z + go / 2 - 0.012], it)
      }
      const slope = Math.atan2(HIGH, d)
      const long = Math.hypot(HIGH, d)
      for (const s of [-1, 1]) {
        const x = s * (w / 2 - 0.025)
        // Cut off flat at the floor and the top
        const board = new THREE.Shape()
        board
          .moveTo(-d / 2, 0)
          .lineTo(-d / 2, 0.24)
          .lineTo(d / 2 - 0.02, HIGH)
          .lineTo(d / 2, HIGH)
          .lineTo(d / 2, HIGH - 0.24)
          .lineTo(-d / 2 + 0.2, 0)
          .closePath()
        const g = new THREE.ExtrudeGeometry(board, { depth: 0.04, bevelEnabled: false })
        g.rotateY(Math.PI / 2)
        add(g, paint, [x - 0.02, 0, 0], it)
        // The rail stops where the wall does.
        const part = 0.72
        add(
          rod(0.022, long * part),
          tread,
          [x, 0.72 + (HIGH * part) / 2, d / 2 - (d * part) / 2],
          it,
          {
            turn: [slope - Math.PI / 2, 0, 0],
          },
        )
        for (let i = 0; i < many * part; i++)
          add(rod(0.011, 0.72), paint, [x, (i + 0.5) * rise + 0.36, d / 2 - (i + 0.5) * go], it)
        add(block(0.07, 0.86, 0.07, 0.015), tread, [x, 0.43, d / 2 - 0.03], it)
        add(new THREE.SphereGeometry(0.045, 16, 12), tread, [x, 0.89, d / 2 - 0.03], it)
      }
      touch(`door:${t.to}`, it, 0)
    },
  })

  /** Stairs going down: a hole, the first steps in it, and a rail round three sides. */
  function down(t, it) {
    const [w, d] = t.size
    const tread = woodOf(t, oak)
    const paint = paintOf(t, cream, 0.7)
    const mask = add(
      new THREE.PlaneGeometry(w - 0.012, d - 0.012),
      new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        stencilWrite: true,
        stencilRef: HOLE,
        stencilZPass: THREE.ReplaceStencilOp,
      }),
      [0, -0.002, 0],
      it,
      { cast: false, turn: [-Math.PI / 2, 0, 0] },
    )
    mask.renderOrder = -2
    moves.add(mask)
    const below = 2.4
    const wall = mat({ color: '#b9a88f', roughness: 1, side: THREE.DoubleSide, ...inHole })
    const step = mat({ color: '#9c6f45', roughness: 0.7, ...inHole })
    const riser = mat({ color: '#d8ccb6', roughness: 0.8, ...inHole })
    const sheet = (wide, at, turn) =>
      add(new THREE.PlaneGeometry(wide, below), wall, at, it, { cast: false, turn: [0, turn, 0] })
    for (const s of [-1, 1]) sheet(d, [s * (w / 2 - 0.004), -below / 2, 0], Math.PI / 2)
    for (const s of [-1, 1]) sheet(w, [0, -below / 2, s * (d / 2 - 0.004)], 0)
    const many = 13
    const [rise, go] = [HIGH / many, d / many]
    for (let i = 0; i < many - 3; i++) {
      const z = d / 2 - (i + 0.5) * go
      add(block(w - 0.02, 0.045, go + 0.03, 0.01), step, [0, -(i + 1) * rise, z], it)
      add(block(w - 0.03, rise, 0.02, 0.004), riser, [0, -(i + 0.5) * rise, z + go / 2 - 0.01], it)
    }
    const high = t.size[2]
    const posts = (many, at) => {
      for (let i = 0; i <= many; i++) add(rod(0.012, high - 0.05), paint, at(i / many - 0.5), it)
    }
    for (const s of [-1, 1]) {
      const x = s * (w / 2)
      posts(Math.round(d / 0.2), (p) => [x, high / 2, p * d])
      add(block(0.05, 0.04, d, 0.015), tread, [x, high - 0.02, 0], it)
      add(block(0.07, high + 0.06, 0.07, 0.015), tread, [x, high / 2, d / 2], it)
      add(new THREE.SphereGeometry(0.045, 16, 12), tread, [x, high + 0.07, d / 2], it)
    }
    posts(Math.round(w / 0.2), (p) => [p * w, high / 2, -d / 2])
    add(block(w + 0.05, 0.04, 0.05, 0.015), tread, [0, high - 0.02, -d / 2], it)
    touch(`door:${t.to}`, it, 0)
  }
}
