import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DECOR, POSTERS, RUGS, WALLS } from '../src/room/scene/decor.js'
import { HABITS, PLANT, partOfDay } from '../src/room/scene/habits.js'
import { PLACES } from '../src/room/scene/places.js'
import { isClear, OBSTACLES, route } from '../src/room/scene/walks.js'

test('it is at the desk in office hours, in bed at night, and free in between', () => {
  const day = Array.from({ length: 24 }, (_, hours) => partOfDay(hours))
  assert.deepEqual(
    day.flatMap((part, hours) => (part === day[hours - 1] ? [] : [[hours, part]])),
    [
      [0, 'bed'],
      [6, 'free'],
      [9, 'office'],
      [17, 'free'],
      [22, 'bed'],
    ],
  )
})

test('a light that somebody chose decides what it does, whatever the time', () => {
  assert.equal(partOfDay(3, 'day'), 'office')
  assert.equal(partOfDay(12, 'evening'), 'free')
  assert.equal(partOfDay(12, 'night'), 'bed')
})

test('it can walk between any two places without going through the furniture', () => {
  const places = [
    ...Object.values(HABITS).map(({ x, z }) => [x, z]),
    ...Object.values(PLACES).map(({ keys }) => [keys[0].x, keys[0].z]),
  ]
  for (const from of places) {
    for (const { x, z, r, name } of OBSTACLES) {
      assert.ok(Math.hypot(from[0] - x, from[1] - z) >= r, `${from} is in the ${name}`)
    }
    for (const to of places) {
      let at = from
      for (const next of route(from, to)) {
        assert.ok(isClear(at, next), `${from} to ${to}, from ${at} to ${next}`)
        at = next
      }
      assert.deepEqual(at, to)
    }
  }
})

test('there is a drawing for everything that can be chosen', () => {
  assert.deepEqual(Object.keys(WALLS), DECOR.walls)
  assert.deepEqual(Object.keys(RUGS), DECOR.rug)
  assert.deepEqual(Object.keys(POSTERS), DECOR.poster)
})

test('the watering can is over the pot, and nobody stands in it', () => {
  const { x, z, face } = HABITS.water
  const [dx, dz] = [PLANT.x - x, PLANT.z - z]
  // How far the pot is to the side of the hand with the can, and in front of the feet.
  const side = dx * Math.cos(face) - dz * Math.sin(face) - 0.2
  const front = dx * Math.sin(face) + dz * Math.cos(face)
  assert.ok(Math.abs(side) < PLANT.reach / 2, `${side} to the side`)
  assert.ok(front > 0.8 && front < 1, `${front} in front`)
})
