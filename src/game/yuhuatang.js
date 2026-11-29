import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import modelUrl from '../assets/yuhuatang.glb?url'

export async function loadYuhuatang() {
  const { scene: carry } = await new GLTFLoader().loadAsync(modelUrl)
  carry.traverse(node => { if (node.isMesh) node.castShadow = true })
  const sleeper = carry.clone(true)
  const head = sleeper.getObjectByName('Head')
  const eyes = head.children.filter(child => child.name.includes('embroidered_eye'))
  const thread = new THREE.MeshStandardMaterial({ color: 0x613948, roughness: 0.9 })
  for (const eye of eyes) {
    eye.visible = false
    eye.geometry.computeBoundingBox()
    const { min, max } = eye.geometry.boundingBox
    const y = (min.y + max.y) / 2 - 0.022
    const z = max.z + 0.012
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(min.x + 0.005, y, z - 0.038),
      new THREE.Vector3((min.x + max.x) / 2, y - 0.052, z),
      new THREE.Vector3(max.x - 0.005, y, z - 0.022),
    )
    head.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.012, 6), thread))
  }
  head.rotation.z = 0.18
  sleeper.scale.set(0.48, 0.32, 0.48)
  sleeper.rotation.set(-0.19, 0.27, -0.44)
  const bounds = new THREE.Box3().setFromObject(sleeper, true)
  sleeper.position.y = 0.057 - bounds.min.y
  const nap = new THREE.Group()
  const mat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.71, 0.66, 0.067, 46),
    new THREE.MeshStandardMaterial({ color: 0xc19be1, roughness: 0.96 }),
  )
  mat.position.set(0.069, 0.034, -0.065)
  mat.scale.z = 0.83
  mat.castShadow = true
  mat.receiveShadow = true
  nap.add(mat, sleeper)
  nap.scale.setScalar(1.34)
  nap.visible = false
  carry.visible = false
  return {
    carry,
    nap,
    breathe(now, reducedMotion) {
      const scale = reducedMotion ? 0.32 : 0.32 + Math.sin(now / 545) * 0.008
      if (sleeper.scale.y === scale) return false
      sleeper.scale.y = scale
      return true
    },
  }
}
