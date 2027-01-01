import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { mock, test } from 'node:test'
import { DECOR } from '../src/room/scene/decor.js'
import { HABITS, PLANT } from '../src/room/scene/habits.js'
import { HOME_FORMAT, HOME_LIMITS, readHome, usualHome } from '../src/room/scene/home.js'
import { roomDirections } from '../src/room/directions.js'
import { writeHome } from '../src/room/scene/write.js'
import { floorPlan, layoutOf, turnBy } from '../src/room/scene/plan.js'
import { KINDS, PAPERS, hasColour, hasWood } from '../src/room/scene/things.js'
import { houseOf } from '../src/room/scene/house.js'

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

test('says at once what is written wrongly and what does not fit', () => {
  const { problems } = home([
    { is: 'plant', at: [1, 3], color: '#ffffff' },
    { is: 'bed', at: [0, 3] },
  ])
  for (const message of [/"color"/, /out of the room/])
    assert.ok(
      problems.some((problem) => message.test(problem)),
      problems.join('\n'),
    )
})

const made = (part) => ({ is: 'made', at: [1, 3], parts: [{ shape: 'box', ...part }] })
for (const [what, things, message] of [
  ['a rug outside', [{ is: 'rug', at: [9, 3] }], /the rug goes .* out of the room at the right/],
  ['a hanging lamp outside', [{ is: 'pendant', at: [-40, 3] }], /the pendant goes/],
  [
    'a turned shape through a wall',
    [{ ...made({ size: [3, 1, 0.1], turn: [0, 90, 0] }), at: [3, 5] }],
    /out of the room at the front/,
  ],
  [
    'a round table that is also deep',
    [{ is: 'table', at: [2, 3], round: true, wide: 1, deep: 0.6 }],
    /is round, so give it "wide"/,
  ],
  [
    'a round table through a wall',
    [{ is: 'table', at: [3, 5.6], round: true, wide: 2.2 }],
    /at the front/,
  ],
  [
    'something on one of two tables',
    [
      { is: 'table', at: [1, 2] },
      { is: 'table', at: [1, 4] },
      { is: 'vase', on: 'table' },
    ],
    /there are several/,
  ],
  [
    'a desk with no room for its chair',
    [
      { is: 'desk', at: [1, 0.45] },
      { is: 'counter', at: [1, 2], wide: 2.4 },
    ],
    /1\.4 m clear in front/,
  ],
])
  test(`says what is wrong with ${what}`, () => {
    const { problems } = home(things)
    assert.ok(
      problems.some((problem) => message.test(problem)),
      problems.join('\n'),
    )
  })

test('takes a turned shape and a round table for the size that they are', () => {
  const things = [
    { ...made({ size: [3, 1, 0.1], turn: [0, 90, 0] }), at: [0.1, 3] },
    { is: 'table', at: [3, 5.75], round: true, wide: 0.4 },
    { is: 'rug', at: [3, 3], turn: 45, wide: 4 },
  ]
  assert.deepEqual(home(things).problems, [])
})

test('takes up to four windows, on either wall', () => {
  const windows = [
    { is: 'window', wall: 'back', at: [1.2, 1.75], wide: 0.8 },
    { is: 'window', wall: 'back', at: [4.6, 1.75], wide: 0.8 },
    { is: 'window', wall: 'left', at: [1.5, 1.75], wide: 1 },
    { is: 'window', wall: 'left', at: [4.5, 1.75], wide: 1 },
  ]
  assert.deepEqual(home(windows).problems, [])
  const more = { is: 'window', wall: 'back', at: [2.9, 1.75], wide: 0.8 }
  assert.match(home([...windows, more]).problems.join(), /too many windows. The most is 4/)
  assert.match(home([...windows.slice(1), { ...windows[1] }]).problems.join(), /same place/)
})

const flat = (level, things, more) => ({ name: `L${level}`, level, things, ...more })
const both = (a, b) => readHome({ format: HOME_FORMAT, rooms: [a, b] })
const stairs = (to, more) => ({ is: 'stairs', at: [1.5, 0.55], turn: 90, to, ...more })
test('stairs go up from one level and down from the next', () => {
  const { home: two, problems } = both(
    flat(0, [stairs('L1'), { is: 'armchair', at: [3, 4] }]),
    flat(1, [stairs('L0', { at: [3, 0.55], turn: -90 })]),
  )
  assert.deepEqual(problems, [])
  const [up, down] = two.rooms.map((room) => layoutOf(room).doors[0])
  assert.equal(up.thing.down, undefined)
  assert.equal(down.thing.down, true)
  assert.ok(up.through.at(-1)[2] > 1 && down.through.at(-1)[2] < -1)
  const { at, size } = houseOf(two.rooms)
  assert.ok(at.get(two.rooms[1]).y > 3.1)
  assert.deepEqual([size[0], size[2]], [6, 6])
})
for (const [what, a, b, message] of [
  [
    'stairs on the level',
    flat(0, [stairs('L1')]),
    flat(1, [stairs('L0')], { level: 0 }),
    /one level/,
  ],
  [
    'stairs two levels up',
    flat(0, [stairs('L2')]),
    flat(2, [stairs('L0')]),
    /one level up or down/,
  ],
  ['stairs one way', flat(0, [stairs('L1')]), flat(1, []), /needs stairs back to "L0"/],
  [
    'a door upstairs',
    flat(0, [{ is: 'door', wall: 'left', at: [3, 0], to: 'L1' }]),
    flat(1, [{ is: 'door', wall: 'left', at: [3, 0], to: 'L0' }]),
    /on another level. Use stairs/,
  ],
  [
    'a rug over a hole',
    flat(0, [stairs('L1')]),
    flat(1, [stairs('L0'), { is: 'rug', at: [2, 1.6] }]),
    /lies over the stairs/,
  ],
  ['no way up', flat(0, [chair]), flat(1, []), /no door or stairs lead here/],
  ['half a level', flat(0, []), flat(1, [], { level: 0.5 }), /"level" has to be a whole number/],
])
  test(`says what is wrong with ${what}`, () => {
    const { problems } = both(a, b)
    assert.ok(
      problems.some((problem) => message.test(problem)),
      problems.join('\n'),
    )
  })

test('refuses a colour or a wood that would make no difference', () => {
  for (const [is, { wall, own }] of Object.entries(KINDS)) {
    if (own) continue
    const thing = { is, at: wall ? [3, 1.7] : [3, 3.4], ...(wall && { wall: 'left' }) }
    for (const [name, has] of [
      ['colour', hasColour(is)],
      ['wood', hasWood(is)],
    ]) {
      const { problems } = home([{ ...thing, [name]: '#336699' }])
      assert.equal(
        problems.some((problem) => problem.includes(`"${name}", which it cannot`)),
        !has,
        `${is}: ${name}`,
      )
    }
  }
  const rug = { is: 'rug', at: [3, 3], colour: '#336699' }
  assert.equal(home([rug]).home.rooms[0].things[1].pattern, 'plain')
  assert.match(home([{ ...rug, pattern: 'rings' }]).problems.join(), /only for the "plain"/)
})

const box = (size, at, more) => ({ is: 'made', parts: [{ shape: 'box', size, at }], ...more })
const drawers = { is: 'drawers', at: [3, 0.3] }
for (const [what, things, message] of [
  [
    'something wide on a small table by the wall',
    [
      { is: 'table', wide: 0.4, deep: 0.4, at: [0.3, 3] },
      box([3, 0.1, 0.1], [0, 0.05, 0], { on: 'table' }),
    ],
    /on the table goes .* through the wall/,
  ],
  [
    'something far too wide for what it is on',
    [
      { is: 'stool', at: [3, 3] },
      { is: 'tv', on: 'stool', wide: 1.6 },
    ],
    /sticks out .* over the edge of the stool/,
  ],
  [
    'things in one place on the drawers',
    [drawers, { is: 'vase', on: 'drawers' }, { is: 'table-lamp', on: 'drawers' }],
    /the vase and the table-lamp are in the same place on the drawers/,
  ],
  [
    'a plant that goes through the ceiling',
    [
      { is: 'fridge', high: 2, at: [3, 0.4] },
      { is: 'plant', high: 1.5, on: 'fridge' },
    ],
    /goes up to 3.5 m/,
  ],
  ['something too tall', [box([1, 3, 1], [0, 3, 0], { at: [3, 3] })], /goes up to 4.5 m/],
  ['something under the floor', [box([1, 1, 1], [0, -2, 0], { at: [3, 3] })], /below the floor/],
  [
    'a shelf inside a wardrobe',
    [
      { is: 'wardrobe', at: [3, 0.31] },
      { is: 'shelf', wall: 'back', at: [3, 1.5] },
    ],
    /in the same place/,
  ],
  [
    'both colours for all of the wood',
    [{ ...drawers, colour: '#336699', wood: 'oak' }],
    /leave out "colour" or "wood"/,
  ],
  [
    'a colour for a door that is not there',
    [{ is: 'door', wall: 'left', at: [3, 0], open: true, colour: '#336699' }],
    /is open, so there is no door/,
  ],
])
  test(`refuses ${what}`, () => assert.match(home(things).problems.join('\n'), message))

test('takes a mat, plates round a vase, and a cloth that hangs over a table', () => {
  const plate = (x) => ({ shape: 'round', size: [0.2, 0.02, 0.2], at: [x, 0.01, 0] })
  const { problems } = home([
    box([0.8, 0.02, 0.5], [0, 0.01, 0], { id: 'mat', at: [3, 1.6] }),
    { is: 'table', at: [3, 3] },
    { is: 'vase', on: 'table' },
    { is: 'made', id: 'plates', on: 'table', parts: [plate(-0.4), plate(0.4)] },
    box([0.2, 0.4, 0.02], [0.3, -0.2, 0.42], { id: 'cloth', on: 'table' }),
  ])
  assert.deepEqual(problems, [])
})
test('keeps two holes in a floor apart, and lets a round rug lie near one', () => {
  const up = [stairs('L1', { id: 'a' }), stairs('L1', { id: 'b', at: [1.5, 1.45] })]
  const down = up.map((each) => ({ ...each, to: 'L0' }))
  assert.match(both(flat(0, up), flat(1, down)).problems.join(), /both go down/)
  const rug = (more) =>
    both(
      flat(0, [stairs('L1'), { is: 'armchair', at: [3, 4] }]),
      flat(1, [stairs('L0'), { is: 'rug', wide: 2, at: [3.6, 1.95], ...more }]),
    ).problems
  assert.deepEqual(rug(), [])
  assert.match(rug({ square: true }).join(), /lies over the stairs/)
})
test('says once which level to change, and what is in the way', () => {
  const { problems } = both(flat(0, [chair, stairs('L2')]), flat(2, [stairs('L0')]))
  assert.equal(problems.filter((problem) => /one level/.test(problem)).length, 1)
  assert.match(problems.join(), /give "L2" "level": 1/)
  const lamp = { is: 'lamp', at: [3.4, 0.55] }
  const blocked = both(flat(0, [stairs('L1'), lamp]), flat(1, [stairs('L0')])).problems
  assert.match(blocked.join(), /blocked by the lamp/)
})
test('takes only numbers for a size', () => {
  for (const size of [
    ['5', '4'],
    [[5], [4]],
  ])
    assert.match(
      readHome({
        format: HOME_FORMAT,
        rooms: [{ name: 'A', size, things: [chair] }],
      }).problems.join(),
      /"size" has to be/,
    )
})

test('hangs things on a wall, and stands small ones on a shelf', () => {
  const towel = {
    is: 'made',
    id: 'towel',
    wall: 'left',
    at: [4, 1.2],
    parts: [{ shape: 'box', size: [0.5, 0.6, 0.04], at: [0, -0.3, 0.05] }],
  }
  const shelf = { is: 'shelf', wall: 'back', at: [1, 1.7] }
  const things = [
    towel,
    { is: 'tv', wall: 'left', at: [2, 1.6] },
    shelf,
    { is: 'vase', on: 'shelf' },
  ]
  const { home: made, problems } = home(things)
  assert.deepEqual(problems, [])
  const vase = made.rooms[0].things.find(({ is }) => is === 'vase')
  assert.ok(vase.y > 1.5 && vase.y < 1.7)
  const thick = [{ shape: 'box', size: [0.5, 0.6, 1], at: [0, 0, 0] }]
  assert.match(home([{ ...towel, parts: thick }]).problems.join(), /into the wall/)
  const tall = { is: 'wardrobe', at: [0.35, 4], turn: 90 }
  assert.match(
    home([{ is: 'cupboard', wall: 'left', at: [4, 1.7] }, tall]).problems.join(),
    /same place/,
  )
  assert.match(
    home([{ is: 'tv', wall: 'left', at: [2, 1.6], turn: 9 }]).problems.join(),
    /cannot have "turn"/,
  )
})

test('takes a small bathroom, where everything can be used', () => {
  const things = [
    { is: 'bath', at: [0.42, 2.1], turn: 90, wide: 1.6 },
    { is: 'toilet', at: [2.05, 2.1], turn: -90 },
    { is: 'basin', at: [2.15, 1.25], turn: -90, wide: 0.45 },
    { is: 'door', wall: 'back', at: [1.85, 0], to: 'L0' },
  ]
  const { home: small, problems } = both(
    flat(0, [chair, { is: 'door', wall: 'left', at: [3, 0], to: 'B' }]),
    { name: 'B', size: [2.4, 3], things },
  )
  assert.deepEqual(problems, [])
  assert.deepEqual([...layoutOf(small.rooms[1]).uses.keys()].sort(), ['bathe', 'loo', 'wash'])
})

test('takes names in other alphabets', () => {
  for (const name of ['बैठक', 'غُرْفَة', '客厅', 'lamp_1'])
    assert.deepEqual(home([{ is: 'stool', id: name, at: [1, 3] }], { name }).problems, [], name)
})

test('refuses what is nested too deeply, and answers a crowded file quickly', () => {
  let deep = 1
  for (let i = 0; i < 20_000; i++) deep = [deep]
  assert.match(readHome({ format: HOME_FORMAT, rooms: deep }).problems[0], /too long|1 to 8 rooms/)
  const rooms = Array.from({ length: 6 }, (_, k) => ({
    name: `R${k}`,
    size: [7, 7],
    things: Array.from({ length: 60 }, (_, i) => ({
      is: 'counter',
      wide: 3.4,
      at: [3.5, 3.5],
      turn: i,
    })),
  }))
  const { problems } = readHome({ format: HOME_FORMAT, rooms })
  assert.equal(problems.length, 30)
})

test('uses the first of two beds or desks, and keeps clear of the chair at each', () => {
  const things = [
    { is: 'armchair', at: [3.5, 0.6] },
    { is: 'bed', id: 'left bed', at: [0.6, 1.1] },
    { is: 'bed', id: 'right bed', at: [6.3, 1.1] },
    { is: 'desk', id: 'one', at: [1.7, 6.5], turn: 180 },
    { is: 'desk', id: 'two', at: [5, 6.5], turn: 180 },
  ]
  const { home: two, problems } = readHome({
    format: HOME_FORMAT,
    rooms: [{ name: 'A', size: [7, 7], things }],
  })
  assert.deepEqual(problems, [])
  const { uses, chairs } = layoutOf(two.rooms[0])
  assert.equal(uses.get('sleep').thing.id, 'left bed')
  assert.equal(uses.get('desk').thing.id, 'one')
  assert.deepEqual(
    chairs.map(({ desk }) => desk.id),
    ['one', 'two'],
  )
})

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

test('it walks further from things than it is wide, where there is room', () => {
  for (const [name, file] of files)
    for (const room of readHome(file).home.rooms) {
      const { spots, doors, route, gapAt } = layoutOf(room)
      const places = [...spots.map(({ x, z }) => [x, z]), ...doors.map(({ before }) => before)]
      let [close, all] = [0, 0]
      for (const a of places)
        for (const b of places) {
          let from = a
          for (const to of route(a, b)) {
            for (let p = 0; p <= 1; p += 0.05) {
              all++
              if (gapAt(...[0, 1].map((k) => from[k] + (to[k] - from[k]) * p)) < 0.33) close++
            }
            from = to
          }
        }
      assert.ok(close <= all * 0.02, `${name}, ${room.name}: ${close} of ${all}`)
    }
})

test('it goes round the end of a banister, and not through it', () => {
  let many = 0
  for (const [name, file] of files)
    for (const room of readHome(file).home.rooms) {
      const { spots, uses, doors, route } = layoutOf(room)
      const places = [
        ...spots.map(({ x, z }) => [x, z]),
        ...[...uses.values()].map(({ start }) => start),
      ]
      for (const { thing, before } of doors) {
        if (thing.is !== 'stairs') continue
        const rail = ([x, z]) => {
          const [across, along] = turnBy([x - thing.x, z - thing.z], -thing.angle)
          const [w, d] = thing.size
          return Math.hypot(
            Math.max(0, Math.abs(across) - w / 2),
            Math.max(0, Math.abs(along) - d / 2),
          )
        }
        for (const place of places)
          for (const [a, b] of [
            [place, before],
            [before, place],
          ]) {
            let from = a
            for (const to of route(a, b)) {
              for (let p = 0; p <= 1; p += 0.05) {
                const at = [0, 1].map((k) => from[k] + (to[k] - from[k]) * p)
                // Jolly is 0.36 from the middle to the side, with the fur.
                assert.ok(rail(at) > 0.35, `${name}, ${room.name}: ${rail(at)} at ${at}`)
              }
              from = to
            }
            many++
          }
      }
    }
  assert.ok(many > 10)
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
  for (const [is, { wall, own, home: from }] of Object.entries(KINDS)) {
    assert.ok(!from || KINDS[is].uses, is)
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
  assert.doesNotMatch(text, /\{(things|check|compare|wood|papers|no colour)\}/)
  const examples = [...text.matchAll(/```json\n(.*?)```/gs)].map(([, json]) => JSON.parse(json))
  assert.equal(examples.length, 3)
  for (const name of PAPERS) assert.ok(text.includes(`\`${name}\``), name)
  for (const example of examples)
    assert.deepEqual((example.format ? readHome(example) : home([example])).problems, [])
})

test('a rooms file is written as it was read', () => {
  for (const [, file] of files) assert.deepEqual(JSON.parse(writeHome(file)), file)
})

test('keeps small things out of what hangs on the wall, and the chair of a desk clear', () => {
  const counter = { is: 'counter', at: [1.5, 0.32] }
  const cupboard = { is: 'cupboard', wall: 'back', at: [1.5, 1.7] }
  const plant = (high) => ({ is: 'plant', on: 'counter', high })
  const said = (...things) => home(things, { size: [6, 6] }).problems.join(' ')
  const away = { is: 'desk', at: [2, 4.4] }
  assert.match(
    said(counter, cupboard, plant(1.4)),
    /plant on the counter goes through the cupboard/,
  )
  assert.equal(said(counter, cupboard, plant(0.4)), '')
  const { x, z } = layoutOf(home([away]).home.rooms[0]).chairs[0]
  const spot = [x + 3, z + 3]
  assert.match(said(away, { is: 'chair', at: spot }), /comes with its chair, so leave this one out/)
  assert.match(
    said(away, { is: 'side-table', at: spot }),
    /side-table is where the chair of the desk/,
  )
})

test('nobody walks through a low shelf', () => {
  const at = (high) => {
    const { rooms } = home([{ is: 'shelf', wall: 'left', at: [4, high] }]).home
    return layoutOf(rooms[0]).gapAt(-2.6, 1)
  }
  assert.ok(at(0.6) < at(1.7) - 0.1)
})

test('does not send anybody above the top level', () => {
  const up = { is: 'stairs', at: [4.8, 1.6], to: 'B' }
  const down = { ...up, to: 'A' }
  const level = HOME_LIMITS.levels[1]
  const rooms = [
    { name: 'A', level, things: [chair, up] },
    { name: 'B', level, things: [chair, down] },
  ]
  const said = readHome({ format: HOME_FORMAT, rooms }).problems.join(' ')
  assert.match(said, new RegExp(`give "A" "level": ${level - 1}`))
})

test('writes a name as it is, whatever is in it', () => {
  const file = {
    format: HOME_FORMAT,
    rooms: [{ name: ':)","a":{}', things: [{ is: 'cat', id: 'a,' }] }],
  }
  assert.deepEqual(JSON.parse(writeHome(file)), file)
})

test('sits down with a low table close in front, from beside it', () => {
  const at = (is, gap, more) => {
    const deep = is === 'sofa' ? 0.95 : 0.88
    const table = {
      is: 'table',
      at: [3, 0.6 + deep / 2 + gap + 0.3],
      deep: 0.6,
      high: 0.4,
      ...more,
    }
    const { home, problems } = readHome({
      format: HOME_FORMAT,
      rooms: [{ name: 'A', things: [{ is, at: [3, 0.6] }, table] }],
    })
    return home ? layoutOf(home.rooms[0]).use('nap') : problems.join(' ')
  }
  for (const is of ['armchair', 'sofa']) {
    assert.equal(at(is, 0.8).side, undefined, 'straight in, if there is room')
    const use = at(is, 0.35)
    assert.ok(use.side, is)
    assert.match(at(is, 0.15), /or 0\.3 m if there is room to stand beside a front corner/)
  }
  assert.match(at('armchair', 0.35, { wide: 2.2 }), /cannot sit down/)
})

test('says why nobody can eat at a table, unless they can at another', () => {
  const notes = (...things) => home(things, { size: [6, 6] }).notes.join(' ')
  const table = { is: 'table', at: [3, 3.4], high: 0.7 }
  const seat = (z, turn = 0) => ({ is: 'chair', id: `chair at ${z}`, at: [3, z], turn })
  assert.doesNotMatch(notes(table, seat(2.75)), /eat/)
  assert.doesNotMatch(notes(table), /eat/, 'no chairs, as in a hall')
  assert.match(notes(table, seat(2.2)), /as the chair at 2\.2 is 0\.\d+ m from it/)
  assert.match(notes(table, seat(2.75, 180)), /no chair faces it/)
  assert.doesNotMatch(notes(table, seat(2.75), seat(5, 180)), /eat/)
  const sides = [2.2, 3.8].map((x, i) => ({ is: 'drawers', id: `d${i}`, at: [x, 2.6], wide: 0.9 }))
  assert.match(notes(table, seat(2.75), ...sides), /no way on to the chair/)
})

test('says when something stands in front of a door that opens', () => {
  const notes = (...things) => home(things, { size: [4, 4.4] }).notes.join(' ')
  const machine = { is: 'washing-machine', at: [0.36, 3.9], turn: 90 }
  const front = /plant is in front of the door of the washing-machine/
  assert.match(notes(machine, { is: 'plant', at: [1.1, 4], high: 0.8 }), front)
  assert.doesNotMatch(notes(machine, { is: 'plant', at: [3.35, 4], high: 0.8 }), front)
  assert.doesNotMatch(notes(machine, { is: 'dog', at: [1.1, 4] }), /in front of the door/)
})

test('opens a door towards whoever is there, unless something is in its way', () => {
  const pull = (side, ...things) => {
    const door = { is: 'door', wall: 'back', at: [3, 0], to: 'B' }
    const back = { is: 'door', wall: 'left', at: [2, 0], to: 'A' }
    const { home, problems } = readHome({
      format: HOME_FORMAT,
      rooms: [
        { name: 'A', size: [6, 6], things: [door, ...things] },
        { name: 'B', things: [back, { is: 'desk', at: [3, 3] }] },
      ],
    })
    assert.deepEqual(problems, [])
    return layoutOf(home.rooms[0]).doors[0].pull(side)
  }
  for (const side of [-1, 1]) {
    const [x, z] = pull(side)
    // Out of reach of the door
    assert.ok(Math.hypot(x - side * 0.475, z + 3) > 1.25, `${x}, ${z}`)
  }
  const near = { is: 'plant', at: [3.75, 0.9], high: 0.8 }
  assert.ok(pull(-1, near), 'beside where it swings')
  const under = { is: 'plant', at: [2.6, 0.9], high: 0.8 }
  assert.equal(pull(-1, under), undefined)
})

test('finding the way across a large room is little work', () => {
  const plant = (x, z) => ({ is: 'plant', at: [x, z] })
  const { home: big, problems } = home(
    [{ is: 'sofa', at: [3.5, 3.5] }, plant(5, 2), plant(2, 5), plant(5, 5)],
    { size: [7, 7] },
  )
  assert.deepEqual(problems, [])
  const { route, spots } = layoutOf(big.rooms[0])
  const measured = mock.method(Math, 'hypot')
  let most = 0
  for (const a of spots)
    for (const b of spots) {
      measured.mock.resetCalls()
      if (a !== b) assert.ok(route([a.x, a.z], [b.x, b.z]).length > 0)
      most = Math.max(most, measured.mock.callCount())
    }
  measured.mock.restore()
  // It was over a million when everything still to be looked at was measured at every step.
  assert.ok(most < 200_000, `${most} distances`)
})
