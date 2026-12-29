/** What an owner can choose for the room. The first of each is what it starts with. */
export const DECOR = {
  walls: ['sage', 'clay', 'sky', 'cream', 'plum'],
  rug: ['rings', 'stripes', 'checks', 'stars'],
  poster: ['sunset', 'mountains', 'moon', 'flowers'],
  pet: ['cat', 'dog', 'none'],
}
export const WALLS = {
  sage: '#a9bfae',
  clay: '#d3a58c',
  sky: '#a3bccf',
  cream: '#e3d6bd',
  plum: '#9d8199',
}

const [CREAM, RUST, GOLD, GREEN, DARK] = ['#e9dcc3', '#c96f4a', '#e3b65f', '#5f7f73', '#33524a']
const disc = (c, x, y, r, colour) => {
  c.fillStyle = colour
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
}
export function star(c, x, y, r, colour) {
  c.fillStyle = colour
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    const out = i % 2 ? r * 0.45 : r
    c.lineTo(x + Math.cos(a) * out, y + Math.sin(a) * out)
  }
  c.fill()
}
/** A border, for the rugs that are not made of rings. */
const border = (c, m) => {
  for (const [r, colour] of [
    [470, RUST],
    [440, CREAM],
  ])
    disc(c, m, m, r, colour)
  c.beginPath()
  c.arc(m, m, 425, 0, 7)
  c.clip()
}

/** Each is drawn on a square `w` across, of which only the circle is seen. */
export const RUGS = {
  rings(c, w) {
    const m = w / 2
    for (const [colour, r] of [
      [RUST, 470],
      [CREAM, 440],
      [GOLD, 330],
      [CREAM, 306],
      [GREEN, 170],
      [CREAM, 146],
    ])
      disc(c, m, m, r, colour)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2
      disc(c, m + Math.cos(a) * 385, m + Math.sin(a) * 385, 15, RUST)
    }
  },
  stripes(c, w) {
    border(c, w / 2)
    const bands = [GREEN, CREAM, GOLD, CREAM, RUST, CREAM]
    for (let y = 0, i = 0; y < w; y += 54, i++) {
      c.fillStyle = bands[i % bands.length]
      c.fillRect(0, y, w, 54)
    }
  },
  checks(c, w) {
    border(c, w / 2)
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 14; x++) {
        c.fillStyle = (x + y) % 2 ? CREAM : y % 4 < 2 ? GREEN : GOLD
        c.fillRect(x * 74 - 6, y * 74 - 6, 74, 74)
      }
  },
  stars(c, w) {
    border(c, w / 2)
    c.fillStyle = DARK
    c.fillRect(0, 0, w, w)
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++)
        star(
          c,
          70 + x * 130 + (y % 2) * 65,
          60 + y * 126,
          (x + y) % 3 ? 26 : 40,
          (x + y) % 2 ? GOLD : CREAM,
        )
  },
}

const waves = (c, w, h, bands) => {
  for (const [colour, y, bend] of bands) {
    c.fillStyle = colour
    c.beginPath()
    c.moveTo(0, h * y)
    c.bezierCurveTo(w * 0.3, h * y - bend * 2, w * 0.7, h * y + bend, w, h * y - bend)
    c.lineTo(w, h)
    c.lineTo(0, h)
    c.fill()
  }
}
const back = (c, w, h, colour) => {
  c.fillStyle = colour
  c.fillRect(0, 0, w, h)
}
export const POSTERS = {
  sunset(c, w, h) {
    back(c, w, h, '#f7eedb')
    disc(c, w * 0.62, h * 0.36, 66, '#e08a4f')
    waves(c, w, h, [
      ['#8fb5a7', 0.56, 40],
      [GREEN, 0.7, -34],
      [DARK, 0.83, 26],
    ])
  },
  mountains(c, w, h) {
    back(c, w, h, '#dbe6ea')
    disc(c, w * 0.28, h * 0.24, 42, '#f4d58a')
    for (const [x, y, wide, colour] of [
      [0.7, 0.3, 0.6, '#8ba6b5'],
      [0.3, 0.42, 0.55, '#5d7f8f'],
    ]) {
      const peak = (deep, half, fill) => {
        c.fillStyle = fill
        c.beginPath()
        c.moveTo(w * x, h * y)
        c.lineTo(w * (x + half), h * (y + deep))
        c.lineTo(w * (x - half), h * (y + deep))
        c.fill()
      }
      peak(0.6, wide, colour)
      peak(0.1, wide / 6, '#fffaf0')
    }
    waves(c, w, h, [[DARK, 0.85, 18]])
  },
  moon(c, w, h) {
    back(c, w, h, '#26324f')
    disc(c, w * 0.5, h * 0.4, 96, '#f6e7b8')
    disc(c, w * 0.6, h * 0.36, 84, '#26324f')
    for (const [x, y, r] of [
      [0.2, 0.18, 12],
      [0.8, 0.2, 16],
      [0.72, 0.62, 10],
      [0.24, 0.66, 14],
    ])
      star(c, w * x, h * y, r, '#f4d58a')
    waves(c, w, h, [['#141d33', 0.85, 24]])
  },
  flowers(c, w, h) {
    back(c, w, h, '#f7eedb')
    for (const [x, y, colour] of [
      [0.5, 0.28, RUST],
      [0.27, 0.42, GOLD],
      [0.74, 0.44, '#c98ba0'],
    ]) {
      c.strokeStyle = GREEN
      c.lineWidth = 9
      c.beginPath()
      c.moveTo(w * x, h * y)
      c.quadraticCurveTo(w * x, h * 0.65, w * 0.5, h * 0.76)
      c.stroke()
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        disc(c, w * x + Math.cos(a) * 36, h * y + Math.sin(a) * 36, 25, colour)
      }
      disc(c, w * x, h * y, 21, '#fff6dc')
    }
    c.fillStyle = DARK
    c.beginPath()
    c.roundRect(w * 0.34, h * 0.72, w * 0.32, h * 0.2, 22)
    c.fill()
  },
}
