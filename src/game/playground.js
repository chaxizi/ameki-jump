import * as THREE from 'three'
import { outlineRadius, TAU } from './course.js'
import { box, piece } from './platform-mesh.js'
import { makeToyPlatform } from './toy-platforms.js'

export const FLOOR_Y = -0.83
export const FLOOR_COLOR = 0xeee7ff

const disc = new THREE.CylinderGeometry(1, 1, 1, 48)
const taper = new THREE.CylinderGeometry(1, 0.86, 1, 48)
const ball = new THREE.IcosahedronGeometry(1, 1)
const ring = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2)
const dot = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2)
const shades = Object.fromEntries(Object.entries({
  grape: 0x7661ea, lilac: 0xb19afc, darkGrape: 0x5c48cd,
  tangerine: 0xf58b53, apricot: 0xffad7d, butter: 0xffd778,
  mint: 0x60d0a8, green: 0x27aa86, cream: 0xfff3d3,
  cornflower: 0x728bf7, periwinkle: 0xa6b9ff, strawberry: 0xf888ac,
  rose: 0xe85b89, blush: 0xffa9bd, cherry: 0xcb3a6c,
  petrol: 0x305bbd, aqua: 0x72dbef,
}).map(([name, color]) => [name, new THREE.MeshStandardMaterial({ color, roughness: 0.76 })]))
shades.lamp = new THREE.MeshStandardMaterial({ color: 0x76dee9, emissive: 0x4be3ff, emissiveIntensity: 0.72, roughness: 0.48 })
const warmPearl = new THREE.MeshBasicMaterial({ color: 0xfff5ad, toneMapped: false })
const spark = new THREE.MeshBasicMaterial({ color: 0xd2fbff, toneMapped: false })

function outlineGeometry(kind, steps) {
  const path = new THREE.Shape()
  for (let i = 0; i < steps; i += 1) {
    const angle = i * TAU / steps
    const radius = outlineRadius(kind, angle)
    const method = i === 0 ? 'moveTo' : 'lineTo'
    path[method](Math.cos(angle) * radius, -Math.sin(angle) * radius)
  }
  path.closePath()
  return new THREE.ExtrudeGeometry(path, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.5, 0)
}

const flower = outlineGeometry('flower', 100)
const lantern = outlineGeometry('lantern', 6)

export function makePlatform(platform) {
  const group = new THREE.Group()
  const { x, y, z, halfX, halfZ, kind } = platform
  group.position.set(x, y, z)
  const width = halfX * 2
  const depth = halfZ * 2
  const height = y - FLOOR_Y
  const toy = makeToyPlatform(group, platform, height)
  if (toy) {
    toy.update?.(performance.now(), false)
    return { group, ...toy }
  }
  let animate

  function layer(geometry, shade, lower, upper, w, d) {
    const mesh = piece(group, geometry, shades[shade], 0, (lower + upper) / 2, 0, w, upper - lower, d)
    mesh.castShadow = true
    mesh.receiveShadow = true
  }

  if (kind === 'cube') {
    layer(box, 'darkGrape', -height, -0.77, width * 0.93, depth * 0.93)
    layer(box, 'grape', -0.85, -0.13, width, depth)
    layer(box, 'lilac', -0.25, 0, width, depth)
  } else if (kind === 'tile') {
    layer(box, 'tangerine', -height, -0.15, width, depth)
    layer(box, 'apricot', -0.26, 0, width, depth)
    piece(group, box, shades.butter, 0, -0.38, halfZ, width * 0.52, 0.115, 0.055)
    piece(group, box, shades.butter, halfX, -0.38, 0, 0.055, 0.115, depth * 0.52)
  } else if (kind === 'disc') {
    layer(taper, 'cream', -height, -0.18, halfX * 0.91, halfZ * 0.91)
    layer(disc, 'green', -0.28, -0.12, halfX * 0.99, halfZ * 0.99)
    layer(taper, 'mint', -0.15, 0, halfX, halfZ)
  } else if (kind === 'flower') {
    layer(disc, 'cherry', -height, -0.57, halfX * 0.66, halfZ * 0.66)
    layer(flower, 'rose', -0.61, -0.14, halfX * 0.97, halfZ * 0.97)
    layer(flower, 'blush', -0.17, 0, halfX, halfZ)
    const petals = Array.from({ length: 5 }, (_, index) => {
      const angle = index * TAU / 5
      const radius = halfX * 0.76
      return piece(group, ball, warmPearl, Math.cos(angle) * radius, 0.033, Math.sin(angle) * radius, 0.077, 0.038, 0.077)
    })
    animate = seconds => {
      petals.forEach((petal, index) => {
        const swell = 0.75 + 0.35 * Math.sin(seconds * 3.1 - index * TAU / 5)
        petal.scale.set(0.085 * swell, 0.048 * swell, 0.085 * swell)
      })
    }
  } else if (kind === 'lantern') {
    layer(lantern, 'petrol', -height, -0.32, halfX * 0.91, halfZ * 0.91)
    layer(lantern, 'lamp', -0.45, -0.14, halfX * 0.96, halfZ * 0.96)
    layer(lantern, 'aqua', -0.2, 0, halfX, halfZ)
    const lights = Array.from({ length: 3 }, () => piece(group, ball, spark, 0, 0, 0, 0.073, 0.073, 0.073))
    animate = seconds => {
      shades.lamp.emissiveIntensity = 0.67 + 0.28 * Math.sin(seconds * 2.2)
      lights.forEach((light, index) => {
        const angle = seconds * 0.95 + index * TAU / 3
        const radius = halfX * outlineRadius('lantern', angle) + 0.1
        light.position.set(Math.cos(angle) * radius, -0.17 + 0.075 * Math.sin(angle * 2), Math.sin(angle) * radius)
      })
    }
  } else {
    layer(box, 'cornflower', -height, -0.51, width * 0.95, depth * 0.95)
    layer(box, 'strawberry', -0.59, -0.22, width * 0.97, depth * 0.97)
    layer(box, 'periwinkle', -0.31, 0, width, depth)
  }
  animate?.(0)
  let lastSeconds = 0
  return {
    group,
    update(now, reducedMotion) {
      const seconds = reducedMotion ? 0 : now / 1000
      if (!animate || lastSeconds === seconds) return false
      lastSeconds = seconds
      animate(seconds)
      return true
    },
  }
}

export function makeTargetMarker() {
  const group = new THREE.Group()
  const outline = new THREE.MeshBasicMaterial({ color: 0x5543b0 })
  const center = new THREE.MeshBasicMaterial({ color: 0xfff9ec })
  const halo = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })
  const pulse = piece(group, ring, halo, 0, 0, 0, 0.45, 1, 0.45)
  piece(group, dot, outline, 0, 0.004, 0, 0.235, 1, 0.235)
  piece(group, ring, center, 0, 0.007, 0, 0.21, 1, 0.21)
  piece(group, dot, center, 0, 0.007, 0, 0.079, 1, 0.079)
  let pulseUntil = 0

  return {
    group,
    setPlatform(platform, now) {
      group.position.set(platform.x, platform.y + 0.018, platform.z)
      const scale = Math.min(1, platform.halfX / 1.02, platform.halfZ / 1.02)
      group.scale.set(scale, 1, scale)
      group.visible = true
      pulseUntil = now + 2100
    },
    update(now, reducedMotion, linedUp) {
      const animating = group.visible && !reducedMotion && now < pulseUntil
      const t = animating ? 1 - ((pulseUntil - now) % 1050) / 1050 : 0
      pulse.visible = linedUp || animating
      const size = linedUp ? 0.52 : 0.27 + t * 0.38
      pulse.scale.set(size, 1, size)
      halo.opacity = linedUp ? 0.92 : 0.65 * (1 - t)
      center.color.setHex(linedUp ? 0xffef98 : 0xfff9ec)
      return animating
    },
  }
}

export function makeLandingEffect() {
  const group = new THREE.Group()
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
  const loop = piece(group, ring, material, 0, 0, 0, 1, 1, 1)
  const confetti = Array.from({ length: 6 }, () => piece(group, ball, material, 0, 0, 0, 0.055, 0.055, 0.055))
  group.visible = false
  let started = 0
  let burst = false
  return {
    group,
    play(x, y, z, perfect, now) {
      started = now
      burst = perfect
      group.position.set(x, y + 0.03, z)
      material.color.setHex(perfect ? 0xffec7a : 0xfffcf7)
      group.visible = true
    },
    clear() { group.visible = false },
    update(now, reducedMotion) {
      if (!group.visible) return false
      const t = Math.min(1, (now - started) / 470)
      group.visible = t < 1
      const distance = reducedMotion ? 0.49 : 0.18 + t * 0.67
      loop.scale.set(distance, 1, distance)
      material.opacity = 0.9 * (1 - t)
      confetti.forEach((item, index) => {
        item.visible = burst && !reducedMotion
        const angle = index * Math.PI / 3
        item.position.set(Math.cos(angle) * distance, Math.sin(t * Math.PI) * 0.55 + 0.12, Math.sin(angle) * distance)
      })
      return true
    },
  }
}
