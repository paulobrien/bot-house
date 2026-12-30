// A small tune made by the browser, so there is no recording to load or license.
const BPM = 96
const EACH = 60 / BPM
/** How long it takes to fade out. */
const FADE_MS = 400
// Browsers allow few of these, so every room on a page shares one.
let context
/** The rooms that can be heard. */
const heard = new Set()

const chords = [
  [57, 60, 64, 67],
  [62, 65, 69, 72],
  [55, 59, 62, 65],
  [60, 64, 67, 71],
]
const tune = [
  76,
  null,
  79,
  76,
  null,
  74,
  72,
  null,
  74,
  null,
  77,
  76,
  null,
  72,
  69,
  null,
  74,
  null,
  74,
  71,
  null,
  67,
  71,
  null,
  72,
  74,
  76,
  null,
  79,
  null,
  76,
  null,
]
const pitch = (n) => 440 * 2 ** ((n - 69) / 12)

function note(out, n, at, long, loud, type = 'triangle', cut = 1800) {
  const [o, g, f] = [context.createOscillator(), context.createGain(), context.createBiquadFilter()]
  o.type = type
  o.frequency.value = pitch(n)
  f.type = 'lowpass'
  f.frequency.value = cut
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(loud, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + long)
  o.connect(f).connect(g).connect(out)
  o.start(at)
  o.stop(at + long + 0.05)
}
function thump(out, at) {
  const [o, g] = [context.createOscillator(), context.createGain()]
  o.frequency.setValueAtTime(125, at)
  o.frequency.exponentialRampToValueAtTime(44, at + 0.13)
  g.gain.setValueAtTime(0.55, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + 0.3)
}
let hiss
function brush(out, at, loud, long) {
  if (!hiss) {
    hiss = context.createBuffer(1, context.sampleRate * 0.3, context.sampleRate)
    const d = hiss.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const [s, g, f] = [
    context.createBufferSource(),
    context.createGain(),
    context.createBiquadFilter(),
  ]
  s.buffer = hiss
  f.type = 'highpass'
  f.frequency.value = long > 0.1 ? 1700 : 6500
  g.gain.setValueAtTime(loud, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + long)
  s.connect(f).connect(g).connect(out)
  s.start(at)
  s.stop(at + long)
}
/** One half beat, written a moment before it is heard. */
function step(out, i, at) {
  const bar = Math.floor(i / 8) % 4
  const swing = i % 2 ? EACH * 0.08 : 0
  if (i % 8 === 0) for (const n of chords[bar]) note(out, n, at, EACH * 3.6, 0.045, 'triangle', 900)
  if (i % 4 === 0) thump(out, at)
  if (i % 4 === 2) brush(out, at, 0.13, 0.16)
  brush(out, at + swing, i % 2 ? 0.035 : 0.055, 0.045)
  if (i % 8 === 0 || i % 8 === 5) note(out, chords[bar][0] - 24, at, EACH * 0.9, 0.2, 'sine', 500)
  const n = tune[i % 32]
  if (n && Math.floor(i / 32) % 2 === 0)
    note(out, n, at + swing, EACH * 0.95, 0.085, 'triangle', 2600)
}

/**
 * The music in one room. Without sound, only the beat is kept, so that nothing asks the browser for
 * audio before someone wants it.
 */
export function makeMusic() {
  let out
  let timer
  let began = 0
  let next = 0
  let from = null
  const music = {
    /** `now` is in seconds, by the clock that `beat` is asked with. */
    start(loud, now) {
      // The tune that is playing goes on, however often it is asked for.
      if (from !== null && Boolean(loud) === (timer !== undefined)) return
      music.stop()
      from = now
      if (!loud) return
      context ??= new AudioContext()
      heard.add(music)
      // Its own, so that notes left from before stay quiet.
      const mine = (out = context.createGain())
      out.connect(context.destination)
      out.gain.setValueAtTime(0.7, context.currentTime)
      void context.resume()
      began = context.currentTime + 0.08
      next = 0
      const half = EACH * 0.5
      timer = setInterval(() => {
        // A page that was held up goes on from here, and does not play what it missed all at once.
        next = Math.max(next, Math.ceil((context.currentTime - began) / half))
        for (; began + next * half < context.currentTime + 0.25; next++)
          step(mine, next, began + next * half)
      }, 60)
    },
    stop() {
      clearInterval(timer)
      timer = undefined
      from = null
      if (!out) return
      const old = out
      out = undefined
      heard.delete(music)
      old.gain.setTargetAtTime(0, context.currentTime, 0.05)
      setTimeout(() => {
        old.disconnect()
        // Even silence uses the battery.
        if (heard.size === 0) void context.suspend()
      }, FADE_MS)
    },
    /** How many beats in, so that the dance and the tune agree. */
    beat(now) {
      if (from === null) return 0
      const passed =
        timer !== undefined && context.state === 'running'
          ? context.currentTime - began - (context.outputLatency || 0)
          : now - from
      return Math.max(0, passed / EACH)
    },
  }
  return music
}
