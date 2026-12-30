import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useStudio } from '../state/store';
import { themePresetsCatalog } from '../lib/catalogs';
import { STARTER_PACKS } from '../lib/defaults';

export function OnboardingWizard() {
  const { showWizard, setShowWizard, systemStatus, updateConfig, applyNow, createBackupNow, notify } = useStudio();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [step, setStep] = useState(0);
  const [presetId, setPresetId] = useState('modern-auto');
  const [selectedPacks, setSelectedPacks] = useState<string[]>(['terminal', 'file-manage', 'goto']);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (showWizard && !dlg.open) dlg.showModal();
    else if (!showWizard && dlg.open) dlg.close();
  }, [showWizard]);

  const starterPresets = themePresetsCatalog.filter((p) =>
    ['modern-auto', 'modern-dark', 'modern-light', 'acrylic-glass', 'minimal-white'].includes(p.id),
  );

  const togglePack = (id: string) => {
    setSelectedPacks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const finish = async () => {
    const preset = themePresetsCatalog.find((p) => p.id === presetId);
    const menus = STARTER_PACKS.filter((p) => selectedPacks.includes(p.id)).flatMap((p) => p.createNodes());
    await createBackupNow('onboarding-original');
    updateConfig((prev) => ({
      ...prev,
      onboardingCompleted: true,
      theme: preset
        ? {
            ...prev.theme,
            ...preset.theme,
            background: { ...prev.theme.background, ...preset.theme.background },
            item: {
              ...prev.theme.item,
              ...preset.theme.item,
              text: { ...prev.theme.item.text, ...preset.theme.item?.text },
              back: { ...prev.theme.item.back, ...preset.theme.item?.back },
              border: { ...prev.theme.item.border, ...preset.theme.item?.border },
            },
            border: { ...prev.theme.border, ...preset.theme.border },
            shadow: { ...prev.theme.shadow, ...preset.theme.shadow },
            separator: { ...prev.theme.separator, ...preset.theme.separator },
            image: { ...prev.theme.image, ...preset.theme.image },
          }
        : prev.theme,
      menus,
    }));
    setShowWizard(false);
    await applyNow();
    notify('Setup complete! Right-click in Explorer to see your new menu.', 'success');
  };

  const steps = ['Detect & Backup', 'Starter Look', 'Menu Packs', 'Ready'];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => setShowWizard(false)}
      className="studio-dialog"
      style={{ maxWidth: '640px' }}
    >
      <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'var(--border-color)' }}>
        <div className="flex items-center gap-2.5">
          <Sparkles size={20} style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <h1 id={titleId} className="text-base font-semibold">
            Welcome to Nilesoft Shell Studio
          </h1>
        </div>
        <button type="button" className="studio-btn p-1.5" aria-label="Skip setup wizard" onClick={() => {
          updateConfig((p) => ({ ...p, onboardingCompleted: true }), false);
          setShowWizard(false);
        }}>
          <X size={16} />
        </button>
      </div>

      {/* Progress nav */}
      <nav aria-label="Setup progress" className="border-b px-6 py-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}>
        <ol className="flex items-center justify-between gap-2 text-xs">
          {steps.map((label, idx) => (
            <li
              key={label}
              aria-current={idx === step ? 'step' : undefined}
              className="flex items-center gap-1.5"
              style={{ color: idx <= step ? 'var(--accent)' : 'var(--text-muted)', fontWeight: idx === step ? 600 : 400 }}
            >
              <span
                className="inline-flex h-5 w-5 items-center justify-center rounded-full border text-[11px]"
                style={{
                  borderColor: idx <= step ? 'var(--accent)' : 'var(--border-strong)',
                  background: idx < step ? 'var(--accent)' : 'transparent',
                  color: idx < step ? 'var(--accent-text)' : undefined,
                }}
              >
                {idx < step ? <Check size={12} /> : idx + 1}
              </span>
              <span className="hidden sm:inline">{label}</span>
            </li>
          ))}
        </ol>
      </nav>

      <div className="scroller flex-1 overflow-y-auto p-6">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">Detect Nilesoft Shell & Safety Backup</h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              We keep your original right-click menu safe by saving a backup before making any changes. You can restore it with one click anytime.
            </p>
            <div className="studio-subcard flex items-start gap-3 p-4">
              <ShieldCheck size={22} style={{ color: 'var(--status-ok)' }} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-1 text-xs">
                <div className="font-semibold">
                  {systemStatus?.shellDllExists ? 'Nilesoft Shell is ready' : 'Ready to set up'}
                </div>
                <div className="font-mono opacity-80">{systemStatus?.shellDir}</div>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">Pick a starter look</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {starterPresets.map((preset) => {
                const active = preset.id === presetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPresetId(preset.id)}
                    className="rounded-xl border p-3.5 text-left transition-colors"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                      background: active ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{preset.label}</span>
                      {active && <Check size={15} style={{ color: 'var(--accent)' }} />}
                    </div>
                    <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">Choose starter menu packs</h2>
            <div className="space-y-2">
              {STARTER_PACKS.map((pack) => {
                const checked = selectedPacks.includes(pack.id);
                return (
                  <label
                    key={pack.id}
                    className="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5"
                    style={{
                      borderColor: checked ? 'var(--accent)' : 'var(--border-color)',
                      background: checked ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePack(pack.id)}
                      className="mt-1 accent-[var(--accent)]"
                    />
                    <span>
                      <span className="block text-sm font-semibold">{pack.label}</span>
                      <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>
                        {pack.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold">You are all set</h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Click <strong>Save &amp; Finish</strong> to save a safety backup and apply your new right-click menu.
            </p>
            <ul className="studio-subcard space-y-1.5 p-4 text-xs">
              <li>• Look: <strong>{starterPresets.find((p) => p.id === presetId)?.label}</strong></li>
              <li>• Menu packs: <strong>{selectedPacks.length ? selectedPacks.join(', ') : 'None'}</strong></li>
              <li>• Mode: <strong>Simple Mode</strong> — turn on Developer Mode anytime in Settings.</li>
            </ul>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t px-6 py-3.5" style={{ borderColor: 'var(--border-color)' }}>
        <button
          type="button"
          className="studio-btn"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          <ChevronLeft size={15} /> Back
        </button>
        {step < steps.length - 1 ? (
          <button type="button" className="studio-btn studio-btn-primary" onClick={() => setStep((s) => s + 1)}>
            Next <ChevronRight size={15} />
          </button>
        ) : (
          <button type="button" className="studio-btn studio-btn-primary" onClick={() => void finish()}>
            Apply & Finish
          </button>
        )}
      </div>
    </dialog>
  );
}
