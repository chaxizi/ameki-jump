export const MAX_HOLD_MS = 1180
const MIN_DISTANCE = 1.58
const MAX_DISTANCE = 6.42
const PERFECT_RADIUS = 0.33
const DANCE_MILESTONES = [10, 25, 50]
export const TAU = Math.PI * 2

const styles = {
  cube: { kind: 'cube', halfX: 1.15, halfZ: 1.15, y: 0.16 },
  tile: { kind: 'tile', halfX: 1.17, halfZ: 1.17, y: 0.05 },
  flower: { kind: 'flower', halfX: 1.29, halfZ: 1.29, y: 0.02 },
  lantern: { kind: 'lantern', halfX: 1.24, halfZ: 1.24, y: 0.23 },
  disc: { kind: 'disc', halfX: 1.16, halfZ: 1.16, y: -0.08 },
  stack: { kind: 'stack', halfX: 1.05, halfZ: 1.05, y: 0.31 },
  chest: { kind: 'chest', halfX: 0.97, halfZ: 0.97, y: 0.84 },
  clock: { kind: 'clock', halfX: 1.29, halfZ: 0.94, y: 0.24 },
  puzzle: { kind: 'puzzle', halfX: 0.97, halfZ: 0.97, y: 0.39 },
  cat: { kind: 'cat', halfX: 1.11, halfZ: 1.02, y: 0.19 },
  rabbit: { kind: 'rabbit', halfX: 0.91, halfZ: 0.89, y: 0.15 },
  button: { kind: 'button', halfX: 0.67, halfZ: 0.67, y: -0.19, perfectRadius: 0.21 },
  bottle: { kind: 'bottle', halfX: 0.65, halfZ: 0.65, y: 0.18, perfectRadius: 0.21 },
  coffee: { kind: 'coffee', halfX: 0.73, halfZ: 0.73, y: 0.03, perfectRadius: 0.23 },
  milkTea: { kind: 'milkTea', halfX: 0.68, halfZ: 0.68, y: 0.43, perfectRadius: 0.21 },
  crystal: { kind: 'crystal', halfX: 0.84, halfZ: 0.84, y: 0.85 },
  anvil: { kind: 'anvil', halfX: 0.94, halfZ: 0.67, y: 0.26 },
  handheld: { kind: 'handheld', halfX: 1.49, halfZ: 0.636, y: -0.657, cornerRadius: 0.206, perfectRadius: 0.19 },
  heartCube: { kind: 'heartCube', halfX: 0.93, halfZ: 0.93, y: 0.64, cornerRatio: 0.22 },
}
const courseStyles = [
  styles.tile, styles.flower, styles.chest, styles.clock,
  styles.puzzle, styles.heartCube, styles.bottle, styles.lantern,
  styles.handheld, styles.rabbit, styles.coffee, styles.crystal,
  styles.disc, styles.milkTea, styles.stack, styles.anvil,
  styles.cat, styles.clock, styles.button, styles.puzzle, styles.cube,
]
const courseTurns = [1, -1, -1, 1, -1, 1, 1, -1, 1, 1, -1, -1, 1, -1, -1, 1, -1, 1, 1]
const openingDistances = [3.7, 4.4, 4.45]
const roundPlatforms = new Set(['disc', 'flower', 'lantern', 'button', 'bottle', 'coffee', 'milkTea'])

export const startPlatform = { ...styles.cube, index: 0, x: 0, z: 0 }

function turnsRight(index) {
  return courseTurns[(index - 1) % courseTurns.length] === 1
}

export function nextPlatform(from, origin = from) {
  const index = from.index + 1
  const variation = ((index * 73) % 151) / 150
  const style = courseStyles[(index - 1) % courseStyles.length]
  const difficulty = Math.max(0, Math.min(1, (index - 4) / 14))
  const near = style.perfectRadius ? 3.6 : 3.65
  const range = style.perfectRadius ? 1.12 + difficulty * 1.13 : 1.77 + difficulty * 0.56
  const distance = openingDistances[index - 1] ?? near + variation * range
  const right = turnsRight(index)
  return {
    ...style,
    index,
    x: origin.x - (right ? 0 : distance),
    z: origin.z - (right ? distance : 0),
    direction: right ? Math.PI : -Math.PI / 2,
    exitDirection: turnsRight(index + 1) ? Math.PI : -Math.PI / 2,
  }
}

export function chargeFor(milliseconds) {
  return Math.max(0, Math.min(1, milliseconds / MAX_HOLD_MS))
}

export function pickJumpTrick(roll = Math.random()) {
  if (roll >= 0.1) return null
  return roll < 0.05 ? 'front' : 'side'
}

function powerForDistance(distance) {
  return (distance - MIN_DISTANCE) / (MAX_DISTANCE - MIN_DISTANCE)
}

export function scoreLanding(streak, perfect) {
  const nextStreak = perfect ? streak + 1 : 0
  return { streak: nextStreak, points: perfect ? nextStreak * 2 : 1 }
}

export function crossedDanceMilestone(previousScore, score) {
  return DANCE_MILESTONES.some(goal => previousScore < goal && score >= goal) ||
    Math.floor(previousScore / 100) < Math.floor(score / 100)
}

export function guideFor(from, target) {
  const distance = Math.hypot(target.x - from.x, target.z - from.z)
  const radius = target.perfectRadius ?? PERFECT_RADIUS
  return [powerForDistance(distance - radius), powerForDistance(distance + radius)]
}

function contains(platform, x, z) {
  const dx = x - platform.x
  const dz = z - platform.z
  if (roundPlatforms.has(platform.kind)) {
    return Math.hypot(dx, dz) <= platform.halfX * outlineRadius(platform.kind, Math.atan2(dz, dx))
  }
  const radiusX = platform.cornerRatio ? platform.halfX * platform.cornerRatio : platform.cornerRadius ?? 0.15
  const radiusZ = platform.cornerRatio ? platform.halfZ * platform.cornerRatio : platform.cornerRadius ?? 0.15
  const cornerX = Math.max(0, Math.abs(dx) - platform.halfX + radiusX) / radiusX
  const cornerZ = Math.max(0, Math.abs(dz) - platform.halfZ + radiusZ) / radiusZ
  return Math.hypot(cornerX, cornerZ) <= 1
}

export function outlineRadius(kind, angle) {
  if (kind === 'flower') return 0.865 + 0.135 * Math.cos(5 * angle)
  if (kind === 'lantern') {
    const sector = TAU / 6
    const angleFromNormal = ((angle + TAU) % sector) - sector / 2
    return Math.cos(sector / 2) / Math.cos(angleFromNormal)
  }
  return 1
}

export function planJump(from, platform, target, charge) {
  const dx = target.x - from.x
  const dz = target.z - from.z
  const targetDistance = Math.hypot(dx, dz)
  const distance = MIN_DISTANCE + (MAX_DISTANCE - MIN_DISTANCE) * charge
  const x = from.x + dx * distance / targetDistance
  const z = from.z + dz * distance / targetDistance
  const offset = Math.hypot(x - target.x, z - target.z)
  const landing = contains(target, x, z) ? target : contains(platform, x, z) ? platform : null
  return {
    from,
    x,
    z,
    y: landing?.y ?? from.y + (target.y - from.y) * Math.min(1, distance / targetDistance),
    landing,
    perfect: landing === target && offset <= (target.perfectRadius ?? PERFECT_RADIUS),
    direction: target.direction,
    duration: 520 + distance * 38,
    height: 0.78 + charge * 0.94,
    short: distance < targetDistance,
  }
}

export function planChestLaunch(from, target) {
  const distance = Math.hypot(target.x - from.x, target.z - from.z)
  return {
    from,
    x: target.x,
    y: target.y,
    z: target.z,
    landing: target,
    perfect: true,
    assisted: true,
    direction: target.direction,
    duration: 515 + distance * 43,
    height: 1.73,
    short: false,
  }
}
