import type { ContinentId, GameSave, RegionDef } from "../core/types";
import { COMPLETION_KEYS, MAX_QUEST_KEYS, START_EU, START_KEYS, START_NA, keyPrice } from "../data/balance";
import type { BuiltWorld } from "../data/world";

export function roadKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function splitRoad(id: string): [string, string] {
  const index = id.indexOf("|");
  return [id.slice(0, index), id.slice(index + 1)];
}

export function rebuildLinks(roads: readonly string[]): Map<string, string[]> {
  const links = new Map<string, string[]>();
  for (const road of roads) {
    const [a, b] = splitRoad(road);
    const left = links.get(a);
    if (left) left.push(b);
    else links.set(a, [b]);
    const right = links.get(b);
    if (right) right.push(a);
    else links.set(b, [a]);
  }
  return links;
}

export function openCount(save: GameSave, world: BuiltWorld, continent: ContinentId): number {
  let count = 0;
  for (const region of world.regions) {
    if (region.continent !== continent) continue;
    if (save.regions[region.id]?.status === "open") count += 1;
  }
  return count;
}

export function meshProgress(
  save: GameSave,
  world: BuiltWorld,
  continent: ContinentId,
): { done: number; total: number } {
  const roads = new Set(save.roads);
  let done = 0;
  let total = 0;
  for (const region of world.regions) {
    if (region.continent !== continent) continue;
    const ids = region.cityIds;
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        total += 1;
        const left = ids[i];
        const right = ids[j];
        if (left && right && roads.has(roadKey(left, right))) done += 1;
      }
    }
  }
  return { done, total };
}

export function touchesOpen(save: GameSave, world: BuiltWorld, regionId: string): boolean {
  const region = world.regionById.get(regionId);
  if (!region) return false;
  return region.neighbors.some((id) => save.regions[id]?.status === "open");
}

export function regionMeshComplete(roads: ReadonlySet<string>, region: Pick<RegionDef, "cityIds">): boolean {
  const ids = region.cityIds;
  if (ids.length < 2) return false;
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const left = ids[i];
      const right = ids[j];
      if (!left || !right || !roads.has(roadKey(left, right))) return false;
    }
  }
  return true;
}

export function refreshCompletions(save: GameSave, world: BuiltWorld): string[] {
  const roads = new Set(save.roads);
  const newly: string[] = [];
  for (const region of world.regions) {
    const state = save.regions[region.id];
    if (!state || state.status !== "open" || state.completed) continue;
    if (!regionMeshComplete(roads, region)) continue;
    state.completed = true;
    save.keys += COMPLETION_KEYS;
    save.stats.regionsDone += 1;
    newly.push(region.id);
  }
  return newly;
}

export interface KeyClearResult {
  ok: boolean;
  keys: number;
  minKeys: number;
  opened: number;
  stuck: string;
  questKeys: number;
}

export interface CarelessStall {
  stalled: boolean;
  burst: number;
  keys: number;
  blocked: string;
  cost: number;
  recovered: boolean;
}

export function unfinishedOpen(save: GameSave, world: BuiltWorld, continent: ContinentId): number {
  let count = 0;
  for (const region of world.regions) {
    if (region.continent !== continent) continue;
    const state = save.regions[region.id];
    if (state?.status === "open" && !state.completed) count += 1;
  }
  return count;
}

function failClear(keys: number, minKeys: number, opened: number, stuck: string, questKeys: number): KeyClearResult {
  return { ok: false, keys, minKeys, opened, stuck, questKeys };
}

/** Greedy clear: finish an open region before buying the next. Ireland stays free. */
export function simulateKeyClear(world: BuiltWorld): KeyClearResult {
  let keys = START_KEYS;
  let minKeys = keys;
  let questLeft = MAX_QUEST_KEYS;
  let questKeys = 0;
  const open = new Set<string>([START_NA]);
  const done = new Set<string>();
  const regions = world.regions;
  const byId = world.regionById;

  function note(): void {
    minKeys = Math.min(minKeys, keys);
  }

  function completeOpen(): void {
    for (const id of open) {
      if (done.has(id)) continue;
      done.add(id);
      keys += COMPLETION_KEYS;
      note();
    }
  }

  function openNext(continent: "na" | "eu"): boolean {
    completeOpen();
    for (;;) {
      const options = regions.filter((region) => {
        if (region.continent !== continent || open.has(region.id)) return false;
        if (!region.neighbors.some((id) => open.has(id))) return false;
        return keyPrice(region.keyCost, 0) <= keys;
      });
      if (options.length > 0) {
        options.sort((a, b) => a.keyCost - b.keyCost || a.id.localeCompare(b.id));
        const pick = options[0];
        if (!pick) return false;
        keys -= keyPrice(pick.keyCost, 0);
        note();
        open.add(pick.id);
        return true;
      }
      const blocked = regions.filter(
        (region) => region.continent === continent && !open.has(region.id) && region.neighbors.some((id) => open.has(id)),
      );
      if (blocked.length === 0 || questLeft <= 0) return false;
      const cheapest = Math.min(...blocked.map((region) => keyPrice(region.keyCost, 0)));
      if (cheapest > keys + questLeft) return false;
      const take = Math.min(questLeft, Math.max(1, cheapest - keys));
      keys += take;
      questLeft -= take;
      questKeys += take;
      note();
    }
  }

  const naCount = regions.filter((region) => region.continent === "na").length;
  let guard = 0;
  while (open.size < naCount) {
    if (!openNext("na")) {
      const blocked = regions.filter(
        (region) => region.continent === "na" && !open.has(region.id) && region.neighbors.some((id) => open.has(id)),
      );
      const detail = blocked.map((region) => `${region.id}:${region.keyCost}`).join(", ") || "kein Nachbar";
      return failClear(keys, minKeys, open.size, `Nordamerika ${detail}`, questKeys);
    }
    guard += 1;
    if (guard > 400) return failClear(keys, minKeys, open.size, "Solver hängt", questKeys);
  }

  const ireland = byId.get(START_EU);
  if (!ireland) return failClear(keys, minKeys, open.size, "Irland fehlt", questKeys);
  open.add(START_EU);
  const total = regions.length;
  while (open.size < total) {
    if (!openNext("eu")) {
      const blocked = regions.filter(
        (region) => region.continent === "eu" && !open.has(region.id) && region.neighbors.some((id) => open.has(id)),
      );
      const detail = blocked.map((region) => `${region.id}:${region.keyCost}`).join(", ") || "kein Nachbar";
      return failClear(keys, minKeys, open.size, `Europa ${detail}`, questKeys);
    }
    guard += 1;
    if (guard > 400) return failClear(keys, minKeys, open.size, "Solver hängt", questKeys);
  }
  completeOpen();
  return { ok: open.size === total && done.size === total, keys, minKeys, opened: open.size, stuck: "", questKeys };
}

/**
 * After a short careful start, keep buying neighbors without finishing their meshes.
 * That path must run out of keys. Finishing the open meshes, plus the quest-key cap, must still afford another region.
 */
export function simulateCarelessStall(world: BuiltWorld): CarelessStall {
  let keys = START_KEYS;
  const open = new Set<string>([START_NA]);
  const done = new Set<string>();
  const naCount = world.regions.filter((region) => region.continent === "na").length;

  function completeOpen(): void {
    for (const id of open) {
      if (done.has(id)) continue;
      done.add(id);
      keys += COMPLETION_KEYS;
    }
  }

  function affordable(unfinished: number) {
    return world.regions.filter((region) => {
      if (region.continent !== "na" || open.has(region.id)) return false;
      if (!region.neighbors.some((id) => open.has(id))) return false;
      return keyPrice(region.keyCost, unfinished) <= keys;
    });
  }

  while (open.size < 8 && open.size < naCount) {
    completeOpen();
    const options = affordable(0);
    if (options.length === 0) {
      return { stalled: false, burst: 0, keys, blocked: "früher Stillstand", cost: 0, recovered: false };
    }
    options.sort((a, b) => a.keyCost - b.keyCost || a.id.localeCompare(b.id));
    const pick = options[0];
    if (!pick) break;
    keys -= keyPrice(pick.keyCost, 0);
    open.add(pick.id);
  }

  let burst = 0;
  let blocked = "";
  let cost = 0;
  for (;;) {
    const unfinished = [...open].filter((id) => !done.has(id)).length;
    const options = affordable(unfinished);
    if (options.length === 0) {
      const waiting = world.regions.filter(
        (region) => region.continent === "na" && !open.has(region.id) && region.neighbors.some((id) => open.has(id)),
      );
      waiting.sort((a, b) => keyPrice(a.keyCost, unfinished) - keyPrice(b.keyCost, unfinished) || a.id.localeCompare(b.id));
      const next = waiting[0];
      blocked = next?.id ?? "kein Nachbar";
      cost = next ? keyPrice(next.keyCost, unfinished) : 0;
      break;
    }
    options.sort((a, b) => keyPrice(a.keyCost, unfinished) - keyPrice(b.keyCost, unfinished) || a.id.localeCompare(b.id));
    const pick = options[0];
    if (!pick) break;
    keys -= keyPrice(pick.keyCost, unfinished);
    open.add(pick.id);
    burst += 1;
    if (open.size >= naCount) {
      return { stalled: false, burst, keys, blocked: "", cost: 0, recovered: false };
    }
  }

  const pending = [...open].filter((id) => !done.has(id)).length;
  const pool = keys + pending * COMPLETION_KEYS + MAX_QUEST_KEYS;
  const next = world.regions.find(
    (region) => region.continent === "na" && !open.has(region.id) && region.neighbors.some((id) => open.has(id)),
  );
  const recovered = next !== undefined && keyPrice(next.keyCost, 0) <= pool;
  return { stalled: open.size < naCount && burst > 0, burst, keys, blocked, cost, recovered };
}

export function roadsOnContinent(save: GameSave, world: BuiltWorld, continent: ContinentId): number {
  let count = 0;
  for (const road of save.roads) {
    const [a] = splitRoad(road);
    const city = world.citiesById.get(a);
    if (!city) continue;
    const region = world.regionById.get(city.regionId);
    if (region?.continent === continent) count += 1;
  }
  return count;
}

export function connectedCityIds(roads: readonly string[]): Set<string> {
  const ids = new Set<string>();
  for (const road of roads) {
    const [a, b] = splitRoad(road);
    ids.add(a);
    ids.add(b);
  }
  return ids;
}
