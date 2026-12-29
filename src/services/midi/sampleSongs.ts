const midiUrl = (file: string) => `${import.meta.env.BASE_URL}midi/${file}`

/** Các bài MIDI mẫu đi kèm ứng dụng (public/midi). */
export const SAMPLE_SONGS = [
  { title: 'Ode to Joy (hai tay, 122 nốt)', url: midiUrl('ode-to-joy.mid') },
  { title: 'Twinkle Twinkle (một tay, 42 nốt)', url: midiUrl('twinkle.mid') },
]

/** Bài được tải sẵn khi mở ứng dụng */
export const SAMPLE_SONG_URL = SAMPLE_SONGS[0].url
