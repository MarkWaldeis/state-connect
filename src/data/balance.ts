export const STORAGE_KEY = "state-connect-traffic-v1";

export const START_NA = "na-wa";
export const START_EU = "eu-ie";
export const START_COINS = 220;
export const START_KEYS = 5;

/** Keys granted when a region's intra-city mesh is finished. */
export const COMPLETION_KEYS = 2;

/** One teaching skip in the starter pack. Quest tickets cannot cover the map. */
export const STARTER_TICKETS = 1;
export const MAX_QUEST_TICKETS = 8;
/** Scarce recovery if a route spends its keys. Not a second key economy. */
export const MAX_QUEST_KEYS = 6;
export const KEY_PRICE_CAP = 6;

export function earnableTickets(): number {
  return STARTER_TICKETS + MAX_QUEST_TICKETS;
}

/** Both must be true. Approximations, not a published unlock. */
export const EUROPE_LEVEL = 45;
export const EUROPE_OPEN_REGIONS = 70;

export const CITY_MAX = 6;
/** Above 9 cars × every city, so a full map is drawn and unpaid cars are not invented. */
export const CAR_CAP = 4000;
export const BONUS_COOLDOWN_MS = 80_000;
export const WELCOME_GAP_MS = 120_000;
export const BIG_CHEST_CRYSTALS = 4;

export const BASE_SPEED = 48;
export const ROAD_BASE = 64;
export const ROAD_DIST = 0.58;

export const MAX_ZOOM = 96;
export const MIN_ZOOM = 0.16;
/** Preferred gap when the polygon can hold it. Tiny regions use less so cities stay inside. */
export const MIN_CITY_SEP = 13;
export const COARSE_HIT_PX = 34;
/** Closed-region finger radius on a phone. Overlapping radii open a picker. */
export const CLOSED_HIT_PX = 30;
/**
 * Cities this close to a simplified coastline still count as inside.
 * Ejected cities (several units into a neighbor or the sea) do not.
 */
export const CITY_INSIDE_TOLERANCE = 1.25;
/**
 * Name anchors must sit inside the outline. A sliver whose shorter side is
 * below this may lie up to ANCHOR_EDGE_TOLERANCE off its coast. Yukon, the
 * Northwest Territories, Nunavut, Norway, and Sweden are not slivers.
 */
export const ANCHOR_SLIVER_SPAN = 8;
export const ANCHOR_EDGE_TOLERANCE = 1.25;
/**
 * A substantial shared edge is one contiguous run of an outline that stays
 * within SHARED_EDGE_GAP of the other outline for at least SHARED_EDGE_MIN
 * world units. Corner kisses and open-water contacts stay under that:
 * Ontario–Ohio (~24), British Columbia–Montana (~25), Illinois–Michigan (~15),
 * Minnesota–Michigan (~15). Those are not auto-linked.
 */
export const SHARED_EDGE_GAP = 1.25;
export const SHARED_EDGE_MIN = 30;
/** Cross-region roads longer than this are rejected. Intra-region roads are not capped. */
export const MAX_CROSS_DIST = 155;

/**
 * A few real borders are longer than MAX_CROSS_DIST because the regions touch
 * but their towns do not. These are highway exceptions, not cross-map links.
 */
export const LONG_BORDER_DIST: Record<string, number> = {
  "na-ak|na-bc": 210,
  "na-nlfd|na-qc": 210,
  "na-nt|na-nu": 210,
  /** Hay River–Prince Albert is about 168; the 60th parallel is a real border. */
  "na-nt|na-sk": 180,
  "na-nu|na-qc": 360,
  "eu-fi|eu-no": 240,
};

/** Remote bases. Combined with tier, never a 10–15 key wall. */
export const KEY_OVERRIDE: Record<string, number> = {
  "na-ak": 3,
  "na-hi": 3,
  "na-yt": 3,
  "na-nt": 3,
  "na-nu": 4,
  "eu-is": 3,
};

export function baseKeyCost(id: string, tier: number): number {
  if (id === START_NA || id === START_EU) return 0;
  let cost = tier >= 2 ? 2 : 1;
  const remote = KEY_OVERRIDE[id];
  if (remote !== undefined) cost = Math.max(cost, remote);
  return Math.min(4, cost);
}

/** Unfinished open meshes raise the next key price, up to KEY_PRICE_CAP. */
export function keyPrice(base: number, unfinishedOpen: number): number {
  if (base <= 0) return 0;
  const extra = Math.min(3, Math.max(0, Math.floor((unfinishedOpen - 1) / 2)));
  return Math.min(KEY_PRICE_CAP, base + extra);
}

export function borderKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function crossLimit(regionA: string, regionB: string): number {
  if (regionA === "na-hi" || regionB === "na-hi" || regionA === "eu-is" || regionB === "eu-is") {
    return Number.POSITIVE_INFINITY;
  }
  return LONG_BORDER_DIST[borderKey(regionA, regionB)] ?? MAX_CROSS_DIST;
}

export function requiredLevelForTier(tier: number): number {
  if (tier <= 2) return 1;
  if (tier <= 4) return 10;
  if (tier <= 6) return 24;
  return 40 + (tier - 7) * 18;
}

/**
 * Road price multiplier locked to the order in which THIS region was opened.
 * The first openings double. Later openings keep climbing, but not by a strict
 * 2^n across ninety regions — that curve cannot be paid. See MECHANICS.md.
 */
export function regionRoadMult(openIndex: number): number {
  const rank = Math.max(0, Math.floor(openIndex));
  if (rank <= 5) return 2 ** rank;
  const steps = rank - 5;
  return 32 * (1 + steps * 0.35 + steps * steps * 0.11);
}

export function cityCostMult(openIndex: number, tier: number, level: number): number {
  const local = 1 + Math.max(0, openIndex) * 0.12;
  return 55 * Math.pow(2.18, level) * local * (1 + tier * 0.045);
}

/** Excavator length in minutes. Tier 1 is a few minutes; deep regions sit near 20. */
export function digMinutes(tier: number): number {
  if (tier <= 0) return 0;
  if (tier === 1) return 3;
  if (tier === 2) return 5;
  if (tier === 3) return 7;
  if (tier === 4) return 9;
  if (tier === 5) return 12;
  if (tier === 6) return 15;
  if (tier === 7) return 18;
  return 20;
}
