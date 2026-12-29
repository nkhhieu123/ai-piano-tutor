import { FakeMidiAccess, FakeMidiInput } from '../../test/midi'
import { MidiInputService } from './midiInput'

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
