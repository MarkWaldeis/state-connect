import type { ContinentId, GameSave } from "../core/types";
import { hashString } from "../core/rng";
import { CAR_CAP } from "../data/balance";
import type { BuiltWorld } from "../data/world";
import { cityProfit, passivePerSecond, speedPx, vehicleCount, xpMul } from "./economy";
import { addQuestProgress } from "./quests";

export interface LiveCar {
  homeId: string;
  fromId: string;
  toId: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  hue: number;
  truck: boolean;
}

export interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  continent: ContinentId;
}

export interface SimResult {
  earned: number;
  arrivals: number;
}

function makeCar(world: BuiltWorld, homeId: string, fromId: string, toId: string, t: number): LiveCar | null {
  const from = world.citiesById.get(fromId);
  const to = world.citiesById.get(toId);
  if (!from || !to) return null;
  const hue = hashString(homeId) % 360;
  return {
    homeId,
    fromId,
    toId,
    x0: from.x,
    y0: from.y,
    x1: to.x,
    y1: to.y,
    t,
    hue,
    truck: hashString(homeId) % 2 === 0,
  };
}

function pickNext(links: Map<string, string[]>, fromId: string, avoid: string): string | null {
  const nexts = links.get(fromId);
  if (!nexts || nexts.length === 0) return null;
  let choice = nexts[Math.floor(Math.random() * nexts.length)] ?? null;
  if (choice === avoid && nexts.length > 1) {
    choice = nexts.find((id) => id !== avoid) ?? choice;
  }
  return choice;
}

export function stepSim(
  world: BuiltWorld,
  save: GameSave,
  cars: LiveCar[],
  floaters: Floater[],
  links: Map<string, string[]>,
  dt: number,
  now: number,
  lastFloat: Map<string, number>,
): SimResult {
  let earned = 0;
  let arrivals = 0;
  const speed = speedPx(save);
  const xpGain = 1.15 * xpMul(save);

  for (let i = floaters.length - 1; i >= 0; i -= 1) {
    const floater = floaters[i];
    if (!floater) continue;
    floater.life -= dt;
    if (floater.life <= 0) floaters.splice(i, 1);
  }

  for (let i = cars.length - 1; i >= 0; i -= 1) {
    const car = cars[i];
    if (!car) continue;
    const home = world.citiesById.get(car.homeId);
    const homeRegion = home ? world.regionById.get(home.regionId) : undefined;
    const linked = links.get(car.fromId)?.includes(car.toId) ?? false;
    if (!home || !homeRegion || save.regions[homeRegion.id]?.status !== "open" || !linked) {
      cars.splice(i, 1);
      continue;
    }
    const dist = Math.max(12, Math.hypot(car.x1 - car.x0, car.y1 - car.y0));
    car.t += (speed * dt) / dist;
    if (car.t < 1) continue;
    const dest = world.citiesById.get(car.toId);
    const profit = cityProfit(save.cityLevels[car.toId] ?? 0, save);
    save.coins += profit;
    save.xp += xpGain;
    save.stats.coinsEarned += profit;
    earned += profit;
    arrivals += 1;
    addQuestProgress(save, "earn", profit);
    const last = lastFloat.get(car.toId) ?? 0;
    const destRegion = dest ? world.regionById.get(dest.regionId) : undefined;
    if (dest && destRegion && now - last > 380 && floaters.length < 48) {
      lastFloat.set(car.toId, now);
      floaters.push({
        x: dest.x,
        y: dest.y - 16,
        text: `+${profit}`,
        life: 0.9,
        max: 0.9,
        continent: destRegion.continent,
      });
    }
    const nextId = pickNext(links, car.toId, car.fromId);
    if (!nextId) {
      cars.splice(i, 1);
      continue;
    }
    const spawned = makeCar(world, car.homeId, car.toId, nextId, 0);
    if (!spawned) {
      cars.splice(i, 1);
      continue;
    }
    cars[i] = spawned;
  }

  const byHome = new Map<string, number>();
  for (const car of cars) byHome.set(car.homeId, (byHome.get(car.homeId) ?? 0) + 1);

  const toll = passivePerSecond(save, save.roads.length);
  for (const city of world.cities) {
    const region = world.regionById.get(city.regionId);
    if (!region || save.regions[region.id]?.status !== "open") continue;
    const neighbors = links.get(city.id);
    if (!neighbors || neighbors.length === 0) continue;
    const want = vehicleCount(save.cityLevels[city.id] ?? 0);
    let have = byHome.get(city.id) ?? 0;
    while (have < want && cars.length < CAR_CAP) {
      const dest = neighbors[have % neighbors.length];
      if (!dest) break;
      const car = makeCar(world, city.id, city.id, dest, (have * 0.31) % 1);
      if (!car) break;
      cars.push(car);
      have += 1;
    }
  }

  if (toll > 0) {
    const gain = toll * dt;
    save.coins += gain;
    save.stats.coinsEarned += gain;
    earned += gain;
    addQuestProgress(save, "earn", gain);
  }

  return { earned, arrivals };
}
