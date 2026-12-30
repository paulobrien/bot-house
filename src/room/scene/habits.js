/** The big plant: where its pot is, how high the soil is, and how far the soil reaches. */
export const PLANT = { x: -2.38, z: 2.38, size: 1.35, soil: 0.37, reach: 0.23 }

/**
 * Small things to do about the room, standing up: where, which way to face, and for how many
 * seconds. `turn` is which way to face in the middle, when there is something to show.
 */
export const HABITS = {
  // Turned a little, so that the hand with the can is in line with the pot.
  water: { x: -1.7, z: 1.77, face: -1.04, long: 7 },
  read: { x: -1.95, z: -1.5, face: -Math.PI / 2, turn: 0.75, long: 16 },
  sip: { x: 1.02, z: -1.22, face: 2.85, turn: 0.7, long: 11 },
  gaze: { x: 0.2, z: -1.85, face: Math.PI, long: 10 },
  cook: { x: 0, z: 0, face: 0, long: 22 },
  stroke: { x: 0.12, z: 1.22, face: -0.83, long: 5 },
  /** Hands, and then teeth, turned round to show how well it does them. */
  wash: { x: 0, z: 0, face: 0, turn: 0.75, long: 12 },
  /** The cat, into its arms before they sit down together, and out of them again after. */
  lift: { x: 0.12, z: 1.22, face: -0.83, long: 1.7 },
  put: { x: 0.12, z: 1.22, face: -0.83, long: 1.4 },
  /** Holding up a note, for whoever is looking. */
  note: { x: 0.55, z: 0.95, face: 0.75, long: 25 },
}
/** Those that it does by itself, in a home that has what they need. */
export const OWN_HABITS = ['water', 'read', 'sip', 'gaze', 'stroke', 'cook', 'wash', 'loo', 'bathe']

/** What is done in the same place as something else: with a book or the cat in a chair, or a game at the desk. */
export const SAME = { book: 'nap', cuddle: 'nap', play: 'desk', lift: 'stroke', put: 'stroke' }
/**
 * What it might sit down to when it has nothing to do. Typing is left out where the room is told what
 * its assistant is doing, so that being at work there always means something.
 */
export const restsFor = (part, helps) => [
  ...['play', 'book', 'cuddle', 'nap', 'walk'],
  ...(helps ? [] : part === 'office' ? ['desk', 'desk'] : ['work', 'work']),
]

/** How long it stays sitting before it gets up for a while, in seconds. */
export const STINTS = {
  desk: 150,
  work: 100,
  nap: 50,
  book: 70,
  cuddle: 60,
  eat: 44,
  play: 96,
  loo: 16,
  bathe: 40,
}

const MEALS = { breakfast: [7, 9], lunch: [12, 14], dinner: [18, 20] }
/**
 * Which meal it is time for, or null. In a light that somebody chose there is one every three hours, as
 * nobody can tell the time by it.
 */
export function mealAt(hours, light = 'clock') {
  if (light !== 'clock') return light === 'night' ? null : `meal ${Math.floor(hours / 3)}`
  const found = Object.entries(MEALS).find(([, [from, to]]) => hours >= from && hours < to)
  return found?.[0] ?? null
}

const BED_HOURS = [22, 6]
const OFFICE_HOURS = [9, 17]
/**
 * What suits the time. `light` is `clock`, or the light that somebody chose, which then decides.
 * In office hours it works at the desk, and otherwise in a chair with a laptop.
 */
export function partOfDay(hours, light = 'clock') {
  if (light !== 'clock') return { day: 'office', evening: 'free', night: 'bed' }[light]
  if (hours >= BED_HOURS[0] || hours < BED_HOURS[1]) return 'bed'
  return hours >= OFFICE_HOURS[0] && hours < OFFICE_HOURS[1] ? 'office' : 'free'
}
