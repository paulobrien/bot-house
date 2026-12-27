/** What is in the way on the floor: the middle and how far to keep from it, for someone's middle. */
export const OBSTACLES = [
  { name: 'desk', x: -2.5, z: 0.5, r: 0.75 },
  { name: 'desk chair', x: -1.62, z: 0.47, r: 0.46 },
  { name: 'armchair', x: 2.05, z: -1.75, r: 0.72 },
  { name: 'side table', x: 1.22, z: -1.92, r: 0.48 },
  { name: 'bed', x: 2.46, z: 0.75, r: 0.72 },
  { name: 'bed', x: 2.46, z: 1.5, r: 0.72 },
  { name: 'cat', x: -0.32, z: 1.62, r: 0.42 },
]
/** Clear places to turn at. */
const CORNERS = [
  [1.15, 0.1],
  [0.3, -1.1],
  [-0.8, -0.7],
  [-0.75, 0.75],
  [-1.15, 1.5],
  [-0.4, 2.4],
  [0.55, 1.1],
  [0.8, 2.3],
]

/** How far a point is from the nearest part of a straight walk. */
function distance({ x, z }, [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az]
  const long = dx * dx + dz * dz
  const p = long ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / long)) : 0
  return Math.hypot(ax + dx * p - x, az + dz * p - z)
}
const space = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Whether someone can walk straight there. They may start or end close to something, but not cross it. */
export const isClear = (from, to) =>
  OBSTACLES.every((it) => {
    const ends = Math.min(space(from, [it.x, it.z]), space(to, [it.x, it.z]))
    return distance(it, from, to) >= Math.min(it.r, ends) - 1e-6
  })

/** The shortest way round what is there, as the points to walk to. */
export function route(from, to) {
  const all = [from, ...CORNERS, to]
  const best = all.map(() => ({ far: Infinity, before: -1, done: false }))
  best[0].far = 0
  for (;;) {
    let at = -1
    for (const [i, { far, done }] of best.entries())
      if (!done && far < Infinity && (at < 0 || far < best[at].far)) at = i
    if (at < 0) return [to]
    if (at === all.length - 1) break
    best[at].done = true
    for (const [i, next] of all.entries()) {
      const far = best[at].far + space(all[at], next)
      if (far < best[i].far && isClear(all[at], next)) Object.assign(best[i], { far, before: at })
    }
  }
  const way = []
  for (let i = all.length - 1; i > 0; i = best[i].before) way.unshift(all[i])
  return way
}
