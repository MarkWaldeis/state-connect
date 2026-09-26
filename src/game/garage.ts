export function mergeOnce(bins: Record<string, number>, level: number): boolean {
  const key = String(level);
  const count = bins[key] ?? 0;
  if (count < 3) return false;
  const left = count - 3;
  if (left <= 0) delete bins[key];
  else bins[key] = left;
  const next = String(level + 1);
  bins[next] = (bins[next] ?? 0) + 1;
  return true;
}

export function autoMerge(bins: Record<string, number>): number {
  let total = 0;
  let changed = true;
  while (changed) {
    changed = false;
    const levels = Object.keys(bins)
      .map(Number)
      .filter((level) => Number.isFinite(level))
      .sort((a, b) => a - b);
    for (const level of levels) {
      while ((bins[String(level)] ?? 0) >= 3) {
        if (!mergeOnce(bins, level)) break;
        total += 1;
        changed = true;
      }
    }
  }
  return total;
}
