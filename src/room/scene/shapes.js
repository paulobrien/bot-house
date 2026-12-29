import * as THREE from 'three'

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z)

/** A surface from a rule that gives the point at (u, v), each 0 to 1. */
export function sheet(across, up, rule) {
  const [at, uv, faces] = [[], [], []]
  for (let j = 0; j <= up; j++) {
    for (let i = 0; i <= across; i++) {
      at.push(...rule(i / across, j / up))
      uv.push(i / across, j / up)
      if (i < across && j < up) {
        const a = j * (across + 1) + i
        const b = a + across + 1
        faces.push(a, a + 1, b + 1, a, b + 1, b)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

/** Turned like a pot, from points that a smooth line runs through. */
export const turned = (points, { smooth = 30, round = 32, loose = false } = {}) => {
  const line = points.map(([x, y]) => new THREE.Vector2(x, y))
  const curve = loose
    ? line
    : new THREE.SplineCurve(line)
        .getPoints(smooth)
        .map((p) => new THREE.Vector2(Math.max(0, p.x), p.y))
  return new THREE.LatheGeometry(curve, round)
}

export const tube = (points, thick, { steps = 40, sides = 8, closed = false } = {}) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      points.map((p) => (p.isVector3 ? p : v3(...p))),
      closed,
    ),
    steps,
    thick,
    sides,
    closed,
  )

/** A tube that changes width along its way: [x, y, z, width, depth] at each point. */
export function sweep(points, { steps = 40, round = 36 } = {}) {
  const way = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => v3(x, y, z)))
  const wide = new THREE.CatmullRomCurve3(points.map(([, , , w, d]) => v3(w, d ?? w, 0)))
  // Which way is sideways, at each ring. One that points straight forwards has none of its own, so it
  // takes that of the nearest ring that has.
  const sides = Array.from({ length: steps + 1 }, (_, j) =>
    way.getTangent(j / steps).cross(v3(0, 0, 1)),
  )
  const known = sides.flatMap((s, j) => (s.lengthSq() > 1e-12 ? [j] : []))
  const sideAt = (j) => {
    if (known.length === 0) return v3(1, 0, 0)
    return sides[known.reduce((a, b) => (Math.abs(b - j) < Math.abs(a - j) ? b : a))].clone()
  }
  return sheet(round, steps, (u, t) => {
    const p = way.getPoint(t)
    const { x: w, y: d } = wide.getPoint(t)
    const along = way.getTangent(t)
    const side = sideAt(Math.round(t * steps)).normalize()
    const deep = v3(0, 0, 0).crossVectors(side, along).normalize()
    const a = u * Math.PI * 2
    return p
      .addScaledVector(side, Math.cos(a) * w)
      .addScaledVector(deep, Math.sin(a) * d)
      .toArray()
  })
}

export const spot = (geometry, material, at = [0, 0, 0], turn) => {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(...at)
  if (turn) m.rotation.set(...turn)
  m.castShadow = m.receiveShadow = true
  return m
}
export const bunch = (...parts) => {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  return g
}
