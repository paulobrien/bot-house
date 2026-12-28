import { SHAPES } from './scene/character.js'
import fox from './scene/characters/fox.json' with { type: 'json' }
import robin from './scene/characters/robin.json' with { type: 'json' }
import jolly from './scene/characters/jolly.json' with { type: 'json' }
import { writeCharacter } from './scene/write.js'

const KINDS = {
  flag: 'true or false',
  part: 'the name of a part',
  material: 'the name of a material',
  outline: 'a name or at least 4 points',
  words: '1 to 24 letters, numbers or simple punctuation',
}
function range(rule) {
  switch (rule.is) {
    case 'group':
      return `{ ${Object.entries(rule.fields)
        .map(([name, field]) => `${name}: ${range(field)}`)
        .join(', ')} }`
    case 'number':
      return `${rule.min} to ${rule.max}`
    case 'list':
      return `${rule.length.join(' or ')} numbers, ${rule.min} to ${rule.max}`
    case 'points':
      return `at least ${rule.least} points of ${rule.sizes.join(' or ')} numbers`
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
const limits = () =>
  Object.entries(SHAPES)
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
    `## Every setting of every shape\n\n| Shape | Setting | What it can be |\n|---|---|---|\n${limits()}\n`,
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
