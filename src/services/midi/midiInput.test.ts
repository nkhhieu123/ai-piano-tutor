import { FakeMidiAccess, FakeMidiInput } from '../../test/midi'
import { MidiInputService, type MidiNoteMessage } from './midiInput'

const createPiano = () => new FakeMidiInput('p1', 'Digital Piano')

async function connect(...inputs: FakeMidiInput[]) {
  const access = new FakeMidiAccess(...inputs)
  const service = new MidiInputService(async () => access.asAccess())
  await service.start()
  return { access, service }
}

describe('phát hiện thiết bị MIDI', () => {
  it('liệt kê thiết bị đang cắm', async () => {
    const { service } = await connect(createPiano())
    expect(service.getState()).toEqual({
      status: 'on',
      devices: [{ id: 'p1', name: 'Digital Piano' }],
      error: null,
    })
  })

  it('cập nhật khi cắm và rút thiết bị', async () => {
    const { access, service } = await connect()
    expect(service.getState().status).toBe('no-device')
    const piano = createPiano()
    access.plug(piano)
    expect(service.getState()).toMatchObject({ status: 'on', devices: [{ name: 'Digital Piano' }] })
    access.unplug(piano)
    expect(service.getState()).toMatchObject({ status: 'no-device', devices: [] })
  })

  it('tắt trong lúc đang chờ quyền: giữ trạng thái tắt', async () => {
    let grant!: (access: MIDIAccess) => void
    const service = new MidiInputService(() => new Promise((resolve) => (grant = resolve)))
    const pending = service.start()
    expect(service.getState().status).toBe('requesting')
    service.stop()
    grant(new FakeMidiAccess(createPiano()).asAccess())
    await pending
    expect(service.getState().status).toBe('off')
  })
})

describe('trình duyệt không hỗ trợ hoặc từ chối', () => {
  it('không có Web MIDI: báo rõ, không ném lỗi', async () => {
    const service = new MidiInputService() // jsdom không có requestMIDIAccess
    await service.start()
    expect(service.getState()).toMatchObject({ status: 'unsupported', error: expect.stringContaining('Web MIDI') })
  })

  it('bị từ chối quyền, sau đó cho phép và thử lại được', async () => {
    const request = vi
      .fn<() => Promise<MIDIAccess>>()
      .mockRejectedValueOnce(new DOMException('denied', 'NotAllowedError'))
      .mockResolvedValueOnce(new FakeMidiAccess(createPiano()).asAccess())
    const service = new MidiInputService(request)
    await service.start()
    expect(service.getState()).toMatchObject({ status: 'denied', error: expect.stringContaining('từ chối') })
    await service.start()
    expect(service.getState().status).toBe('on')
  })

  it('lỗi khác được hiển thị nguyên nhân', async () => {
    const service = new MidiInputService(() => Promise.reject(new Error('driver hỏng')))
    await service.start()
    expect(service.getState()).toMatchObject({ status: 'error', error: expect.stringContaining('driver hỏng') })
  })
})

async function record(piano: FakeMidiInput) {
  const messages: MidiNoteMessage[] = []
  const connection = await connect(piano)
  connection.service.onNote((m) => messages.push(m))
  return { ...connection, messages }
}

describe('sự kiện phím', () => {
  it('đọc Note On với đúng phím và lực nhấn, trên mọi kênh', async () => {
    const piano = createPiano()
    const { messages, service } = await record(piano)
    piano.send(0x90, 60, 127)
    piano.send(0x95, 64, 64)
    expect(messages).toEqual([
      { type: 'on', midi: 60, velocity: 1 },
      { type: 'on', midi: 64, velocity: 64 / 127 },
    ])
    service.stop()
    piano.send(0x90, 62, 100)
    expect(messages.filter((m) => m.type === 'on')).toHaveLength(2)
  })

  it('đọc Note Off, kể cả dạng Note On với lực 0', async () => {
    const piano = createPiano()
    const { messages } = await record(piano)
    piano.send(0x90, 60, 100)
    piano.send(0x80, 60, 64)
    piano.send(0x90, 62, 100)
    piano.send(0x90, 62, 0)
    expect(messages.map((m) => `${m.type} ${m.midi}`)).toEqual(['on 60', 'off 60', 'on 62', 'off 62'])
  })

  it('rút đàn khi đang giữ phím: tự nhả phím', async () => {
    const piano = createPiano()
    const { access, messages } = await record(piano)
    piano.send(0x90, 60, 100)
    access.unplug(piano)
    expect(messages.at(-1)).toEqual({ type: 'off', midi: 60, velocity: 0 })
  })

  it('bỏ qua pedal, đồng hồ và active sensing', async () => {
    const piano = createPiano()
    const { messages } = await record(piano)
    piano.send(0xb0, 64, 127)
    piano.send(0xf8)
    piano.send(0xfe)
    expect(messages).toEqual([])
  })
})
