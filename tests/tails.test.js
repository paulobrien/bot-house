import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { readCharacter } from '../src/room/scene/character.js'
import { shapeCharacter } from '../src/room/scene/shaping.js'
import { findTails, makeSwing } from '../src/room/scene/tails.js'

const LONG = [
  [0, 0.36, -0.16, 0.05],
  [0.1, 0.2, -0.36, 0.055],
  [0.3, 0.12, -0.46, 0.055],
  [0.52, 0.2, -0.44, 0.05],
  [0.62, 0.42, -0.4, 0.045],
  [0.56, 0.66, -0.38, 0.04],
  [0.44, 0.78, -0.38, 0.01],
]

/** The tails of the cat, after `change` has been made to its own. */
function tailsOf(change = () => {}) {
  const file = JSON.parse(readFileSync('tests/characters/cat.json', 'utf8'))
  change(
    file.parts.find((p) => p.name === 'tail'),
    file,
  )
  const { character, problems } = readCharacter(file)
  assert.deepEqual(problems, [])
  return findTails(shapeCharacter(character).made, character.parts)
}

/** Where the bones of a tail are, and its tip. */
function bonesOf({ bones, long }) {
  bones[0].updateMatrixWorld(true)
  const at = bones.map((bone) => bone.getWorldPosition(new THREE.Vector3()))
  return { at, reach: long }
}

const still = { x: 0, y: 0, z: 0, face: 0, lean: 0, tilt: 0, curl: {}, wag: 0, calm: false }

test('it finds a tail by its name and place, and leaves other things alone', () => {
  assert.equal(tailsOf().tails.length, 1)
  assert.equal(tailsOf((tail) => (tail.name = 'bushyTail')).tails.length, 1)
  assert.equal(tailsOf((tail) => (tail.name = 'ponytail')).tails.length, 0)
  assert.equal(tailsOf((tail) => (tail.name = 'rope')).tails.length, 0)
  assert.equal(tailsOf((tail) => (tail.on = 'head')).tails.length, 0)
})

test('a tail can be written from its tip, and two can be a pair', () => {
  const start = (tail) => bonesOf(tail).at[0]
  const usual = start(tailsOf().tails[0])
  const other = start(tailsOf((tail) => tail.points.reverse()).tails[0])
  assert.ok(usual.distanceTo(other) < 0.01)
  const pair = tailsOf((tail) => (tail.mirror = true)).tails
  assert.equal(pair.length, 2)
  assert.ok(start(pair[0]).x * start(pair[1]).x < 0)
})

test('what is fixed to a tail moves with it', () => {
  const { of } = tailsOf((tail, { parts }) =>
    parts.push({
      name: 'tail bow',
      on: 'body',
      shape: 'ball',
      material: tail.material,
      at: [0.4, 0.64, -0.29],
      size: [0.05, 0.05, 0.05],
    }),
  )
  assert.equal(of.size, 2)
  // As it is drawn, which failed for what is not part of the tail itself.
  for (const [m, { tail, own }] of of) {
    const { skinIndex, skinWeight } = tail.skin(m.geometry.clone(), own).attributes
    assert.equal(skinIndex.count, m.geometry.attributes.position.count)
    for (let i = 0; i < skinWeight.count; i++)
      assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 0.01)
  }
})

test('it sways, and comes to no harm when the character is moved suddenly', () => {
  const { tails } = tailsOf()
  const swing = makeSwing()
  const tips = []
  for (let i = 0; i < 400; i++) {
    const jump = i % 50 === 0 ? 3 : 0
    swing(tails, { ...still, x: jump, y: jump, face: jump, tilt: jump }, i / 10, 0.1)
    tips.push(bonesOf(tails[0]).at.at(-1))
  }
  const rest = bonesOf(tailsOf().tails[0]).at.at(-1)
  assert.ok(tips.every((tip) => tip.distanceTo(rest) < 0.7))
  assert.ok(new Set(tips.map((tip) => tip.x.toFixed(2))).size > 5)
})

test('even a long tail stays clear of the furniture', () => {
  for (const points of [undefined, LONG]) {
    const [tail] = tailsOf((it) => (it.points = points ?? it.points)).tails
    const curled = (name) => {
      tail.pose({ [name]: 1 })
      return bonesOf(tail).at
    }
    // The arms of the armchair are 0.3 high, and 0.36 to 0.56 out. It may hang down in front of them.
    for (const { x, y, z } of curled('armchair'))
      assert.ok(Math.abs(x) < 0.34 || z > 0.26 || y > 0.3, `armchair: ${[x, y, z]}`)
    // The floor is at most 0.2 below at the desk, and the foot of the bed is just past the feet.
    for (const { y } of curled('desk')) assert.ok(y > -0.05, `desk: ${y}`)
    for (const { x, y } of curled('lying'))
      assert.ok(y > -0.12 && Math.abs(x) < 0.35, `lying: ${[x, y]}`)
  }
})

test('only a very thick tail is left out in bed', () => {
  assert.equal(tailsOf().tails[0].fitsBed, true)
  const thick = tailsOf((tail) => (tail.points = LONG.map(([x, y, z, r]) => [x, y, z, r * 3])))
  assert.equal(thick.tails[0].fitsBed, false)
})
