import type { GameSave } from "../core/types";
import { CARD_IDS } from "../core/types";
import { CITY_MAX } from "../data/balance";
import type { BuiltWorld } from "../data/world";
import { carLevel } from "./economy";
import { meshProgress } from "./network";

export interface Milestone {
  id: string;
  text: string;
  crystals: number;
  /** Stays with the card collection when a run is reset. */
  keep?: boolean;
}

const MILESTONES: readonly Milestone[] = [
  { id: "first-road", text: "Erste Straße", crystals: 1 },
  { id: "first-region", text: "Erstes Gebiet angebunden", crystals: 1 },
  { id: "upgrades-10", text: "Zehn Stadtausbauten", crystals: 1 },
  { id: "max-cities-5", text: "Fünf Städte auf Stufe 6", crystals: 2 },
  { id: "car-5", text: "Fahrzeugstufe 5", crystals: 1 },
  { id: "car-10", text: "Fahrzeugstufe 10", crystals: 2 },
  { id: "car-15", text: "Fahrzeugstufe 15", crystals: 3 },
  { id: "roads-100", text: "100 Straßen", crystals: 2 },
  { id: "na-25", text: "Nordamerika 25 %", crystals: 2 },
  { id: "na-50", text: "Nordamerika 50 %", crystals: 3 },
  { id: "na-100", text: "Nordamerika vollständig", crystals: 5 },
  { id: "eu-open", text: "Europa erreicht", crystals: 2 },
  { id: "eu-50", text: "Europa 50 %", crystals: 3 },
  { id: "eu-100", text: "Europa vollständig", crystals: 5 },
  { id: "all-cards", text: "Alle Karten im Bestand", crystals: 3, keep: true },
  { id: "quests-15", text: "15 Aufträge abgeholt", crystals: 2 },
];

export function milestoneList(): readonly Milestone[] {
  return MILESTONES;
}

export function milestoneById(id: string): Milestone | undefined {
  return MILESTONES.find((milestone) => milestone.id === id);
}

export function runMilestoneCrystals(ids: readonly string[]): number {
  let total = 0;
  for (const id of ids) {
    const milestone = milestoneById(id);
    if (!milestone || milestone.keep) continue;
    total += milestone.crystals;
  }
  return total;
}

function maxedCities(save: GameSave): number {
  let count = 0;
  for (const level of Object.values(save.cityLevels)) {
    if (level >= CITY_MAX) count += 1;
  }
  return count;
}

function percent(save: GameSave, world: BuiltWorld, continent: "na" | "eu"): number {
  const mesh = meshProgress(save, world, continent);
  if (mesh.total <= 0) return 0;
  return mesh.done / mesh.total;
}

function reached(save: GameSave, world: BuiltWorld, id: string): boolean {
  switch (id) {
    case "first-road":
      return save.stats.roadsBuilt >= 1;
    case "first-region":
      return save.stats.regionsDone >= 1;
    case "upgrades-10":
      return save.stats.upgradesBought >= 10;
    case "max-cities-5":
      return maxedCities(save) >= 5;
    case "car-5":
      return carLevel(save) >= 5;
    case "car-10":
      return carLevel(save) >= 10;
    case "car-15":
      return carLevel(save) >= 15;
    case "roads-100":
      return save.stats.roadsBuilt >= 100;
    case "na-25":
      return percent(save, world, "na") >= 0.25;
    case "na-50":
      return percent(save, world, "na") >= 0.5;
    case "na-100":
      return percent(save, world, "na") >= 1;
    case "eu-open":
      return save.europeUnlocked;
    case "eu-50":
      return percent(save, world, "eu") >= 0.5;
    case "eu-100":
      return percent(save, world, "eu") >= 1;
    case "all-cards":
      return CARD_IDS.every((card) => (save.cards[card] ?? 0) >= 1);
    case "quests-15":
      return save.stats.questsClaimed >= 15;
    default:
      return false;
  }
}

export function collectMilestones(save: GameSave, world: BuiltWorld): Milestone[] {
  const earned: Milestone[] = [];
  for (const milestone of MILESTONES) {
    if (save.stats.milestones.includes(milestone.id)) continue;
    if (!reached(save, world, milestone.id)) continue;
    save.stats.milestones.push(milestone.id);
    save.crystals += milestone.crystals;
    earned.push(milestone);
  }
  return earned;
}
