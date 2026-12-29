/** Thiết bị MIDI giả lập theo đúng giao diện Web MIDI, dùng cho test. */
export class FakeMidiInput {
  state: MIDIPortDeviceState = 'connected'
  onmidimessage: ((event: { data: Uint8Array; timeStamp: number }) => void) | null = null
  readonly id: string
  readonly name: string

  constructor(id: string, name: string) {
    this.id = id
    this.name = name
  }

  send(...bytes: number[]) {
    this.onmidimessage?.({ data: new Uint8Array(bytes), timeStamp: performance.now() })
  }
}

export class FakeMidiAccess {
  readonly inputs = new Map<string, FakeMidiInput>()
  onstatechange: (() => void) | null = null

  constructor(...inputs: FakeMidiInput[]) {
    inputs.forEach((i) => this.inputs.set(i.id, i))
  }

  plug(input: FakeMidiInput) {
    input.state = 'connected'
    this.inputs.set(input.id, input)
    this.onstatechange?.()
  }

  unplug(input: FakeMidiInput) {
    input.state = 'disconnected'
    this.onstatechange?.()
  }

  asAccess(): MIDIAccess {
    return this as unknown as MIDIAccess
  }
}
