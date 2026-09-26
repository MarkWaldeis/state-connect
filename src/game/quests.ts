import type { GameSave, Quest, QuestKind } from "../core/types";
import { assertNever } from "../core/types";
import { formatCoins } from "../core/format";
import { CITY_MAX, MAX_QUEST_KEYS, MAX_QUEST_TICKETS } from "../data/balance";
import type { BuiltWorld } from "../data/world";
import { linkReason } from "./economy";
import { connectedCityIds } from "./network";

const QUEST_KINDS: readonly QuestKind[] = ["roads", "earn", "upgrade", "upgradeFull", "complete", "merge", "connect"];
const PREFERRED: readonly QuestKind[] = ["complete", "upgradeFull", "upgrade", "roads", "connect", "merge", "earn"];

export function isQuestKind(value: string): value is QuestKind {
  return (QUEST_KINDS as readonly string[]).includes(value);
}

function questId(): string {
  return `q-${Math.random().toString(36).slice(2, 9)}`;
}

function openCities(save: GameSave, world: BuiltWorld) {
  return world.cities.filter((city) => save.regions[city.regionId]?.status === "open");
}

export function legalRoadCount(save: GameSave, world: BuiltWorld): number {
  const cities = openCities(save, world);
  const roads = new Set(save.roads);
  let count = 0;
  for (let i = 0; i < cities.length; i += 1) {
    for (let j = i + 1; j < cities.length; j += 1) {
      const a = cities[i];
      const b = cities[j];
      if (!a || !b) continue;
      const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
      if (roads.has(key)) continue;
      const rule = linkReason(world, a.id, b.id);
      if (rule?.ok) count += 1;
    }
  }
  return count;
}

export function upgradeStepsLeft(save: GameSave, world: BuiltWorld): number {
  let steps = 0;
  for (const city of openCities(save, world)) {
    steps += Math.max(0, CITY_MAX - (save.cityLevels[city.id] ?? 0));
  }
  return steps;
}

function rewardRoom(save: GameSave, kind: "keys" | "tickets"): number {
  const earned = kind === "keys" ? save.stats.questKeysEarned : save.stats.questTicketsEarned;
  const pending = save.quests.reduce((sum, quest) => sum + (kind === "keys" ? quest.rewardKeys : quest.rewardTickets), 0);
  const cap = kind === "keys" ? MAX_QUEST_KEYS : MAX_QUEST_TICKETS;
  return Math.max(0, cap - earned - pending);
}

export function availableQuestKinds(save: GameSave, world: BuiltWorld, incomePerSec: number): QuestKind[] {
  const cities = openCities(save, world);
  const linked = connectedCityIds(save.roads);
  const unlinked = cities.filter((city) => !linked.has(city.id)).length;
  const belowMax = cities.filter((city) => (save.cityLevels[city.id] ?? 0) < CITY_MAX).length;
  const kinds: QuestKind[] = [];
  if (legalRoadCount(save, world) > 0) kinds.push("roads");
  if (incomePerSec > 0 || save.roads.length > 0) kinds.push("earn");
  if (upgradeStepsLeft(save, world) > 0) kinds.push("upgrade");
  if (belowMax >= 2) kinds.push("upgradeFull");
  if (world.regions.some((region) => save.regions[region.id]?.status === "open" && !save.regions[region.id]?.completed)) {
    kinds.push("complete");
  }
  const canBuy = save.coins >= 20;
  const canMerge = Object.values(save.bins).some((count) => count >= 3);
  if (canBuy || canMerge) kinds.push("merge");
  if (unlinked > 0) kinds.push("connect");
  if (kinds.length === 0) kinds.push("earn");
  return kinds;
}

export function makeQuest(save: GameSave, world: BuiltWorld, kind: QuestKind, incomePerSec: number): Quest {
  const level = Math.max(1, save.level);
  const cities = openCities(save, world);
  const linked = connectedCityIds(save.roads);
  const connectCap = Math.max(1, cities.filter((city) => !linked.has(city.id)).length);
  let target = 1;
  let text = "";
  let rewardKeys = 0;
  switch (kind) {
    case "roads": {
      const possible = legalRoadCount(save, world);
      target = Math.max(1, Math.min(possible, 2 + Math.floor(level / 3)));
      text = target === 1 ? "Baue eine Straße" : `Baue ${target} Straßen`;
      break;
    }
    case "earn":
      target = Math.max(80, Math.round(incomePerSec > 1 ? incomePerSec * 28 : 50 * level));
      text = `Verdiene ${formatCoins(target)} Münzen`;
      break;
    case "upgrade": {
      const possible = upgradeStepsLeft(save, world);
      target = Math.max(1, Math.min(possible, 1 + Math.floor(level / 6)));
      text = target === 1 ? "Werte eine Stadt auf" : `Werte Städte ${target}-mal auf`;
      break;
    }
    case "upgradeFull":
      target = 2;
      text = "Werte zwei Städte voll aus";
      break;
    case "complete":
      target = 1;
      rewardKeys = rewardRoom(save, "keys") > 0 ? 1 : 0;
      text = rewardKeys > 0 ? "Gewinne 1 Schlüssel" : "Schließe ein Gebiet ab";
      break;
    case "merge":
      target = 1 + Math.floor(level / 4);
      text = target === 1 ? "Führe einmal Fahrzeuge zusammen" : `Führe ${target}-mal Fahrzeuge zusammen`;
      break;
    case "connect":
      target = Math.max(1, Math.min(connectCap, 2 + Math.floor(level / 5)));
      text = target === 1 ? "Binde eine neue Stadt an" : `Binde ${target} neue Städte an`;
      break;
    default: {
      const unexpected: never = kind;
      return assertNever(unexpected);
    }
  }
  return {
    id: questId(),
    kind,
    target,
    progress: 0,
    rewardCoins: Math.round(60 * level + target * 3),
    rewardCrystals: kind === "complete" || kind === "merge" || kind === "upgradeFull" ? 1 : 0,
    rewardKeys,
    rewardTickets: kind === "complete" && level >= 6 && rewardRoom(save, "tickets") > 0 ? 1 : 0,
    text,
  };
}

export function fillQuests(save: GameSave, world: BuiltWorld, incomePerSec: number): void {
  const used = new Set(save.quests.map((quest) => quest.kind));
  const available = availableQuestKinds(save, world, incomePerSec);
  while (save.quests.length < 3) {
    const fresh = PREFERRED.filter((kind) => available.includes(kind) && !used.has(kind));
    const source = fresh.length > 0 ? fresh : available;
    const index = Math.floor(Math.random() * source.length);
    const kind = source[index] ?? "earn";
    save.quests.push(makeQuest(save, world, kind, incomePerSec));
    used.add(kind);
    if (source.length === 0) break;
  }
}

export function addQuestProgress(save: GameSave, kind: QuestKind, amount: number): void {
  if (amount <= 0) return;
  for (const quest of save.quests) {
    if (quest.kind !== kind) continue;
    quest.progress = Math.min(quest.target, quest.progress + amount);
  }
}

export function isQuest(value: unknown): value is Quest {
  if (!value || typeof value !== "object") return false;
  const quest = value as Partial<Quest>;
  return (
    typeof quest.id === "string" &&
    typeof quest.kind === "string" &&
    isQuestKind(quest.kind) &&
    typeof quest.target === "number" &&
    typeof quest.progress === "number" &&
    typeof quest.text === "string"
  );
}
