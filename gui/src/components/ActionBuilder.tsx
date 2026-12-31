import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { commandsCatalog } from '../lib/catalogs';
import {
  ACTION_MODE_LIST,
  APP_PRESETS,
  CLIPBOARD_PRESETS,
  CMD_SHORTHAND_SET,
  QUICK_TEMPLATES,
  SHELL_TYPES,
  SPECIAL_FOLDERS,
  TERMINAL_PRESETS,
  buildBuiltinPatch,
  buildCopyToFolderPatch,
  buildCreateFilePatch,
  buildMoveToFolderPatch,
  buildTerminalPatch,
  createEmptyStep,
  detectActionMode,
  parseCopyMoveState,
  type ActionBuilderMode,
} from '../lib/actionHelpers';
import { InfoHint } from './InfoHint';
import type { ItemNodeData, MultiCommandStep } from '../types/schema';

interface ActionBuilderProps {
  item: ItemNodeData;
  onPatch: (patch: Partial<ItemNodeData>) => void;
}

export function ActionBuilder({ item, onPatch }: ActionBuilderProps) {
  const [mode, setMode] = useState<ActionBuilderMode>(() => detectActionMode(item));

  // Local form state for structured builders
  const initialMode = detectActionMode(item);
  const initialCopyMove = parseCopyMoveState(item, initialMode === 'moveFolder' ? 'move' : 'copy');
  const [destFolder, setDestFolder] = useState(initialCopyMove.destination);
  const [createDir, setCreateDir] = useState(initialCopyMove.createDir);
  const [overwrite, setOverwrite] = useState(initialCopyMove.overwrite);
  const [useNative, setUseNative] = useState(initialCopyMove.useNative);
  const [perItem, setPerItem] = useState(() => (item.invoke ?? 0) > 0);

  const [newFileName, setNewFileName] = useState('notes.txt');
  const [newFileContent, setNewFileContent] = useState('');

  const [folderKind, setFolderKind] = useState<'special' | 'custom'>(() =>
    SPECIAL_FOLDERS.some((f) => f.expr === item.cmd.trim()) ? 'special' : 'custom',
  );
  const [specialExpr, setSpecialExpr] = useState(() =>
    SPECIAL_FOLDERS.some((f) => f.expr === item.cmd.trim()) ? item.cmd.trim() : 'user.downloads',
  );
  const [customFolderPath, setCustomFolderPath] = useState('D:\\Projects');

  const [shellType, setShellType] = useState<string>(() =>
    CMD_SHORTHAND_SET.has(item.cmdType) ? item.cmdType : 'cmd-prompt',
  );
  const [shellCmd, setShellCmd] = useState('git status');
  const [shellKeepOpen, setShellKeepOpen] = useState(true);
  const [shellStartInDir, setShellStartInDir] = useState(true);

  const [builtinName, setBuiltinName] = useState(() => {
    const found = commandsCatalog.find((c) => item.cmd === c.name || item.cmd.startsWith(`${c.name}(`));
    return found?.name ?? 'command.copy_to_folder';
  });
  const [builtinArg, setBuiltinArg] = useState('');

  const [clipValue, setClipValue] = useState('sel.path');

  // Re-sync mode & parsed fields when user selects a different tree item
  useEffect(() => {
    const detected = detectActionMode(item);
    setMode(detected);
    if (detected === 'copyFolder' || detected === 'moveFolder') {
      const parsed = parseCopyMoveState(item, detected === 'moveFolder' ? 'move' : 'copy');
      setDestFolder(parsed.destination);
      setCreateDir(parsed.createDir);
      setOverwrite(parsed.overwrite);
      setUseNative(parsed.useNative);
      setPerItem(parsed.perItem);
    } else if (detected === 'openFolder') {
      const isSpecial = SPECIAL_FOLDERS.some((f) => f.expr === item.cmd.trim());
      setFolderKind(isSpecial ? 'special' : 'custom');
      if (isSpecial) setSpecialExpr(item.cmd.trim());
    } else if (detected === 'terminal') {
      setShellType(CMD_SHORTHAND_SET.has(item.cmdType) ? item.cmdType : 'cmd-prompt');
      const cleaned = item.cmd
        .replace(/^\/[KC]\s*/i, '')
        .replace(/^-no(?:exit|profile)\s+-command\s+/i, '')
        .replace(/^"|"$/g, '');
      setShellCmd(cleaned);
      setShellKeepOpen(/^\/K\b|-noexit/i.test(item.cmd));
      setShellStartInDir(Boolean(item.dir));
    } else if (detected === 'builtin') {
      const found = commandsCatalog.find((c) => item.cmd === c.name || item.cmd.startsWith(`${c.name}(`));
      if (found) {
        setBuiltinName(found.name);
        const m = item.cmd.match(/\(([\s\S]*)\)$/);
        setBuiltinArg(m ? m[1] : '');
      }
    } else if (detected === 'copyText') {
      const m = item.cmd.match(/^command\.copy\(([\s\S]*)\)$/);
      if (m) setClipValue(m[1]);
    }
    // Re-sync when switching items or when undo/redo modifies cmd externally
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.cmd, item.cmdType]);

  const applyCopyMove = (
    kind: 'copyFolder' | 'moveFolder',
    next: { destination: string; createDir: boolean; overwrite: boolean; useNative: boolean; perItem: boolean },
  ) => {
    setDestFolder(next.destination);
    setCreateDir(next.createDir);
    setOverwrite(next.overwrite);
    setUseNative(next.useNative);
    setPerItem(next.perItem);
    const patch = kind === 'copyFolder' ? buildCopyToFolderPatch(next) : buildMoveToFolderPatch(next);
    onPatch(patch);
  };

  const selectMode = (nextMode: ActionBuilderMode) => {
    setMode(nextMode);
    if (nextMode === 'copyFolder') {
      applyCopyMove('copyFolder', { destination: destFolder, createDir, overwrite, useNative, perItem });
    } else if (nextMode === 'moveFolder') {
      applyCopyMove('moveFolder', { destination: destFolder, createDir, overwrite, useNative, perItem });
    } else if (nextMode === 'createFile') {
      onPatch(buildCreateFilePatch({ fileName: newFileName, content: newFileContent, overwrite }));
    } else if (nextMode === 'openApp') {
      onPatch({ cmdType: 'cmd', cmd: item.cmdType === 'cmd' && item.cmd ? item.cmd : 'notepad.exe', args: item.args ?? '"@sel.path"', window: 'show' });
    } else if (nextMode === 'openFolder') {
      if (folderKind === 'special') onPatch({ cmdType: 'expr', cmd: specialExpr, args: null, window: 'show' });
      else onPatch({ cmdType: 'cmd', cmd: 'explorer.exe', args: `"${customFolderPath}"`, window: 'show' });
    } else if (nextMode === 'openUrl') {
      onPatch({ cmdType: 'cmd', cmd: /^https?:|^ms-settings:/i.test(item.cmd) ? item.cmd : 'https://nilesoft.org/docs', args: null, window: 'show' });
    } else if (nextMode === 'terminal') {
      onPatch(buildTerminalPatch({ shell: shellType, command: shellCmd, keepOpen: shellKeepOpen, startInDir: shellStartInDir }));
    } else if (nextMode === 'builtin') {
      onPatch(buildBuiltinPatch(builtinName, builtinArg));
    } else if (nextMode === 'copyText') {
      onPatch({ cmdType: 'expr', cmd: `command.copy(${clipValue})`, args: null, window: 'show' });
    } else if (nextMode === 'multi') {
      onPatch({ cmdType: 'multi', multiCommands: item.multiCommands.length ? item.multiCommands : [createEmptyStep()] });
    }
  };

  const patchStep = (idx: number, patch: Partial<MultiCommandStep>) => {
    const next = item.multiCommands.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onPatch({ cmdType: 'multi', multiCommands: next });
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    const to = idx + dir;
    if (to < 0 || to >= item.multiCommands.length) return;
    const next = [...item.multiCommands];
    const [row] = next.splice(idx, 1);
    next.splice(to, 0, row);
    onPatch({ cmdType: 'multi', multiCommands: next });
  };

  const activeBuiltin = commandsCatalog.find((c) => c.name === builtinName);
  const isShorthand = CMD_SHORTHAND_SET.has(item.cmdType);

  return (
    <div className="gui-subcard space-y-4 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          Action — What should this item do?
          <InfoHint label="About Action Builder">
            Pick a friendly action below and fill in the fields — Nilesoft Shell GUI builds valid Nilesoft Shell syntax for you automatically. Use <strong>Custom / Raw</strong> for direct scripting.
          </InfoHint>
        </h3>
      </div>

      {/* Mode Picker */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
        {ACTION_MODE_LIST.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              title={m.description}
              onClick={() => selectMode(m.id)}
              className="rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                background: active ? 'var(--accent-soft)' : 'var(--surface-panel)',
                color: active ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Mode-specific no-code form */}
      {(mode === 'copyFolder' || mode === 'moveFolder') && (
        <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <label className="block space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>
              Destination folder ({mode === 'copyFolder' ? 'selected item will be copied here' : 'selected item will be moved here'})
            </span>
            <input
              type="text"
              value={destFolder}
              onChange={(e) => applyCopyMove(mode, { destination: e.target.value, createDir, overwrite, useNative, perItem })}
              placeholder={mode === 'copyFolder' ? 'D:\\Backups' : 'D:\\Archive'}
              className="gui-input py-1.5 font-mono text-xs"
            />
          </label>
          <div className="flex flex-wrap gap-4">
            {!useNative && (
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={createDir}
                  onChange={(e) => applyCopyMove(mode, { destination: destFolder, createDir: e.target.checked, overwrite, useNative, perItem })}
                  className="accent-[var(--accent)]"
                />
                <span>Create folder if missing</span>
              </label>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={overwrite}
                onChange={(e) => applyCopyMove(mode, { destination: destFolder, createDir, overwrite: e.target.checked, useNative, perItem })}
                className="accent-[var(--accent)]"
              />
              <span>Overwrite existing</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={perItem}
                onChange={(e) => applyCopyMove(mode, { destination: destFolder, createDir, overwrite, useNative, perItem: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              <span>Run once per selected item</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={useNative}
                onChange={(e) => applyCopyMove(mode, { destination: destFolder, createDir, overwrite, useNative: e.target.checked, perItem })}
                className="accent-[var(--accent)]"
              />
              <span>Use native <code>{mode === 'copyFolder' ? 'io.copy()' : 'io.move()'}</code></span>
              <InfoHint label="About native io.*">
                Fastest with no PowerShell launch, but the destination folder must already exist. Leave unchecked to use silent PowerShell which creates missing folders automatically.
              </InfoHint>
            </label>
          </div>
        </div>
      )}

      {mode === 'createFile' && (
        <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>File name (created in current folder)</span>
              <input
                type="text"
                value={newFileName}
                onChange={(e) => {
                  setNewFileName(e.target.value);
                  onPatch(buildCreateFilePatch({ fileName: e.target.value, content: newFileContent, overwrite }));
                }}
                placeholder="notes.txt"
                className="gui-input py-1.5 font-mono text-xs"
              />
            </label>
            <label className="flex items-end pb-2 cursor-pointer gap-1.5">
              <input
                type="checkbox"
                checked={overwrite}
                onChange={(e) => {
                  setOverwrite(e.target.checked);
                  onPatch(buildCreateFilePatch({ fileName: newFileName, content: newFileContent, overwrite: e.target.checked }));
                }}
                className="accent-[var(--accent)]"
              />
              <span>Overwrite if file already exists</span>
            </label>
          </div>
          <label className="block space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>Starter content (optional)</span>
            <textarea
              rows={2}
              value={newFileContent}
              onChange={(e) => {
                setNewFileContent(e.target.value);
                onPatch(buildCreateFilePatch({ fileName: newFileName, content: e.target.value, overwrite }));
              }}
              placeholder="Optional text written into the new file"
              className="gui-input py-1.5 font-mono text-xs"
            />
          </label>
        </div>
      )}

      {mode === 'openApp' && (
        <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <div className="flex flex-wrap gap-1.5">
            {APP_PRESETS.map((ap) => (
              <button
                key={ap.label}
                type="button"
                className="rounded-md border px-2 py-0.5 text-[10.5px] hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}
                onClick={() => onPatch({ cmdType: 'cmd', cmd: ap.cmd, args: ap.args || null })}
              >
                {ap.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Program / Executable</span>
              <input
                type="text"
                value={item.cmd}
                onChange={(e) => onPatch({ cmdType: 'cmd', cmd: e.target.value })}
                placeholder="notepad.exe or C:\Tools\app.exe"
                className="gui-input py-1.5 font-mono text-xs"
              />
            </label>
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Arguments (optional)</span>
              <input
                type="text"
                value={item.args ?? ''}
                onChange={(e) => onPatch({ args: e.target.value || null })}
                placeholder='"@sel.path"'
                className="gui-input py-1.5 font-mono text-xs"
              />
            </label>
          </div>
        </div>
      )}

      {mode === 'openFolder' && (
        <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={folderKind === 'special'}
              className="gui-btn flex-1 py-1 text-xs"
              style={{ borderColor: folderKind === 'special' ? 'var(--accent)' : undefined, background: folderKind === 'special' ? 'var(--accent-soft)' : undefined }}
              onClick={() => {
                setFolderKind('special');
                onPatch({ cmdType: 'expr', cmd: specialExpr, args: null });
              }}
            >
              Windows Special Folder
            </button>
            <button
              type="button"
              aria-pressed={folderKind === 'custom'}
              className="gui-btn flex-1 py-1 text-xs"
              style={{ borderColor: folderKind === 'custom' ? 'var(--accent)' : undefined, background: folderKind === 'custom' ? 'var(--accent-soft)' : undefined }}
              onClick={() => {
                setFolderKind('custom');
                onPatch({ cmdType: 'cmd', cmd: 'explorer.exe', args: `"${customFolderPath}"` });
              }}
            >
              Custom Folder Path
            </button>
          </div>
          {folderKind === 'special' ? (
            <label className="block space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Choose folder</span>
              <select
                value={specialExpr}
                onChange={(e) => {
                  setSpecialExpr(e.target.value);
                  onPatch({ cmdType: 'expr', cmd: e.target.value, args: null });
                }}
                className="gui-input py-1.5 text-xs"
              >
                {SPECIAL_FOLDERS.map((f) => (
                  <option key={f.expr} value={f.expr}>{f.label} ({f.expr})</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Folder path</span>
              <input
                type="text"
                value={customFolderPath}
                onChange={(e) => {
                  setCustomFolderPath(e.target.value);
                  onPatch({ cmdType: 'cmd', cmd: 'explorer.exe', args: `"${e.target.value}"` });
                }}
                placeholder="D:\Projects"
                className="gui-input py-1.5 font-mono text-xs"
              />
            </label>
          )}
        </div>
      )}

      {mode === 'openUrl' && (
        <div className="space-y-2 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <label className="block space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>Website URL or Windows URI</span>
            <input
              type="text"
              value={item.cmd}
              onChange={(e) => onPatch({ cmdType: 'cmd', cmd: e.target.value, args: null })}
              placeholder="https://example.com or ms-settings:taskbar"
              className="gui-input py-1.5 font-mono text-xs"
            />
          </label>
        </div>
      )}

      {mode === 'terminal' && (
        <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <div className="flex flex-wrap gap-1.5">
            {TERMINAL_PRESETS.map((tp) => (
              <button
                key={tp.label}
                type="button"
                className="rounded-md border px-2 py-0.5 text-[10.5px] hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}
                onClick={() => {
                  setShellType(tp.shell);
                  setShellCmd(tp.cmd);
                  setShellKeepOpen(tp.keepOpen);
                  setShellStartInDir(true);
                  onPatch(buildTerminalPatch({ shell: tp.shell, command: tp.cmd, keepOpen: tp.keepOpen, startInDir: true }));
                }}
              >
                {tp.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[220px_minmax(0,1fr)]">
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Shell Engine</span>
              <select
                value={shellType}
                onChange={(e) => {
                  setShellType(e.target.value);
                  onPatch(buildTerminalPatch({ shell: e.target.value, command: shellCmd, keepOpen: shellKeepOpen, startInDir: shellStartInDir }));
                }}
                className="gui-input py-1.5 text-xs"
              >
                {SHELL_TYPES.map((st) => (
                  <option key={st.id} value={st.id}>{st.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Shell Command</span>
              <input
                type="text"
                value={shellCmd}
                onChange={(e) => {
                  setShellCmd(e.target.value);
                  onPatch(buildTerminalPatch({ shell: shellType, command: e.target.value, keepOpen: shellKeepOpen, startInDir: shellStartInDir }));
                }}
                placeholder='git status  or  echo "@sel.path"'
                className="gui-input py-1.5 font-mono text-xs"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={shellKeepOpen}
                onChange={(e) => {
                  setShellKeepOpen(e.target.checked);
                  onPatch(buildTerminalPatch({ shell: shellType, command: shellCmd, keepOpen: e.target.checked, startInDir: shellStartInDir }));
                }}
                className="accent-[var(--accent)]"
              />
              <span>Keep terminal open after running</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={shellStartInDir}
                onChange={(e) => {
                  setShellStartInDir(e.target.checked);
                  onPatch(buildTerminalPatch({ shell: shellType, command: shellCmd, keepOpen: shellKeepOpen, startInDir: e.target.checked }));
                }}
                className="accent-[var(--accent)]"
              />
              <span>Start in current folder (<code>@sel.dir</code>)</span>
            </label>
          </div>
        </div>
      )}

      {mode === 'builtin' && (
        <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <label className="block space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>Built-in Nilesoft Shell Command ({commandsCatalog.length})</span>
            <select
              value={builtinName}
              onChange={(e) => {
                setBuiltinName(e.target.value);
                setBuiltinArg('');
                onPatch(buildBuiltinPatch(e.target.value, ''));
              }}
              className="gui-input py-1.5 text-xs"
            >
              {commandsCatalog.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} — {c.description}
                </option>
              ))}
            </select>
          </label>
          {activeBuiltin?.hasArgs && (
            <label className="block space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Parameter (syntax: <code>{activeBuiltin.syntax}</code>)</span>
              <input
                type="text"
                value={builtinArg}
                onChange={(e) => {
                  setBuiltinArg(e.target.value);
                  onPatch(buildBuiltinPatch(builtinName, e.target.value));
                }}
                placeholder="Parameter value or expression"
                className="gui-input py-1.5 font-mono text-xs"
              />
            </label>
          )}
        </div>
      )}

      {mode === 'copyText' && (
        <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <div className="flex flex-wrap gap-1.5">
            {CLIPBOARD_PRESETS.map((cp) => (
              <button
                key={cp.label}
                type="button"
                className="rounded-md border px-2 py-0.5 text-[10.5px] hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}
                onClick={() => {
                  setClipValue(cp.expr);
                  onPatch({ cmdType: 'expr', cmd: `command.copy(${cp.expr})`, args: null });
                }}
              >
                {cp.label}
              </button>
            ))}
          </div>
          <label className="block space-y-1">
            <span style={{ color: 'var(--text-muted)' }}>Expression or quoted text to copy</span>
            <input
              type="text"
              value={clipValue}
              onChange={(e) => {
                setClipValue(e.target.value);
                onPatch({ cmdType: 'expr', cmd: `command.copy(${e.target.value})`, args: null });
              }}
              placeholder="sel.path or 'Hello world'"
              className="gui-input py-1.5 font-mono text-xs"
            />
          </label>
        </div>
      )}

      {mode === 'multi' && (
        <div className="space-y-2.5 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <div className="flex items-center justify-between">
            <span style={{ color: 'var(--text-muted)' }}>Command Steps ({item.multiCommands.length})</span>
            <button
              type="button"
              className="gui-btn py-1 px-2 text-[11px]"
              onClick={() => onPatch({ cmdType: 'multi', multiCommands: [...item.multiCommands, createEmptyStep()] })}
            >
              <Plus size={12} /> Add Step
            </button>
          </div>
          {item.multiCommands.map((step, idx) => {
            const stepShort = CMD_SHORTHAND_SET.has(step.cmdType);
            return (
              <div key={idx} className="gui-subcard space-y-2 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[11px]">Step {idx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" className="gui-btn p-1" disabled={idx === 0} onClick={() => moveStep(idx, -1)} aria-label="Move step up">
                      <ArrowUp size={11} />
                    </button>
                    <button type="button" className="gui-btn p-1" disabled={idx === item.multiCommands.length - 1} onClick={() => moveStep(idx, 1)} aria-label="Move step down">
                      <ArrowDown size={11} />
                    </button>
                    <button
                      type="button"
                      className="gui-btn gui-btn-danger p-1"
                      onClick={() => onPatch({ cmdType: 'multi', multiCommands: item.multiCommands.filter((_, i) => i !== idx) })}
                      aria-label="Remove step"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[150px_minmax(0,1fr)]">
                  <select
                    value={step.cmdType}
                    onChange={(e) => patchStep(idx, { cmdType: e.target.value })}
                    className="gui-input py-1 text-[11px]"
                  >
                    <option value="cmd">cmd</option>
                    <option value="cmd-prompt">cmd-prompt</option>
                    <option value="cmd-line">cmd-line</option>
                    <option value="cmd-ps">cmd-ps</option>
                    <option value="cmd-pwsh">cmd-pwsh</option>
                    <option value="cmd-powershell">cmd-powershell</option>
                    <option value="cmd-shell">cmd-shell</option>
                    <option value="cmd-explorer">cmd-explorer</option>
                    <option value="expr">expr</option>
                  </select>
                  <input
                    type="text"
                    value={step.cmd}
                    onChange={(e) => patchStep(idx, { cmd: e.target.value })}
                    placeholder="Command or expression"
                    className="gui-input py-1 font-mono text-[11px]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    disabled={stepShort}
                    value={step.args ?? ''}
                    onChange={(e) => patchStep(idx, { args: e.target.value || null })}
                    placeholder={stepShort ? 'Args go in command above' : 'Arguments (optional)'}
                    className="gui-input py-1 font-mono text-[11px] disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={step.dir ?? ''}
                    onChange={(e) => patchStep(idx, { dir: e.target.value || null })}
                    placeholder="Working dir (e.g. @sel.dir)"
                    className="gui-input py-1 font-mono text-[11px]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px]">
                  <label className="inline-flex items-center gap-1">
                    <input type="checkbox" checked={step.admin} onChange={(e) => patchStep(idx, { admin: e.target.checked })} className="accent-[var(--accent)]" />
                    <span>Admin</span>
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <input type="checkbox" checked={step.wait} onChange={(e) => patchStep(idx, { wait: e.target.checked })} className="accent-[var(--accent)]" />
                    <span>Wait</span>
                  </label>
                  <select
                    value={step.window ?? 'show'}
                    onChange={(e) => patchStep(idx, { window: e.target.value })}
                    className="gui-input w-auto py-0.5 text-[11px]"
                  >
                    {['show', 'hidden', 'visible', 'minimized', 'maximized'].map((w) => (
                      <option key={w} value={w}>window={w}</option>
                    ))}
                  </select>
                  <select
                    value={step.verb ?? 'null'}
                    onChange={(e) => patchStep(idx, { verb: e.target.value })}
                    className="gui-input w-auto py-0.5 text-[11px]"
                  >
                    {['null', 'open', 'openas', 'runas', 'edit', 'explore', 'properties', 'print', 'find'].map((v) => (
                      <option key={v} value={v}>verb={v}</option>
                    ))}
                  </select>
                  <select
                    value={String(step.invoke ?? 0)}
                    onChange={(e) => patchStep(idx, { invoke: Number(e.target.value) === 1 ? 1 : null })}
                    className="gui-input w-auto py-0.5 text-[11px]"
                  >
                    <option value="0">invoke=single</option>
                    <option value="1">invoke=multiple</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {mode === 'custom' && (
        <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
          <div className="flex flex-wrap gap-1">
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                className="rounded border px-2 py-0.5 text-[10px] hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-color)', background: 'var(--surface-elevated)' }}
                onClick={() => onPatch({ cmdType: tpl.cmdType, cmd: tpl.cmd, args: tpl.args || null })}
              >
                {tpl.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[165px_minmax(0,1fr)]">
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Command Mode</span>
              <select
                value={item.cmdType}
                onChange={(e) => onPatch({ cmdType: e.target.value })}
                className="gui-input py-1.5 text-xs"
              >
                <option value="cmd">cmd (app / URI / file)</option>
                <option value="cmd-prompt">cmd-prompt (CMD)</option>
                <option value="cmd-line">cmd-line (CMD)</option>
                <option value="cmd-powershell">cmd-powershell</option>
                <option value="cmd-ps">cmd-ps (PowerShell)</option>
                <option value="cmd-pwsh">cmd-pwsh (PS 7+)</option>
                <option value="cmd-explorer">cmd-explorer</option>
                <option value="cmd-shell">cmd-shell</option>
                <option value="expr">Expression / command.*</option>
                <option value="multi">Multi-step</option>
              </select>
            </label>
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Command / Target</span>
              <input
                list="shell-commands-list"
                type="text"
                value={item.cmd}
                onChange={(e) => onPatch({ cmd: e.target.value })}
                placeholder="notepad.exe or command.copy(sel.path)"
                className="gui-input py-1.5 font-mono text-xs"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                Arguments (<code>args</code>)
                {isShorthand && (
                  <InfoHint label="About Arguments with command shorthands">
                    Put arguments directly in <strong>Command / Target</strong> when using <code>{item.cmdType}</code> — Nilesoft Shell forbids combining <code>args=</code> with <code>cmd-*</code> shorthands.
                  </InfoHint>
                )}
              </span>
              <input
                type="text"
                disabled={isShorthand}
                value={item.args ?? ''}
                onChange={(e) => onPatch({ args: e.target.value || null })}
                placeholder={isShorthand ? 'Included in Command / Target above' : '"@sel.path"'}
                className="gui-input py-1 font-mono text-xs disabled:opacity-50"
              />
            </label>
            <label className="space-y-1">
              <span style={{ color: 'var(--text-muted)' }}>Working Directory (<code>dir</code>)</span>
              <input
                type="text"
                value={item.dir ?? ''}
                onChange={(e) => onPatch({ dir: e.target.value || null })}
                placeholder="@sel.dir"
                className="gui-input py-1 font-mono text-xs"
              />
            </label>
          </div>
        </div>
      )}

      {/* Shared Execution Controls (ALL Shell item command properties) */}
      <div className="flex flex-wrap items-center gap-4 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
        <label className="inline-flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={item.admin}
            onChange={(e) => onPatch({ admin: e.target.checked })}
            className="accent-[var(--accent)]"
          />
          <span>Run as Admin</span>
          <InfoHint label="About Run as Admin">
            Launches this command elevated with Windows Administrator permission (UAC prompt).
          </InfoHint>
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={item.wait}
            onChange={(e) => onPatch({ wait: e.target.checked })}
            className="accent-[var(--accent)]"
          />
          <span>Wait</span>
          <InfoHint label="About Wait">
            Waits for the command to finish before closing or running the next step.
          </InfoHint>
        </label>
        <select
          aria-label="Invoke mode"
          value={String(item.invoke ?? 0)}
          onChange={(e) => onPatch({ invoke: Number(e.target.value) })}
          className="gui-input w-auto py-1 text-xs"
          title="Run once for the selection, or once per selected item"
        >
          <option value="0">invoke=single</option>
          <option value="1">invoke=multiple</option>
        </select>
        <select
          aria-label="Window style"
          value={item.window ?? 'show'}
          onChange={(e) => onPatch({ window: e.target.value })}
          className="gui-input w-auto py-1 text-xs"
        >
          {['show', 'hidden', 'visible', 'minimized', 'maximized'].map((w) => (
            <option key={w} value={w}>window={w}</option>
          ))}
        </select>
        <select
          aria-label="Shell verb"
          value={item.verb ?? 'null'}
          onChange={(e) => onPatch({ verb: e.target.value })}
          className="gui-input w-auto py-1 text-xs"
        >
          {['null', 'open', 'openas', 'runas', 'edit', 'explore', 'properties', 'print', 'find'].map((v) => (
            <option key={v} value={v}>verb={v}</option>
          ))}
        </select>
      </div>

      {/* Live generated command preview */}
      {mode !== 'custom' && mode !== 'multi' && (
        <details className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <summary className="cursor-pointer select-none hover:text-[var(--text-primary)]">
            Show generated command
          </summary>
          <div className="mt-1.5 rounded-md border px-2.5 py-1.5 font-mono text-[10.5px] break-all" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)', color: 'var(--text-primary)' }}>
            {item.cmdType === 'expr'
              ? `cmd=${item.cmd}`
              : `${item.cmdType}=\`${item.cmd}\`${item.args ? ` args=\`${item.args}\`` : ''}${item.dir ? ` dir=\`${item.dir}\`` : ''}`}
          </div>
        </details>
      )}
    </div>
  );
}
