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
