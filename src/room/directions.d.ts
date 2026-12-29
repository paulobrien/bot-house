interface Place {
  /** How to check the file there. */
  check: string
  /** How to see what it looks like there. */
  compare: string
  text: string
}
/** How to make a character file. `check` and `compare` finish the steps with how to do them there. */
export function directions(place: Place): string
/** How to make a rooms file, from photos or not. */
export function roomDirections(place: Place): string
