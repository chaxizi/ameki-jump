import * as THREE from 'three'
import { box, piece } from './platform-mesh.js'

// Original HAC-001 with attached Joy-Con, in mm. Local -Z is the top edge.
const width = 239
const depth = 102
const thickness = 13.9
const controllerWidth = 35.9
const tabletWidth = width - 2 * controllerWidth

function plastic(color, roughness = 0.64) {
  return new THREE.MeshStandardMaterial({ color, roughness })
}

const graphite = plastic(0x343639)
const rubber = plastic(0x292b2e, 0.9)
const stickTop = plastic(0x404247, 0.78)
const blue = plastic(0x00b9df)
const red = plastic(0xff514a)
const metal = plastic(0x74787b, 0.48)

// The straight inner edge of a Joy-Con meets the tablet rail. Only its outer corners
// wrap around the ends of the console. Allow for the bevel in the finished dimensions.
function shell(w, d, h, leftRadius, rightRadius) {
  const bevel = 0.85
  const x = w / 2 - bevel, z = d / 2 - bevel
  const l = leftRadius - bevel, r = rightRadius - bevel
  const shape = new THREE.Shape()
  shape.moveTo(-x + l, -z)
  shape.lineTo(x - r, -z)
  shape.quadraticCurveTo(x, -z, x, -z + r)
  shape.lineTo(x, z - r)
  shape.quadraticCurveTo(x, z, x - r, z)
  shape.lineTo(-x + l, z)
  shape.quadraticCurveTo(-x, z, -x, z - l)
  shape.lineTo(-x, -z + l)
  shape.quadraticCurveTo(-x, -z, -x + l, -z)
  return new THREE.ExtrudeGeometry(shape, {
    depth: h - 2 * bevel, bevelEnabled: true, bevelSegments: 3, curveSegments: 10,
    bevelSize: bevel, bevelThickness: bevel,
  }).rotateX(-Math.PI / 2).translate(0, -h + bevel, 0)
}

const tablet = shell(tabletWidth - 0.6, depth, thickness, 2.1, 2.1)
const joyCon = shell(controllerWidth - 0.4, depth, thickness, 16.5, 1.8)
const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 32)
const stickCap = new THREE.LatheGeometry([
  [0, 0], [6.1, 0], [7.4, 0.7], [8, 2.0], [8, 3], [7.4, 3.9],
  [6.6, 4.15], [6.1, 3.85], [5.65, 4.12], [4.7, 4.21], [0, 4.12],
].map(([x, y]) => new THREE.Vector2(x, y)), 36)
const plusShape = new THREE.Shape()
const cross = [[-1,-3.2],[1,-3.2],[1,-1],[3.2,-1],[3.2,1],[1,1],[1,3.2],[-1,3.2],[-1,1],[-3.2,1],[-3.2,-1],[-1,-1]]
cross.forEach(([x, y], i) => i ? plusShape.lineTo(x,y) : plusShape.moveTo(x,y))
plusShape.closePath()
const plus = new THREE.ExtrudeGeometry(plusShape, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2)
const screenFace = new THREE.PlaneGeometry(137.3, 77.2).rotateX(-Math.PI / 2)
let finish

function faceMaterials() {
  const glass = document.createElement('canvas')
  glass.width = 512
  glass.height = 288
  const g = glass.getContext('2d')
  const reflection = g.createLinearGradient(0, 0, glass.width, glass.height)
  for (const [at, color] of [[0,'#26333a'],[0.36,'#34434c'],[0.56,'#26343d'],[1,'#19232c']]) {
    reflection.addColorStop(at, color)
  }
  g.fillStyle = reflection
  g.fillRect(0, 0, glass.width, glass.height)
  const screen = new THREE.CanvasTexture(glass)
  screen.colorSpace = THREE.SRGBColorSpace

  // A single shared atlas keeps the small printed legends on their own keycaps.
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 256
  const ctx = atlas.getContext('2d')
  ctx.fillStyle = '#313337'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#e2e5e3'
  ctx.font = 'bold 38px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const buttons = {}
  for (const [i, label] of ['X','A','B','Y','▲','▶','▼','◀','⌂'].entries()) {
    const col = i % 4, row = Math.floor(i / 4)
    ctx.fillText(label, col * 64 + 32, row * 64 + 33)
    const key = cylinder.clone()
    const {position, normal, uv} = key.attributes
    for (let j = 0; j < uv.count; j++) {
      const top = normal.getY(j) > 0.9
      const u = top ? 0.5 + position.getX(j) : 0.03
      const v = top ? 0.5 + position.getZ(j) : 0.03
      uv.setXY(j, (col + u) / 4, 1 - (row + v) / 4)
    }
    buttons[label] = key
  }
  const legends = new THREE.CanvasTexture(atlas)
  legends.colorSpace = THREE.SRGBColorSpace
  legends.anisotropy = screen.anisotropy = 4
  return {
    buttons, key: new THREE.MeshStandardMaterial({map: legends, roughness: 0.76}),
    screen: new THREE.MeshStandardMaterial({map: screen, roughness: 0.31}),
  }
}

export function makeHandheld(group, {halfX, halfZ}, height) {
  finish ??= faceMaterials()
  const unit = new THREE.Group()
  unit.scale.set(2 * halfX / width, height / thickness, 2 * halfZ / depth)
  group.add(unit)
  function part(geo, material, x, y, z, w = 1, h = 1, d = 1) {
    return piece(unit, geo, material, x, y, z, w, h, d)
  }

  part(tablet, graphite, 0, 0, 0).castShadow = true
  part(screenFace, finish.screen, 0, 0.12, 0).receiveShadow = true
  // USB-C is centred on the bottom edge. The front speakers sit in the bezel.
  part(box, rubber, 0, -7.1, depth / 2, 8.8, 2.9, 0.45)
  for (const side of [-1, 1]) {
    part(box, rubber, side * 66, 0.10, 44.3, 8.2, 0.22, 1.25)
    const x = side * (width - controllerWidth) / 2
    const casing = part(joyCon, side < 0 ? blue : red, x, 0, 0)
    casing.scale.x = -side
    casing.castShadow = casing.receiveShadow = true
    part(box, rubber, x - side * 1.5, -4, -49.5, 21, 5.2, 3.9)

    const stickZ = side < 0 ? -22.8 : 9.3
    part(cylinder, rubber, x, 0.25, stickZ, 17.4, 0.95, 17.4)
    part(cylinder, rubber, x, 1.9, stickZ, 10, 3.3, 10)
    part(stickCap, stickTop, x, 3.4, stickZ).castShadow = true
    const labels = side < 0 ? ['▲','▶','▼','◀'] : ['X','A','B','Y']
    const keyZ = side < 0 ? 6 : -22.5
    for (const [i, [dx, dz]] of [[0,-6.6],[6.6,0],[0,6.6],[-6.6,0]].entries()) {
      part(finish.buttons[labels[i]], finish.key, x + dx, 0.91, keyZ + dz, 6.5, 1.82, 6.5)
    }
    const innerX = x - side * 8.7
    if (side < 0) {
      part(box, rubber, innerX, 0.65, -39, 6.6, 1.3, 2.1)
      part(box, rubber, innerX, 0.55, 27, 6.8, 1.1, 6.8)
      part(cylinder, stickTop, innerX, 1.18, 27, 3.8, 0.25, 3.8)
    } else {
      part(plus, rubber, innerX, 0, -39)
      part(cylinder, metal, innerX, 0.4, 28, 8.3, 0.8, 8.3)
      part(finish.buttons['⌂'], finish.key, innerX, 0.93, 28, 6.4, 0.9, 6.4)
    }
  }
  return {}
}
