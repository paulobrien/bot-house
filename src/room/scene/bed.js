/** Where the bed is, and how its blanket lies. Heights and lengths are from the middle of the bed. */
export const BED = { x: 2.46, z: 1.36 }
/** The blanket's top edge: made up, pulled up over someone, and folded back at the foot. */
export const EDGE = { made: 0.01, up: 0.17, back: 0.74 }
const [WIDE, FOOT] = [1.04, 0.96]

const near = (v) => Math.min(1, Math.max(0, v))
/**
 * The blanket as a surface. `edge` is where its top is. `body` and `legs` say how much of each is under it, 0 to 1, and `high` how far the tummy sticks up.
 */
export function blanketAt({ edge, body, legs, breath = 0, high = 0.53, wide = WIDE, shift = 0 }) {
  const spare = near((edge - EDGE.made) / (EDGE.back - EDGE.made))
  return (u, t) => {
    const x = (u - 0.5) * wide
    const z = edge + t * (FOOT - edge)
    const side = Math.min(1, (0.5 - Math.abs(u - 0.5)) / (0.045 * WIDE) / wide)
    const over = Math.exp(-(((x - shift) / 0.41) ** 8)) * near((0.88 - z) / 0.1)
    const hips = near((z - 0.42) / 0.18)
    const lump = (high * (1 + breath * 0.025) * body * (1 - hips) + 0.37 * legs * hips) * over
    // What is not needed gathers in soft folds.
    const folds =
      spare ** 2 *
      Math.sin(Math.PI * near(t * 0.94 + 0.04)) ** 0.6 *
      (0.07 + 0.03 * Math.sin(t * 19 + x * 2)) *
      side
    const flat = 0.452 + Math.sin(x * 11 + z * 5) * 0.004 + Math.sin(z * 13 - x * 4) * 0.004
    return [
      x * (0.965 + side * 0.035),
      flat - (1 - side) ** 2 * 0.2 + lump * side + folds,
      Math.min(z, 0.915),
    ]
  }
}
