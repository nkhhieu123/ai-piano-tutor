import { KEY_RANGE_PRESETS } from '../../services/music/keyboardLayout'

interface KeyRangeSelectorProps {
  value: string
  onChange: (presetId: string) => void
}

export default function KeyRangeSelector({ value, onChange }: KeyRangeSelectorProps) {
  return (
    <label className="flex items-center gap-2 whitespace-nowrap text-xs text-slate-400">
      <span className="hidden xl:inline">Bàn phím</span>
      <select
        aria-label="Số quãng tám hiển thị"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-surface-600 bg-surface-800 px-2 py-1 text-xs text-slate-200 outline-none focus:border-accent"
      >
        {KEY_RANGE_PRESETS.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.label}
          </option>
        ))}
      </select>
    </label>
  )
}
