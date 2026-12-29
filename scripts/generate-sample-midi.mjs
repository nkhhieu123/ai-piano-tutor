/**
 * Tạo các file MIDI mẫu (phạm vi công cộng) trong public/midi:
 * - ode-to-joy.mid (L. v. Beethoven): "Right Hand" (giai điệu) và "Left Hand" (hợp âm đệm).
 * - twinkle.mid (dân ca Pháp): 42 nốt đơn tay phải, hợp để luyện tập bằng microphone.
 *
 * Chạy: npm run generate:sample
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import tonejsMidi from '@tonejs/midi'

const { Midi } = tonejsMidi
const PPQ = 480
const BPM = 100
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = resolve(root, 'public/midi/ode-to-joy.mid')

// [tên nốt, số phách]
const A = [['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1], ['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1], ['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1]]
const ending1 = [['E4', 1.5], ['D4', 0.5], ['D4', 2]]
const ending2 = [['D4', 1.5], ['C4', 0.5], ['C4', 2]]
const B = [
  ['D4', 1], ['D4', 1], ['E4', 1], ['C4', 1],
  ['D4', 1], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['C4', 1],
  ['D4', 1], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['D4', 1],
  ['C4', 1], ['D4', 1], ['G3', 2],
]
const melody = [...A, ...ending1, ...A, ...ending2, ...B, ...A, ...ending2]

const C = ['C3', 'E3', 'G3']
const G = ['G2', 'B2', 'D3']
// Mỗi phần tử: [hợp âm, số phách]
const phraseA1 = [[C, 4], [G, 4], [C, 4], [G, 4]]
const phraseA2 = [[C, 4], [G, 4], [C, 4], [G, 2], [C, 2]]
const phraseB = [[G, 4], [G, 2], [C, 2], [G, 4], [C, 2], [G, 2]]
const harmony = [...phraseA1, ...phraseA2, ...phraseB, ...phraseA2]

const NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const toMidi = (name) => {
  const m = /^([A-G])(#?)(\d)$/.exec(name)
  if (!m) throw new Error(`Bad note ${name}`)
  return (Number(m[3]) + 1) * 12 + NOTE_INDEX[m[1]] + (m[2] ? 1 : 0)
}
const beats = (seq) => seq.reduce((sum, [, b]) => sum + b, 0)
if (beats(melody) !== beats(harmony)) throw new Error(`Độ dài không khớp: ${beats(melody)} vs ${beats(harmony)}`)

const midi = new Midi()
midi.header.setTempo(BPM)
midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] })
midi.header.name = 'Ode to Joy'
midi.header.update()

const right = midi.addTrack()
right.name = 'Right Hand'
right.channel = 0
let tick = 0
melody.forEach(([note, b], i) => {
  // Nhấn nhẹ phách đầu mỗi ô nhịp, legato 95%.
  const accent = (tick / PPQ) % 4 === 0 ? 0.85 : 0.72
  right.addNote({ midi: toMidi(note), ticks: tick, durationTicks: Math.round(b * PPQ * 0.95), velocity: i === melody.length - 1 ? 0.7 : accent })
  tick += b * PPQ
})

const left = midi.addTrack()
left.name = 'Left Hand'
left.channel = 1
tick = 0
for (const [chord, b] of harmony) {
  for (const note of chord) left.addNote({ midi: toMidi(note), ticks: tick, durationTicks: Math.round(b * PPQ * 0.95), velocity: 0.55 })
  tick += b * PPQ
}

mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, Buffer.from(midi.toArray()))
console.log(`Đã tạo ${output} (${right.notes.length} nốt tay phải, ${left.notes.length} nốt tay trái, ${midi.duration.toFixed(1)}s)`)

// ---- Twinkle Twinkle Little Star: 6 câu, mỗi câu 6 nốt đen và 1 nốt trắng ----
const phrases = [
  ['C4', 'C4', 'G4', 'G4', 'A4', 'A4', 'G4'],
  ['F4', 'F4', 'E4', 'E4', 'D4', 'D4', 'C4'],
  ['G4', 'G4', 'F4', 'F4', 'E4', 'E4', 'D4'],
  ['G4', 'G4', 'F4', 'F4', 'E4', 'E4', 'D4'],
  ['C4', 'C4', 'G4', 'G4', 'A4', 'A4', 'G4'],
  ['F4', 'F4', 'E4', 'E4', 'D4', 'D4', 'C4'],
]
const twinkle = new Midi()
twinkle.header.setTempo(90)
twinkle.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] })
twinkle.header.name = 'Twinkle Twinkle Little Star'
twinkle.header.update()
const tune = twinkle.addTrack()
tune.name = 'Right Hand'
tick = 0
for (const phrase of phrases) {
  phrase.forEach((note, i) => {
    const b = i === phrase.length - 1 ? 2 : 1
    tune.addNote({ midi: toMidi(note), ticks: tick, durationTicks: Math.round(b * PPQ * 0.95), velocity: 0.75 })
    tick += b * PPQ
  })
}
const twinkleOutput = resolve(root, 'public/midi/twinkle.mid')
writeFileSync(twinkleOutput, Buffer.from(twinkle.toArray()))
console.log(`Đã tạo ${twinkleOutput} (${tune.notes.length} nốt)`)
