import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { DECOR } from '../src/room/scene/decor.js'
import { HABITS, PLANT } from '../src/room/scene/habits.js'
import { HOME_FORMAT, HOME_LIMITS, readHome, usualHome } from '../src/room/scene/home.js'
import { roomDirections } from '../src/room/directions.js'
import { writeHome } from '../src/room/scene/write.js'
import { floorPlan, layoutOf } from '../src/room/scene/plan.js'
import { KINDS } from '../src/room/scene/things.js'

const root = path.join(import.meta.dirname, '..')
const files = ['src/room/scene/homes', 'tests/homes'].flatMap((folder) =>
  readdirSync(path.join(root, folder)).map((name) => [
    name,
    JSON.parse(readFileSync(path.join(root, folder, name), 'utf8')),
  ]),
)
const chair = { is: 'armchair', at: [3, 0.6] }
const home = (things, more) =>
  readHome({ format: HOME_FORMAT, rooms: [{ name: 'A', things: [chair, ...things], ...more }] })

test('the rooms that come with it have nothing wrong', () => {
  for (const [name, file] of files) assert.deepEqual(readHome(file).problems, [], name)
})

test('the usual room can do everything, however it is decorated', () => {
  for (const [name, choices] of Object.entries(DECOR))
    for (const choice of choices) {
      const { home, problems, notes } = readHome(usualHome({ [name]: choice }))
      assert.deepEqual([problems, notes], [[], []], `${name}: ${choice}`)
      const can = ['desk', 'read', 'work', 'nap', 'sip', 'water', 'sleep', 'gaze']
      if (choice !== 'none') can.push('stroke')
      assert.deepEqual([...layoutOf(home.rooms[0]).uses.keys()].sort(), can.sort())
    }
})

for (const [what, things, message, more] of [
  ['a kind there is none of', [{ is: 'piano', at: [1, 1] }], /Choose from/],
  ['a slip in a name', [{ is: 'plant', at: [1, 3], color: '#ffffff' }], /"color".*It can have/],
  ['something outside', [{ is: 'bed', at: [0.2, 3] }], /out of the room at the left/],
  ['two things in one place', [{ is: 'sofa', at: [3.2, 0.8] }], /into each other/],
  ['a door to nowhere', [{ is: 'door', wall: 'left', at: [3, 0], to: 'B' }], /not another room/],
  ['something on nothing', [{ is: 'vase', on: 'table' }], /has to come before it/],
  ['no parts', [{ is: 'made', at: [1, 3], parts: [] }], /needs "parts"/],
  ['a colour by name', [{ is: 'plant', at: [1, 3], colour: 'red' }], /has to be a colour/],
  ['a room that is too large', [], /"size"/, { size: [20, 3] }],
  [
    'a bed that is shut in',
    [
      { is: 'bed', at: [0.55, 2.4] },
      { is: 'table', at: [1.75, 2.4], deep: 1 },
    ],
    /cannot get into bed/,
    { size: [3.5, 3.5] },
  ],
]) {
  test(`says what is wrong with ${what}`, () => {
    const { home: made, problems } = home(things, more)
    assert.equal(made, null)
    assert.ok(
      problems.some((problem) => message.test(problem)),
      problems.join('\n'),
    )
  })
}

test('refuses odd files without an error, and does not repeat much of them', () => {
  const long = 'x'.repeat(5000)
  const rooms = (...list) => ({ format: HOME_FORMAT, rooms: list })
  const odd = [
    null,
    1,
    [],
    {},
    rooms(),
    rooms(null, 3),
    rooms({ name: 'A', size: 'x', walls: 3, floor: [], things: [null, 4, { is: '__proto__' }] }),
    rooms({
      name: 'A',
      things: [{ is: 'constructor' }, { is: ['desk'] }, { is: long, [long]: 1 }],
    }),
    rooms({
      name: 'A',
      things: [
        { is: 'desk', at: [NaN, Infinity], id: long },
        { is: 'vase', on: {} },
      ],
    }),
    rooms({ name: '\u001b[31m', things: {}, [long]: long }),
    rooms({
      name: 'A',
      things: [{ is: 'made', at: [1, 1], parts: [null, { shape: 'box', size: 2 }] }],
    }),
    rooms({ name: 'A', things: Array(500).fill({ is: 'rug', [long.slice(0, 50)]: 1 }) }),
    { ...rooms({ name: 'A', things: [] }), extra: 'x'.repeat(HOME_LIMITS.bytes) },
  ]
  for (const file of odd) {
    const { home: made, problems } = readHome(file)
    assert.equal(made, null)
    assert.ok(problems.length > 0 && problems.length <= 30)
    for (const problem of problems) {
      assert.ok(problem.length < 700, problem)
      assert.doesNotMatch(problem, /\p{Cc}/u)
    }
  }
})

test('it can walk between any two places without going through the furniture', () => {
  for (const [name, file] of files)
    for (const room of readHome(file).home.rooms) {
      const { spots, uses, doors, route, gapAt } = layoutOf(room)
      const places = [
        ...spots.map(({ x, z }) => [x, z]),
        ...[...uses.values()].map(({ start }) => start),
        ...doors.map(({ before }) => before),
      ]
      for (const a of places)
        for (const b of places) {
          let from = a
          for (const to of route(a, b)) {
            for (let p = 0; p <= 1; p += 0.05) {
              const at = [0, 1].map((k) => from[k] + (to[k] - from[k]) * p)
              // It stands close to what it is using.
              const near = Math.min(
                ...[a, b].map((end) => Math.hypot(at[0] - end[0], at[1] - end[1])),
              )
              assert.ok(gapAt(...at) > (near < 0.45 ? 0.1 : 0.2), `${name}, ${room.name}: ${at}`)
            }
            from = to
          }
          assert.deepEqual(from, b)
        }
    }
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

test('every kind can be put in a room, and the plan shows it', () => {
  for (const [is, { wall, own }] of Object.entries(KINDS)) {
    const thing = {
      is,
      at: wall ? [3, is === 'lights' ? 2.9 : 1.7] : [3, 3.4],
      ...(wall && { wall: 'left' }),
      ...(own && { parts: [{ shape: 'ball', size: [0.4, 0.4, 0.4] }] }),
    }
    const { home: made, problems } = home([thing])
    assert.deepEqual(problems, [], is)
    assert.match(floorPlan(made.rooms[0]), /The back wall is at the top/)
  }
})

test('the directions for rooms explain every kind, and their examples are right', () => {
  const text = roomDirections({
    check: 'CHECK',
    compare: 'COMPARE',
    text: readFileSync(path.join(root, 'src/room/rooms.md'), 'utf8'),
  })
  for (const is of Object.keys(KINDS)) assert.ok(text.includes(`\`${is}\``), is)
  assert.doesNotMatch(text, /\{(things|check|compare)\}/)
  const examples = [...text.matchAll(/```json\n(.*?)```/gs)].map(([, json]) => JSON.parse(json))
  assert.equal(examples.length, 3)
  for (const example of examples)
    assert.deepEqual((example.format ? readHome(example) : home([example])).problems, [])
})

test('a rooms file is written as it was read', () => {
  for (const [, file] of files) assert.deepEqual(JSON.parse(writeHome(file)), file)
})
