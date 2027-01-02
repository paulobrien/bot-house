import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const root = path.join(import.meta.dirname, '..')
const read = (file) => readFileSync(path.join(root, file), 'utf8')
const character = await import('../src/room/scene/character.js')
const { check } = await import('../src/room/scene/measure.js')

test('the directions explain everything that a character file can have', () => {
  const text = read('src/room/directions.md')
  const { FINISHES, PATTERNS, SHAPES, COMMON_SETTINGS } = character
  const names = [
    ...FINISHES,
    ...PATTERNS,
    ...Object.keys(SHAPES),
    ...Object.values(SHAPES).flatMap(Object.keys),
    ...COMMON_SETTINGS,
  ]
  assert.deepEqual(
    names.filter((name) => !text.includes(`\`${name}\``) && !text.includes(`"${name}"`)),
    [],
  )
})

const FILES = {
  jolly: 'src/room/scene/characters/jolly.json',
  fox: 'src/room/scene/characters/fox.json',
  robin: 'src/room/scene/characters/robin.json',
  cat: 'tests/characters/cat.json',
  dog: 'tests/characters/dog.json',
  wizard: 'tests/characters/wizard.json',
}
for (const [name, where] of Object.entries(FILES)) {
  const file = () => JSON.parse(read(where))

  test(`${name}: nothing is wrong with it, and nothing looks wrong`, () => {
    const { problems, warnings } = check(file())
    assert.deepEqual([...problems, ...warnings], [])
  })

  test(`${name}: a tidied copy is the same character`, () => {
    const first = character.readCharacter(file()).character
    const copy = JSON.parse(JSON.stringify(character.toFile(first)))
    assert.deepEqual(character.readCharacter(copy), { character: first, problems: [] })
  })
}

test('the directions give the limits that the checks use', async () => {
  const { directions } = await import('../src/room/directions.js')
  const text = directions({ check: '', compare: '', text: read('src/room/directions.md') })
  const { FACE, JOINT_SETTINGS, LIMITS, MATERIAL_SETTINGS } = character
  assert.doesNotMatch(text, /[|:,] undefined|\[object/)
  assert.ok(text.includes(`${LIMITS.parts} parts`))
  for (const name of [FACE, JOINT_SETTINGS, MATERIAL_SETTINGS].flatMap(Object.keys))
    assert.match(text, new RegExp(`^\\| \`[a-z ]+\` \\| \`${name}\` \\|`, 'm'))
  const row = (shape, name) =>
    text.split('\n').find((line) => line.startsWith(`| \`${shape}\` | \`${name}\` |`))
  assert.match(row('turned', 'outline'), /no radius below 0/)
  assert.match(row('sweep', 'points'), /no radius below 0/)
  assert.match(row('wrap', 'edge'), /hem/)
  // It does nothing in these, though a file can have it.
  for (const shape of ['collar', 'puff']) assert.doesNotMatch(row(shape, 'edge'), /hem/)
})

test('a mistake that stopped the checks is explained', () => {
  const lights = { shape: 'sparkles', material: '#ffffff', size: 0.2, at: [0, 0.6, 0.2] }
  const jolly = () => JSON.parse(read(FILES.jolly))
  const found = (change) => {
    const file = jolly()
    change(file, Object.keys(file.materials)[0])
    return check(file).problems.join()
  }
  const ball = { shape: 'ball', size: [0.05, 0.05, 0.05] }
  assert.match(
    found((file, material) =>
      file.parts.push(
        { name: 'lights', on: 'body', ...lights },
        { name: 'button', on: 'body', ...ball, material, at: [0, 0.6, 0], snap: 'lights' },
      ),
    ),
    /only lights/,
  )
  assert.match(
    found((file, material) => {
      file.parts.push({ name: 'cup', on: 'held', ...ball, material, at: [0, 0.5, 0.4] })
      file.face.on = 'cup'
    }),
    /cannot have a face/,
  )
  assert.match(
    found((file) => {
      for (const part of file.parts) if (part.on === 'body') part.on = 'head'
    }),
    /Nothing is on "body"/,
  )
})

test('a sweep can point straight forwards', async () => {
  const { sweep } = await import('../src/room/scene/shapes.js')
  const wide = (points) => {
    const shape = sweep(points)
    shape.computeBoundingBox()
    const { min, max } = shape.boundingBox
    return [max.x - min.x, max.y - min.y]
  }
  const straight = [0.1, 0.2, 0.3].map((z) => [0, 1, z, 0.05])
  const turning = [[0, 0.8, 0.1, 0.05], [0, 1, 0.15, 0.05], ...straight.slice(1)]
  for (const points of [straight, turning])
    for (const size of wide(points)) assert.ok(size > 0.09, `${size}`)
})

test('a part that floats is found', () => {
  const file = JSON.parse(read('src/room/scene/characters/fox.json'))
  const part = file.parts.find(({ name }) => name.includes('ear'))
  part.at = [0.6, 1.3, 0]
  const { problems } = check(file)
  assert.ok(
    problems.some((problem) => /touches nothing/.test(problem)),
    problems.join('\n'),
  )
})

test('what is not a character is refused', () => {
  for (const raw of [null, [], 'text', {}, { format: 'something-else/1' }]) {
    assert.ok(character.readCharacter(raw).problems.length > 0, JSON.stringify(raw))
  }
})

/** A character that passes for one, with many more parts than it needs. */
function crowded(material, part, count) {
  const file = JSON.parse(read(FILES.cat))
  file.materials.extra = material
  for (let i = file.parts.length; i < count; i++) file.parts.push({ name: `extra ${i}`, ...part })
  return file
}

test('one that would take too long to draw is refused quickly', () => {
  const start = Date.now()
  const furry = { on: 'body', shape: 'ball', material: 'extra', size: [0.2, 0.2, 0.2] }
  const { problems } = check(
    crowded(
      { finish: 'fur', colour: '#aa8855', length: 0.06 },
      { ...furry, at: [0.1, 0.5, 0], mirror: true },
      120,
    ),
  )
  assert.match(problems.join(), /too slow to draw/)
  assert.ok(Date.now() - start < 5000)
})

test('one with too many layers of clothes is refused quickly', () => {
  const file = JSON.parse(read(FILES.jolly))
  file.materials.extra = { finish: 'cloth', colour: '#334455' }
  let over = file.parts.find(({ on }) => on === 'body').name
  for (let i = 0; i < 60; i++) {
    const scarf = { on: 'body', shape: 'scarf', material: 'extra', top: 0.75, turns: 2 }
    file.parts.push({ name: `scarf ${i}`, ...scarf, over, ends: [0.1] })
    over = `scarf ${i}`
  }
  const start = Date.now()
  assert.match(check(file).problems.join(), /too slow to draw/)
  assert.ok(Date.now() - start < 10_000)
})

test('clothes with no height cannot reach far out', () => {
  const wrap = { on: 'body', shape: 'wrap', material: 'extra', over: 'body', flare: 0.2 }
  const cloth = { finish: 'cloth', colour: '#334455' }
  const thin = (to) => check(crowded(cloth, { ...wrap, from: 0.5, to }, 40)).problems.join()
  assert.match(thin(0.5000001), /at least 0\.01 lower/)
  const { character: made } = character.readCharacter(
    crowded(cloth, { ...wrap, from: 0.5, to: 0.51, neckline: { depth: 0.1, width: 30 } }, 40),
  )
  assert.ok(made)
})

test('names from a file are shown without control characters', () => {
  const file = JSON.parse(read(FILES.cat))
  file.parts[0]['\u001b[2J\u009b'] = 1
  file.parts[1].name = '\u001b]0;x'
  file.materials['\u001bnew'] = { finish: 'cloth', colour: '#334455' }
  const { problems } = character.readCharacter(file)
  assert.ok(problems.length >= 3)
  // eslint-disable-next-line no-control-regex
  assert.doesNotMatch(problems.join(), /[\u0000-\u001f\u007f-\u009f]/)
})

test('lights can be on anything, and are not taken for a body or an arm', () => {
  const lights = { name: 'glow', shape: 'sparkles', material: '#ffcc00', size: 0.1, count: 20 }
  const file = JSON.parse(read(FILES.fox))
  file.parts.push({ ...lights, on: 'body', at: [0, 0.6, 0], snap: 'body' })
  assert.deepEqual(check(file).problems, [])

  const armless = JSON.parse(read(FILES.fox))
  armless.parts = armless.parts.filter((p) => !p.on.endsWith('Arm'))
  armless.parts.push({ ...lights, on: 'rightArm', at: [0.3, 0.5, 0] })
  const { problems, warnings } = check(armless)
  assert.doesNotMatch([...problems, ...warnings].join(), /Infinity|NaN/)

  const ghost = JSON.parse(read(FILES.jolly))
  ghost.parts.push({ ...lights, on: 'body', at: [0, 0.6, 0] })
  for (const p of ghost.parts) if (p.on === 'body' && p.name !== 'glow') p.on = 'head'
  assert.match(check(ghost).problems.join(), /apart from any lights/)
})

/** Every triangle of this reaches from its top to its bottom, and across half of it. */
const zigzag = (points) => ({
  on: 'body',
  shape: 'turned',
  corners: true,
  deep: 2,
  outline: Array.from({ length: points }, (_, i) => (i % 2 ? [2, 2] : [0, -1.2])),
})

test('a small file with huge shapes is drawn, or refused, without holding up the page', async () => {
  const { shapeCharacter } = await import('../src/room/scene/shaping.js')
  const shape = (finish, points, count = 1) => {
    const file = JSON.parse(read(FILES.fox))
    for (const m of Object.values(file.materials))
      if (finish === 'cloth' && ['fur', 'plush'].includes(m.finish)) {
        m.finish = 'cloth'
        delete m.length
      }
    file.materials.huge = { finish: 'cloth', colour: '#446688' }
    for (let i = 0; i < count; i++)
      file.parts.push({ name: `huge ${i}`, material: 'huge', ...zigzag(points) })
    const { character: c, problems } = character.readCharacter(file)
    assert.deepEqual(problems, [])
    const began = performance.now()
    let message = ''
    try {
      shapeCharacter(c)
    } catch (error) {
      message = error.message
    }
    return { took: performance.now() - began, message }
  }
  for (const [finish, points, count] of [
    ['cloth', 6],
    ['cloth', 60, 4],
    ['fur', 6],
    ['fur', 60, 4],
  ]) {
    const { took, message } = shape(finish, points, count)
    if (message) assert.match(message, /^It is too slow to draw\. Use fewer/)
    assert.ok(took < 5000, `${finish} with ${points} points took ${Math.round(took)} ms`)
  }
})

test('clothes with no "over" need a part called "body", and say so', () => {
  const file = JSON.parse(read(FILES.jolly))
  const material = file.parts[0].material
  for (const p of file.parts) {
    if (p.name === 'body') p.name = 'torso'
    if (p.snap === 'body') p.snap = 'torso'
  }
  if (file.face.on === 'body') file.face.on = 'torso'
  const wearing = (over) => ({
    name: 'scarf',
    on: 'body',
    shape: 'scarf',
    material,
    top: 0.85,
    over,
  })
  const found = (over) => check({ ...file, parts: [...file.parts, wearing(over)] })
  const { problems, warnings } = found()
  assert.doesNotMatch(problems.join(), /undefined/)
  assert.match(warnings.join(), /"scarf": It has no "over"/)
  assert.doesNotMatch(found('torso').warnings.join(), /no "over"/)

  const lights = { name: 'glow', on: 'body', shape: 'sparkles', material: '#ffcc00', size: 0.3 }
  file.parts.push({ ...lights, at: [0, 0.6, 0] })
  assert.match(found('glow').warnings.join(), /round "glow", which is only lights/)
})

test('shoulders are measured on a body of any shape', () => {
  const file = JSON.parse(read(FILES.jolly))
  const at = file.parts.findIndex((p) => p.name === 'body')
  const { name, on, material } = file.parts[at]
  file.parts[at] = { name, on, material, shape: 'box', size: [0.4, 1, 0.35], at: [0, 0.8, 0] }
  file.joints.shoulder = [0.35, 0.7]
  const { warnings } = check(file)
  assert.match(warnings.join(), /shoulder: It is 0.35 .* reach only 0.2 /)
  assert.doesNotMatch(warnings.join(), /Infinity/)
})

test('looking at lights as if they were solid counts nothing wrongly', async () => {
  const { Surface } = await import('../src/room/scene/surface.js')
  const work = { rows: 1000 }
  new Surface([{ attributes: { position: { array: new Float32Array(80 * 3) } } }], { work })
  assert.ok(Number.isFinite(work.rows))
})
