import { describeMicError, FFT_SIZE, MicrophoneService, type MicrophoneDeps } from './microphone'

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
  let pendingFrame: (() => void) | null = null
  const capture = { getStats: vi.fn(), dispose: vi.fn() }
  let sendChunk: (samples: Float32Array) => void = () => {}
  const createCapture = vi.fn<MicrophoneDeps['createCapture']>(async (_ctx, _src, onChunk) => {
    sendChunk = (samples) => onChunk({ samples, startSample: 0, sampleRate: 48000 })
    return capture
  })
  const deps: Partial<MicrophoneDeps> = {
    createCapture,
    getMediaDevices: () => ({ getUserMedia }) as unknown as MediaDevices,
    createAudioContext: () => context as unknown as AudioContext,
    scheduleFrame: (cb) => {
      pendingFrame = cb
      return () => {
        if (pendingFrame === cb) pendingFrame = null
      }
    },
    queryPermission: async () => null,
  }
  return {
    deps,
    track,
    context,
    source,
    analyser,
    getUserMedia,
    capture,
    createCapture,
    sendChunk: (samples: Float32Array) => sendChunk(samples),
    /** Chạy khung đọc tín hiệu tiếp theo */
    runFrame: () => {
      const cb = pendingFrame
      pendingFrame = null
      cb?.()
    },
    hasPendingFrame: () => pendingFrame !== null,
  }
}

describe('describeMicError', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'unavailable'],
    ['OverconstrainedError', 'unavailable'],
    ['NotReadableError', 'error'],
    ['Weird', 'error'],
  ])('%s → %s', (name, status) => {
    expect(describeMicError(new DOMException('x', name)).status).toBe(status)
  })
})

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

  it('đọc tín hiệu liên tục và tính RMS/peak', async () => {
    const f = createFakes(() => 0.5)
    const mic = new MicrophoneService(f.deps)
    const frames: { rms: number; peak: number; length: number }[] = []
    mic.onFrame((fr) => frames.push({ rms: fr.rms, peak: fr.peak, length: fr.samples.length }))
    await mic.start()
    f.runFrame()
    f.runFrame()
    f.runFrame()
    expect(frames).toHaveLength(3)
    expect(frames[0]).toEqual({ rms: 0.5, peak: 0.5, length: FFT_SIZE })
    expect(f.hasPendingFrame()).toBe(true)
  })

  it('chuyển tiếp luồng mẫu thô tới onChunk, ngừng khi tắt', async () => {
    const f = createFakes()
    const mic = new MicrophoneService(f.deps)
    const onChunk = vi.fn()
    mic.onChunk(onChunk)
    await mic.start()
    f.sendChunk(new Float32Array(1024))
    expect(onChunk).toHaveBeenCalledTimes(1)
    mic.stop()
    expect(f.capture.dispose).toHaveBeenCalled()
    f.sendChunk(new Float32Array(1024))
    expect(onChunk).toHaveBeenCalledTimes(1)
    expect(mic.getCaptureStats()).toBeNull()
  })

  it('tắt trong lúc đang khởi tạo bộ thu: giải phóng mic và giữ trạng thái tắt', async () => {
    const f = createFakes()
    let ready!: () => void
    f.createCapture.mockImplementationOnce(async () => {
      await new Promise<void>((r) => (ready = r))
      return f.capture
    })
    const mic = new MicrophoneService(f.deps)
    const pending = mic.start()
    await vi.waitFor(() => expect(f.createCapture).toHaveBeenCalled())
    mic.stop()
    ready()
    await pending
    expect(mic.getState().status).toBe('off')
    expect(f.track.stopped).toBe(true)
    expect(f.capture.dispose).toHaveBeenCalled()
  })

  it('tắt microphone: dừng track, đóng AudioContext, ngừng đọc', async () => {
    const f = createFakes()
    const mic = new MicrophoneService(f.deps)
    const onFrame = vi.fn()
    mic.onFrame(onFrame)
    await mic.start()
    mic.stop()
    expect(mic.getState().status).toBe('off')
    expect(f.track.stopped).toBe(true)
    expect(f.context.close).toHaveBeenCalled()
    expect(f.hasPendingFrame()).toBe(false)
    expect(mic.readFrame()).toBeNull()
    expect(onFrame).not.toHaveBeenCalled()
  })

  it('toggle bật/tắt', async () => {
    const f = createFakes()
    const mic = new MicrophoneService(f.deps)
    await mic.toggle()
    expect(mic.getState().status).toBe('on')
    await mic.toggle()
    expect(mic.getState().status).toBe('off')
  })

  it('người dùng từ chối quyền', async () => {
    const f = createFakes()
    f.getUserMedia.mockRejectedValueOnce(new DOMException('Permission denied', 'NotAllowedError'))
    const mic = new MicrophoneService(f.deps)
    await mic.start()
    expect(mic.getState().status).toBe('denied')
    expect(mic.getState().error).toMatch(/từ chối/)
    // Thử lại sau khi người dùng cho phép
    await mic.start()
    expect(mic.getState().status).toBe('on')
  })

  it('không có microphone', async () => {
    const f = createFakes()
    f.getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotFoundError'))
    const mic = new MicrophoneService(f.deps)
    await mic.start()
    expect(mic.getState().status).toBe('unavailable')
  })

  it('trình duyệt không hỗ trợ getUserMedia', async () => {
    const mic = new MicrophoneService({ getMediaDevices: () => undefined, queryPermission: async () => null })
    expect(mic.isSupported()).toBe(false)
    await mic.start()
    expect(mic.getState().status).toBe('unavailable')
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

  it('tắt trong lúc đang chờ cấp quyền thì huỷ stream nhận được sau đó', async () => {
    const f = createFakes()
    let grant!: (s: MediaStream) => void
    f.getUserMedia.mockImplementationOnce(() => new Promise((r) => (grant = r)))
    const mic = new MicrophoneService(f.deps)
    const pending = mic.start()
    expect(mic.getState().status).toBe('requesting')
    mic.stop()
    grant({ getTracks: () => [f.track], getAudioTracks: () => [f.track] } as unknown as MediaStream)
    await pending
    expect(mic.getState().status).toBe('off')
    expect(f.track.stopped).toBe(true)
  })

  it('microphone bị rút ra khi đang dùng', async () => {
    const f = createFakes()
    const mic = new MicrophoneService(f.deps)
    await mic.start()
    f.track.dispatchEvent(new Event('ended'))
    expect(mic.getState().status).toBe('error')
    expect(mic.getState().error).toMatch(/ngắt kết nối/)
    expect(f.hasPendingFrame()).toBe(false)
  })

  it('hiển thị trạng thái từ chối từ Permissions API và cập nhật khi người dùng đổi quyền', async () => {
    const f = createFakes()
    const permission = { state: 'denied', onchange: null } as unknown as PermissionStatus & {
      state: PermissionState
      onchange: (() => void) | null
    }
    const mic = new MicrophoneService({ ...f.deps, queryPermission: async () => permission })
    await mic.checkPermission()
    expect(mic.getState().status).toBe('denied')
    ;(permission as { state: PermissionState }).state = 'prompt'
    permission.onchange!()
    expect(mic.getState().status).toBe('off')
  })
})
