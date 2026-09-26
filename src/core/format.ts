import type { ContinentId, Rarity } from "./types";
import { assertNever } from "./types";

const nf = new Intl.NumberFormat("de-DE");

export function formatCoins(n: number): string {
  const v = Math.floor(Math.max(0, Number.isFinite(n) ? n : 0));
  if (v < 10000) return nf.format(v);
  if (v < 1_000_000) {
    const k = v / 1000;
    const digits = k >= 100 ? 0 : 1;
    return `${k.toFixed(digits).replace(".", ",")}k`;
  }
  if (v < 1_000_000_000) {
    const m = v / 1_000_000;
    const digits = m >= 100 ? 0 : 1;
    return `${m.toFixed(digits).replace(".", ",")} Mio.`;
  }
  const b = v / 1_000_000_000;
  return `${b.toFixed(b >= 100 ? 0 : 1).replace(".", ",")} Mrd.`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function formatPlay(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h <= 0) return `${m} Min.`;
  return `${h} Std. ${m} Min.`;
}

export function formatPct(done: number, total: number): string {
  if (total <= 0 || done <= 0) return "0 %";
  const pct = Math.min(100, (done / total) * 100);
  if (pct >= 100) return "100 %";
  if (pct < 10) return `${pct.toFixed(1).replace(".", ",")} %`;
  return `${Math.floor(pct)} %`;
}

export function continentLabel(c: ContinentId): string {
  switch (c) {
    case "na":
      return "Nordamerika";
    case "eu":
      return "Europa";
    default: {
      const unexpected: never = c;
      return assertNever(unexpected);
    }
  }
}

export function rarityLabel(r: Rarity): string {
  switch (r) {
    case "common":
      return "Gewöhnlich";
    case "rare":
      return "Selten";
    case "epic":
      return "Episch";
    case "legendary":
      return "Legendär";
    default: {
      const unexpected: never = r;
      return assertNever(unexpected);
    }
  }
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => {
    switch (c) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return c;
    }
  });
}
