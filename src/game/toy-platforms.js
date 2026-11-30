import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { box, piece } from './platform-mesh.js'
import { makeHandheld } from './handheld.js'

const pixel = new THREE.BoxGeometry(1, 1, 1)
const bead = new THREE.SphereGeometry(0.5, 18, 12)
const round = new THREE.CylinderGeometry(0.5, 0.5, 1, 36)
const spool = new THREE.CylinderGeometry(0.5, 0.4, 1, 36)
const cushion = new RoundedBoxGeometry(1, 1, 1, 3, 0.155)
const anvilHead = new RoundedBoxGeometry(1, 1, 1, 2, 0.045)
const coil = new THREE.TorusGeometry(0.5, 0.07, 8, 28).rotateX(-Math.PI / 2)
const handle = new THREE.TorusGeometry(0.5, 0.112, 10, 36)
const earShape = new THREE.Shape()
earShape.moveTo(-0.48, -0.46)
earShape.quadraticCurveTo(-0.54, -0.33, -0.29, 0.34)
earShape.quadraticCurveTo(-0.22, 0.53, -0.08, 0.41)
earShape.lineTo(0.43, -0.31)
earShape.quadraticCurveTo(0.57, -0.48, 0.37, -0.49)
earShape.closePath()
const pointyEar = new THREE.ExtrudeGeometry(earShape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)

const colors = Object.fromEntries(Object.entries({
  bark: 0x3a2b32, buckle: 0xa6a8b9, ironEdge: 0x6c6173, socket: 0x372839,
  spring: 0x6ae1bf, springBase: 0x2a7b74,
  clock: 0xa9aeed, clockEdge: 0x6f73c3, screenRim: 0x484375, clockButton: 0xffb7b2,
  puzzle: 0x362f50, vanilla: 0xffeed2, yellow: 0xffca62, blue: 0x5fa5ee, mint: 0x60d9b3,
  coral: 0xf1788a, mandarin: 0xf4915a, button: 0x9769cb, buttonTop: 0xbe93f6, thread: 0xfce1ee,
  cat: 0xf3ac74, catBase: 0xce795e, rabbit: 0xf7e1f5, rabbitBase: 0xc4a4df, pink: 0xf48eac, ink: 0x41314b,
  capEdge: 0xdfddec, iron: 0x4b485c, forgeEdge: 0x726c86, forgeBase: 0x3d394d,
  heartBacking: 0xd7c4ec, heartPatch: 0xcf5d87, seams: 0xf7dce9,
  oxide: 0xc07048, jade: 0x569c98, label: 0xffefd1, ceramic: 0xeee4fb, espresso: 0x7b493f,
  foam: 0xf2c593, milkTea: 0xcf9d74, teaSeal: 0xc2b1ee, pearl: 0x6d4966,
}).map(([name, color]) => [name, new THREE.MeshStandardMaterial({ color, roughness: 0.68 })]))

colors.forgeEdge.roughness = 0.58
colors.forgeEdge.metalness = 0.12

function solid(parent, geometry, color, x, y, z, width, height, depth) {
  const mesh = piece(parent, geometry, colors[color], x, y, z, width, height, depth)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function hingedLid(parent, { y, z, angle, duration }) {
  const pivot = new THREE.Group()
  pivot.position.set(0, y, z)
  parent.add(pivot)
  let openedAt
  return {
    pivot,
    open(now) { openedAt ??= now },
    update(now, reducedMotion) {
      if (openedAt === undefined) return false
      const progress = reducedMotion ? 1 : THREE.MathUtils.smoothstep(now - openedAt, 0, duration)
      const rotation = angle * progress
      if (pivot.rotation.x === rotation) return false
      pivot.rotation.x = rotation
      return true
    },
  }
}

function pixelMaterial(seed, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 24
  const context = canvas.getContext('2d')
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  paint(context, random)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.magFilter = THREE.NearestFilter
  map.minFilter = THREE.NearestMipmapLinearFilter
  map.anisotropy = 4
  return new THREE.MeshStandardMaterial({ map, roughness: 0.86 })
}

const oak = (seed, endGrain = false) => pixelMaterial(seed, (g, random) => {
  const amber = ['#a47039', '#b47e40', '#b98b4a', '#966436', '#bd874a']
  g.fillStyle = '#795237'
  g.fillRect(0, 0, 24, 24)
  for (let row = 0; row < 4; row += 1) {
    g.fillStyle = amber[row]
    g.fillRect(0, row * 6, 24, 5)
    g.fillStyle = '#c3955b'
    g.fillRect(0, row * 6, 24, 1)
    for (let i = 0; i < 8; i += 1) {
      g.fillStyle = amber[Math.floor(random() * amber.length)]
      g.fillRect(Math.floor(random() * 24), row * 6 + 1 + Math.floor(random() * 4), 1 + Math.floor(random() * 7), 1)
    }
    if (endGrain) {
      const joint = 5 + Math.floor(random() * 14)
      g.fillStyle = '#855530'
      g.fillRect(joint, row * 6 + 1, 1, 4)
    }
  }
})
let chestMaterials

function makeChest(group, { halfX, halfZ, exitDirection }, height) {
  chestMaterials ??= [oak(32), oak(198), oak(61, true)]
  const [sides, end, grain] = chestMaterials
  const w = halfX * 2
  const d = halfZ * 2
  group.rotation.y = exitDirection
  const middle = -(height + 0.235) / 2
  const panelHeight = height - 0.35
  solid(group, pixel, 'bark', 0, middle, 0, w, height - 0.235, d)
  for (const side of [-1, 1]) {
    piece(group, pixel, end, 0, middle, side * (halfZ + 0.004), w - 0.19, panelHeight, 0.012).receiveShadow = true
    piece(group, pixel, sides, side * (halfX + 0.004), middle, 0, 0.012, panelHeight, d - 0.19).receiveShadow = true
  }
  solid(group, pixel, 'socket', 0, -0.23, 0, w - 0.23, 0.04, d - 0.23)
  solid(group, pixel, 'springBase', 0, -0.18, 0, 0.88, 0.08, 0.88)
  for (const y of [-0.16, -0.103, -0.046]) solid(group, coil, 'spring', 0, y, 0, 0.64, 0.56, 0.64)
  const lid = hingedLid(group, { y: -0.18, z: -halfZ, angle: -1.77, duration: 275 })
  solid(lid.pivot, pixel, 'bark', 0, 0.061, halfZ, w + 0.018, 0.232, d + 0.018)
  piece(lid.pivot, pixel, grain, 0, 0.181, halfZ, w - 0.165, 0.012, d - 0.165).receiveShadow = true
  for (const side of [-1, 1]) {
    piece(lid.pivot, pixel, sides, side * (halfX + 0.016), 0.066, halfZ, 0.015, 0.126, d - 0.16)
    piece(lid.pivot, pixel, end, 0, 0.066, halfZ + side * (halfZ + 0.016), w - 0.16, 0.126, 0.015)
    solid(group, pixel, 'ironEdge', side * 0.74, -0.18, -halfZ - 0.042, 0.22, 0.18, 0.12)
    solid(lid.pivot, pixel, 'buckle', side * (halfX + 0.021), -0.03, halfZ + 0.35, 0.098, 0.19, 0.155)
  }
  solid(lid.pivot, pixel, 'ironEdge', 0, 0.004, d + 0.035, 0.26, 0.23, 0.072)
  solid(lid.pivot, pixel, 'buckle', 0, -0.033, d + 0.11, 0.132, 0.212, 0.078)
  return {
    touch(perfect, now) { if (perfect) lid.open(now) },
    update: lid.update,
  }
}

const segments = [
  '4,4 8,0 35,0 39,4 35,8 8,8',
  '41,6 45,10 45,34 41,38 37,34 37,10',
  '41,40 45,44 45,68 41,72 37,68 37,44',
  '4,74 8,70 35,70 39,74 35,78 8,78',
  '4,40 8,44 8,68 4,72 0,68 0,44',
  '4,6 8,10 8,34 4,38 0,34 0,10',
  '5,39 9,35 34,35 38,39 34,43 9,43',
]
const digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']

function makeClock(group, { halfX, halfZ }, height) {
  const w = halfX * 2
  solid(group, box, 'clockEdge', 0, -height + 0.09, 0, w * 0.9, 0.18, halfZ * 1.77)
  solid(group, box, 'clock', 0, -(height - 0.1) / 2, 0, w, height - 0.1, halfZ * 2)
  const screenY = -(height + 0.1) / 2
  solid(group, box, 'screenRim', 0, screenY, halfZ, 2.19, 0.67, 0.095)
  piece(group, box, colors.clockButton, -0.72, -0.18, halfZ + 0.01, 0.23, 0.09, 0.07)
  piece(group, box, colors.vanilla, -0.4, -0.18, halfZ + 0.01, 0.17, 0.09, 0.07)
  const canvas = document.createElement('canvas')
  canvas.width = 284
  canvas.height = 94
  const context = canvas.getContext('2d')
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const display = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 0.55), display)
  glass.position.set(0, screenY, halfZ + 0.05)
  group.add(glass)
  const shapes = segments.map(points => new Path2D(`M${points.replaceAll(' ', ' L')} Z`))
  let lastMinute
  return {
    update() {
      const minute = Math.floor(Date.now() / 60000)
      if (minute === lastMinute) return false
      lastMinute = minute
      const now = new Date()
      const time = String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0')
      context.fillStyle = '#26243b'
      context.fillRect(0, 0, canvas.width, canvas.height)
      for (const [index, left] of [23, 81, 158, 216].entries()) {
        context.save()
        context.translate(left, 8)
        shapes.forEach((path, segment) => {
          context.fillStyle = digits[time[index]].includes('abcdefg'[segment]) ? '#aeffdf' : '#3e4555'
          context.fill(path)
        })
        context.restore()
      }
      context.fillStyle = '#aeffdf'
      context.fillRect(138, 32, 7, 7)
      context.fillRect(138, 55, 7, 7)
      texture.needsUpdate = true
      return true
    },
    dispose() {
      glass.geometry.dispose()
      display.dispose()
      texture.dispose()
    },
  }
}

const puzzlePlastic = new THREE.MeshStandardMaterial({ roughness: colors.puzzle.roughness })

function makePuzzle(group, { halfX, index }, height) {
  const cubie = 2 * halfX / 3
  const rowHeight = height / 3
  const layers = []
  const transform = new THREE.Object3D()
  for (let row = 0; row < 3; row += 1) {
    const pieces = []
    for (let col = -1; col <= 1; col += 1) {
      for (let line = -1; line <= 1; line += 1) {
        const x = col * cubie
        const z = line * cubie
        const half = cubie / 2
        const sticker = cubie * 0.79
        pieces.push(['puzzle', x, 0, z, cubie - 0.014, rowHeight - 0.014, cubie - 0.014])
        if (col) pieces.push([col < 0 ? 'blue' : 'mint', x + col * half, 0, z, 0.026, rowHeight * 0.78, sticker])
        if (line) pieces.push([line < 0 ? 'mandarin' : 'coral', x, 0, z + line * half, sticker, rowHeight * 0.78, 0.026])
        if (row === 2) pieces.push([col === 0 && line === 0 ? 'vanilla' : 'yellow', x, rowHeight / 2 - 0.008, z, sticker, 0.016, sticker])
      }
    }
    const layer = new THREE.InstancedMesh(box, puzzlePlastic, pieces.length)
    pieces.forEach(([color, x, y, z, w, h, d], slot) => {
      transform.position.set(x, y, z)
      transform.scale.set(w, h, d)
      transform.updateMatrix()
      layer.setMatrixAt(slot, transform.matrix)
      layer.setColorAt(slot, colors[color].color)
    })
    layer.castShadow = layer.receiveShadow = true
    layer.position.y = -height + (row + 0.5) * rowHeight
    group.add(layer)
    layers.push(layer)
  }
  const middle = layers[1]
  return {
    dispose() { for (const layer of layers) layer.dispose() },
    update(now, reducedMotion) {
      const beat = (now / 1000 + index * 0.37) / 1.9
      const turn = Math.floor(beat) + THREE.MathUtils.smoothstep(beat % 1, 0.03, 0.38)
      const angle = reducedMotion ? 0 : turn * Math.PI / 2
      if (middle.rotation.y === angle) return false
      middle.rotation.y = angle
      return true
    },
  }
}

function makeAnimal(group, { kind, halfX, halfZ }, height) {
  const rabbit = kind === 'rabbit'
  solid(group, box, rabbit ? 'rabbitBase' : 'catBase', 0, -height + 0.105, 0, halfX * 1.84, 0.21, halfZ * 1.82)
  solid(group, box, kind, 0, -(height - 0.1) / 2, 0, halfX * 2, height - 0.1, halfZ * 2)
  for (const side of [-1, 1]) {
    const x = side * halfX * (rabbit ? 0.59 : 0.72)
    const y = rabbit ? 0.215 : 0.12
    const geometry = rabbit ? bead : pointyEar
    const outer = solid(group, geometry, kind, x, y, 0.21, rabbit ? 0.32 : 0.55, rabbit ? 0.83 : 0.57, 0.26)
    const inner = piece(group, geometry, colors.pink, x, y + 0.027, rabbit ? 0.285 : 0.333,
      rabbit ? 0.18 : 0.29, rabbit ? 0.54 : 0.33, rabbit ? 0.15 : 0.028)
    outer.rotation.z = inner.rotation.z = -side * (rabbit ? 0.18 : 0.24)
    if (!rabbit && side === 1) outer.scale.x *= -1
    if (!rabbit && side === 1) inner.scale.x *= -1
  }
  const face = new THREE.Group()
  face.position.z = halfZ + 0.015
  group.add(face)
  piece(face, bead, colors.vanilla, 0, -0.49, 0, 0.53, 0.28, 0.11)
  const eyes = []
  for (const side of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(side * 0.3, -0.37, 0)
    face.add(eye)
    eyes.push(eye)
    piece(eye, bead, colors.ink, 0, 0, 0, 0.123, 0.161, 0.065)
    piece(eye, bead, colors.vanilla, -0.018, 0.041, 0.03, 0.041, 0.042, 0.025)
    piece(face, bead, colors.pink, side * 0.48, -0.49, 0, 0.2, 0.09, 0.032)
    const smile = piece(face, box, colors.ink, side * 0.047, -0.535, 0.062, 0.09, 0.03, 0.035)
    smile.rotation.z = side * 0.36
    if (!rabbit) {
      const whisker = piece(face, box, colors.catBase, side * 0.63, -0.438, 0.018, 0.149, 0.025, 0.018)
      whisker.rotation.z = side * 0.17
    }
  }
  piece(face, bead, colors.ink, 0, -0.47, 0.062, 0.114, 0.071, 0.059)
  return {
    update(now, reducedMotion) {
      const cycle = (now + halfX * 1700) % 4300
      const opening = reducedMotion || cycle > 175 ? 1 : 0.11 + 0.89 * Math.abs(2 * cycle / 175 - 1)
      if (eyes[0].scale.y === opening) return false
      for (const eye of eyes) eye.scale.y = opening
      return true
    },
  }
}

const buttonShape = new THREE.Shape()
buttonShape.absarc(0, 0, 0.49, 0, Math.PI * 2, false)
for (const x of [-0.165, 0.165]) {
  for (const z of [-0.165, 0.165]) {
    const hole = new THREE.Path()
    hole.absarc(x, z, 0.055, 0, Math.PI * 2, true)
    buttonShape.holes.push(hole)
  }
}
const buttonFace = new THREE.ExtrudeGeometry(buttonShape, {
  depth: 0.117, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 18,
}).rotateX(-Math.PI / 2).translate(0, -0.129, 0)
const thread = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  [0, -0.06, -0.165], [0, 0.002, -0.156], [0, 0.022, -0.115],
  [0, 0.022, 0.115], [0, 0.002, 0.156], [0, -0.06, 0.165],
].map(([x,y,z]) => new THREE.Vector3(x,y,z))), 24, 0.014, 8, false)

function makeButton(group, { halfX }, height) {
  const diameter = halfX * 2
  solid(group, spool, 'button', 0, -(height + 0.24) / 2, 0, diameter * 0.83, height - 0.24, diameter * 0.83)
  solid(group, round, 'button', 0, -0.204, 0, diameter * 0.96, 0.16, diameter * 0.96)
  solid(group, buttonFace, 'buttonTop', 0, 0, 0, diameter, 1, diameter)
  for (const x of [-0.165, 0.165]) {
    piece(group, thread, colors.thread, x * diameter, 0, 0, diameter, 1, diameter)
  }
  return {}
}

function makeBottle(group, { halfX }, height) {
  const d = halfX * 2
  solid(group, round, 'oxide', 0, -(height + 0.17) / 2, 0, d * 0.94, height - 0.17, d * 0.94)
  solid(group, round, 'label', 0, -0.555, 0, d * 0.952, 0.39, d * 0.952)
  piece(group, round, colors.jade, 0, -0.648, 0, d * 0.96, 0.075, d * 0.96)
  solid(group, round, 'capEdge', 0, -0.215, 0, d * 0.86, 0.108, d * 0.86)
  solid(group, round, 'vanilla', 0, -0.116, 0, d * 0.981, 0.232, d * 0.981)
  for (let i = 0; i < 20; i += 1) {
    const angle = i * Math.PI / 10
    const ridge = piece(group, box, colors.capEdge, Math.sin(angle) * halfX * 0.976, -0.112, Math.cos(angle) * halfX * 0.976, 0.048, 0.15, 0.029)
    ridge.rotation.y = angle
  }
  const capsule = piece(group, box, colors.oxide, 0.03, -0.505, halfX * 0.956, 0.191, 0.073, 0.019)
  capsule.rotation.z = 0.45
  const cap = piece(group, box, colors.coral, 0.077, -0.483, halfX * 0.97, 0.099, 0.074, 0.017)
  cap.rotation.z = 0.45
  return {}
}

const foamShape = new THREE.Shape()
foamShape.moveTo(0, -0.19)
foamShape.bezierCurveTo(-0.08, -0.11, -0.28, 0.01, -0.2, 0.13)
foamShape.bezierCurveTo(-0.148, 0.22, -0.03, 0.21, 0, 0.11)
foamShape.bezierCurveTo(0.03, 0.21, 0.148, 0.22, 0.2, 0.13)
foamShape.bezierCurveTo(0.28, 0.01, 0.08, -0.11, 0, -0.19)
const heart = new THREE.ShapeGeometry(foamShape)
const flatHeart = heart.clone().rotateX(-Math.PI / 2)

const mug = new THREE.LatheGeometry([
  [0,0], [0.366,0], [0.391,0.028], [0.405,0.12], [0.497,0.935],
  [0.5,0.973], [0.495,0.991], [0.482,1], [0.467,0.995], [0.457,0.978],
  [0.452,0.947], [0.445,0.88],
].map(([r,y]) => new THREE.Vector2(r,y)), 64)

function makeCoffee(group, { halfX }, height) {
  const d = halfX * 2
  solid(group, mug, 'ceramic', 0, -height, 0, d, height, d)
  const surfaceY = -height * 0.054
  solid(group, round, 'espresso', 0, surfaceY - 0.028, 0, d * 0.911, 0.056, d * 0.911)
  const mugHandle = solid(group, handle, 'ceramic', halfX * 1.09, -height * 0.48, 0, 0.65, 0.59, 0.49)
  mugHandle.rotation.y = -0.18
  const art = piece(group, flatHeart, colors.foam, 0.24, surfaceY + 0.002, 0.12, 1, 1, 1)
  art.rotation.y = 0.23
  return {}
}

const cupWall = new THREE.CylinderGeometry(0.5, 0.39, 1, 48, 1, true)
const teaFill = new THREE.CylinderGeometry(0.476, 0.374, 1, 48)
const teaGlass = new THREE.MeshStandardMaterial({
  color: 0xf7d1ae, transparent: true, opacity: 0.27, depthWrite: false,
  roughness: 0.24, side: THREE.FrontSide,
})

function makeMilkTea(group, { halfX }, height) {
  const d = halfX * 2
  const wallHeight = height - 0.075
  const wallY = -height + wallHeight / 2
  const glass = piece(group, cupWall, teaGlass, 0, wallY, 0, d * 0.978, wallHeight, d * 0.978)
  glass.renderOrder = 1
  const fillHeight = wallHeight * 0.90
  solid(group, teaFill, 'milkTea', 0, -height + 0.025 + fillHeight / 2, 0, d * 0.962, fillHeight, d * 0.962)
  solid(group, round, 'milkTea', 0, -height + 0.027, 0, d * 0.779, 0.054, d * 0.779)
  solid(group, round, 'teaSeal', 0, -0.074, 0, d, 0.116, d)
  solid(group, round, 'vanilla', 0, -0.009, 0, d * 0.87, 0.018, d * 0.87)
  for (let i = 0; i < 18; i += 1) {
    const angle = (i % 9 + (i >= 9 ? 0.5 : 0)) * Math.PI * 2 / 9
    const pearl = 0.15 + (i % 3) * 0.018
    const heightAboveBase = 0.117 + (i >= 9 ? 0.139 : 0) + ((i * 7) % 5) * 0.012
    const cupRadius = d * 0.978 * (0.39 + 0.11 * heightAboveBase / wallHeight)
    const radius = cupRadius - pearl / 2 - 0.008
    piece(group, bead, colors.pearl, Math.sin(angle) * radius, -height + heightAboveBase, Math.cos(angle) * radius, pearl, pearl, pearl)
  }
  const straw = new THREE.Group()
  group.add(straw)
  straw.position.set(-0.33, 0.137, -0.19)
  straw.rotation.z = 0.23
  solid(straw, round, 'teaSeal', 0, 0, 0, 0.135, 0.359, 0.135)
  piece(straw, round, colors.pearl, 0, 0.1795, 0, 0.088, 0.003, 0.088)
  return {}
}

function mineralTile(seed) {
  return pixelMaterial(seed, (g, random) => {
    g.fillStyle = '#53536b'
    g.fillRect(0, 0, 24, 24)
    const stone = ['#63657d', '#6d687d', '#494d65', '#787387', '#5a5e73']
    for (let i = 0; i < 75; i += 1) {
      g.fillStyle = stone[Math.floor(random() * stone.length)]
      g.fillRect(Math.floor(random() * 24), Math.floor(random() * 24), 1 + Math.floor(random() * 5), 1 + Math.floor(random() * 3))
    }
    for (const [x, y] of [[4, 3], [15, 4], [9, 11], [18, 14], [4, 18], [12, 20]]) {
      const px = x + Math.floor(random() * 3)
      const py = y + Math.floor(random() * 2)
      g.fillStyle = '#287c9b'
      g.fillRect(px, py, 4, 2)
      g.fillRect(px + 1, py + 2, 3, 2)
      g.fillStyle = '#6de2e1'
      g.fillRect(px + 1, py, 2, 3)
      g.fillStyle = '#cef5e7'
      g.fillRect(px + 2, py, 1, 2)
    }
  })
}

let crystalFaces
function makeCrystal(group, { halfX, halfZ }, height) {
  if (!crystalFaces) crystalFaces = [185, 89, 15, 142, 96, 271].map(mineralTile)
  const block = piece(group, pixel, crystalFaces, 0, -height / 2, 0, halfX * 2, height, halfZ * 2)
  block.castShadow = true
  block.receiveShadow = true
  return {}
}

function makeAnvil(group, { halfX, halfZ }, height) {
  const w = halfX * 2
  const d = halfZ * 2
  solid(group, anvilHead, 'forgeBase', 0, -height + 0.096, 0, w * 0.78, 0.192, d * 0.83)
  solid(group, anvilHead, 'forgeEdge', 0, -height + 0.225, 0, w * 0.67, 0.098, d * 0.73)
  solid(group, box, 'iron', 0, -(height + 0.065) / 2, 0, w * 0.45, height - 0.47, d * 0.53)
  solid(group, anvilHead, 'forgeEdge', 0, -0.177, 0, w, 0.354, d)
  for (const x of [-0.61, 0.61]) {
    piece(group, bead, colors.iron, x, -0.195, halfZ, 0.092, 0.088, 0.036)
  }
  return {}
}

function makeHeartCube(group, { halfX, halfZ }, height) {
  const w = halfX * 2
  const d = halfZ * 2
  solid(group, box, 'heartBacking', 0, -height + 0.095, 0, w * 0.937, 0.19, d * 0.937)
  solid(group, cushion, 'vanilla', 0, -(height - 0.097) / 2 - 0.041, 0, w, height - 0.174, d)
  solid(group, box, 'seams', 0, -0.071, 0, w * 0.93, 0.142, d * 0.93)
  piece(group, flatHeart, colors.heartPatch, 0, 0.005, 0.02, 2.12, 1, 2.12).receiveShadow = true
  for (let i = 0; i < 4; i += 1) {
    const side = new THREE.Group()
    side.rotation.y = i * Math.PI / 2
    group.add(side)
    const z = i % 2 ? halfX : halfZ
    piece(side, box, colors.heartBacking, 0, -0.69, z, 1.11, 0.98, 0.118)
    piece(side, box, colors.seams, 0, -0.69, z + 0.058, 0.97, 0.84, 0.046)
    piece(side, heart, colors.heartPatch, 0, -0.683, z + 0.083, 1.47, 1.47, 1)
    for (const x of [-0.61, 0.61]) {
      piece(side, bead, colors.mint, x, -0.22, z - 0.018, 0.084, 0.085, 0.092)
    }
  }
  return {}
}

const toys = {
  chest: makeChest, clock: makeClock, puzzle: makePuzzle, cat: makeAnimal,
  rabbit: makeAnimal, button: makeButton,
  bottle: makeBottle, coffee: makeCoffee, milkTea: makeMilkTea,
  crystal: makeCrystal, anvil: makeAnvil, handheld: makeHandheld, heartCube: makeHeartCube,
}

export function makeToyPlatform(group, platform, height) {
  return toys[platform.kind]?.(group, platform, height)
}
