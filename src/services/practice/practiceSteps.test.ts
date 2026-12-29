import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Hand, NoteEvent } from '../../types'
import { parseMidi } from '../midi/midiParser'
import { midiToNoteName, octaveOf, pitchClassOf } from '../music/noteUtils'
import { buildPracticeSteps, stepIndexAt } from './practiceSteps'

const note = (midi: number, startTime: number, hand: Hand = 'right'): NoteEvent => ({
  id: `${midi}@${startTime}`,
  midi,
  name: midiToNoteName(midi),
  pitch: pitchClassOf(midi),
  octave: octaveOf(midi),
  startTime,
  duration: 0.5,
  velocity: 0.8,
  track: 0,
  hand,
})
const midisOf = (notes: NoteEvent[], hand?: 'both' | 'right' | 'left') =>
  buildPracticeSteps(notes, hand).map((s) => s.notes.map((n) => n.midi))

describe('buildPracticeSteps', () => {
  it('gom hợp âm (kể cả lệch vài mili giây) và bỏ nốt trùng', () => {
    expect(midisOf([note(64, 0), note(60, 0.01), note(60, 0.02), note(62, 0.5)])).toEqual([[60, 64], [62]])
  })

  it('lọc theo tay, giữ nốt không rõ tay', () => {
    const notes = [note(48, 0, 'left'), note(64, 0, 'right'), note(65, 1, 'unknown'), note(50, 2, 'left')]
    expect(midisOf(notes, 'right')).toEqual([[64], [65]])
    expect(midisOf(notes, 'left')).toEqual([[48], [65], [50]])
  })

  it('bài MIDI thật: mọi nốt đều nằm trong đúng một bước, thời gian tăng dần', () => {
    const song = parseMidi(readFileSync(resolve(__dirname, '../../../public/midi/ode-to-joy.mid')))
    const steps = buildPracticeSteps(song.notes)
    expect(steps.reduce((sum, s) => sum + s.notes.length, 0)).toBe(song.notes.length)
    expect(steps[0].notes.map((n) => n.name)).toEqual(['C3', 'E3', 'G3', 'E4'])
    for (let i = 1; i < steps.length; i++) expect(steps[i].startTime).toBeGreaterThan(steps[i - 1].startTime)
    expect(buildPracticeSteps(song.notes, 'right').every((s) => s.notes.length === 1)).toBe(true)
  })

  it('bài mẫu Twinkle: 42 nốt đơn', () => {
    const song = parseMidi(readFileSync(resolve(__dirname, '../../../public/midi/twinkle.mid')))
    const steps = buildPracticeSteps(song.notes)
    expect(steps).toHaveLength(42)
    expect(steps.slice(0, 7).map((s) => s.notes[0].name)).toEqual(['C4', 'C4', 'G4', 'G4', 'A4', 'A4', 'G4'])
  })

  it('tìm bước gần thời điểm tua tới', () => {
    const steps = buildPracticeSteps([note(60, 0), note(62, 1), note(64, 2)])
    expect([-1, 0.4, 0.6, 9].map((t) => stepIndexAt(steps, t))).toEqual([0, 0, 1, 2])
  })
})
