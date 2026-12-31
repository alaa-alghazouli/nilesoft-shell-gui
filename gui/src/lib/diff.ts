export interface DiffLine {
  type: 'same' | 'add' | 'del';
  text: string;
}

/**
 * Computes a line-level LCS diff so inserting/deleting a line near the top
 * does not mark every subsequent line as changed. Falls back to simple index
 * comparison for very large files to keep UI snappy.
 */
export function computeLineDiff(before: string, after: string): DiffLine[] {
  const a = before.split('\n');
  const b = after.split('\n');
  const n = a.length;
  const m = b.length;

  if (n * m > 250_000) {
    const out: DiffLine[] = [];
    const max = Math.max(n, m);
    for (let i = 0; i < max; i++) {
      if (a[i] === b[i]) out.push({ type: 'same', text: b[i] ?? '' });
      else {
        if (a[i] !== undefined) out.push({ type: 'del', text: a[i] });
        if (b[i] !== undefined) out.push({ type: 'add', text: b[i] });
      }
    }
    return out;
  }

  // Build DP table from bottom-right for clean forward reconstruction
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      result.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'del', text: a[i] });
      i++;
    } else {
      result.push({ type: 'add', text: b[j] });
      j++;
    }
  }
  while (i < n) result.push({ type: 'del', text: a[i++] });
  while (j < m) result.push({ type: 'add', text: b[j++] });
  return result;
}
