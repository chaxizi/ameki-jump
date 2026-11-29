import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { box, piece } from './platform-mesh.js'

const pixel = new THREE.BoxGeometry(1, 1, 1)
const bead = new THREE.SphereGeometry(0.5, 18, 12)
const round = new THREE.CylinderGeometry(0.5, 0.5, 1, 36)
const spool = new THREE.CylinderGeometry(0.5, 0.4, 1, 36)
const caseBox = new RoundedBoxGeometry(1, 1, 1, 4, 0.24)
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
  caseShell: 0xf9f5fb, caseUnder: 0xdfddec, caseRim: 0xe9e4f5, caseWell: 0xafa5c5, buds: 0xfffaff,
  ledOff: 0x82999c,
  iron: 0x423f56, forgeEdge: 0x655870, forgeBase: 0x322c41,
  oxide: 0xc07048, jade: 0x569c98, label: 0xffefd1, ceramic: 0xeee4fb, espresso: 0x7b493f,
  foam: 0xf2c593, milkTea: 0xcf9d74, teaSeal: 0xc2b1ee, pearl: 0x6d4966,
}).map(([name, color]) => [name, new THREE.MeshStandardMaterial({ color, roughness: 0.68 })]))
colors.caseShell.roughness = 0.36
const ledOn = new THREE.MeshBasicMaterial({ color: 0x6aefb0, toneMapped: false })

function solid(parent, geometry, color, x, y, z, width, height, depth) {
  const mesh = piece(parent, geometry, colors[color], x, y, z, width, height, depth)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function hingedLid(parent, { x = 0, y, z, angle, duration, axis = 'x' }) {
  const pivot = new THREE.Group()
  pivot.position.set(x, y, z)
  parent.add(pivot)
  let openedAt
  return {
    pivot,
    open(now) { openedAt ??= now },
    update(now, reducedMotion) {
      if (openedAt === undefined) return false
      const progress = reducedMotion ? 1 : THREE.MathUtils.smoothstep(now - openedAt, 0, duration)
      const rotation = angle * progress
      if (pivot.rotation[axis] === rotation) return false
      pivot.rotation[axis] = rotation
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
  map.minFilter = THREE.NearestMipmapNearestFilter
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

function makePuzzle(group, { halfX, index }, height) {
  const cubie = 2 * halfX / 3
  const rowHeight = height / 3
  const middle = new THREE.Group()
  for (let row = 0; row < 3; row += 1) {
    const layer = row === 1 ? middle : new THREE.Group()
    layer.position.y = -height + (row + 0.5) * rowHeight
    group.add(layer)
    for (let col = -1; col <= 1; col += 1) {
      for (let line = -1; line <= 1; line += 1) {
        const x = col * cubie
        const z = line * cubie
        const half = cubie / 2
        const sticker = cubie * 0.79
        solid(layer, box, 'puzzle', x, 0, z, cubie - 0.014, rowHeight - 0.014, cubie - 0.014)
        if (col) piece(layer, box, colors[col < 0 ? 'blue' : 'mint'], x + col * half, 0, z, 0.026, rowHeight * 0.78, sticker)
        if (line) piece(layer, box, colors[line < 0 ? 'mandarin' : 'coral'], x, 0, z + line * half, sticker, rowHeight * 0.78, 0.026)
        if (row === 2) piece(layer, box, colors[col === 0 && line === 0 ? 'vanilla' : 'yellow'], x, rowHeight / 2 - 0.008, z, sticker, 0.016, sticker)
      }
    }
  }
  return {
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
    const inner = piece(group, geometry, colors.pink, x, y + 0.027, 0.345, rabbit ? 0.17 : 0.29, rabbit ? 0.55 : 0.33, 0.034)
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

function makeButton(group, { halfX }, height) {
  const diameter = halfX * 2
  solid(group, spool, 'button', 0, -(height + 0.12) / 2, 0, diameter * 0.83, height - 0.12, diameter * 0.83)
  solid(group, round, 'button', 0, -0.2, 0, diameter, 0.27, diameter)
  solid(group, round, 'buttonTop', 0, -0.085, 0, diameter, 0.17, diameter)
  for (const x of [-0.22, 0.22]) {
    for (const z of [-0.22, 0.22]) piece(group, round, colors.ink, x, 0.003, z, 0.112, 0.009, 0.112)
    piece(group, box, colors.thread, x, 0.012, 0, 0.038, 0.027, 0.45)
  }
  return {}
}

function makeEarbuds(group, { halfX, halfZ }, height) {
  const w = halfX * 2
  const d = halfZ * 2
  solid(group, caseBox, 'caseShell', 0, -(height + 0.20) / 2, 0, w, height - 0.20, d)
  solid(group, caseBox, 'caseUnder', 0, -0.222, 0, w * 0.992, 0.061, d * 0.992)
  solid(group, caseBox, 'caseRim', 0, -0.16, 0, w * 0.94, 0.26, d * 0.93)
  solid(group, box, 'caseRim', 0, -0.06, 0, 0.61, 0.12, d * 0.75)
  const interior = new THREE.Group()
  interior.visible = false
  group.add(interior)
  for (const side of [-1, 1]) {
    const x = side * 0.59
    const well = piece(interior, bead, colors.caseWell, x, -0.022, -0.092, 0.61, 0.055, 0.92)
    well.rotation.y = side * -0.31
    const stem = solid(interior, box, 'buds', x, 0.038, 0.029, 0.163, 0.117, 0.55)
    stem.rotation.y = side * -0.37
    solid(interior, bead, 'buds', x * 1.12, 0.078, -0.16, 0.38, 0.23, 0.3)
    piece(interior, bead, colors.ink, x * 1.12, 0.09, -0.017, 0.101, 0.075, 0.035)
  }
  const hingeX = -halfX * 0.88
  const lid = hingedLid(group, { x: hingeX, y: -0.21, z: -0.1, angle: 2.16, duration: 425, axis: 'y' })
  solid(lid.pivot, caseBox, 'caseShell', -hingeX, 0.094, 0.1, w, 0.232, d)
  piece(lid.pivot, caseBox, colors.caseUnder, -hingeX, -0.01, 0.1, w * 0.87, 0.064, d * 0.86)
  solid(group, round, 'buckle', hingeX, -0.176, -0.1, 0.2, 0.16, 0.2)
  const led = piece(group, bead, colors.ledOff, 0, -0.39, halfZ + 0.012, 0.094, 0.09, 0.042)
  piece(group, caseBox, colors.caseWell, 0, -height + 0.13, halfZ + 0.003, 0.31, 0.073, 0.033)
  let playedAt
  return {
    touch(_perfect, now) {
      lid.open(now)
      playedAt ??= now
    },
    update(now, reducedMotion) {
      const opening = lid.update(now, reducedMotion)
      if (opening) interior.visible = lid.pivot.rotation.y > 0.82
      const active = playedAt !== undefined && now - playedAt < 1630
      const illuminated = active && (reducedMotion || Math.floor((now - playedAt) / 180) % 2 === 0)
      const material = illuminated ? ledOn : colors.ledOff
      if (led.material === material) return opening
      led.material = material
      return true
    },
  }
}

function makeBottle(group, { halfX }, height) {
  const d = halfX * 2
  solid(group, round, 'oxide', 0, -(height + 0.17) / 2, 0, d * 0.94, height - 0.17, d * 0.94)
  solid(group, round, 'label', 0, -0.555, 0, d * 0.952, 0.39, d * 0.952)
  piece(group, round, colors.jade, 0, -0.648, 0, d * 0.96, 0.075, d * 0.96)
  solid(group, round, 'caseUnder', 0, -0.215, 0, d * 0.86, 0.108, d * 0.86)
  solid(group, round, 'vanilla', 0, -0.116, 0, d * 0.981, 0.232, d * 0.981)
  for (let i = 0; i < 20; i += 1) {
    const angle = i * Math.PI / 10
    const ridge = piece(group, box, colors.caseUnder, Math.sin(angle) * halfX * 0.976, -0.112, Math.cos(angle) * halfX * 0.976, 0.048, 0.15, 0.029)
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
const foamHeart = new THREE.ShapeGeometry(foamShape).rotateX(-Math.PI / 2)

function makeCoffee(group, { halfX }, height) {
  const d = halfX * 2
  solid(group, spool, 'ceramic', 0, -(height + 0.04) / 2, 0, d, height - 0.04, d)
  solid(group, round, 'espresso', 0, -0.038, 0, d * 0.9, 0.076, d * 0.9)
  const mugHandle = solid(group, handle, 'ceramic', halfX * 1.09, -height * 0.48, 0, 0.65, 0.59, 0.49)
  mugHandle.rotation.y = -0.18
  piece(group, coil, colors.vanilla, 0, -0.03, 0, d * 0.89, 0.53, d * 0.89)
  const art = piece(group, foamHeart, colors.foam, 0.21, 0.005, 0.1, 1, 1, 1)
  art.rotation.y = 0.23
  return {}
}

function makeMilkTea(group, { halfX }, height) {
  const d = halfX * 2
  solid(group, spool, 'milkTea', 0, -(height + 0.068) / 2, 0, d * 0.951, height - 0.068, d * 0.951)
  solid(group, round, 'teaSeal', 0, -0.074, 0, d, 0.116, d)
  solid(group, round, 'vanilla', 0, -0.009, 0, d * 0.87, 0.018, d * 0.87)
  for (let i = 0; i < 16; i += 1) {
    const angle = i * Math.PI / 8 + 0.17
    const heightAboveBase = 0.09 + (i % 3) * 0.087
    const radius = halfX * (0.75 + 0.18 * heightAboveBase / height)
    piece(group, bead, colors.pearl, Math.sin(angle) * radius, -height + heightAboveBase, Math.cos(angle) * radius, 0.158, 0.16, 0.158)
  }
  const straw = solid(group, round, 'teaSeal', -0.33, 0.137, -0.19, 0.135, 0.359, 0.135)
  straw.rotation.z = 0.23
  solid(group, round, 'pearl', -0.37, 0.313, -0.19, 0.076, 0.012, 0.076).rotation.z = 0.23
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
  solid(group, pixel, 'forgeBase', 0, -height + 0.103, 0, w * 0.77, 0.206, d * 0.84)
  solid(group, box, 'forgeEdge', 0, -height + 0.237, 0, w * 0.65, 0.097, d * 0.74)
  solid(group, box, 'iron', 0, -0.56, 0, w * 0.43, height - 0.49, d * 0.53)
  solid(group, pixel, 'iron', 0, -0.17, 0, w, 0.34, d)
  piece(group, pixel, colors.forgeEdge, 0, -0.014, 0, w - 0.064, 0.028, d - 0.063).receiveShadow = true
  for (const side of [-1, 1]) {
    piece(group, pixel, colors.ironEdge, side * 0.53, -0.078, halfZ + 0.004, 0.29, 0.054, 0.012)
  }
  return {}
}

const toys = {
  chest: makeChest, clock: makeClock, puzzle: makePuzzle, cat: makeAnimal,
  rabbit: makeAnimal, button: makeButton, earbuds: makeEarbuds,
  bottle: makeBottle, coffee: makeCoffee, milkTea: makeMilkTea,
  crystal: makeCrystal, anvil: makeAnvil,
}

export function makeToyPlatform(group, platform, height) {
  return toys[platform.kind]?.(group, platform, height)
}
