import { BED } from './bed.js'
import { PLANT } from './habits.js'

export const HIGH = 3.1
export const DOOR = { wide: 0.95, high: 2 }
/** The top of a shelf's board, from the middle of the shelf. */
const SHELF = -0.112
/**
 * What can be in a room. `size` is [wide, deep, high] with its back to a wall, and `can` the least and most of
 * each that a file may change. `made` is the turn that its shape was drawn at. `wall` things hang, `flat` things
 * can be walked on, `top` is how high things stand on it, and `small` things can stand on others. Those with
 * `hangs` can go on a wall instead.
 * `home` is where it is in the first room, which the poses in `places.js` and `habits.js` are measured in.
 */
export const KINDS = {
  desk: {
    size: [1.9, 0.8, 1.35],
    can: { wide: [1.2, 2.4] },
    made: 90,
    top: 0.645,
    home: [-2.56, 0.55, 90],
    uses: ['desk'],
  },
  bookcase: {
    size: [1.4, 0.38, 2.15],
    can: { wide: [0.7, 2.2], high: [1.1, 2.7] },
    made: 90,
    home: [-2.76, -1.75, 90],
    uses: ['read'],
  },
  armchair: { size: [1.1, 0.88, 1.05], home: [2.05, -1.75, 20], uses: ['work', 'nap'] },
  sofa: {
    size: [2, 0.95, 1.05],
    can: { wide: [1.5, 2.8] },
    home: [2.05, -1.75, 20],
    uses: ['work', 'nap'],
  },
  bed: {
    size: [1.06, 2, 0.8],
    can: { wide: [1.06, 1.9] },
    home: [BED.x, BED.z, 0],
    uses: ['sleep'],
  },
  /** It sleeps in the one below. */
  'bunk-bed': { size: [1.06, 2, 2.15], home: [BED.x, BED.z, 0], uses: ['sleep'] },
  cot: { size: [0.72, 1.3, 0.9] },
  cabinet: { size: [2.1, 0.52, 0.64], can: { wide: [0.8, 2.6] }, top: 0.64 },
  drawers: {
    size: [0.9, 0.48, 0.8],
    can: { wide: [0.4, 1.8], high: [0.4, 1.5], deep: [0.35, 0.6] },
    top: 'high',
  },
  wardrobe: { size: [1.2, 0.6, 2.1], can: { wide: [0.6, 2.4], high: [1.6, 2.7] }, top: 'high' },
  table: {
    size: [1.2, 0.8, 0.62],
    can: { wide: [0.4, 2.2], deep: [0.4, 1.2], high: [0.3, 0.8] },
    top: 'high',
  },
  // Lower than the armchair by `drop`, and only for those that somebody can get to.
  chair: {
    size: [0.44, 0.46, 0.86],
    home: [2.05, -1.74, 20],
    uses: ['work'],
    drop: 0.12,
    spare: true,
  },
  stool: { size: [0.34, 0.34, 0.45], can: { high: [0.35, 0.7] }, round: true, top: 'high' },
  counter: { size: [1.6, 0.6, 0.74], can: { wide: [0.6, 3.4] }, top: 0.74 },
  cooker: { size: [0.62, 0.6, 0.74], uses: ['cook'] },
  fridge: { size: [0.68, 0.64, 1.7], can: { high: [0.8, 2] }, top: 'high' },
  'washing-machine': { size: [0.6, 0.6, 0.85], top: 0.85 },
  // Measured from its own middle, because the first room has none.
  bath: {
    size: [1.7, 0.78, 0.56],
    can: { wide: [1.4, 1.9] },
    home: [0, 0, 0],
    uses: ['bathe'],
  },
  shower: { size: [0.9, 0.9, 2.1], can: { wide: [0.7, 1.6] } },
  // Its seat is as high as that of a chair.
  toilet: { size: [0.42, 0.66, 0.8], home: [2.05, -1.74, 20], uses: ['loo'], drop: 0.1 },
  basin: { size: [0.55, 0.44, 0.74], can: { wide: [0.4, 1.2] }, uses: ['wash'] },
  fireplace: {
    size: [1.3, 0.36, 1.1],
    can: { wide: [0.9, 2], high: [0.9, 1.4] },
    top: 'high',
  },
  /** Up to the next floor, or down through a hole in this one. Whoever uses them steps on at the front. */
  stairs: { size: [0.95, 2.7, HIGH], can: { wide: [0.8, 1.3], deep: [2.2, 3.6] } },
  'side-table': {
    size: [0.5, 0.5, 0.5],
    round: true,
    top: 0.495,
    home: [1.22, -1.92, 0],
    uses: ['sip'],
  },
  lamp: { size: [0.5, 0.5, 1.93], round: true },
  plant: {
    size: [0.55, 0.55, 1.2],
    can: { high: [0.35, 1.5] },
    round: true,
    small: true,
    home: [PLANT.x, PLANT.z, 0],
    uses: ['water'],
  },
  cat: { size: [0.42, 0.42, 0.2], round: true, home: [-0.32, 1.62, 0], uses: ['stroke'] },
  dog: { size: [0.62, 0.62, 0.45], round: true, home: [-0.32, 1.62, 0], uses: ['stroke'] },
  rug: { size: [2.84, 2.84, 0.03], can: { wide: [0.6, 4], deep: [0.6, 4] }, flat: true },
  pendant: { size: [0.5, 0.5, 0.35], flat: true },

  kettle: { size: [0.2, 0.2, 0.2], small: true, uses: ['sip'] },
  'record-player': { size: [0.52, 0.4, 0.15], small: true },
  vase: { size: [0.15, 0.15, 0.22], small: true },
  'table-lamp': { size: [0.26, 0.26, 0.42], small: true },
  tv: { size: [1.1, 0.2, 0.68], can: { wide: [0.6, 1.6] }, small: true, hangs: true },
  books: { size: [0.3, 0.2, 0.12], small: true },

  window: { wall: true, size: [1.9, 0.1, 1.45], can: { wide: [0.6, 2.2], high: [0.5, 1.7] } },
  door: { wall: true, size: [DOOR.wide, 0.1, DOOR.high] },
  noticeboard: { wall: true, size: [1.5, 0.05, 0.86], made: 90 },
  clock: { wall: true, size: [0.46, 0.05, 0.46] },
  picture: { wall: true, size: [0.6, 0.04, 0.76], can: { wide: [0.2, 2], high: [0.2, 1.5] } },
  mirror: { wall: true, size: [0.6, 0.04, 0.9], can: { wide: [0.25, 1.6], high: [0.25, 2] } },
  shelf: { wall: true, size: [1, 0.24, 0.3], can: { wide: [0.4, 2.4] }, top: SHELF },
  cupboard: { wall: true, size: [0.8, 0.34, 0.7], can: { wide: [0.4, 3], high: [0.4, 1.2] } },
  radiator: { wall: true, size: [1, 0.1, 0.6], can: { wide: [0.4, 2], high: [0.3, 1.8] } },
  lights: { wall: true, size: [5.7, 0.05, 0.16], can: { wide: [1.4, 7] }, loose: true },

  /** Something of its own, made of simple shapes. */
  made: { size: [0.5, 0.5, 0.5], small: true, hangs: true, own: true },
}
export const SHAPES = ['box', 'soft', 'round', 'ball', 'cone']
/** Those that a `colour` makes a difference to, and those with some `wood`. The rest refuse them. */
const TINTED =
  'desk bookcase armchair sofa bed bunk-bed cot cabinet drawers wardrobe table chair stool counter cupboard cooker ' +
  'fridge washing-machine side-table lamp pendant plant cat dog rug bath shower toilet basin fireplace radiator ' +
  'stairs kettle record-player vase table-lamp tv books door picture'
const WOODEN =
  'desk bookcase armchair sofa bed bunk-bed cot cabinet drawers wardrobe table chair stool counter cupboard ' +
  'side-table fireplace stairs window door noticeboard clock picture mirror shelf'
export const hasColour = (is) => TINTED.split(' ').includes(is)
export const hasWood = (is) => WOODEN.split(' ').includes(is)
/** All of what is wood in these is painted by a `colour`, so they have one or the other. */
export const EITHER = ['bookcase', 'drawers', 'wardrobe', 'cupboard', 'cot']
/** Whether it can be walked on, as a mat can that was made of shapes. */
export const isFlat = (t) => Boolean(KINDS[t.is].flat) || (t.is === 'made' && t.size[2] <= 0.05)
export const PAPERS = [
  'plain',
  'stripes',
  'checks',
  'dots',
  'flowers',
  'leaves',
  'bricks',
  'tiles',
  'panels',
]
export const FLOORS = ['boards', 'herringbone', 'tiles', 'carpet', 'plain']
export const PATTERNS = ['rings', 'stripes', 'checks', 'stars', 'plain']
export const PICTURES = ['sunset', 'mountains', 'moon', 'flowers', 'blocks', 'plain']
export const WOODS = ['oak', 'walnut']
