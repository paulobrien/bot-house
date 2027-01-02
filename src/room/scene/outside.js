import * as THREE from 'three'
import * as P from './paint.js'

/** The colours of the hills, far to near, and then of the trees. */
const SEASONS = {
  spring: {
    day: ['#cfe3cf', '#b3d3ac', '#9cc58f', '#e3a3b6'],
    evening: ['#b59a9f', '#93888a', '#86866f', '#8d5b72'],
    night: ['#24385a', '#1d304c', '#263f4a', '#3a3350'],
  },
  summer: {
    day: ['#bcd9c2', '#94c08e', '#78ad68', '#47794a'],
    evening: ['#b28f92', '#86806f', '#6f7350', '#3c4a3b'],
    night: ['#22365a', '#1a2e48', '#1f3a40', '#10222e'],
  },
  autumn: {
    day: ['#dccfae', '#d0b07c', '#c4995c', '#c2652f'],
    evening: ['#b98a8c', '#a0756a', '#94684a', '#7a3b2a'],
    night: ['#2a3558', '#26304a', '#33343f', '#3c2830'],
  },
  winter: {
    day: ['#dfe9ee', '#c6d9df', '#eef4f5', '#5d7f74'],
    evening: ['#b98a9c', '#94708e', '#c8a3ad', '#4d4660'],
    night: ['#24365c', '#1c2c4e', '#3a4d74', '#101c36'],
  },
}
const SKIES = {
  clear: {
    day: ['#8fc3e8', '#f3f0e2'],
    evening: ['#7d6b9c', '#ffb071'],
    night: ['#0b1533', '#2b3d68'],
  },
  dull: {
    day: ['#a3afb9', '#dadfe0'],
    evening: ['#6f6a80', '#c9a398'],
    night: ['#131a2b', '#29334a'],
  },
}
/** What falls: how many, and for all but rain how big, how fast and in which colours. */
const FALLS = {
  snow: { many: 80, size: 0.05, speed: 0.16, sway: 0.05, colours: ['#ffffff'] },
  petals: { many: 22, size: 0.13, speed: 0.12, sway: 0.22, colours: ['#f7c6d3', '#fbe3ea'] },
  leaves: {
    many: 20,
    size: 0.17,
    speed: 0.17,
    sway: 0.3,
    colours: ['#d9772f', '#e0a63a', '#a94c2a'],
  },
}
const NATURAL = { spring: 'petals', autumn: 'leaves', winter: 'snow' }
export const WEATHERS = ['clear', 'cloud', 'rain', 'snow', 'fog', 'storm']
export const SEASON_NAMES = Object.keys(SEASONS)

/** The season in a month, counted from 1. `south` is for the other half of the world. */
export const seasonOf = (month, south = false) =>
  ['winter', 'spring', 'summer', 'autumn'][(Math.floor((month % 12) / 3) + (south ? 2 : 0)) % 4]

/**
 * Everything seen through a window, which is `hole` in the wall at `z`. `number` is a different one
 * for each window, from 1. The first shows the sun and the moon. The others are painted alike, so
 * they take their pictures from `like` if there is one already.
 */
export function makeOutside(scene, hole, z, { number = 1, like = null } = {}) {
  let season = 'winter'
  let weather = null
  const dull = () => weather !== null && weather !== 'clear'
  const maps =
    like?.maps ??
    Object.fromEntries(
      ['day', 'evening', 'night'].map((time) => [
        time,
        P.view(
          () => ({
            sky: SKIES[dull() ? 'dull' : 'clear'][time],
            hills: SEASONS[season][time],
            trees: season === 'winter' ? 'pine' : 'round',
          }),
          (c, w, h) => {
            if (dull()) {
              c.fillStyle = time === 'night' ? 'rgba(70,82,110,.35)' : 'rgba(255,255,255,.3)'
              for (const [x, y, r] of [
                [90, 120, 62],
                [160, 100, 80],
                [240, 126, 60],
                [340, 80, 66],
                [420, 104, 84],
              ]) {
                c.beginPath()
                c.ellipse(x, y, r, r * 0.42, 0, 0, 7)
                c.fill()
              }
            } else if (time === 'evening' && number === 1) {
              const g = c.createRadialGradient(w * 0.62, h * 0.42, 0, w * 0.62, h * 0.42, 190)
              g.addColorStop(0, 'rgba(255,240,190,1)')
              g.addColorStop(0.18, 'rgba(255,205,130,.8)')
              g.addColorStop(1, 'rgba(255,170,100,0)')
              c.fillStyle = g
              c.fillRect(0, 0, w, h)
            } else if (time === 'night') {
              for (let i = 0; i < 90; i++) {
                c.fillStyle = `rgba(255,250,230,${0.3 + P.random() * 0.7})`
                c.fillRect(P.random() * w, P.random() * h * 0.5, 2, 2)
              }
              if (number > 1) return
              c.fillStyle = '#fdf3d3'
              c.beginPath()
              c.arc(w * 0.47, h * 0.36, 25, 0, 7)
              c.fill()
            }
          },
        ),
      ]),
    )

  // What is outside is drawn only where the window is, or it would show beside the wall.
  const opening = new THREE.Mesh(
    new THREE.PlaneGeometry(hole.w, hole.h),
    new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: number,
      stencilZPass: THREE.ReplaceStencilOp,
    }),
  )
  opening.position.set(hole.x, hole.y, z)
  scene.add(opening)
  const inWindow = { stencilWrite: true, stencilRef: number, stencilFunc: THREE.EqualStencilFunc }
  const views = {}
  Object.entries(maps).forEach(([name, map], i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(3, 2.9),
      new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, ...inWindow }),
    )
    m.position.set(hole.x - 0.25, 1.36, z - 0.62 + i * 0.01)
    scene.add(m)
    views[name] = m
  })
  /** A plain colour over the view, for fog and for lightning. */
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 2.9),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      toneMapped: false,
      depthWrite: false,
      ...inWindow,
    }),
  )
  veil.position.set(hole.x - 0.25, 1.36, z - 0.52)
  scene.add(veil)

  const MOST = 80
  const [low, high] = [0.6, 2.6]
  const place = () => [
    hole.x - 1.1 + Math.random() * 2.2,
    low + Math.random() * (high - low),
    z - 0.25 - Math.random() * 0.25,
  ]
  const bits = new Float32Array(MOST * 3)
  for (let i = 0; i < MOST; i++) bits.set(place(), i * 3)
  const tints = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3)
  const bitShape = new THREE.BufferGeometry()
  bitShape.setAttribute('position', new THREE.BufferAttribute(bits, 3))
  bitShape.setAttribute('color', tints)
  const falling = new THREE.Points(
    bitShape,
    new THREE.PointsMaterial({
      size: 0.032,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      ...inWindow,
    }),
  )
  const DROPS = 90
  const drops = new Float32Array(DROPS * 6)
  for (let i = 0; i < DROPS; i++) {
    const [x, y, at] = place()
    drops.set([x, y, at, x - 0.015, y + 0.13, at], i * 6)
  }
  const rainShape = new THREE.BufferGeometry()
  rainShape.setAttribute('position', new THREE.BufferAttribute(drops, 3))
  const rain = new THREE.LineSegments(
    rainShape,
    new THREE.LineBasicMaterial({
      color: '#dbe8f2',
      transparent: true,
      opacity: 0.55,
      ...inWindow,
    }),
  )
  falling.frustumCulled = rain.frustumCulled = false
  scene.add(falling, rain)

  let fall = null
  /** `drawn` if the views show this already. */
  function change(drawn = false) {
    if (!drawn && !like) for (const map of Object.values(maps)) map.redraw()
    const kind = weather === null || weather === 'clear' ? NATURAL[season] : weather
    // Snow does not fall out of a clear sky.
    fall = (weather === 'clear' && kind === 'snow' ? null : FALLS[kind]) ?? null
    falling.visible = fall !== null
    rain.visible = weather === 'rain' || weather === 'storm'
    if (!fall) return
    bitShape.setDrawRange(0, fall.many)
    falling.material.size = fall.size
    const tint = new THREE.Color()
    for (let i = 0; i < MOST; i++) {
      tint.set(fall.colours[i % fall.colours.length])
      tints.setXYZ(i, tint.r, tint.g, tint.b)
    }
    tints.needsUpdate = true
  }
  change(true)

  return {
    maps,
    /** `weather` is null for what is usual in the season. Says whether anything changed. */
    set(next) {
      if (next.season === season && next.weather === weather) return false
      ;({ season, weather } = next)
      change()
      return true
    },
    /** How much of the sun comes through. */
    get sun() {
      return dull() ? 0.22 : 1
    },
    show(time, amount) {
      for (const [name, m] of Object.entries(views)) {
        m.material.opacity += ((name === time ? 1 : 0) - m.material.opacity) * amount
        m.visible = m.material.opacity > 0.01
      }
      veil.material.color.set(time === 'night' ? '#56627c' : '#e7eaea')
    },
    move(t, dt) {
      let thick = weather === 'fog' ? 0.62 : 0
      // One soft flash now and then, far too slow to trouble anyone's eyes.
      const flash = t % 17
      if (weather === 'storm' && dt && flash < 0.9) thick = Math.sin((flash / 0.9) * Math.PI) * 0.4
      veil.material.opacity = thick
      veil.visible = thick > 0
      // Nothing falls in a still room.
      if (!dt) return
      if (fall) {
        for (let i = 0; i < fall.many * 3; i += 3) {
          bits[i] += Math.sin(t * 0.8 + i) * dt * fall.sway
          bits[i + 1] -= dt * fall.speed * (1 + (i % 7) * 0.12)
          if (bits[i + 1] >= low) continue
          bits[i] = hole.x - 1.1 + Math.random() * 2.2
          bits[i + 1] = high
        }
        bitShape.attributes.position.needsUpdate = true
      }
      if (rain.visible) {
        for (let i = 0; i < DROPS; i++) {
          let y = drops[i * 6 + 1] - dt * (2.6 + (i % 5) * 0.2)
          if (y < low - 0.13) y += high - low + 0.13
          drops[i * 6 + 1] = y
          drops[i * 6 + 4] = y + 0.13
        }
        rainShape.attributes.position.needsUpdate = true
      }
    },
  }
}
