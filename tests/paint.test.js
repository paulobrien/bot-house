import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fur } from '../src/room/scene/fur.js'
import { later, paint, puff, weave, wood } from '../src/room/scene/paint.js'
import { SphereGeometry } from 'three'

const pen = new Proxy({}, { get: () => () => {}, set: () => true })
const had = globalThis.document
before(() => (globalThis.document = { createElement: () => ({ getContext: () => pen }) }))
after(() => (globalThis.document = had))

test('a picture that is in use already is not painted again', () => {
  const [one, two, other] = [wood(28, 60), wood(28, 60), wood(20, 34)]
  // The graphics card keeps one copy for each source.
  assert.equal(one.source, two.source)
  assert.notEqual(one.source, other.source)
})

test('pictures that are shared keep a size of their own', () => {
  const [small, large] = [weave('#ffffff', [2, 2]), weave('#ffffff', [5, 4])]
  assert.equal(small.source, large.source)
  assert.deepEqual(small.repeat.toArray(), [2, 2])
  assert.deepEqual(large.repeat.toArray(), [5, 4])
})

test('one that is drawn again as things change is never shared by mistake', () => {
  let drawn = 0
  const [one, two] = [0, 1].map(() => paint(8, 8, () => drawn++))
  assert.notEqual(one.source, two.source)
  one.redraw()
  assert.equal(drawn, 3)
})

test('pictures can be left to be painted later, each of them once', () => {
  let drawn = 0
  const make = () => paint(8, 8, () => drawn++, { same: 'left for later' })
  const [[one, two], waiting] = later(() => [make(), make()])
  assert.equal(one.source, two.source)
  assert.equal(drawn, 0)
  assert.equal(waiting.size, 1)
  for (const picture of waiting) picture()
  assert.equal(drawn, 1)
  // One that is wanted at once paints what is left, and what was left is then done.
  const [, left] = later(() => paint(8, 8, () => drawn++, { same: 'wanted at once' }))
  paint(8, 8, () => drawn++, { same: 'wanted at once' })
  for (const picture of left) picture()
  assert.equal(drawn, 2)
})

test('a picture that rooms share is sent to the graphics card once', () => {
  const make = () => paint(8, 8, () => {}, { same: 'sent once' })
  const { source } = make()
  const { version } = source
  make()
  make()
  assert.equal(source.version, version)
})

test('one that is still to be painted is painted once, however often it changes', () => {
  let drawn = 0
  const [picture, waiting] = later(() => paint(8, 8, () => drawn++))
  picture.redraw()
  picture.redraw()
  assert.equal(drawn, 0)
  for (const one of waiting) one()
  assert.equal(drawn, 1)
  picture.redraw()
  assert.equal(drawn, 2)
})

test('steam is painted for the next room when the one before it was given up', () => {
  const [, first] = later(() => puff())
  const [, second] = later(() => puff())
  assert.equal(first.size, 1)
  assert.equal(second.size, 1)
})

test('fur of every length is drawn by one program', () => {
  const key = (options) =>
    fur(new SphereGeometry(1, 4, 4), options).children[0].material.customProgramCacheKey()
  assert.equal(key({ length: 0.014, fine: 170 }), key({ length: 0.007, fine: 230 }))
  assert.notEqual(key({}), key({ hides: true }))
})
