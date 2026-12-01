import { MAX_HOLD_MS } from './course.js'
import { renderRainGardenMusic } from './rain-garden-music.js'

const holdLength = MAX_HOLD_MS / 1000
const landingSounds = {
  normal: { pitch: 349.23, duration: 0.104, ring: 2.02, ringVolume: 0.041, tap: 1160 },
  perfect: { pitch: 587.33, duration: 0.218, ring: 2, ringVolume: 0.034, tap: 1380 },
  miss: { pitch: 146.83, duration: 0.135, ring: 2, ringVolume: 0.021, tap: 560 },
}

function chargePitch(power, [enter, leave]) {
  const throughWindow = Math.max(0, Math.min(leave - enter, power - enter))
  return 168 * 2 ** (1.33 * (power - 0.78 * throughWindow))
}

export function createGameAudio({ muted, onChange, withMusic = true }) {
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

  function isOn() {
    return context?.state === 'running' && !muted
  }

  function updateMix() {
    if (!context) return
    const now = context.currentTime
    master.gain.setTargetAtTime(muted || hidden ? 0 : 1, now, 0.018)
    music.gain.setTargetAtTime(chargeCue || flightCue ? 0.24 : 0.42, now, 0.06)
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
      if (withMusic && !musicStarted) {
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
    if (end !== pitch) oscillator.frequency.exponentialRampToValueAtTime(end, at + duration)
    voice(bus, oscillator, oscillator, at, duration, volume, attack)
  }

  function rustle(bus, at, duration, { pitch, end = pitch, volume, attack, type }) {
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    source.buffer = noise
    filter.type = type
    filter.Q.value = 0.7
    filter.frequency.setValueAtTime(pitch, at)
    if (end !== pitch) filter.frequency.exponentialRampToValueAtTime(end, at + duration)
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
      // The glide briefly flattens and warms as it passes through the center window.
      pitch[i] = chargePitch(power, guide)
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

  async function takeOff(milliseconds, charge, launchedAt, assisted, guide, layers) {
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
    if (!layers || layers.has('wind')) {
      rustle(bus, now, remaining, { pitch: 540 + charge * 120, end: 320, volume: 0.068, attack: 0.16, type: 'lowpass' })
    }
    if (elapsed < 0.13) {
      if (!layers || layers.has('lift')) {
        const pitch = chargePitch(charge, guide)
        tone(bus, now, remaining * 0.62, { pitch, end: pitch * 1.19, volume: 0.078, attack: 0.018 })
      }
      if (assisted && (!layers || layers.has('assist'))) {
        tone(bus, now + 0.045, 0.19, { pitch: 390, end: 930, volume: 0.14, wave: 'triangle' })
        tone(bus, now + 0.12, 0.17, { pitch: 587.33, end: 1174.66, volume: 0.095 })
      }
    }
  }

  function land(kind) {
    stopFlight()
    if (!isOn() || hidden) return
    retire(landingCue)
    landingCue = {}
    const bus = connectCue(landingCue)
    const now = context.currentTime + 0.005
    const { pitch, duration, ring, ringVolume, tap } = landingSounds[kind]
    tone(bus, now, duration, { pitch, volume: 0.142, attack: 0.006 })
    tone(bus, now, 0.064, { pitch: pitch * ring, volume: ringVolume, attack: 0.005 })
    rustle(bus, now, 0.043, { pitch: tap, volume: 0.053, attack: 0.004, type: 'bandpass' })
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

  return { available: Boolean(AudioContext), wake, startCharge, stopCharge, takeOff, stopFlight, land, toggle, clear, setHidden }
}
