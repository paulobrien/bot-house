/**
 * Reads a character file. It is plain data: nothing in it is ever run. Every problem is found at
 * once and says what to change, because whoever wrote it may not be able to see the result.
 */
export const FORMAT = 'botdeck-character/1'
export const JOINTS = ['body', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'held']
export const MODES = ['idle', 'walk', 'wave', 'dance', 'work', 'sleep']
export const FINISHES = ['fur', 'plush', 'cloth', 'smooth', 'shiny', 'glass', 'glow']
export const PATTERNS = ['stripes', 'hoops', 'spots', 'checks', 'clouds', 'stars', 'hearts', 'knit']
export const OUTLINES = ['circle', 'star', 'heart', 'cloud']
export const LIMITS = { parts: 120, bytes: 50_000, points: 60, lines: 20, triangles: 1_500_000 }
const OTHER = { leftArm: 'rightArm', rightArm: 'leftArm', leftLeg: 'rightLeg', rightLeg: 'leftLeg' }

const num = (min, max, fallback) => ({ is: 'number', min, max, fallback })
const flag = { is: 'flag', fallback: false }
const list = (length, min, max, fallback) => ({ is: 'list', length, min, max, fallback })
const points = (sizes, least, min = -1.2, max = 2) => ({ is: 'points', sizes, least, min, max })
/** Points that have a radius, which cannot be below 0. */
const radii = (...rule) => ({ ...points(...rule), radius: true })
const words = (choices, fallback) => ({ is: 'choice', choices, fallback })
const material = { is: 'material' }
const part = (fallback) => ({ is: 'part', fallback })
const group = (fields) => ({ is: 'group', fields })

const edge = {
  ...group({ material, width: num(0.002, 0.03, 0.006), hem: { is: 'flag', fallback: true } }),
  optional: true,
}
/** Only a wrap has a hem to leave plain. Files can have it anywhere, so the directions leave it out. */
const edgeNoHem = {
  ...edge,
  fields: { ...edge.fields, hem: { ...edge.fields.hem, unused: true } },
}
export const SHAPES = {
  ball: { size: list([3], 0.002, 0.6), chubby: num(0, 0.3, 0) },
  turned: { outline: radii([2], 2), deep: num(0.1, 2, 1), corners: flag, toes: num(0, 1, 0) },
  tube: { points: points([3], 2), width: num(0.001, 0.2), closed: flag },
  sweep: { points: radii([4, 5], 2) },
  curl: { size: num(0.008, 0.2), width: num(0.002, 0.05), turns: num(0.5, 3, 1), flip: flag },
  wrap: {
    over: part('body'),
    from: num(0, 1.5),
    to: num(0, 1.6),
    loose: num(0.004, 0.25, 0.03),
    flare: num(0, 0.4, 0.02),
    neckline: { ...group({ depth: num(0, 0.5), width: num(5, 90) }), optional: true },
    open: num(0, 120, 0),
    openHem: { ...num(0, 150), optional: true },
    folds: num(0, 0.05, 0.004),
    edge,
  },
  collar: {
    over: part('body'),
    top: num(0.2, 1.4),
    width: num(0.01, 0.2),
    gap: num(0, 90, 20),
    loose: num(0, 0.15, 0.03),
    edge: edgeNoHem,
  },
  puff: {
    outline: { is: 'outline' },
    size: num(0.01, 0.6),
    thick: num(0.002, 0.2, 0.03),
    edge: edgeNoHem,
  },
  box: { size: list([3], 0.002, 1), round: num(0, 0.2, 0.01) },
  scarf: {
    over: part('body'),
    top: num(0.2, 1.2),
    width: num(0.03, 0.2, 0.08),
    thick: num(0.01, 0.08, 0.03),
    loose: num(0, 0.15, 0.005),
    turns: num(1, 2, 1),
    ends: { ...list([1, 2], -0.4, 0.4), optional: true },
    hang: num(0.05, 0.9, 0.3),
    endWidth: num(0.02, 0.2, 0.08),
    fringe: flag,
  },
  text: { words: { is: 'words' }, width: num(0.01, 0.6), height: num(0.008, 0.4), back: flag },
  sparkles: { size: num(0.01, 0.5), count: num(5, 200, 80) },
}
const COMMON = {
  name: { is: 'name' },
  on: words(JOINTS),
  shape: words(Object.keys(SHAPES)),
  material,
  at: { ...list([3], -1.2, 2), optional: true },
  turn: list([3], -360, 360, [0, 0, 0]),
  snap: { ...part(), optional: true },
  mirror: flag,
  when: { is: 'when', optional: true },
  marks: { is: 'marks', optional: true },
}
const NO_MATERIAL = ['sparkles']
export const JOINT_SETTINGS = {
  neck: { ...num(0.3, 1.2), optional: true },
  shoulder: list([2], 0.02, 1.2),
  hip: list([2], 0.02, 0.6),
  arms: num(0, 80, 25),
}
export const MATERIAL_SETTINGS = {
  finish: words(FINISHES),
  colour: { is: 'colour' },
  length: { ...num(0.003, 0.06), optional: true },
  second: { is: 'colour', optional: true },
  pattern: {
    ...group({ style: words(PATTERNS), colour: { is: 'colour' }, size: num(0.01, 0.4, 0.08) }),
    optional: true,
  },
}
export const FACE = {
  on: part(),
  muzzle: { ...part(), optional: true },
  skin: {
    ...group({
      colour: { is: 'colour' },
      at: list([2], -0.5, 1.6),
      size: list([2], 0.02, 0.5),
      square: num(1.5, 6, 2.5),
    }),
    optional: true,
  },
  cheeks: {
    ...group({
      colour: { is: 'colour' },
      at: list([2], -0.5, 1.6),
      size: list([2], 0.005, 0.2),
      strength: num(0, 1, 0.8),
    }),
    optional: true,
  },
  eyes: group({
    colour: { is: 'colour', fallback: '#0b0b0b' },
    at: list([2], 0, 1.6),
    size: num(0.005, 0.12),
  }),
  mouth: group({
    colour: { is: 'colour', fallback: '#17100d' },
    at: list([2], -0.5, 1.6),
    width: num(0.01, 0.2),
    style: words(['curve', 'animal'], 'curve'),
    line: num(0.001, 0.02, 0.004),
  }),
  lines: { is: 'lines', fallback: [] },
}

const text = (value) => {
  // It is shown in a terminal too, where these can do more than JSON allows for.
  const s = JSON.stringify(value)?.replace(
    /[\p{Cc}\p{Cf}]/gu,
    (letter) => `\\u${letter.codePointAt(0).toString(16).padStart(4, '0')}`,
  )
  return s === undefined ? 'nothing' : s.length > 60 ? `${s.slice(0, 57)}...` : s
}
const plainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isColour = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

/** Returns `{ character, problems }`. There is a character only if there are no problems. */
export function readCharacter(raw) {
  const problems = []
  const bad = (where, message) =>
    void (problems.length < 40 && problems.push(`${where}: ${message}`))
  const done = () => ({ character: null, problems })
  if (!plainObject(raw))
    return (bad('file', 'It has to be one JSON object, starting with { and ending with }.'), done())
  if (raw.format !== FORMAT)
    return (bad('format', `It has to be "${FORMAT}", not ${text(raw.format)}.`), done())
  if (JSON.stringify(raw).length > LIMITS.bytes)
    return (bad('file', `It can be up to ${LIMITS.bytes / 1000} KB.`), done())

  const extra = (thing, allowed, where) => {
    for (const key of Object.keys(thing))
      if (!allowed.includes(key))
        bad(
          where,
          `It has ${text(key)}, which is not a setting here. It can have: ${allowed.join(', ')}.`,
        )
  }
  const materials = {}
  const partNames = new Set(
    Array.isArray(raw.parts)
      ? raw.parts.map((p) => p?.name).filter((n) => typeof n === 'string')
      : [],
  )
  const numbers = (value, { min, max }, where) => {
    const wrong = value.find(
      (v) => typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max,
    )
    if (wrong !== undefined) bad(where, `${text(wrong)} has to be a number from ${min} to ${max}.`)
    return wrong === undefined
  }
  function read(value, rule, where) {
    if (value === undefined || value === null) {
      if (rule.fallback !== undefined) return structuredClone(rule.fallback)
      if (rule.optional) return undefined
      bad(where, 'It is missing.')
      return undefined
    }
    const is = {
      number: () => (numbers([value], rule, where) ? value : undefined),
      flag: () =>
        typeof value === 'boolean'
          ? value
          : bad(where, `It has to be true or false, not ${text(value)}.`),
      colour: () =>
        isColour(value)
          ? value.toLowerCase()
          : bad(where, `It has to be a colour like "#6c80a0", not ${text(value)}.`),
      name: () =>
        typeof value === 'string' && /^[\w -]{1,40}$/.test(value)
          ? value
          : bad(where, 'It has to be 1 to 40 letters, numbers, spaces or hyphens.'),
      words: () =>
        typeof value === 'string' && /^[\p{L}\p{N} .,!?&+'#/:-]{1,24}$/u.test(value) && value.trim()
          ? value.trim()
          : bad(where, 'It has to be 1 to 24 letters, numbers, spaces or simple punctuation.'),
      choice: () =>
        rule.choices.includes(value)
          ? value
          : bad(where, `${text(value)} is not one of: ${rule.choices.join(', ')}.`),
      material: () =>
        typeof value === 'string' && Object.hasOwn(materials, value)
          ? value
          : bad(
              where,
              `There is no material called ${text(value)}. The materials are: ${Object.keys(materials).join(', ')}.`,
            ),
      part: () =>
        partNames.has(value) ? value : bad(where, `There is no part called ${text(value)}.`),
      list: () => {
        if (!Array.isArray(value) || !rule.length.includes(value.length))
          return bad(
            where,
            `It has to be a list of ${rule.length.join(' or ')} numbers, not ${text(value)}.`,
          )
        return numbers(value, rule, where) ? [...value] : undefined
      },
      points: () => {
        if (!Array.isArray(value) || value.length < rule.least || value.length > LIMITS.points)
          return bad(where, `It has to be a list of ${rule.least} to ${LIMITS.points} points.`)
        const odd = value.findIndex((p) => !Array.isArray(p) || !rule.sizes.includes(p.length))
        if (odd >= 0)
          return bad(
            `${where}, point ${odd + 1}`,
            `It has to be ${rule.sizes.join(' or ')} numbers, not ${text(value[odd])}.`,
          )
        return value.every((p, i) => numbers(p, rule, `${where}, point ${i + 1}`))
          ? value.map((p) => [...p])
          : undefined
      },
      outline: () => {
        if (typeof value === 'string')
          return OUTLINES.includes(value)
            ? value
            : bad(
                where,
                `${text(value)} is not one of: ${OUTLINES.join(', ')}. It can also be a list of points.`,
              )
        return read(value, points([2], 4, -1, 1), where)
      },
      when: () =>
        Array.isArray(value) && value.length && value.every((m) => MODES.includes(m))
          ? [...new Set(value)]
          : bad(where, `It has to be a list of any of: ${MODES.join(', ')}.`),
      lines: () => {
        if (!Array.isArray(value) || value.length > LIMITS.lines)
          return bad(
            where,
            `It has to be a list of up to ${LIMITS.lines} lines, each a list of points.`,
          )
        return value.map((l, i) => read(l, points([2], 2), `${where}, line ${i + 1}`))
      },
      marks: () => {
        if (!Array.isArray(value) || !value.length || value.length > 8)
          return bad(where, 'It has to be a list of 1 to 8 marks.')
        return value.map((m, i) =>
          read(
            m,
            group({
              colour: { is: 'colour' },
              at: list([3], -1.2, 2),
              size: list([3], 0.004, 1.5),
            }),
            `${where}, mark ${i + 1}`,
          ),
        )
      },
      group: () => {
        if (!plainObject(value))
          return bad(where, `It has to be a group of settings in { }, not ${text(value)}.`)
        extra(value, Object.keys(rule.fields), where)
        return Object.fromEntries(
          Object.entries(rule.fields).map(([key, r]) => [
            key,
            read(value[key], r, `${where}.${key}`),
          ]),
        )
      },
    }
    return is[rule.is]()
  }

  extra(raw, ['format', 'name', 'joints', 'materials', 'parts', 'face', 'laptop'], 'file')
  const out = { format: FORMAT, name: read(raw.name, { is: 'name' }, 'name') }
  out.joints = read(raw.joints, group(JOINT_SETTINGS), 'joints')

  if (!plainObject(raw.materials))
    return (bad('materials', 'It has to be a group of named materials.'), done())
  for (const [name, it] of Object.entries(raw.materials)) {
    const where = `material ${text(name)}`
    if (!/^[\w -]{1,40}$/.test(name) || name === '__proto__') {
      bad(where, 'Its name has to be 1 to 40 letters, numbers, spaces or hyphens.')
      continue
    }
    const m = read(it, group(MATERIAL_SETTINGS), where)
    if (!m) continue
    if (m.finish === 'fur') m.length ??= 0.022
    else if (m.finish === 'plush') m.length ??= 0.007
    else if (m.length !== undefined) bad(`${where}.length`, 'Only fur and plush have a length.')
    if (m.pattern && !['cloth', 'smooth'].includes(m.finish))
      bad(`${where}.pattern`, 'Only cloth and smooth can have a pattern.')
    materials[name] = m
  }
  out.materials = materials

  if (!Array.isArray(raw.parts) || !raw.parts.length)
    return (bad('parts', 'It has to be a list of parts.'), done())
  if (raw.parts.length > LIMITS.parts)
    return (
      bad('parts', `There can be up to ${LIMITS.parts}, and there are ${raw.parts.length}.`),
      done()
    )
  const seen = new Set()
  out.parts = raw.parts.map((it, i) => {
    const where = `part ${text(typeof it?.name === 'string' ? it.name : String(i + 1))}`
    if (!plainObject(it)) return bad(where, 'It has to be a group of settings in { }.')
    if (!Object.hasOwn(SHAPES, it.shape ?? ''))
      return bad(
        `${where}.shape`,
        `${text(it.shape)} is not one of: ${Object.keys(SHAPES).join(', ')}.`,
      )
    const fields = { ...COMMON, ...SHAPES[it.shape] }
    extra(it, Object.keys(fields), where)
    const p = Object.fromEntries(
      Object.entries(fields).map(([key, rule]) => [
        key,
        key === 'material' && NO_MATERIAL.includes(it.shape)
          ? read(it.material, { is: 'colour' }, `${where}.material`)
          : read(it[key], rule, `${where}.${key}`),
      ]),
    )
    if (seen.has(p.name)) bad(where, 'Two parts have this name. Give each its own.')
    seen.add(p.name)
    if (p.shape === 'wrap' && p.to - p.from < 0.01)
      bad(where, '"from" is the hem and has to be at least 0.01 lower than "to".')
    if (p.shape === 'text') {
      if (!it.snap || !it.at) bad(where, 'Text needs "snap", the part it is printed on, and "at".')
      if (it.mirror || it.turn || it.marks)
        bad(where, 'Text cannot have mirror, turn or marks. For text on both sides, use two parts.')
    }
    if (['wrap', 'collar', 'scarf'].includes(p.shape) && (it.at || it.turn || it.snap || it.mirror))
      bad(
        where,
        'A wrap, collar or scarf goes round the part it is over, so it cannot have at, turn, snap or mirror.',
      )
    if (
      p.mirror &&
      ['body', 'head', 'held'].includes(p.on) &&
      it.at === undefined &&
      !['tube', 'sweep'].includes(p.shape)
    )
      bad(where, 'To mirror it, give "at" with x to one side of the middle.')
    if (p.shape === 'turned' && p.outline) {
      if (p.outline.some(([r]) => r < 0))
        bad(`${where}.outline`, 'Each point is [radius, height], and a radius cannot be below 0.')
      if (p.outline.some(([, y], k) => k && y < p.outline[k - 1][1] - 1e-9) && !p.corners)
        bad(
          `${where}.outline`,
          'List the points from the bottom up. For a shape that turns back on itself, such as a cuff, set "corners" to true.',
        )
    }
    if (p.shape === 'sweep' && p.points?.some((q) => q.slice(3).some((r) => r < 0)))
      bad(`${where}.points`, 'Each point is [x, y, z, radius], and a radius cannot be below 0.')
    p.when ??= p.on === 'held' ? ['idle', 'walk'] : [...MODES]
    return p
  })
  const byName = new Map(out.parts.filter(Boolean).map((p) => [p.name, p]))
  // Whatever a part is measured from has to be made before it.
  const order = []
  const going = new Set()
  const visit = (p) => {
    if (order.includes(p)) return
    if (going.has(p))
      return bad(`part "${p.name}"`, 'It is measured from itself. Check "over" and "snap".')
    going.add(p)
    for (const key of ['over', 'snap']) if (p[key] && byName.has(p[key])) visit(byName.get(p[key]))
    order.push(p)
  }
  for (const p of byName.values()) visit(p)
  out.face = read(raw.face, group(FACE), 'face')
  out.laptop = read(
    raw.laptop ?? {},
    group({
      colour: { is: 'colour', fallback: '#7c90b0' },
      trim: { is: 'colour', fallback: '#ecdccf' },
    }),
    'laptop',
  )
  for (const joint of ['leftLeg', 'leftArm', 'rightLeg', 'rightArm']) {
    if (!out.parts.some((p) => p && (p.on === joint || (p.mirror && OTHER[p.on] === joint))))
      bad('parts', `Nothing is on "${joint}". Every character needs two arms and two legs.`)
  }
  if (problems.length) return done()
  out.order = order.map((p) => p.name)
  return { character: out, problems }
}
export const otherSide = (joint) => OTHER[joint] ?? joint
/** The file for a character that was read, without what was worked out from it. */
export const toFile = ({ order, ...rest }) => ({
  ...rest,
  parts: rest.parts.map(({ turn, mirror, ...part }) => ({
    ...part,
    // Some shapes cannot have these, even to say that there is none.
    ...(turn?.some(Boolean) && { turn }),
    ...(mirror && { mirror }),
  })),
})
export const COMMON_SETTINGS = Object.keys(COMMON)
