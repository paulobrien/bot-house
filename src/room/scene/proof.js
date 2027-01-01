import * as THREE from 'three'
import { makeFigure } from './figure.js'
import { laptop, onKeys, onLap } from './laptop.js'
import { bunch } from './shapes.js'

/** Each view: a name, which way round, the expression, and how it stands. */
const VIEWS = [
  ['Front', 0],
  ['Three-quarter', -0.6],
  ['Side', -Math.PI / 2],
  ['Back', Math.PI],
  ['Face, normal', 0, { near: true }],
  ['Face, smile', 0, { near: true, show: 'smile' }],
  ['Face, grin', 0, { near: true, show: 'grin' }],
  ['Face, asleep', 0, { near: true, show: 'asleep' }],
  ['Wave', 0, { when: 'wave', show: 'smile', arms: [0.4, 2.6] }],
  ['Walk', -0.9, { when: 'walk', swing: 0.45 }],
  ['Work', -0.5, { when: 'work', sit: true }],
  ['Sleep', 1.9, { when: 'sleep', show: 'asleep', lie: true }],
]

/** Draws a character from every side on one picture, to compare with the pictures it was made from. */
export function proofSheet(renderer, character, environment, { cell = 420 } = {}) {
  const label = 30
  const [wide, tall] = [4, 3]
  const canvas = Object.assign(document.createElement('canvas'), {
    width: cell * wide,
    height: (cell + label) * tall,
  })
  const c = canvas.getContext('2d')
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, canvas.width, canvas.height)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#e9e6e1')
  scene.environment = environment
  scene.environmentIntensity = 0.42
  const sun = new THREE.DirectionalLight('#fff4e6', 1.35)
  sun.position.set(1.6, 2.8, 3)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, {
    left: -1.2,
    right: 1.2,
    top: 1.6,
    bottom: -0.6,
    near: 0.5,
    far: 8,
  })
  sun.shadow.normalBias = 0.02
  scene.add(sun, new THREE.HemisphereLight('#ffffff', '#cdbfae', 0.25))
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3, 40).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#dcd7cf', roughness: 1 }),
  )
  floor.receiveShadow = true
  scene.add(floor)
  const fig = makeFigure(character)
  const lap = laptop(character.laptop)
  onLap(lap, fig)
  const point = new THREE.Vector3()
  const whole = bunch(fig.body, ...fig.legs, lap)
  scene.add(whole)
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20)
  const target = new THREE.WebGLRenderTarget(cell, cell, {
    samples: 4,
    colorSpace: THREE.SRGBColorSpace,
  })
  const kept = [renderer.getRenderTarget(), renderer.shadowMap.needsUpdate]
  const pixels = new Uint8Array(cell * cell * 4)
  const box = new THREE.Box3()
  for (const [
    i,
    [name, round, { near, show = 'normal', when = 'idle', arms, swing, sit, lie } = {}],
  ] of VIEWS.entries()) {
    fig.show(show)
    for (const { when: times, object, tail } of fig.items)
      object.visible = times.includes(when) && !(lie && tail && !tail.fitsBed)
    const holding = fig.inHand.some(({ when: times }) => times.includes(when))
    for (const { when: times, object } of fig.inHand) object.visible = times.includes(when)
    if (fig.held) fig.held.visible = holding
    lap.visible = Boolean(sit)
    const [left, right] =
      arms ?? (sit ? [-0.12, -0.12] : holding ? [0.09, 0.09] : [fig.rest, fig.rest])
    const forward = sit || holding ? 0.98 : 0
    fig.arms[0].swing(left, swing ?? forward, 0.1)
    fig.arms[1].swing(right, swing ? -swing : forward, 0.1)
    if (sit) for (const [k, a] of fig.arms.entries()) a.reach(onKeys(point, k ? 1 : -1, fig))
    for (const tail of fig.tails) tail.pose({ edge: sit ? 1 : 0, lying: lie ? 1 : 0 })
    fig.tuck(sit || lie || holding ? 1 : 0)
    for (const leg of fig.legs) {
      leg.position.y = fig.hip
      leg.rotation.x = sit ? -1.42 : 0
    }
    whole.rotation.set(lie ? -Math.PI / 2 : 0, 0, 0)
    whole.position.set(0, lie ? 0.35 : 0, 0)
    const turned = bunch(whole)
    turned.rotation.y = round
    scene.add(turned)
    if (near) {
      const [x, y] = [0, character.face.eyes.at[1] - 0.03]
      camera.position.set(x, y, 2.1)
      camera.lookAt(x, y, 0)
    } else {
      turned.updateMatrixWorld(true)
      box.makeEmpty()
      box.setFromObject(turned)
      const [mid, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())]
      const away =
        (Math.max(1.35, size.y, size.x) / 2 / Math.tan((12 * Math.PI) / 180)) * 1.08 + size.z / 2
      camera.position.set(mid.x, mid.y + (lie ? 1.6 : 0.25), away)
      camera.lookAt(mid.x, mid.y, 0)
    }
    renderer.setRenderTarget(target)
    renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, cell, cell, pixels)
    // The picture comes back upside down, and without the colours having been made ready for a screen.
    const image = c.createImageData(cell, cell)
    for (let y = 0; y < cell; y++)
      image.data.set(
        pixels.subarray((cell - 1 - y) * cell * 4, (cell - y) * cell * 4),
        y * cell * 4,
      )
    const [x, y] = [(i % wide) * cell, Math.floor(i / wide) * (cell + label)]
    c.putImageData(image, x, y + label)
    c.fillStyle = '#1b1b1b'
    c.font = '600 17px system-ui, sans-serif'
    c.fillText(name, x + 10, y + 21)
    scene.add(whole)
    turned.removeFromParent()
  }
  renderer.setRenderTarget(kept[0])
  renderer.shadowMap.needsUpdate = true
  target.dispose()
  scene.traverse((m) => {
    m.geometry?.dispose()
    m.material?.map?.dispose()
    m.material?.dispose?.()
    m.skeleton?.dispose()
    if (m.isInstancedMesh || m.isDirectionalLight) m.dispose?.()
  })
  return canvas
}
