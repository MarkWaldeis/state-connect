export type ContinentId = "na" | "eu";

export type RegionStatus = "locked" | "dig" | "open";

export type CardId =
  | "navigation"
  | "gasoline"
  | "gear"
  | "drivingSchool"
  | "machinery"
  | "speedLimit"
  | "gasStation"
  | "grant"
  | "paidRoad";

export type Rarity = "common" | "rare" | "epic" | "legendary";

export type BonusKind = "speed" | "income" | "xp" | "road" | "dig" | "perRoad";

export type QuestKind = "roads" | "earn" | "upgrade" | "upgradeFull" | "complete" | "merge" | "connect";

export type TutorialStep = -1 | 0 | 1 | 2 | 3 | 4;

export type PanelId =
  | "garage"
  | "inventory"
  | "quests"
  | "goals"
  | "world"
  | "settings"
  | "help"
  | "city"
  | "region"
  | "road"
  | "more";

export type ChestId = "small" | "big";

export interface CityDef {
  id: string;
  name: string;
  x: number;
  y: number;
  regionId: string;
}

export interface RegionDef {
  id: string;
  name: string;
  continent: ContinentId;
  /** Label and hit anchor. Must lie on this region's own land. */
  x: number;
  y: number;
  /** Bounding-circle center. Continent framing uses this so a moved label does not shift the camera. */
  frameX: number;
  frameY: number;
  r: number;
  tier: number;
  keyCost: number;
  requiredLevel: number;
  hue: number;
  neighbors: string[];
  polygon: Array<[number, number]>;
  rings: Array<Array<[number, number]>>;
  cityIds: string[];
}

export interface RegionSave {
  status: RegionStatus;
  digLeft: number;
  completed: boolean;
  /** How many regions on this continent were already open when this one opened. -1 while locked. */
  openIndex: number;
}

export interface Quest {
  id: string;
  kind: QuestKind;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardCrystals: number;
  rewardKeys: number;
  rewardTickets: number;
  text: string;
}

export interface Stats {
  roadsBuilt: number;
  roadsRemoved: number;
  coinsEarned: number;
  upgradesBought: number;
  regionsDone: number;
  merges: number;
  chestsOpened: number;
  carsBought: number;
  playSeconds: number;
  questsClaimed: number;
  questKeysEarned: number;
  questTicketsEarned: number;
  milestones: string[];
}

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface GameSave {
  version: 1;
  coins: number;
  crystals: number;
  tickets: number;
  keys: number;
  xp: number;
  level: number;
  sound: boolean;
  tutorialStep: TutorialStep;
  bins: Record<string, number>;
  cards: Record<CardId, number>;
  cardDupes: Record<CardId, number>;
  regions: Record<string, RegionSave>;
  roads: string[];
  cityLevels: Record<string, number>;
  quests: Quest[];
  bonusReadyAt: number;
  lastSeen: number;
  welcomePending: boolean;
  /**
   * True only after the player takes the free pack.
   * Dismissing the overlay must not set this — that would burn the reward.
   */
  starterClaimed: boolean;
  /**
   * True after "Nicht jetzt". Hides the overlay on the next load.
   * Independent of starterClaimed: the pack stays claimable from settings.
   */
  starterDismissed: boolean;
  europeUnlocked: boolean;
  stats: Stats;
  continent: ContinentId;
  camera: Record<ContinentId, Camera>;
  abriss: boolean;
}

export const CARD_IDS: readonly CardId[] = [
  "navigation",
  "gasoline",
  "gear",
  "drivingSchool",
  "machinery",
  "speedLimit",
  "gasStation",
  "grant",
  "paidRoad",
];

export const PANEL_IDS: readonly PanelId[] = [
  "garage",
  "inventory",
  "quests",
  "goals",
  "world",
  "settings",
  "help",
  "city",
  "region",
  "road",
  "more",
];

export function assertNever(value: never, hint = "Unerwarteter Wert"): never {
  throw new Error(`${hint}: ${JSON.stringify(value)}`);
}
