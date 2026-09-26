import type { GameSave } from "../core/types";
import { assertNever } from "../core/types";
import {
  BASE_SPEED,
  BIG_CHEST_CRYSTALS,
  CITY_MAX,
  ROAD_BASE,
  ROAD_DIST,
  crossLimit,
  cityCostMult,
  digMinutes,
  regionRoadMult,
} from "../data/balance";
import { CARD_DEFS } from "../data/cards";
import type { BuiltWorld } from "../data/world";

export interface BonusTotals {
  speed: number;
  income: number;
  xp: number;
  roadCut: number;
  digCut: number;
  perRoad: number;
}

export function bonuses(save: GameSave): BonusTotals {
  const totals: BonusTotals = {
    speed: 0,
    income: 0,
    xp: 0,
    roadCut: 0,
    digCut: 0,
    perRoad: 0,
  };
  for (const def of CARD_DEFS) {
    const rank = save.cards[def.id] ?? 0;
    if (rank <= 0) continue;
    const amount = def.perRank * rank;
    switch (def.kind) {
      case "speed":
        totals.speed += amount;
        break;
      case "income":
        totals.income += amount;
        break;
      case "xp":
        totals.xp += amount;
        break;
      case "road":
        totals.roadCut += amount;
        break;
      case "dig":
        totals.digCut += amount;
        break;
      case "perRoad":
        totals.perRoad += amount;
        break;
      default: {
        const unexpected: never = def.kind;
        return assertNever(unexpected);
      }
    }
  }
  totals.roadCut = Math.min(0.45, totals.roadCut);
  totals.digCut = Math.min(0.4, totals.digCut);
  return totals;
}

export function carLevel(save: GameSave): number {
  let max = 1;
  for (const [level, count] of Object.entries(save.bins)) {
    if (count > 0) max = Math.max(max, Number(level));
  }
  return Number.isFinite(max) ? max : 1;
}

export function speedPx(save: GameSave): number {
  const level = carLevel(save);
  return BASE_SPEED * (1 + 0.06 * (level - 1)) * (1 + bonuses(save).speed);
}

export function incomeMul(save: GameSave): number {
  const level = carLevel(save);
  return (1 + 0.12 * (level - 1)) * (1 + bonuses(save).income);
}

export function xpMul(save: GameSave): number {
  const level = carLevel(save);
  return (1 + 0.09 * (level - 1)) * (1 + bonuses(save).xp);
}

export function cityProfit(level: number, save: GameSave): number {
  const base = 13 * Math.pow(1.55, Math.max(0, level));
  return Math.max(1, Math.round(base * incomeMul(save)));
}

const CARS_BY_LEVEL = [1, 2, 3, 4, 6, 8, 9] as const;

export function vehicleCount(level: number): number {
  const index = Math.max(0, Math.min(CARS_BY_LEVEL.length - 1, Math.floor(level)));
  return CARS_BY_LEVEL[index] ?? 1;
}

export function xpNeed(level: number): number {
  return Math.round(42 * Math.pow(Math.max(1, level), 1.58));
}

export function roadCost(dist: number, openIndex: number, save: GameSave): number {
  const cut = bonuses(save).roadCut;
  const raw = (ROAD_BASE + dist * ROAD_DIST) * regionRoadMult(openIndex) * (1 - cut);
  return Math.max(40, Math.round(raw));
}

export function upgradeCost(level: number, tier: number, openIndex: number): number {
  if (level >= CITY_MAX) return Number.POSITIVE_INFINITY;
  return Math.max(40, Math.round(cityCostMult(openIndex, tier, level)));
}

export function digSeconds(tier: number, save: GameSave): number {
  const cut = bonuses(save).digCut;
  return Math.max(45, Math.round(digMinutes(tier) * 60 * (1 - cut)));
}

export function l1Cost(save: GameSave): number {
  return Math.max(20, Math.round(28 * Math.pow(1.08, carLevel(save) - 1)));
}

export function smallChestCost(save: GameSave): number {
  return Math.round(220 * Math.pow(1.12, save.stats.chestsOpened));
}

export function bigChestCost(): number {
  return BIG_CHEST_CRYSTALS;
}

export function passivePerSecond(save: GameSave, roadCount: number): number {
  return bonuses(save).perRoad * roadCount;
}

export function linkReason(
  world: BuiltWorld,
  fromId: string,
  toId: string,
): { ok: true; dist: number } | { ok: false; reason: string } | null {
  const from = world.citiesById.get(fromId);
  const to = world.citiesById.get(toId);
  if (!from || !to || fromId === toId) return null;
  const regionA = world.regionById.get(from.regionId);
  const regionB = world.regionById.get(to.regionId);
  if (!regionA || !regionB) return null;
  if (regionA.continent !== regionB.continent) {
    return { ok: false, reason: "Nur innerhalb eines Kontinents." };
  }
  const dist = Math.hypot(from.x - to.x, from.y - to.y);
  if (regionA.id !== regionB.id) {
    if (!regionA.neighbors.includes(regionB.id)) {
      return { ok: false, reason: "Nur Nachbargebiete oder dieselbe Region." };
    }
    if (dist > crossLimit(regionA.id, regionB.id)) {
      return { ok: false, reason: "Zu weit für eine Straße." };
    }
  }
  return { ok: true, dist };
}

export function quoteRoad(
  save: GameSave,
  world: BuiltWorld,
  fromId: string,
  toId: string,
): { cost: number; ok: boolean; reason: string } | null {
  const from = world.citiesById.get(fromId);
  const to = world.citiesById.get(toId);
  const rule = linkReason(world, fromId, toId);
  if (!rule || !from || !to) return null;
  if (!rule.ok) return { cost: 0, ok: false, reason: rule.reason };
  const regionA = world.regionById.get(from.regionId);
  const regionB = world.regionById.get(to.regionId);
  if (!regionA || !regionB) return null;
  if (save.regions[regionA.id]?.status !== "open" || save.regions[regionB.id]?.status !== "open") {
    return { cost: 0, ok: false, reason: "Beide Gebiete müssen offen sein." };
  }
  const indexA = save.regions[regionA.id]?.openIndex ?? 0;
  const indexB = save.regions[regionB.id]?.openIndex ?? 0;
  const openIndex = regionA.id === regionB.id ? indexA : Math.max(indexA, indexB);
  const cost = roadCost(rule.dist, Math.max(0, openIndex), save);
  if (save.coins < cost) {
    return { cost, ok: false, reason: "Zu wenig Münzen." };
  }
  return { cost, ok: true, reason: "" };
}
