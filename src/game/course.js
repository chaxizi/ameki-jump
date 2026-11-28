const MAX_HOLD_MS = 1180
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
}
const stylesInOrder = [styles.cube, styles.tile, styles.flower, styles.lantern, styles.disc, styles.stack]
const courseTurns = [1, -1, -1, 1, -1, 1, 1, -1]

export const startPlatform = { ...styles.cube, index: 0, x: 0, z: 0 }

export function nextPlatform(from, origin = from) {
  const index = from.index + 1
  const variation = ((index * 73) % 151) / 150
  const distance = index === 1 ? 3.7 : index === 2 ? 4.4 : 3.65 + variation * 1.77
  const right = courseTurns[(index - 1) % courseTurns.length] === 1
  return {
    ...stylesInOrder[index % stylesInOrder.length],
    index,
    x: origin.x - (right ? 0 : distance),
    z: origin.z - (right ? distance : 0),
    direction: right ? Math.PI : -Math.PI / 2,
  }
}

export function chargeFor(milliseconds) {
  return Math.max(0, Math.min(1, milliseconds / MAX_HOLD_MS))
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
  return [powerForDistance(distance - PERFECT_RADIUS), powerForDistance(distance + PERFECT_RADIUS)]
}

function contains(platform, x, z) {
  const dx = x - platform.x
  const dz = z - platform.z
  if (platform.kind === 'disc' || platform.kind === 'flower' || platform.kind === 'lantern') {
    return Math.hypot(dx, dz) <= platform.halfX * outlineRadius(platform.kind, Math.atan2(dz, dx))
  }
  const radius = 0.15
  return Math.hypot(Math.max(0, Math.abs(dx) - platform.halfX + radius), Math.max(0, Math.abs(dz) - platform.halfZ + radius)) <= radius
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
    perfect: landing === target && offset <= PERFECT_RADIUS,
    direction: target.direction,
    duration: 520 + distance * 38,
    height: 0.78 + charge * 0.94,
    short: distance < targetDistance,
  }
}
