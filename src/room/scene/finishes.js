import * as THREE from 'three'
import { grain, paint } from './paint.js'

const TAU = Math.PI * 2
function drawPattern(c, w, { style, colour }) {
  c.fillStyle = c.strokeStyle = colour
  const blob = (x, y, r) => (c.beginPath(), c.arc(x, y, r, 0, TAU), c.fill())
  const outline = (x, y, r, rule) => {
    c.beginPath()
    for (let i = 0; i <= 60; i++)
      c.lineTo(...rule((i / 60) * TAU).map((v, k) => (k ? y : x) + v * r))
    c.fill()
  }
  // Drawn at the edges twice, so that the pattern repeats without a join.
  const twice = (draw) => {
    draw(w * 0.25, w * 0.25)
    draw(w * 0.75, w * 0.75)
  }
  const styles = {
    hoops: () => c.fillRect(0, 0, w, w / 2),
    stripes: () => c.fillRect(0, 0, w / 2, w),
    checks: () => {
      c.globalAlpha = 0.5
      c.fillRect(0, 0, w, w / 2)
      c.fillRect(0, 0, w / 2, w)
      c.globalAlpha = 1
    },
    spots: () => twice((x, y) => blob(x, y, w * 0.13)),
    stars: () =>
      twice((x, y) =>
        outline(x, y, w * 0.2, (a) => {
          const r = 0.72 + 0.28 * Math.cos(5 * a)
          return [Math.sin(a) * r, Math.cos(a) * r]
        }),
      ),
    hearts: () =>
      twice((x, y) =>
        outline(x, y, w * 0.18, (a) => [
          Math.sin(a) ** 3,
          -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16,
        ]),
      ),
    clouds: () =>
      twice((x, y) => {
        for (const [dx, dy, r] of [
          [-0.1, 0.02, 0.07],
          [0, -0.03, 0.1],
          [0.1, 0.02, 0.075],
          [0, 0.04, 0.07],
        ])
          blob(x + dx * w, y + dy * w, r * w)
      }),
    knit: () => {
      c.lineWidth = w * 0.09
      c.lineCap = 'round'
      for (let i = 0; i < 4; i++)
        for (let k = -1; k < 5; k++) {
          const [x, y, s] = [(i + 0.5) * (w / 4), k * (w / 4), w / 4]
          c.beginPath()
          c.moveTo(x - s * 0.38, y)
          c.lineTo(x, y + s * 0.6)
          c.lineTo(x + s * 0.38, y)
          c.stroke()
        }
    },
  }
  styles[style]()
}

const glass = ({ colour, second = '#fff1cf' }) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { a: { value: new THREE.Color(colour) }, b: { value: new THREE.Color(second) } },
    // It bends, folds and has marks on it, as everything else can.
    vertexShader: `varying vec3 n; varying vec3 e; varying float y;
      #include <common>
      #include <color_pars_vertex>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      void main() {
        #include <color_vertex>
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        n = normalize(transformedNormal);
        e = normalize(-mvPosition.xyz);
        y = objectNormal.y;
      }`,
    fragmentShader: `#include <common>
      #include <color_pars_fragment>
      uniform vec3 a; uniform vec3 b; varying vec3 n; varying vec3 e; varying float y;
      void main() {
        float rim = pow(1. - max(0., dot(normalize(n), normalize(e))), 2.2);
        float low = smoothstep(.1, -1., y);
        float shine = smoothstep(.965, .99, dot(normalize(n), normalize(vec3(-.5, .6, .65))));
        vec3 c = mix(a, b, low) * (.8 + rim * .6 + low * .5);
        float solid = .16 + rim * .8 + low * .6;
        #ifdef USE_COLOR
          // A mark is paint on the glass, so less can be seen through it.
          float mark = smoothstep(.02, .2, distance(vColor.rgb, vec3(1.)));
          c = mix(c, a * vColor.rgb, mark);
          solid = mix(solid, .85, mark);
        #endif
        gl_FragColor = vec4(c + shine, min(1., solid + shine * .7));
        #include <colorspace_fragment>
      }`,
  })

export const finishOf = {
  /** How much of a shape one copy of the picture covers. */
  tile: ({ pattern }) => pattern?.size ?? 0.35,
  material(m) {
    if (m.finish === 'glass') return glass(m)
    if (m.finish === 'glow')
      return new THREE.MeshBasicMaterial({ color: m.colour, toneMapped: false })
    if (m.finish === 'shiny')
      return new THREE.MeshPhysicalMaterial({
        color: m.colour,
        roughness: 0.25,
        clearcoat: 1,
        side: THREE.DoubleSide,
      })
    if (m.finish === 'smooth' && !m.pattern)
      return new THREE.MeshStandardMaterial({
        color: m.colour,
        roughness: 0.9,
        side: THREE.DoubleSide,
      })
    const map = paint(
      256,
      256,
      (c, w, h) => {
        c.fillStyle = m.colour
        c.fillRect(0, 0, w, h)
        if (m.pattern) drawPattern(c, w, m.pattern)
        if (m.finish === 'cloth') grain(c, w, h, 0.09, 14000)
      },
      { repeat: [1, 1] },
    )
    return new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide })
  },
  /** Words in one colour with nothing behind them, stretched a little to fill the space they are given. */
  words({ words, width, height }, colour) {
    const high = 128
    const wide = Math.round(Math.min(2048, Math.max(64, (high * width) / height)))
    const map = paint(
      wide,
      high,
      (c, w, h) => {
        c.clearRect(0, 0, w, h)
        c.fillStyle = colour
        c.font = '800 100px "Arial Black", Arial, "Helvetica Neue", sans-serif'
        c.textAlign = 'left'
        c.textBaseline = 'alphabetic'
        const m = c.measureText(words)
        const [left, right, up, down] = [
          m.actualBoundingBoxLeft,
          m.actualBoundingBoxRight,
          m.actualBoundingBoxAscent,
          m.actualBoundingBoxDescent,
        ]
        c.setTransform(
          (w * 0.96) / (left + right),
          0,
          0,
          (h * 0.92) / (up + down),
          w * 0.02 + (left * w * 0.96) / (left + right),
          h * 0.04 + (up * h * 0.92) / (up + down),
        )
        c.fillText(words, 0, 0)
        c.setTransform(1, 0, 0, 1, 0, 0)
      },
      { repeat: [1, 1] },
    )
    map.anisotropy = 8
    return new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.9,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  },
  sparkles(geometry, colour) {
    const map = paint(64, 64, (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.25, 'rgba(255,255,255,.7)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.clearRect(0, 0, w, w)
      c.fillStyle = g
      c.fillRect(0, 0, w, w)
    })
    const dots = new THREE.Points(
      geometry.clone(),
      new THREE.PointsMaterial({
        map,
        color: colour,
        size: 0.05,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    dots.renderOrder = 3
    return dots
  },
}
