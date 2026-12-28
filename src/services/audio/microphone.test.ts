import { FFT_SIZE, MicrophoneService, type MicrophoneDeps } from './microphone'

class FakeTrack extends EventTarget {
  label = 'Fake Mic'
  stopped = false
  stop() {
    this.stopped = true
  }
}

function createFakes(signal: (i: number) => number = (i) => 0.5 * Math.sin(i / 5)) {
  const track = new FakeTrack()
  const stream = {
    getTracks: () => [track],
    getAudioTracks: () => [track],
  } as unknown as MediaStream
  const analyser = {
    fftSize: 0,
    smoothingTimeConstant: 1,
    getFloatTimeDomainData: (buf: Float32Array) => {
      for (let i = 0; i < buf.length; i++) buf[i] = signal(i)
    },
  }
  const source = { connect: vi.fn(), disconnect: vi.fn() }
  const context = {
    state: 'running' as AudioContextState,
    sampleRate: 48000,
    createMediaStreamSource: vi.fn(() => source),
    createAnalyser: vi.fn(() => analyser),
    resume: vi.fn(async () => {}),
    close: vi.fn(async function (this: { state: string }) {
      context.state = 'closed'
    }),
  }
  const getUserMedia = vi.fn(async () => stream)
  const deps: Partial<MicrophoneDeps> = {
    getMediaDevices: () => ({ getUserMedia }) as unknown as MediaDevices,
    createAudioContext: () => context as unknown as AudioContext,
  }
  return {
    deps,
    track,
    context,
    source,
    analyser,
    getUserMedia,
  }
}

describe('MicrophoneService', () => {
  it('xin quyền với tín hiệu thô (tắt khử vọng/khử ồn/tự chỉnh mức)', async () => {
    const f = createFakes()
    const mic = new MicrophoneService(f.deps)
    await mic.start()
    expect(f.getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      video: false,
    })
  })

  it('khởi tạo Web Audio: source → analyser, không nối ra loa', async () => {
    const f = createFakes()
    const mic = new MicrophoneService(f.deps)
    const states: string[] = []
    mic.subscribe((s) => states.push(s.status))
    await mic.start()
    expect(states).toEqual(['requesting', 'on'])
    expect(f.source.connect).toHaveBeenCalledTimes(1)
    expect(f.source.connect).toHaveBeenCalledWith(f.analyser)
    expect(f.analyser.fftSize).toBe(FFT_SIZE)
    expect(mic.getState()).toMatchObject({ status: 'on', deviceLabel: 'Fake Mic', sampleRate: 48000 })
  })

  it('lỗi khởi tạo Web Audio: giải phóng stream', async () => {
    const f = createFakes()
    const mic = new MicrophoneService({
      ...f.deps,
      createAudioContext: () => {
        throw new Error('boom')
      },
    })
    await mic.start()
    expect(mic.getState()).toMatchObject({ status: 'error' })
    expect(mic.getState().error).toMatch(/Web Audio/)
    expect(f.track.stopped).toBe(true)
  })
})
