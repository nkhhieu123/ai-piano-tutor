import { makeNote } from '../../test/fixtures'
import { sortNotes } from '../music/noteQueries'
import { buildEvents, MAX_RATE, MidiPlayer, MIN_RATE, type NoteOutput } from './midiPlayer'

interface Ev {
  type: 'on' | 'off'
  midi: number
  time: number
  velocity?: number
}

function createOutput() {
  let clock = 100
  const events: Ev[] = []
  const output: NoteOutput = {
    now: () => clock,
    noteOn: (midi, time, velocity) => events.push({ type: 'on', midi, time, velocity }),
    noteOff: (midi, time) => events.push({ type: 'off', midi, time }),
    stopAll: vi.fn(),
  }
  return {
    output,
    events,
    ons: () => events.filter((e) => e.type === 'on'),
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

function setup(options = {}) {
  const out = createOutput()
  const player = new MidiPlayer(out.output, { startDelay: 0, lookahead: 0.1, intervalMs: 25, ...options })
  player.load(notes, DURATION)
  return { ...out, player }
}

describe('buildEvents', () => {
  it('note-off đứng trước note-on khi trùng thời điểm', () => {
    const events = buildEvents(sortNotes([makeNote(60, 0, 0.5), makeNote(60, 0.5, 0.5)]))
    expect(events.map((e) => `${e.type}@${e.time}`)).toEqual(['on@0', 'off@0.5', 'on@0.5', 'off@1'])
  })
})

describe('MidiPlayer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('lên lịch note-on/note-off theo thời gian MIDI trên đồng hồ âm thanh', () => {
    const { player, events, ons, advance } = setup({ startDelay: 0.05 })
    player.play()
    expect(player.getState()).toBe('playing')
    expect(ons().map((e) => e.midi)).toEqual([60])
    expect(ons()[0].time).toBeCloseTo(100.05)
    expect(ons()[0].velocity).toBe(0.8)

    advance(1.1)
    expect(ons().map((e) => e.midi)).toEqual([60, 64, 48, 67])
    expect(ons()[1].time).toBeCloseTo(100.55)
    expect(ons()[2].time).toBeCloseTo(101.05)
    const off60 = events.find((e) => e.type === 'off' && e.midi === 60)!
    expect(off60.time).toBeCloseTo(100.55)
  })

  it('vị trí phát đồng bộ với đồng hồ âm thanh', () => {
    const { player, advance } = setup()
    player.play()
    advance(0.75)
    expect(player.getCurrentTime()).toBeCloseTo(0.75)
  })

  it('tạm dừng: giữ vị trí, dừng mọi nốt, không lên lịch thêm', () => {
    const { player, output, events, advance } = setup()
    player.play()
    advance(0.6)
    player.pause()
    expect(player.getState()).toBe('paused')
    expect(output.stopAll).toHaveBeenCalledTimes(1)
    expect(player.getCurrentTime()).toBeCloseTo(0.6)
    const count = events.length
    advance(2)
    expect(events.length).toBe(count)
    expect(player.getCurrentTime()).toBeCloseTo(0.6)
  })

  it('tiếp tục đúng vị trí đã tạm dừng', () => {
    const { player, ons, advance } = setup()
    player.play()
    advance(0.6)
    player.pause()
    advance(5)
    const before = ons().length
    player.resume()
    expect(player.getState()).toBe('playing')
    expect(player.getCurrentTime()).toBeCloseTo(0.6)
    advance(0.5)
    expect(player.getCurrentTime()).toBeCloseTo(1.1)
    // Chỉ các nốt bắt đầu sau 0.6s được phát tiếp, không phát lại nốt cũ.
    expect(ons().slice(before).map((e) => e.midi)).toEqual([48, 67])
  })

  it('không gửi note-off cho nốt bắt đầu trước vị trí tiếp tục', () => {
    const { player, events, advance } = setup()
    player.seek(0.75) // giữa nốt 64 (0.5–1.0)
    player.play()
    advance(0.4)
    expect(events.some((e) => e.midi === 64)).toBe(false)
  })

  it('phát lại từ đầu', () => {
    const { player, ons, advance } = setup()
    player.play()
    advance(1.2)
    player.restart()
    expect(player.getCurrentTime()).toBeCloseTo(0)
    expect(ons().at(-1)!.midi).toBe(60)
  })

  it('kết thúc bài: trạng thái ended ở cuối bài, Play phát lại từ đầu', () => {
    const { player, ons, advance } = setup()
    const states: string[] = []
    player.subscribe((s) => states.push(s.state))
    player.play()
    advance(2.5)
    expect(player.getState()).toBe('ended')
    expect(player.getCurrentTime()).toBe(DURATION)
    expect(states.at(-1)).toBe('ended')
    const before = ons().length
    player.play()
    expect(player.getCurrentTime()).toBeCloseTo(0)
    expect(ons().slice(before)[0].midi).toBe(60)
  })

  it('tốc độ 0.5×: bài chạy chậm gấp đôi, nốt được lên lịch giãn ra', () => {
    const { player, ons, advance } = setup()
    player.setRate(0.5)
    player.play()
    advance(1)
    expect(player.getCurrentTime()).toBeCloseTo(0.5)
    expect(ons()[1].midi).toBe(64)
    expect(ons()[1].time - ons()[0].time).toBeCloseTo(1)
  })

  it('đổi tốc độ khi đang phát giữ nguyên vị trí', () => {
    const { player, advance } = setup()
    player.play()
    advance(0.5)
    player.setRate(2)
    expect(player.getCurrentTime()).toBeCloseTo(0.5)
    advance(0.25)
    expect(player.getCurrentTime()).toBeCloseTo(1)
  })

  it('giới hạn tốc độ', () => {
    const { player } = setup()
    player.setRate(10)
    expect(player.getRate()).toBe(MAX_RATE)
    player.setRate(0)
    expect(player.getRate()).toBe(MIN_RATE)
    player.setRate(Number.NaN)
    expect(player.getRate()).toBe(1)
  })

  it('không phát khi chưa có bài', () => {
    const { output } = createOutput()
    const player = new MidiPlayer(output)
    player.play()
    player.restart()
    expect(player.getState()).toBe('idle')
  })

  it('tua khi đang dừng chỉ đổi vị trí (giới hạn trong bài)', () => {
    const { player, events } = setup()
    player.seek(5)
    expect(player.getCurrentTime()).toBe(DURATION)
    player.seek(-1)
    expect(player.getCurrentTime()).toBe(0)
    expect(events).toHaveLength(0)
  })

  it('tua khi đang phát tiếp tục phát từ vị trí mới', () => {
    const { player, ons, output } = setup()
    player.play()
    player.seek(1)
    expect(output.stopAll).toHaveBeenCalled()
    expect(player.getState()).toBe('playing')
    expect(ons().slice(-2).map((e) => e.midi)).toEqual([48, 67])
  })

  it('stop về đầu bài', () => {
    const { player, advance } = setup()
    player.play()
    advance(0.5)
    player.stop()
    expect(player.getState()).toBe('idle')
    expect(player.getCurrentTime()).toBe(0)
  })
})
