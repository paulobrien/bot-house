import prompt from './prompt.md?raw'
import { LIMITS, readCharacter, toFile } from './room/scene/character.js'
import { DECOR, DEFAULT_CHARACTER, makeRoom, timeOfDay } from './room/scene/room.js'
import { writeCharacter } from './room/scene/write.js'

const $ = (id) => document.getElementById(id)
const still = matchMedia('(prefers-reduced-motion: reduce)')

// ---- What is kept in this browser ----
const KEY = 'muse-room'
const kept = {
  character: null,
  time: 'clock',
  doing: 'routine',
  sound: false,
  close: false,
  paused: still.matches,
  view: null,
  walls: 'sage',
  rug: 'rings',
  poster: 'sunset',
  pet: 'cat',
  season: 'now',
}
try {
  Object.assign(kept, JSON.parse(localStorage.getItem(KEY)))
} catch {
  // It starts again as new.
}
function keep(changes) {
  Object.assign(kept, changes)
  try {
    localStorage.setItem(KEY, JSON.stringify(kept))
  } catch {
    // Private windows may not keep it.
  }
  show()
}

const message = (text) => {
  $('message').textContent = text
  $('message').hidden = !text
}

// ---- The room ----
const SAYINGS = {
  hello: ['Hello!', 'Lovely to see you', 'Ooh, that tickles', 'Shall we dance?'],
  work: ['Nearly finished this bit'],
  sleep: ['Five more minutes…'],
  busy: ['Nearly finished this bit'],
  note: ['This is for you'],
  cheer: ['Hooray!'],
}
const clock = () => {
  const now = new Date()
  return { hours: now.getHours(), minutes: now.getMinutes(), month: now.getMonth() + 1 }
}
let said = 0
let room
try {
  room = makeRoom($('view'), {
    clock,
    bubble: $('bubble'),
    words: (what) => SAYINGS[what][said++ % SAYINGS[what].length],
    view: kept.view,
    viewed: (view) => keep({ view }),
    zoom: true,
    pressed: (thing) => {
      if (thing !== 'record') return
      // The record player starts the music and a dance, and stops both.
      const on = !(kept.sound && kept.doing === 'dance')
      keep({ sound: on, doing: on ? 'dance' : 'routine', ...(on && { paused: false }) })
    },
    drawn: () => ($('loading').hidden = true),
    lost: () => message('The room stopped being drawn. Load the page again to bring it back.'),
  })
} catch (error) {
  console.error(error)
  $('loading').hidden = true
  message('This browser cannot show 3D, which the room needs.')
}

/** The buttons for things in the room, which can also change by themselves or with a click. */
function things() {
  const { lamp, curtains } = room.state()
  const thing = (name) => document.querySelector(`[data-thing="${name}"]`)
  press(thing('lamp'), lamp)
  press(thing('record'), kept.sound && kept.doing === 'dance')
  thing('curtains').textContent = curtains ? 'Open the curtains' : 'Close the curtains'
  thing('cat').hidden = kept.pet === 'none'
  // These move, which nothing does while it is paused.
  for (const name of ['character', 'globe', 'cat']) thing(name).disabled = kept.paused
}
const press = (button, on) => button.setAttribute('aria-pressed', String(on))
function light() {
  const time = kept.time === 'clock' ? timeOfDay(clock().hours) : kept.time
  document.body.dataset.time = time
  document.documentElement.classList.toggle('dark', time === 'night')
}
/** Makes the page and the room match what is kept. */
function show() {
  light()
  $('play').textContent = kept.paused ? 'Play' : 'Pause'
  $('time').value = kept.time
  press($('sound'), kept.sound)
  press($('close'), kept.close)
  for (const button of document.querySelectorAll('[data-doing]')) {
    press(button, button.dataset.doing === kept.doing)
  }
  const name = kept.character?.name ?? DEFAULT_CHARACTER.name
  $('name').textContent = name
  $('view').setAttribute('aria-label', `A small room where ${name} lives`)
  $('reset').hidden = !kept.character
  for (const select of document.querySelectorAll('[data-choice]')) {
    select.value = kept[select.dataset.choice]
  }
  room.decorate(kept)
  room.setOutside({ season: kept.season })
  room.setTime(kept.time)
  room.ask(kept.doing)
  room.sound(kept.sound)
  room.closeUp(kept.close)
  room.play(!kept.paused)
  things()
}

// ---- Its character ----
function result(title, lines = []) {
  $('result').hidden = false
  $('result-title').textContent = title
  $('result-list').replaceChildren(
    ...lines.map((line) => Object.assign(document.createElement('li'), { textContent: line })),
  )
  $('copy-result').hidden = lines.length === 0
}
let checker
/** Measures how it looks, which takes a few seconds, and then says what could be better. */
function measure(file) {
  checker?.terminate()
  checker = new Worker(new URL('./check-worker.js', import.meta.url), { type: 'module' })
  checker.onmessage = ({ data: { problems, warnings } }) => {
    const found = [...problems, ...warnings]
    if (found.length === 0) result('Everything looks right.')
    else result(`${file.name} is here. Your assistant could still improve this:`, found)
    checker.terminate()
  }
  checker.onerror = () => result(`${file.name} is here.`)
  checker.postMessage(file)
}
function wear(text) {
  let raw
  try {
    // One laid out to be read is longer than what counts.
    if (text.length > LIMITS.bytes * 4) throw new Error('Too long')
    raw = JSON.parse(text)
  } catch (error) {
    if (text.trimStart().startsWith('{') && text.length < LIMITS.bytes * 4) {
      return result('This needs fixing first:', [`It is not valid JSON. ${error.message}`])
    }
    return result(
      'That is not a character file. To make one from a picture, send your assistant the prompt above.',
    )
  }
  const { character, problems } = readCharacter(raw)
  if (problems.length) return result('This needs fixing first:', problems)
  const file = toFile(character)
  const [trouble] = room.wear(file)
  if (trouble) return result('This character could not be drawn:', [trouble])
  keep({ character: file })
  $('paste').value = ''
  result(`${file.name} is here. Checking how it looks…`)
  measure(file)
}
async function openFile(file) {
  if (!file) return
  if (!$('panel').open) $('panel').showModal()
  wear(file.size > LIMITS.bytes * 4 ? '' : await file.text())
}

function save(blob, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
const fileName = () =>
  $('name')
    .textContent.toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'character'

async function copy(button, text) {
  const label = button.textContent
  try {
    await navigator.clipboard.writeText(await text)
    button.textContent = 'Copied'
  } catch {
    button.textContent = 'Could not copy'
  }
  setTimeout(() => (button.textContent = label), 2000)
}
const withDirections = (text) => prompt.replace('{directions}', () => text).trim()

// ---- The buttons ----
if (room) {
  // For trying things from the console while developing.
  if (import.meta.env.DEV) window.room = room
  $('tools').hidden = false
  $('view').tabIndex = 0
  // The room is fitted into what the buttons leave free.
  new ResizeObserver(() => {
    const free = innerHeight - $('tools').getBoundingClientRect().top
    document.body.style.setProperty('--room-tools', `${free}px`)
  }).observe($('tools'))

  $('play').onclick = () => keep({ paused: !kept.paused })
  $('sound').onclick = () => keep({ sound: !kept.sound })
  $('close').onclick = () => keep({ close: !kept.close })
  $('time').onchange = () => keep({ time: $('time').value })
  for (const button of document.querySelectorAll('[data-doing]')) {
    button.onclick = () => keep({ doing: button.dataset.doing, paused: false })
  }
  $('character').onclick = () => $('panel').showModal()
  $('room').onclick = () => {
    things()
    $('room-panel').showModal()
  }
  for (const button of document.querySelectorAll('[data-thing]')) {
    button.onclick = () => {
      room.touch(button.dataset.thing)
      things()
    }
  }
  for (const [panel, shut] of [
    [$('panel'), $('shut')],
    [$('room-panel'), $('room-shut')],
  ]) {
    shut.onclick = () => panel.close()
    panel.onclick = (event) => {
      if (event.target === panel) panel.close()
    }
  }
  for (const select of document.querySelectorAll('[data-choice]')) {
    select.onchange = () => keep({ [select.dataset.choice]: select.value })
  }
  $('open').onclick = () => $('file').click()
  $('file').onchange = async () => {
    await openFile($('file').files[0])
    $('file').value = ''
  }
  $('paste').oninput = () => {
    const text = $('paste').value.trim()
    // Assistants often put it in a block of code.
    const file = text.replace(/^```\w*\n?|```$/g, '').trim()
    if (file.endsWith('}')) wear(file)
  }
  addEventListener('dragover', (event) => event.preventDefault())
  addEventListener('drop', (event) => {
    event.preventDefault()
    void openFile(event.dataTransfer.files[0])
  })
  $('copy').onclick = () =>
    copy(
      $('copy'),
      withDirections(
        `The directions are here: ${location.origin}/directions.md\n\nRead all of them first. If you cannot open that page, tell me, and I will send them to you.`,
      ),
    )
  $('copy-all').onclick = () =>
    copy(
      $('copy-all'),
      fetch('/directions.md').then(async (reply) => {
        if (!reply.ok) throw new Error('No directions')
        return withDirections(
          `The directions are at the end of this message. Read all of them first.`,
        ).concat('\n\n---\n\n', await reply.text())
      }),
    )
  $('copy-result').onclick = () =>
    copy(
      $('copy-result'),
      [$('result-title'), ...$('result-list').children]
        .map((line, index) => (index ? `- ${line.textContent}` : line.textContent))
        .join('\n'),
    )
  $('save').onclick = () =>
    save(
      new Blob([writeCharacter(kept.character ?? DEFAULT_CHARACTER)], { type: 'application/json' }),
      `${fileName()}.json`,
    )
  $('sheet').onclick = () =>
    room.picture().toBlob((blob) => blob && save(blob, `${fileName()}-pictures.png`))
  $('reset').onclick = () => {
    checker?.terminate()
    room.wear(null)
    keep({ character: null })
    result('Jolly is back.')
  }

  // Something kept by an older or newer page may no longer be a choice.
  for (const [name, choices] of Object.entries(DECOR)) {
    if (!choices.includes(kept[name])) kept[name] = choices[0]
  }
  if (kept.character && room.wear(kept.character).length) kept.character = null
  show()
  setInterval(light, 15_000)
}
