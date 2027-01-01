import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { readCharacter } from '../src/room/scene/character.js'
import { makeFigure } from '../src/room/scene/figure.js'

// Pictures are drawn for the materials, which needs something to draw on.
const nothing = () => {}
const pen = new Proxy(
  {},
  {
    get: (kept, name) => {
      if (name in kept) return kept[name]
      if (name === 'measureText') return () => ({ width: 10 })
      if (/^create.*(Gradient|Pattern)$/.test(String(name)))
        return () => ({ addColorStop: nothing })
      return nothing
    },
    set: (kept, name, value) => Boolean((kept[name] = value)) || true,
  },
)
const had = globalThis.document
before(() => (globalThis.document = { createElement: () => ({ getContext: () => pen }) }))
after(() => (globalThis.document = had))

/** Jolly with more parts. */
function figure(...parts) {
  const file = JSON.parse(readFileSync('src/room/scene/characters/jolly.json', 'utf8'))
  file.materials.wool = { finish: 'fur', colour: '#aa3333', length: 0.01 }
  file.materials.cloth = { finish: 'cloth', colour: '#aa3333' }
  file.parts.push(...parts)
  const { character, problems } = readCharacter(file)
  assert.deepEqual(problems, [])
  return makeFigure(character)
}

test('each thing that it holds has times of its own', () => {
  const held = (name, x, when) => ({
    name,
    on: 'held',
    shape: 'ball',
    material: 'cloth',
    at: [x, 0.47, 0.38],
    size: [0.04, 0.04, 0.04],
    when,
  })
  const { inHand } = figure(held('cup', -0.05, ['idle']), held('book', 0.05, ['dance']))
  assert.deepEqual(
    inHand.map(({ when }) => when),
    [['idle'], ['dance']],
  )
})

test('the ends of a scarf move out of the way, whatever it is made of', () => {
  const file = JSON.parse(readFileSync('src/room/scene/characters/jolly.json', 'utf8'))
  const over = file.parts.find((p) => p.on === 'body').name
  for (const material of ['cloth', 'wool']) {
    const { body, tuck } = figure({
      name: 'scarf',
      on: 'body',
      shape: 'scarf',
      material,
      over,
      top: 0.79,
      ends: [-0.165, 0.165],
      hang: 0.42,
    })
    tuck(0.5)
    const ends = []
    body.traverse((each) => each.morphTargetInfluences?.length && ends.push(each))
    assert.ok(ends.length > 0, material)
    for (const each of ends) assert.equal(each.morphTargetInfluences[0], 0.5, material)
  }
})
