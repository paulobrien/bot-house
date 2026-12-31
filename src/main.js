import characterPrompt from './prompt.md?raw'
import roomsPrompt from './prompt-rooms.md?raw'
import { FORMAT, LIMITS, readCharacter, toFile } from './room/scene/character.js'
import { HOME_FORMAT, HOME_LIMITS, readHome, usualHome } from './room/scene/home.js'
import house from './room/scene/homes/house.json'
import { DECOR, DEFAULT_CHARACTER, makeRoom, timeOfDay } from './room/scene/room.js'
import { writeCharacter, writeHome } from './room/scene/write.js'

const $ = (id) => document.getElementById(id)
const still = matchMedia('(prefers-reduced-motion: reduce)')

// ---- What is kept in this browser ----
const KEY = 'muse-room'
const kept = {
  character: null,
  rooms: null,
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
  loo: ['A little privacy, please!'],
  bathe: ['Just a few more bubbles…'],
  play: ['One more go!'],
  book: ['Just one more chapter'],
  cuddle: ['Shh, somebody is asleep'],
  eat: ['Would you like some?'],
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
    // The whole house and a close-up cannot both be showing.
    viewed: (view) => keep({ view, ...(view.whole && { close: false }) }),
    zoom: true,
    home: kept.rooms,
    decor: kept,
    moved: () => {
      // It may start in another room, before there is anything to ask.
      if (!room) return
      where()
      things()
    },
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
  const { lamp, curtains, fire, things: here } = room.state()
  const thing = (name) => document.querySelector(`[data-thing="${name}"]`)
  press(thing('lamp'), lamp)
  press(thing('fire'), fire)
  press(thing('record'), kept.sound && kept.doing === 'dance')
  thing('curtains').textContent = curtains ? 'Open the curtains' : 'Close the curtains'
  for (const button of document.querySelectorAll('[data-thing]')) {
    const { thing } = button.dataset
    // A button that goes would take the place of whoever uses a keyboard with it.
    if (button === document.activeElement && thing !== 'character' && !here.includes(thing))
      $('room-shut').focus()
    button.hidden = thing !== 'character' && !here.includes(thing)
  }
  // These move, which nothing does while it is paused.
  for (const name of ['character', 'globe', 'cat', 'dog']) thing(name).disabled = kept.paused
}
/** The choice of rooms, if there is more than one. */
function where() {
  const { names, here } = room.rooms()
  $('where-set').hidden = $('whole').hidden = names.length < 2
  // Changing the list closes it, so that is only for other rooms.
  if (names.join('\n') !== [...$('where').options].map(({ value }) => value).join('\n'))
    $('where').replaceChildren(...names.map((name) => new Option(name, name)))
  $('where').value = here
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
  press($('whole'), room.state().whole)
  for (const button of document.querySelectorAll('[data-doing]')) {
    press(button, button.dataset.doing === kept.doing)
  }
  const name = kept.character?.name ?? DEFAULT_CHARACTER.name
  $('name').textContent = name
  $('view').setAttribute('aria-label', `A small room where ${name} lives`)
  $('reset').hidden = !kept.character
  $('own-rooms').hidden = $('rooms-reset').hidden = !kept.rooms
  for (const choice of document.querySelectorAll('[data-usual]'))
    choice.hidden = Boolean(kept.rooms)
  for (const select of document.querySelectorAll('[data-choice]')) {
    select.value = kept[select.dataset.choice]
  }
  room.furnish(kept.rooms)
  room.decorate(kept)
  room.setOutside({ season: kept.season })
  room.setTime(kept.time)
  room.ask(kept.doing)
  room.sound(kept.sound)
  room.closeUp(kept.close)
  room.play(!kept.paused)
  where()
  things()
}

// ---- Its character and rooms ----
/** Says how opening a file went, in the panel for a `character` or for `rooms`. */
function result(what, title, lines = []) {
  const box = what === 'rooms' ? 'rooms-' : ''
  $(`${box}result`).hidden = false
  $(`${box}result-title`).textContent = title
  $(`${box}result-list`).replaceChildren(
    ...lines.map((line) => Object.assign(document.createElement('li'), { textContent: line })),
  )
  $(`${box}copy-result`).hidden = lines.length === 0
}
let checker
/** Measures how it looks, which takes a few seconds, and then says what could be better. */
function measure(file) {
  checker?.terminate()
  checker = new Worker(new URL('./check-worker.js', import.meta.url), { type: 'module' })
  checker.onmessage = ({ data: { problems, warnings } }) => {
    const found = [...problems, ...warnings]
    if (found.length === 0) result('character', 'Everything looks right.')
    else
      result('character', `${file.name} is here. Your assistant could still improve this:`, found)
    checker.terminate()
  }
  checker.onerror = () => result('character', `${file.name} is here.`)
  checker.postMessage(file)
}
const PANELS = { character: 'panel', rooms: 'rooms-panel' }
const LONGEST = 4 * Math.max(LIMITS.bytes, HOME_LIMITS.bytes)
/**
 * Opens what somebody gave, which can be of either kind whichever panel is open. `what` is the kind
 * that they were asked for.
 */
function open(text, what) {
  let raw
  try {
    // One laid out to be read is longer than what counts.
    if (text.length > LONGEST) throw new Error('Too long')
    raw = JSON.parse(text)
  } catch (error) {
    if (text.trimStart().startsWith('{') && text.length <= LONGEST)
      return result(what, 'This needs fixing first:', [`It is not valid JSON. ${error.message}`])
    return result(
      what,
      `That is not a ${what} file. To make one, send your assistant the prompt above.`,
    )
  }
  const kind = raw?.format === HOME_FORMAT ? 'rooms' : raw?.format === FORMAT ? 'character' : what
  if (kind !== what) {
    $(PANELS[what]).close()
    $(PANELS[kind]).showModal()
  }
  if (kind === 'rooms') furnish(raw)
  else wear(raw)
}
function wear(raw) {
  const { character, problems } = readCharacter(raw)
  if (problems.length) return result('character', 'This needs fixing first:', problems)
  const file = toFile(character)
  const [trouble] = room.wear(file)
  if (trouble) return result('character', 'This character could not be drawn:', [trouble])
  keep({ character: file })
  $('paste').value = ''
  result('character', `${file.name} is here. Checking how it looks…`)
  measure(file)
}
function furnish(raw) {
  const { home, notes, problems } = readHome(raw)
  if (home) problems.push(...room.furnish(raw))
  if (problems.length) return result('rooms', 'This needs fixing first:', problems)
  keep({ rooms: raw })
  $('rooms-paste').value = ''
  const names = new Intl.ListFormat('en-GB').format(home.rooms.map(({ name }) => name))
  if (notes.length)
    result('rooms', `${names}: ready. Your assistant could still look at this:`, notes)
  else result('rooms', `${names}: ready.`)
}
async function openFile(file, what) {
  if (!file) return
  if (!$(PANELS[what]).open) $(PANELS[what]).showModal()
  open(file.size > LONGEST ? '' : await file.text(), what)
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
  $('whole').onclick = () => room.wholeHouse(!room.state().whole)
  $('close').onclick = () => keep({ close: !kept.close })
  $('time').onchange = () => keep({ time: $('time').value })
  for (const button of document.querySelectorAll('[data-doing]')) {
    button.onclick = () => keep({ doing: button.dataset.doing, paused: false })
  }
  $('character').onclick = () => $('panel').showModal()
  $('where').onchange = () => room.visit($('where').value)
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
    [$('rooms-panel'), $('rooms-shut')],
  ]) {
    shut.onclick = () => panel.close()
    panel.onclick = (event) => {
      if (event.target === panel) panel.close()
    }
  }
  for (const select of document.querySelectorAll('[data-choice]')) {
    select.onchange = () => keep({ [select.dataset.choice]: select.value })
  }
  $('rooms').onclick = () => {
    $('room-panel').close()
    $('rooms-panel').showModal()
  }
  let asked = 'character'
  $('file').onchange = async () => {
    await openFile($('file').files[0], asked)
    $('file').value = ''
  }
  addEventListener('dragover', (event) => event.preventDefault())
  addEventListener('drop', (event) => {
    event.preventDefault()
    void openFile(event.dataTransfer.files[0], $('rooms-panel').open ? 'rooms' : 'character')
  })
  for (const [what, box, prompt, page] of [
    ['character', '', characterPrompt, '/directions.md'],
    ['rooms', 'rooms-', roomsPrompt, '/rooms.md'],
  ]) {
    const withDirections = (text) => prompt.replace('{directions}', () => text).trim()
    $(`${box}open`).onclick = () => {
      asked = what
      $('file').click()
    }
    const paste = $(`${box}paste`)
    paste.oninput = () => {
      // Assistants often put it in a block of code.
      const file = paste.value
        .trim()
        .replace(/^```\w*\n?|```$/g, '')
        .trim()
      if (file.endsWith('}')) open(file, what)
    }
    $(`${box}copy`).onclick = () =>
      copy(
        $(`${box}copy`),
        withDirections(
          `The directions are here: ${location.origin}${page}\n\nRead all of them first. If you cannot open that page, tell me, and I will send them to you.`,
        ),
      )
    $(`${box}copy-all`).onclick = () =>
      copy(
        $(`${box}copy-all`),
        fetch(page).then(async (reply) => {
          if (!reply.ok) throw new Error('No directions')
          return withDirections(
            `The directions are at the end of this message. Read all of them first.`,
          ).concat('\n\n---\n\n', await reply.text())
        }),
      )
    $(`${box}copy-result`).onclick = () =>
      copy(
        $(`${box}copy-result`),
        [$(`${box}result-title`), ...$(`${box}result-list`).children]
          .map((line, index) => (index ? `- ${line.textContent}` : line.textContent))
          .join('\n'),
      )
  }
  $('rooms-try').onclick = () => furnish(house)
  $('rooms-save').onclick = () =>
    save(
      new Blob([writeHome(kept.rooms ?? usualHome(kept))], { type: 'application/json' }),
      'rooms.json',
    )
  $('rooms-photo').onclick = () => room.photo().toBlob((blob) => blob && save(blob, 'rooms.png'))
  // These two go once pressed, so the keyboard moves to the button beside them that stays.
  $('rooms-reset').onclick = () => {
    $('rooms-try').focus()
    keep({ rooms: null })
    result('rooms', 'The usual room is back.')
  }
  $('save').onclick = () =>
    save(
      new Blob([writeCharacter(kept.character ?? DEFAULT_CHARACTER)], { type: 'application/json' }),
      `${fileName()}.json`,
    )
  $('sheet').onclick = () =>
    room.picture().toBlob((blob) => blob && save(blob, `${fileName()}-pictures.png`))
  $('reset').onclick = () => {
    $('save').focus()
    checker?.terminate()
    room.wear(null)
    keep({ character: null })
    result('character', 'Jolly is back.')
  }

  // Something kept by an older or newer page may no longer be a choice.
  for (const [name, choices] of Object.entries(DECOR)) {
    if (!choices.includes(kept[name])) kept[name] = choices[0]
  }
  if (kept.rooms && room.furnish(kept.rooms).length) kept.rooms = null
  if (kept.character && room.wear(kept.character).length) kept.character = null
  show()
  setInterval(light, 15_000)
}
