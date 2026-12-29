export const HOME_LIMITS: { bytes: number; rooms: number; things: number }
/** Checks a rooms file: how it is written, that everything fits, and that it can all be reached. */
export function readHome(file: unknown): {
  home: { rooms: { name: string }[] } | null
  problems: string[]
  notes: string[]
}
