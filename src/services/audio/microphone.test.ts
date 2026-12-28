import { MicrophoneService } from './microphone'

describe('MicrophoneService', () => {
  it('xin quyền với tín hiệu thô (tắt khử vọng/khử ồn/tự chỉnh mức)', async () => {
    const track = { stop: vi.fn() }
    const getUserMedia = vi.fn(async () => ({ getTracks: () => [track] }) as unknown as MediaStream)
    const mic = new MicrophoneService({ getMediaDevices: () => ({ getUserMedia }) as unknown as MediaDevices })
    await mic.start()
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      video: false,
    })
    expect(mic.getState().status).toBe('on')
    mic.stop()
    expect(track.stop).toHaveBeenCalled()
  })
})
