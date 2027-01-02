import { readCharacter } from './character.js'
import { MOST_MEASURES, MOST_ROWS, shapeCharacter } from './shaping.js'
import { Surface, TooSlow } from './surface.js'

const r2 = (n) => Math.round(n * 100) / 100 || 0
const at3 = (v) => `[${v.map(r2).join(', ')}]`
const CELL = 0.04
/** With more points than this in a cell, they are looked at in smaller groups. */
const MANY = 64
/** How many distances are measured for one character before giving up, which is far more than any needs. */
const MOST_DISTANCES = 2_000_000_000
/** One number for each cell. Nothing is further than 5 from the middle. */
const keyOf = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512)

function boxOf({ geometry }) {
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  return { min: min.toArray(), max: max.toArray() }
}
/** Points on a shape, to measure from: its corners, and the middles of its triangles. */
function pointsOf({ geometry }) {
  const p = geometry.attributes.position.array
  const order = geometry.index?.array
  const out = []
  for (let i = 0; i < p.length; i += 3) out.push([p[i], p[i + 1], p[i + 2]])
  if (order)
    for (let i = 0; i < order.length; i += 3)
      out.push(
        [0, 1, 2].map(
          (c) => (p[order[i] * 3 + c] + p[order[i + 1] * 3 + c] + p[order[i + 2] * 3 + c]) / 3,
        ),
      )
  return out
}
/** Points by the cell that they are in, with the box round those in each. */
function gridOf(all, size = CELL) {
  const grid = new Map()
  for (const p of all) {
    const [x, y, z] = p
    const key = keyOf(Math.floor(x / size), Math.floor(y / size), Math.floor(z / size))
    let pile = grid.get(key)
    if (!pile) grid.set(key, (pile = { points: [], min: [...p], max: [...p] }))
    pile.points.push(p)
    for (let i = 0; i < 3; i++) {
      if (p[i] < pile.min[i]) pile.min[i] = p[i]
      if (p[i] > pile.max[i]) pile.max[i] = p[i]
    }
  }
  return grid
}
/** How far a point is from a box. Nothing in the box can be nearer than that. */
function offBox([x, y, z], { min, max }) {
  const dx = Math.max(min[0] - x, 0, x - max[0])
  const dy = Math.max(min[1] - y, 0, y - max[1])
  const dz = Math.max(min[2] - z, 0, z - max[2])
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}
const every = (list, most) =>
  list.length <= most
    ? list
    : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)])
/**
 * How far apart two shapes are, at their nearest, and the step that would bring them together. Small,
 * detailed parts have thousands of points close by, so what cannot be nearer is not looked at. Nor is
 * anything that is not nearer than `most`, and the gap is that if nothing is. `work.distances` is how many can still be measured.
 */
function apart(a, b, work, most = Infinity) {
  let [best, from, to] = [most, null, null]
  const look = (p, pile) => {
    if (pile.points.length > MANY) {
      pile.parts ??= [...gridOf(pile.points, CELL / 4).values()]
      for (const part of pile.parts) if (offBox(p, part) < best) lookAt(p, part.points)
    } else lookAt(p, pile.points)
  }
  const lookAt = (p, points) => {
    work.distances -= points.length
    if (work.distances < 0)
      throw new TooSlow(
        'It is too slow to check. Use fewer parts, or fewer points in those that are close together.',
      )
    for (const q of points) {
      const [x, y, z] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]
      const d = Math.sqrt(x * x + y * y + z * z)
      if (d < best) [best, from, to] = [d, p, q]
    }
  }
  for (const p of a.few) {
    if (offBox(p, b) >= best) continue
    const cell = p.map((v) => Math.floor(v / CELL))
    let alone = true
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) {
          const pile = b.grid.get(keyOf(cell[0] + x, cell[1] + y, cell[2] + z))
          if (!pile) continue
          alone = false
          if (offBox(p, pile) < best) look(p, pile)
        }
    // Anything that is not in the cells around it is at least one cell away.
    if (alone && best > CELL) lookAt(p, b.few)
    if (best < 0.004) break
  }
  return { gap: best, step: to ? to.map((v, i) => v - from[i]) : [0, 0, 0] }
}

/**
 * Checks a character file as fully as can be done without looking at it. Problems stop it from
 * being used; warnings are things that will probably look wrong.
 */
export function check(raw) {
  try {
    return measure(raw)
  } catch (error) {
    if (!(error instanceof TooSlow)) throw error
    return { character: null, problems: [`file: ${error.message}`], warnings: [], report: [] }
  }
}
function measure(raw) {
  const { character: c, problems } = readCharacter(raw)
  const warnings = []
  const nothing = { character: null, problems, warnings, report: [] }
  if (!c) return nothing
  const lights = new Set(c.parts.filter((p) => p.shape === 'sparkles').map((p) => p.name))
  for (const p of c.parts)
    if (lights.has(p.snap))
      problems.push(
        `part "${p.name}": It is laid on "${p.snap}", which is only lights. Snap it to a solid part.`,
      )
  const { on: front } = c.parts.find((p) => p.name === c.face.on)
  if (lights.has(c.face.on) || !['head', 'body'].includes(front))
    problems.push(
      `face.on: "${c.face.on}" cannot have a face. Name the head, or the body if there is no head.`,
    )
  if (!c.parts.some((p) => p.on === 'body' && !lights.has(p.name)))
    problems.push(
      'parts: Nothing is on "body", apart from any lights. Every character needs a solid body.',
    )
  const names = new Set(c.parts.map((p) => p.name))
  for (const p of c.parts)
    if (lights.has(p.over))
      warnings.push(
        `part "${p.name}": It goes round "${p.over}", which is only lights. Set "over" to a solid part.`,
      )
  if (lights.has(c.face.muzzle))
    warnings.push(
      `face.muzzle: "${c.face.muzzle}" is only lights, so the mouth cannot be on it. Name a solid part.`,
    )
  for (const p of c.parts)
    // Only one that was left out can name a part that is not there.
    if (p.over && !names.has(p.over))
      warnings.push(
        `part "${p.name}": It has no "over", which means the part called "body", and there is no part called that. Set "over" to the part that it goes round.`,
      )
  if (problems.length) return nothing
  let shaped
  try {
    shaped = shapeCharacter(c)
  } catch (error) {
    problems.push(`file: ${error.message}`)
    return nothing
  }
  const { made, surface, problems: unmade, triangles } = shaped
  problems.push(...unmade)
  if (problems.length) return nothing

  const always = c.parts.length
  const work = { left: MOST_MEASURES, rows: MOST_ROWS, distances: MOST_DISTANCES }
  const things = made
    .filter((m) => !m.trim)
    .map((m) => {
      const all = pointsOf(m)
      const grid = gridOf(all)
      const other =
        c.parts.find((p) => p.name === m.name).mirror &&
        made.find((o) => o.name === m.name && !o.trim) !== m
      return {
        ...m,
        ...boxOf(m),
        grid,
        few: every(all, 260),
        other,
        title: `part "${m.name}"${other ? ' (its mirror copy)' : ''}`,
        reach: (c.materials[m.material]?.length ?? 0) + 0.012,
      }
    })
  const own = things.filter((m) => m.joint !== 'held' && m.shape !== 'sparkles')

  // Its size, and where it stands.
  const low = Math.min(...own.map((m) => m.min[1]))
  const high = Math.max(...own.map((m) => m.max[1]))
  if (low < -0.02)
    problems.push(
      `${own.find((m) => m.min[1] === low).title}: It goes ${r2(-low)} below the floor. The floor is 0.`,
    )
  if (low > 0.03)
    problems.push(`file: The lowest part is ${r2(low)} above the floor. The feet have to touch 0.`)
  if (high < 1 || high > 1.65)
    problems.push(
      `file: It is ${r2(high)} tall. It has to be between 1 and 1.65, with the top of the head at about 1.25.`,
    )
  for (const m of things) {
    if (Math.max(-m.min[0], m.max[0]) > 0.75 || Math.max(-m.min[2], m.max[2]) > 0.75)
      problems.push(
        `${m.title}: It reaches from ${at3(m.min)} to ${at3(m.max)}. Nothing can be more than 0.75 from the middle.`,
      )
  }

  // Everything has to touch something that touches the body.
  const group = own.map((_, i) => i)
  const find = (i) => (group[i] === i ? i : (group[i] = find(group[i])))
  /** How far apart two boxes are. Two shapes are never nearer than that. */
  const between = (a, b) =>
    Math.max(...[0, 1, 2].map((n) => Math.max(a.min[n] - b.max[n], b.min[n] - a.max[n])))
  for (let i = 0; i < own.length; i++)
    for (let k = i + 1; k < own.length; k++) {
      const [a, b] = [own[i], own[k]]
      const reach = a.reach + b.reach + 0.008
      // Measuring is slow, so not what is already joined, or too far away to touch.
      if (find(i) === find(k) || between(a, b) > reach) continue
      if (apart(a, b, work, reach).gap < reach || inside(a, b) || inside(b, a))
        group[find(i)] = find(k)
    }
  function inside(a, b) {
    if (!['ball', 'turned', 'sweep', 'box', 'puff'].includes(b.shape) || a.few.length === 0)
      return false
    b.surface ??= new Surface([b.geometry], { work })
    return a.few.some((p, i) => i % 20 === 0 && b.surface.inside(...p))
  }
  const main = find(own.findIndex((m) => m.joint === 'body'))
  const said = new Set()
  own.forEach((m, i) => {
    if (find(i) === main || said.has(find(i))) return
    said.add(find(i))
    let best = null
    own.forEach((o, k) => {
      if (find(k) === find(i)) return
      const boxes = between(m, o)
      if (boxes > 0.3 || (best && boxes >= best.gap)) return
      const g = i < k ? apart(m, o, work, best?.gap) : apart(o, m, work, best?.gap)
      if (!best || g.gap < best.gap)
        best = { gap: g.gap, step: i < k ? g.step : g.step.map((v) => -v), to: o }
    })
    problems.push(
      `${m.title}: It touches nothing. ${best ? `The nearest is "${best.to.name}", ${r2(best.gap)} away. Move it by about ${at3(best.step)}.` : 'It is far from everything else.'}`,
    )
  })

  // Parts that nobody can see.
  for (const m of own) {
    if (m.when.length < 6) continue
    const hider = own.find(
      (o) =>
        o !== m &&
        o.joint === m.joint &&
        ['ball', 'turned'].includes(o.shape) &&
        o.when.length === 6 &&
        ((o.surface ??= new Surface([o.geometry], { work })),
        every(m.few, 50).every((p) => o.surface.inside(...p))),
    )
    if (hider)
      warnings.push(
        `${m.title}: It is completely inside "${hider.name}", so it cannot be seen. Move it out or make it larger.`,
      )
  }

  // Something laid on one layer can be behind the next.
  for (const m of own) {
    const { snap } = c.parts.find((p) => p.name === m.name)
    if (!snap || m.other || c.parts.find((p) => p.name === m.name).back) continue
    const [x, y] = [0, 1].map((n) => (m.min[n] + m.max[n]) / 2)
    const over = own.find(
      (o) =>
        o.name !== m.name &&
        o.name !== snap &&
        o.joint === m.joint &&
        o.when.length === 6 &&
        ['wrap', 'collar', 'scarf', 'ball', 'turned'].includes(o.shape) &&
        (surface(o.name).front(x, y) ?? -9) > m.max[2],
    )
    if (over)
      warnings.push(
        `${m.title}: It is behind "${over.name}". Snap it to that instead of "${snap}", or move one of them.`,
      )
  }

  // The face has to be in front.
  const { face } = c
  const head = surface(face.on)
  const spots = [
    ['An eye', [face.eyes.at[0], face.eyes.at[1]], 'eyes'],
    ['The mouth', face.mouth.at, 'mouth'],
  ]
  for (const [title, [x, y], key] of spots) {
    const z = head.front(x, y)
    if (z === null) {
      problems.push(
        `face.${key}: It is not in front of "${face.on}", which goes from ${at3(own.find((m) => m.name === face.on).min)} to ${at3(own.find((m) => m.name === face.on).max)}. Change its "at", which is ${at3([x, y])}.`,
      )
      continue
    }
    for (const m of own) {
      if (
        m.name === face.on ||
        (key === 'mouth' && m.name === face.muzzle) ||
        !['head', 'body'].includes(m.joint)
      )
        continue
      const over = surface(m.name).front(x, y)
      if (over !== null && over > z + 0.02) {
        problems.push(
          `face.${key}: ${title} is behind "${m.name}"${m.when.length < 6 ? ` when that is worn (${m.when.join(', ')})` : ''}. Move or shrink one of them.${key === 'mouth' && !face.muzzle ? ' If that part is a muzzle, name it in "muzzle".' : ''}`,
        )
        break
      }
    }
  }
  if (face.skin)
    for (const [title, [x, y]] of spots) {
      const { at, size } = face.skin
      if (!face.muzzle && (Math.abs(x - at[0]) > size[0] || Math.abs(y - at[1]) > size[1]))
        warnings.push(`face.skin: ${title} is outside the bare skin, so fur may cover it.`)
    }

  // Limbs that are not where they turn.
  for (const [joint, [x, y]] of [
    ['rightArm', c.joints.shoulder],
    ['rightLeg', c.joints.hip],
  ]) {
    const limb = own.filter((m) => m.joint === joint)
    // It may have none, or only lights.
    if (limb.length === 0) continue
    const [bottom, top] = [
      Math.min(...limb.map((m) => m.min[1])),
      Math.max(...limb.map((m) => m.max[1])),
    ]
    const [left, right] = [
      Math.min(...limb.map((m) => m.min[0])),
      Math.max(...limb.map((m) => m.max[0])),
    ]
    const name = joint === 'rightArm' ? 'shoulder' : 'hip'
    if (x < left - 0.02 || x > right + 0.02 || y < bottom || y > top + 0.03)
      problems.push(
        `joints.${name}: It is at ${at3([x, y])}, but the ${joint} parts are from ${at3([left, bottom])} to ${at3([right, top])}. The joint has to be inside the top of the limb. List limbs as they hang straight down.`,
      )
  }
  const trunk = Math.max(
    0,
    ...own
      .filter(
        (m) =>
          m.joint === 'body' &&
          !m.other &&
          m.when.length === 6 &&
          ['turned', 'ball', 'wrap', 'box', 'puff', 'sweep'].includes(m.shape),
      )
      .map((m) => surface(m.name).out(Math.PI / 2, c.joints.shoulder[1]) ?? 0),
  )
  // With nothing at that height there is no width to compare it with.
  if (trunk > 0 && c.joints.shoulder[0] > trunk)
    warnings.push(
      `joints.shoulder: It is ${r2(c.joints.shoulder[0])} from the middle, but the body and clothes reach only ${r2(trunk)} at that height, so the arms will look stuck on the outside. Move the shoulder and the arm parts in to about ${r2(trunk - 0.05)}.`,
    )
  for (const m of own) {
    if (m.joint === 'rightArm' && m.max[0] < 0)
      warnings.push(
        `${m.title}: It is on the rightArm but on the left (x below 0). "right" means x above 0, which is the viewer's right.`,
      )
    if (
      m.joint === 'body' &&
      m.max[1] > 1 &&
      c.joints.neck &&
      !c.parts.find((p) => p.name === face.on && p.on === 'body')
    )
      warnings.push(
        `${m.title}: It is on "body" but reaches the head's height. If it is worn on the head, put it on "head", so that it turns with it.`,
      )
  }

  // Things held have to be where the hands are.
  const held = things.filter((m) => m.joint === 'held')
  if (held.length) {
    const mid = [0, 1, 2].map(
      (n) => (Math.min(...held.map((m) => m.min[n])) + Math.max(...held.map((m) => m.max[n]))) / 2,
    )
    const back = Math.min(...held.map((m) => m.min[2]))
    const chest =
      surface(c.parts.find((p) => p.on === 'body' && !lights.has(p.name)).name).front(0, mid[1]) ??
      0.2
    if (back < chest - 0.03)
      warnings.push(
        `part "${held[0].name}": It goes into the body, which reaches ${r2(chest)} forward at that height. Move it forward by ${r2(chest - back)}.`,
      )
    const arm = own.filter((m) => m.joint === 'rightArm')
    const reach = c.joints.shoulder[1] - Math.min(...arm.map((m) => m.min[1]))
    const hand = [
      c.joints.shoulder[0],
      c.joints.shoulder[1] - reach * Math.cos(0.98),
      reach * Math.sin(0.98),
    ]
    if (arm.length && (Math.abs(mid[1] - hand[1]) > 0.2 || Math.abs(mid[2] - hand[2]) > 0.25))
      warnings.push(
        `part "${held[0].name}": The hands meet at about ${at3([0, hand[1], hand[2]])}, but the middle of what is held is ${at3(mid)}.`,
      )
  }

  // Settings that do nothing.
  for (const p of c.parts)
    if (p.shape === 'sweep' && p.snap && !/tail/i.test(p.snap))
      warnings.push(
        `part "${p.name}": A sweep cannot be laid on "${p.snap}", so "snap" does nothing. Work out each z yourself, or use a tube.`,
      )

  // Small things that will not show up.
  const tone = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const alike = (a, b) => Math.hypot(...tone(a).map((v, i) => v - tone(b)[i])) < 24
  for (const p of c.parts) {
    if (!p.snap || lights.has(p.name)) continue
    const behind = c.materials[c.parts.find((o) => o.name === p.snap).material].colour
    if (p.edge && !alike(c.materials[p.edge.material].colour, behind)) continue
    if (alike(c.materials[p.material].colour, behind))
      warnings.push(
        `part "${p.name}": It is almost the same colour as "${p.snap}", which it lies on, so it will hardly show.`,
      )
  }
  if (always < 8 && c.name !== 'Jolly')
    warnings.push(
      `file: It has only ${always} parts. Most looks need 25 to 80. Check that nothing in the pictures was left out.`,
    )

  const report = things
    .filter((m) => !m.other)
    .map(
      (m) =>
        `${m.name}: left ${r2(m.min[0])}, right ${r2(m.max[0])}, bottom ${r2(m.min[1])}, top ${r2(m.max[1])}, back ${r2(m.min[2])}, front ${r2(m.max[2])}`,
    )
  return { character: problems.length ? null : c, problems, warnings, report, triangles }
}
