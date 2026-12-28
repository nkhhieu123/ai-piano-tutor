import { MidiPlayer } from './midiPlayer'
import { pianoSampler } from './pianoSampler'

/** Trình phát MIDI dùng chung, xuất âm thanh qua sampler piano. */
export const midiPlayer = new MidiPlayer(pianoSampler.playbackOutput)
