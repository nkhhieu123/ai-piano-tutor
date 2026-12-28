import { Midi } from '@tonejs/midi'
import { MidiParseError, parseMidi } from './midiParser'

function buildMidi(tracks: { name?: string; channel?: number; notes: [number, number, number][] }[]) {
  const midi = new Midi()
  midi.header.setTempo(120)
  for (const t of tracks) {
    const track = midi.addTrack()
    if (t.name) track.name = t.name
    track.channel = t.channel ?? 0
    for (const [m, time, duration] of t.notes) track.addNote({ midi: m, time, duration, velocity: 0.5 })
  }
  return midi.toArray()
}

describe('parseMidi', () => {
  it('đọc pitch, octave, startTime, duration, velocity', () => {
    const song = parseMidi(buildMidi([{ name: 'Right Hand', notes: [[61, 0.5, 0.25], [60, 0, 0.5]] }]))
    expect(song.notes).toHaveLength(2)
    const [first, second] = song.notes
    expect(first).toMatchObject({ midi: 60, name: 'C4', pitch: 'C', octave: 4, startTime: 0 })
    expect(first.duration).toBeCloseTo(0.5)
    expect(first.velocity).toBeCloseTo(0.5, 1)
    expect(second).toMatchObject({ name: 'C#4', pitch: 'C#' })
    expect(second.startTime).toBeCloseTo(0.5)
    expect(song.duration).toBeCloseTo(0.75)
    expect(song.bpm).toBeCloseTo(120)
  })

  it('bỏ qua track bộ gõ (kênh 10) và track rỗng', () => {
    const song = parseMidi(
      buildMidi([
        { name: 'Drums', channel: 9, notes: [[36, 0, 0.1]] },
        { name: 'Empty', notes: [] },
        { name: 'Piano', notes: [[60, 0, 1]] },
      ]),
    )
    expect(song.tracks.map((t) => t.name)).toEqual(['Piano'])
  })

  it('báo lỗi với dữ liệu không phải MIDI', () => {
    expect(() => parseMidi(new TextEncoder().encode('hello world, not midi'))).toThrow(MidiParseError)
    expect(() => parseMidi(new Uint8Array(4))).toThrow(/quá nhỏ/)
  })

  it('báo lỗi khi file MIDI bị hỏng', () => {
    const bytes = buildMidi([{ notes: [[60, 0, 1]] }])
    expect(() => parseMidi(bytes.slice(0, 20))).toThrow(MidiParseError)
  })

  it('báo lỗi khi không có nốt nào', () => {
    expect(() => parseMidi(buildMidi([{ name: 'Empty', notes: [] }]))).toThrow(/không chứa nốt/)
  })
})
