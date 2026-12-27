/**
 * Small things to do about the room, standing up: where, which way to face, and for how many
 * seconds. `turn` is which way to face in the middle, when there is something to show.
 */
export const HABITS = {
  water: { x: -1.6, z: 1.68, face: -0.82, long: 7 },
  read: { x: -1.95, z: -1.5, face: -Math.PI / 2, turn: 0.75, long: 16 },
  sip: { x: 1.02, z: -1.22, face: 2.85, turn: 0.7, long: 11 },
  gaze: { x: 0.2, z: -1.85, face: Math.PI, long: 10 },
  stroke: { x: 0.12, z: 1.22, face: -0.83, long: 5 },
  /** Holding up a note, for whoever is looking. */
  note: { x: 0.55, z: 0.95, face: 0.75, long: 25 },
}
/** Those that it does by itself. The cat has to be there for `stroke`. */
export const OWN_HABITS = ['water', 'read', 'sip', 'gaze', 'stroke']

/** How long it stays sitting before it gets up for a while, in seconds. */
export const STINTS = { desk: 150, work: 100, nap: 50 }

const BED_HOURS = [22, 6]
const OFFICE_HOURS = [9, 17]
/**
 * What suits the time. `light` is `clock`, or the light that somebody chose, which then decides.
 * Office hours are at the desk, and the rest of the day is free.
 */
export function partOfDay(hours, light = 'clock') {
  if (light !== 'clock') return { day: 'office', evening: 'free', night: 'bed' }[light]
  if (hours >= BED_HOURS[0] || hours < BED_HOURS[1]) return 'bed'
  return hours >= OFFICE_HOURS[0] && hours < OFFICE_HOURS[1] ? 'office' : 'free'
}
