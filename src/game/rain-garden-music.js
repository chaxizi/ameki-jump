const eighth = 0.34
const pitches = { C: 0, 'C#': 1, D: 2, E: 4, 'F#': 6, G: 7, A: 9, B: 11 }

// Each measure has six eighth notes. A melody entry gives its beat and pitch.
const measures = [
  { bass: 'D3', chord: ['A3', 'D4', 'F#4', 'E5'], melody: [[0, 'F#5'], [2, 'A5'], [3, 'E5'], [5, 'D5']] },
  { bass: 'C#3', chord: ['A3', 'C#4', 'E4', 'B4'], melody: [[0, 'E5'], [2, 'F#5'], [3, 'C#5']] },
  { bass: 'B2', chord: ['F#3', 'A3', 'D4', 'F#4'], melody: [[0, 'D5'], [2, 'F#5'], [3, 'A5'], [4.5, 'B5']] },
  { bass: 'G2', chord: ['D4', 'F#4', 'G4', 'B4'], melody: [[0, 'A5'], [3, 'F#5'], [5, 'E5']] },
  { bass: 'E3', chord: ['B3', 'D4', 'E4', 'G4'], melody: [[0, 'G5'], [1.5, 'F#5'], [3, 'E5'], [4.5, 'B4']] },
  { bass: 'G2', chord: ['D4', 'F#4', 'A4', 'B4'], melody: [[0, 'D5'], [2, 'G5'], [3, 'B5']] },
  { bass: 'A2', chord: ['E3', 'G3', 'D4', 'E4'], melody: [[0, 'A5'], [2, 'G5'], [3, 'E5'], [5, 'F#5']] },
  { bass: 'D3', chord: ['A3', 'D4', 'E4', 'F#4'], melody: [[0, 'D5'], [3.5, 'A4']] },
  { bass: 'B2', chord: ['F#3', 'A3', 'D4', 'E4'], melody: [[0, 'F#5'], [1.5, 'A5'], [3, 'D6'], [5, 'B5']] },
  { bass: 'G2', chord: ['D4', 'F#4', 'G4', 'B4'], melody: [[0, 'A5'], [2, 'F#5'], [3, 'G5']] },
  { bass: 'D3', chord: ['A3', 'D4', 'F#4', 'E5'], melody: [[0, 'E5'], [2, 'F#5'], [3, 'A5'], [4.5, 'E5']] },
  { bass: 'F#3', chord: ['A3', 'D4', 'E4', 'A4'], melody: [[0, 'D5'], [3, 'A4'], [5, 'B4']] },
  { bass: 'E3', chord: ['B3', 'D4', 'E4', 'G4'], melody: [[0, 'G5'], [2, 'B5'], [3, 'A5'], [4.5, 'G5']] },
  { bass: 'G2', chord: ['D4', 'F#4', 'A4', 'B4'], melody: [[0, 'F#5'], [2, 'E5'], [3, 'D5']] },
  { bass: 'A2', chord: ['E3', 'G3', 'C#4', 'E4'], melody: [[0, 'E5'], [2, 'G5'], [3, 'C#5'], [5, 'E5']] },
  { bass: 'D3', chord: ['A3', 'D4', 'E4', 'F#4'], melody: [[0, 'D5'], [3, 'A4'], [5, 'E5']] },
]

function frequency(note) {
  const midi = 12 * (Number(note.at(-1)) + 1) + pitches[note.slice(0, -1)]
  return 440 * 2 ** ((midi - 69) / 12)
}

function voice(context, destination, start, duration, pitch, volume, attack, type = 'sine') {
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  oscillator.type = type
  oscillator.frequency.value = pitch
  envelope.gain.setValueAtTime(0.0001, start)
  envelope.gain.exponentialRampToValueAtTime(volume, start + attack)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(envelope).connect(destination)
  oscillator.start(start)
  oscillator.stop(start + duration)
}

export async function renderRainGardenMusic() {
  const OfflineContext = window.OfflineAudioContext ?? window.webkitOfflineAudioContext
  if (!OfflineContext) return null
  const sampleRate = 24000
  const frameCount = Math.round(measures.length * 6 * eighth * sampleRate)
  const context = new OfflineContext(2, frameCount + 2 * sampleRate, sampleRate)
  const [left, center, right] = [-0.42, 0, 0.42].map(pan => {
    const channel = context.createStereoPanner()
    channel.pan.value = pan
    channel.connect(context.destination)
    return channel
  })
  const keys = [[0, 0], [1.5, 1], [2.5, 2], [3.5, 1], [4.5, 3], [5.5, 2]]

  measures.forEach(({ bass, chord, melody }, bar) => {
    const start = bar * 6 * eighth
    voice(context, center, start, 1.85, frequency(bass), 0.16, 0.048)
    voice(context, center, start + 3 * eighth, 1.18, frequency(bass) * 2, 0.07, 0.035)
    voice(context, left, start, 2.24, frequency(chord[1]), 0.065, 0.26)
    voice(context, right, start + 0.08, 2.18, frequency(chord[2]), 0.055, 0.29)
    keys.forEach(([beat, note], index) => {
      voice(context, index % 2 ? right : left, start + beat * eighth, 0.95, frequency(chord[note]), index === 0 ? 0.105 : 0.075, 0.019, 'triangle')
    })
    melody.forEach(([beat, note], index) => {
      const at = start + beat * eighth
      const pitch = frequency(note)
      voice(context, center, at, index === 0 ? 1.38 : 1.02, pitch, index === 0 ? 0.16 : 0.12, 0.009)
      voice(context, center, at, 0.24, pitch * 2.02, 0.035, 0.006)
      voice(context, right, at + eighth * 0.75, 0.93, pitch, 0.028, 0.012)
      voice(context, left, at + eighth * 1.5, 0.77, pitch, 0.017, 0.012)
    })
  })

  const buffer = await context.startRendering()
  // Wrap the decaying notes into the start so the loop keeps its natural tails.
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const samples = buffer.getChannelData(channel)
    for (let i = frameCount; i < samples.length; i += 1) {
      samples[i - frameCount] += samples[i]
    }
  }
  return { buffer, loopEnd: frameCount / sampleRate }
}
