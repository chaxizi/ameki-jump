import * as THREE from 'three'
import { loadAmeki } from './ameki.js'
import { loadYuhuatang } from './yuhuatang.js'
import { FLOOR_COLOR, FLOOR_Y, makeLandingEffect, makePlatform, makeTargetMarker } from './playground.js'

const viewOffset = new THREE.Vector3(9, 9.4, 9)
const cameraFacing = Math.atan2(viewOffset.x, viewOffset.z)
const sunOffset = new THREE.Vector3(-1.4, 9.5, -6.4)
const shortestTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

export async function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(FLOOR_COLOR)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 65)
  const fill = new THREE.HemisphereLight(0xfffbf5, 0xe6d7f5, 1.85)
  const bounce = new THREE.DirectionalLight(0xf5efff, 0.65)
  bounce.position.set(6, 4, 7)
  const sun = new THREE.DirectionalLight(0xffefd8, 2.38)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -8
  sun.shadow.camera.right = 8
  sun.shadow.camera.top = 8
  sun.shadow.camera.bottom = -8
  sun.shadow.camera.near = 0.5
  sun.shadow.camera.far = 27
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 0.025
  sun.shadow.radius = 2

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ color: FLOOR_COLOR, toneMapped: false }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = FLOOR_Y - 0.003
  const shadows = new THREE.Mesh(floor.geometry, new THREE.ShadowMaterial({ color: 0x483773, opacity: 0.29 }))
  shadows.rotation.x = floor.rotation.x
  shadows.position.y = FLOOR_Y + 0.001
  shadows.receiveShadow = true
  shadows.material.depthWrite = false

  const platforms = new THREE.Group()
  const targetMarker = makeTargetMarker()
  const landingEffect = makeLandingEffect()
  scene.add(fill, bounce, sun, sun.target, floor, shadows, platforms, targetMarker.group, landingEffect.group)

  let ameki
  let yuhuatang
  try {
    [ameki, yuhuatang] = await Promise.all([
      loadAmeki(),
      loadYuhuatang().catch(error => { console.warn('Could not load Yuhuatang.', error); return null }),
    ])
  } catch (error) {
    renderer.dispose()
    throw error
  }
  scene.add(ameki.player)
  if (yuhuatang) {
    ameki.setPet(yuhuatang.carry)
    scene.add(yuhuatang.nap)
  }
  container.append(renderer.domElement)

  const focus = new THREE.Vector3()
  const wantedFocus = new THREE.Vector3()
  const projected = new THREE.Vector3()
  const visibleBounds = new THREE.Frustum()
  const projectionView = new THREE.Matrix4()
  const napSphere = new THREE.Sphere()
  const napBounds = yuhuatang && new THREE.Box3().setFromObject(yuhuatang.nap).getBoundingSphere(new THREE.Sphere())
  const worldPlatforms = new Map()
  const popups = new Set()
  let width = 0
  let height = 0
  let aspect = 1
  let span = 9
  let wantedSpan = span
  let facing = 0
  let desiredFacing = facing
  let gestureStartFacing
  let current
  let next
  let napIndex
  let cuddling = false
  let dirty = true
  let wasAnimating = false
  let lastPlatformFrame = -1
  let lastReducedMotion

  function frame() {
    const dx = next.x - current.x
    const dz = next.z - current.z
    const lateral = Math.abs(dx - dz) / Math.SQRT2
    wantedFocus.set(current.x + dx * 0.5, 0.61, current.z + dz * 0.5)
    const padding = aspect < 0.8 ? 4.2 : 3.65
    wantedSpan = Math.max(7.55, (lateral + padding) / aspect)
    dirty = true
  }

  function resize() {
    width = container.clientWidth
    height = container.clientHeight
    if (!width || !height) return
    aspect = width / height
    renderer.setSize(width, height, false)
    if (current) frame()
    dirty = true
  }
  new ResizeObserver(resize).observe(container)
  resize()

  function setRoute(trail, currentPlatform, target, immediate = false) {
    current = currentPlatform
    next = target
    const visible = [...trail, current, next]
    for (const [index, item] of worldPlatforms) {
      if (immediate || !visible.some(platform => platform.index === index)) {
        item.group.removeFromParent()
        item.dispose?.()
        worldPlatforms.delete(index)
      }
    }
    for (const platform of visible) {
      if (worldPlatforms.has(platform.index)) continue
      const item = makePlatform(platform)
      worldPlatforms.set(platform.index, item)
      platforms.add(item.group)
    }
    lastPlatformFrame = -1
    frame()
    targetMarker.setPlatform(next)
    if (yuhuatang) {
      if (immediate) {
        napIndex = undefined
        yuhuatang.nap.visible = false
      }
      if (napIndex === undefined && current.index % 8 === 2) {
        const alongZ = next.direction === Math.PI
        const x = THREE.MathUtils.lerp(current.x, next.x, 0.34) - (alongZ ? 2.86 : 0)
        const z = THREE.MathUtils.lerp(current.z, next.z, 0.34) - (alongZ ? 0 : 2.86)
        yuhuatang.nap.position.set(x, FLOOR_Y, z)
        napIndex = current.index
      }
    }
    sun.target.position.set(wantedFocus.x, 0, wantedFocus.z)
    sun.position.copy(sun.target.position).add(sunOffset)
    shadows.position.x = floor.position.x = wantedFocus.x
    shadows.position.z = floor.position.z = wantedFocus.z
    if (immediate) {
      focus.copy(wantedFocus)
      span = wantedSpan
      facing = next.direction
    }
    renderer.shadowMap.needsUpdate = true
  }

  function placePlayer(position, lift = 0) {
    ameki.player.position.set(position.x, position.y + 0.013 + lift, position.z)
    ameki.player.visible = position.y > FLOOR_Y - 0.42
    renderer.shadowMap.needsUpdate = true
    dirty = true
  }

  function positionPopups() {
    for (const { element, position } of popups) {
      projected.copy(position).project(camera)
      const x = (projected.x + 1) * width / 2
      const y = (1 - projected.y) * height / 2
      element.style.translate = `${x}px ${y}px`
    }
  }

  function updateNapVisibility() {
    if (napIndex === undefined) return
    const nap = yuhuatang.nap
    if (current.index > napIndex) {
      visibleBounds.setFromProjectionMatrix(projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      napSphere.center.copy(napBounds.center).add(nap.position)
      napSphere.radius = napBounds.radius + 0.27
      if (!visibleBounds.intersectsSphere(napSphere)) napIndex = undefined
    }
    const visible = napIndex !== undefined && !cuddling
    if (nap.visible !== visible) {
      nap.visible = visible
      renderer.shadowMap.needsUpdate = true
    }
  }

  return {
    canvas: renderer.domElement,
    hasYuhuatang: Boolean(yuhuatang),
    setRoute,
    compressPlatform(amount) {
      if (!current) return 0
      const { group } = worldPlatforms.get(current.index)
      const scale = 1 - amount
      if (group.scale.y !== scale) {
        group.scale.y = scale
        group.position.y = FLOOR_Y + (current.y - FLOOR_Y) * scale
        dirty = true
        renderer.shadowMap.needsUpdate = true
      }
      return group.position.y - current.y
    },
    touchPlatform(platform, perfect, now) {
      worldPlatforms.get(platform.index)?.touch?.(perfect, now)
      lastPlatformFrame = -1
    },
    setPlayer(position, pose, direction, { pitch = 0, roll = 0, faceNow = false } = {}) {
      gestureStartFacing = undefined
      ameki.pose(pose, pitch, roll)
      cuddling = false
      placePlayer(position)
      desiredFacing = direction
      if (faceNow) facing = direction
    },
    performGesture(position, kind, progress, reducedMotion) {
      const lift = ameki.gesture(kind, progress, reducedMotion)
      cuddling = kind === 'cuddle'
      placePlayer(position, lift)
      gestureStartFacing ??= facing
      const blend = THREE.MathUtils.smoothstep(progress, 0, 0.2)
      facing = gestureStartFacing + shortestTurn(gestureStartFacing, cameraFacing) * blend
      desiredFacing = facing
    },
    showPoints(position, points, perfect) {
      const element = document.createElement('span')
      const number = document.createElement('span')
      element.className = 'score-popup'
      number.className = perfect ? 'score-popup-number perfect' : 'score-popup-number'
      number.textContent = `+${points}`
      const popup = { element, position: new THREE.Vector3(position.x, position.y + 1.71, position.z) }
      number.addEventListener('animationend', () => {
        popups.delete(popup)
        element.remove()
      }, { once: true })
      popups.add(popup)
      element.append(number)
      container.append(element)
      positionPopups()
      dirty = true
    },
    clearFeedback() {
      landingEffect.clear()
      for (const { element } of popups) element.remove()
      popups.clear()
      dirty = true
    },
    feedback(...args) { landingEffect.play(...args) },
    hideTarget() {
      targetMarker.group.visible = false
      dirty = true
    },
    draw(now, delta, reducedMotion) {
      const turn = shortestTurn(facing, desiredFacing)
      const turning = Math.abs(turn) > 0.001
      const moving = focus.distanceToSquared(wantedFocus) > 0.00001 || Math.abs(wantedSpan - span) > 0.001
      const animating = landingEffect.update(now, reducedMotion)
      const platformFrame = Math.floor(now / 42)
      let platformMoving = false
      if (platformFrame !== lastPlatformFrame || reducedMotion !== lastReducedMotion) {
        for (const item of worldPlatforms.values()) {
          if (item.update?.(now, reducedMotion)) platformMoving = true
        }
        if (yuhuatang?.nap.visible && yuhuatang.breathe(now, reducedMotion)) platformMoving = true
        lastPlatformFrame = platformFrame
        lastReducedMotion = reducedMotion
      }
      if (!(dirty || moving || turning || animating || wasAnimating || platformMoving)) return
      if (platformMoving) renderer.shadowMap.needsUpdate = true

      const easing = reducedMotion ? 1 : 1 - Math.exp(-8 * delta)
      if (moving) {
        focus.lerp(wantedFocus, easing)
        span = THREE.MathUtils.lerp(span, wantedSpan, easing)
      }
      if (turning) {
        facing += turn * easing
        renderer.shadowMap.needsUpdate = true
      }
      ameki.player.rotation.y = facing
      camera.position.copy(focus).add(viewOffset)
      camera.lookAt(focus)
      camera.left = -span * aspect / 2
      camera.right = span * aspect / 2
      camera.bottom = -span / 2
      camera.top = span / 2
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      updateNapVisibility()
      renderer.render(scene, camera)
      positionPopups()
      dirty = false
      wasAnimating = animating
    },
  }
}
