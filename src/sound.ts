import move from './effects/chip-lay-3.ogg?inline'
import capture from './effects/chip-lay-1.ogg?inline'
import step from './effects/click1.ogg?inline'
import hint from './effects/question_004.ogg?inline'
import retry from './effects/minimize_008.ogg?inline'
import success from './effects/confirmation_001.ogg?inline'
import complete from './effects/confirmation_002.ogg?inline'

export type Cue = 'move' | 'capture' | 'hint' | 'retry' | 'success' | 'complete' | 'step'
type Settings = { volume: number; lessonSound?: boolean }

// Embedded CC0 effects from Kenney. The small offsets skip leading silence
// in the chip recordings so a move and its tap land on the same frame.
const clips: Record<Cue, [url: string, gain: number, speed: number, offset: number]> = {
  move: [move, 0.68, 1.04, 0.08],
  capture: [capture, 0.44, 0.46, 0.042],
  step: [step, 0.5, 0.86, 0],
  hint: [hint, 0.195, 1.13, 0],
  retry: [retry, 0.22, 1.12, 0.014],
  success: [success, 0.21, 1.18, 0],
  complete: [complete, 0.21, 0.94, 0],
}
const samples = new Map<Cue, AudioBuffer>()

// Decode only the bundled data URLs. This context never touches the speakers.
// The original synthesized effects are immediately available during startup or
// when a device cannot decode a recording.
function prepareSamples() {
  if (typeof OfflineAudioContext === 'undefined') return
  try {
    const decoder = new OfflineAudioContext(1, 1, 44100)
    for (const kind of Object.keys(clips) as Cue[]) {
      const url = clips[kind][0]
      if (!url.startsWith('data:') || !url.includes(';base64,')) continue
      const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0))
      void decoder
        .decodeAudioData(bytes.buffer)
        .then((buffer) => samples.set(kind, buffer))
        .catch(() => {})
    }
  } catch {
    // Keep the local synthesized effects on unsupported devices.
  }
}
prepareSamples()

const rate = 24000
const buffers = new Map<Cue, AudioBuffer>()
let context: AudioContext | undefined
const playing = new Map<'board' | 'feedback', GainNode>()
let rest: number | undefined

export function loudness(volume: number) {
  return Number.isFinite(volume) ? Math.max(0, Math.min(volume / 100, 1)) : 0
}

function effect(audio: AudioContext, kind: Cue) {
  const cached = buffers.get(kind)
  if (cached) return cached
  const length = kind === 'complete' ? 0.45 : kind === 'success' ? 0.26 : 0.18
  const clip = audio.createBuffer(1, Math.ceil(rate * length), rate)
  const samples = clip.getChannelData(0)
  let seed = 18431
  // The noisy edge models contact, then the material resonates and quickly damps.
  function impact(start: number, frequency: number, decay: number, texture: number, level: number) {
    let low = 0
    const first = Math.round(start * rate)
    const end = Math.min(samples.length, first + Math.ceil(7 * decay * rate))
    for (let i = first; i < end; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      const noise = seed / 2147483648 - 1
      low += (noise - low) * 0.27
      const time = (i - first) / rate
      const phase = 2 * Math.PI * frequency * time
      const ring = Math.sin(phase) + 0.45 * Math.sin(phase * 2.71) + 0.22 * Math.sin(phase * 4.39)
      const strike = (noise - low) * Math.exp(-time * 200) + low * 1.3
      const envelope = Math.min(1, time * 560) * Math.exp(-time / decay)
      samples[i] += level * envelope * ((1 - texture) * ring + texture * strike)
    }
  }
  switch (kind) {
    case 'move':
      impact(0, 366, 0.016, 0.35, 0.52)
      impact(0.006, 173, 0.025, 0.21, 0.23)
      break
    case 'capture':
      impact(0, 617, 0.011, 0.5, 0.45)
      impact(0.046, 255, 0.022, 0.27, 0.53)
      break
    case 'step':
      impact(0, 457, 0.012, 0.72, 0.3)
      break
    case 'hint':
      impact(0, 1113, 0.034, 0.36, 0.24)
      break
    case 'retry':
      impact(0, 183, 0.029, 0.46, 0.3)
      impact(0.034, 157, 0.022, 0.73, 0.14)
      break
    case 'success':
      impact(0, 673, 0.04, 0.28, 0.29)
      impact(0.008, 1423, 0.039, 0.27, 0.14)
      break
    case 'complete':
      impact(0, 516, 0.053, 0.25, 0.32)
      // Small, scattered glints of sound accompany the owl's confetti.
      for (const [delay, frequency] of [
        [0.013, 1382],
        [0.066, 813],
        [0.092, 1770],
        [0.159, 1194],
      ])
        impact(delay, frequency, 0.045, 0.43, 0.16)
      break
  }
  const tail = samples.length - 1
  for (let i = 0; i < 240; i++) samples[tail - i] *= i / 240
  buffers.set(kind, clip)
  return clip
}

export function cue(kind: Cue, prefs: Settings) {
  const level = loudness(prefs.volume)
  if (prefs.lessonSound === false || !level || typeof AudioContext === 'undefined') return
  try {
    const audio = (context ??= new AudioContext({ latencyHint: 'interactive' }))
    window.clearTimeout(rest)
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
    const sample = samples.get(kind)
    const gain = audio.createGain()
    gain.gain.value = level
    // A correct placement produces both a board impact and a response. Let
    // both finish while softening rapid repeats within the same channel.
    const channel = kind === 'move' || kind === 'capture' ? 'board' : 'feedback'
    playing.get(channel)?.gain.setTargetAtTime(0, audio.currentTime + 0.014, 0.014)
    playing.set(channel, gain)
    gain.connect(audio.destination)
    const when = audio.currentTime + (kind === 'success' || kind === 'complete' ? 0.045 : 0)
    let active = 0
    function play(buffer: AudioBuffer, amount: number, speed = 1, offset = 0) {
      const src = audio.createBufferSource()
      src.buffer = buffer
      src.playbackRate.value = speed
      const mix = audio.createGain()
      mix.gain.value = amount
      src.connect(mix).connect(gain)
      active++
      src.onended = () => {
        src.disconnect()
        mix.disconnect()
        if (--active) return
        gain.disconnect()
        if (playing.get(channel) !== gain) return
        playing.delete(channel)
        if (playing.size) return
        rest = window.setTimeout(() => {
          if (!playing.size && audio.state === 'running') void audio.suspend().catch(() => {})
        }, 1800)
      }
      src.start(when, offset)
    }
    if (!sample) play(effect(audio, kind), 1)
    else {
      const [, amount, speed, offset] = clips[kind]
      play(sample, amount, speed, offset)
      // A second, softer impact on a capture and glints for the owl's confetti.
      if (kind === 'capture' || kind === 'complete') play(effect(audio, kind), 0.34)
    }
  } catch {
    // Audio devices may be unavailable. Visual feedback still works.
  }
}
