import * as THREE from 'three'

// Every texture is drawn here, so the room loads no pictures.
let seed = 7
export const random = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/** The pictures that are still to be painted, while `later` runs. */
let waiting = null
/** Runs something that makes pictures, and gives what it returns and how to paint each of them. */
export function later(make) {
  const before = waiting
  waiting = new Set()
  try {
    return [make(), waiting]
  } finally {
    waiting = before
  }
}

/** Pictures that can be used again, by what they are of. They go once nothing uses them. */
const known = new Map()
/** Takes what has gone off that list, unless it has been made again since. */
const gone = new FinalizationRegistry((same) => {
  if (!known.get(same)?.deref()) known.delete(same)
})

/** With `same`, which says all that it depends on, one that is in use already is used again. */
export function paint(width, height, draw, { repeat, data = false, same } = {}) {
  let made = same && known.get(same)?.deref()
  if (!made) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    made = { source: new THREE.TextureSource(canvas), fresh: true }
    const once = made
    made.again = () => {
      draw(context, width, height)
      once.fresh = false
      once.source.needsUpdate = true
    }
    made.paint = () => {
      if (once.fresh) once.again()
    }
    if (same) {
      known.set(same, new WeakRef(made))
      gone.register(made, same)
    }
  }
  if (!waiting) made.paint()
  else if (made.fresh) waiting.add(made.paint)
  const texture = new THREE.CanvasTexture(made.source.data)
  // The graphics card keeps one copy for all that share this, and is sent it only once it is painted.
  texture.source = made.source
  texture.made = made
  if (!data) texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(...repeat)
  }
  texture.redraw = () => {
    // One that is still to be painted will be painted as things are then.
    if (made.fresh) return
    made.again()
    texture.needsUpdate = true
  }
  return texture
}

/** Changing the colour of a canvas is slow, so what is scattered over it is sorted into this many. */
const SHADES = 24
/** Draws many small things in two colours, each as strong as chance has it, a shade at a time. */
function scatter(count, amount, [light, dark], one, draw) {
  const shades = Array.from({ length: SHADES * 2 }, () => [])
  for (let i = 0; i < count; i++) one(shades)
  for (const [i, list] of shades.entries())
    if (list.length > 0)
      draw(`rgba(${i < SHADES ? light : dark},${(((i % SHADES) + 0.5) / SHADES) * amount})`, list)
}
const shadeOf = () => (random() > 0.5 ? 0 : SHADES)

export const grain = (c, w, h, amount, count) => {
  scatter(
    count,
    amount,
    ['255,255,255', '0,0,0'],
    (shades) =>
      shades[shadeOf() + Math.floor(random() * SHADES)].push([
        random() * w,
        random() * h,
        1 + random() * 2,
        1 + random() * 2,
      ]),
    (colour, list) => {
      c.fillStyle = colour
      for (const speck of list) c.fillRect(...speck)
    },
  )
}

function strands(c, x, y, w, h, tone, count) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  for (let i = 0; i < count; i++) {
    const at = y + random() * h
    c.strokeStyle = `rgba(${tone},${0.04 + random() * 0.12})`
    c.lineWidth = 0.5 + random() * 1.8
    c.beginPath()
    c.moveTo(x, at)
    c.bezierCurveTo(
      x + w * 0.3,
      at + (random() - 0.5) * 9,
      x + w * 0.6,
      at + (random() - 0.5) * 9,
      x + w,
      at + (random() - 0.5) * 5,
    )
    c.stroke()
  }
  c.restore()
}

export const floor = () =>
  paint(
    2048,
    2048,
    (c, w, h) => {
      const rows = 16
      const tall = h / rows
      for (let row = 0; row < rows; row++) {
        let x = -random() * 500
        while (x < w) {
          const long = 420 + random() * 380
          const l = 56 + random() * 11
          c.fillStyle = `hsl(${27 + random() * 5} ${38 + random() * 9}% ${l}%)`
          c.fillRect(x, row * tall, long, tall)
          strands(c, x, row * tall, long, tall, '96,56,24', 26)
          c.fillStyle = 'rgba(60,32,14,.55)'
          c.fillRect(x, row * tall, 2.5, tall)
          x += long
        }
        c.fillStyle = 'rgba(60,32,14,.5)'
        c.fillRect(0, row * tall, w, 2.5)
        c.fillStyle = 'rgba(255,235,205,.16)'
        c.fillRect(0, row * tall + 2.5, w, 1.5)
      }
    },
    { same: 'floor' },
  )

export const wood = (hue = 27, light = 42) =>
  paint(
    512,
    256,
    (c, w, h) => {
      c.fillStyle = `hsl(${hue} 42% ${light}%)`
      c.fillRect(0, 0, w, h)
      strands(c, 0, 0, w, h, '50,24,8', 130)
      strands(c, 0, 0, w, h, '255,214,160', 40)
    },
    { same: `wood ${hue} ${light}` },
  )

/** `colour` gives the colour to use, each time it is drawn. */
export const plaster = (colour) =>
  paint(
    1024,
    1024,
    (c, w, h) => {
      c.fillStyle = colour()
      const pale = parseInt(colour().slice(1, 3), 16) > 0xd0
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 260; i++) {
        const [x, y, r] = [random() * w, random() * h, 40 + random() * 120]
        const g = c.createRadialGradient(x, y, 0, x, y, r)
        g.addColorStop(
          0,
          `rgba(${random() > 0.5 ? '255,255,255' : '40,50,40'},${pale ? 0.014 : 0.03})`,
        )
        g.addColorStop(1, 'rgba(0,0,0,0)')
        c.fillStyle = g
        c.fillRect(x - r, y - r, r * 2, r * 2)
      }
      grain(c, w, h, 0.05, 22000)
    },
    { same: `plaster ${colour()}` },
  )

/** How many metres of wall one square of wallpaper covers before it repeats. */
export const PAPER = 1.2
/** A colour made lighter, or darker if `by` is less than nothing. */
const tone = (colour, by) =>
  `#${[1, 3, 5]
    .map((i) => parseInt(colour.slice(i, i + 2), 16))
    .map((v) => Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`
/** Every one of these meets itself at the edges. */
const PAPERS = {
  stripes(c, w) {
    for (let x = 0; x < w; x += w / 6) {
      c.fillRect(x, 0, w / 12, w)
      c.fillRect(x + w / 12 + w / 48, 0, w / 192, w)
      c.fillRect(x + w / 6 - w / 48 - w / 192, 0, w / 192, w)
    }
  },
  checks(c, w) {
    c.globalAlpha = 0.5
    for (let i = 0; i < 4; i++) {
      c.fillRect((i * w) / 4, 0, w / 8, w)
      c.fillRect(0, (i * w) / 4, w, w / 8)
    }
    c.globalAlpha = 1
  },
  dots(c, w) {
    const s = w / 8
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        c.beginPath()
        c.arc((i + (j % 2 ? 0.75 : 0.25)) * s, (j + 0.5) * s, s * 0.15, 0, 7)
        c.fill()
      }
  },
  flowers(c, w, second, colour) {
    const s = w / 3
    const leaf = tone(second, -0.28)
    const pale = tone(colour, 0.65)
    // Drawn again over each edge, so that a flower is never cut in two
    for (let j = 0; j < 4; j++)
      for (let i = -1; i < 4; i++) {
        const [x, y] = [(i + (j % 2 ? 0.75 : 0.25)) * s, (j + 0.5) * (w / 4)]
        const big = ((i + 3) % 3) + j > 2 ? 1 : 0.75
        c.save()
        c.translate(x, y)
        c.rotate(((i + 3) % 3) * 1.3 + j * 0.7)
        c.strokeStyle = c.fillStyle = leaf
        c.lineWidth = s * 0.014
        for (const turn of [0, 2.3]) {
          c.save()
          c.rotate(turn)
          c.beginPath()
          c.moveTo(0, 0)
          c.quadraticCurveTo(s * 0.12 * big, s * 0.14 * big, s * 0.03, s * 0.3 * big)
          c.stroke()
          for (const [lx, ly, a] of [
            [0.11, 0.2, -0.7],
            [0.0, 0.25, 0.7],
          ]) {
            c.beginPath()
            c.ellipse(s * lx * big, s * ly * big, s * 0.022, s * 0.055, a, 0, 7)
            c.fill()
          }
          c.restore()
        }
        for (let k = 0; k < 5; k++) {
          c.save()
          c.rotate((k / 5) * Math.PI * 2)
          c.fillStyle = second
          c.beginPath()
          c.ellipse(0, -s * 0.09 * big, s * 0.05 * big, s * 0.072 * big, 0, 0, 7)
          c.fill()
          c.restore()
        }
        c.fillStyle = pale
        c.beginPath()
        c.arc(0, 0, s * 0.036 * big, 0, 7)
        c.fill()
        c.restore()
      }
  },
  leaves(c, w, second) {
    const s = w / 4
    c.strokeStyle = second
    c.lineWidth = s * 0.022
    for (let i = 0; i < 4; i++) {
      // A stem that comes back to where it began
      const way = (y) =>
        (i + 0.5) * s + Math.sin((y / w) * Math.PI * 4 + (i % 2) * Math.PI) * s * 0.13
      c.beginPath()
      for (let y = 0; y <= w; y += 8) c.lineTo(way(y), y)
      c.stroke()
      for (let k = 0; k < 16; k++) {
        const y = ((k + 0.5) / 16) * w
        const side = k % 2 ? 1 : -1
        c.beginPath()
        c.ellipse(way(y) + side * s * 0.15, y - s * 0.03, s * 0.13, s * 0.055, -side * 0.6, 0, 7)
        c.fill()
      }
    }
  },
  bricks(c, w, second, colour) {
    // Lines of mortar, with each brick a little different
    const [rows, across] = [16, 5]
    const [h, b, gap] = [w / rows, w / across, w / 128]
    c.fillRect(0, 0, w, w)
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < across; i++) {
        c.fillStyle = tone(colour, (random() - 0.5) * 0.22)
        const x = (i + (j % 2) / 2) * b
        for (const at of [x, x - w]) c.fillRect(at + gap / 2, j * h + gap / 2, b - gap, h - gap)
      }
  },
  tiles(c, w, second, colour) {
    const s = w / 8
    c.fillRect(0, 0, w, w)
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        c.fillStyle = tone(colour, (random() - 0.4) * 0.08)
        c.fillRect(i * s + 4, j * s + 4, s - 8, s - 8)
        c.fillStyle = 'rgba(255,255,255,.18)'
        c.fillRect(i * s + 4, j * s + 4, s - 8, 5)
      }
  },
  panels(c, w) {
    for (let i = 0; i < 10; i++) {
      c.fillRect((i * w) / 10, 0, w / 170, w)
      c.fillStyle = 'rgba(255,255,255,.22)'
      c.fillRect((i * w) / 10 + w / 170, 0, w / 256, w)
      c.fillStyle = c.strokeStyle
    }
  },
}
/** Wallpaper, bricks, tiles or boards, in a colour and a second one that goes with it. */
export const wallpaper = (kind, colour, second) =>
  paint(
    1024,
    1024,
    (c, w, h) => {
      const pale = [1, 3, 5].reduce((sum, i) => sum + parseInt(colour.slice(i, i + 2), 16), 0) > 480
      const by = { bricks: 0.55, tiles: -0.16, panels: -0.24 }[kind] ?? (pale ? -0.14 : 0.24)
      const other = second ?? tone(colour, by)
      c.fillStyle = colour
      c.fillRect(0, 0, w, h)
      c.fillStyle = c.strokeStyle = other
      PAPERS[kind](c, w, other, colour)
      grain(c, w, h, 0.04, 14000)
    },
    { repeat: [1, 1], same: `wallpaper ${kind} ${colour} ${second}` },
  )

export const weave = (colour, repeat) =>
  paint(
    256,
    256,
    (c, w, h) => {
      c.fillStyle = colour
      c.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 8) {
        for (let x = 0; x < w; x += 8) {
          c.fillStyle =
            (x / 8 + y / 8) % 2
              ? `rgba(255,255,255,${0.05 + random() * 0.08})`
              : `rgba(0,0,0,${0.05 + random() * 0.09})`
          c.fillRect(x, y, 8, 8)
        }
      }
    },
    { repeat, same: `weave ${colour}` },
  )

/** `draw` gives the pattern, which this makes look woven. Each has a name of its own. */
export const rug = (draw, name) =>
  paint(
    1024,
    1024,
    (c, w) => {
      const m = w / 2
      c.fillStyle = '#e9dcc3'
      c.fillRect(0, 0, w, w)
      c.save()
      draw(c, w)
      c.restore()
      scatter(
        26000,
        0.16,
        ['255,250,235', '60,40,25'],
        (shades) => {
          const a = random() * 7
          const r = Math.sqrt(random()) * 512
          const [x, y] = [m + Math.cos(a) * r, m + Math.sin(a) * r]
          const shade = shades[shadeOf() + Math.floor(random() * SHADES)]
          shade.push([x, y, x + random() * 9 - 4, y + random() * 9 - 4])
        },
        (colour, list) => {
          c.strokeStyle = colour
          // In one go they would not add up where they cross, which hardly any do.
          c.beginPath()
          for (const [x, y, toX, toY] of list) {
            c.moveTo(x, y)
            c.lineTo(toX, toY)
          }
          c.stroke()
        },
      )
    },
    { same: `rug ${name}` },
  )

const box = (c, x, y, w, h, r, colour) => {
  c.fillStyle = colour
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

/** A dashboard, for the screen on the desk. */
export const dashboard = (clock) =>
  paint(768, 480, (c, w, h) => {
    box(c, 0, 0, w, h, 0, '#f4efe6')
    box(c, 0, 0, 118, h, 0, '#27463f')
    for (let i = 0; i < 5; i++)
      box(c, 22, 78 + i * 46, i === 0 ? 76 : 58, 14, 7, i === 0 ? '#f0b95e' : '#7fa197')
    c.fillStyle = '#27332f'
    c.font = '600 30px system-ui, sans-serif'
    c.fillText('My Deck', 146, 54)
    const { hours, minutes } = clock()
    c.fillStyle = '#c4603c'
    c.textAlign = 'right'
    c.fillText([hours, minutes].map((n) => String(n).padStart(2, '0')).join(':'), w - 26, 54)
    c.textAlign = 'left'
    box(c, 146, 80, 288, 180, 18, '#fff')
    for (let i = 0; i < 4; i++) {
      box(c, 166, 104 + i * 37, 20, 20, 6, i < 2 ? '#4f8a78' : '#dfe5df')
      box(c, 200, 108 + i * 37, [180, 140, 196, 120][i], 12, 6, i < 2 ? '#c9d3cd' : '#6d7a74')
    }
    box(c, 452, 80, 290, 180, 18, '#fff')
    for (let i = 0; i < 7; i++)
      box(
        c,
        478 + i * 36,
        236 - [50, 84, 66, 110, 92, 128, 104][i],
        22,
        [50, 84, 66, 110, 92, 128, 104][i],
        6,
        i === 5 ? '#e08a4f' : '#8fb5a7',
      )
    box(c, 146, 278, 596, 176, 18, '#fff')
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 15; x++)
        box(
          c,
          168 + x * 37,
          300 + y * 35,
          27,
          25,
          6,
          ['#e3ebe6', '#bcd3c9', '#8fb5a7', '#4f8a78'][(x * 7 + y * 5 + x * y) % 4],
        )
  })

/** A few words on a card, as large as they can be. What does not fit is left out. */
export function written(c, text, w, h) {
  const [edge, top] = [20, 48]
  c.fillStyle = '#33302b'
  c.textBaseline = 'top'
  for (const size of [44, 36, 30]) {
    c.font = `600 ${size}px system-ui, sans-serif`
    const lines = ['']
    // Some languages have no spaces, and some words are longer than a card.
    for (const word of text.split(/\s+/).flatMap((each) => each.match(/.{1,14}/gu) ?? [])) {
      const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word
      if (lines.at(-1) && c.measureText(longer).width > w - edge * 2) lines.push(word)
      else lines[lines.length - 1] = longer
    }
    const room = Math.floor((h - top - edge) / (size * 1.15))
    if (lines.length > room && size > 30) continue
    if (lines.length > room) lines[room - 1] += '…'
    for (const [i, line] of lines.slice(0, room).entries())
      c.fillText(line, edge, top + i * size * 1.15, w - edge * 2)
    return
  }
}

/** `clock` gives the time as `{ hours, minutes }`. */
export const clock = (clock) =>
  paint(512, 512, (c, w) => {
    const m = w / 2
    const { hours, minutes } = clock()
    c.fillStyle = '#fbf6ea'
    c.fillRect(0, 0, w, w)
    const hand = (turn, from, to, width, colour) => {
      const a = turn * Math.PI * 2 - Math.PI / 2
      c.strokeStyle = colour
      c.lineWidth = width
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(m + Math.cos(a) * from, m + Math.sin(a) * from)
      c.lineTo(m + Math.cos(a) * to, m + Math.sin(a) * to)
      c.stroke()
    }
    for (let i = 0; i < 12; i++) hand(i / 12, 188, i % 3 ? 204 : 212, i % 3 ? 7 : 13, '#4c4038')
    const past = minutes / 60
    hand(((hours % 12) + past) / 12, 0, 108, 18, '#33302b')
    hand(past, 0, 164, 12, '#c4603c')
  })

/** What is outside the window. `look` gives its colours and trees, each time it is drawn. */
export const view = (look, extra) =>
  paint(512, 512, (c, w, h) => {
    const { sky, hills, trees } = look()
    const g = c.createLinearGradient(0, 0, 0, h * 0.75)
    g.addColorStop(0, sky[0])
    g.addColorStop(1, sky[1])
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    extra(c, w, h)
    hills.forEach((colour, i) => {
      c.fillStyle = colour
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x += 8)
        c.lineTo(x, h * (0.5 + i * 0.13) + Math.sin(x / (70 - i * 12) + i * 2) * (30 - i * 6))
      c.lineTo(w, h)
      c.fill()
    })
    const pine = (x, y, s) => {
      for (let k = 0; k < 3; k++) {
        c.beginPath()
        c.moveTo(x, y - s * (1.5 - k * 0.35))
        c.lineTo(x - s * (0.28 + k * 0.14), y - s * (0.85 - k * 0.38))
        c.lineTo(x + s * (0.28 + k * 0.14), y - s * (0.85 - k * 0.38))
        c.fill()
      }
    }
    const round = (x, y, s) => {
      c.fillStyle = '#5b4636'
      c.fillRect(x - s * 0.06, y - s * 0.8, s * 0.12, s * 0.8)
      c.fillStyle = hills[3]
      for (const [dx, dy, r] of [
        [0, 1.05, 0.42],
        [-0.27, 0.82, 0.32],
        [0.27, 0.84, 0.32],
      ]) {
        c.beginPath()
        c.arc(x + dx * s, y - dy * s, r * s, 0, 7)
        c.fill()
      }
    }
    for (const [x, y, s] of [
      [168, 392, 58],
      [296, 402, 48],
      [382, 396, 64],
      [60, 430, 60],
      [120, 455, 80],
      [210, 440, 52],
      [330, 460, 74],
      [395, 440, 58],
      [462, 462, 86],
    ]) {
      c.fillStyle = hills[3]
      ;(trees === 'pine' ? pine : round)(x, y, s)
    }
  })

export const soft = () =>
  paint(
    256,
    256,
    (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
      g.addColorStop(0, 'rgba(0,0,0,1)')
      g.addColorStop(0.45, 'rgba(0,0,0,.55)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = g
      c.fillRect(0, 0, w, w)
    },
    { same: 'soft' },
  )

/** Floors other than the boards of the first room, or boards in another colour. */
export const flooring = (kind, colour, [wide, deep]) => {
  const across = 2048
  const high = Math.round((across * deep) / wide)
  const metre = across / wide
  return paint(
    across,
    high,
    (c, w, h) => {
      const base =
        colour ??
        {
          boards: '#b98556',
          herringbone: '#c08a52',
          tiles: '#e6ddcc',
          carpet: '#b9ab97',
          plain: '#c9bda9',
        }[kind]
      c.fillStyle = base
      c.fillRect(0, 0, w, h)
      if (kind === 'boards') {
        const tall = metre * 0.19
        for (let y = 0; y < h; y += tall)
          for (let x = -random() * 500; x < w;) {
            const long = metre * (1.2 + random())
            c.fillStyle = `rgba(${random() > 0.5 ? '255,240,220' : '40,20,5'},${random() * 0.13})`
            c.fillRect(x, y, long, tall)
            strands(c, x, y, long, tall, '50,28,10', 18)
            c.fillStyle = 'rgba(40,22,10,.5)'
            c.fillRect(x, y, 2.5, tall)
            c.fillRect(x, y, long, 2.5)
            x += long
          }
      } else if (kind === 'herringbone') {
        const [long, thin] = [metre * 0.5, metre * 0.1]
        const step = Math.SQRT2 * thin
        const block = (x, y, turn) => {
          c.save()
          c.translate(x, y)
          c.rotate(turn)
          c.fillStyle = `rgba(${random() > 0.5 ? '255,240,220' : '40,20,5'},${0.02 + random() * 0.13})`
          c.fillRect(0, 0, long, thin)
          c.strokeStyle = 'rgba(40,22,10,.45)'
          c.lineWidth = 2
          c.strokeRect(0, 0, long, thin)
          c.restore()
        }
        // Two leaning blocks make each row of a column, and the columns stand side by side.
        const column = long * Math.SQRT2
        for (let x = -column; x < w + column; x += column)
          for (let y = -long; y < h + long; y += step) {
            block(x, y + long / Math.SQRT2, -Math.PI / 4)
            block(x + column / 2, y, Math.PI / 4)
          }
      } else if (kind === 'tiles') {
        const each = metre * 0.5
        for (let y = 0; y < h; y += each)
          for (let x = 0; x < w; x += each) {
            c.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '70,60,50'},${0.02 + random() * 0.09})`
            c.fillRect(x, y, each, each)
            c.strokeStyle = 'rgba(90,80,70,.4)'
            c.lineWidth = 5
            c.strokeRect(x, y, each, each)
          }
        grain(c, w, h, 0.05, 20000)
      } else grain(c, w, h, kind === 'carpet' ? 0.2 : 0.05, kind === 'carpet' ? 90000 : 15000)
    },
    { same: `flooring ${kind} ${colour} ${wide} ${deep}` },
  )
}

/** A soft white puff, for steam. */
export const puff = () =>
  paint(
    64,
    64,
    (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
      g.addColorStop(0, 'rgba(255,255,255,.8)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, 0, w, w)
    },
    { same: 'steam' },
  )

export const PLAIN_PICTURES = {
  plain: (colour) => (c, w, h) => {
    c.fillStyle = '#f7eedb'
    c.fillRect(0, 0, w, h)
    c.fillStyle = colour ?? '#c96f4a'
    c.fillRect(w * 0.13, h * 0.13, w * 0.74, h * 0.74)
  },
  blocks: (colour) => (c, w, h) => {
    c.fillStyle = '#f7eedb'
    c.fillRect(0, 0, w, h)
    const tints = [colour ?? '#c96f4a', '#e3b65f', '#5f7f73', '#33524a']
    for (const [i, [x, y, a, b]] of [
      [0.12, 0.12, 0.42, 0.3],
      [0.58, 0.12, 0.3, 0.5],
      [0.12, 0.46, 0.42, 0.42],
      [0.58, 0.66, 0.3, 0.22],
    ].entries()) {
      c.fillStyle = tints[i]
      c.fillRect(w * x, h * y, w * a, h * b)
    }
  },
}
