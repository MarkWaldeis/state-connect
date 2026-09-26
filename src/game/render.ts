import type { GameSave } from "../core/types";
import { cityLabel, regionRings, type BuiltWorld } from "../data/world";
import type { Floater, LiveCar } from "./sim";

export interface RenderFrame {
  world: BuiltWorld;
  save: GameSave;
  cars: LiveCar[];
  floaters: Floater[];
  hoverCity: string | null;
  selectedCity: string | null;
  selectedRoad: string | null;
  dragFrom: string | null;
  dragAt: { x: number; y: number } | null;
  dragTarget: string | null;
  dragOk: boolean;
  tutorialCities: readonly string[];
  now: number;
}

function hsl(h: number, s: number, l: number): string {
  return `hsl(${h} ${s}% ${l}%)`;
}

function trace(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
  ctx.beginPath();
  const first = pts[0];
  if (!first) return;
  ctx.moveTo(first[0], first[1]);
  for (let i = 1; i < pts.length; i += 1) {
    const point = pts[i];
    if (point) ctx.lineTo(point[0], point[1]);
  }
  ctx.closePath();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  hue: number,
  level: number,
  selected: boolean,
  pulse: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(29, 43, 36, 0.18)";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.72, s * 0.7, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  if (selected || pulse > 0) {
    ctx.strokeStyle = pulse > 0 ? `rgba(227, 100, 20, ${0.45 + pulse * 0.5})` : "#1d2b24";
    ctx.lineWidth = (selected ? 3 : 2) + pulse * 2;
    ctx.beginPath();
    ctx.arc(0, s * 0.05, s * (1.15 + pulse * 0.15), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = hsl(hue, 72, 46);
  roundRect(ctx, -s * 0.46, -s * 0.05, s * 0.92, s * 0.72, s * 0.08);
  ctx.fill();
  ctx.fillStyle = hsl(hue, 55, 32);
  ctx.beginPath();
  ctx.moveTo(-s * 0.62, -s * 0.02);
  ctx.lineTo(0, -s * 0.78);
  ctx.lineTo(s * 0.62, -s * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(29, 43, 36, 0.65)";
  ctx.fillRect(-s * 0.12, s * 0.22, s * 0.24, s * 0.42);
  ctx.fillStyle = "#fff3c4";
  ctx.fillRect(s * 0.12, s * 0.08, s * 0.18, s * 0.16);
  ctx.fillStyle = "#1d2b24";
  for (let i = 0; i < level; i += 1) {
    ctx.fillRect(-s * 0.46 + i * s * 0.16, s * 0.78, s * 0.1, s * 0.1);
  }
  ctx.restore();
}

function drawVehicle(ctx: CanvasRenderingContext2D, car: LiveCar, zoom: number): void {
  const x = car.x0 + (car.x1 - car.x0) * car.t;
  const y = car.y0 + (car.y1 - car.y0) * car.t;
  const ang = Math.atan2(car.y1 - car.y0, car.x1 - car.x0);
  const s = 11 / zoom;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = "rgba(29,43,36,0.2)";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.35, s * 0.7, s * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hsl(car.hue, 80, 50);
  if (car.truck) {
    roundRect(ctx, -s * 1.05, -s * 0.38, s * 1.35, s * 0.7, s * 0.12);
    ctx.fill();
    ctx.fillStyle = hsl(car.hue, 45, 28);
    roundRect(ctx, s * 0.25, -s * 0.48, s * 0.55, s * 0.55, s * 0.08);
    ctx.fill();
  } else {
    roundRect(ctx, -s * 0.85, -s * 0.32, s * 1.7, s * 0.64, s * 0.2);
    ctx.fill();
    ctx.fillStyle = "#fff6d8";
    roundRect(ctx, -s * 0.15, -s * 0.48, s * 0.7, s * 0.36, s * 0.08);
    ctx.fill();
  }
  ctx.fillStyle = "#1d2b24";
  ctx.beginPath();
  ctx.arc(-s * 0.45, s * 0.28, s * 0.16, 0, Math.PI * 2);
  ctx.arc(s * 0.5, s * 0.28, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawExcavator(ctx: CanvasRenderingContext2D, x: number, y: number, zoom: number, now: number): void {
  const s = 14 / zoom;
  const swing = Math.sin(now / 280) * 0.4;
  ctx.save();
  ctx.translate(x, y - 20 / zoom);
  ctx.fillStyle = "#e36414";
  roundRect(ctx, -s, -s * 0.35, s * 1.6, s * 0.7, s * 0.1);
  ctx.fill();
  ctx.strokeStyle = "#1d2b24";
  ctx.lineWidth = 2 / zoom;
  ctx.beginPath();
  ctx.moveTo(s * 0.4, -s * 0.1);
  ctx.lineTo(s * 1.3, -s * (0.8 + swing));
  ctx.lineTo(s * 1.7, -s * (0.45 + swing));
  ctx.stroke();
  ctx.restore();
}

export function renderFrame(canvas: HTMLCanvasElement, frame: RenderFrame): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const viewW = canvas.clientWidth;
  const viewH = canvas.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cam = frame.save.camera[frame.save.continent];
  const zoom = cam.zoom;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sea = ctx.createLinearGradient(0, 0, viewW, viewH);
  sea.addColorStop(0, "#d7efe6");
  sea.addColorStop(0.45, "#8fbfb8");
  sea.addColorStop(1, "#2f6f74");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = "#f4e7c4";
  ctx.beginPath();
  ctx.ellipse(viewW * 0.3, viewH * 0.45, viewW * 0.42, viewH * 0.38, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.setTransform(
    dpr * zoom,
    0,
    0,
    dpr * zoom,
    dpr * (viewW / 2 - cam.x * zoom),
    dpr * (viewH / 2 - cam.y * zoom),
  );

  ctx.save();
  ctx.strokeStyle = "rgba(255,248,234,0.18)";
  ctx.lineWidth = 1 / zoom;
  const startX = Math.floor((cam.x - viewW / zoom) / 80) * 80;
  const startY = Math.floor((cam.y - viewH / zoom) / 80) * 80;
  for (let x = startX; x < cam.x + viewW / zoom; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, cam.y - viewH / zoom);
    ctx.lineTo(x, cam.y + viewH / zoom);
    ctx.stroke();
  }
  for (let y = startY; y < cam.y + viewH / zoom; y += 80) {
    ctx.beginPath();
    ctx.moveTo(cam.x - viewW / zoom, y);
    ctx.lineTo(cam.x + viewW / zoom, y);
    ctx.stroke();
  }
  ctx.restore();

  const regions = frame.world.regions.filter((region) => region.continent === frame.save.continent);
  const ordered = [...regions].sort((a, b) => {
    const rank = (id: string) => {
      const status = frame.save.regions[id]?.status;
      if (status === "open") return 2;
      if (status === "dig") return 1;
      return 0;
    };
    return rank(a.id) - rank(b.id);
  });

  for (const region of ordered) {
    const state = frame.save.regions[region.id];
    const status = state?.status ?? "locked";
    const adjacent = region.neighbors.some((id) => frame.save.regions[id]?.status === "open");
    if (status === "open") ctx.fillStyle = hsl(region.hue, 72, 56);
    else if (status === "dig") ctx.fillStyle = hsl(region.hue, 42, 68);
    else if (adjacent) ctx.fillStyle = hsl(region.hue, 36, 74);
    else ctx.fillStyle = hsl(region.hue, 12, 82);
    ctx.lineJoin = "round";
    ctx.lineWidth = (status === "open" ? 3 : 2) / zoom;
    ctx.strokeStyle = status === "locked" ? "rgba(29,43,36,0.28)" : "#1d2b24";
    if (status === "dig") ctx.setLineDash([8 / zoom, 6 / zoom]);
    else ctx.setLineDash([]);
    for (const ring of regionRings(region)) {
      trace(ctx, ring);
      ctx.fill();
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const labelSpan = region.r * 2 * zoom;
    if (status === "dig" || (zoom < 0.85 && labelSpan > 36)) {
      ctx.fillStyle = status === "open" ? "#1d2b24" : "rgba(29,43,36,0.55)";
      ctx.font = `700 ${12 / zoom}px Figtree, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(region.name, region.x, region.y);
      ctx.textBaseline = "alphabetic";
    }
    if (status === "dig") drawExcavator(ctx, region.x, region.y, zoom, frame.now);
  }

  ctx.lineCap = "round";
  for (const road of frame.save.roads) {
    const index = road.indexOf("|");
    const a = frame.world.citiesById.get(road.slice(0, index));
    const b = frame.world.citiesById.get(road.slice(index + 1));
    if (!a || !b) continue;
    const region = frame.world.regionById.get(a.regionId);
    if (region?.continent !== frame.save.continent) continue;
    const selected = road === frame.selectedRoad;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = selected ? "#e36414" : "#1d2b24";
    ctx.lineWidth = (selected ? 8 : 6.5) / zoom;
    ctx.stroke();
    ctx.strokeStyle = "#f7f1e3";
    ctx.lineWidth = 3.4 / zoom;
    ctx.stroke();
    ctx.setLineDash([5 / zoom, 7 / zoom]);
    ctx.strokeStyle = "rgba(240, 162, 2, 0.9)";
    ctx.lineWidth = 1.2 / zoom;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (frame.dragFrom && frame.dragAt) {
    const from = frame.world.citiesById.get(frame.dragFrom);
    const target = frame.dragTarget ? frame.world.citiesById.get(frame.dragTarget) : undefined;
    if (from) {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(target?.x ?? frame.dragAt.x, target?.y ?? frame.dragAt.y);
      ctx.strokeStyle = frame.dragOk ? "#2a9d8f" : "#c44536";
      ctx.lineWidth = 4 / zoom;
      ctx.setLineDash([7 / zoom, 6 / zoom]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  for (const car of frame.cars) {
    const home = frame.world.citiesById.get(car.homeId);
    const homeRegion = home ? frame.world.regionById.get(home.regionId) : undefined;
    if (homeRegion?.continent !== frame.save.continent) continue;
    drawVehicle(ctx, car, zoom);
  }

  const pulse = 0.5 + 0.5 * Math.sin(frame.now / 260);
  for (const region of regions) {
    if (frame.save.regions[region.id]?.status !== "open") continue;
    for (const cityId of region.cityIds) {
      const city = frame.world.citiesById.get(cityId);
      if (!city) continue;
      const tutoring = frame.tutorialCities.includes(city.id);
      drawHouse(
        ctx,
        city.x,
        city.y,
        15 / zoom,
        region.hue,
        frame.save.cityLevels[city.id] ?? 0,
        city.id === frame.selectedCity || city.id === frame.hoverCity || city.id === frame.dragTarget,
        tutoring ? pulse : 0,
      );
      const crowded = region.cityIds.some((otherId) => {
        if (otherId === city.id) return false;
        const other = frame.world.citiesById.get(otherId);
        if (!other) return false;
        return Math.hypot(other.x - city.x, other.y - city.y) * zoom < 40;
      });
      if (city.id === frame.selectedCity || (zoom >= 0.85 && !crowded)) {
        const label = cityLabel(city, frame.world);
        ctx.font = `700 ${13 / zoom}px Figtree, sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 4 / zoom;
        ctx.strokeStyle = "rgba(255, 248, 234, 0.92)";
        ctx.strokeText(label, city.x, city.y + 24 / zoom);
        ctx.fillStyle = "#1d2b24";
        ctx.fillText(label, city.x, city.y + 24 / zoom);
      }
    }
  }

  for (const floater of frame.floaters) {
    if (floater.continent !== frame.save.continent) continue;
    ctx.globalAlpha = Math.max(0, floater.life / floater.max);
    ctx.fillStyle = "#9a3412";
    ctx.font = `700 ${13 / zoom}px Fraunces, serif`;
    ctx.textAlign = "center";
    ctx.fillText(floater.text, floater.x, floater.y - (1 - floater.life / floater.max) * 22);
    ctx.globalAlpha = 1;
  }
}

export function screenToWorld(
  canvas: HTMLCanvasElement,
  save: GameSave,
  sx: number,
  sy: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const x = sx - rect.left;
  const y = sy - rect.top;
  const cam = save.camera[save.continent];
  return {
    x: (x - rect.width / 2) / cam.zoom + cam.x,
    y: (y - rect.height / 2) / cam.zoom + cam.y,
  };
}
