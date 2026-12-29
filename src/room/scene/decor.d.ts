/** What can be chosen for the room, each starting with the first. */
export const DECOR: {
  walls: ('sage' | 'clay' | 'sky' | 'cream' | 'plum')[]
  rug: ('rings' | 'stripes' | 'checks' | 'stars')[]
  poster: ('sunset' | 'mountains' | 'moon' | 'flowers')[]
  pet: ('cat' | 'dog' | 'none')[]
}
export type Decor = { [Name in keyof typeof DECOR]: (typeof DECOR)[Name][number] }
