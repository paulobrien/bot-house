import { FACE, JOINT_SETTINGS, LIMITS, MATERIAL_SETTINGS, SHAPES } from './scene/character.js'
import fox from './scene/characters/fox.json' with { type: 'json' }
import robin from './scene/characters/robin.json' with { type: 'json' }
import jolly from './scene/characters/jolly.json' with { type: 'json' }
import { HOME_LIMITS } from './scene/home.js'
import twoRooms from './scene/homes/two-rooms.json' with { type: 'json' }
import { KINDS as THINGS, PAPERS, hasColour, hasWood } from './scene/things.js'
import { writeCharacter, writeHome } from './scene/write.js'

const KINDS = {
  flag: 'true or false',
  part: 'the name of a part',
  material: 'the name of a material',
  outline: `a name or 4 to ${LIMITS.points} points of 2 numbers`,
  words: '1 to 24 letters, numbers or simple punctuation',
  colour: 'a colour such as "#6c80a0"',
  lines: `up to ${LIMITS.lines} lines, each 2 to ${LIMITS.points} points of 2 numbers`,
}
function range(rule) {
  switch (rule.is) {
    case 'group':
      return `{ ${Object.entries(rule.fields)
        .filter(([, { unused }]) => !unused)
        .map(([name, field]) => `${name}: ${range(field)}${need(field)}`)
        .join(', ')} }`
    case 'number':
      return `${rule.min} to ${rule.max}`
    case 'list':
      return `${rule.length.join(' or ')} numbers, ${rule.min} to ${rule.max}`
    case 'points':
      return `${rule.least} to ${LIMITS.points} points of ${rule.sizes.join(' or ')} numbers, ${rule.min} to ${rule.max}${rule.radius ? ', and no radius below 0' : ''}`
    case 'choice':
      return rule.choices.map((choice) => `"${choice}"`).join(' or ')
    default:
      return KINDS[rule.is]
  }
}
const need = ({ fallback, optional }) =>
  fallback !== undefined
    ? `, usually ${JSON.stringify(fallback)}`
    : optional
      ? ', optional'
      : ', **needed**'

/** Every number and its limits, taken from the checks, so that it is always right. */
const limits = (groups) =>
  Object.entries(groups)
    .flatMap(([shape, fields]) =>
      Object.entries(fields).map(
        ([name, rule]) => `| \`${shape}\` | \`${name}\` | ${range(rule)}${need(rule)} |`,
      ),
    )
    .join('\n')

const example = (title, note, file) =>
  `## Example: ${title}\n\n${note}\n\n\`\`\`json\n${writeCharacter(file)}\`\`\`\n`

export const directions = ({ check, compare, text }) =>
  [
    text
      .trimEnd()
      .replaceAll('\r\n', '\n')
      .replace('{check}', () => check)
      .replace('{compare}', () => compare),
    `## Every setting and its limits

A file can have up to ${LIMITS.bytes / 1000} KB and ${LIMITS.parts} parts, and ${LIMITS.triangles / 1_000_000} million triangles in all. The checker says how many there are. Fur has the most.

| Group | Setting | What it can be |
|---|---|---|
${limits({ joints: JOINT_SETTINGS, 'each material': MATERIAL_SETTINGS, face: FACE })}

| Shape | Setting | What it can be |
|---|---|---|
${limits(SHAPES)}
`,
    example(
      'one round shape, no clothes',
      'No separate head, so there is no `neck`, and the face is on the body.',
      jolly,
    ),
    example(
      'an animal in clothes',
      'A separate head with ears, a muzzle and glasses. A raincoat with buttons and pockets, trousers, boots, a scarf and a tail.',
      fox,
    ),
    example(
      'a person',
      'Robin has a head with a jaw, a neck, hair in locks, a shirt under a jumper, trousers, trainers and a watch.',
      robin,
    ),
  ].join('\n\n')

const ABOUT = {
  cabinet: 'a long low cabinet',
  desk: 'it comes with its own chair, so do not add one',
  lights: 'string lights along a wall',
  pendant: 'a lamp hung from the ceiling, with `at` on the floor below it',
  lamp: 'a floor lamp',
  kettle: 'with two mugs',
  cooker: 'with a pan on it',
  books: 'a small pile',
  'bunk-bed': 'it sleeps in the lower one',
  bath: 'with its taps at the left end',
  shower: 'a glass one that stands on the floor',
  basin: 'on a foot, or on a cupboard if it is wider than 0.7',
  stairs: 'see below',
  'side-table': 'with a mug and a book on it',
  shelf: 'with jars on it, unless you put something there',
  cupboard: 'a wall cupboard',
  dog: 'lying down',
  cat: 'asleep',
  door: 'see below',
}
const DOES = {
  desk: 'work here, or play a game',
  work: 'work here',
  nap: 'nap or read here',
  sleep: 'sleep here',
  read: 'read',
  water: 'water it, if it is 0.8 or higher',
  sip: 'have a drink',
  cook: 'cook',
  stroke: 'stroke it',
  loo: 'use it, with its modesty blurred out',
  bathe: 'have a bubble bath',
  wash: 'wash its hands and brush its teeth',
}
/** Every kind of thing with its sizes, taken from the checks. */
const things = Object.entries(THINGS)
  .filter(([, { own }]) => !own)
  .map(([name, { size, can = {}, wall, small, hangs, uses, top }]) => {
    const sizes = ['wide', 'deep', 'high'].map(
      (side, i) => `${side} ${size[i]}${can[side] ? ` (${can[side].join(' to ')})` : ''}`,
    )
    return [
      `- \`${name}\`${ABOUT[name] ? `, ${ABOUT[name]}` : ''}: ${sizes.join(', ')}.`,
      wall && 'On a wall.',
      small && `On the floor${hangs ? ', on something or on a wall' : ' or on something'}.`,
      top && 'Things can stand on it.',
      uses && `It can ${uses.map((use) => DOES[use]).join(' and ')}.`,
    ]
      .filter(Boolean)
      .join(' ')
  })
  .join('\n')
const named = (has) =>
  Object.keys(THINGS)
    .filter((name) => !THINGS[name].own && has(name))
    .map((name) => `\`${name}\``)
    .join(', ')

export const roomDirections = ({ check, compare, text }) =>
  [
    text
      .trimEnd()
      .replaceAll('\r\n', '\n')
      .replace('{things}', () => things)
      .replace('{no colour}', () => named((name) => !hasColour(name)))
      .replace('{wood}', () => named(hasWood))
      .replace('{papers}', () => PAPERS.map((name) => `\`${name}\``).join(', '))
      .replace('{check}', () => check)
      .replace('{compare}', () => compare),
    `## Limits

A file can have up to ${HOME_LIMITS.bytes / 1000} KB and ${HOME_LIMITS.rooms} rooms. A room can have ${HOME_LIMITS.things} things, and its \`made\` things ${HOME_LIMITS.partsInRoom} shapes in all. Names can have up to 40 letters.`,
    `## Example: a study and a kitchen

\`\`\`json
${writeHome(twoRooms)}\`\`\``,
  ].join('\n\n') + '\n'
