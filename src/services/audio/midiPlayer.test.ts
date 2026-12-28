import { makeNote } from '../../test/fixtures'
import { sortNotes } from '../music/noteQueries'
import { MidiPlayer, type NoteOutput } from './midiPlayer'

function createOutput() {
  let clock = 100
  const played: { midi: number; duration: number; time: number; velocity: number }[] = []
  const output: NoteOutput = {
    now: () => clock,
    playNote: (midi, duration, time, velocity) => played.push({ midi, duration, time, velocity }),
    releaseAll: vi.fn(),
  }
  return {
    output,
    played,
    /** Tăng đồng hồ theo từng bước 5ms như đồng hồ thật. */
    advance(seconds: number) {
      const steps = Math.round(seconds / 0.005)
      for (let i = 0; i < steps; i++) {
        clock += 0.005
        vi.advanceTimersByTime(5)
      }
    },
  }
}

const notes = sortNotes([makeNote(60, 0, 0.5), makeNote(64, 0.5, 0.5), makeNote(67, 1, 1), makeNote(48, 1, 1, 'left')])
const DURATION = 2

describe('MidiPlayer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('lên lịch phát nốt theo thời gian MIDI trên đồng hồ âm thanh', () => {
    const { output, played, advance } = createOutput()
    const player = new MidiPlayer(output, { startDelay: 0.05, lookahead: 0.1, intervalMs: 25 })
    player.load(notes, DURATION)
    player.play()
    expect(player.getState()).toBe('playing')
    expect(played.map((p) => p.midi)).toEqual([60])
    expect(played[0].time).toBeCloseTo(100.05)
    expect(played[0].duration).toBe(0.5)
    expect(played[0].velocity).toBe(0.8)

    advance(1.1)
    expect(played.map((p) => p.midi)).toEqual([60, 64, 48, 67])
    expect(played[1].time).toBeCloseTo(100.55)
    expect(played[2].time).toBeCloseTo(101.05)
  })

  it('vị trí phát đồng bộ với đồng hồ âm thanh', () => {
    const { output, advance } = createOutput()
    const player = new MidiPlayer(output, { startDelay: 0 })
    player.load(notes, DURATION)
    player.play()
    advance(0.75)
    expect(player.getCurrentTime()).toBeCloseTo(0.75)
  })

  it('kết thúc bài: chuyển trạng thái ended và dừng ở cuối', () => {
    const { output, advance } = createOutput()
    const player = new MidiPlayer(output, { startDelay: 0 })
    const states: string[] = []
    player.subscribe((s) => states.push(s.state))
    player.load(notes, DURATION)
    player.play()
    advance(2.5)
    expect(player.getState()).toBe('ended')
    expect(player.getCurrentTime()).toBe(DURATION)
    expect(states.at(-1)).toBe('ended')
  })

  it('dừng giữ vị trí và nhả các nốt đang vang', () => {
    const { output, played, advance } = createOutput()
    const player = new MidiPlayer(output, { startDelay: 0 })
    player.load(notes, DURATION)
    player.play()
    advance(0.6)
    player.stop()
    expect(output.releaseAll).toHaveBeenCalled()
    expect(player.getCurrentTime()).toBeCloseTo(0.6)
    const count = played.length
    advance(2)
    expect(played.length).toBe(count)
  })

  it('phát từ vị trí bất kỳ chỉ phát các nốt bắt đầu từ đó', () => {
    const { output, played } = createOutput()
    const player = new MidiPlayer(output, { startDelay: 0, lookahead: 0.1 })
    player.load(notes, DURATION)
    player.play(0.95)
    expect(played.map((p) => p.midi)).toEqual([48, 67])
  })

  it('không phát khi chưa có bài', () => {
    const { output } = createOutput()
    const player = new MidiPlayer(output)
    player.play()
    expect(player.getState()).toBe('stopped')
  })

  it('tua khi đang dừng chỉ đổi vị trí (giới hạn trong bài)', () => {
    const { output, played } = createOutput()
    const player = new MidiPlayer(output)
    player.load(notes, DURATION)
    player.seek(5)
    expect(player.getCurrentTime()).toBe(DURATION)
    player.seek(-1)
    expect(player.getCurrentTime()).toBe(0)
    expect(played).toHaveLength(0)
  })
})
