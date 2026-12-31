/** It would take too long, or too much memory, to work this out. The message says what to change. */
export class TooSlow extends Error {}

/** Finds where a level line meets a shape, for laying clothes, eyes and buttons on it. */
export class Surface {
  /**
   * `work.left` is how many triangles can still be looked at, if there is a limit, and `work.rows`
   * how many times one can still be listed. A large triangle is listed at hundreds of heights.
   */
  constructor(geometries, { step = 0.005, work = {} } = {}) {
    work.left ??= Infinity
    work.rows ??= Infinity
    this.step = step
    this.work = work
    /** Which triangles are at each height, and then their corners, once a height has been asked for. */
    this.rows = new Map()
    this.near = new Map()
    const all = []
    for (const g of geometries) {
      const p = g.attributes.position.array
      const index = g.index?.array
      const count = index ? index.length : p.length / 3
      // Lights are single points, so there can be one or two left over.
      for (let i = 0; i + 2 < count; i += 3) {
        const at = all.length
        for (let k = 0; k < 3; k++)
          for (let c = 0; c < 3; c++) all.push(p[(index ? index[i + k] : i + k) * 3 + c])
        const low = Math.floor(Math.min(all[at + 1], all[at + 4], all[at + 7]) / step)
        const high = Math.floor(Math.max(all[at + 1], all[at + 4], all[at + 7]) / step)
        work.rows -= high - low + 1
        if (work.rows < 0)
          throw new TooSlow('It is too slow to draw. Use fewer points in tall or wide shapes.')
        for (let r = low; r <= high; r++) (this.rows.get(r) ?? this.rows.set(r, []).get(r)).push(at)
      }
    }
    this.corners = Float64Array.from(all)
  }
  /** The corners of the triangles at a height, 9 numbers each. They are kept together to be quick to read. */
  row(y) {
    const r = Math.floor(y / this.step)
    if (!this.near.has(r)) {
      const starts = this.rows.get(r) ?? []
      const row = new Float64Array(starts.length * 9)
      starts.forEach((at, i) => row.set(this.corners.subarray(at, at + 9), i * 9))
      this.near.set(r, row)
    }
    return this.near.get(r)
  }
  /** Every distance along the line from (x, y, z), going level towards (dx, dz). */
  hits(x, y, z, dx, dz) {
    const found = []
    // Just off the exact place of a row of points, where a line could slip between two triangles.
    y += 1.7e-6
    x += 1.3e-6
    z += 0.9e-6
    const t = this.row(y)
    this.work.left -= t.length / 9
    if (this.work.left < 0)
      throw new TooSlow('It is too slow to draw. Lay fewer clothes on top of each other.')
    // Nothing is made in here, because a character with many clothes asks millions of times.
    for (let i = 0; i < t.length; i += 9) {
      let count = 0
      let ax = 0
      let az = 0
      let bx = 0
      let bz = 0
      for (let a = i; a < i + 9; a += 3) {
        const b = a === i + 6 ? i : a + 3
        const ya = t[a + 1]
        const yb = t[b + 1]
        if (ya < y === yb < y) continue
        const k = (y - ya) / (yb - ya)
        const px = t[a] + (t[b] - t[a]) * k - x
        const pz = t[a + 2] + (t[b + 2] - t[a + 2]) * k - z
        if (count++ === 0) {
          ax = px
          az = pz
        } else {
          bx = px
          bz = pz
        }
      }
      if (count < 2) continue
      const sideA = ax * dz - az * dx
      const sideB = bx * dz - bz * dx
      if (sideA < 0 === sideB < 0) continue
      const k = sideA / (sideA - sideB)
      found.push((ax + (bx - ax) * k) * dx + (az + (bz - az) * k) * dz)
    }
    return found
  }
  /** How far forward it reaches at (x, y), or null if it is not there. */
  front(x, y) {
    const hits = this.hits(x, y, 0, 0, 1)
    return hits.length ? Math.max(...hits) : null
  }
  /** The same from behind, as a height above 0 or below it. */
  back(x, y) {
    const hits = this.hits(x, y, 0, 0, 1)
    return hits.length ? Math.min(...hits) : null
  }
  /** How far out it reaches from the middle, in a direction. 0 is the front. */
  out(angle, y) {
    const hits = this.hits(0, y, 0, Math.sin(angle), Math.cos(angle)).filter((d) => d > 0)
    return hits.length ? Math.max(...hits) : null
  }
  inside(x, y, z) {
    return this.hits(x, y, z, 0.8, 0.6).filter((d) => d > 0).length % 2 === 1
  }
}
