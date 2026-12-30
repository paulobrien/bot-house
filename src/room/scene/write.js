const line = (v) =>
  JSON.stringify(v)
    // Texts are matched whole, so that nothing changes inside them.
    .replace(/"(?:[^"\\]|\\.)*"(:?)|,(?=")/g, (it, colon) => (it === ',' || colon ? `${it} ` : it))
    .replace(/^\{/, '{ ')
    .replace(/\}$/, ' }')

/** Writes a character file with one part on each line, so that it is short and easy to compare. */
export function writeCharacter(c) {
  const block = (rows, [open, close]) =>
    `${open}\n${rows.map((r) => `    ${r}`).join(',\n')}\n  ${close}`
  const rows = Object.entries(c).map(([key, value]) => {
    if (key === 'parts') return `"parts": ${block(value.map(line), '[]')}`
    if (['materials', 'face'].includes(key))
      return `"${key}": ${block(
        Object.entries(value).map(
          ([k, v]) =>
            `${JSON.stringify(k)}: ${v && typeof v === 'object' ? line(v) : JSON.stringify(v)}`,
        ),
        '{}',
      )}`
    return `${JSON.stringify(key)}: ${typeof value === 'object' ? line(value) : JSON.stringify(value)}`
  })
  return `{\n${rows.map((r) => `  ${r}`).join(',\n')}\n}\n`
}

/** Writes a rooms file with one thing on each line. */
export const writeHome = ({ format, rooms }) =>
  `{\n  "format": ${JSON.stringify(format)},\n  "rooms": [\n${rooms
    .map(({ things, ...room }) => {
      const rows = Object.entries(room).map(([k, v]) => `      ${JSON.stringify(k)}: ${line(v)}`)
      const list = things.map((thing) => `        ${line(thing)}`).join(',\n')
      return `    {\n${rows.join(',\n')},\n      "things": [\n${list}\n      ]\n    }`
    })
    .join(',\n')}\n  ]\n}\n`
