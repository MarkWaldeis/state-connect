import { COARSE_HIT_PX, MAX_ZOOM, MIN_ZOOM } from "../data/balance";

export interface FramePoint {
  x: number;
  y: number;
}

export interface FrameBox {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export function minSeparation(points: readonly FramePoint[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const a = points[i];
      const b = points[j];
      if (!a || !b) continue;
      best = Math.min(best, Math.hypot(a.x - b.x, a.y - b.y));
    }
  }
  return best;
}

export function frameBox(points: readonly FramePoint[]): FrameBox {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  if (!Number.isFinite(minX)) return { cx: 0, cy: 0, w: 40, h: 40 };
  const w = Math.max(8, maxX - minX);
  const h = Math.max(8, maxY - minY);
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w, h };
}

export function coarseZoomFloor(minDist: number): number {
  if (!Number.isFinite(minDist) || minDist <= 0.5) return MAX_ZOOM;
  return Math.min(MAX_ZOOM, (COARSE_HIT_PX * 2 + 6) / minDist);
}

export function focusZoom(box: FrameBox, minDist: number, viewW: number, viewH: number): number {
  const fit = Math.min((viewW * 0.72) / box.w, (viewH * 0.52) / box.h);
  const zoom = Math.max(fit, coarseZoomFloor(minDist));
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}
