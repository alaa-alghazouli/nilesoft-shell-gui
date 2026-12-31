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
import { ActionBuilder } from '../components/ActionBuilder';
import { InfoHint } from '../components/InfoHint';
import type {
  IconRef,
  ItemNodeData,
  LoopNodeData,
  MenuNodeData,
  MenuTreeNode,
} from '../types/schema';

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

  const isDark = config.theme.dark === true ? true : config.theme.dark === false ? false : (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) ?? true;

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
      if (base.kind === 'menu') {
        delete base.starterPack;
        base.children = base.children.map(reId);
      } else if (base.kind === 'loop') {
        base.children = base.children.map(reId);
      }
      return base;
    };
    const nextNode = reId(clone);
    updateConfig((p) => {
      const clonedList = structuredClone(p.menus);
      if (loc.parentId === null) {
        clonedList.splice(loc.index + 1, 0, nextNode);
        return { ...p, menus: clonedList };
      }
      const parent = findNodeById(clonedList, loc.parentId);
      if (parent && (parent.kind === 'menu' || parent.kind === 'loop')) {
        parent.children.splice(loc.index + 1, 0, nextNode);
        return { ...p, menus: clonedList };
      }
      return { ...p, menus: appendToParent(p.menus, loc.parentId, nextNode) };
    });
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
          <button
            type="button"
            className="studio-btn text-xs"
            onClick={() => addNode('loop')}
            title="Add a for or foreach loop block to generate dynamic menu items"
          >
            <Repeat size={14} /> Loop
          </button>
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
                  const target = findNodeById(config.menus, id);
                  if (
                    target &&
                    (target.kind === 'menu' || target.kind === 'loop') &&
                    target.children.length > 0 &&
                    !window.confirm(`Delete "${target.kind === 'menu' ? target.title || 'Submenu' : 'Loop'}" and its ${target.children.length} nested item(s)?`)
                  ) {
                    return;
                  }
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
                      if (
                        (selectedNode.kind === 'menu' || selectedNode.kind === 'loop') &&
                        selectedNode.children.length > 0 &&
                        !window.confirm(`Delete "${selectedNode.kind === 'menu' ? selectedNode.title || 'Submenu' : 'Loop'}" and its ${selectedNode.children.length} nested item(s)?`)
                      ) {
                        return;
                      }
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
                    <label className="col-span-2 space-y-1 sm:col-span-4">
                      <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                        Move Into Submenu (<code>parent</code>)
                        <InfoHint label="About Parent Submenu">
                          Optional — place this entry inside another existing or custom submenu by its title (for example, <code>More options</code> or <code>File manage</code>).
                        </InfoHint>
                      </span>
                      <input
                        type="text"
                        value={selectedNode.parent ?? ''}
                        onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, parent: e.target.value || null } : n))}
                        placeholder="Optional target submenu title"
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

                  {/* Check/image incompatibility guard (Properties.cpp:419) */}
                  {((selectedNode.checked ?? 0) > 0 || (selectedNode.kind === 'item' && Boolean(selectedNode.checkedExpr?.trim()))) &&
                    selectedNode.image &&
                    selectedNode.image.kind !== 'none' && (
                    <div
                      className="rounded-lg border px-3 py-2 text-[11px]"
                      style={{
                        borderColor: 'color-mix(in oklab, var(--status-warn) 45%, var(--border-color))',
                        background: 'color-mix(in oklab, var(--status-warn) 10%, transparent)',
                        color: 'var(--status-warn)',
                      }}
                    >
                      Nilesoft Shell cannot combine <code>image</code> and <code>checked</code> on the same item — choose either an icon or a check style.
                    </div>
                  )}

                  {/* Dynamic Expressions (all schema expression fields) */}
                  <details className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border-color)', background: 'var(--surface-panel)' }}>
                    <summary className="cursor-pointer select-none font-medium" style={{ color: 'var(--text-muted)' }}>
                      Dynamic Expressions (Advanced — <code>title</code>, <code>checked</code>, <code>admin</code>)
                    </summary>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span style={{ color: 'var(--text-muted)' }}>Dynamic Title Expression</span>
                        <input
                          type="text"
                          value={selectedNode.titleExpr ?? ''}
                          onChange={(e) => patchSelected((n) => (n.kind === 'menu' || n.kind === 'item' ? { ...n, titleExpr: e.target.value || null } : n))}
                          placeholder="'Files: ' + sel.count"
                          className="studio-input py-1 font-mono text-xs"
                        />
                      </label>
                      {selectedNode.kind === 'item' && (
                        <>
                          <label className="space-y-1">
                            <span style={{ color: 'var(--text-muted)' }}>Dynamic Checked Expression</span>
                            <input
                              type="text"
                              value={selectedNode.checkedExpr ?? ''}
                              onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, checkedExpr: e.target.value || null } : n))}
                              placeholder="io.attribute.hidden(sel.path)"
                              className="studio-input py-1 font-mono text-xs"
                            />
                          </label>
                          <label className="space-y-1 sm:col-span-2">
                            <span style={{ color: 'var(--text-muted)' }}>Dynamic Admin Expression (e.g. hold Shift for Admin)</span>
                            <input
                              type="text"
                              value={selectedNode.adminExpr ?? ''}
                              onChange={(e) => patchSelected((n) => (n.kind === 'item' ? { ...n, adminExpr: e.target.value || null } : n))}
                              placeholder="key.shift()"
                              className="studio-input py-1 font-mono text-xs"
                            />
                          </label>
                        </>
                      )}
                    </div>
                  </details>

                  {/* No-Code Action Builder */}
                  {selectedNode.kind === 'item' && (
                    <ActionBuilder
                      item={selectedNode}
                      onPatch={(patch) => patchSelected((n) => (n.kind === 'item' ? { ...n, ...patch } : n))}
                    />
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
