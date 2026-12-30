import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

/** Only what the music uses of the browser's. */
const param = () => ({
  setValueAtTime() {},
  linearRampToValueAtTime() {},
  exponentialRampToValueAtTime() {},
  setTargetAtTime(value) {
    this.value = value
  },
})
let made = 0
let notes = 0
let audio
const node = () => ({
  gain: param(),
  frequency: param(),
  connect: (next) => next,
  disconnect() {},
  start: () => notes++,
  stop() {},
})
globalThis.AudioContext = class {
  currentTime = 0
  state = 'suspended'
  sampleRate = 100
  constructor() {
    made++
    audio = this
  }
  createGain = node
  createOscillator = node
  createBiquadFilter = node
  createBufferSource = node
  createBuffer = () => ({ getChannelData: () => new Float32Array(30) })
  resume = async () => void (this.state = 'running')
  suspend = async () => void (this.state = 'suspended')
}
const { makeMusic } = await import('../src/room/scene/music.js')

test('music stops one room at a time, and rests when no room can be heard', () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] })
  const [a, b] = [makeMusic(), makeMusic()]
  a.start(false, 0)
  assert.equal(made, 0, 'it asks for sound before anyone wants it')
  a.start(true, 0)
  b.start(true, 0)
  assert.equal(made, 1)
  mock.timers.tick(60)
  assert.ok(notes > 0)

  b.stop()
  mock.timers.tick(1000)
  assert.equal(audio.state, 'running', 'one room stopped the other')

  // The page was held up for a minute.
  const before = notes
  audio.currentTime = 60
  mock.timers.tick(60)
  assert.ok(notes - before < 20, `${notes - before} at once`)

  a.stop()
  a.stop()
  assert.equal(a.beat(5), 0)
  mock.timers.tick(1000)
  assert.equal(audio.state, 'suspended')
  a.start(true, 0)
  assert.equal(audio.state, 'running')
  a.stop()
  mock.timers.reset()
})

test('asking again for the music that is playing does not start it again', () => {
  const music = makeMusic()
  music.start(true, 0)
  audio.currentTime += 5
  const before = music.beat(5)
  assert.ok(before > 1)
  music.start(true, 5)
  assert.equal(music.beat(5), before)
  music.stop()
  music.start(false, 10)
  music.start(false, 15)
  assert.ok(music.beat(15) > 1, 'a silent dance lost its place')
  music.stop()
})
