import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileCode2,
  Play,
  Plus,
  RefreshCw,
  Terminal,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useGui } from '../state/store';
import { backend } from '../lib/backend';
import { DEV_TEMPLATES, emptyConditions, uid } from '../lib/defaults';
import { validateNssTs } from '../lib/nssValidator';
import { computeLineDiff } from '../lib/diff';
import { handleTabListKeyDown } from '../lib/tabKeyboard';
import { ExpressionBuilder } from '../components/ExpressionBuilder';
import type {
  ActiveWindowInfo,
  ExternalModule,
  LogEntry,
  RegistryDiagItem,
  ScreenshotEntry,
} from '../types/schema';

const NssCodeEditor = lazy(async () => {
  const mod = await import('../components/NssCodeEditor');
  return { default: mod.NssCodeEditor };
});

type DevTab = 'preview' | 'expression' | 'variables' | 'modules' | 'diagnostics';
const DEV_TABS: readonly DevTab[] = ['preview', 'expression', 'variables', 'modules', 'diagnostics'];

function parseCliArgs(input: string): string[] {
  const args: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input)) !== null) {
    args.push(m[1] ?? m[2] ?? m[0]);
  }
  return args;
}

export function DeveloperPage() {
  const { config, updateConfig, compiled, existingFiles, refreshSystem, requireExplorerRestart, notify } = useGui();
  const [tab, setTab] = useState<DevTab>('preview');
  const fileNames = useMemo(() => Object.keys(compiled.files).sort(), [compiled.files]);
  const [selectedFile, setSelectedFile] = useState(fileNames[0] ?? 'shell.nss');
  const [showDiff, setShowDiff] = useState(false);

  useEffect(() => {
    if (fileNames.length > 0 && !fileNames.includes(selectedFile)) {
      setSelectedFile(fileNames[0]);
    }
  }, [fileNames, selectedFile]);

  const [exprDraft, setExprDraft] = useState('sel.count > 0 && package.exists("WindowsTerminal")');
  const [varName, setVarName] = useState('');
  const [varExpr, setVarExpr] = useState('');

  const [selectedModId, setSelectedModId] = useState<string | null>(config.externalModules[0]?.id ?? null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logFilter, setLogFilter] = useState<'all' | 'error' | 'warning' | 'info' | 'debug'>('all');
  const [regDiag, setRegDiag] = useState<RegistryDiagItem[]>([]);
  const [screenshots, setScreenshots] = useState<ScreenshotEntry[]>([]);
  const [activeWin, setActiveWin] = useState<ActiveWindowInfo | null>(null);
  const [cliArgs, setCliArgs] = useState('-register -treat -silent');
  const [cliOut, setCliOut] = useState<string | null>(null);

  const activeFileContent = compiled.files[selectedFile] ?? '';
  const prevFileContent = existingFiles[selectedFile] ?? '';
  const diffLines = useMemo(() => computeLineDiff(prevFileContent, activeFileContent), [prevFileContent, activeFileContent]);

  const activeModule = config.externalModules.find((m) => m.id === selectedModId) ?? null;
  const moduleValidation = useMemo(() => {
    if (!activeModule?.content) return { valid: true, diagnostics: [] };
    return validateNssTs(activeModule.content);
  }, [activeModule?.content]);

  const loadDiagnostics = async () => {
    try {
      const [l, r, s, w] = await Promise.all([
        backend.readShellLog(config.shellInstallDir),
        backend.getRegistryDiagnostics(),
        config.settings.screenshot.directory ? backend.listScreenshots(config.settings.screenshot.directory) : Promise.resolve([]),
        backend.getActiveWindowInfo(),
      ]);
      setLogs(l);
      setRegDiag(r);
      setScreenshots(s);
      setActiveWin(w);
    } catch (err) {
      notify(`Diagnostics refresh failed: ${String(err)}`, 'error');
    }
  };

  useEffect(() => {
    if (tab === 'diagnostics') {
      void loadDiagnostics();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const addCustomModule = () => {
    const id = uid('mod');
    const mod: ExternalModule = {
      id,
      name: `custom-${config.externalModules.length + 1}.nss`,
      path: `imports/custom/custom-${config.externalModules.length + 1}.nss`,
      enabled: true,
      slot: 'after_menus',
      condition: null,
      content: `// Custom unmanaged NSS module\n// Never overwritten by the visual compiler\nitem(type='file' title='Custom Dev Action' cmd='cmd.exe' args='/K echo "@sel.path"')\n`,
    };
    updateConfig((p) => ({ ...p, externalModules: [...p.externalModules, mod] }));
    setSelectedModId(id);
  };

  const addDevTemplate = (tpl: (typeof DEV_TEMPLATES)[number]) => {
    updateConfig((p) => ({
      ...p,
      menus: [
        ...p.menus,
        {
          kind: 'item',
          id: uid('devtpl'),
          enabled: true,
          title: tpl.title,
          image: { kind: 'glyph', value: tpl.glyph, color: tpl.color },
          cmdType: tpl.cmdType,
          cmd: tpl.cmd,
          args: tpl.args || null,
          admin: false,
          wait: false,
          isDefault: false,
          conditions: emptyConditions({ types: ['dir', 'back.dir', 'file'] }),
          multiCommands: [],
        },
      ],
    }));
    notify(`Added "${tpl.label}" item to Menu Builder.`, 'success');
  };

  const tabs: Array<{ id: DevTab; label: string }> = [
    { id: 'preview', label: 'Generated .nss & Diff' },
    { id: 'expression', label: 'Expression Builder (22 NS)' },
    { id: 'variables', label: `Variables (${config.variables.length})` },
    { id: 'modules', label: `Custom Modules (${config.externalModules.length})` },
    { id: 'diagnostics', label: 'Diagnostics, Logs & CLI' },
  ];

  const filteredLogs = logs.filter((l) => logFilter === 'all' || l.level === logFilter);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Developer Workspace</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Full Nilesoft Shell power: generated code diff, 22-namespace expression builder, variables, raw CodeMirror 6 modules, logs, screenshots, and COM diagnostics.
        </p>
      </div>

      <div role="tablist" aria-label="Developer tools" className="flex overflow-x-auto border-b" style={{ borderColor: 'var(--border-color)' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`dev-tab-${t.id}`}
            aria-controls={`dev-panel-${t.id}`}
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => handleTabListKeyDown(e, DEV_TABS, t.id, setTab, 'dev-tab-')}
            className="shrink-0 px-4 py-2.5 text-sm font-medium"
            style={{ color: tab === t.id ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Preview & Diff */}
      {tab === 'preview' && (
        <div role="tabpanel" aria-labelledby="dev-tab-preview" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {fileNames.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={selectedFile === f}
                  onClick={() => setSelectedFile(f)}
                  className="rounded-lg border px-2.5 py-1 font-mono text-xs"
                  style={{
                    borderColor: selectedFile === f ? 'var(--accent)' : 'var(--border-color)',
                    background: selectedFile === f ? 'var(--accent-soft)' : 'var(--surface-panel)',
                    color: selectedFile === f ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
              <input type="checkbox" checked={showDiff} onChange={(e) => setShowDiff(e.target.checked)} className="accent-[var(--accent)]" />
              <span>Show Diff vs Applied</span>
            </label>
          </div>

          {compiled.warnings.length > 0 && (
            <div className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--status-warn)', color: 'var(--status-warn)' }}>
              {compiled.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
            </div>
          )}

          {showDiff ? (
            <div className="gui-card scroller max-h-[520px] overflow-auto p-3 font-mono text-xs">
              {diffLines.map((ln, idx) => (
                <div
                  key={idx}
                  className="whitespace-pre px-2 py-0.5"
                  style={{
                    background:
                      ln.type === 'add'
                        ? 'color-mix(in oklab, var(--status-ok) 15%, transparent)'
                        : ln.type === 'del'
                        ? 'color-mix(in oklab, var(--status-err) 15%, transparent)'
                        : 'transparent',
                  }}
                >
                  <span className="mr-2 inline-block w-3 opacity-60">{ln.type === 'add' ? '+' : ln.type === 'del' ? '-' : ' '}</span>
                  {ln.text}
                </div>
              ))}
            </div>
          ) : (
            <div className="gui-card p-3">
              <Suspense fallback={<div className="p-6 text-xs">Loading CodeMirror editor…</div>}>
                <NssCodeEditor value={activeFileContent} readOnly height="480px" />
              </Suspense>
            </div>
          )}
        </div>
      )}

      {/* Expression Builder */}
      {tab === 'expression' && (
        <div role="tabpanel" aria-labelledby="dev-tab-expression" className="gui-card p-5">
          <ExpressionBuilder
            value={exprDraft}
            onChange={setExprDraft}
            onCopy={() => notify('Expression copied to clipboard.', 'success')}
          />
        </div>
      )}

      {/* Variables */}
      {tab === 'variables' && (
        <div role="tabpanel" aria-labelledby="dev-tab-variables" className="gui-card space-y-4 p-5">
          <form
            className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[180px_minmax(0,1fr)_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              if (!varName.trim() || !varExpr.trim()) return;
              updateConfig((p) => ({
                ...p,
                variables: [
                  ...p.variables,
                  { id: uid('var'), name: varName.trim().replace(/^\$+/, ''), expression: varExpr.trim() },
                ],
              }));
              setVarName('');
              setVarExpr('');
            }}
          >
            <label className="space-y-1 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>Variable Name (<code>$name</code>)</span>
              <input type="text" value={varName} onChange={(e) => setVarName(e.target.value)} placeholder="has_admin" className="gui-input py-1.5 font-mono text-xs" />
            </label>
            <label className="space-y-1 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>Expression</span>
              <input type="text" value={varExpr} onChange={(e) => setVarExpr(e.target.value)} placeholder="key.shift() or key.rbutton()" className="gui-input py-1.5 font-mono text-xs" />
            </label>
            <button type="submit" className="gui-btn gui-btn-primary py-1.5 text-xs">
              <Plus size={14} /> Add Variable
            </button>
          </form>

          {config.variables.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              No global variables defined yet. Variables are emitted to <code>imports/gui/variables.nss</code>.
            </p>
          ) : (
            <div className="space-y-2">
              {config.variables.map((v) => (
                <div key={v.id} className="gui-subcard flex items-center justify-between gap-3 px-3.5 py-2 font-mono text-xs">
                  <span className="truncate">
                    <strong style={{ color: 'var(--accent)' }}>${v.name}</strong> = {v.expression}
                  </span>
                  <button
                    type="button"
                    className="gui-btn gui-btn-danger p-1.5"
                    aria-label={`Delete variable ${v.name}`}
                    onClick={() => updateConfig((p) => ({ ...p, variables: p.variables.filter((x) => x.id !== v.id) }))}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Wrench size={15} style={{ color: 'var(--accent)' }} /> Quick Developer Menu Templates
            </h2>
            <div className="flex flex-wrap gap-2">
              {DEV_TEMPLATES.map((tpl) => (
                <button key={tpl.label} type="button" className="gui-btn text-xs" onClick={() => addDevTemplate(tpl)}>
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Custom Raw Modules */}
      {tab === 'modules' && (
        <div role="tabpanel" aria-labelledby="dev-tab-modules" className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <section className="gui-card space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">External / Custom</h2>
              <button type="button" className="gui-btn px-2 py-1 text-xs" onClick={addCustomModule}>
                <Plus size={13} /> New
              </button>
            </div>
            <div className="space-y-1.5">
              {config.externalModules.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Keep hand-written <code>.nss</code> scripts untouched as imported modules.
                </p>
              ) : (
                config.externalModules.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setSelectedModId(mod.id)}
                    className="flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs"
                    style={{
                      borderColor: selectedModId === mod.id ? 'var(--accent)' : 'var(--border-color)',
                      background: selectedModId === mod.id ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                    }}
                  >
                    <FileCode2 size={14} className="shrink-0" />
                    <span className="truncate font-mono">{mod.name}</span>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="gui-card space-y-3 p-4">
            {!activeModule ? (
              <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Create or select a custom <code>.nss</code> module to edit with syntax highlighting, autocomplete, and live validation.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_150px_auto] text-xs items-end">
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Relative Path</span>
                    <input
                      type="text"
                      value={activeModule.path}
                      onChange={(e) => updateConfig((p) => ({
                        ...p,
                        externalModules: p.externalModules.map((m) => (m.id === activeModule.id ? { ...m, path: e.target.value, name: e.target.value.split('/').pop() || m.name } : m)),
                      }))}
                      className="gui-input py-1 font-mono text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Conditional Import (optional)</span>
                    <input
                      type="text"
                      value={activeModule.condition ?? ''}
                      onChange={(e) => updateConfig((p) => ({
                        ...p,
                        externalModules: p.externalModules.map((m) => (m.id === activeModule.id ? { ...m, condition: e.target.value || null } : m)),
                      }))}
                      placeholder="path.exists('...')"
                      className="gui-input py-1 font-mono text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Import Slot</span>
                    <select
                      value={activeModule.slot}
                      onChange={(e) => updateConfig((p) => ({
                        ...p,
                        externalModules: p.externalModules.map((m) => (m.id === activeModule.id ? { ...m, slot: e.target.value as ExternalModule['slot'] } : m)),
                      }))}
                      className="gui-input py-1 text-xs"
                    >
                      <option value="settings">After settings</option>
                      <option value="after_theme">After theme</option>
                      <option value="before_menus">Before menus</option>
                      <option value="after_menus">After menus</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    className="gui-btn gui-btn-danger py-1.5 text-xs"
                    onClick={() => {
                      updateConfig((p) => ({ ...p, externalModules: p.externalModules.filter((m) => m.id !== activeModule.id) }));
                      setSelectedModId(null);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <Suspense fallback={<div className="p-6 text-xs">Loading CodeMirror editor…</div>}>
                  <NssCodeEditor
                    value={activeModule.content ?? ''}
                    height="360px"
                    onChange={(val) =>
                      updateConfig((p) => ({
                        ...p,
                        externalModules: p.externalModules.map((m) => (m.id === activeModule.id ? { ...m, content: val } : m)),
                      }))
                    }
                  />
                </Suspense>

                <div className="space-y-1 text-xs">
                  {moduleValidation.valid && moduleValidation.diagnostics.length === 0 ? (
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--status-ok)' }}>
                      <CheckCircle2 size={13} /> Syntax check passed (no errors or warnings)
                    </span>
                  ) : (
                    moduleValidation.diagnostics.map((d, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 font-mono" style={{ color: d.severity === 'error' ? 'var(--status-err)' : 'var(--status-warn)' }}>
                        <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                        <span>
                          Line {d.line}:{d.column} [{d.code}] {d.message}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* Diagnostics, Logs & CLI */}
      {tab === 'diagnostics' && (
        <div role="tabpanel" aria-labelledby="dev-tab-diagnostics" className="space-y-5">
          {/* CLI runner & Active window */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="gui-card space-y-3 p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Terminal size={16} style={{ color: 'var(--accent)' }} /> <code>shell.exe</code> CLI Runner
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={cliArgs}
                  onChange={(e) => setCliArgs(e.target.value)}
                  className="gui-input py-1.5 font-mono text-xs"
                />
                <button
                  type="button"
                  className="gui-btn gui-btn-primary shrink-0 text-xs"
                  onClick={async () => {
                    try {
                      const args = parseCliArgs(cliArgs.trim());
                      const res = await backend.runShellCli(args, true, config.shellInstallDir);
                      setCliOut(`$ ${res.commandLine}\n${res.stdout}${res.stderr}`);
                      await refreshSystem();
                      const lower = args.map((a) => a.toLowerCase());
                      const needsRestart =
                        res.success &&
                        !lower.includes('-restart') &&
                        lower.some((a) =>
                          [
                            '-register',
                            '-unregister',
                            '-enable',
                            '-disable',
                            '-treat',
                            '-treat-on',
                            '-treat-off',
                            '-force',
                            '-force-on',
                            '-force-off',
                          ].includes(a),
                        );
                      if (needsRestart) {
                        requireExplorerRestart(`Applied shell.exe ${args.join(' ')}.`);
                      }
                    } catch (err) {
                      setCliOut(String(err));
                    }
                  }}
                >
                  <Play size={13} /> Run
                </button>
              </div>
              {cliOut && (
                <pre className="gui-subcard overflow-x-auto p-3 font-mono text-[11px]">{cliOut}</pre>
              )}
            </section>

            <section className="gui-card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Activity size={16} style={{ color: 'var(--accent)' }} /> Active Window Inspector
                </h2>
                <button type="button" className="gui-btn px-2 py-1 text-xs" onClick={() => void loadDiagnostics()}>
                  <RefreshCw size={12} /> Refresh
                </button>
              </div>
              {activeWin ? (
                <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-y-1.5 text-xs">
                  <dt style={{ color: 'var(--text-muted)' }}>Title</dt><dd className="truncate font-medium">{activeWin.title}</dd>
                  <dt style={{ color: 'var(--text-muted)' }}>Window Class</dt><dd className="font-mono">{activeWin.className}</dd>
                  <dt style={{ color: 'var(--text-muted)' }}>Process</dt><dd className="font-mono">{activeWin.processName || '—'} (PID {activeWin.pid})</dd>
                </dl>
              ) : (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No active window info available.</p>
              )}
            </section>
          </div>

          {/* Registry & COM diagnostics */}
          <section className="gui-card space-y-3 p-5">
            <h2 className="text-sm font-semibold">COM &amp; Registry Diagnostics</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <caption className="visually-hidden">Nilesoft Shell COM and Registry Health</caption>
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}>
                    <th scope="col" className="py-2 pr-3">Hive</th>
                    <th scope="col" className="py-2 pr-3">Component</th>
                    <th scope="col" className="py-2 pr-3">Registry Key</th>
                    <th scope="col" className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {regDiag.map((item) => (
                    <tr key={`${item.hive}:${item.keyPath}:${item.valueName ?? ''}`} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-color)' }}>
                      <td className="py-2 pr-3 font-mono">{item.hive}</td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5 font-medium">
                          <span>{item.label}</span>
                          {item.optional && (
                            <span
                              className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                              style={{ background: 'var(--surface-elevated)', color: 'var(--text-muted)' }}
                            >
                              Optional
                            </span>
                          )}
                        </div>
                        {item.status !== 'ok' && item.detail && (
                          <div className="mt-0.5 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                            {item.detail}
                          </div>
                        )}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] opacity-80">{item.keyPath}</td>
                      <td className="py-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase whitespace-nowrap"
                          style={{
                            background:
                              item.status === 'ok'
                                ? 'color-mix(in oklab, var(--status-ok) 15%, transparent)'
                                : item.status === 'optional'
                                ? 'var(--surface-elevated)'
                                : 'color-mix(in oklab, var(--status-warn) 16%, transparent)',
                            color:
                              item.status === 'ok'
                                ? 'var(--status-ok)'
                                : item.status === 'optional'
                                ? 'var(--text-muted)'
                                : 'var(--status-warn)',
                          }}
                        >
                          {item.status === 'optional' ? 'off (optional)' : item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* shell.log Viewer */}
          <section className="gui-card space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold"><code>shell.log</code> Viewer</h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select value={logFilter} onChange={(e) => setLogFilter(e.target.value as typeof logFilter)} className="gui-input w-auto py-1 text-xs">
                  <option value="all">All levels</option>
                  <option value="error">Errors</option>
                  <option value="warning">Warnings</option>
                  <option value="info">Info</option>
                  <option value="debug">Debug</option>
                </select>
                <button type="button" className="gui-btn px-2 py-1 text-xs" onClick={() => void loadDiagnostics()}>
                  Refresh
                </button>
                <button
                  type="button"
                  className="gui-btn px-2 py-1 text-xs"
                  onClick={async () => {
                    if (!window.confirm('Clear shell.log?')) return;
                    try {
                      await backend.clearShellLog(config.shellInstallDir);
                      setLogs([]);
                      notify('Cleared shell.log.', 'info');
                    } catch (err) {
                      notify(`Could not clear shell.log: ${String(err)}`, 'error');
                    }
                  }}
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="gui-subcard scroller max-h-56 overflow-y-auto p-3 font-mono text-[11px] space-y-1">
              {filteredLogs.length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>No matching log lines.</div>
              ) : (
                filteredLogs.map((ln) => (
                  <div
                    key={ln.lineNumber}
                    style={{
                      color:
                        ln.level === 'error'
                          ? 'var(--status-err)'
                          : ln.level === 'warning'
                          ? 'var(--status-warn)'
                          : 'var(--text-primary)',
                    }}
                  >
                    <span className="mr-2 opacity-45">{String(ln.lineNumber).padStart(3, ' ')}</span>
                    {ln.raw}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Screenshots */}
          <section className="gui-card space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Camera size={16} style={{ color: 'var(--accent)' }} /> Screenshot Debugger Gallery
            </h2>
            {screenshots.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Enable <code>settings.screenshot</code> in Settings and specify an output folder to browse captured context menu renders here.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {screenshots.map((sc) => (
                  <figure key={sc.path} className="gui-subcard overflow-hidden p-2">
                    {sc.dataUrl && <img src={sc.dataUrl} alt={sc.name} className="h-32 w-full rounded object-cover" />}
                    <figcaption className="mt-1 truncate text-[11px] font-mono">{sc.name}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
