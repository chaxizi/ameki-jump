import { MAX_HOLD_MS } from './course.js'
import { renderRainGardenMusic } from './rain-garden-music.js'

const holdLength = MAX_HOLD_MS / 1000
const chimes = [
  [587.33, 739.99, 880],
  [659.25, 783.99, 987.77],
  [739.99, 880, 1174.66],
  [880, 1174.66, 1479.98],
]

export function createGameAudio({ muted, onChange }) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext
  let context
  let master
  let music
  let effects
  let noise
  let musicStarted = false
  let hidden = document.hidden
  let chargeCue
  let flightCue
  let landingCue
  let melodyCue

  function isOn() {
    return context?.state === 'running' && !muted
  }

  function updateMix() {
    if (!context) return
    const now = context.currentTime
    master.gain.setTargetAtTime(muted || hidden ? 0 : 1, now, 0.018)
    music.gain.setTargetAtTime(melodyCue ? 0.16 : chargeCue || flightCue ? 0.24 : 0.42, now, 0.06)
  }

  async function wake() {
    if (!AudioContext || muted || hidden || navigator.userActivation?.hasBeenActive === false) return false
    try {
      if (!context) {
        context = new AudioContext({ latencyHint: 'interactive' })
        master = context.createGain()
        master.gain.value = 0
        master.connect(context.destination)
        effects = context.createGain()
        effects.connect(master)
        music = context.createGain()
        music.gain.value = 0.42
        music.connect(master)
        noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1
        context.addEventListener('statechange', () => onChange(Boolean(isOn()), muted))
      }
      if (context.state !== 'running') await context.resume()
      if (!isOn() || hidden) return false
      onChange(true, muted)
      updateMix()
      if (!musicStarted) {
        musicStarted = true
        setTimeout(() => {
          renderRainGardenMusic().then(track => {
            if (!track) return
            const source = context.createBufferSource()
            source.buffer = track.buffer
            source.loop = true
            source.loopEnd = track.loopEnd
            source.connect(music)
            source.start()
          }).catch(() => { /* Effects remain available without a rendered track. */ })
        }, 0)
      }
      return true
    } catch {
      return false
    }
  }

  function voice(bus, source, output, at, duration, volume, attack) {
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0.0001, at)
    envelope.gain.exponentialRampToValueAtTime(volume, at + Math.min(attack, duration / 2))
    envelope.gain.exponentialRampToValueAtTime(volume * 0.24, at + duration * 0.74)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    output.connect(envelope).connect(bus)
    source.start(at)
    source.stop(at + duration)
  }

  function tone(bus, at, duration, { pitch, end = pitch, volume, wave = 'sine', attack = 0.008 }) {
    const oscillator = context.createOscillator()
    oscillator.type = wave
    oscillator.frequency.setValueAtTime(pitch, at)
    oscillator.frequency.exponentialRampToValueAtTime(end, at + duration)
    voice(bus, oscillator, oscillator, at, duration, volume, attack)
  }

  function rustle(bus, at, duration, { pitch, end, volume, attack, type }) {
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    source.buffer = noise
    filter.type = type
    filter.Q.value = 0.7
    filter.frequency.setValueAtTime(pitch, at)
    filter.frequency.exponentialRampToValueAtTime(end, at + duration)
    source.connect(filter)
    voice(bus, source, filter, at, duration, volume, attack)
  }

  function connectCue(cue) {
    cue.bus = context.createGain()
    cue.bus.connect(effects)
    return cue.bus
  }

  function retire(cue) {
    if (!cue?.bus) return
    const bus = cue.bus
    bus.gain.setTargetAtTime(0, context.currentTime, 0.006)
    setTimeout(() => bus.disconnect(), 40)
  }

  function stopCharge() {
    retire(chargeCue)
    chargeCue = null
    updateMix()
  }

  function stopFlight() {
    retire(flightCue)
    flightCue = null
    updateMix()
  }

  function clear() {
    retire(landingCue)
    landingCue = null
    retire(melodyCue)
    melodyCue = null
    stopCharge()
    stopFlight()
  }

  async function startCharge(pressedAt, guide) {
    stopCharge()
    if (muted || hidden) return
    const cue = {}
    chargeCue = cue
    if (isOn()) updateMix()
    else if (!await wake() || chargeCue !== cue) return
    const elapsed = Math.max(0, (performance.now() - pressedAt) / 1000)
    const duration = holdLength - elapsed
    if (duration < 0.025) return
    const bus = connectCue(cue)
    const now = context.currentTime + 0.005
    const enter = Math.max(0, guide[0])
    const leave = Math.max(enter, Math.min(1, guide[1]))
    const pitch = new Float32Array(96)
    const swell = new Float32Array(96)
    for (let i = 0; i < pitch.length; i += 1) {
      const t = i / (pitch.length - 1)
      const power = (elapsed + t * duration) / holdLength
      const throughWindow = Math.max(0, Math.min(leave - enter, power - enter))
      // The glide briefly flattens and warms as it passes through the center window.
      pitch[i] = 168 * 2 ** (1.33 * (power - 0.78 * throughWindow))
      const center = leave > enter ? (power - (enter + leave) / 2) / ((leave - enter) / 2) : 3
      const edge = Math.min(1, t * duration / 0.095, (1 - t) * duration / 0.12)
      swell[i] = Math.sin(edge * Math.PI / 2) * (0.078 + 0.023 * Math.exp(-(center ** 2)))
    }

    for (const [harmonic, volume] of [[1, 1], [2, 0.16]]) {
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      oscillator.frequency.setValueCurveAtTime(pitch.map(value => value * harmonic), now, duration)
      envelope.gain.setValueCurveAtTime(swell.map(value => value * volume), now, duration)
      oscillator.connect(envelope).connect(bus)
      oscillator.start(now)
      oscillator.stop(now + duration)
    }
  }

  async function takeOff(milliseconds, charge, launchedAt, assisted) {
    stopCharge()
    stopFlight()
    if (muted || hidden) return
    const cue = {}
    flightCue = cue
    if (isOn()) updateMix()
    else if (!await wake() || flightCue !== cue) return
    const duration = milliseconds / 1000
    const elapsed = Math.max(0, (performance.now() - launchedAt) / 1000)
    const remaining = duration - elapsed
    if (remaining <= 0.04) return
    const bus = connectCue(cue)
    const now = context.currentTime + 0.005
    rustle(bus, now, remaining, { pitch: 850 + charge * 450, end: 480, volume: 0.25, attack: 0.095, type: 'bandpass' })
    if (elapsed < 0.13) {
      tone(bus, now, Math.min(remaining, 0.25), { pitch: 205, end: 540 + charge * 180, volume: 0.2, attack: 0.024, wave: 'triangle' })
      if (assisted) {
        tone(bus, now + 0.045, 0.19, { pitch: 390, end: 930, volume: 0.14, wave: 'triangle' })
        tone(bus, now + 0.12, 0.17, { pitch: 587.33, end: 1174.66, volume: 0.095 })
      }
    }
    const ripples = [[0.29, 720, 910, 0.12], [0.56, 640, 530, 0.095], [0.76, 480, 320, 0.078]]
    ripples.forEach(([progress, pitch, end, volume]) => {
      const offset = duration * progress - elapsed
      if (offset < 0) return
      const lift = 1 + charge * 0.2
      tone(bus, now + offset, remaining - offset, { pitch: pitch * lift, end: end * lift, volume, attack: 0.027 })
    })
  }

  function land(kind, streak = 1) {
    stopFlight()
    if (!isOn() || hidden) return
    retire(landingCue)
    landingCue = {}
    const bus = connectCue(landingCue)
    const now = context.currentTime + 0.005
    const missed = kind === 'miss'
    tone(bus, now, missed ? 0.23 : 0.145, { pitch: missed ? 103 : 172, end: missed ? 52 : 78, volume: 0.28, wave: 'triangle' })
    rustle(bus, now, missed ? 0.25 : 0.1, { pitch: missed ? 580 : 1150, end: 310, volume: 0.21, attack: 0.01, type: 'lowpass' })
    if (kind === 'perfect') {
      const notes = chimes[Math.min(streak - 1, chimes.length - 1)]
      notes.forEach((pitch, index) => {
        const at = now + 0.024 + index * 0.058
        tone(bus, at, 0.38 + index * 0.085, { pitch, volume: 0.19 - index * 0.025 })
        tone(bus, at, 0.15, { pitch: pitch * 2.01, volume: 0.045 })
      })
    }
  }

  function playCaseMelody() {
    if (!isOn() || hidden) return
    retire(melodyCue)
    const cue = {}
    melodyCue = cue
    const bus = connectCue(cue)
    const start = context.currentTime + 0.14
    const notes = [[0, 440], [0.18, 587.33], [0.36, 739.99], [0.63, 880], [0.81, 659.25], [1.08, 587.33]]
    notes.forEach(([offset, pitch]) => {
      tone(bus, start + offset, 0.38, { pitch, volume: 0.13, wave: 'triangle' })
      tone(bus, start + offset + 0.073, 0.23, { pitch: pitch * 2, volume: 0.031 })
    })
    updateMix()
    setTimeout(() => {
      if (melodyCue !== cue) return
      retire(cue)
      melodyCue = null
      updateMix()
    }, 1630)
  }

  function toggle() {
    muted = Boolean(isOn())
    if (muted) clear()
    updateMix()
    onChange(false, muted)
    if (!muted) void wake()
  }

  function setHidden(value) {
    hidden = value
    if (hidden) clear()
    updateMix()
  }

  return { available: Boolean(AudioContext), startCharge, stopCharge, takeOff, stopFlight, land, playCaseMelody, toggle, clear, setHidden }
}
