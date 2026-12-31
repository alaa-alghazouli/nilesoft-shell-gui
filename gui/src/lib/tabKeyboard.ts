import type React from 'react';

/**
 * Adds WAI-ARIA ArrowLeft / ArrowRight / Home / End keyboard navigation
 * to horizontal `role="tablist"` tab buttons.
 */
export function handleTabListKeyDown<T extends string>(
  e: React.KeyboardEvent<HTMLButtonElement>,
  ids: readonly T[],
  currentId: T,
  onSelect: (id: T) => void,
  idPrefix: string,
): void {
  const idx = ids.indexOf(currentId);
  if (idx === -1) return;
  let nextIdx: number | null = null;
  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % ids.length;
  else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + ids.length) % ids.length;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = ids.length - 1;
  if (nextIdx === null) return;
  e.preventDefault();
  const nextId = ids[nextIdx];
  onSelect(nextId);
  requestAnimationFrame(() => {
    document.getElementById(`${idPrefix}${nextId}`)?.focus();
  });
}
