import { paint } from './paint.js'

/** One go at the game, in seconds: a close shave, and then a win to show off. */
const GO = 24
/** How the game is going: which way it is steering, -1 to 1, and whether it nearly crashed or has won. */
export function gameAt(now) {
  const t = now % GO
  return {
    t,
    steer: Math.sin(now * 0.9) * 0.6 + Math.sin(now * 2.3) * 0.4,
    close: t > 12 && t < 13.6,
    won: t > 19.5 && t < 23.4,
  }
}

const [W, H, SKYLINE] = [384, 240, 112]
const PINK = '#ff4f9a'

function sunset(c) {
  const sky = c.createLinearGradient(0, 0, 0, SKYLINE)
  sky.addColorStop(0, '#3b1c78')
  sky.addColorStop(0.5, '#e2478f')
  sky.addColorStop(1, '#ffb45c')
  return sky
}

/** Where each leaf of a palm ends, for one that is 1 tall. */
const LEAVES = [
  [-0.42, 0.12],
  [-0.34, -0.12],
  [-0.08, -0.26],
  [0.24, -0.18],
  [0.38, 0.04],
  [0.26, 0.24],
  [-0.24, 0.26],
]
function palm(c, x, y, size) {
  c.strokeStyle = c.fillStyle = '#2a0f3d'
  c.lineWidth = size * 0.07
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(x + size * 0.08, y - size * 0.5, x - size * 0.04, y - size)
  c.stroke()
  c.lineWidth = size * 0.06
  for (const [dx, dy] of LEAVES) {
    c.beginPath()
    c.moveTo(x - size * 0.04, y - size)
    c.quadraticCurveTo(
      x + dx * size * 0.6,
      y - size + (dy - 0.16) * size,
      x + dx * size,
      y - size + dy * size,
    )
    c.stroke()
  }
}

/** A car from behind. */
function car(c, x, y, wide, colour, open) {
  const box = (dx, dy, w, h, r, fill) => {
    c.fillStyle = fill
    c.beginPath()
    c.roundRect(x + dx * wide, y + dy * wide, w * wide, h * wide, r * wide)
    c.fill()
  }
  box(-0.52, -0.04, 1.04, 0.1, 0.05, 'rgba(20,5,35,.55)')
  box(-0.44, -0.12, 0.18, 0.16, 0.03, '#17101f')
  box(0.26, -0.12, 0.18, 0.16, 0.03, '#17101f')
  box(-0.34, -0.55, 0.68, 0.3, 0.1, open ? '#5b2a55' : colour)
  if (open) {
    box(-0.23, -0.66, 0.17, 0.26, 0.08, '#f2c79a')
    box(-0.25, -0.7, 0.21, 0.12, 0.05, '#3a2030')
  } else box(-0.27, -0.51, 0.54, 0.2, 0.06, '#8fd6e8')
  box(-0.5, -0.4, 1, 0.32, 0.09, colour)
  box(-0.46, -0.3, 0.24, 0.09, 0.03, '#ff2b45')
  box(0.22, -0.3, 0.24, 0.09, 0.03, '#ff2b45')
  box(-0.12, -0.22, 0.24, 0.09, 0.02, '#fff3d6')
}

function star(c, x, y, r) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const [a, far] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.45 : r]
    c.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far)
  }
  c.fill()
}

/**
 * A game for the screen on the desk: a drive along the front of a made-up seaside city at sunset. It is
 * nobody's game, so it has no name on it. It is drawn as it is at `start`, and `show` draws it at
 * another time.
 */
export function makeGame(start) {
  let now = start
  let sky
  const map = paint(W, H, (c) => {
    const { t, steer, close, won } = gameAt(now)
    sky ??= sunset(c)
    c.fillStyle = sky
    c.fillRect(0, 0, W, SKYLINE)
    const middle = W / 2 - steer * 16
    c.fillStyle = '#ffe08a'
    c.beginPath()
    c.arc(middle + 34, SKYLINE - 14, 32, 0, Math.PI * 2)
    c.fill()
    // The city on one side, and the sea on the other
    for (let i = 0; i < 11; i++) {
      const [x, high] = [middle + 62 + i * 21, 26 + ((i * 37) % 46)]
      c.fillStyle = i % 2 ? '#5a2380' : '#451a6b'
      c.fillRect(x, SKYLINE - high, 19, high)
      c.fillStyle = '#ffd27a'
      for (let y = 5; y < high - 4; y += 8)
        for (let k = 0; k < 3; k++)
          if ((i * 7 + y + k * 5) % 4) c.fillRect(x + 3 + k * 5, SKYLINE - high + y, 2.5, 3.5)
    }
    c.fillStyle = '#2f8fb0'
    c.fillRect(0, SKYLINE - 7, middle - 24, 8)
    c.fillStyle = '#e9a873'
    c.fillRect(0, SKYLINE, W, H - SKYLINE)
    // The road, wider the nearer it is. `near` is 0 at the far end and 1 at the car.
    const across = (side, near) => middle + (W / 2 - middle) * near + side * (5 + near * 190)
    const down = (near) => SKYLINE + near * (H - SKYLINE)
    const strip = (from, to, a, b, colour) => {
      c.fillStyle = colour
      c.beginPath()
      c.moveTo(across(a, from), down(from))
      c.lineTo(across(b, from), down(from))
      c.lineTo(across(b, to), down(to))
      c.lineTo(across(a, to), down(to))
      c.fill()
    }
    strip(0, 1, -1.1, 1.1, '#ffd9ec')
    strip(0, 1, -1, 1, '#4a3160')
    const ahead = (i, many, speed) => ((i / many + now * speed) % 1) ** 2.6
    for (let i = 0; i < 7; i++) {
      const near = ahead(i, 7, 0.75)
      for (const lane of [-0.34, 0.34])
        strip(near, Math.min(1, near * 1.25 + 0.004), lane - 0.02, lane + 0.02, '#ffe9a8')
    }
    // The furthest first
    const palms = Array.from({ length: 8 }, (_, i) => [ahead(i, 8, 0.375), i % 2 ? 1 : -1])
    for (const [near, side] of palms.sort((a, b) => a[0] - b[0]))
      palm(c, across(side * 1.28, near), down(near), 12 + near * 190)
    const other = ((now * 0.21) % 1) ** 2.2
    const lane = Math.floor(now * 0.21) % 2 ? 0.66 : -0.66
    if (other > 0.01)
      car(c, across(lane, other * 0.8), down(other * 0.8), 8 + other * 82, '#37c6c0', false)
    const shake = close ? Math.sin(now * 47) * 4 : 0
    c.save()
    c.translate(W / 2 + steer * 52 + shake, H - 16)
    c.rotate(steer * 0.05)
    car(c, 0, 0, 96, PINK, true)
    c.restore()
    if (close) {
      c.fillStyle = '#fff2b0'
      for (let i = 0; i < 6; i++)
        star(c, W / 2 + steer * 52 + 52 + ((i * 31 + now * 90) % 34), H - 48 + ((i * 17) % 34), 4)
    }
    // A map, some money, and how much trouble it is in
    c.fillStyle = 'rgba(24,10,40,.75)'
    c.beginPath()
    c.arc(40, H - 40, 29, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#ffd9ec'
    c.lineWidth = 3
    c.stroke()
    c.strokeStyle = PINK
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(40, H - 18)
    c.quadraticCurveTo(40 + steer * 10, H - 42, 40 + steer * 20, H - 62)
    c.stroke()
    c.fillStyle = '#fff'
    star(c, 40, H - 36, 7)
    const trouble = won ? 0 : Math.min(5, 1 + Math.floor(t / 4))
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i < trouble && !(close && now % 0.4 < 0.2) ? '#fff' : 'rgba(255,255,255,.28)'
      star(c, W - 20 - i * 19, 20, 8)
    }
    c.textAlign = 'right'
    c.font = '800 21px system-ui, sans-serif'
    c.fillStyle = '#9dffb0'
    c.fillText(`$${1250 + Math.floor(t) * 35 + (won ? 500 : 0)}`, W - 12, 52)
    if (won) {
      c.textAlign = 'center'
      c.font = '900 54px system-ui, sans-serif'
      c.lineWidth = 9
      c.lineJoin = 'round'
      c.strokeStyle = '#3b1c78'
      c.strokeText('+$500', W / 2, 104)
      c.fillStyle = '#ffe08a'
      c.fillText('+$500', W / 2, 104)
    }
  })
  return {
    map,
    show(time) {
      now = time
      map.redraw()
    },
  }
}
