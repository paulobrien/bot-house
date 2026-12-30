/** What the two checkers for the command line have in common. */
import { readFileSync } from 'node:fs'

// A file can have anything in its names, such as codes that change what a terminal shows.
export const clean = (line) =>
  line.replace(
    /[\p{Cc}\p{Cf}]/gu,
    (letter) => `\\u${letter.codePointAt(0).toString(16).padStart(4, '0')}`,
  )

/** The file that the command was given. It stops if there is none, or it is not JSON. */
export function readGiven(command) {
  const [, , path] = process.argv
  try {
    return JSON.parse(
      // Some editors for Windows start a file with a mark.
      readFileSync(path, 'utf8').replace(/^\uFEFF/, ''),
    )
  } catch (error) {
    console.log(
      path
        ? `NOT READY\nfile: It is not valid JSON. ${clean(error.message)}`
        : `Use: node ${command} file.json`,
    )
    process.exit(1)
  }
}

export const list = (title, lines) => {
  if (lines.length)
    console.log(`${title}:\n${lines.map((line) => `  ${clean(line)}`).join('\n')}\n`)
}
