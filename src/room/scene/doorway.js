import * as THREE from 'three'
import { DOOR } from './things.js'

/** The thickness of a wall. The far side of one room's is where the next room begins. */
const WALL = 0.18
/** Out of one door, and in to the room by another. */
const ACROSS = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -WALL)
/** The outline of a doorway, on both sides of the wall, around the middle of the door. */
const CORNERS = [-1, 1].flatMap((x) =>
  [-1, 1].flatMap((y) =>
    [0, -WALL].map((z) => new THREE.Vector3((x * DOOR.wide) / 2, (y * DOOR.high) / 2, z)),
  ),
)
const REF = 8

/**
 * Draws the next room where it can be seen through a doorway, from where the camera would be if the
 * two rooms were joined there. That is worked out from the two doors, as a door may lead to a room
 * that is not beside it. It goes first, and the room that the doorway is in is drawn over it.
 */
export function makeDoorway(renderer) {
  const eye = new THREE.PerspectiveCamera()
  eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false
  const hole = new THREE.Mesh(
    new THREE.PlaneGeometry(DOOR.wide, DOOR.high),
    new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilRef: REF,
      stencilZPass: THREE.ReplaceStencilOp,
    }),
  )
  hole.matrixAutoUpdate = false
  // As near as can be, all around the hole, so that nothing is drawn there.
  const around = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: 'void main() { gl_Position = vec4(position.xy, -1.0, 1.0); }',
      fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
      colorWrite: false,
      depthFunc: THREE.AlwaysDepth,
      stencilWrite: true,
      stencilRef: REF,
      stencilFunc: THREE.NotEqualStencilFunc,
    }),
  )
  around.frustumCulled = false
  hole.renderOrder = 0
  around.renderOrder = 1
  const cover = new THREE.Scene()
  cover.add(hole, around)

  const [size, corner, plane] = [new THREE.Vector2(), new THREE.Vector3(), new THREE.Plane()]
  const [side, q] = [new THREE.Vector4(), new THREE.Vector4()]
  /** The part of the picture that the doorway is in, or null if it cannot be seen from there. */
  function partOf(from, camera) {
    if (corner.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inside).z <= 0) return null
    renderer.getSize(size)
    let [left, right, low, high] = [1, -1, 1, -1]
    for (const each of CORNERS) {
      corner.copy(each).applyMatrix4(from).project(camera)
      left = Math.min(left, corner.x)
      right = Math.max(right, corner.x)
      low = Math.min(low, corner.y)
      high = Math.max(high, corner.y)
    }
    const [l, r, b, t] = [left, right, low, high].map((v) => Math.min(1, Math.max(-1, v)))
    if (l >= r || b >= t) return null
    const across = (v) => ((v + 1) / 2) * size.x
    const up = (v) => ((v + 1) / 2) * size.y
    return [Math.floor(across(l)), Math.floor(up(b)), across(r - l - 1) + 2, up(t - b - 1) + 2]
  }
  /** Leaves out what is between the camera and the far door, such as the wall that it is in. */
  function startAt(door) {
    plane.normal.set(0, 0, 1)
    plane.constant = -0.004
    plane.applyMatrix4(door).applyMatrix4(eye.matrixWorldInverse)
    side.set(...plane.normal, plane.constant)
    const p = eye.projectionMatrix.elements
    q.set(
      (Math.sign(side.x) + p[8]) / p[0],
      (Math.sign(side.y) + p[9]) / p[5],
      -1,
      (1 + p[10]) / p[14],
    )
    side.multiplyScalar(2 / side.dot(q))
    ;[p[2], p[6], p[10], p[14]] = [side.x, side.y, side.z + 1, side.w]
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  }

  const inside = new THREE.Matrix4()
  /** `from` is the door in the room that is seen from `camera`, and `to` the one in `scene`. */
  function look(camera, from, to, scene) {
    inside.copy(from).invert()
    const part = partOf(from, camera)
    if (!part) return
    renderer.setScissor(...part)
    renderer.setScissorTest(true)
    renderer.clear(false, true, true)
    hole.matrix.copy(from)
    renderer.render(cover, camera)
    renderer.clearStencil()
    eye.matrixWorld.copy(to).multiply(ACROSS).multiply(inside).multiply(camera.matrixWorld)
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert()
    eye.projectionMatrix.copy(camera.projectionMatrix)
    startAt(to)
    renderer.render(scene, eye)
    renderer.setScissorTest(false)
    renderer.clear(false, true, true)
  }
  look.dispose = () => {
    for (const { geometry, material } of [hole, around]) {
      geometry.dispose()
      material.dispose()
    }
  }
  return look
}
