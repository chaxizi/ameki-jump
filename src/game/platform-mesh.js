import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.085)

export function piece(parent, geometry, material, x, y, z, w, h, depth) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, depth)
  parent.add(mesh)
  return mesh
}
