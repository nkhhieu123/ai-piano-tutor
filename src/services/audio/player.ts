import { MidiPlayer } from './midiPlayer'
import { pianoSampler } from './pianoSampler'

/** Trình phát MIDI dùng chung, xuất âm thanh qua sampler piano. */
export const midiPlayer = new MidiPlayer({
  now: () => pianoSampler.now(),
  playNote: (midi, duration, time, velocity) => pianoSampler.playNote(midi, duration, time, velocity),
  releaseAll: () => pianoSampler.releaseAll(),
})
