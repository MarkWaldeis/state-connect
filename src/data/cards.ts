import type { BonusKind, CardId, ChestId, Rarity } from "../core/types";
import { assertNever } from "../core/types";

export interface CardDef {
  id: CardId;
  name: string;
  rarity: Rarity;
  kind: BonusKind;
  perRank: number;
  blurb: string;
}

export const CARD_DEFS: readonly CardDef[] = [
  {
    id: "gasoline",
    name: "Benzin",
    rarity: "common",
    kind: "speed",
    perRank: 0.07,
    blurb: "Tempo der Wagen",
  },
  {
    id: "gasStation",
    name: "Tankstelle",
    rarity: "common",
    kind: "income",
    perRank: 0.05,
    blurb: "Münzen pro Halt",
  },
  {
    id: "speedLimit",
    name: "Tempolimit",
    rarity: "common",
    kind: "speed",
    perRank: 0.1,
    blurb: "Hebt das Tempolimit an",
  },
  {
    id: "navigation",
    name: "Navigation",
    rarity: "rare",
    kind: "xp",
    perRank: 0.08,
    blurb: "Erfahrung pro Halt",
  },
  {
    id: "drivingSchool",
    name: "Fahrschule",
    rarity: "rare",
    kind: "income",
    perRank: 0.08,
    blurb: "Mehr Lohn je Lieferung",
  },
  {
    id: "gear",
    name: "Gangschaltung",
    rarity: "rare",
    kind: "income",
    perRank: 0.06,
    blurb: "Wirkt auf den Lohn",
  },
  {
    id: "grant",
    name: "Infrastrukturzuschuss",
    rarity: "epic",
    kind: "road",
    perRank: 0.05,
    blurb: "Straßen werden billiger",
  },
  {
    id: "machinery",
    name: "Maschinengetriebe",
    rarity: "epic",
    kind: "dig",
    perRank: 0.06,
    blurb: "Bagger sind schneller",
  },
  {
    id: "paidRoad",
    name: "Mautstraße",
    rarity: "legendary",
    kind: "perRoad",
    perRank: 0.08,
    blurb: "Kleine Maut je gebaute Straße",
  },
];

const BY_ID = new Map(CARD_DEFS.map((card) => [card.id, card]));

export function cardDef(id: CardId): CardDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unbekannte Karte ${id}`);
  return def;
}

export function cardsOfRarity(rarity: Rarity): CardDef[] {
  return CARD_DEFS.filter((card) => card.rarity === rarity);
}

export function rollRarity(chest: ChestId, roll: number): Rarity {
  switch (chest) {
    case "small":
      if (roll < 0.7) return "common";
      if (roll < 0.92) return "rare";
      if (roll < 0.99) return "epic";
      return "legendary";
    case "big":
      if (roll < 0.4) return "common";
      if (roll < 0.75) return "rare";
      if (roll < 0.93) return "epic";
      return "legendary";
    default: {
      const unexpected: never = chest;
      return assertNever(unexpected);
    }
  }
}

export function bonusLabel(kind: BonusKind, perRank: number, rank: number): string {
  const total = Math.round(perRank * rank * 100);
  switch (kind) {
    case "speed":
      return `Tempo +${total} %`;
    case "income":
      return `Lohn +${total} %`;
    case "xp":
      return `Erfahrung +${total} %`;
    case "road":
      return `Straßenpreis −${total} %`;
    case "dig":
      return `Baggerzeit −${total} %`;
    case "perRoad":
      return `+${(perRank * rank).toFixed(2).replace(".", ",")} /s je Straße`;
    default: {
      const unexpected: never = kind;
      return assertNever(unexpected);
    }
  }
}
