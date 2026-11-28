import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import modelUrl from '../assets/ameki.glb?url'

export async function loadAmeki() {
  const { scene, animations } = await new GLTFLoader().loadAsync(modelUrl)
  const clip = animations.find(({ name }) => name === 'Ameki Jump')
  const root = scene.getObjectByName('Ameki')
  if (!clip || !root) throw new Error('Ameki model is missing its jump animation.')

  // Sample the original pose clip without its root motion. The game drives the landing position.
  const poseClip = new THREE.AnimationClip(
    'Ameki Pose', clip.duration, clip.tracks.filter(track => track.name !== `${root.name}.position`),
  )
  const mixer = new THREE.AnimationMixer(scene)
  const action = mixer.clipAction(poseClip).play()
  action.paused = true
  root.position.set(0, 0, 0)
  const player = new THREE.Group()
  const pivot = new THREE.Group()
  scene.scale.setScalar(0.72)
  pivot.position.y = 0.57
  scene.position.y = -pivot.position.y
  scene.traverse(node => {
    if (node.isMesh) node.castShadow = true
  })
  player.add(pivot)
  pivot.add(scene)

  const body = scene.getObjectByName('Body')
  const head = scene.getObjectByName('Head')
  const leftArm = scene.getObjectByName('LeftArm')
  const rightArm = scene.getObjectByName('RightArm')
  const leftElbow = scene.getObjectByName('LeftElbow')
  const rightElbow = scene.getObjectByName('RightElbow')

  function sample(time) {
    action.time = Math.min(time, clip.duration - 0.001)
    mixer.update(0)
  }

  sample(0)
  const neutral = [body, head, leftArm, rightArm, leftElbow, rightElbow].map(node => [node, node.quaternion.clone()])
  const rightShoulderX = rightArm.position.x
  let gesturing = false

  return {
    player,
    pose(time, roll = 0) {
      if (gesturing) {
        for (const [node, rotation] of neutral) node.quaternion.copy(rotation)
        rightArm.position.x = rightShoulderX
        gesturing = false
      }
      sample(time)
      pivot.rotation.x = roll
    },
    gesture(kind, progress) {
      if (!gesturing) sample(0)
      gesturing = true
      pivot.rotation.x = 0
      const weight = THREE.MathUtils.smoothstep(progress, 0.02, 0.22) * (1 - THREE.MathUtils.smoothstep(progress, 0.77, 1))
      if (kind === 'wave') {
        const wave = Math.sin(progress * Math.PI * 9)
        body.rotation.z = -0.075 * weight
        head.rotation.z = 0.19 * weight
        rightArm.position.x = rightShoulderX + 0.085 * weight
        rightArm.rotation.set(-0.56 * weight, -0.14, 0.62 + 0.96 * weight)
        rightElbow.rotation.set(-0.055 - 0.26 * weight, 0, (0.51 + wave * 0.42) * weight)
        return 0
      }
      const beat = Math.sin(progress * Math.PI * 6)
      body.rotation.z = beat * 0.26 * weight
      head.rotation.z = -beat * 0.32 * weight
      leftArm.rotation.set(-0.53 * weight, 0.07, -0.62 - (1 + beat * 0.33) * weight)
      rightArm.rotation.set(-0.53 * weight, -0.07, 0.62 + (1 - beat * 0.33) * weight)
      leftElbow.rotation.x = -0.055 - 0.49 * weight
      rightElbow.rotation.x = -0.055 - 0.49 * weight
      return Math.abs(beat) * 0.15 * weight
    },
  }
}
