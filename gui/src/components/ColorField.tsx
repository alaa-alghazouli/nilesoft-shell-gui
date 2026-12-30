import { useId } from 'react';
import { colorsCatalog } from '../lib/catalogs';

interface ColorFieldProps {
  label: string;
  value?: string | null;
  onChange: (next: string | null) => void;
  allowAuto?: boolean;
  placeholder?: string;
}

function toPickerHex(value?: string | null): string {
  if (!value) return '#000000';
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value;
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  return '#2563eb';
}

export function ColorField({ label, value, onChange, allowAuto = true, placeholder = 'auto' }: ColorFieldProps) {
  const id = useId();
  const listId = `${id}-colors`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={toPickerHex(value)}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-9 shrink-0 cursor-pointer rounded border p-0.5"
          style={{ borderColor: 'var(--border-strong)', background: 'var(--surface-panel)' }}
        />
        <input
          id={id}
          list={listId}
          type="text"
          value={value ?? ''}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value.trim() ? e.target.value : null)}
          className="studio-input py-1 font-mono text-xs"
        />
        {allowAuto && value && (
          <button
            type="button"
            className="studio-btn px-2 py-1 text-[11px]"
            onClick={() => onChange(null)}
            title="Reset to auto"
          >
            Auto
          </button>
        )}
      </div>
      <datalist id={listId}>
        <option value="auto" />
        <option value="transparent" />
        {colorsCatalog.slice(0, 60).map((c) => (
          <option key={c.name} value={c.name} />
        ))}
      </datalist>
    </div>
  );
}
