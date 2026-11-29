import { TAU, chargeFor, crossedDanceMilestone, guideFor, nextPlatform, planChestLaunch, planJump, scoreLanding, startPlatform } from './game/course.js'
import { createGameAudio } from './game/audio.js'
import { FLOOR_Y } from './game/playground.js'
import { createScene } from './game/scene.js'

const stage = document.querySelector('.playfield')
const scoreLabel = document.querySelector('#score')
const status = document.querySelector('#status')
const platformHint = document.querySelector('#platform-hint')
const jumpControl = document.querySelector('#jump-control')
const jumpButton = document.querySelector('#jump')
const powerMeter = document.querySelector('#power-meter')
const retryButton = document.querySelector('#retry')
const restartButton = document.querySelector('#restart')
const soundButton = document.querySelector('#sound')
const result = document.querySelector('#result')
const resultTitle = document.querySelector('#result-title')
const resultScore = document.querySelector('#result-score')
const resultBest = document.querySelector('#result-best')
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
const bestKey = 'ameki-jump:best'
const muteKey = 'ameki-jump:muted'
const lerp = (from, to, t) => from + (to - from) * t
const gestureDurations = { wave: 1790, dance: 2170 }

function readBest() {
  try {
    const number = Number(localStorage.getItem(bestKey))
    return Number.isSafeInteger(number) && number >= 0 ? number : 0
  } catch {
    return 0
  }
}

function readMuted() {
  try { return localStorage.getItem(muteKey) === '1' } catch { return false }
}

function showUnavailable() {
  stage.dataset.state = 'unavailable'
  jumpButton.disabled = true
  restartButton.disabled = true
  soundButton.disabled = true
  resultTitle.classList.remove('sr-only')
  resultTitle.textContent = '画面暂时打不开'
  resultScore.hidden = true
  resultBest.textContent = '请使用支持 WebGL 的浏览器。'
  retryButton.textContent = '刷新页面'
  result.hidden = false
  retryButton.addEventListener('click', () => window.location.reload(), { once: true })
  retryButton.focus({ preventScroll: true })
}

async function play() {
  const view = await createScene(document.querySelector('#scene'))
  let savedMuted = readMuted()
  const audio = createGameAudio({
    muted: savedMuted,
    onChange(on, muted) {
      soundButton.setAttribute('aria-pressed', String(on))
      soundButton.title = on ? '关闭声音' : '开启声音'
      if (muted !== savedMuted) {
        savedMuted = muted
        try { localStorage.setItem(muteKey, muted ? '1' : '0') } catch { /* Keep the sound setting for this session. */ }
      }
    },
  })
  let current
  let target
  let position
  let trail
  let state
  let score
  let centerStreak = 0
  let guide
  let best = readBest()
  let input = null
  let started = 0
  let lastFrame = 0
  let animationFrame
  let jump
  let touchedFloor = false
  let displayedPower = -1
  let gesture = null
  let nextWaveAt = 0
  let danceQueued = false

  function canCharge() {
    return state === 'ready' || (state === 'recovery' && Boolean(jump.landing))
  }

  function setState(nextState) {
    state = nextState
    stage.dataset.state = state
    jumpButton.setAttribute('aria-disabled', String(!canCharge() && state !== 'charging'))
  }

  function scheduleWave(now = performance.now()) {
    nextWaveAt = now + 6500 + Math.random() * 4800
  }

  function startGesture(kind, now) {
    gesture = { kind, started: now }
  }

  function showPower(value) {
    if (value === displayedPower) return
    displayedPower = value
    const percent = Math.round(value * 100)
    jumpControl.style.setProperty('--charge', `${percent}%`)
    powerMeter.setAttribute('aria-valuenow', String(percent))
    const aligned = (current.index === 0 || target.kind === 'chest') && value >= guide[0] && value <= guide[1]
    jumpControl.dataset.aligned = String(aligned)
    view.setAim(aligned)
  }

  function updateScore(points) {
    score += points
    if (score > best) {
      best = Math.max(score, readBest())
      try { localStorage.setItem(bestKey, String(best)) } catch { /* Keep the session record in memory. */ }
    }
    scoreLabel.textContent = String(score)
    if (points && !motion.matches) {
      scoreLabel.animate([{ transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' })
    }
  }

  function aimAtTarget() {
    guide = guideFor(position, target)
    platformHint.hidden = target.kind !== 'chest'
  }

  function reset(focusButton = false) {
    audio.clear()
    current = startPlatform
    target = nextPlatform(current)
    position = { x: current.x, y: current.y, z: current.z }
    trail = []
    aimAtTarget()
    score = 0
    centerStreak = 0
    input = null
    gesture = null
    danceQueued = false
    scheduleWave()
    result.hidden = true
    stage.dataset.first = 'true'
    setState('ready')
    showPower(0)
    updateScore(0)
    view.clearFeedback()
    view.setRoute(trail, current, target, true)
    view.setPlayer(position, 0, target.direction)
    status.textContent = '按住蓄力，目标亮起时松手。'
    if (focusButton) jumpButton.focus({ preventScroll: true })
  }

  function begin(source, pressedAt = performance.now()) {
    if (!canCharge()) return false
    gesture = null
    danceQueued = false
    input = source
    started = pressedAt
    setState('charging')
    showPower(0)
    void audio.startCharge(pressedAt, guide)
    view.setPlayer(position, 0.11, target.direction, { faceNow: true })
    return true
  }

  function cancel() {
    if (state !== 'charging') return
    audio.stopCharge()
    input = null
    setState('ready')
    scheduleWave()
    showPower(0)
    view.setPlayer(position, 0, target.direction)
  }

  function release(source, releasedAt = performance.now()) {
    if (state !== 'charging' || source !== input) return
    const charge = chargeFor(releasedAt - started)
    input = null
    const flight = planJump(position, current, target, charge)
    flight.flip = !motion.matches && Math.random() < 0.1
    showPower(charge)
    launch(flight, charge, performance.now())
  }

  function launch(flight, charge, now) {
    started = now
    jump = flight
    touchedFloor = false
    view.setAim(false)
    setState('air')
    void audio.takeOff(jump.duration, charge, started, jump.assisted)
  }

  function land(now) {
    started = now
    position = { x: jump.x, y: jump.y, z: jump.z }
    setState('recovery')
    if (!jump.landing) {
      audio.stopFlight()
      centerStreak = 0
      view.hideTarget()
      return
    }
    view.feedback(position.x, position.y, position.z, jump.perfect, now)
    if (jump.landing === target) {
      const bounce = target.kind === 'chest' && jump.perfect
      const previousScore = score
      const { streak, points } = jump.assisted ? { streak: centerStreak, points: 1 } : scoreLanding(centerStreak, jump.perfect)
      centerStreak = streak
      audio.land(jump.perfect ? 'perfect' : 'normal', streak)
      updateScore(points)
      view.showPoints(position, points, jump.perfect)
      danceQueued ||= crossedDanceMilestone(previousScore, score)
      trail = [...trail.slice(-1), current]
      current = target
      target = nextPlatform(current, position)
      stage.dataset.first = 'false'
      view.setRoute(trail, current, target)
      view.touchPlatform(current, jump.perfect, now)
      aimAtTarget()
      const feedback = bounce ? '箱盖打开，自动弹射。' :
        jump.assisted ? '弹射落地。' :
        jump.perfect ? `连续命中圆心 ${streak} 次，` : ''
      const hint = target.kind === 'chest' ? '下一块是弹射箱，踩中圆心可以自动弹射。' : ''
      status.textContent = `${feedback}获得 ${points} 分，当前 ${score} 分。${hint}`
      if (current.kind === 'earbuds') audio.playCaseMelody()
      if (bounce) launch(planChestLaunch(position, target), 0.72, performance.now())
    } else {
      centerStreak = 0
      audio.land('normal')
      status.textContent = '停在原地，可以再跳一次。'
      aimAtTarget()
    }
  }

  function finish() {
    setState('ended')
    showPower(0)
    status.textContent = `${jump.short ? '这一跳短了。' : '这一跳远了。'}本局 ${score} 分。`
    resultScore.textContent = String(score)
    resultBest.textContent = `纪录 ${best}`
    result.hidden = false
    retryButton.focus({ preventScroll: true })
  }

  function animateIdle(now) {
    if (motion.matches) {
      if (gesture) {
        gesture = null
        view.setPlayer(position, 0, target.direction, { faceNow: true })
      }
      return
    }
    if (!gesture && now >= nextWaveAt) startGesture('wave', now)
    if (!gesture) return

    const progress = (now - gesture.started) / gestureDurations[gesture.kind]
    if (progress < 1) {
      view.performGesture(position, gesture.kind, progress)
    } else {
      gesture = null
      scheduleWave(now)
      view.setPlayer(position, 0, target.direction)
    }
  }

  function tick(now) {
    const delta = Math.min(0.05, Math.max(0, (now - (lastFrame || now)) / 1000))
    lastFrame = now
    if (state === 'ready') {
      animateIdle(now)
    } else if (state === 'charging') {
      const power = chargeFor(now - started)
      if (power !== displayedPower) {
        showPower(power)
        view.setPlayer(position, lerp(0.11, 0.59, Math.sqrt(power)), target.direction)
      }
    } else if (state === 'air') {
      const t = Math.max(0, Math.min(1, (now - started) / jump.duration))
      const point = {
        x: lerp(jump.from.x, jump.x, t),
        y: lerp(jump.from.y, jump.y, t) + 4 * jump.height * t * (1 - t),
        z: lerp(jump.from.z, jump.z, t),
      }
      const spinProgress = Math.max(0, Math.min(1, (t - 0.16) / 0.67))
      const roll = jump.flip && !motion.matches ? TAU * spinProgress ** 2 * (3 - 2 * spinProgress) : 0
      view.setPlayer(point, lerp(0.59, 1.26, t), jump.direction, { roll })
      if (t === 1) land(now)
    } else if (state === 'recovery') {
      const t = Math.min(1, (now - started) / (jump.landing ? 250 : 430))
      if (jump.landing) {
        view.setPlayer(position, lerp(1.26, 1.77, t), target.direction)
        if (t === 1) {
          setState('ready')
          showPower(0)
          view.setPlayer(position, 0, target.direction)
          scheduleWave(now)
          if (danceQueued && !motion.matches) startGesture('dance', now)
          danceQueued = false
        }
      } else {
        const y = lerp(position.y, FLOOR_Y - 1.1, t * t)
        view.setPlayer({ ...position, y }, lerp(1.26, 1.54, t), jump.direction)
        if (y < FLOOR_Y && !touchedFloor) {
          touchedFloor = true
          audio.land('miss')
          view.feedback(position.x, FLOOR_Y, position.z, false, now)
        }
        if (t === 1) finish()
      }
    }
    view.draw(now, delta, motion.matches)
    animationFrame = requestAnimationFrame(tick)
  }

  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button:not(#jump), .result')) return
    if (begin(event.pointerId, event.timeStamp)) stage.setPointerCapture(event.pointerId)
  })
  stage.addEventListener('lostpointercapture', event => { if (input === event.pointerId) cancel() })
  window.addEventListener('pointerup', event => release(event.pointerId, event.timeStamp))
  window.addEventListener('pointercancel', event => { if (input === event.pointerId) cancel() })
  stage.addEventListener('contextmenu', event => { if (state === 'charging') event.preventDefault() })
  jumpButton.addEventListener('click', event => {
    if (event.detail !== 0) return
    if (!begin('activation')) release('activation')
  })
  window.addEventListener('keydown', event => {
    if (event.code === 'Escape') cancel()
    const buttonKey = event.code === 'Enter' && event.target === jumpButton
    const jumpKey = event.code === 'Space' && (!event.target.closest?.('button') || event.target === jumpButton)
    if ((!jumpKey && !buttonKey) || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    if (!event.repeat) begin(event.code, event.timeStamp)
  })
  window.addEventListener('keyup', event => {
    if (input !== event.code) return
    event.preventDefault()
    release(event.code, event.timeStamp)
  })
  window.addEventListener('blur', cancel)
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden || state === 'unavailable')
    if (document.hidden) cancel()
  })
  window.addEventListener('storage', event => { if (event.key === bestKey) best = Math.max(best, readBest()) })
  view.canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(animationFrame)
    audio.setHidden(true)
    input = null
    state = 'unavailable'
    view.canvas.hidden = true
    showUnavailable()
  })
  restartButton.addEventListener('click', () => reset(true))
  soundButton.addEventListener('click', audio.toggle)
  retryButton.addEventListener('click', () => { if (state === 'ended') reset(true) })

  restartButton.disabled = false
  soundButton.disabled = !audio.available
  jumpButton.disabled = false
  reset()
  view.draw(performance.now(), 0, motion.matches)
  animationFrame = requestAnimationFrame(tick)
}

play().catch(error => {
  console.error(error)
  showUnavailable()
})
