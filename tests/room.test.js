import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DECOR, POSTERS, RUGS, WALLS } from '../src/room/scene/decor.js'
import { partOfDay } from '../src/room/scene/habits.js'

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

test('there is a drawing for everything that can be chosen', () => {
  assert.deepEqual(Object.keys(WALLS), DECOR.walls)
  assert.deepEqual(Object.keys(RUGS), DECOR.rug)
  assert.deepEqual(Object.keys(POSTERS), DECOR.poster)
})
