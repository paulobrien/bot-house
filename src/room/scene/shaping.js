import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LIMITS, MODES, otherSide } from './character.js'
import { sheet, sweep, tube, turned } from './shapes.js'
import { Surface, TooSlow } from './surface.js'

const RAD = Math.PI / 180
const TAU = Math.PI * 2
/** Well outside the 0.75 that `measure.js` allows, which gives better advice about what is closer. */
const FARTHEST = 5
/** How many times fur is compared with the clothes over it. */
const MOST_TESTS = 50_000_000
/** How many triangles are looked at to lay things on others. Characters with many clothes need about 1 million. */
export const MOST_MEASURES = 100_000_000
/** How many times a triangle is listed at a height, to lay things on it. See `Surface`. */
export const MOST_ROWS = 20_000_000
/** How many small boxes of space are looked in for clothes. Furry characters need about 60,000. */
const MOST_CELLS = 5_000_000
const steps = (size, per, least, most) => Math.round(Math.min(most, Math.max(least, size * per)))
export const shellsFor = ({ finish, length }) =>
  ['fur', 'plush'].includes(finish) ? Math.min(24, Math.max(6, Math.round(length * 1100))) : 1
export const isFur = ({ finish }) => finish === 'fur' || finish === 'plush'

const sized = (geometry, around, along) => {
  geometry.userData.uv = [around, along]
  return geometry
}
const closed = (count, rule) => Array.from({ length: count }, (_, i) => rule((i / count) * TAU))
const OUTLINE = {
  circle: closed(24, (a) => [Math.sin(a), Math.cos(a)]),
  star: closed(80, (a) => {
    const r = 0.755 + 0.235 * Math.cos(5 * a) + 0.03 * Math.cos(10 * a)
    return [Math.sin(a) * r, Math.cos(a) * r]
  }),
  heart: closed(60, (a) => [
    0.95 * Math.sin(a) ** 3,
    0.06 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.12,
  ]),
  cloud: closed(72, (a) => {
    const r = 0.78 + 0.2 * Math.abs(Math.sin(a * 2.5 + 0.6))
    return [Math.sin(a) * r, Math.max(-0.42, Math.cos(a) * r * 0.72)]
  }),
}

/** The points of each part, all in the coordinates of the whole character with its arms hanging down. */
export function shapeCharacter(c) {
  const { joints } = c
  const byName = new Map(c.parts.map((p) => [p.name, p]))
  const surfaces = new Map()
  const work = { left: MOST_MEASURES, rows: MOST_ROWS }
  const surface = (name) => {
    if (!surfaces.has(name))
      surfaces.set(
        name,
        new Surface(
          made.filter((m) => m.name === name).map((m) => m.geometry),
          { work },
        ),
      )
    return surfaces.get(name)
  }
  const made = []
  const problems = []
  const pivot = (on) => {
    const side = on.startsWith('left') ? -1 : 1
    return on.endsWith('Arm')
      ? [side * joints.shoulder[0], 0, 0]
      : on.endsWith('Leg')
        ? [side * joints.hip[0], 0, 0]
        : [0, 0, 0]
  }

  /** How far out cloth hangs from a part, by direction and height. It falls straight from the widest place. */
  function drape(p, across, low, high) {
    const under = surface(p.over)
    const rows = 40
    const table = []
    for (let i = 0; i <= across; i++) {
      const a = (i / across) * TAU
      const line = []
      let most = 0
      for (let k = 0; k <= rows; k++) {
        const out = under.out(a, high - ((high - low) * k) / rows)
        most = Math.max(most, out ?? 0)
        line.push(most)
      }
      const first = line.find((r) => r > 0) ?? 0
      table.push(line.map((r) => r || first))
    }
    return (a, y) => {
      const u = ((((a / TAU) % 1) + 1) % 1) * across
      const v = Math.min(rows, Math.max(0, ((high - y) / (high - low)) * rows))
      const [i, k] = [Math.floor(u), Math.min(rows - 1, Math.floor(v))]
      const [f, g] = [u - i, v - k]
      const [l, r] = [table[i], table[(i + 1) % (across + 1)]]
      return (l[k] * (1 - g) + l[k + 1] * g) * (1 - f) + (r[k] * (1 - g) + r[k + 1] * g) * f
    }
  }
  const trims = []
  const piping = (p, points, loop = false) => {
    if (p.edge)
      trims.push({
        of: p,
        material: p.edge.material,
        geometry: sized(
          tube(points, p.edge.width, {
            steps: Math.min(300, points.length * 3),
            sides: 7,
            closed: loop,
          }),
          0.05,
          1,
        ),
      })
  }

  const build = {
    ball(p) {
      const most = Math.max(...p.size)
      const g = new THREE.SphereGeometry(1, steps(most, 280, 12, 72), steps(most, 210, 8, 52))
      const at = g.attributes.position
      for (let i = 0; i < at.count; i++) {
        const y = at.getY(i)
        const full = 1 + p.chubby * Math.max(0, -y) * (1 + y) * 4
        at.setXYZ(i, at.getX(i) * p.size[0] * full, y * p.size[1], at.getZ(i) * p.size[2] * full)
      }
      g.computeVertexNormals()
      return sized(g, TAU * most, Math.PI * p.size[1])
    },
    turned(p) {
      const wide = Math.max(...p.outline.map(([r]) => r))
      const tall =
        Math.max(...p.outline.map(([, y]) => y)) - Math.min(...p.outline.map(([, y]) => y))
      const g = turned(p.outline, {
        loose: p.corners,
        smooth: steps(tall, 90, 16, 90),
        round: steps(wide, 260, 16, 84),
      })
      if (p.toes) {
        const low = Math.min(...p.outline.map(([, y]) => y))
        const at = g.attributes.position
        for (let i = 0; i < at.count; i++)
          if (at.getZ(i) > 0)
            at.setZ(i, at.getZ(i) * (1 + p.toes * Math.max(0, 1 - (at.getY(i) - low) / 0.1)))
      }
      g.scale(1, 1, p.deep)
      g.computeVertexNormals()
      return sized(g, TAU * wide, tall)
    },
    tube(p) {
      let points = p.points
      if (p.snap) {
        const curve = new THREE.CatmullRomCurve3(
          points.map((q) => new THREE.Vector3(...q)),
          p.closed,
        )
        const under = surface(p.snap)
        let last = null
        points = curve
          .getPoints(Math.min(80, points.length * 10))
          .map(({ x, y, z }) => {
            last = under.front(x, y) ?? last
            return last === null ? null : [x, y, last + z]
          })
          .filter(Boolean)
        if (p.closed) points.pop()
        if (points.length < 2)
          return void problems.push(
            `part "${p.name}": It is not in front of "${p.snap}", so it cannot be laid on it. Move its points.`,
          )
      }
      const long = points
        .slice(1)
        .reduce((n, q, i) => n + Math.hypot(...q.map((v, k) => v - points[i][k])), 0)
      const g = tube(points, p.width, {
        steps: steps(long, 130, 12, 260),
        sides: steps(p.width, 400, 7, 18),
        closed: p.closed,
      })
      return sized(g, TAU * p.width, long)
    },
    sweep(p) {
      const long = p.points
        .slice(1)
        .reduce(
          (n, q, i) =>
            n + Math.hypot(q[0] - p.points[i][0], q[1] - p.points[i][1], q[2] - p.points[i][2]),
          0,
        )
      const wide = Math.max(...p.points.map((q) => q[3]))
      return sized(
        sweep(p.points, { steps: steps(long, 110, 16, 70), round: steps(wide, 260, 14, 64) }),
        TAU * wide,
        long,
      )
    },
    curl(p) {
      // Several strands together look like wool.
      const strands = [
        [0, 0, 0.35],
        [0.35, 0.28, 0],
        [-0.35, -0.2, 0],
        [0.2, -0.42, 0.14],
      ].map(([dx, dy, dz]) => {
        const points = Array.from({ length: 22 }, (_, k) => {
          const t = k / 21
          const a = 1.9 + t * p.turns * TAU
          const r = p.size * (1 - t * 0.72)
          return [
            (p.flip ? -1 : 1) * Math.cos(a) * r + dx * p.width,
            Math.sin(a) * r + dy * p.width,
            p.size * 0.3 * t + dz * p.width,
          ]
        })
        return tube(points, p.width * 0.6, { steps: 60, sides: 6 })
      })
      return sized(mergeGeometries(strands), 0.05, 1)
    },
    wrap(p) {
      const across = 96
      const radius = drape(p, across, p.from, p.to)
      const [open, openHem] = [p.open * RAD, (p.openHem ?? p.open) * RAD]
      const { depth = 0, width = 30 } = p.neckline ?? {}
      const top = (a) =>
        p.to -
        Math.max(0, Math.min(depth, p.to - p.from - 0.02)) *
          Math.max(0, 1 - Math.abs(a) / (width * RAD))
      const place = (a, y, out = 0) => {
        const down = (p.to - y) / (p.to - p.from)
        const r =
          radius(a, y) + p.loose + p.flare * down + Math.sin(a * 9 + y * 6) * p.folds * down + out
        return [Math.sin(a) * r, y, Math.cos(a) * r]
      }
      const at = (u, t, out) => {
        const spread = openHem + (open - openHem) * t
        const a = spread + u * (TAU - spread * 2)
        const near = a > Math.PI ? a - TAU : a
        return place(a, p.from + (top(near) - p.from) * t, out)
      }
      // Marks need more points, so that their edges are sharp.
      const g = sheet(
        across,
        p.marks ? steps(p.to - p.from, 220, 30, 120) : steps(p.to - p.from, 60, 10, 40),
        (u, t) => at(u, t),
      )
      if (p.edge) {
        const out = 0.002
        const rows = (n, rule) => Array.from({ length: n }, (_, i) => rule(i / (n - 1)))
        const hem = rows(72, (u) => at(u, 0, out))
        const neck = rows(72, (u) => at(u, 1, out))
        if (p.open || p.openHem) {
          const [left, right] = [rows(14, (t) => at(0, t, out)), rows(14, (t) => at(1, 1 - t, out))]
          // Round the whole edge in one go, except along the hem if that is left plain.
          piping(
            p,
            [...right.slice(0, -1), ...(p.edge.hem ? hem.slice(1, -1).reverse() : [])].concat(
              p.edge.hem ? left : [],
            ),
          )
          if (!p.edge.hem) piping(p, left)
          piping(p, neck)
        } else {
          piping(p, neck.slice(0, -1), true)
          if (p.edge.hem) piping(p, hem.slice(0, -1), true)
        }
      }
      const wide = TAU * (radius(0, p.from) + p.loose)
      return sized(g, wide, p.to - p.from)
    },
    collar(p) {
      const under = surface(p.over)
      const gap = p.gap * RAD
      const at = (u, t) => {
        const a = gap + u * (TAU - gap * 2)
        const end = p.gap ? Math.min(1, Math.min(u, 1 - u) / 0.07) : 1
        const wide = Math.sqrt(Math.max(0, 1 - (1 - end) ** 2))
        const s = 0.5 + (t - 0.5) * (0.12 + wide * 0.88)
        const y = p.top - s * p.width * 0.9
        const r =
          (under.out(a, y) ?? under.out(a, p.top - p.width) ?? 0.1) + p.loose + s * p.width * 0.75
        return [Math.sin(a) * r, y + Math.sin(s * Math.PI) * p.width * 0.14, Math.cos(a) * r]
      }
      piping(
        p,
        Array.from({ length: 60 }, (_, i) => at(i / (p.gap ? 59 : 60), 1)),
        !p.gap,
      )
      return sized(sheet(90, 10, at), 1.5, p.width)
    },
    /** A band of soft cloth that goes once or twice round the neck, with ends that hang down the front. */
    scarf(p, tucked = false) {
      // An open coat has a shirt under it, so everything that it is worn over counts.
      const layers = []
      for (
        let name = p.over;
        name && !layers.some((l) => l.name === name);
        name = byName.get(name)?.over
      )
        layers.push({ name, under: surface(name) })
      const across = 120
      const most = (list) => Math.max(...list.filter((v) => v !== null), 0)
      const rope = (steps, rule, long) => {
        const g = sheet(20, steps, rule)
        const uv = g.attributes.uv
        const round = p.width * 2 + p.thick * 2
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * round, uv.getY(i) * long)
        return g
      }
      // A flat oval, with fuller corners than a true one.
      const oval = (u, w, d) => {
        const a = u * TAU
        const [c, s] = [Math.cos(a), Math.sin(a)]
        return [Math.sign(c) * Math.abs(c) ** 0.7 * w, Math.sign(s) * Math.abs(s) ** 0.7 * d]
      }
      const pieces = []
      const half = p.width / 2
      const rows =
        p.turns > 1.4
          ? [
              [0, 0],
              [-p.width * 0.62, p.thick * 0.55],
            ]
          : [[0, 0]]
      let front = null
      for (const [drop, out] of rows) {
        const mid = p.top - half + drop
        const reach = Array.from(
          { length: across },
          (_, i) =>
            most(
              layers.flatMap(({ under }) =>
                [mid - half * 0.7, mid, mid + half * 0.7].map((y) =>
                  under.out((i / across) * TAU, y),
                ),
              ),
            ) || 0.1,
        )
        // Thick cloth does not go into every fold.
        const wide = reach.map((_, i) =>
          Math.max(...Array.from({ length: 13 }, (_, k) => reach[(i + k - 6 + across) % across])),
        )
        const soft = wide.map(
          (_, i) =>
            Array.from({ length: 13 }, (_, k) => wide[(i + k - 6 + across) % across]).reduce(
              (n, v) => n + v,
              0,
            ) / 13,
        )
        const ring = (a) =>
          soft[Math.round((((a / TAU) % 1) + 1) * across) % across] + p.loose + out + p.thick / 2
        const long = TAU * ring(0)
        pieces.push(
          rope(
            across,
            (u, t) => {
              const a = t * TAU
              const [h, d] = oval(u, half, p.thick / 2)
              const fold = 1 + 0.12 * Math.sin(a * 5 + drop * 40)
              const r = ring(a) + d * fold + h * -0.25
              // It sits a little lower in front.
              return [Math.sin(a) * r, mid + h - 0.014 * Math.cos(a), Math.cos(a) * r]
            },
            long,
          ),
        )
        front = (x) => {
          const r = ring(Math.asin(Math.max(-1, Math.min(1, x / ring(0)))))
          return Math.sqrt(Math.max(0.0001, r * r - x * x))
        }
      }
      const start = p.top - half + rows.at(-1)[0]
      for (const [k, x] of (p.ends ?? []).entries()) {
        const count = 40
        const high = (t) => start - (start - (p.top - p.width - p.hang)) * t
        // It rests on whatever is furthest forward, and hangs straight from there.
        let last = front(x) - p.thick * 0.4
        const rough = Array.from({ length: count + 1 }, (_, i) => {
          const at = [-0.8, 0, 0.8].map((s) =>
            most(
              layers.map(
                ({ under }) => under.front(x + s * p.endWidth * 0.5, high(i / count)) ?? 0,
              ),
            ),
          )
          last = Math.max(last - 0.004, Math.max(...at) + p.thick * 0.5)
          return last
        })
        const depth = rough.map(
          (_, i) =>
            [-3, -2, -1, 0, 1, 2, 3].reduce(
              (n, d) => n + rough[Math.min(count, Math.max(0, i + d))],
              0,
            ) / 7,
        )
        const long = p.width / 2 + p.hang
        // Out of the way of arms that reach forward: in towards the middle, and folded up above the lap.
        const inside = Math.sign(x || 1) * (p.ends.length > 1 ? p.endWidth * 0.52 : 0)
        const drop = Math.max(0.04, start - Math.max(0.53, high(1)))
        const rests = new Map()
        const way = (t, w, d) => {
          if (!tucked)
            return [
              x + Math.sign(x || 1) * 0.012 * t + w,
              high(t),
              depth[Math.round(t * count)] + d + 0.004 * k,
            ]
          const far = (start - high(1)) * t
          const layer = Math.floor(far / drop)
          const down = layer % 2 ? drop - (far % drop) : far % drop
          const move = Math.min(1, down / 0.16)
          const mid = x + (inside - x) * (layer ? 1 : move * move * (3 - 2 * move))
          const y = start - down
          // The same all the way across, so it is worked out once for each row.
          if (!rests.has(t))
            rests.set(
              t,
              Math.max(
                front(mid) - p.thick * 0.4 - down * 0.25,
                most(layers.map(({ under: l }) => l.front(mid, y) ?? 0)) + p.thick * 0.5,
              ),
            )
          const under = rests.get(t)
          // The first fold is in front, and the rest are flat behind it.
          return [
            mid + w * (layer ? 0.9 : 1),
            y,
            under + (layer ? 0 : p.thick * 0.45) + d * (layer ? 0.5 : 1) + 0.004 * k,
          ]
        }
        pieces.push(
          rope(
            count,
            (u, t) => {
              const near = Math.min(1, Math.min(t, 1 - t) / 0.03)
              const [w, d] = oval(
                u,
                (p.endWidth / 2) * (0.82 + 0.18 * Math.min(1, t * 4)) * (0.9 + 0.1 * near),
                (p.thick / 2) * near,
              )
              return way(t, w, d)
            },
            long,
          ),
        )
        if (p.fringe) {
          for (let f = 0; f < 7; f++) {
            const [fx, y, z] = way(1, ((f - 3) / 3) * p.endWidth * 0.42, 0)
            const g = tube(
              [
                [fx, y + 0.006, z],
                [fx + 0.002, y - 0.018, z],
                [fx - 0.001, y - 0.038, z],
              ],
              0.0045,
              { steps: 8, sides: 6 },
            )
            pieces.push(g)
          }
        }
      }
      const g = mergeGeometries(pieces)
      if (!tucked && p.ends) {
        const other = build.scarf(p, true)
        g.morphAttributes.position = [other.attributes.position]
        g.morphAttributes.normal = [other.attributes.normal]
      }
      g.userData.flat = true
      return g
    },
    /** A thin sheet laid on another part, for words to be drawn on. */
    text(p) {
      const under = surface(p.snap)
      const [x, y, off] = p.at
      const side = p.back ? -1 : 1
      const missing = []
      const g = sheet(24, 8, (u, t) => {
        const [px, py] = [x + side * (u - 0.5) * p.width, y + (t - 0.5) * p.height]
        const z = p.back ? under.back(px, py) : under.front(px, py)
        if (z === null) missing.push(px)
        return [px, py, (z ?? 0) + side * off]
      })
      if (missing.length)
        return void problems.push(
          `part "${p.name}": Some of the text is past the edge of "${p.snap}". Make it narrower, or move it.`,
        )
      return sized(g, 1, 1)
    },
    puff(p) {
      const list = (typeof p.outline === 'string' ? OUTLINE[p.outline] : p.outline).map(
        ([x, y]) => new THREE.Vector3(x * p.size, y * p.size, 0),
      )
      const curve = new THREE.CatmullRomCurve3(list, true)
      const middle = list
        .reduce((sum, q) => sum.add(q), new THREE.Vector3())
        .divideScalar(list.length)
      const across = steps(p.size, 500, 32, 120)
      const rim = curve.getSpacedPoints(across)
      const half = (side) =>
        sheet(across, 12, (u, t) => {
          const q = rim[Math.round((side > 0 ? 1 - u : u) * across)]
          return [
            middle.x + (q.x - middle.x) * t,
            middle.y + (q.y - middle.y) * t,
            side * p.thick * Math.sqrt(1 - t * t),
          ]
        })
      const g = mergeGeometries([half(1), half(-1)])
      const [at, uv] = [g.attributes.position, g.attributes.uv]
      for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i), at.getY(i))
      piping(
        p,
        rim.slice(0, -1).map((q) => [q.x, q.y, 0]),
        true,
      )
      g.userData.flat = true
      return g
    },
    box(p) {
      const g = new RoundedBoxGeometry(
        ...p.size,
        isFur(c.materials[p.material]) ? 6 : 3,
        Math.min(p.round, ...p.size.map((s) => s / 2.01)),
      )
      const plain = g.index ? g : mergeVerticesLike(g)
      return sized(plain, p.size[0], p.size[1])
    },
    sparkles(p) {
      const g = new THREE.BufferGeometry()
      const at = new Float32Array(p.count * 3)
      for (let i = 0; i < p.count; i++) {
        // The same every time, so that a character looks the same on every screen.
        const n = (k) => (Math.sin((i + 1) * k) * 43758.5453) % 1
        const [a, b, d] = [
          n(12.9898) * TAU,
          Math.acos(Math.max(-1, Math.min(1, n(78.233)))),
          p.size * Math.cbrt(Math.abs(n(37.719))),
        ]
        at.set(
          [Math.sin(b) * Math.cos(a) * d, Math.cos(b) * d, Math.sin(b) * Math.sin(a) * d],
          i * 3,
        )
      }
      g.setAttribute('position', new THREE.BufferAttribute(at, 3))
      return g
    },
  }

  // Stops before it takes too long, because the page waits while a character is made.
  let triangles = 0
  const checkCost = ({ geometry, material, shape }) => {
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox
    if (![...min, ...max].every((v) => Math.abs(v) < FARTHEST))
      throw new Error('It is far too large to draw. Nothing can be more than 0.75 from the middle.')
    if (!geometry.index) return
    const shells = shape === 'sparkles' ? 1 : shellsFor(c.materials[material])
    triangles += (geometry.index.count / 3) * shells
    if (triangles > LIMITS.triangles)
      throw new Error(
        `It is too slow to draw: the limit is ${LIMITS.triangles / 1000} thousand triangles. Use shorter fur or fewer furry parts.`,
      )
  }

  for (const name of c.order) {
    const p = byName.get(name)
    const first = trims.length
    const g = build[p.shape](p)
    if (!g) continue
    const all = [
      { g, material: p.material, trim: false },
      ...trims.slice(first).map((t) => ({ g: t.geometry, material: t.material, trim: true })),
    ]
    // Wraps and collars are already in place, and so is a tube or sweep, unless it is moved.
    const free = ['tube', 'sweep'].includes(p.shape)
    const inPlace = ['wrap', 'collar', 'scarf', 'text'].includes(p.shape)
    const at = p.at ? [...p.at] : free || inPlace ? [0, 0, 0] : pivot(p.on)
    const turn = new THREE.Euler(...p.turn.map((d) => d * RAD))
    const moved = new THREE.Matrix4()
    if (p.snap && !free) {
      const under = surface(p.snap)
      const z = under.front(at[0], at[1])
      if (z === null) {
        problems.push(
          `part "${name}": It is not in front of "${p.snap}", so it cannot be laid on it. Change its "at", which is [${at.slice(0, 2)}].`,
        )
        continue
      }
      at[2] += z
      // Leans with whatever it lies on.
      const slope = (dx, dy) =>
        ((under.front(at[0] + dx, at[1] + dy) ?? z) - (under.front(at[0] - dx, at[1] - dy) ?? z)) /
        0.02
      const facing = new THREE.Vector3(-slope(0.01, 0), -slope(0, 0.01), 1).normalize()
      moved.makeRotationFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing),
      )
    }
    moved.multiply(new THREE.Matrix4().makeRotationFromEuler(turn))
    moved.setPosition(...at)
    for (const { g: shape, material, trim } of all) {
      if (!inPlace && !(free && !p.at && p.turn.every((d) => !d))) shape.applyMatrix4(moved)
      const add = (geometry, joint) => {
        checkCost({ geometry, material, shape: p.shape })
        made.push({
          name,
          joint,
          material,
          when: p.when,
          shape: p.shape,
          trim,
          geometry,
          words: p.shape === 'text' ? p : null,
        })
      }
      if (shape.index && p.shape !== 'text') outward(shape)
      if (p.marks && !trim && shape.index)
        paintMarks(shape, p, c.materials[p.material].colour, problems)
      add(shape, p.on)
      if (p.mirror) {
        const other = shape.clone()
        other.userData = shape.userData
        other.scale(-1, 1, 1)
        if (other.index) {
          const order = other.index.array
          for (let i = 0; i < order.length; i += 3)
            [order[i], order[i + 1]] = [order[i + 1], order[i]]
        }
        add(other, otherSide(p.on))
      }
    }
  }
  cover(
    made,
    c.materials,
    c.parts.map((p) => p.name),
  )
  return { made, surface, problems, triangles }
}

/** Colours the parts of a shape that are inside its marks, as a share of the colour it has. */
function paintMarks(g, { name, marks }, base, problems) {
  const at = g.attributes.position
  const from = new THREE.Color(base)
  const rgb = new Float32Array(at.count * 3).fill(1)
  marks.forEach((m, k) => {
    const to = new THREE.Color(m.colour)
    const share = ['r', 'g', 'b'].map((c) => to[c] / Math.max(0.004, from[c]))
    let reached = false
    for (let i = 0; i < at.count; i++) {
      const far = Math.hypot(
        (at.getX(i) - m.at[0]) / m.size[0],
        (at.getY(i) - m.at[1]) / m.size[1],
        (at.getZ(i) - m.at[2]) / m.size[2],
      )
      const inside = Math.min(1, Math.max(0, (1.04 - far) / 0.08))
      if (inside > 0) reached = true
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] += (share[c] - rgb[i * 3 + c]) * inside
    }
    if (!reached)
      problems.push(
        `part "${name}", mark ${k + 1}: It does not reach the surface of "${name}". Move it or make it larger.`,
      )
  })
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
}

/** RoundedBoxGeometry has no index, and everything else here does. */
function mergeVerticesLike(g) {
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
  g.clearGroups()
  return g
}

/** Turns a shape's surface to face outwards, if it was made inside out. */
function outward(g) {
  g.computeBoundingBox()
  const middle = g.boundingBox.getCenter(new THREE.Vector3())
  const [a, b, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const order = g.index.array
  const p = g.attributes.position
  let volume = 0
  for (let i = 0; i < order.length; i += 3) {
    a.fromBufferAttribute(p, order[i]).sub(middle)
    b.fromBufferAttribute(p, order[i + 1]).sub(middle)
    d.fromBufferAttribute(p, order[i + 2]).sub(middle)
    volume += a.dot(b.cross(d))
  }
  if (volume < 0) {
    for (let i = 0; i < order.length; i += 3) [order[i], order[i + 1]] = [order[i + 1], order[i]]
    for (const { array: n } of [g.attributes.normal, ...(g.morphAttributes.normal ?? [])])
      for (let i = 0; i < n.length; i++) n[i] = -n[i]
  }
}

/** Marks the fur that is under clothes, so that it does not come through them. */
function cover(made, materials, order) {
  const always = (m) => m.when.length === MODES.length
  const clothes = made.filter(
    (m) =>
      !m.trim &&
      always(m) &&
      ['cloth', 'smooth', 'shiny'].includes(materials[m.material]?.finish) &&
      ['wrap', 'turned', 'sweep', 'ball', 'box'].includes(m.shape),
  )
  const furry = made.filter((m) => isFur(materials[m.material] ?? {}) && m.shape !== 'sparkles')
  const CELL = 0.05
  // Room for everything within FARTHEST of the middle, and one more on each side.
  const key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512)
  /** Where there is fur on each joint, as the first and last cells across, up and forwards. */
  const reaches = new Map()
  for (const { joint, geometry } of furry) {
    geometry.computeBoundingBox()
    const [min, max] = [geometry.boundingBox.min.toArray(), geometry.boundingBox.max.toArray()]
    const now = [0, 1, 2].map((c) => [Math.floor(min[c] / CELL) - 1, Math.floor(max[c] / CELL) + 1])
    const before = reaches.get(joint) ?? now
    reaches.set(
      joint,
      now.map(([a, b], c) => [Math.min(a, before[c][0]), Math.max(b, before[c][1])]),
    )
  }
  let cells = 0
  const grids = new Map()
  for (const { name, joint, geometry } of clothes) {
    // Clothes with no fur near them have nothing to hide.
    const fur = reaches.get(joint)
    if (!fur) continue
    const place = order.indexOf(name)
    const grid = grids.get(joint) ?? grids.set(joint, new Map()).get(joint)
    const [p, index] = [geometry.attributes.position.array, geometry.index.array]
    for (let i = 0; i < index.length; i += 3) {
      const t = [0, 1, 2].flatMap((k) => [
        p[index[i + k] * 3],
        p[index[i + k] * 3 + 1],
        p[index[i + k] * 3 + 2],
      ])
      t.push(place)
      const range = [0, 1, 2].map((c) => [
        Math.max(fur[c][0], Math.floor(Math.min(t[c], t[c + 3], t[c + 6]) / CELL)),
        Math.min(fur[c][1], Math.floor(Math.max(t[c], t[c + 3], t[c + 6]) / CELL)),
      ])
      cells += range.reduce((all, [low, high]) => all * Math.max(0, high - low + 1), 1)
      if (cells > MOST_CELLS)
        throw new TooSlow('It is too slow to draw. Use fewer points in large clothes over fur.')
      for (let x = range[0][0]; x <= range[0][1]; x++)
        for (let y = range[1][0]; y <= range[1][1]; y++)
          for (let z = range[2][0]; z <= range[2][1]; z++) {
            const k = key(x, y, z)
            ;(grid.get(k) ?? grid.set(k, []).get(k)).push(t)
          }
    }
  }
  const cross = (o, d, t) => {
    // Without lists, because this is asked millions of times.
    const ax = t[3] - t[0]
    const ay = t[4] - t[1]
    const az = t[5] - t[2]
    const bx = t[6] - t[0]
    const by = t[7] - t[1]
    const bz = t[8] - t[2]
    const hx = d[1] * bz - d[2] * by
    const hy = d[2] * bx - d[0] * bz
    const hz = d[0] * by - d[1] * bx
    const det = ax * hx + ay * hy + az * hz
    if (Math.abs(det) < 1e-12) return null
    const sx = o[0] - t[0]
    const sy = o[1] - t[1]
    const sz = o[2] - t[2]
    const u = (sx * hx + sy * hy + sz * hz) / det
    if (u < 0 || u > 1) return null
    const qx = sy * az - sz * ay
    const qy = sz * ax - sx * az
    const qz = sx * ay - sy * ax
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det
    if (v < 0 || u + v > 1) return null
    return (bx * qx + by * qy + bz * qz) / det
  }
  let tests = 0
  for (const m of furry) {
    const [p, n] = [m.geometry.attributes.position.array, m.geometry.attributes.normal.array]
    const hide = new Float32Array((p.length / 3) * 2)
    const grid = grids.get(m.joint)
    const mine = order.indexOf(m.name)
    if (grid) {
      const reach = materials[m.material].length + 0.012
      for (let i = 0; i < p.length; i += 3) {
        const [o, d] = [
          [p[i], p[i + 1], p[i + 2]],
          [n[i], n[i + 1], n[i + 2]],
        ]
        const cell = o.map((v) => Math.floor(v / CELL))
        let [over, under] = [0, 0]
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++)
            for (let z = -1; z <= 1; z++) {
              const near = grid.get(key(cell[0] + x, cell[1] + y, cell[2] + z)) ?? []
              tests += near.length
              if (tests > MOST_TESTS)
                throw new TooSlow('It is too slow to draw. Use fewer clothes over furry parts.')
              for (const t of near) {
                const s = cross(o, d, t)
                if (s === null) continue
                // Something furry that is listed later, such as a coat, goes over the clothes before it.
                if (t[9] < mine) continue
                if (s >= 0 && s < reach) over = 1
                else if (s < 0 && s > -0.045) under = 1
              }
            }
        hide.set([over || under, under && !over ? 1 : 0], (i / 3) * 2)
      }
    }
    m.geometry.setAttribute('hide', new THREE.BufferAttribute(hide, 2))
  }
}
