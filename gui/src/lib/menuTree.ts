import type { MenuTreeNode } from '../types/schema';

export function moveArrayItem<T>(arr: T[], from: number, to: number): T[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function findNodeById(nodes: MenuTreeNode[], id: string): MenuTreeNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.kind === 'menu' || n.kind === 'loop') {
      const hit = findNodeById(n.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

export function updateNodeById(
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

export function deleteNodeById(nodes: MenuTreeNode[], id: string): MenuTreeNode[] {
  return nodes
    .filter((n) => n.id !== id)
    .map((n) => {
      if (n.kind === 'menu' || n.kind === 'loop') {
        return { ...n, children: deleteNodeById(n.children, id) };
      }
      return n;
    });
}

export function reorderInParent(
  nodes: MenuTreeNode[],
  parentId: string | null,
  fromIdx: number,
  toIdx: number,
): MenuTreeNode[] {
  if (parentId === null) {
    return moveArrayItem(nodes, fromIdx, toIdx);
  }
  return nodes.map((n) => {
    if (n.id === parentId && (n.kind === 'menu' || n.kind === 'loop')) {
      return { ...n, children: moveArrayItem(n.children, fromIdx, toIdx) };
    }
    if (n.kind === 'menu' || n.kind === 'loop') {
      return { ...n, children: reorderInParent(n.children, parentId, fromIdx, toIdx) };
    }
    return n;
  });
}

export function appendToParent(
  nodes: MenuTreeNode[],
  parentId: string | null,
  child: MenuTreeNode,
): MenuTreeNode[] {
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

export function findParentAndIndex(
  nodes: MenuTreeNode[],
  targetId: string,
  parentId: string | null = null,
): { parentId: string | null; index: number; siblings: MenuTreeNode[] } | null {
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
