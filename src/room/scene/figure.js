import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeArm, measureArm } from './arms.js'
import { bending, fur } from './fur.js'
import { CHAIR } from './places.js'
import { finishOf } from './finishes.js'
import { isFur, shapeCharacter, shellsFor } from './shaping.js'
import { bunch, sheet, tube } from './shapes.js'
import { findTails } from './tails.js'

const RAD = Math.PI / 180
/** The keyboard on the desk: where its middle is, and how high its keys are. */
export const KEYBOARD = { x: -2.255, y: 0.675, z: CHAIR.z }
/** How high somebody's legs can be to fit under the desk. */
const UNDER_DESK = 0.585
const std = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more })
const arc = (x, y, w, h) => [-1, -0.6, 0, 0.6, 1].map((t) => [x + t * w, y + h * (1 - t * t)])

/** The eyes, mouth, cheeks and bare skin, laid on whatever they are in front of. */
function makeFace({ face, materials, parts }, surface) {
  // Sparkles have a colour in place of a material.
  const lengthOf = (name) => materials[parts.find((p) => p.name === name).material]?.length ?? 0
  const [head, headFur] = [surface(face.on), lengthOf(face.on)]
  const snout = face.muzzle ? surface(face.muzzle) : null
  const onHead = (x, y) =>
    (head.front(x, y) ?? 0) + (face.skin ? Math.min(0.014, headFur * 0.4) : headFur * 0.8)
  const front = (x, y) => {
    const nose = snout?.front(x, y)
    return nose == null
      ? onHead(x, y)
      : Math.max(onHead(x, y), nose + lengthOf(face.muzzle) * 0.6 + 0.001)
  }
  const group = bunch()
  /** A patch that bends with the head. `soft` fades it out towards its edge. */
  const patch = ({ colour, at: [cx, cy], size: [w, h], square = 2, strength = 1 }, lift, soft) => {
    const shape = sheet(96, 28, (u, r) => {
      const a = -u * Math.PI * 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const out = r * (soft ? 1 : 1.1)
      const x = cx + Math.sign(c) * Math.abs(c) ** (2 / square) * w * out
      const y = cy + Math.sign(s) * Math.abs(s) ** (2 / square) * h * out
      return [x, y, onHead(x, y) + lift - (soft ? 0 : 0.02 * out ** 8)]
    })
    const order = shape.index.array
    const n = shape.attributes.normal
    if (n.getZ(20 * 97) < 0) {
      for (let i = 0; i < order.length; i += 3) [order[i], order[i + 1]] = [order[i + 1], order[i]]
      shape.computeVertexNormals()
    }
    if (soft) {
      const [uv, rgba] = [shape.attributes.uv, []]
      const tone = new THREE.Color(colour)
      for (let i = 0; i < uv.count; i++) {
        const r = uv.getY(i)
        rgba.push(
          tone.r,
          tone.g,
          tone.b,
          strength * Math.max(0, (Math.exp(-((r * 2) ** 2)) - 0.018) / 0.982),
        )
      }
      shape.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4))
    }
    const mesh = new THREE.Mesh(
      shape,
      soft
        ? std('#fff', {
            vertexColors: true,
            transparent: true,
            depthWrite: false,
            roughness: 0.85,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          })
        : std(colour, { roughness: 0.85 }),
    )
    mesh.receiveShadow = true
    group.add(mesh)
  }
  if (face.skin) patch(face.skin, 0, false)
  // A soft patch fades to nothing at twice the size that was asked for.
  if (face.cheeks)
    for (const side of [-1, 1])
      patch(
        {
          ...face.cheeks,
          at: [side * face.cheeks.at[0], face.cheeks.at[1]],
          size: face.cheeks.size.map((s) => s * 2),
        },
        0.0012,
        true,
      )

  const ink = std(face.mouth.colour)
  const draw = (points, width = face.mouth.line) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)))
    return new THREE.Mesh(
      tube(
        curve.getPoints(24).map(({ x, y }) => [x, y, front(x, y) + 0.001]),
        width,
        { steps: 28 },
      ),
      ink,
    )
  }
  for (const l of face.lines) group.add(draw(l))

  const {
    at: [gap, high],
    size,
  } = face.eyes
  const shiny = new THREE.MeshPhysicalMaterial({
    color: face.eyes.colour,
    roughness: 0.2,
    clearcoat: 1,
  })
  const white = new THREE.MeshBasicMaterial({ color: '#fff' })
  const eyes = [-1, 1].map((side) => {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(size, 28, 20), shiny)
    bead.scale.set(0.95, 1.06, 0.42)
    const glint = new THREE.Mesh(new THREE.SphereGeometry(size * 0.225, 12, 8), white)
    glint.position.set(size * 0.29, size * 0.44, size * 0.38)
    const eye = bunch(bead, glint)
    const x = side * gap
    eye.position.set(x, high, onHead(x, high))
    eye.rotation.y = Math.atan((onHead(x - 0.01, high) - onHead(x + 0.01, high)) / 0.02) * 0.85
    return eye
  })
  const open = bunch(...eyes)
  const shut = bunch(
    ...[-1, 1].map((side) =>
      draw(
        arc(side * gap, high - size * 0.15, size * 0.95, size * 0.65),
        Math.max(face.mouth.line, size * 0.14),
      ),
    ),
  )

  const {
    at: [mx, my],
    width,
    style,
  } = face.mouth
  const smile = (w, deep) => {
    if (style === 'curve') return bunch(draw(arc(mx, my, w, -deep)))
    const down = width * 0.95
    const half = (s) =>
      draw([
        [mx, my],
        [mx + s * w * 0.35, my - deep],
        [mx + s * w * 0.75, my + 0.002 - deep * 0.7],
        [mx + s * w, my + width * 0.28],
      ])
    return bunch(
      draw([
        [mx, my + down],
        [mx, my + down / 2],
        [mx, my],
      ]),
      half(-1),
      half(1),
    )
  }
  const [small, wide] =
    style === 'curve'
      ? [smile(width, width * 0.44), smile(width * 2.1, width)]
      : [smile(width, width * 0.2), smile(width * 1.45, width * 0.4)]
  const hole = (outline, material, lift) => {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(outline, 24), material)
    m.position.z = lift
    return m
  }
  const grinShape = new THREE.Shape()
  grinShape
    .moveTo(-0.07, 0.03)
    .quadraticCurveTo(0, 0.015, 0.07, 0.03)
    .bezierCurveTo(0.068, -0.052, -0.068, -0.052, -0.07, 0.03)
  const teeth = new THREE.Shape()
  teeth
    .moveTo(-0.054, 0.024)
    .quadraticCurveTo(0, 0.013, 0.054, 0.024)
    .lineTo(0.048, 0.01)
    .quadraticCurveTo(0, 0, -0.048, 0.01)
  const ring = new THREE.Shape()
  ring.absellipse(0, 0, 0.02, 0.029, 0, Math.PI * 2)
  const scale = width / (style === 'curve' ? 0.036 : 0.069)
  const place = (g) => {
    const y = my - 0.018 * scale
    const reach = [-0.06, 0, 0.06].map((x) => front(mx + x * scale * 0.7, y))
    g.position.set(mx, y, Math.max(...reach) + 0.002)
    g.scale.setScalar(scale)
    return g
  }
  const grin = place(bunch(hole(grinShape, ink, 0), hole(teeth, std('#fffaf0'), 0.004)))
  const oh = place(bunch(hole(ring, ink, 0)))
  const sets = {
    normal: [open, small],
    smile: [shut, wide],
    grin: [shut, grin],
    surprised: [open, oh],
    yawn: [shut, oh],
    asleep: [shut, small],
  }
  group.add(open, shut, small, wide, grin, oh)
  return {
    group,
    eyes,
    front,
    mouth: new THREE.Vector3(mx, my, front(mx, my)),
    show(name) {
      for (const it of [open, shut, small, wide, grin, oh]) it.visible = sets[name].includes(it)
    },
  }
}

/** Draws a character that `readCharacter` has accepted. */
export function makeFigure(c) {
  const { made, surface, triangles } = shapeCharacter(c)
  const { neck, shoulder, hip, arms: spread } = c.joints
  const body = bunch()
  const inside = bunch() // moves with the head, and is measured from the floor like everything else
  const turn = bunch(inside)
  turn.position.y = neck ?? 0.75
  inside.position.y = -turn.position.y
  body.add(turn)
  const limb = (x, y) => {
    const inner = bunch()
    inner.position.set(-x, -y, 0)
    const pivot = bunch(inner)
    pivot.position.set(x, y, 0)
    pivot.userData.inner = inner
    return pivot
  }
  const size = measureArm(
    made.filter((m) => m.joint === 'rightArm'),
    shoulder,
  )
  const arms = [-1, 1].map((side) => makeArm(side, shoulder, size))
  const legs = [-1, 1].map((side) => limb(side * hip[0], hip[1]))
  body.add(...arms.map((a) => a.upper))
  const { tails, of: onTail } = findTails(made, c.parts)
  for (const tail of tails) body.add(tail.bones[0])
  const held = made.filter((m) => m.joint === 'held')
  const grip = bunch()
  const holding = bunch(grip)
  if (held.length) {
    const box = new THREE.Box3()
    for (const { geometry } of held)
      box.union(
        geometry.boundingBox ??
          new THREE.Box3().setFromBufferAttribute(geometry.attributes.position),
      )
    box.getCenter(holding.position)
    grip.position.copy(holding.position).negate()
    body.add(holding)
  }
  const homes = {
    body,
    head: inside,
    leftArm: body,
    rightArm: body,
    leftLeg: legs[0].userData.inner,
    rightLeg: legs[1].userData.inner,
    held: grip,
  }

  // Parts that look alike and move together are drawn as one.
  const piles = new Map()
  for (const m of made) {
    const bare = c.face.skin && m.name === c.face.on
    const key = [
      m.joint,
      m.material,
      m.when,
      m.shape === 'sparkles',
      bare,
      m.trim && m.when,
      m.words?.name,
      m.geometry.morphAttributes.position && m.name,
      tails.indexOf(onTail.get(m)?.tail),
    ].join('|')
    piles.set(key, [...(piles.get(key) ?? []), { ...m, bare, ...onTail.get(m) }])
  }
  const items = []
  const inHand = []
  const loose = [] // scarves, whose ends move out of the way of the arms
  for (const pile of piles.values()) {
    const [first] = pile
    // What bends it: an arm, a tail or nothing.
    const rig = { leftArm: arms[0], rightArm: arms[1] }[first.joint] ?? first.tail
    const solid = (g, material) =>
      rig ? bending(g, material, rig.skeleton) : new THREE.Mesh(g, material)
    let object
    if (first.shape === 'sparkles')
      object = bunch(...pile.map((m) => finishOf.sparkles(m.geometry, m.material)))
    else if (first.words) {
      object = solid(
        rig ? rig.skin(first.geometry.clone()) : first.geometry.clone(),
        finishOf.words(first.words, c.materials[first.material].colour),
      )
      object.receiveShadow = true
    } else {
      const material = c.materials[first.material]
      const marked = pile.some((m) => m.geometry.attributes.color)
      const shapes = pile.map((m) => {
        const { geometry } = m
        const g = geometry.clone()
        rig?.skin(g, m.own)
        if (marked && !g.attributes.color)
          g.setAttribute(
            'color',
            new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3),
          )
        const { uv: size, flat } = geometry.userData
        const tile = finishOf.tile(material)
        const uv = g.attributes.uv
        const [a, b] = flat
          ? [1 / tile, 1 / tile]
          : [Math.max(1, Math.round(size[0] / tile)), size[1] / tile]
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b)
        return g
      })
      const g = shapes.length > 1 ? mergeGeometries(shapes) : shapes[0]
      const drawn = (mesh) => {
        if (marked) mesh.material.vertexColors = true
        return mesh
      }
      if (isFur(material)) {
        const { at, size, square } = c.face.skin ?? {}
        object = fur(g, {
          colour: material.colour,
          length: material.length,
          shells: shellsFor(material),
          hides: true,
          marked,
          skeleton: rig?.skeleton,
          fine: material.length >= 0.024 ? 105 : 105 + ((0.024 - material.length) / 0.02) * 155,
          face: first.bare
            ? { x: at[0], y: at[1], w: size[0], h: size[1], round: square }
            : undefined,
        })
        // Fur round an arm or a tail bends with that, and has no ends to move.
        if (g.morphAttributes.position && !rig) loose.push(...object.children)
      } else {
        object = drawn(solid(g, finishOf.material(material)))
        if (g.morphAttributes.position) loose.push(object)
        object.castShadow = !['glass', 'glow'].includes(material.finish)
        object.receiveShadow = object.castShadow
        if (material.finish === 'glass') object.renderOrder = 4
      }
    }
    homes[first.joint].add(object)
    if (first.joint === 'held') inHand.push({ when: first.when, object })
    else items.push({ when: first.when, object, tail: first.tail })
  }
  // The laptop goes on top of the legs, and just clear of whatever is worn in front.
  const desk = new THREE.Vector3(0, hip[1] + 0.1, 0.2)
  let tummy = 0.2
  // How far back someone reaches who is sitting, for the back of the chair.
  let behind = 0.2
  // How far the front of someone lying down is above the mattress, for the blanket.
  let high = 0.4
  for (const m of made) {
    // A tail gets out of the way.
    if (onTail.has(m)) continue
    const { joint, when, geometry } = m
    if (joint === 'body' && when.includes('sleep')) {
      const p = geometry.morphAttributes.position?.[0] ?? geometry.attributes.position
      for (let i = 0; i < p.count; i++)
        if (p.getY(i) < 0.62) high = Math.max(high, Math.min(0.75, p.getZ(i) + 0.27))
    }
    if (!when.includes('work') || !['body', 'rightLeg'].includes(joint)) continue
    const p = geometry.morphAttributes.position?.[0] ?? geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      if (joint === 'body' && Math.abs(x) < 0.15 && y > 0.3 && y < 0.75)
        behind = Math.max(behind, Math.min(0.42, -z))
      if (joint === 'rightLeg') desk.y = Math.max(desk.y, Math.min(0.52, hip[1] + z + 0.03))
      else if (Math.abs(x) < 0.2 && y > 0.44 && y < 0.56)
        tummy = desk.z = Math.max(desk.z, Math.min(0.36, z))
    }
  }
  // Short arms bring it closer, into a soft tummy if need be.
  const reach =
    (size.long * 1.1) ** 2 -
    (shoulder[0] - 0.095) ** 2 -
    (shoulder[1] - desk.y - 0.022 - size.deep * 0.92) ** 2
  desk.z = Math.max(desk.z - 0.1, Math.min(desk.z, Math.sqrt(Math.max(0.03, reach)) - 0.098))
  // At the desk: how high to sit, and how far from the keyboard, for the hands to reach it.
  const sit = Math.min(0.2, Math.max(0.03, UNDER_DESK - desk.y))
  const apart = (stretch) =>
    Math.sqrt(
      Math.max(
        0.04,
        (size.long * stretch) ** 2 -
          (shoulder[0] - 0.1) ** 2 -
          (shoulder[1] + sit - KEYBOARD.y - size.deep * 0.92) ** 2,
      ),
    )
  const away = Math.max(apart(1.12), Math.min(tummy - 0.02, apart(1.32)))
  for (const { geometry } of made) geometry.dispose()

  const face = makeFace(c, surface)
  homes[c.parts.find((p) => p.name === c.face.on).on].add(face.group)
  return {
    body,
    arms,
    legs,
    tails,
    desk,
    high,
    hand: size,
    atDesk: { y: sit, x: KEYBOARD.x + away, behind },
    mouth: face.mouth,
    tuck: (amount) => {
      for (const m of loose) m.morphTargetInfluences[0] = amount
    },
    turn: neck ? turn : null,
    eyes: face.eyes,
    show: face.show,
    items,
    hip: hip[1],
    rest: spread * RAD,
    triangles,
    held: held.length ? holding : null,
    inHand,
  }
}
