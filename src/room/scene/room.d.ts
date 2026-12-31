import type { Decor } from './decor.js'

export { DECOR, type Decor } from './decor.js'
export type TimeOfDay = 'day' | 'evening' | 'night'
export type Doing = 'routine' | 'work' | 'sleep' | 'dance'
export type Saying =
  | 'hello'
  | 'work'
  | 'sleep'
  | 'busy'
  | 'note'
  | 'cheer'
  | 'loo'
  | 'bathe'
  | 'play'
  | 'book'
  | 'eat'
  | 'cuddle'
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export type Weather = 'clear' | 'cloud' | 'rain' | 'snow' | 'fog' | 'storm'

export type Thing =
  | 'character'
  | 'lamp'
  | 'curtains'
  | 'record'
  | 'globe'
  | 'cat'
  | 'dog'
  | 'fire'
  | 'toilet'
  | 'bath'
  | 'board'
  | 'note'

export interface Room {
  play(on: boolean): void
  setTime(time: 'clock' | TimeOfDay): void
  ask(doing: Doing): void
  sound(on: boolean): void
  closeUp(on: boolean): void
  /** Shows every room at once, with the floors above each other. Not for a home with one room. */
  wholeHouse(on: boolean): void
  /** The season is by the month, and the weather by the season, unless they are given. */
  setOutside(sky: { season?: Season; weather?: Weather | null; south?: boolean }): void
  /** Only for the usual room. */
  decorate(choices: Partial<Decor>): void
  /** Changes the rooms for those in a file, or for the usual one. Returns what is wrong, if anything. */
  furnish(file: unknown): string[]
  /** The names of the rooms, and which is showing. */
  rooms(): { names: string[]; here: string }
  /** Has it go to a room. */
  visit(name: string): void
  /** Puts these on the noticeboard, which holds 8. Null is for one with nothing to read. */
  pinUp(texts: string[] | null): void
  /** Whether its assistant is doing something, which it does at the desk. Null is for not knowing. */
  setBusy(on: boolean | null): void
  /** Whether there is a note to hold up. */
  setNote(on: boolean): void
  /** Something good has happened. */
  cheer(): void
  /** The same as clicking it, for those who cannot. */
  touch(thing: Thing): void
  /**
   * Whether the lamp is on, the curtains closed and a fire lit, what there is to touch, and if it is
   * all showing.
   */
  state(): { lamp: boolean; curtains: boolean; fire: boolean; things: Thing[]; whole: boolean }
  /** Returns what is wrong with the file, if anything. */
  wear(file: unknown): string[]
  /** The character from every side. */
  picture(): HTMLCanvasElement
  /** Every room, by day. */
  photo(): HTMLCanvasElement
  dispose(): void
}

/** Where the room is seen from, and what has been moved in it. */
export interface View {
  round: number
  up: number
  near: number
  curtains?: boolean
  /** The whole house is showing. */
  whole?: boolean
}

export const DEFAULT_CHARACTER: unknown
export function timeOfDay(hours: number): TimeOfDay

/**
 * Throws if the browser cannot show 3D. If `holder` can have the keyboard, the arrow keys turn the
 * room and Home puts it back.
 */
export function makeRoom(
  holder: HTMLElement,
  options: {
    clock: () => { hours: number; minutes: number; month?: number }
    bubble: HTMLElement
    words: (what: Saying) => string
    drawn?: () => void
    lost: () => void
    view?: View | null
    viewed?: (view: View) => void
    /** Someone has touched one of these. The room sees to the others itself. */
    pressed?: (thing: 'record' | 'board' | 'note') => void
    zoom?: boolean
    /** What it starts with, so that it is not built twice. See `decorate` and `furnish`. */
    decor?: Partial<Decor>
    home?: unknown
    /** It has gone to another room. */
    moved?: (room: string) => void
  },
): Room
