interface BoxEditorProps {
  label: string;
  value: [number, number, number, number];
  onChange: (next: [number, number, number, number]) => void;
  min?: number;
  max?: number;
}

const SIDES = ['Left', 'Top', 'Right', 'Bottom'] as const;

export function BoxEditor({ label, value, onChange, min = 0, max = 64 }: BoxEditorProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
        {label}
      </legend>
      <div className="grid grid-cols-4 gap-2">
        {SIDES.map((side, idx) => (
          <label key={side} className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span>{side}</span>
            <input
              type="number"
              min={min}
              max={max}
              value={value[idx]}
              onChange={(e) => {
                const next: [number, number, number, number] = [...value];
                next[idx] = Number(e.target.value) || 0;
                onChange(next);
              }}
              className="studio-input py-1 text-xs"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
