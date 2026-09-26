import type { ContinentId, RegionDef } from "../core/types";
import { pointInRegion } from "../data/world";

/** Outline smaller than this on screen cannot be aimed at directly. */
const TINY_SPAN_PX = 22;
/** Finger radius used only for those specks, so a northeast tap lists them instead of guessing. */
const CLUSTER_PX = 18;

function outlineSpan(region: RegionDef): number {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const ring of region.rings) {
    for (const point of ring) {
      minX = Math.min(minX, point[0]);
      minY = Math.min(minY, point[1]);
      maxX = Math.max(maxX, point[0]);
      maxY = Math.max(maxY, point[1]);
    }
  }
  if (!Number.isFinite(minX)) return region.r * 2;
  return Math.max(maxX - minX, maxY - minY);
}

export function closedRegionHits(
  regions: readonly RegionDef[],
  x: number,
  y: number,
  zoom: number,
  continent: ContinentId,
  isClosed: (id: string) => boolean,
): string[] {
  const safeZoom = Math.max(0.05, zoom);
  const inside: Array<{ id: string; dist: number; tiny: boolean }> = [];
  const nearby: Array<{ id: string; dist: number }> = [];
  for (const region of regions) {
    if (region.continent !== continent || !isClosed(region.id)) continue;
    const contains = pointInRegion(x, y, region);
    const dist = Math.hypot(region.x - x, region.y - y);
    const tiny = outlineSpan(region) * safeZoom < TINY_SPAN_PX;
    if (contains) inside.push({ id: region.id, dist, tiny });
    else if (tiny && dist <= CLUSTER_PX / safeZoom) nearby.push({ id: region.id, dist });
  }
  const large = inside.some((hit) => !hit.tiny);
  const pool = large ? inside.map((hit) => ({ id: hit.id, dist: hit.dist })) : [...inside, ...nearby];
  pool.sort((a, b) => a.dist - b.dist || a.id.localeCompare(b.id));
  return pool.map((hit) => hit.id);
}
