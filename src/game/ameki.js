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
  let pet
  let petHead

  function restoreNeutral() {
    for (const [node, rotation] of neutral) node.quaternion.copy(rotation)
    rightArm.position.x = rightShoulderX
  }

  return {
    player,
    setPet(model) {
      pet = model
      petHead = pet.getObjectByName('Head')
      body.add(pet)
    },
    pose(time, pitch = 0, roll = 0) {
      if (gesturing) {
        restoreNeutral()
        gesturing = false
      }
      if (pet) pet.visible = false
      sample(time)
      pivot.rotation.set(pitch, 0, roll)
    },
    gesture(kind, progress, reducedMotion) {
      if (!gesturing) sample(0)
      restoreNeutral()
      gesturing = true
      pivot.rotation.set(0, 0, 0)
      if (pet) pet.visible = false
      const ease = THREE.MathUtils.smoothstep(progress, 0.02, 0.22) * (1 - THREE.MathUtils.smoothstep(progress, 0.77, 1))
      const weight = ease * (reducedMotion ? 0.43 : 1)
      if (kind === 'wave') {
        const wave = Math.sin(progress * Math.PI * 9)
        body.rotation.z = -0.075 * weight
        head.rotation.z = 0.19 * weight
        rightArm.position.x = rightShoulderX + 0.085 * weight
        rightArm.rotation.set(-0.56 * weight, -0.14, 0.62 + 0.96 * weight)
        rightElbow.rotation.set(-0.055 - 0.26 * weight, 0, (0.51 + wave * 0.42) * weight)
        return 0
      }
      if (kind === 'stretch') {
        const stretch = Math.sin(progress * Math.PI) * weight
        body.rotation.x = -0.16 * stretch
        head.rotation.x = -0.16 * stretch
        leftArm.rotation.set(-0.5 * weight, 0, -0.62 - 2.01 * weight)
        rightArm.rotation.set(-0.5 * weight, 0, 0.62 + 2.01 * weight)
        leftElbow.rotation.x = rightElbow.rotation.x = -0.35 * stretch
        return 0.044 * stretch
      }
      if (kind === 'bow') {
        body.rotation.x = 0.53 * weight
        head.rotation.x = 0.15 * weight
        leftArm.rotation.set(-0.27 * weight, 0, -0.62 + 0.51 * weight)
        rightArm.rotation.set(-0.27 * weight, 0, 0.62 - 0.51 * weight)
        leftElbow.rotation.x = rightElbow.rotation.x = -0.66 * weight
        return 0
      }
      if (kind === 'cuddle' && pet) {
        const hold = reducedMotion ? ease * 0.88 : ease
        const petting = Math.sin(progress * Math.PI * 6) * weight
        body.rotation.z = 0.094 * weight
        head.rotation.set(0.26 * weight, -0.16 * weight, 0.17 * weight)
        leftArm.rotation.set(-0.92 * hold, 0.13 * hold, -0.62 + 0.82 * hold)
        leftElbow.rotation.set(-0.53 * hold, 0, 0.73 * hold)
        rightArm.rotation.set((-1.42 + 0.195 * petting) * hold, 0, 0.62 - (1.03 - 0.21 * petting) * hold)
        rightElbow.rotation.set(-0.48 * hold, 0, -0.26 * hold)
        pet.visible = ease > 0.03
        pet.position.set(-0.133, -0.067 + 0.071 * hold, 0.378 + 0.076 * hold)
        pet.scale.setScalar(0.438 * ease)
        pet.rotation.set(-0.055, -0.12 + 0.095 * petting, -0.14)
        petHead.rotation.z = -0.053 * petting
        return 0
      }
      const beat = Math.sin(progress * Math.PI * 6)
      body.rotation.z = beat * 0.26 * weight
      head.rotation.z = -beat * 0.32 * weight
      leftArm.rotation.set(-0.53 * weight, 0.07, -0.62 - (1 + beat * 0.33) * weight)
      rightArm.rotation.set(-0.53 * weight, -0.07, 0.62 + (1 - beat * 0.33) * weight)
      leftElbow.rotation.x = -0.055 - 0.49 * weight
      rightElbow.rotation.x = -0.055 - 0.49 * weight
      return reducedMotion ? 0 : Math.abs(beat) * 0.15 * weight
    },
  }
}
