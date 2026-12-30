import * as THREE from 'three'
import { fur } from './fur.js'
import { bunch, spot, tube } from './shapes.js'

/** Where the cat sleeps, on the edge of the rug. */
export const CAT = { x: -0.32, z: 1.62, face: 0.95 }
const AWAKE = 5

const ball = (x, y, z) => new THREE.SphereGeometry(1, 28, 20).scale(x, y, z)
const furry = (geometry, colour, length = 0.014) =>
  fur(geometry, { colour, length, shells: 12, fine: 170 })

const LEAP = 0.6
/** Lets something hop from where it lies into somebody's arms, and back again. */
function hopper(root) {
  let up = 0
  let home = null
  return (on, to, face, dt) => {
    if (!on && !up) return
    home ??= { at: root.position.clone(), face: root.rotation.y }
    up = dt ? Math.min(1, Math.max(0, up + (on ? dt : -dt) / LEAP)) : on ? 1 : 0
    const p = up * up * (3 - 2 * up)
    root.position.lerpVectors(home.at, to, p)
    root.position.y += Math.sin(up * Math.PI) * 0.16
    const turn = Math.atan2(Math.sin(face - home.face), Math.cos(face - home.face))
    root.rotation.y = home.face + turn * p
    if (!up) home = null
  }
}

/** A cat, curled up asleep. It looks up when someone touches it, and now and then by itself. */
export function makeCat({ coat, pale } = {}) {
  coat ??= '#8f8780'
  pale ??= '#efe7dc'
  const dark = '#3b3532'
  const line = new THREE.MeshStandardMaterial({ color: dark, roughness: 0.6 })
  const pink = new THREE.MeshStandardMaterial({ color: '#d99a94', roughness: 0.8 })
  const body = bunch(furry(ball(0.2, 0.1, 0.155), coat))
  body.position.y = 0.095
  const head = bunch(furry(ball(0.082, 0.072, 0.076), coat, 0.01))
  const muzzle = furry(ball(0.038, 0.026, 0.026), pale, 0.007)
  muzzle.position.set(0, -0.02, 0.066)
  head.add(muzzle, spot(ball(0.009, 0.007, 0.006), pink, [0, -0.006, 0.099]))
  for (const side of [-1, 1]) {
    const ear = furry(new THREE.ConeGeometry(0.03, 0.058, 14, 3), coat, 0.006)
    ear.position.set(side * 0.047, 0.07, 0.005)
    ear.rotation.z = -side * 0.28
    head.add(ear)
  }
  const shut = bunch()
  const open = bunch()
  for (const side of [-1, 1]) {
    shut.add(
      spot(
        tube(
          [-1, 0, 1].map((t) => [side * 0.034 + t * 0.014, 0.012 - (1 - t * t) * 0.007, 0.084]),
          0.0028,
          { steps: 10 },
        ),
        line,
      ),
    )
    open.add(spot(ball(0.0115, 0.0135, 0.007), line, [side * 0.034, 0.014, 0.08]))
  }
  head.add(shut, open)
  const tail = furry(
    tube(
      [
        [-0.17, 0, -0.04],
        [-0.2, -0.03, 0.08],
        [-0.12, -0.05, 0.18],
        [0.02, -0.05, 0.2],
      ],
      0.026,
      { steps: 26, sides: 12 },
    ),
    coat,
    0.01,
  )
  body.add(tail)
  const root = bunch(body, head)
  root.position.set(CAT.x, 0.024, CAT.z)
  root.rotation.y = CAT.face

  let until = 0
  let next = 40
  let up = 0
  return {
    root,
    /** Whether it is held, the point to hold it at, and which way whoever holds it faces. */
    hold: hopper(root),
    wake: (now) => (until = now + AWAKE),
    get awake() {
      return up > 0.5
    },
    update(now, dt) {
      if (now > next) {
        until = now + 3
        next = now + 45 + Math.random() * 60
      }
      const wants = now < until ? 1 : 0
      up += (wants - up) * (1 - Math.exp(-dt * 5))
      body.scale.y = 1 + Math.sin(now * 1.5) * 0.025
      head.position.set(0.13, 0.1 + up * 0.085, 0.11)
      head.rotation.set((1 - up) * 0.35, up * Math.sin(now * 1.1) * 0.25, (1 - up) * -0.35)
      tail.rotation.y = up * Math.sin(now * 3) * 0.12
      open.visible = up > 0.4
      shut.visible = !open.visible
    },
  }
}

/** A dog, lying with its head on its paws. It looks up and wags its tail when somebody comes near. */
export function makeDog({ coat, pale } = {}) {
  coat ??= '#b9793f'
  pale ??= '#f3e6d0'
  const dark = new THREE.MeshStandardMaterial({ color: '#2f2723', roughness: 0.4 })
  const tongue = new THREE.MeshStandardMaterial({ color: '#d9837f', roughness: 0.7 })
  const body = bunch(furry(ball(0.15, 0.125, 0.25), coat, 0.018))
  body.position.set(0, 0.125, -0.06)
  for (const side of [-1, 1]) {
    const thigh = furry(ball(0.075, 0.09, 0.115), coat, 0.014)
    thigh.position.set(side * 0.125, -0.035, -0.13)
    const foot = furry(ball(0.036, 0.03, 0.07), pale, 0.007)
    foot.position.set(side * 0.155, -0.095, 0.0)
    body.add(thigh, foot)
  }
  const chest = furry(ball(0.1, 0.1, 0.09), pale, 0.014)
  chest.position.set(0, -0.005, 0.17)
  body.add(chest)
  const root = bunch(body)
  for (const side of [-1, 1]) {
    const leg = furry(ball(0.036, 0.034, 0.14), coat, 0.009)
    leg.position.set(side * 0.075, 0.036, 0.2)
    const paw = furry(ball(0.04, 0.032, 0.05), pale, 0.007)
    paw.position.set(side * 0.075, 0.034, 0.32)
    root.add(leg, paw)
  }
  const head = bunch(furry(ball(0.105, 0.095, 0.1), coat, 0.012))
  const muzzle = furry(ball(0.052, 0.042, 0.062), pale, 0.007)
  muzzle.position.set(0, -0.028, 0.1)
  head.add(muzzle, spot(ball(0.02, 0.015, 0.013), dark, [0, -0.008, 0.165]))
  const lick = spot(ball(0.018, 0.006, 0.03), tongue, [0, -0.066, 0.14], [0.5, 0, 0])
  head.add(lick)
  // Ears that hang down, each turning about where it joins
  const ears = [-1, 1].map((side) => {
    const flap = furry(ball(0.024, 0.08, 0.05), coat, 0.012)
    flap.position.y = -0.06
    const ear = bunch(flap)
    ear.position.set(side * 0.095, 0.05, 0)
    ear.rotation.z = side * 0.25
    head.add(ear)
    return ear
  })
  const shut = bunch()
  const open = bunch()
  for (const side of [-1, 1]) {
    shut.add(
      spot(
        tube(
          [-1, 0, 1].map((t) => [side * 0.044 + t * 0.017, 0.018 - (1 - t * t) * 0.008, 0.1]),
          0.0035,
          { steps: 10 },
        ),
        dark,
      ),
    )
    open.add(spot(ball(0.0145, 0.0165, 0.009), dark, [side * 0.044, 0.02, 0.095]))
  }
  head.add(shut, open)
  root.add(head)
  const tail = bunch(
    furry(
      tube(
        [
          [0, 0, 0],
          [0, 0.03, -0.09],
          [0, 0.1, -0.15],
          [0, 0.18, -0.16],
        ],
        0.024,
        { steps: 22, sides: 12 },
      ),
      coat,
      0.016,
    ),
  )
  tail.position.set(0, 0.14, -0.28)
  root.add(tail)

  let until = 0
  let next = 25
  let up = 0
  return {
    root,
    wake: (now) => (until = now + AWAKE),
    get awake() {
      return up > 0.5
    },
    update(now, dt, near = false) {
      if (near) until = Math.max(until, now + 0.6)
      if (now > next) {
        until = Math.max(until, now + 3)
        next = now + 30 + Math.random() * 50
      }
      up += ((now < until ? 1 : 0) - up) * (1 - Math.exp(-dt * 4))
      body.scale.y = 1 + Math.sin(now * 1.7) * 0.02
      head.position.set(0, 0.125 + up * 0.17, 0.22)
      head.rotation.set(
        (1 - up) * 0.14,
        up * Math.sin(now * 0.9) * 0.3,
        up * Math.sin(now * 0.6) * 0.14,
      )
      for (const [i, ear] of ears.entries()) ear.rotation.x = up * Math.sin(now * 2.2 + i) * 0.08
      // Half asleep, it still gives a slow thump now and then.
      const wag = Math.max(up, Math.max(0, Math.sin(now * 0.31) - 0.93) * 8)
      tail.rotation.set(up * 0.35 - 0.3, Math.sin(now * (up > 0.3 ? 13 : 5)) * 0.55 * wag, 0)
      lick.visible = up > 0.6
      open.visible = up > 0.35
      shut.visible = !open.visible
    },
  }
}
