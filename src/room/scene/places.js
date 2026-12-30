import { BED, EDGE } from './bed.js'

/** The body leans back about the hips, which are this far from the floor on every character. */
export const HIPS = 0.3

/**
 * Getting into a place, as poses at given seconds. Getting out is the same line played backwards, so the character can change
 * its mind at any moment without a jump. A pose keeps every number of the one before that it does not change.
 * x, y, z: where it is. face: which way. tip: leaning back about the hips. bend: legs forward. arc: height of a hop.
 * fold: hands on the blanket from beside the bed. hold: hands on its edge. up: arms out, for balance.
 */
const START = {
  x: 0,
  y: 0,
  z: 0,
  face: 0,
  tip: 0,
  bend: 0,
  squash: 1,
  lean: 0,
  tilt: 0,
  up: 0,
  back: 0,
  lap: 0,
  edge: EDGE.made,
  fold: 0,
  sweep: 0,
  hold: 0,
  legs: 0,
  body: 0,
  tuck: 0,
  arc: 0,
}
const line = (poses, more) => {
  let last = START
  const keys = poses.map((p) => (last = { ...last, arc: 0, ...p }))
  return { keys, end: last.at, ...more }
}
const seat = { x: 2.1, z: -1.6, face: 0.35 }
const ahead = (by) => ({
  x: seat.x + Math.sin(seat.face) * by,
  z: seat.z + Math.cos(seat.face) * by,
})

/** Where the chair at the desk is left, and how far in it rolls for someone of the usual size. */
export const CHAIR = { x: -1.62, z: 0.47, face: Math.PI / 2, y: 0.14, in: -1.92 }

const armchair = [
  { at: 0, ...ahead(0.82), face: seat.face },
  { at: 0.45 },
  { at: 0.7, squash: 0.9, lean: 0.14, back: 0.6 },
  {
    at: 1.12,
    ...ahead(0.17),
    y: 0.37,
    bend: 1.42,
    squash: 0.93,
    lean: 0.06,
    back: 0,
    up: 0.55,
    arc: 0.17,
  },
  { at: 1.38, squash: 1.03, lean: 0, up: 0.1 },
  { at: 1.56, ...ahead(0.08), tilt: 0.07, squash: 1, up: 0, y: 0.375 },
  { at: 1.74, ...ahead(0), tilt: -0.05, y: 0.36 },
  { at: 1.95, tilt: 0, tuck: 1 },
]
/** From here on it is down in the armchair, and can do something else there without getting up. */
const SAT = 1.95

// There is no room to get in at the desk, so the chair faces the other way, then turns and rolls.
const atDesk = [
  { at: 0, x: CHAIR.x + 0.64, z: CHAIR.z, face: CHAIR.face },
  { at: 0.45 },
  { at: 0.7, squash: 0.9, lean: 0.14, back: 0.6 },
  {
    at: 1.1,
    x: CHAIR.x + 0.08,
    y: CHAIR.y + 0.01,
    bend: 1.42,
    squash: 0.93,
    lean: 0.05,
    back: 0,
    up: 0.5,
    arc: 0.15,
  },
  { at: 1.35, x: CHAIR.x, y: CHAIR.y, squash: 1.03, lean: 0, up: 0.1 },
  { at: 1.6, squash: 1, up: 0, tuck: 1 },
  { at: 2.7, face: -Math.PI / 2 },
]

export const PLACES = {
  // `out` is where the character is standing again on the way out, `slow` where it stops for a stretch, and
  // `sat` how far back it goes to do something else in the same place.
  work: line([...armchair, { at: 2.35, lap: 1 }], { out: 0.45, sat: SAT }),
  nap: line([...armchair, { at: 2.6, tilt: 0.05 }], { out: 0.45, sat: SAT }),
  book: line([...armchair, { at: 2.3 }], { out: 0.45, sat: SAT }),
  cuddle: line([...armchair, { at: 2.3 }], { out: 0.45, sat: SAT }),
  loo: line([...armchair, { at: 2.3 }], { out: 0.45 }),
  // Measured from the middle of a chair at a table: onto it from one side, as the table is in the way.
  eat: line(
    [
      { at: 0, x: 0.6, z: 0.14 },
      { at: 0.55 },
      { at: 0.8, squash: 0.9, tilt: -0.08, back: 0.4 },
      {
        at: 1.25,
        x: 0.02,
        y: 0.25,
        bend: 1.42,
        squash: 0.93,
        tilt: 0.05,
        back: 0,
        up: 0.6,
        arc: 0.2,
      },
      { at: 1.5, x: 0, squash: 1.03, tilt: -0.04, up: 0.1 },
      { at: 1.75, squash: 1, tilt: 0, up: 0, y: 0.24 },
      { at: 2, tuck: 1 },
    ],
    { out: 0.5 },
  ),
  // Measured from the middle of the bath: in over the side, then round to face the taps.
  bathe: line(
    [
      { at: 0, x: 0.3, z: 0.84 },
      { at: 0.45 },
      { at: 0.7, squash: 0.88, lean: 0.14, back: 0.6 },
      {
        at: 1.3,
        z: -0.03,
        y: 0.06,
        bend: 1.42,
        squash: 0.94,
        lean: 0,
        back: 0,
        up: 0.9,
        arc: 0.55,
      },
      { at: 1.55, squash: 1.04, up: 0.2, y: -0.05 },
      { at: 1.8, squash: 1, up: 0 },
      { at: 2.7, face: -Math.PI / 2 },
      { at: 3.2, tip: -0.12, tuck: 0.4 },
    ],
    { out: 0.45 },
  ),
  desk: line([...atDesk, { at: 3.3, x: CHAIR.in }], { out: 0.45, sat: 2.7 }),
  // Further from the desk, with room for a controller.
  play: line([...atDesk, { at: 3.1, x: CHAIR.x - 0.12 }], { out: 0.45, sat: 2.7 }),
  sleep: line(
    [
      { at: 0, x: 1.6, z: 1.68, face: Math.PI / 2 },
      { at: 0.4, fold: 1, lean: 0.12 },
      { at: 1.05, sweep: 1, edge: EDGE.back },
      { at: 1.25, fold: 0, lean: 0 },
      { at: 1.85, face: -Math.PI / 2 },
      { at: 2.05, squash: 0.9, lean: 0.14, back: 0.6 },
      {
        at: 2.45,
        x: 2.2,
        y: 0.29,
        z: 1.72,
        bend: 1.42,
        squash: 0.92,
        lean: 0,
        back: 0,
        up: 0.55,
        arc: 0.2,
      },
      { at: 2.75, squash: 1.03, up: 0.1 },
      { at: 2.95, squash: 1, up: 0 },
      { at: 4.0, tip: -0.06 },
      { at: 4.4, x: 2.34, tip: -0.3, face: -Math.PI / 4, up: 0.35 },
      { at: 4.8, x: BED.x, tip: 0, face: 0, up: 0, back: -1.25, legs: 1, tuck: 1 },
      { at: 5.2, tip: 0.3, back: -1, hold: 1 },
      { at: 5.55, tip: -0.35, bend: 1.07, edge: 0.6 },
      { at: 6.2, y: 0.32, tip: -1.5, bend: 0, back: 0, edge: EDGE.up + 0.06, body: 1 },
      { at: 6.6, edge: EDGE.up },
    ],
    { out: 1.85, slow: [2.95, 4.0] },
  ),
}

export const gentle = (p) => p * p * (3 - 2 * p)
/** The pose at a time along the way to a place. */
export function poseAt({ keys }, s) {
  const i = Math.max(
    1,
    keys.findIndex((k) => k.at >= s),
  )
  const [a, b] = [keys[i - 1], keys[i]]
  const p = Math.min(1, Math.max(0, (s - a.at) / (b.at - a.at)))
  const g = gentle(p)
  const now = {}
  for (const k of Object.keys(START)) now[k] = a[k] + (b[k] - a[k]) * g
  now.y += Math.sin(p * Math.PI) * b.arc
  return now
}
