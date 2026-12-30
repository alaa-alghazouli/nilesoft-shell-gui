import { useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FolderPlus,
  GripVertical,
  Minus,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useStudio } from '../state/store';
import { emptyConditions, STARTER_PACKS, uid } from '../lib/defaults';
import { commandsCatalog } from '../lib/catalogs';
import { IconGlyph } from '../components/IconGlyph';
import { IconPickerDialog } from '../components/IconPickerDialog';
import { ConditionPicker } from '../components/ConditionPicker';
import { InfoHint } from '../components/InfoHint';
import type {
  IconRef,
  ItemNodeData,
  LoopNodeData,
  MenuNodeData,
  MenuTreeNode,
} from '../types/schema';

const ACTION_TEMPLATES = [
  { label: 'Open App / Executable', cmdType: 'cmd', cmd: 'notepad.exe', args: '"@sel.path"' },
  { label: 'Open Folder / Special Folder', cmdType: 'expr', cmd: 'user.downloads', args: '' },
  { label: 'Open Website / URI', cmdType: 'cmd', cmd: 'https://nilesoft.org/docs', args: '' },
  { label: 'Command Prompt Here', cmdType: 'cmd-prompt', cmd: '/K PUSHD "@sel.dir"', args: '' },
  { label: 'PowerShell Here', cmdType: 'cmd-ps', cmd: "-noexit -command Set-Location -Path '@sel.dir'", args: '' },
  { label: 'Copy Full Path', cmdType: 'expr', cmd: 'command.copy(sel.path)', args: '' },
  { label: 'Restart Explorer', cmdType: 'expr', cmd: 'command.restart_explorer', args: '' },
  { label: 'Toggle File Extensions', cmdType: 'expr', cmd: 'command.toggleext', args: '' },
];

function findNodeById(nodes: MenuTreeNode[], id: string): MenuTreeNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.kind === 'menu' || n.kind === 'loop') {
      const hit = findNodeById(n.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

function updateNodeById(
  nodes: MenuTreeNode[],
  id: string,
  updater: (node: MenuTreeNode) => MenuTreeNode,
): MenuTreeNode[] {
  return nodes.map((n) => {
    if (n.id === id) return updater(n);
    if (n.kind === 'menu' || n.kind === 'loop') {
      return { ...n, children: updateNodeById(n.children, id, updater) };
    }
    return n;
  });
}

function deleteNodeById(nodes: MenuTreeNode[], id: string): MenuTreeNode[] {
  return nodes
    .filter((n) => n.id !== id)
    .map((n) => {
      if (n.kind === 'menu' || n.kind === 'loop') {
        return { ...n, children: deleteNodeById(n.children, id) };
      }
      return n;
    });
}

function reorderInParent(nodes: MenuTreeNode[], parentId: string | null, fromIdx: number, toIdx: number): MenuTreeNode[] {
  if (parentId === null) {
    return arrayMove(nodes, fromIdx, toIdx);
  }
  return nodes.map((n) => {
    if (n.id === parentId && (n.kind === 'menu' || n.kind === 'loop')) {
      return { ...n, children: arrayMove(n.children, fromIdx, toIdx) };
    }
    if (n.kind === 'menu' || n.kind === 'loop') {
      return { ...n, children: reorderInParent(n.children, parentId, fromIdx, toIdx) };
    }
    return n;
  });
}

function appendToParent(nodes: MenuTreeNode[], parentId: string | null, child: MenuTreeNode): MenuTreeNode[] {
  if (parentId === null) return [...nodes, child];
  return nodes.map((n) => {
    if (n.id === parentId && (n.kind === 'menu' || n.kind === 'loop')) {
      return { ...n, children: [...n.children, child] };
    }
    if (n.kind === 'menu' || n.kind === 'loop') {
      return { ...n, children: appendToParent(n.children, parentId, child) };
    }
    return n;
  });
}

interface SortableRowProps {
  node: MenuTreeNode;
  index: number;
  siblingCount: number;
  depth: number;
  parentId: string | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onMove: (parentId: string | null, from: number, to: number) => void;
  onDelete: (id: string) => void;
  palette: string[];
  isDark: boolean;
}

function SortableTreeRow({
  node,
  index,
  siblingCount,
  depth,
  parentId,
  selectedId,
  onSelect,
  onToggle,
  onMove,
  onDelete,
  palette,
  isDark,
}: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: node.id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : node.enabled ? 1 : 0.52,
    marginInlineStart: depth * 12,
  };

  const label =
    node.kind === 'separator'
      ? '──────── Separator'
      : node.kind === 'loop'
      ? `${node.loopKind}(${node.header || '...'})`
      : node.title || node.titleExpr || 'Untitled';

  const selected = selectedId === node.id;

  return (
    <div ref={setNodeRef} style={style} className="space-y-1.5">
      <div
        className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition-colors"
        style={{
          borderColor: selected ? 'var(--accent)' : 'var(--border-color)',
          background: selected ? 'var(--accent-soft)' : 'var(--surface-panel)',
        }}
      >
        <button
          type="button"
          className="drag-handle rounded p-1 opacity-60 hover:opacity-100"
          aria-label={`Drag to reorder ${label}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={14} />
        </button>

        <input
          type="checkbox"
          checked={node.enabled}
          onChange={() => onToggle(node.id)}
          aria-label={`Enable ${label}`}
          className="accent-[var(--accent)]"
        />

        <button
          type="button"
          onClick={() => onSelect(node.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          {node.kind === 'menu' || node.kind === 'item' ? (
            <IconGlyph icon={node.image} size={15} palette={palette} isDark={isDark} />
          ) : node.kind === 'loop' ? (
            <Repeat size={13} style={{ color: 'var(--accent)' }} />
          ) : (
            <Minus size={13} className="opacity-50" />
          )}
          <span className="truncate font-medium">{label}</span>
          <span className="ml-auto rounded px-1.5 py-0.5 text-[10px] uppercase" style={{ background: 'var(--surface-elevated)', color: 'var(--text-muted)' }}>
            {node.kind}
          </span>
        </button>

        <button
          type="button"
          className="rounded p-1 hover:bg-[var(--surface-subtle)] disabled:opacity-30"
          disabled={index === 0}
          aria-label={`Move ${label} up`}
          onClick={() => onMove(parentId, index, index - 1)}
        >
          <ArrowUp size={12} />
        </button>
        <button
          type="button"
          className="rounded p-1 hover:bg-[var(--surface-subtle)] disabled:opacity-30"
          disabled={index >= siblingCount - 1}
          aria-label={`Move ${label} down`}
          onClick={() => onMove(parentId, index, index + 1)}
        >
          <ArrowDown size={12} />
        </button>
        <button
          type="button"
          className="rounded p-1 hover:bg-[var(--surface-subtle)]"
          style={{ color: 'var(--status-err)' }}
          aria-label={`Delete ${label}`}
          onClick={() => onDelete(node.id)}
        >
          <Trash2 size={12} />
        </button>
      </div>

      {(node.kind === 'menu' || node.kind === 'loop') && node.children.length > 0 && (
        <TreeList
          nodes={node.children}
          parentId={node.id}
          depth={depth + 1}
          selectedId={selectedId}
          onSelect={onSelect}
          onToggle={onToggle}
          onMove={onMove}
          onDelete={onDelete}
          palette={palette}
          isDark={isDark}
        />
      )}
    </div>
  );
}

interface TreeListProps {
  nodes: MenuTreeNode[];
  parentId: string | null;
  depth: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onMove: (parentId: string | null, from: number, to: number) => void;
  onDelete: (id: string) => void;
  palette: string[];
  isDark: boolean;
}

function TreeList(props: TreeListProps) {
  return (
    <SortableContext items={props.nodes.map((n) => n.id)} strategy={verticalListSortingStrategy}>
      <div className="space-y-1.5">
        {props.nodes.map((n, idx) => (
          <SortableTreeRow
            key={n.id}
            node={n}
            index={idx}
            siblingCount={props.nodes.length}
            depth={props.depth}
            parentId={props.parentId}
            selectedId={props.selectedId}
            onSelect={props.onSelect}
            onToggle={props.onToggle}
            onMove={props.onMove}
            onDelete={props.onDelete}
            palette={props.palette}
            isDark={props.isDark}
          />
        ))}
      </div>
    </SortableContext>
  );
}

function findParentAndIndex(nodes: MenuTreeNode[], targetId: string, parentId: string | null = null): { parentId: string | null; index: number; siblings: MenuTreeNode[] } | null {
  const idx = nodes.findIndex((n) => n.id === targetId);
  if (idx !== -1) return { parentId, index: idx, siblings: nodes };
  for (const n of nodes) {
    if (n.kind === 'menu' || n.kind === 'loop') {
      const hit = findParentAndIndex(n.children, targetId, n.id);
      if (hit) return hit;
    }
  }
  return null;
}

export function MenusPage() {
  const { config, updateConfig, notify } = useStudio();
  const [selectedId, setSelectedId] = useState<string | null>(config.menus[0]?.id ?? null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const selectedNode = useMemo(
    () => (selectedId ? findNodeById(config.menus, selectedId) : null),
    [config.menus, selectedId],
  );

  const targetContainerId =
    selectedNode && (selectedNode.kind === 'menu' || selectedNode.kind === 'loop')
      ? selectedNode.id
      : null;

  const isDark = config.theme.dark !== false;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromLoc = findParentAndIndex(config.menus, String(active.id));
    const toLoc = findParentAndIndex(config.menus, String(over.id));
    if (!fromLoc || !toLoc || fromLoc.parentId !== toLoc.parentId) return;
    updateConfig((p) => ({
      ...p,
      menus: reorderInParent(p.menus, fromLoc.parentId, fromLoc.index, toLoc.index),
    }));
    setAnnouncement(`Moved item to position ${toLoc.index + 1}.`);
  };

  const handleMove = (parentId: string | null, from: number, to: number) => {
    updateConfig((p) => ({ ...p, menus: reorderInParent(p.menus, parentId, from, to) }));
    setAnnouncement(`Moved item to position ${to + 1}.`);
  };

  const addNode = (kind: 'menu' | 'item' | 'separator' | 'loop') => {
    let node: MenuTreeNode;
    if (kind === 'menu') {
      const m: MenuNodeData = {
        kind: 'menu',
        id: uid('menu'),
        enabled: true,
        title: 'New Submenu',
        image: { kind: 'glyph', value: 'E1F4' },
        expanded: false,
        isDefault: false,
        conditions: emptyConditions(),
        children: [],
      };
      node = m;
    } else if (kind === 'item') {
      const it: ItemNodeData = {
        kind: 'item',
        id: uid('item'),
        enabled: true,
        title: 'New Action',
        image: { kind: 'cmd', value: '' },
        cmdType: 'cmd',
        cmd: 'notepad.exe',
        args: '"@sel.path"',
        admin: false,
        wait: false,
        isDefault: false,
        conditions: emptyConditions({ types: ['file'] }),
        multiCommands: [],
      };
      node = it;
    } else if (kind === 'separator') {
      node = {
        kind: 'separator',
        id: uid('sep'),
        enabled: true,
        conditions: emptyConditions(),
      };
    } else {
      const lp: LoopNodeData = {
        kind: 'loop',
        id: uid('loop'),
        enabled: true,
        loopKind: 'for',
        header: '$i = 0; $i < 3; $i++',
        comment: 'Dynamic loop items',
        children: [],
      };
      node = lp;
    }
    updateConfig((p) => ({ ...p, menus: appendToParent(p.menus, targetContainerId, node) }));
    setSelectedId(node.id);
  };

  const duplicateSelected = () => {
    if (!selectedNode) return;
    const loc = findParentAndIndex(config.menus, selectedNode.id);
    if (!loc) return;
    const clone = structuredClone(selectedNode);
    const reId = (n: MenuTreeNode): MenuTreeNode => {
      const base = { ...n, id: uid(n.kind) };
      if (base.kind === 'menu' || base.kind === 'loop') {
        base.children = base.children.map(reId);
      }
      return base;
    };
    const nextNode = reId(clone);
    updateConfig((p) => ({ ...p, menus: appendToParent(p.menus, loc.parentId, nextNode) }));
    setSelectedId(nextNode.id);
    notify('Duplicated menu node.', 'info');
  };

  const patchSelected = (updater: (n: MenuTreeNode) => MenuTreeNode) => {
    if (!selectedId) return;
    updateConfig((p) => ({ ...p, menus: updateNodeById(p.menus, selectedId, updater) }));
  };

  const toggleStarterPack = (packId: string) => {
    const existing = config.menus.find((m) => m.kind === 'menu' && m.starterPack === packId);
    if (existing) {
      updateConfig((p) => ({ ...p, menus: p.menus.filter((m) => m.id !== existing.id) }));
      if (selectedId === existing.id) setSelectedId(null);
      notify(`Removed starter pack "${packId}".`, 'info');
    } else {
      const def = STARTER_PACKS.find((s) => s.id === packId);
      if (!def) return;
      const nodes = def.createNodes();
      updateConfig((p) => ({ ...p, menus: [...p.menus, ...nodes] }));
      setSelectedId(nodes[0]?.id ?? null);
      notify(`Added editable starter pack "${def.label}".`, 'success');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your Menus</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Drag items to reorder them, add new shortcuts, or turn on starter menu packs below.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="studio-btn studio-btn-primary text-xs" onClick={() => addNode('item')}>
            <Plus size={14} /> Add Item
          </button>
          <button type="button" className="studio-btn text-xs" onClick={() => addNode('menu')}>
            <FolderPlus size={14} /> Add Submenu
          </button>
          <button type="button" className="studio-btn text-xs" onClick={() => addNode('separator')}>
            <Minus size={14} /> Separator
          </button>
          {config.developerMode && (
            <button type="button" className="studio-btn text-xs" onClick={() => addNode('loop')}>
              <Repeat size={14} /> Loop (Dev)
            </button>
          )}
        </div>
      </div>

      {/* Starter Packs strip */}
      <section className="studio-card p-4">
        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
          <span>Ready-to-Use Menu Packs</span>
          <InfoHint label="About Starter Menu Packs">
            One-click bundles of popular commands (Terminal, File Manage, Go To, Taskbar, Developer). Toggle any pack on to add it to your menu tree where you can customize or delete individual items.
          </InfoHint>
        </div>
        <div className="flex flex-wrap gap-2">
          {STARTER_PACKS.map((pack) => {
            const active = config.menus.some((m) => m.kind === 'menu' && m.starterPack === pack.id);
            return (
              <button
                key={pack.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleStarterPack(pack.id)}
                title={pack.description}
                className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                  background: active ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                  color: active ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {active ? '✓ ' : '+ '}
                {pack.label}
              </button>
            );
          })}
        </div>
      </section>

      <div aria-live="polite" className="visually-hidden">
        {announcement}
      </div>

      {/* Split Tree + Inspector */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Tree Panel */}
        <section className="studio-card scroller max-h-[68vh] space-y-3 overflow-y-auto p-4">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Menu Tree ({config.menus.length} root)</span>
            {targetContainerId && (
              <span className="truncate font-mono text-[10px]">Adding inside selected submenu</span>
            )}
          </div>
          {config.menus.length === 0 ? (
            <p className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Empty menu tree. Add an item or toggle a starter pack above.
            </p>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <TreeList
                nodes={config.menus}
                parentId={null}
                depth={0}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onToggle={(id) =>
                  updateConfig((p) => ({ ...p, menus: updateNodeById(p.menus, id, (n) => ({ ...n, enabled: !n.enabled })) }))
                }
                onMove={handleMove}
                onDelete={(id) => {
                  updateConfig((p) => ({ ...p, menus: deleteNodeById(p.menus, id) }));
                  if (selectedId === id) setSelectedId(null);
                }}
                palette={config.theme.image.colors}
                isDark={isDark}
              />
            </DndContext>
          )}
        </section>

        {/* Node Inspector */}
        <section className="studio-card space-y-5 p-5">
          {!selectedNode ? (
            <div className="py-16 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              Select any menu, item, separator, or loop on the left to edit its properties and conditions.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
                <h2 className="text-sm font-semibold capitalize">
                  Editing {selectedNode.kind}
                </h2>
                <div className="flex gap-2">
                  <button type="button" className="studio-btn px-2.5 py-1 text-xs" onClick={duplicateSelected}>
                    <Copy size={13} /> Duplicate
                  </button>
                  <button
                    type="button"
                    className="studio-btn studio-btn-danger px-2.5 py-1 text-xs"
                    onClick={() => {
                      updateConfig((p) => ({ ...p, menus: deleteNodeById(p.menus, selectedNode.id) }));
                      setSelectedId(null);
                    }}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>

              {selectedNode.kind === 'loop' && (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[150px_minmax(0,1fr)]">
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Loop Type</span>
                      <select
                        value={selectedNode.loopKind}
                        onChange={(e) => patchSelected((n) => (n.kind === 'loop' ? { ...n, loopKind: e.target.value as 'for' | 'foreach' } : n))}
                        className="studio-input py-1.5 text-xs"
                      >
                        <option value="for">for</option>
                        <option value="foreach">foreach</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Loop Header</span>
                      <input
                        type="text"
                        value={selectedNode.header}
                        onChange={(e) => patchSelected((n) => (n.kind === 'loop' ? { ...n, header: e.target.value } : n))}
                        className="studio-input py-1.5 font-mono text-xs"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span style={{ color: 'var(--text-muted)' }}>Comment</span>
                    <input
                      type="text"
                      value={selectedNode.comment ?? ''}
                      onChange={(e) => patchSelected((n) => (n.kind === 'loop' ? { ...n, comment: e.target.value || null } : n))}
                      className="studio-input py-1.5 text-xs"
                    />
                  </label>
                </div>
              )}

              {(selectedNode.kind === 'menu' || selectedNode.kind === 'item') && (
                <div className="space-y-5">
                  {/* Display basics */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] items-end">
                    <label className="space-y-1 text-xs">
                      <span style={{ color: 'var(--text-muted)' }}>Title</span>
                      <input
                        type="text"
                        value={selectedNode.title}
                        onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, title: e.target.value } : n))}
                        className="studio-input py-1.5"
                      />
                    </label>
                    <button type="button" className="studio-btn py-1.5 text-xs" onClick={() => setIconPickerOpen(true)}>
                      <IconGlyph icon={selectedNode.image} size={15} palette={config.theme.image.colors} isDark={isDark} />
                      <span>Choose Icon</span>
                    </button>
                  </div>

                  {/* Quick properties grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                    <label className="space-y-1">
                      <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                        Shortcut Label
                        <InfoHint label="About Shortcut Label">
                          Display hint shown on the right side of the menu row (e.g. <code>Ctrl+T</code>). Cosmetic only — does not register a global hotkey.
                        </InfoHint>
                      </span>
                      <input
                        type="text"
                        value={selectedNode.keys ?? ''}
                        onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, keys: e.target.value || null } : n))}
                        placeholder="Ctrl+T"
                        className="studio-input py-1 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                        Show As
                        <InfoHint label="About Show As">
                          <strong>Normal</strong> is clickable, <strong>Hidden</strong> shows only with Shift, <strong>Disable</strong> greys it out, <strong>Static</strong> stays non-clickable, and <strong>Label</strong> renders as a section header.
                        </InfoHint>
                      </span>
                      <select
                        value={selectedNode.vis ?? 'normal'}
                        onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, vis: e.target.value } : n))}
                        className="studio-input py-1 text-xs"
                      >
                        <option value="normal">Normal</option>
                        <option value="hidden">Hidden</option>
                        <option value="disable">Disable</option>
                        <option value="static">Static</option>
                        <option value="label">Label</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Divider Line</span>
                      <select
                        value={selectedNode.sep ?? 'none'}
                        onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, sep: e.target.value } : n))}
                        className="studio-input py-1 text-xs"
                      >
                        <option value="none">None</option>
                        <option value="top">Top / Before</option>
                        <option value="bottom">Bottom / After</option>
                        <option value="both">Both</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                        Order in Menu
                        <InfoHint label="About Order in Menu">
                          Use <code>top</code>, <code>bottom</code>, <code>auto</code>, or a number like <code>1</code> to control where this item appears in the right-click menu.
                        </InfoHint>
                      </span>
                      <input
                        type="text"
                        value={selectedNode.pos ?? ''}
                        onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, pos: e.target.value || null } : n))}
                        placeholder="auto / top / 1"
                        className="studio-input py-1 text-xs"
                      />
                    </label>
                  </div>

                  {/* Layout toggles */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Check Style (<code>checked</code>)</span>
                      <select
                        value={String(selectedNode.checked ?? 0)}
                        onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, checked: Number(e.target.value) } : n))}
                        className="studio-input py-1 text-xs"
                      >
                        <option value="0">None</option>
                        <option value="1">Checkmark (1)</option>
                        <option value="2">Radio Bullet (2)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Column (<code>col</code>)</span>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={selectedNode.col ?? ''}
                        placeholder="default"
                        onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, col: e.target.value ? Number(e.target.value) : null } : n))}
                        className="studio-input py-1 text-xs"
                      />
                    </label>
                    <div className="flex flex-wrap items-end gap-4 pb-1.5">
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selectedNode.isDefault}
                          onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, isDefault: e.target.checked } : n))}
                          className="accent-[var(--accent)]"
                        />
                        <span>Bold (default)</span>
                      </label>
                      {selectedNode.kind === 'menu' && (
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={selectedNode.expanded}
                            onChange={(e) => patchSelected((n) => (n.kind === 'menu' ? { ...n, expanded: e.target.checked } : n))}
                            className="accent-[var(--accent)]"
                          />
                          <span>Expanded</span>
                        </label>
                      )}
                    </div>
                  </div>

                  {/* Tooltip */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_130px_90px] text-xs">
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Tooltip Text (<code>tip</code>)</span>
                      <input
                        type="text"
                        value={selectedNode.tip?.text ?? ''}
                        onChange={(e) =>
                          patchSelected((n) =>
                            n.kind === 'menu' || n.kind === 'item'
                              ? { ...n, tip: e.target.value ? { text: e.target.value, style: n.tip?.style ?? 'info', time: n.tip?.time ?? null } : null }
                              : n,
                          )
                        }
                        placeholder="Helpful description shown on hover"
                        className="studio-input py-1 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Tip Style</span>
                      <select
                        value={selectedNode.tip?.style ?? 'info'}
                        onChange={(e) =>
                          patchSelected((n) =>
                            n.kind === 'menu' || n.kind === 'item'
                              ? { ...n, tip: n.tip ? { ...n.tip, style: e.target.value as 'default' | 'primary' | 'info' | 'success' | 'warning' | 'danger' } : null }
                              : n,
                          )
                        }
                        className="studio-input py-1 text-xs"
                      >
                        {['default', 'primary', 'info', 'success', 'warning', 'danger'].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span style={{ color: 'var(--text-muted)' }}>Time (0–10s)</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.5}
                        value={selectedNode.tip?.time ?? ''}
                        placeholder="auto"
                        onChange={(e) =>
                          patchSelected((n) =>
                            n.kind === 'menu' || n.kind === 'item'
                              ? { ...n, tip: n.tip ? { ...n.tip, time: e.target.value ? Math.min(10, Math.max(0, Number(e.target.value))) : null } : null }
                              : n,
                          )
                        }
                        className="studio-input py-1 text-xs"
                      />
                    </label>
                  </div>

                  {/* Item Action */}
                  {selectedNode.kind === 'item' && (
                    <div className="studio-subcard space-y-3 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">Action</h3>
                        <div className="flex flex-wrap gap-1">
                          {ACTION_TEMPLATES.slice(0, 4).map((tpl) => (
                            <button
                              key={tpl.label}
                              type="button"
                              className="rounded border px-2 py-0.5 text-[10px] hover:border-[var(--accent)]"
                              style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}
                              onClick={() =>
                                patchSelected((n) =>
                                  n.kind === 'item' ? { ...n, cmdType: tpl.cmdType, cmd: tpl.cmd, args: tpl.args || null } : n,
                                )
                              }
                            >
                              {tpl.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[150px_minmax(0,1fr)]">
                        <label className="space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>Command Mode</span>
                          <select
                            value={selectedNode.cmdType}
                            onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, cmdType: e.target.value } : n))}
                            className="studio-input py-1.5 text-xs"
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
                            {config.developerMode && <option value="multi">Multi-step (Dev)</option>}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>Command / Target</span>
                          <input
                            list="shell-commands-list"
                            type="text"
                            value={selectedNode.cmd}
                            onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, cmd: e.target.value } : n))}
                            placeholder="notepad.exe or command.copy(sel.path)"
                            className="studio-input py-1.5 font-mono text-xs"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="space-y-1">
                          <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                            Arguments (<code>args</code>)
                            {['cmd-line', 'cmd-prompt', 'cmd-powershell', 'cmd-ps', 'cmd-pwsh', 'cmd-explorer', 'cmd-shell'].includes(selectedNode.cmdType) && (
                              <InfoHint label="About Arguments with command shorthands">
                                Put arguments directly in <strong>Command / Target</strong> when using <code>{selectedNode.cmdType}</code> — Nilesoft Shell forbids combining <code>args=</code> with <code>cmd-*</code> shorthands.
                              </InfoHint>
                            )}
                          </span>
                          <input
                            type="text"
                            disabled={['cmd-line', 'cmd-prompt', 'cmd-powershell', 'cmd-ps', 'cmd-pwsh', 'cmd-explorer', 'cmd-shell'].includes(selectedNode.cmdType)}
                            value={selectedNode.args ?? ''}
                            onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, args: e.target.value || null } : n))}
                            placeholder={
                              ['cmd-line', 'cmd-prompt', 'cmd-powershell', 'cmd-ps', 'cmd-pwsh', 'cmd-explorer', 'cmd-shell'].includes(selectedNode.cmdType)
                                ? 'Included in Command / Target above'
                                : '"@sel.path"'
                            }
                            className="studio-input py-1 font-mono text-xs disabled:opacity-50"
                          />
                        </label>
                        <label className="space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>Working Directory (<code>dir</code>)</span>
                          <input
                            type="text"
                            value={selectedNode.dir ?? ''}
                            onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, dir: e.target.value || null } : n))}
                            placeholder="@sel.dir"
                            className="studio-input py-1 font-mono text-xs"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={selectedNode.admin}
                            onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, admin: e.target.checked } : n))}
                            className="accent-[var(--accent)]"
                          />
                          <span>Run as Admin</span>
                          <InfoHint label="About Run as Admin">
                            Launches this command elevated with Windows Administrator permission (UAC prompt).
                          </InfoHint>
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={selectedNode.wait}
                            onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, wait: e.target.checked } : n))}
                            className="accent-[var(--accent)]"
                          />
                          <span>Wait</span>
                          <InfoHint label="About Wait">
                            Waits for the command to finish before closing or running any follow-up step.
                          </InfoHint>
                        </label>
                        <select
                          aria-label="Window style"
                          value={selectedNode.window ?? 'show'}
                          onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, window: e.target.value } : n))}
                          className="studio-input w-auto py-1 text-xs"
                        >
                          {['show', 'hidden', 'visible', 'minimized', 'maximized'].map((w) => (
                            <option key={w} value={w}>window={w}</option>
                          ))}
                        </select>
                        <select
                          aria-label="Shell verb"
                          value={selectedNode.verb ?? 'null'}
                          onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, verb: e.target.value } : n))}
                          className="studio-input w-auto py-1 text-xs"
                        >
                          {['null', 'open', 'openas', 'runas', 'edit', 'explore', 'properties', 'print', 'find'].map((v) => (
                            <option key={v} value={v}>verb={v}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Friendly Where & When Conditions */}
              {selectedNode.kind !== 'loop' && (
                <div className="border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
                  <h3 className="mb-3 text-sm font-semibold">Where &amp; When to Show</h3>
                  <ConditionPicker
                    value={selectedNode.conditions}
                    developerMode={config.developerMode}
                    onChange={(next) => patchSelected((n) => (n.kind !== 'loop' ? { ...n, conditions: next } : n))}
                  />
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <datalist id="shell-commands-list">
        {commandsCatalog.map((c) => <option key={c.name} value={c.name} />)}
      </datalist>

      <IconPickerDialog
        open={iconPickerOpen}
        onClose={() => setIconPickerOpen(false)}
        value={selectedNode && (selectedNode.kind === 'menu' || selectedNode.kind === 'item') ? selectedNode.image : undefined}
        onSelect={(icon: IconRef) =>
          patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, image: icon } : n))
        }
      />
    </div>
  );
}
