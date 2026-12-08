// Minimal line diff for showing a write/edit preview. Not a patch engine.
export function lineDiff(before, after, maxLines = 60) {
  const a = String(before == null ? '' : before).split('\n');
  const b = String(after == null ? '' : after).split('\n');
  const m = a.length, n = b.length;
  if (m * n > 250000) {
    return [{ t: 'del', s: '(file too large for a preview: ' + m + ' lines)' }, ...b.slice(0, maxLines).map((s) => ({ t: 'add', s }))];
  }
  const lcs = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) { out.push({ t: 'ctx', s: a[i] }); i++; j++; }
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) { out.push({ t: 'del', s: a[i] }); i++; }
    else { out.push({ t: 'add', s: b[j] }); j++; }
  }
  while (i < m) out.push({ t: 'del', s: a[i++] });
  while (j < n) out.push({ t: 'add', s: b[j++] });
  return out.length > maxLines ? out.slice(0, maxLines).concat([{ t: 'ctx', s: '... (' + (out.length - maxLines) + ' more lines)' }]) : out;
}

export function diffStats(parts) {
  let add = 0, del = 0;
  for (const p of parts) { if (p.t === 'add') add++; else if (p.t === 'del') del++; }
  return { add, del };
}
