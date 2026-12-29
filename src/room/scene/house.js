import * as THREE from 'three'
import { HIGH } from './things.js'

/** From one floor to the one above it: the walls, and then the floor that lies on them. */
const STOREY = HIGH + 0.31
const WALL = 0.18
/** The lowest floor is this thick. */
const BASE = 0.4

/**
 * Where each room is in the whole house: those on a level side by side, in the order of the file,
 * with their back walls in line. Returns the middle of each floor, and the middle and size of it all.
 */
export function houseOf(rooms) {
  const levels = new Map()
  for (const room of rooms) levels.set(room.level, [...(levels.get(room.level) ?? []), room])
  const at = new Map()
  /** Those with another room on their left, which is then what is behind a door in that wall. */
  const beside = new Set()
  let [wide, deep] = [0, 0]
  for (const [level, row] of levels) {
    const long = row.reduce((sum, { size }) => sum + size[0] + WALL, -WALL)
    let x = -long / 2
    for (const room of row) {
      const [w, d] = room.size
      if (room !== row[0]) beside.add(room)
      at.set(room, new THREE.Vector3(x + w / 2, level * STOREY, d / 2))
      x += w + WALL
      deep = Math.max(deep, d)
    }
    wide = Math.max(wide, long)
  }
  const [low, top] = [Math.min(...levels.keys()), Math.max(...levels.keys())]
  const high = (top - low) * STOREY + HIGH + BASE
  return {
    at,
    beside,
    size: [wide, high, deep],
    middle: new THREE.Vector3(0, low * STOREY - BASE + high / 2, deep / 2),
  }
}
