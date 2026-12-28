import { AudioCapture } from './audioCapture'

vi.mock('./worklets/capture-processor.js?url', () => ({ default: '/capture-processor.js' }))

function createContext() {
  const sink = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }
  const script = { connect: vi.fn(), disconnect: vi.fn(), onaudioprocess: null as unknown }
  return {
    sampleRate: 48000,
    destination: {},
    createGain: () => sink,
    createScriptProcessor: () => script,
    sink,
    script,
  }
}

describe('AudioCapture (dự phòng ScriptProcessor)', () => {
  it('nối nguồn → processor → gain 0 → destination và tính vị trí mẫu', async () => {
    const ctx = createContext()
    const source = { connect: vi.fn() }
    const chunks: { start: number; len: number }[] = []
    const cap = await AudioCapture.create(ctx as unknown as AudioContext, source as unknown as AudioNode, (c) =>
      chunks.push({ start: c.startSample, len: c.samples.length }),
    )
    expect(cap.getStats().mode).toBe('script-processor')
    expect(source.connect).toHaveBeenCalledWith(ctx.script)
    expect(ctx.sink.gain.value).toBe(0)

    cap.receive(new Float32Array(1024), 5000)
    cap.receive(new Float32Array(1024), 6024)
    expect(chunks).toEqual([
      { start: 0, len: 1024 },
      { start: 1024, len: 1024 },
    ])
    expect(cap.getStats()).toMatchObject({ samplesCaptured: 2048, chunks: 2, gaps: 0 })
  })

  it('phát hiện mất mẫu', async () => {
    const ctx = createContext()
    const cap = await AudioCapture.create(ctx as unknown as AudioContext, { connect: vi.fn() } as unknown as AudioNode, () => {})
    cap.receive(new Float32Array(1024), 0)
    cap.receive(new Float32Array(1024), 3072)
    expect(cap.getStats()).toMatchObject({ gaps: 1, droppedSamples: 2048 })
  })

  it('dispose ngắt kết nối', async () => {
    const ctx = createContext()
    const cap = await AudioCapture.create(ctx as unknown as AudioContext, { connect: vi.fn() } as unknown as AudioNode, () => {})
    cap.dispose()
    expect(ctx.script.disconnect).toHaveBeenCalled()
    expect(ctx.sink.disconnect).toHaveBeenCalled()
  })
})
