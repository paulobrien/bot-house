import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DECOR, POSTERS, RUGS, WALLS } from '../src/room/scene/decor.js'
import { gameAt } from '../src/room/scene/game.js'
import { HABITS, OWN_HABITS, SAME, mealAt, partOfDay, restsFor } from '../src/room/scene/habits.js'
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
  const both = [
    { is: 'dog', at: [2.4, 5] },
    { is: 'cat', at: [3, 3.5] },
  ]
  assert.equal(can(room({ is: 'armchair', at: [4, 0.6] }, ...both)), true, 'whichever comes first')
})

test('the game is won once each time round, and never while it nearly crashes', () => {
  const all = Array.from({ length: 480 }, (_, i) => gameAt(i / 20))
  assert.ok(all.some(({ won }) => won) && all.some(({ close }) => close))
  assert.ok(all.every(({ won, close, steer }) => !(won && close) && Math.abs(steer) <= 1))
})

test('there are three meals a day, and one every three hours when the light does not change', () => {
  const day = Array.from({ length: 24 }, (_, hours) => mealAt(hours))
  assert.deepEqual([...new Set(day)], [null, 'breakfast', 'lunch', 'dinner'])
  assert.deepEqual(
    [7, 12, 18].map((hours) => day[hours]),
    ['breakfast', 'lunch', 'dinner'],
  )
  assert.ok(day.every((meal, hours) => !meal || partOfDay(hours) !== 'bed'))
  assert.equal(mealAt(12, 'night'), null)
  assert.equal(new Set(Array.from({ length: 24 }, (_, hours) => mealAt(hours, 'day'))).size, 8)
})

test('it eats at a chair that faces a table and can be got to', () => {
  const eat = (...things) =>
    layoutOf(
      readHome({
        format: 'botdeck-home/1',
        rooms: [
          { name: 'A', size: [5, 5], things: [{ is: 'armchair', at: [0.7, 0.6] }, ...things] },
        ],
      }).home.rooms[0],
    ).use('eat')
  const table = { is: 'table', at: [2.5, 2.8], wide: 1 }
  const chair = { is: 'chair', at: [2.5, 2.1] }
  const use = eat(table, chair)
  assert.equal(use.thing.is, 'chair')
  assert.ok(use.pull > 0 && use.pull < 0.4)
  // The plate is on the table, near the edge.
  assert.ok(Math.abs(use.plate[1] - 0.62) < 1e-9)
  assert.ok(use.plate[2] > -0.1 && use.plate[2] < 0.3)
  assert.equal(eat(chair), undefined, 'no table')
  assert.equal(eat({ ...table, high: 0.36 }, chair), undefined, 'a low table')
  assert.equal(eat(table, { ...chair, turn: 180 }), undefined, 'facing away')
  assert.equal(eat(table, { ...chair, at: [2.5, 1.2] }), undefined, 'too far away')
  const sides = [1.75, 3.25].map((x, i) => ({ is: 'drawers', id: `d${i}`, at: [x, 2], wide: 0.9 }))
  assert.equal(eat(table, chair, ...sides), undefined, 'shut in')
  const behind = { ...chair, at: [2.5, 1.62], turn: 180 }
  assert.equal(eat(table, chair, behind), undefined, 'another chair, with no name, behind it')
})
