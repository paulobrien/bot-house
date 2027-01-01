import * as THREE from 'three'

export const furUniforms = { uTime: { value: 0 } }

/** Draws all the fur in something with only a share of its layers, which is quicker. */
export const thin = (thing, share) => thing.traverse((each) => each.userData.thin?.(share))

/** A shape that bends with an arm. */
export function bending(geometry, material, skeleton) {
  const mesh = new THREE.SkinnedMesh(geometry, material)
  mesh.bind(skeleton, new THREE.Matrix4())
  mesh.frustumCulled = false
  // Its size at rest will do, and working it out each time is slow.
  mesh.boundingBox = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position)
  mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new THREE.Sphere())
  return mesh
}

/**
 * Fur is the same shape drawn many times, each a little further out, with most of it cut away.
 * `face` leaves a bare patch: its height, half its width and height, and how square it is.
 * `hides` leaves out the fur that is marked as being beneath clothes.
 */
export function fur(
  geometry,
  {
    length = 0.021,
    face,
    colour = '#f5dcc3',
    shells = 24,
    fine = 125,
    shadow = true,
    hides = false,
    marked = false,
    skeleton = null,
  } = {},
) {
  const material = new THREE.MeshStandardMaterial({
    color: colour,
    roughness: 1,
    vertexColors: marked,
  })
  const n = (x) => x.toFixed(4)
  // The ends of a scarf move out of the way, and the fur has to move with the cloth and not in to it.
  const folds = Boolean(geometry.morphAttributes.position) && !skeleton
  if (folds && !geometry.morphTargetsRelative) {
    for (const name of ['position', 'normal']) {
      const from = geometry.attributes[name].array
      for (const { array } of geometry.morphAttributes[name] ?? [])
        for (let i = 0; i < array.length; i++) array[i] -= from[i]
    }
    geometry.morphTargetsRelative = true
  }
  const last = { value: shells - 1 }
  const uniforms = { uLast: last, uLength: { value: length }, uFine: { value: fine } }
  // Without this, shapes with different settings would share one program. Making one is slow, so all
  // that can be a number that is given to it is.
  material.customProgramCacheKey = () =>
    `fur ${face ? Object.values(face).join() : ''} ${hides} ${folds}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, furUniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime; uniform float uLast; uniform float uLength; varying float vH; varying vec3 vP;${hides ? ' attribute vec2 hide; varying vec2 vHide;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `${hides ? '\n        vHide = hide;' : ''}
        vH = float(gl_InstanceID) / uLast;
        vP = position;
        vec3 lean = vec3(sin(uTime * 1.3 + position.y * 7.0) * .12, -.55, cos(uTime * 1.1 + position.x * 6.0) * .1);
        vec3 transformed = position + (${folds ? 'objectNormal' : 'normal'} * vH + lean * vH * vH) * uLength;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFine; varying float vH; varying vec3 vP;${hides ? ' varying vec2 vHide;' : ''}
        vec3 hash3(vec3 p) {
          p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33);
          return fract((p.xxy + p.yxx) * p.zyx);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${
          face
            ? `{
          vec2 f = abs(vec2((vP.x - ${n(face.x ?? 0)}) / ${n(face.w)}, (vP.y - ${n(face.y)}) / ${n(face.h)}));
          float edge = 1.0 + (hash3(floor(vP * 90.0)).x - .5) * .05;
          if (vP.z > 0.0 && pow(f.x, ${n(face.round)}) + pow(f.y, ${n(face.round)}) < edge) discard;
        }`
            : ''
        }
        ${hides ? 'if (vHide.y > .5 || (vH > 0.0 && vHide.x > .5)) discard;' : ''}
        vec3 q = vP * uFine;
        vec3 id = floor(q);
        vec3 r = hash3(id + 7.0);
        float d = length(fract(q) - .5 - (r - .5) * .5);
        if (vH > 0.0 && (r.x * .75 + .25 < vH || d > mix(.72, .16, vH))) discard;
        float clump = sin(vP.x * 23.0 + sin(vP.y * 17.0) * 2.0) * sin(vP.y * 19.0 + vP.z * 21.0);
        diffuseColor.rgb *= mix(.8, 1.08, vH) * (1.0 + clump * .035 + (r.y - .5) * .09);`,
      )
  }
  let mesh
  if (skeleton) {
    // Fur that bends: the same shape, repeated without a place for each copy.
    const many = new THREE.InstancedBufferGeometry()
    many.index = geometry.index
    Object.assign(many.attributes, geometry.attributes)
    many.instanceCount = shells
    mesh = bending(many, material, skeleton)
  } else {
    mesh = new THREE.InstancedMesh(geometry, material, shells)
    const same = new THREE.Matrix4()
    for (let i = 0; i < shells; i++) mesh.setMatrixAt(i, same)
    // A repeated shape is not given this by itself. All of the copies move alike.
    if (folds) mesh.morphTargetInfluences = [0]
  }
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  const group = new THREE.Group()
  group.userData.thin = (share) => {
    const count = Math.min(shells, Math.max(5, Math.round(shells * share)))
    last.value = count - 1
    if (skeleton) mesh.geometry.instanceCount = count
    else mesh.count = count
  }
  group.add(mesh)
  if (shadow) {
    // One plain copy throws the shadow, which costs far less.
    const plain = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    const shade = skeleton ? bending(geometry, plain, skeleton) : new THREE.Mesh(geometry, plain)
    shade.castShadow = true
    group.add(shade)
  }
  return group
}
