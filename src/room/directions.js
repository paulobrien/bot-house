import { FACE, JOINT_SETTINGS, LIMITS, MATERIAL_SETTINGS, SHAPES } from './scene/character.js'
import fox from './scene/characters/fox.json' with { type: 'json' }
import robin from './scene/characters/robin.json' with { type: 'json' }
import jolly from './scene/characters/jolly.json' with { type: 'json' }
import { writeCharacter } from './scene/write.js'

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
        .map(([name, field]) => `${name}: ${range(field)}${need(field)}`)
        .join(', ')} }`
    case 'number':
      return `${rule.min} to ${rule.max}`
    case 'list':
      return `${rule.length.join(' or ')} numbers, ${rule.min} to ${rule.max}`
    case 'points':
      return `${rule.least} to ${LIMITS.points} points of ${rule.sizes.join(' or ')} numbers, ${rule.min} to ${rule.max}`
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
