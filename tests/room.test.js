import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DECOR, POSTERS, RUGS, WALLS } from '../src/room/scene/decor.js'
import { gameAt } from '../src/room/scene/game.js'
import { HABITS, OWN_HABITS, SAME, partOfDay, restsFor } from '../src/room/scene/habits.js'
import { readHome, usualHome } from '../src/room/scene/home.js'
import { PLACES, poseAt } from '../src/room/scene/places.js'
import { layoutOf } from '../src/room/scene/plan.js'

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

test('it types only when its assistant is at work, if it is told when that is', () => {
  for (const part of ['office', 'free']) {
    const typing = restsFor(part, true).filter((mode) => ['desk', 'work'].includes(mode))
    assert.deepEqual(typing, [], part)
    assert.ok(restsFor(part, true).includes('nap'), part)
  }
  assert.ok(restsFor('office', false).includes('desk'))
  assert.ok(restsFor('free', false).includes('work'))
})

test('there is a way to do everything that it does by itself', () => {
  for (const mode of [...OWN_HABITS, ...restsFor('office', false), ...restsFor('free', false)])
    assert.ok(mode === 'walk' || PLACES[mode] || HABITS[mode], mode)
  for (const mode of ['lift', 'put']) assert.ok(HABITS[mode] && SAME[mode], mode)
})

test('it changes what it does in one seat without a jump', () => {
  for (const seats of [
    ['work', 'nap', 'book', 'cuddle'],
    ['desk', 'play'],
  ])
    for (const place of seats) {
      const { sat, end } = PLACES[place]
      assert.ok(sat < end, place)
      for (const s of [0.5, 1.2, sat])
        assert.deepEqual(poseAt(PLACES[place], s), poseAt(PLACES[seats[0]], s), `${place} at ${s}`)
    }
})

test('it has the cat on its lap only where there is a cat and somewhere to sit', () => {
  const can = (file) => layoutOf(readHome(file).home.rooms[0]).has('cuddle')
  assert.equal(can(usualHome()), true)
  assert.equal(can(usualHome({ pet: 'none' })), false)
  const room = (...things) => ({
    format: 'botdeck-home/1',
    rooms: [{ name: 'A', things: [...things, { is: 'desk', at: [0.44, 3.5], turn: 90 }] }],
  })
  assert.equal(can(room({ is: 'armchair', at: [4, 0.6] }, { is: 'cat', at: [3, 3.5] })), true)
  assert.equal(can(room({ is: 'armchair', at: [4, 0.6] }, { is: 'dog', at: [3, 3.5] })), false)
  assert.equal(can(room({ is: 'cat', at: [3, 3.5] })), false)
})

test('the game is won once each time round, and never while it nearly crashes', () => {
  const all = Array.from({ length: 480 }, (_, i) => gameAt(i / 20))
  assert.ok(all.some(({ won }) => won) && all.some(({ close }) => close))
  assert.ok(all.every(({ won, close, steer }) => !(won && close) && Math.abs(steer) <= 1))
})
