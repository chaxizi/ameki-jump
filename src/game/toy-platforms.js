import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { box, piece } from './platform-mesh.js'

const pixel = new THREE.BoxGeometry(1, 1, 1)
const bead = new THREE.SphereGeometry(0.5, 18, 12)
const round = new THREE.CylinderGeometry(0.5, 0.5, 1, 36)
const spool = new THREE.CylinderGeometry(0.5, 0.4, 1, 36)
const caseBox = new RoundedBoxGeometry(1, 1, 1, 4, 0.24)
const coil = new THREE.TorusGeometry(0.5, 0.07, 8, 28).rotateX(-Math.PI / 2)
const earShape = new THREE.Shape()
earShape.moveTo(-0.48, -0.46)
earShape.quadraticCurveTo(-0.54, -0.33, -0.29, 0.34)
earShape.quadraticCurveTo(-0.22, 0.53, -0.08, 0.41)
earShape.lineTo(0.43, -0.31)
earShape.quadraticCurveTo(0.57, -0.48, 0.37, -0.49)
earShape.closePath()
const pointyEar = new THREE.ExtrudeGeometry(earShape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)

const colors = Object.fromEntries(Object.entries({
  bark: 0x703a4d, caramel: 0xb65c4b, honey: 0xe88a52, toast: 0xc86c4d, brass: 0xffce66, socket: 0x372839,
  spring: 0x6ae1bf, springBase: 0x2a7b74,
  clock: 0xa9aeed, clockEdge: 0x6f73c3, screenRim: 0x484375, clockButton: 0xffb7b2,
  puzzle: 0x362f50, vanilla: 0xffeed2, yellow: 0xffca62, blue: 0x5fa5ee, mint: 0x60d9b3,
  coral: 0xf1788a, mandarin: 0xf4915a, button: 0x9769cb, buttonTop: 0xbe93f6, thread: 0xfce1ee,
  cat: 0xf3ac74, catBase: 0xce795e, rabbit: 0xf7e1f5, rabbitBase: 0xc4a4df, pink: 0xf48eac, ink: 0x41314b,
  caseShell: 0xf9f5fb, caseUnder: 0xdfddec, caseRim: 0xe9e4f5, caseWell: 0xafa5c5, buds: 0xfffaff,
  ledOff: 0x82999c,
}).map(([name, color]) => [name, new THREE.MeshStandardMaterial({ color, roughness: 0.68 })]))
colors.caseShell.roughness = 0.36
const ledOn = new THREE.MeshBasicMaterial({ color: 0x6aefb0, toneMapped: false })

function solid(parent, geometry, color, x, y, z, width, height, depth) {
  const mesh = piece(parent, geometry, colors[color], x, y, z, width, height, depth)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function hingedLid(parent, y, z, angle, duration) {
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
      const rotation = -angle * progress
      if (pivot.rotation.x === rotation) return false
      pivot.rotation.x = rotation
      return true
    },
  }
}

function makeChest(group, { halfX, halfZ, exitDirection }, height) {
  const w = halfX * 2
  const d = halfZ * 2
  group.rotation.y = exitDirection
  solid(group, pixel, 'bark', 0, -(height + 0.24) / 2, 0, w, height - 0.24, d)
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row += 1) {
      const y = -0.35 - row * 0.215
      const color = ['honey', 'caramel', 'toast'][row]
      piece(group, pixel, colors[color], 0, y, side * (halfZ + 0.006), w - 0.16, 0.175, 0.026)
      piece(group, pixel, colors[color], side * (halfX + 0.006), y, 0, 0.026, 0.175, d - 0.16)
      const grain = (row % 2 ? -0.45 : 0.49) * side
      piece(group, pixel, colors.bark, grain, y + 0.025, side * (halfZ + 0.022), 0.26, 0.035, 0.018)
      piece(group, pixel, colors.bark, side * (halfX + 0.022), y - 0.029, -grain, 0.018, 0.035, 0.24)
    }
    for (const x of [-halfX + 0.09, halfX - 0.09]) {
      solid(group, pixel, 'brass', x, -0.57, side * (halfZ - 0.06), 0.14, 0.64, 0.18)
    }
  }
  solid(group, pixel, 'socket', 0, -0.23, 0, w - 0.23, 0.04, d - 0.23)
  solid(group, pixel, 'springBase', 0, -0.18, 0, 0.88, 0.08, 0.88)
  for (const y of [-0.16, -0.103, -0.046]) solid(group, coil, 'spring', 0, y, 0, 0.64, 0.56, 0.64)
  const lid = hingedLid(group, -0.18, -halfZ, 1.77, 275)
  solid(lid.pivot, pixel, 'bark', 0, 0.055, halfZ, w + 0.018, 0.23, d + 0.018)
  solid(lid.pivot, pixel, 'honey', 0, 0.15, halfZ, w - 0.08, 0.06, d - 0.08)
  for (const x of [-0.78, 0.78]) {
    piece(lid.pivot, pixel, colors.brass, x, 0.182, halfZ, 0.135, 0.012, d - 0.13)
    solid(group, box, 'brass', x, -0.19, -halfZ - 0.028, 0.28, 0.14, 0.13)
  }
  solid(lid.pivot, pixel, 'brass', 0, 0.01, d + 0.034, 0.3, 0.26, 0.11)
  piece(lid.pivot, pixel, colors.socket, 0, -0.021, d + 0.094, 0.057, 0.085, 0.012)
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
  const lid = hingedLid(group, -0.21, -halfZ, 1.85, 410)
  solid(lid.pivot, caseBox, 'caseShell', 0, 0.094, halfZ, w, 0.232, d)
  piece(lid.pivot, caseBox, colors.caseUnder, 0, -0.01, halfZ, w * 0.87, 0.064, d * 0.86)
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
      if (opening) interior.visible = lid.pivot.rotation.x < -0.62
      const active = playedAt !== undefined && now - playedAt < 1630
      const illuminated = active && (reducedMotion || Math.floor((now - playedAt) / 180) % 2 === 0)
      const material = illuminated ? ledOn : colors.ledOff
      if (led.material === material) return opening
      led.material = material
      return true
    },
  }
}

const toys = {
  chest: makeChest, clock: makeClock, puzzle: makePuzzle, cat: makeAnimal,
  rabbit: makeAnimal, button: makeButton, earbuds: makeEarbuds,
}

export function makeToyPlatform(group, platform, height) {
  return toys[platform.kind]?.(group, platform, height)
}
