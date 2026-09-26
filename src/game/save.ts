import type { CardId, ContinentId, GameSave, RegionSave, RegionStatus, TutorialStep } from "../core/types";
import { CARD_IDS } from "../core/types";
import {
  EUROPE_LEVEL,
  EUROPE_OPEN_REGIONS,
  MAX_ZOOM,
  MIN_ZOOM,
  START_COINS,
  START_EU,
  START_KEYS,
  START_NA,
  STORAGE_KEY,
  WELCOME_GAP_MS,
} from "../data/balance";
import { regionRings, type BuiltWorld } from "../data/world";
import { frameBox, focusZoom, minSeparation } from "./focus";
import { fillQuests, isQuest, isQuestKind } from "./quests";

function emptyCards(): Record<CardId, number> {
  return {
    navigation: 0,
    gasoline: 0,
    gear: 0,
    drivingSchool: 0,
    machinery: 0,
    speedLimit: 0,
    gasStation: 0,
    grant: 0,
    paidRoad: 0,
  };
}

function asStatus(value: unknown): RegionStatus {
  if (value === "locked" || value === "dig" || value === "open") return value;
  return "locked";
}

function asTutorial(value: unknown): TutorialStep {
  if (value === -1 || value === 0 || value === 1 || value === 2 || value === 3 || value === 4) return value;
  return 0;
}

function asContinent(value: unknown): ContinentId {
  return value === "eu" ? "eu" : "na";
}

export function newGame(world: BuiltWorld): GameSave {
  const regions: Record<string, RegionSave> = {};
  for (const region of world.regions) {
    regions[region.id] = {
      status: region.id === START_NA ? "open" : "locked",
      digLeft: 0,
      completed: false,
      openIndex: region.id === START_NA ? 0 : -1,
    };
  }
  const washington = openingCamera(world, START_NA, { x: 170, y: 360 });
  const ireland = openingCamera(world, START_EU, { x: 150, y: 280 });
  const save: GameSave = {
    version: 1,
    coins: START_COINS,
    crystals: 0,
    tickets: 0,
    keys: START_KEYS,
    xp: 0,
    level: 1,
    sound: true,
    tutorialStep: 0,
    bins: { "1": 1 },
    cards: emptyCards(),
    cardDupes: emptyCards(),
    regions,
    roads: [],
    cityLevels: {},
    quests: [],
    bonusReadyAt: 0,
    lastSeen: Date.now(),
    welcomePending: false,
    starterClaimed: false,
    starterDismissed: false,
    europeUnlocked: false,
    stats: {
      roadsBuilt: 0,
      roadsRemoved: 0,
      coinsEarned: 0,
      upgradesBought: 0,
      regionsDone: 0,
      merges: 0,
      chestsOpened: 0,
      carsBought: 0,
      playSeconds: 0,
      questsClaimed: 0,
      questKeysEarned: 0,
      questTicketsEarned: 0,
      milestones: [],
    },
    continent: "na",
    camera: {
      na: washington,
      eu: ireland,
    },
    abriss: false,
  };
  fillQuests(save, world, 0);
  return save;
}

function sanitizeBins(value: unknown): Record<string, number> {
  const bins: Record<string, number> = {};
  if (!value || typeof value !== "object") return { "1": 1 };
  for (const [level, count] of Object.entries(value as Record<string, unknown>)) {
    const lv = Number(level);
    const n = Number(count);
    if (!Number.isInteger(lv) || lv < 1 || lv > 40) continue;
    if (!Number.isFinite(n) || n <= 0) continue;
    bins[String(lv)] = Math.min(1_000_000, Math.floor(n));
  }
  if (Object.keys(bins).length === 0) bins["1"] = 1;
  return bins;
}

function openNa(save: GameSave, world: BuiltWorld): number {
  let count = 0;
  for (const region of world.regions) {
    if (region.continent !== "na") continue;
    if (save.regions[region.id]?.status === "open") count += 1;
  }
  return count;
}

export function loadSave(world: BuiltWorld): GameSave {
  const fresh = newGame(world);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as Partial<GameSave>;
    if (parsed.version !== 1) return fresh;
    return normalize(parsed, fresh, world);
  } catch {
    return fresh;
  }
}

function normalize(parsed: Partial<GameSave>, fresh: GameSave, world: BuiltWorld): GameSave {
  const save = fresh;
  save.coins = numberOr(parsed.coins, fresh.coins);
  save.crystals = Math.max(0, Math.floor(numberOr(parsed.crystals, 0)));
  save.tickets = Math.max(0, Math.floor(numberOr(parsed.tickets, 0)));
  save.keys = Math.max(0, Math.floor(numberOr(parsed.keys, fresh.keys)));
  save.xp = Math.max(0, numberOr(parsed.xp, 0));
  save.level = Math.max(1, Math.floor(numberOr(parsed.level, 1)));
  save.sound = parsed.sound !== false;
  save.tutorialStep = asTutorial(parsed.tutorialStep);
  save.bins = sanitizeBins(parsed.bins);
  save.cards = emptyCards();
  save.cardDupes = emptyCards();
  if (parsed.cards && typeof parsed.cards === "object") {
    for (const id of CARD_IDS) {
      const rank = (parsed.cards as Partial<Record<CardId, number>>)[id];
      if (typeof rank === "number" && rank >= 1) save.cards[id] = Math.min(5, Math.floor(rank));
    }
  }
  if (parsed.cardDupes && typeof parsed.cardDupes === "object") {
    for (const id of CARD_IDS) {
      const dupes = (parsed.cardDupes as Partial<Record<CardId, number>>)[id];
      if (typeof dupes === "number" && dupes > 0) save.cardDupes[id] = Math.floor(dupes);
    }
  }
  for (const region of world.regions) {
    const incoming = parsed.regions?.[region.id];
    if (!incoming) continue;
    const status = asStatus(incoming.status);
    const rawIndex = incoming.openIndex;
    const openIndex =
      typeof rawIndex === "number" && Number.isFinite(rawIndex) ? Math.floor(rawIndex) : status === "open" ? 0 : -1;
    save.regions[region.id] = {
      status,
      digLeft: status === "dig" ? Math.max(0, numberOr(incoming.digLeft, 10)) : 0,
      completed: incoming.completed === true,
      openIndex,
    };
  }
  save.regions[START_NA] = {
    status: "open",
    digLeft: 0,
    completed: parsed.regions?.[START_NA]?.completed === true,
    openIndex: 0,
  };
  save.roads = Array.isArray(parsed.roads)
    ? parsed.roads.filter((road) => validRoad(road, world))
    : [];
  save.cityLevels = {};
  if (parsed.cityLevels && typeof parsed.cityLevels === "object") {
    for (const [id, level] of Object.entries(parsed.cityLevels)) {
      if (!world.citiesById.has(id) || typeof level !== "number") continue;
      save.cityLevels[id] = Math.max(0, Math.min(6, Math.floor(level)));
    }
  }
  save.quests = Array.isArray(parsed.quests) ? parsed.quests.filter(isQuest).slice(0, 3) : [];
  for (const quest of save.quests) {
    if (!isQuestKind(quest.kind)) continue;
    quest.progress = Math.max(0, Math.min(quest.target, numberOr(quest.progress, 0)));
    quest.rewardCoins = numberOr(quest.rewardCoins, 50);
    quest.rewardCrystals = numberOr(quest.rewardCrystals, 0);
    quest.rewardKeys = numberOr(quest.rewardKeys, 0);
    quest.rewardTickets = numberOr(quest.rewardTickets, 0);
  }
  fillQuests(save, world, 0);
  save.bonusReadyAt = numberOr(parsed.bonusReadyAt, 0);
  save.starterClaimed = parsed.starterClaimed === true;
  save.starterDismissed = parsed.starterDismissed === true;
  save.abriss = parsed.abriss === true;
  save.continent = asContinent(parsed.continent);
  if (parsed.camera?.na) save.camera.na = cameraOr(parsed.camera.na, save.camera.na);
  if (parsed.camera?.eu) save.camera.eu = cameraOr(parsed.camera.eu, save.camera.eu);
  if (parsed.stats) {
    save.stats.roadsBuilt = numberOr(parsed.stats.roadsBuilt, 0);
    save.stats.roadsRemoved = numberOr(parsed.stats.roadsRemoved, 0);
    save.stats.coinsEarned = numberOr(parsed.stats.coinsEarned, 0);
    save.stats.upgradesBought = numberOr(parsed.stats.upgradesBought, 0);
    save.stats.regionsDone = numberOr(parsed.stats.regionsDone, 0);
    save.stats.merges = numberOr(parsed.stats.merges, 0);
    save.stats.chestsOpened = numberOr(parsed.stats.chestsOpened, 0);
    save.stats.carsBought = numberOr(parsed.stats.carsBought, 0);
    save.stats.playSeconds = numberOr(parsed.stats.playSeconds, 0);
    save.stats.questsClaimed = numberOr(parsed.stats.questsClaimed, 0);
    save.stats.questKeysEarned = Math.max(0, Math.floor(numberOr(parsed.stats.questKeysEarned, 0)));
    save.stats.questTicketsEarned = Math.max(0, Math.floor(numberOr(parsed.stats.questTicketsEarned, 0)));
    save.stats.milestones = Array.isArray(parsed.stats.milestones)
      ? parsed.stats.milestones.filter((id) => typeof id === "string")
      : [];
  }
  const lastSeen = numberOr(parsed.lastSeen, Date.now());
  const played = save.roads.length > 0 || save.stats.roadsBuilt > 0;
  save.welcomePending = parsed.welcomePending === true || (played && Date.now() - lastSeen > WELCOME_GAP_MS);
  save.lastSeen = Date.now();
  save.europeUnlocked =
    parsed.europeUnlocked === true || (save.level >= EUROPE_LEVEL && openNa(save, world) >= EUROPE_OPEN_REGIONS);
  if (save.europeUnlocked) {
    const ireland = save.regions[START_EU];
    if (ireland && ireland.status === "locked") {
      ireland.status = "open";
      ireland.openIndex = 0;
      ireland.digLeft = 0;
    }
  }
  return save;
}

function openingCamera(
  world: BuiltWorld,
  id: string,
  fallback: { x: number; y: number },
): { x: number; y: number; zoom: number } {
  const region = world.regionById.get(id);
  if (!region) return { x: fallback.x, y: fallback.y, zoom: 2.4 };
  const points = regionRings(region).flatMap((ring) => ring.map(([x, y]) => ({ x, y })));
  for (const city of world.citiesByRegion.get(id) ?? []) points.push(city);
  const box = frameBox(points);
  const cities = world.citiesByRegion.get(id) ?? [];
  return { x: box.cx, y: box.cy, zoom: focusZoom(box, minSeparation(cities), 390, 844) };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function validRoad(value: unknown, world: BuiltWorld): value is string {
  if (typeof value !== "string") return false;
  const index = value.indexOf("|");
  if (index <= 0) return false;
  const a = value.slice(0, index);
  const b = value.slice(index + 1);
  return world.citiesById.has(a) && world.citiesById.has(b) && a !== b;
}

function cameraOr(value: { x?: number; y?: number; zoom?: number }, fallback: GameSave["camera"]["na"]): GameSave["camera"]["na"] {
  return {
    x: numberOr(value.x, fallback.x),
    y: numberOr(value.y, fallback.y),
    zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, numberOr(value.zoom, fallback.zoom))),
  };
}

export function persistSave(save: GameSave): void {
  save.lastSeen = Date.now();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Private mode or a full disk should not crash the session.
  }
}

export function clearSave(): void {
  localStorage.removeItem(STORAGE_KEY);
}
