import * as THREE from 'three'
import { fur } from './fur.js'
import { bunch, spot, tube } from './shapes.js'

/** Where the cat sleeps, on the edge of the rug. */
export const CAT = { x: -0.32, z: 1.62, face: 0.95 }
const AWAKE = 5

const ball = (x, y, z) => new THREE.SphereGeometry(1, 28, 20).scale(x, y, z)
const furry = (geometry, colour, length = 0.014) =>
  fur(geometry, { colour, length, shells: 12, fine: 170 })

/** A cat, curled up asleep. It looks up when someone touches it, and now and then by itself. */
export function makeCat() {
  const [coat, pale, dark] = ['#8f8780', '#efe7dc', '#3b3532']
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
