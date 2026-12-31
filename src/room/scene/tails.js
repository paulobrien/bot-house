import * as THREE from 'three'

/** Hair and clothes have tails too, and those hang from something else. */
const OTHER = /(pony|hair|scarf|bow|ribbon|shirt|coat|hood|hat|cape)[\s_-]*tail/i
const BONES = 8
/** A tail any thicker than this makes a hole in the blanket, so it is left out in bed. */
const UNDER_BLANKET = 0.13
/** How high the seat is, from the floor that the character is measured from. */
const SEAT = 0.2
/** The arms of the armchair: how high, and how far out their middles are. */
const REST = { y: 0.3, x: 0.46 }

const [a, b, d, axis] = Array.from({ length: 4 }, () => new THREE.Vector3())
const [step, all, bent, last, back] = Array.from({ length: 5 }, () => new THREE.Quaternion())

/** The middle of each ring of a `sweep`, from the end nearest the body, and how thick it is. */
function spine({ attributes: { position: p, uv } }) {
  const rings = new Map()
  for (let i = 0; i < p.count; i++) {
    const at = uv.getY(i)
    if (!rings.has(at)) rings.set(at, [])
    rings.get(at).push(new THREE.Vector3().fromBufferAttribute(p, i))
  }
  const line = [...rings].map(([at, points]) => {
    // The last point of a ring is its first again.
    const ring = points.slice(0, -1)
    const middle = ring
      .reduce((sum, q) => sum.add(q), new THREE.Vector3())
      .divideScalar(ring.length)
    return { at, middle, thick: Math.max(...ring.map((q) => q.distanceTo(middle))) }
  })
  const out = ({ middle }) => Math.hypot(middle.x, middle.z)
  if (out(line[0]) > out(line.at(-1))) line.reverse()
  let long = 0
  for (const [i, ring] of line.entries())
    ring.along = long += i ? ring.middle.distanceTo(line[i - 1].middle) : 0
  return { line, long }
}

/** The point at a distance along a path, which goes on in a straight line after its end. */
function pointAt(path, far, out) {
  for (let i = 1; i < path.length; i++) {
    const part = path[i].distanceTo(path[i - 1])
    if (far <= part || i === path.length - 1)
      return out.copy(path[i - 1]).lerp(path[i], far / Math.max(part, 1e-6))
    far -= part
  }
}

/** A tail with bones in it. Everything is measured in the body, as the character stands. */
function makeTail({ line, long }) {
  const ends = Array.from({ length: BONES + 1 }, (_, i) => {
    const far = (long * i) / BONES
    const next = Math.max(
      1,
      line.findIndex((r) => r.along >= far - 1e-6),
    )
    const [from, to] = [line[next - 1], line[next]]
    const share = (far - from.along) / Math.max(1e-6, to.along - from.along)
    return from.middle.clone().lerp(to.middle, share)
  })
  const bones = ends.slice(0, -1).map((at, i) => {
    const bone = new THREE.Bone()
    bone.position.copy(at)
    if (i) bone.position.sub(ends[i - 1])
    return bone
  })
  bones.forEach((bone, i) => i && bones[i - 1].add(bone))
  const skeleton = new THREE.Skeleton(
    bones,
    ends.slice(0, -1).map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)),
  )
  const rest = bones.map((_, i) => ends[i + 1].clone().sub(ends[i]).normalize())
  const [root] = ends
  const thick = Math.max(...line.map((r) => r.thick))
  const lean = line.reduce((sum, r) => sum + r.middle.x, 0) / line.length
  const side = lean < -0.02 ? -1 : 1

  // Where it goes when there is something behind the character. x is out to its own side.
  const way = (points) => {
    const path = [root, ...points.map(([x, y, z]) => new THREE.Vector3(side * x, y, z))]
    const at = bones.map(() => new THREE.Vector3())
    at.push(new THREE.Vector3())
    at.forEach((p, i) => pointAt(path, (long * i) / BONES, p))
    // Each bone turns only as far as it must from the one before, so that nothing twists.
    all.identity()
    return bones.map((_, i) => {
      a.copy(rest[i]).applyQuaternion(all)
      b.copy(at[i + 1])
        .sub(at[i])
        .normalize()
      last.copy(all).invert()
      all.premultiply(step.setFromUnitVectors(a, b))
      return last.clone().multiply(all)
    })
  }
  const low = SEAT + thick * 0.9
  const over = REST.y + thick * 0.9
  const curls = {
    // Over the arm of the chair, then forward along it, and down at the front.
    armchair: way([
      [0.3, over, -0.24],
      [REST.x - 0.05, over, -0.2],
      [REST.x, over, -0.05],
      [REST.x, over, 0.22],
      [REST.x, over - 0.12, 0.36],
      [REST.x - 0.04, over - 0.4, 0.4],
    ]),
    // Off the side of the seat, down, and round.
    desk: way([
      [0.24, low + 0.02, -0.2],
      [0.34 + thick, low - 0.06, -0.16],
      [0.4 + thick, 0.06, -0.12],
      [0.42 + thick, 0.02, 0.12],
      [0.36 + thick, 0.02, 0.4],
    ]),
    // On the mattress beside it.
    edge: way([
      [0.24, low, -0.2],
      [0.38, low, -0.08],
      [0.4, low, 0.2],
      [0.4, low - 0.3, 0.36],
    ]),
    // Down beside the legs, and back up if it is long, so that the blanket covers it.
    lying: way([
      [0.12, 0.26, -0.18],
      [0.2, 0.14, -0.12],
      [0.22, 0, -0.1],
      [0.12, -0.07, -0.08],
      [0, 0, -0.08],
      [0, 0.6, -0.08],
    ]),
  }

  const sway = bones.map(() => ({ push: new THREE.Vector3(), turn: new THREE.Vector3() }))
  const speed = { push: new THREE.Vector3(), turn: new THREE.Vector3() }
  const total = bones.reduce((n, _, i) => n + 0.5 + i, 0)
  const now = Object.fromEntries(Object.keys(curls).map((name) => [name, 0]))

  return {
    bones,
    skeleton,
    long,
    fitsBed: thick <= UNDER_BLANKET,
    /** Says which bones each point moves with. Something fixed to a tail goes with the nearest. */
    skin(geometry, own) {
      const { position: p, uv } = geometry.attributes
      const [which, weight] = [new Uint16Array(p.count * 4), new Float32Array(p.count * 4)]
      const ring = own ? new Map(line.map((r) => [r.at, r])) : null
      for (let i = 0; i < p.count; i++) {
        let near = ring?.get(uv.getY(i))
        if (!near) {
          a.fromBufferAttribute(p, i)
          near = line.reduce((x, y) =>
            a.distanceToSquared(y.middle) < a.distanceToSquared(x.middle) ? y : x,
          )
        }
        const f = Math.min(BONES - 1, Math.max(0, (near.along / long) * BONES - 0.5))
        const bone = Math.min(BONES - 2, Math.floor(f))
        which[i * 4] = bone
        which[i * 4 + 1] = bone + 1
        weight[i * 4] = 1 - (f - bone)
        weight[i * 4 + 1] = f - bone
      }
      geometry.setAttribute('skinIndex', new THREE.BufferAttribute(which, 4))
      geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
      return geometry
    },
    /**
     * `push` is which way the air pushes it, and `turn` how far it is left behind by a turn of the body. Both are
     * in radians at the tip. `curl` says how far it is into each of the ways to sit and lie.
     */
    move({ push, turn, curl = {} }, dt) {
      for (const [k, goal] of [
        ['push', push],
        ['turn', turn],
      ]) {
        // A weak spring at the root. The rest follows it, each bone a little after the one before.
        speed[k].addScaledVector(d.copy(goal).sub(sway[0][k]), 70 * dt)
        speed[k].multiplyScalar(Math.exp(-7 * dt))
        sway[0][k].addScaledVector(speed[k], dt)
        for (let i = 1; i < BONES; i++) sway[i][k].lerp(sway[i - 1][k], 1 - Math.exp(-dt * 18))
      }
      this.pose(curl)
    },
    pose(curl) {
      for (const name of Object.keys(now)) now[name] = curl[name] ?? 0
      all.identity() // where the curl has taken it
      last.identity() // the same, with the sway
      const swung = back.identity()
      for (const [i, bone] of bones.entries()) {
        for (const [name, amount] of Object.entries(now))
          if (amount > 0.001) all.multiply(bent.identity().slerp(curls[name][i], amount))
        const share = (0.5 + i) / total
        d.copy(rest[i]).applyQuaternion(all)
        axis.crossVectors(d, sway[i].push).add(sway[i].turn).multiplyScalar(share)
        const angle = axis.length()
        if (angle > 1e-6) swung.premultiply(step.setFromAxisAngle(axis.divideScalar(angle), angle))
        bent.copy(swung).multiply(all)
        bone.quaternion.copy(last).invert().multiply(bent)
        last.copy(bent)
      }
    },
  }
}

/** Finds the tails of a character among its shapes, and what is fixed to them. */
export function findTails(made, parts) {
  const named = (m) => m.joint === 'body' && !m.trim && /tail/i.test(m.name) && !OTHER.test(m.name)
  const tails = new Map()
  for (const m of made) {
    if (!named(m) || m.shape !== 'sweep') continue
    const found = spine(m.geometry)
    const { x, y, z } = found.line[0].middle
    // A tail starts low at the back.
    if (found.long < 0.08 || z > 0 || y > 0.65 || Math.abs(x) > 0.3) continue
    tails.set(m, { name: m.name, when: m.when, ...makeTail(found), line: found.line })
  }
  const of = new Map([...tails].map(([m, tail]) => [m, { tail, own: true }]))
  const snapped = (name) => {
    const { snap } = parts.find((p) => p.name === name) ?? {}
    return snap && ([...tails.values()].some((t) => t.name === snap) || snapped(snap))
  }
  if (tails.size)
    for (const m of made) {
      if (of.has(m) || m.joint !== 'body' || !(named(m) || snapped(m.name))) continue
      m.geometry.computeBoundingBox()
      m.geometry.boundingBox.getCenter(b)
      const far = (tail) => Math.min(...tail.line.map((r) => r.middle.distanceTo(b)))
      const tail = [...tails.values()].reduce((x, y) => (far(y) < far(x) ? y : x))
      if (far(tail) < 0.25) of.set(m, { tail, own: false })
    }
  return { tails: [...tails.values()], of }
}

const within = (v, most) => Math.min(most, Math.max(-most, v))

/** Moves tails with the body. It is told where the body is, once for each picture. */
export function makeSwing() {
  const push = new THREE.Vector3()
  const turn = new THREE.Vector3()
  let was = null
  return (tails, { x, y, z, face, lean, tilt, curl, wag, calm }, now, dt) => {
    if (!tails.length || dt <= 0) return
    const step = Math.min(dt, 1 / 20)
    was ??= { x, y, z, face, lean, tilt }
    const rate = (from, to, most) => within((to - from) / dt, most)
    const [vx, vz] = [rate(was.x, x, 2), rate(was.z, z, 2)]
    const round = Math.atan2(Math.sin(face - was.face), Math.cos(face - was.face))
    // Slow and small by itself, and more when there is something to be glad about.
    const idle = Math.sin(now * 1.5) * 0.2 + Math.sin(now * 0.63) * 0.12
    push.set(
      idle * (calm ? 0.35 : 1) +
        Math.sin(now * 10) * 0.4 * wag -
        (vx * Math.cos(face) - vz * Math.sin(face)) * 0.4,
      -rate(was.y, y, 1.5) * 0.35,
      -(vx * Math.sin(face) + vz * Math.cos(face)) * 0.55,
    )
    turn.set(
      -rate(was.lean, lean, 3) * 0.12,
      -within(round / dt, 5) * 0.22,
      -rate(was.tilt, tilt, 3) * 0.3,
    )
    was = { x, y, z, face, lean, tilt }
    for (const tail of tails) tail.move({ push, turn, curl }, step)
  }
}
