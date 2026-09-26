import {
  ANCHOR_EDGE_TOLERANCE,
  ANCHOR_SLIVER_SPAN,
  CITY_INSIDE_TOLERANCE,
  CITY_MAX,
  COARSE_HIT_PX,
  COMPLETION_KEYS,
  EUROPE_LEVEL,
  EUROPE_OPEN_REGIONS,
  KEY_PRICE_CAP,
  MAX_QUEST_KEYS,
  MAX_QUEST_TICKETS,
  MAX_ZOOM,
  SHARED_EDGE_GAP,
  SHARED_EDGE_MIN,
  START_COINS,
  START_EU,
  START_KEYS,
  START_NA,
  crossLimit,
  earnableTickets,
  keyPrice,
} from "../src/data/balance";
import { WORLD, pointInRegion, pointInRing } from "../src/data/world";
import {
  cityProfit,
  digSeconds,
  l1Cost,
  linkReason,
  quoteRoad,
  roadCost,
  speedPx,
  upgradeCost,
  vehicleCount,
  xpMul,
  xpNeed,
} from "../src/game/economy";
import { focusZoom, frameBox, minSeparation } from "../src/game/focus";
import { autoMerge } from "../src/game/garage";
import { meshProgress, refreshCompletions, regionMeshComplete, roadKey, simulateCarelessStall, simulateKeyClear } from "../src/game/network";
import { closedRegionHits } from "../src/game/pick";
import { availableQuestKinds, legalRoadCount, makeQuest, upgradeStepsLeft } from "../src/game/quests";
import { newGame } from "../src/game/save";

const na = WORLD.regions.filter((region) => region.continent === "na");
const eu = WORLD.regions.filter((region) => region.continent === "eu");
const mexico = WORLD.regions.filter((region) => region.id.startsWith("mx-"));
const canada = new Set(["na-bc", "na-ab", "na-sk", "na-mb", "na-on", "na-qc", "na-nb", "na-ns", "na-pe", "na-nlfd", "na-yt", "na-nt", "na-nu"]);
const us = na.filter((region) => region.id.startsWith("na-") && !canada.has(region.id));
if (WORLD.cities.length < 300) throw new Error(`Zu wenige Städte: ${WORLD.cities.length}`);
if (na.length < 90) throw new Error(`Nordamerika unvollständig: ${na.length}`);
if (eu.length < 30) throw new Error(`Europa unvollständig: ${eu.length}`);
if (mexico.length !== 32) throw new Error(`Mexiko: ${mexico.length}`);
if (us.length !== 51) throw new Error(`USA+DC: ${us.length}`);

const ringLengths = WORLD.regions.map((region) => region.rings.reduce((sum, ring) => sum + ring.length, 0));
if (ringLengths.every((count) => count === 8)) throw new Error("Gebiete sind noch Achtecke");
if (Math.max(...ringLengths) < 20) throw new Error("Umrisse sind zu grob für eine Landmasse");

function assertNeighbor(a: string, b: string, expected: boolean): void {
  const region = WORLD.regionById.get(a);
  const has = region?.neighbors.includes(b) ?? false;
  if (has !== expected) throw new Error(`${a}–${b} Nachbarschaft ist ${has}, erwartet ${expected}`);
}
assertNeighbor("na-ak", "na-wa", false);
assertNeighbor("na-tn", "na-va", true);
assertNeighbor("eu-no", "eu-fi", true);
assertNeighbor("eu-hu", "eu-ua", true);
assertNeighbor("mx-cmx", "mx-mor", true);
assertNeighbor("na-ca", "na-hi", true);
assertNeighbor("eu-gb", "eu-is", true);
assertNeighbor("mx-chh", "mx-sin", true);
assertNeighbor("mx-zac", "mx-gto", true);
assertNeighbor("na-nt", "na-sk", true);
assertNeighbor("na-on", "na-oh", false);
assertNeighbor("na-il", "na-mi", false);
assertNeighbor("na-mn", "na-mi", false);
assertNeighbor("na-bc", "na-mt", false);

function edgeDistance(point: [number, number], ring: Array<[number, number]>): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    if (!a || !b) continue;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = dx * dx + dy * dy;
    const t = len <= 1e-6 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / len));
    best = Math.min(best, Math.hypot(point[0] - (a[0] + dx * t), point[1] - (a[1] + dy * t)));
  }
  return best;
}

const overlaps: string[] = [];
for (let i = 0; i < WORLD.regions.length; i += 1) {
  for (let j = i + 1; j < WORLD.regions.length; j += 1) {
    const left = WORLD.regions[i];
    const right = WORLD.regions[j];
    if (!left || !right || left.continent !== right.continent) continue;
    let deep = 0;
    for (const ring of left.rings) {
      for (const point of ring) {
        const inside = right.rings.some((other) => pointInRing(point[0], point[1], other));
        if (!inside) continue;
        const gap = Math.min(...right.rings.map((other) => edgeDistance(point, other)));
        if (gap > 10) deep += 1;
      }
    }
    if (deep > 3) overlaps.push(`${left.id}/${right.id}:${deep}`);
  }
}
if (overlaps.length > 0) throw new Error(`Gebiete überlappen: ${overlaps.slice(0, 8).join(", ")}`);

for (const id of ["na-dc", "na-ri", "na-del"]) {
  const region = WORLD.regionById.get(id);
  const cities = WORLD.citiesByRegion.get(id) ?? [];
  if (!region || cities.length < 2) throw new Error(`${id} ohne Städte`);
  const points = [
    ...region.rings.flatMap((ring) => ring.map(([x, y]) => ({ x, y }))),
    ...cities,
  ];
  const box = frameBox(points);
  const separation = minSeparation(cities);
  const zoom = focusZoom(box, separation, 390, 844);
  const screen = separation * zoom;
  if (screen < 68) {
    throw new Error(`${id}: grobe Treffer überlappen (${screen.toFixed(1)} px bei Zoom ${zoom.toFixed(2)})`);
  }
}

const gomez = WORLD.cities.find((city) => city.regionId === "mx-dur" && city.name === "Gómez Palacio");
const lerdo = WORLD.cities.find((city) => city.regionId === "mx-dur" && city.name === "Lerdo");
const durango = WORLD.regionById.get("mx-dur");
const durangoCities = WORLD.citiesByRegion.get("mx-dur") ?? [];
if (!gomez || !lerdo || !durango || durangoCities.length < 3) throw new Error("Durango ohne Gómez Palacio oder Lerdo");
if (!pointInRegion(gomez.x, gomez.y, durango) || !pointInRegion(lerdo.x, lerdo.y, durango)) {
  throw new Error("Gómez Palacio oder Lerdo liegt außerhalb von Durango");
}
for (const other of WORLD.regions) {
  if (other.id === "mx-dur" || other.continent !== "na") continue;
  if (pointInRegion(gomez.x, gomez.y, other) || pointInRegion(lerdo.x, lerdo.y, other)) {
    throw new Error(`Laguna-Stadt liegt in ${other.id}`);
  }
}
const lagunaSep = Math.hypot(gomez.x - lerdo.x, gomez.y - lerdo.y);
const durangoPoints = [
  ...durango.rings.flatMap((ring) => ring.map(([x, y]) => ({ x, y }))),
  ...durangoCities,
];
const durangoZoom = focusZoom(frameBox(durangoPoints), minSeparation(durangoCities), 390, 844);
const lagunaScreen = lagunaSep * durangoZoom;
const lagunaMax = lagunaSep * MAX_ZOOM;
if (lagunaScreen <= COARSE_HIT_PX * 2 || lagunaMax <= COARSE_HIT_PX * 2) {
  throw new Error(
    `Gómez Palacio–Lerdo überlappen grob (${lagunaScreen.toFixed(1)} px im Rahmen, ${lagunaMax.toFixed(1)} px bei Maximalzoom)`,
  );
}

const ejected: string[] = [];
for (const city of WORLD.cities) {
  const region = WORLD.regionById.get(city.regionId);
  if (!region) continue;
  if (pointInRegion(city.x, city.y, region)) continue;
  const gap = Math.min(...region.rings.map((ring) => edgeDistance([city.x, city.y], ring)));
  if (gap > CITY_INSIDE_TOLERANCE) ejected.push(`${city.name}@${city.regionId}:${gap.toFixed(1)}`);
}
if (ejected.length > 0) throw new Error(`Städte außerhalb ihres Gebiets: ${ejected.slice(0, 8).join(", ")}`);

const sitka = WORLD.cities.find((city) => city.name === "Sitka");
const alaska = WORLD.regionById.get("na-ak");
if (!sitka || !alaska || !pointInRegion(sitka.x, sitka.y, alaska)) throw new Error("Sitka liegt nicht auf Alaska");
const hawaii = WORLD.regionById.get("na-hi");
for (const name of ["Honolulu", "Kailua"]) {
  const city = WORLD.cities.find((item) => item.regionId === "na-hi" && item.name === name);
  if (!city || !hawaii || !pointInRegion(city.x, city.y, hawaii)) throw new Error(`${name} liegt nicht auf Hawaii`);
}

const missingLinks: string[] = [];
for (const region of WORLD.regions) {
  for (const next of region.neighbors) {
    if (region.id > next) continue;
    const other = WORLD.regionById.get(next);
    if (!other) continue;
    const limit = crossLimit(region.id, next);
    if (!Number.isFinite(limit)) continue;
    let best = Number.POSITIVE_INFINITY;
    for (const left of region.cityIds) {
      for (const right of other.cityIds) {
        const a = WORLD.citiesById.get(left);
        const b = WORLD.citiesById.get(right);
        if (!a || !b) continue;
        best = Math.min(best, Math.hypot(a.x - b.x, a.y - b.y));
      }
    }
    if (best > limit) missingLinks.push(`${region.id}–${next} ${best.toFixed(1)}>${limit}`);
  }
}
if (missingLinks.length > 0) throw new Error(`Nachbar ohne Straße: ${missingLinks.slice(0, 6).join(", ")}`);
if (crossLimit("na-tn", "na-va") !== 155) throw new Error("Normale Grenze hat kein 155-Limit");

function continentFitZoom(continent: "na" | "eu", viewW: number, viewH: number): number {
  const regions = WORLD.regions.filter((region) => region.continent === continent);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const region of regions) {
    minX = Math.min(minX, region.frameX - region.r);
    maxX = Math.max(maxX, region.frameX + region.r);
    minY = Math.min(minY, region.frameY - region.r);
    maxY = Math.max(maxY, region.frameY + region.r);
  }
  const pad = 80;
  return Math.min((viewW - pad) / Math.max(1, maxX - minX), (viewH - pad) / Math.max(1, maxY - minY));
}

const phoneZoom = continentFitZoom("na", 390, 844);
const district = WORLD.regionById.get("na-dc");
const maryland = WORLD.regionById.get("na-md");
const delaware = WORLD.regionById.get("na-del");
if (!district || !maryland || !delaware) throw new Error("Nordosten unvollständig");
const cluster = closedRegionHits(
  WORLD.regions,
  (district.x + maryland.x + delaware.x) / 3,
  (district.y + maryland.y + delaware.y) / 3,
  phoneZoom,
  "na",
  () => true,
);
if (cluster.length < 3 || !cluster.includes("na-dc") || !cluster.includes("na-md") || !cluster.includes("na-del")) {
  throw new Error(`Nordosten wird nicht aufgelöst: ${cluster.join(",")}`);
}
const texas = WORLD.regionById.get("na-tx");
const texasCity = texas
  ? WORLD.cities
      .filter((city) => city.regionId === "na-tx" && pointInRegion(city.x, city.y, texas))
      .sort((a, b) => Math.hypot(a.x - texas.x, a.y - texas.y) - Math.hypot(b.x - texas.x, b.y - texas.y))[0]
  : undefined;
if (!texas || !texasCity) throw new Error("Texas ohne innere Stadt");
const texasHits = closedRegionHits(WORLD.regions, texasCity.x, texasCity.y, phoneZoom, "na", () => true);
if (texasHits.length !== 1 || texasHits[0] !== "na-tx") {
  throw new Error(`Texas-Treffer nicht eindeutig: ${texasHits.join(",")}`);
}

function shorterSpan(region: (typeof WORLD.regions)[number]): number {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const ring of region.rings) {
    for (const point of ring) {
      minX = Math.min(minX, point[0]);
      minY = Math.min(minY, point[1]);
      maxX = Math.max(maxX, point[0]);
      maxY = Math.max(maxY, point[1]);
    }
  }
  if (!Number.isFinite(minX)) return 0;
  return Math.min(maxX - minX, maxY - minY);
}

const strayAnchors: string[] = [];
for (const region of WORLD.regions) {
  if (pointInRegion(region.x, region.y, region)) continue;
  const gap = Math.min(...region.rings.map((ring) => edgeDistance([region.x, region.y], ring)));
  if (shorterSpan(region) < ANCHOR_SLIVER_SPAN && gap <= ANCHOR_EDGE_TOLERANCE) continue;
  strayAnchors.push(`${region.id}:${gap.toFixed(2)}`);
}
if (strayAnchors.length > 0) throw new Error(`Namensanker außerhalb: ${strayAnchors.join(", ")}`);
for (const id of ["na-yt", "na-nt", "na-nu", "eu-no", "eu-se"]) {
  const region = WORLD.regionById.get(id);
  if (!region || !pointInRegion(region.x, region.y, region)) throw new Error(`${id} Anker liegt nicht im eigenen Umriss`);
  if (shorterSpan(region) < ANCHOR_SLIVER_SPAN) throw new Error(`${id} ist kein schmaler Streifen`);
}

function assertAnchorHit(viewW: number, viewH: number, continent: "na" | "eu"): void {
  const zoom = continentFitZoom(continent, viewW, viewH);
  for (const region of WORLD.regions) {
    if (region.continent !== continent) continue;
    const hits = closedRegionHits(WORLD.regions, region.x, region.y, zoom, continent, () => true);
    if (!hits.includes(region.id)) {
      throw new Error(`${region.id} bei ${viewW}×${viewH} öffnet ${hits.join(",") || "nichts"}`);
    }
  }
}
assertAnchorHit(1280, 800, "na");
assertAnchorHit(390, 844, "na");
assertAnchorHit(1280, 800, "eu");
assertAnchorHit(390, 844, "eu");

function sampleRing(ring: Array<[number, number]>, step: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < ring.length; i += 1) {
    const start = ring[i];
    const end = ring[(i + 1) % ring.length];
    if (!start || !end) continue;
    const len = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const pieces = Math.max(1, Math.ceil(len / step));
    for (let piece = 0; piece < pieces; piece += 1) {
      const t = piece / pieces;
      out.push([start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t]);
    }
  }
  return out;
}

function ringBounds(region: (typeof WORLD.regions)[number]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const ring of region.rings) {
    for (const point of ring) {
      minX = Math.min(minX, point[0]);
      minY = Math.min(minY, point[1]);
      maxX = Math.max(maxX, point[0]);
      maxY = Math.max(maxY, point[1]);
    }
  }
  return { minX, minY, maxX, maxY };
}

/** Longest contiguous stretch of A's outline within SHARED_EDGE_GAP of B. */
function sharedRun(aId: string, bId: string): number {
  const left = WORLD.regionById.get(aId);
  const right = WORLD.regionById.get(bId);
  if (!left || !right) return 0;
  const boxA = ringBounds(left);
  const boxB = ringBounds(right);
  if (
    boxA.maxX < boxB.minX - SHARED_EDGE_GAP ||
    boxB.maxX < boxA.minX - SHARED_EDGE_GAP ||
    boxA.maxY < boxB.minY - SHARED_EDGE_GAP ||
    boxB.maxY < boxA.minY - SHARED_EDGE_GAP
  ) {
    return 0;
  }
  let longest = 0;
  for (const ring of left.rings) {
    const samples = sampleRing(ring, SHARED_EDGE_GAP);
    if (samples.length === 0) continue;
    const close = samples.map((point) => Math.min(...right.rings.map((other) => edgeDistance(point, other))) <= SHARED_EDGE_GAP);
    const openAt = close.findIndex((flag) => !flag);
    if (openAt < 0) {
      let perimeter = 0;
      for (let i = 0; i < samples.length; i += 1) {
        const current = samples[i];
        const next = samples[(i + 1) % samples.length];
        if (current && next) perimeter += Math.hypot(next[0] - current[0], next[1] - current[1]);
      }
      longest = Math.max(longest, perimeter);
      continue;
    }
    let run = 0;
    for (let step = 0; step < close.length; step += 1) {
      const index = (openAt + step) % close.length;
      if (!close[index]) {
        longest = Math.max(longest, run);
        run = 0;
        continue;
      }
      const current = samples[index];
      const next = samples[(index + 1) % samples.length];
      if (!current || !next) continue;
      run += Math.hypot(next[0] - current[0], next[1] - current[1]);
    }
    longest = Math.max(longest, run);
  }
  return longest;
}

function borderRun(aId: string, bId: string): number {
  return Math.max(sharedRun(aId, bId), sharedRun(bId, aId));
}

const missingEdges: string[] = [];
for (let i = 0; i < WORLD.regions.length; i += 1) {
  for (let j = i + 1; j < WORLD.regions.length; j += 1) {
    const left = WORLD.regions[i];
    const right = WORLD.regions[j];
    if (!left || !right || left.continent !== right.continent) continue;
    if (left.neighbors.includes(right.id)) continue;
    const run = borderRun(left.id, right.id);
    if (run >= SHARED_EDGE_MIN) missingEdges.push(`${left.id}–${right.id}:${run.toFixed(1)}`);
  }
}
if (missingEdges.length > 0) throw new Error(`Gemeinsame Kante ohne Nachbarschaft: ${missingEdges.join(", ")}`);
if (borderRun("mx-chh", "mx-sin") < SHARED_EDGE_MIN) {
  throw new Error(`Chihuahua–Sinaloa wird nicht als Kante gemessen (${borderRun("mx-chh", "mx-sin").toFixed(1)})`);
}
if (borderRun("na-nt", "na-sk") < SHARED_EDGE_MIN) {
  throw new Error(`Nordwest-Territorien–Saskatchewan wird nicht als Kante gemessen`);
}
for (const [a, b] of [
  ["na-on", "na-oh"],
  ["na-il", "na-mi"],
  ["na-mn", "na-mi"],
  ["na-bc", "na-mt"],
] as const) {
  const run = borderRun(a, b);
  if (run >= SHARED_EDGE_MIN) throw new Error(`${a}–${b} gilt fälschlich als lange Kante (${run.toFixed(1)})`);
}

for (const region of WORLD.regions) {
  if (region.keyCost > 4) throw new Error(`${region.id} kostet ${region.keyCost} Schlüssel`);
  if (keyPrice(region.keyCost, 40) > KEY_PRICE_CAP) throw new Error(`${region.id} überschreitet die Schlüsseldecke`);
}

const save = newGame(WORLD);
const wa = WORLD.cities.filter((city) => city.regionId === "na-wa");
const seattle = wa.find((city) => city.name === "Seattle");
const spokane = wa.find((city) => city.name === "Spokane");
if (!seattle || !spokane) throw new Error("Washington ohne Seattle oder Spokane");
const tacoma = wa.find((city) => city.name === "Tacoma");
const olympia = wa.find((city) => city.name === "Olympia");
if (!tacoma || !olympia) throw new Error("Washington ohne Tacoma oder Olympia");
const startPairs = [
  Math.hypot(seattle.x - tacoma.x, seattle.y - tacoma.y),
  Math.hypot(seattle.x - olympia.x, seattle.y - olympia.y),
  Math.hypot(tacoma.x - olympia.x, tacoma.y - olympia.y),
];
const startGap = Math.min(...startPairs) * save.camera.na.zoom;
if (save.camera.na.zoom < 0.85 || startGap < 44) {
  throw new Error(`Startzoom versteckt Tacoma/Olympia (${startGap.toFixed(1)} px bei ${save.camera.na.zoom.toFixed(2)})`);
}
const dist = Math.hypot(seattle.x - spokane.x, seattle.y - spokane.y);
const cost = roadCost(dist, 0, save);
if (cost > START_COINS) throw new Error(`Erste Straße zu teuer: ${cost} > ${START_COINS} (Distanz ${dist.toFixed(1)})`);

const bins: Record<string, number> = { "1": 3, "2": 3 };
const merged = autoMerge(bins);
if (merged !== 2 || bins["1"] || bins["2"] !== 1 || bins["3"] !== 1) {
  throw new Error(`Merge falsch: ${merged} ${JSON.stringify(bins)}`);
}
const cheap = newGame(WORLD);
cheap.bins = { "1": 1 };
const dear = newGame(WORLD);
dear.bins = { "2": 1 };
if (l1Cost(dear) <= l1Cost(cheap)) throw new Error("Wagenpreis steigt nach der Zusammenführung nicht");

const waRegion = WORLD.regionById.get("na-wa");
if (!waRegion) throw new Error("Washington fehlt");
const star = newGame(WORLD);
const hub = waRegion.cityIds[0];
if (!hub) throw new Error("Washington leer");
for (const cityId of waRegion.cityIds.slice(1)) star.roads.push(roadKey(hub, cityId));
if (refreshCompletions(star, WORLD).includes("na-wa")) {
  throw new Error("Ein Stern aus Straßen darf das Gebiet nicht abschließen");
}
const meshSave = newGame(WORLD);
for (let i = 0; i < waRegion.cityIds.length; i += 1) {
  for (let j = i + 1; j < waRegion.cityIds.length; j += 1) {
    const left = waRegion.cityIds[i];
    const right = waRegion.cityIds[j];
    if (left && right) meshSave.roads.push(roadKey(left, right));
  }
}
const done = refreshCompletions(meshSave, WORLD);
if (!done.includes("na-wa") || meshSave.keys !== START_KEYS + COMPLETION_KEYS) {
  throw new Error(`Schlüssel falsch: ${done.join(",")} keys=${meshSave.keys}`);
}
if (!regionMeshComplete(new Set(meshSave.roads), waRegion)) throw new Error("Netz gilt nicht als fertig");

const openAll = newGame(WORLD);
for (const region of WORLD.regions) {
  const state = openAll.regions[region.id];
  if (!state) continue;
  state.status = "open";
  state.openIndex = 0;
}
const miami = WORLD.cities.find((city) => city.regionId === "na-fl" && city.name === "Miami");
const vancouver = WORLD.cities.find((city) => city.regionId === "na-bc" && city.name === "Vancouver");
if (!miami || !vancouver) throw new Error("Miami oder Vancouver fehlt");
const illegal = linkReason(WORLD, seattle.id, miami.id);
if (!illegal || illegal.ok) throw new Error("Seattle–Miami muss abgelehnt werden");
const ferry = linkReason(WORLD, seattle.id, vancouver.id);
if (!ferry || !ferry.ok) throw new Error(`Seattle–Vancouver muss gehen: ${ferry && !ferry.ok ? ferry.reason : "leer"}`);
openAll.coins = 1_000_000_000;
const quoted = quoteRoad(openAll, WORLD, seattle.id, miami.id);
if (!quoted || quoted.ok) throw new Error("Angebot für Seattle–Miami ist fälschlich gültig");

function cityBy(regionId: string, name: string) {
  const city = WORLD.cities.find((item) => item.regionId === regionId && item.name === name);
  if (!city) throw new Error(`${name} fehlt in ${regionId}`);
  return city;
}
const delicias = cityBy("mx-chh", "Delicias");
const mochis = cityBy("mx-sin", "Los Mochis");
const zacatecas = cityBy("mx-zac", "Zacatecas");
const leon = cityBy("mx-gto", "León");
const hayRiver = cityBy("na-nt", "Hay River");
const princeAlbert = cityBy("na-sk", "Prince Albert");
for (const [from, to, label] of [
  [delicias, mochis, "Delicias–Los Mochis"],
  [zacatecas, leon, "Zacatecas–León"],
  [hayRiver, princeAlbert, "Hay River–Prince Albert"],
] as const) {
  const rule = linkReason(WORLD, from.id, to.id);
  const offer = quoteRoad(openAll, WORLD, from.id, to.id);
  if (!rule?.ok || !offer?.ok) {
    throw new Error(`${label} muss legal sein: ${rule && !rule.ok ? rule.reason : offer?.reason ?? "leer"}`);
  }
}

const connected = newGame(WORLD);
for (const region of WORLD.regions) {
  const state = connected.regions[region.id];
  if (state) {
    state.status = "open";
    state.openIndex = 0;
  }
  const first = region.cityIds[0];
  if (!first) continue;
  for (const cityId of region.cityIds.slice(1)) connected.roads.push(roadKey(first, cityId));
}
const kinds = availableQuestKinds(connected, WORLD, 10);
if (kinds.includes("connect")) throw new Error("Auftrag verbindet Städte, obwohl jede schon eine Straße hat");

const capped = newGame(WORLD);
capped.level = 76;
capped.quests = [];
const roadQuest = makeQuest(capped, WORLD, "roads", 0);
const roadsNow = legalRoadCount(capped, WORLD);
if (roadQuest.target > roadsNow || roadQuest.rewardTickets !== 0) {
  throw new Error(`Straßenauftrag ${roadQuest.target} bei ${roadsNow} möglichen, Ticket ${roadQuest.rewardTickets}`);
}
for (const city of WORLD.cities) {
  if (city.regionId !== "na-wa") continue;
  capped.cityLevels[city.id] = CITY_MAX - 1;
}
const stepsLeft = upgradeStepsLeft(capped, WORLD);
const upgradeQuest = makeQuest(capped, WORLD, "upgrade", 0);
if (upgradeQuest.target !== stepsLeft || upgradeQuest.target > 4) {
  throw new Error(`Ausbauauftrag ${upgradeQuest.target}, möglich ${stepsLeft}`);
}
for (const city of WORLD.cities) {
  if (city.regionId === "na-wa") capped.cityLevels[city.id] = CITY_MAX;
}
const blockedKinds = availableQuestKinds(capped, WORLD, 10);
if (blockedKinds.includes("upgrade") || blockedKinds.includes("upgradeFull")) {
  throw new Error(`Ausbau angeboten, obwohl nichts mehr geht: ${blockedKinds.join(",")}`);
}
const meshRoads: string[] = [];
for (let i = 0; i < waRegion.cityIds.length; i += 1) {
  for (let j = i + 1; j < waRegion.cityIds.length; j += 1) {
    const left = waRegion.cityIds[i];
    const right = waRegion.cityIds[j];
    if (left && right) meshRoads.push(roadKey(left, right));
  }
}
capped.roads = meshRoads;
if (availableQuestKinds(capped, WORLD, 10).includes("roads")) throw new Error("Straßenauftrag trotz vollem Netz");
capped.level = 8;
capped.quests = [];
capped.stats.questTicketsEarned = MAX_QUEST_TICKETS;
if (makeQuest(capped, WORLD, "complete", 0).rewardTickets !== 0) throw new Error("Ticket über dem Deckel");
capped.stats.questTicketsEarned = 0;
capped.stats.questKeysEarned = MAX_QUEST_KEYS;
if (makeQuest(capped, WORLD, "complete", 0).rewardKeys !== 0) throw new Error("Auftragsschlüssel über dem Deckel");

const keys = simulateKeyClear(WORLD);
if (!keys.ok) throw new Error(`100 % ist mit Schlüsseln nicht zahlbar: ${keys.stuck} (Stand ${keys.keys}, offen ${keys.opened})`);
if (keys.minKeys < 0) throw new Error(`Sorgfältiger Pfad unter Null: ${keys.minKeys}`);
const careless = simulateCarelessStall(WORLD);
if (!careless.stalled) throw new Error(`Leichtsinniger Pfad läuft nicht fest (${careless.burst} Käufe, ${careless.keys} Schlüssel)`);
if (!careless.recovered) {
  throw new Error(`Leichtsinniger Pfad ist dauerhaft gesperrt bei ${careless.blocked} für ${careless.cost}`);
}

let digOnly = 0;
for (const region of WORLD.regions) {
  if (region.id === START_NA || region.id === START_EU) continue;
  digOnly += digSeconds(region.tier, save);
}
// Raw serial excavator sum (Washington and Ireland excluded), not a dig-free coin floor.
if (digOnly < 8 * 3600) throw new Error(`Summe der Baggerzeiten zu kurz: ${(digOnly / 3600).toFixed(2)} h`);

const ticketBudget = earnableTickets();
if (ticketBudget !== 9) throw new Error(`Verdienbare Tickets sind ${ticketBudget}, der spielbare Pfad rechnet mit 9`);

const paybackSec = 10 * 60;
const noUpgrade = simulateClear({ name: "no-upgrade", paybackSec: 0, garage: false, digSkips: 10_000, maxCityLevel: 0 });
const upgradeOnce = simulateClear({ name: "upgrade-once", paybackSec, garage: false, digSkips: 10_000, maxCityLevel: 1 });
const level6 = simulateClear({ name: "level-6", paybackSec, garage: false, digSkips: 10_000, maxCityLevel: CITY_MAX });
const playable = simulateClear({
  name: "tickets",
  paybackSec,
  garage: true,
  digSkips: ticketBudget,
  maxCityLevel: CITY_MAX,
});
if (playable.maxed !== WORLD.cities.length) {
  throw new Error(`Spielbarer Pfad baut nicht jede Stadt voll aus: ${playable.maxed}/${WORLD.cities.length}`);
}
if (playable.seconds < 10 * 3600) {
  const split = hourSplit(playable);
  throw new Error(
    `Lauf mit ${ticketBudget} Tickets und vollem Ausbau zu kurz: ${split.totalHours} h (Bagger ${split.digHours} h, Münzen ${split.coinHours} h)`,
  );
}

const mesh = meshProgress(save, WORLD, "na");
if (mesh.total < 100) throw new Error(`Zu wenige Innenverbindungen: ${mesh.total}`);
console.log(
  JSON.stringify(
    {
      regions: WORLD.regions.length,
      cities: WORLD.cities.length,
      na: na.length,
      eu: eu.length,
      mexico: mexico.length,
      us: us.length,
      firstRoad: cost,
      naPairs: mesh.total,
      euPairs: meshProgress(save, WORLD, "eu").total,
      digHours: Number((digOnly / 3600).toFixed(2)),
      ticketBudget,
      noUpgrade: hourSplit(noUpgrade),
      upgradeOnce: hourSplit(upgradeOnce),
      level6: hourSplit(level6),
      playable: hourSplit(playable),
      keysLeft: keys.keys,
      keysMin: keys.minKeys,
      questKeysUsed: keys.questKeys,
      carelessBurst: careless.burst,
      carelessKeys: careless.keys,
      carelessBlocked: careless.blocked,
      carelessCost: careless.cost,
      europeLevel: EUROPE_LEVEL,
      europeRegions: EUROPE_OPEN_REGIONS,
    },
    null,
    2,
  ),
);

interface ClearPolicy {
  name: string;
  paybackSec: number;
  garage: boolean;
  digSkips: number;
  maxCityLevel: number;
}

interface ClearRun {
  seconds: number;
  coinWait: number;
  digWait: number;
  xpWait: number;
  maxed: number;
}

function hourSplit(run: ClearRun): { totalHours: number; digHours: number; coinHours: number; xpHours: number } {
  return {
    totalHours: Number((run.seconds / 3600).toFixed(2)),
    digHours: Number((run.digWait / 3600).toFixed(2)),
    coinHours: Number((run.coinWait / 3600).toFixed(2)),
    xpHours: Number((run.xpWait / 3600).toFixed(2)),
  };
}

function simulateClear(policy: ClearPolicy): ClearRun {
  let time = 0;
  let coinWait = 0;
  let xpWait = 0;
  let digWait = 0;
  let coins = START_COINS;
  let xp = 0;
  let level = 1;
  let carTier = 1;
  const economy = newGame(WORLD);
  const open = new Set<string>([START_NA]);
  const rank = new Map<string, number>([[START_NA, 0]]);
  const links = new Map<string, string[]>();
  const levelOf = new Map<string, number>();
  const built = new Set<string>();

  function setTier(tier: number): void {
    carTier = tier;
    economy.bins = { [String(tier)]: 1 };
  }
  setTier(1);

  function grow(): void {
    while (xp >= xpNeed(level) && level < 160) {
      xp -= xpNeed(level);
      level += 1;
    }
  }

  function regionFlow(regionId: string): { coins: number; arrivals: number } {
    const region = WORLD.regionById.get(regionId);
    if (!region) return { coins: 0, arrivals: 0 };
    const speed = speedPx(economy);
    let coinsPer = 0;
    let arrivals = 0;
    for (const id of region.cityIds) {
      const neighbors = links.get(id);
      if (!neighbors || neighbors.length === 0) continue;
      const cars = vehicleCount(levelOf.get(id) ?? 0);
      let distSum = 0;
      let paySum = 0;
      for (const next of neighbors) {
        const from = WORLD.citiesById.get(id);
        const to = WORLD.citiesById.get(next);
        if (!from || !to) continue;
        distSum += Math.max(12, Math.hypot(from.x - to.x, from.y - to.y));
        paySum += cityProfit(levelOf.get(next) ?? 0, economy);
      }
      const trip = distSum / neighbors.length / speed;
      arrivals += cars / trip;
      coinsPer += (cars * (paySum / neighbors.length)) / trip;
    }
    return { coins: coinsPer, arrivals };
  }

  function totals(): { coins: number; xp: number } {
    let coinsPer = 0;
    let arrivals = 0;
    for (const id of open) {
      const flow = regionFlow(id);
      coinsPer += flow.coins;
      arrivals += flow.arrivals;
    }
    return { coins: coinsPer, xp: arrivals * 1.15 * xpMul(economy) };
  }

  function advance(seconds: number, bucket: "coin" | "xp" | "dig"): void {
    const rate = totals();
    time += seconds;
    if (bucket === "coin") coinWait += seconds;
    if (bucket === "xp") xpWait += seconds;
    if (bucket === "dig") digWait += seconds;
    coins += rate.coins * seconds;
    xp += rate.xp * seconds;
    grow();
    if (time > 500 * 3600) throw new Error(`${policy.name} hängt über 500 Stunden`);
  }

  function afford(cost: number): void {
    let spins = 0;
    while (coins < cost) {
      const earning = totals().coins;
      if (earning < 0.01) throw new Error(`${policy.name} verdient nichts`);
      advance((cost - coins) / earning + 0.05, "coin");
      spins += 1;
      if (spins > 8) throw new Error(`${policy.name} zahlt ${cost} nicht`);
    }
    coins -= cost;
  }

  function garageStepCost(fromLevel: number): number {
    setTier(fromLevel);
    return 2 * 3 ** (fromLevel - 1) * l1Cost(economy);
  }

  function invest(): void {
    if (policy.paybackSec <= 0) return;
    for (let step = 0; step < 4000; step += 1) {
      const now = totals();
      let best: { kind: "city"; id: string; cost: number; payback: number } | { kind: "garage"; cost: number; payback: number } | null = null;
      for (const regionId of open) {
        const region = WORLD.regionById.get(regionId);
        if (!region) continue;
        const linked = region.cityIds.some((id) => (links.get(id)?.length ?? 0) > 0);
        if (!linked) continue;
        for (const id of region.cityIds) {
          const current = levelOf.get(id) ?? 0;
          if (current >= Math.min(CITY_MAX, policy.maxCityLevel)) continue;
          const cost = upgradeCost(current, region.tier, rank.get(regionId) ?? 0);
          if (!Number.isFinite(cost)) continue;
          const before = regionFlow(regionId).coins;
          levelOf.set(id, current + 1);
          const after = regionFlow(regionId).coins;
          levelOf.set(id, current);
          const delta = after - before;
          if (delta <= 0.01) continue;
          const payback = cost / delta;
          if (payback > policy.paybackSec) continue;
          if (!best || payback < best.payback) best = { kind: "city", id, cost, payback };
        }
      }
      if (policy.garage && carTier < 24) {
        const cost = garageStepCost(carTier);
        const before = now.coins;
        setTier(carTier + 1);
        const after = totals().coins;
        setTier(carTier - 1);
        const delta = after - before;
        if (delta > 0.01) {
          const payback = cost / delta;
          if (payback <= policy.paybackSec && (!best || payback < best.payback)) best = { kind: "garage", cost, payback };
        }
      }
      if (!best) return;
      afford(best.cost);
      if (best.kind === "garage") setTier(carTier + 1);
      else levelOf.set(best.id, (levelOf.get(best.id) ?? 0) + 1);
    }
    throw new Error(`${policy.name} investiert endlos`);
  }

  function buyMesh(regionId: string): void {
    const region = WORLD.regionById.get(regionId);
    if (!region) throw new Error(regionId);
    const index = rank.get(regionId) ?? 0;
    const pending: Array<{ a: string; b: string; cost: number }> = [];
    for (let i = 0; i < region.cityIds.length; i += 1) {
      for (let j = i + 1; j < region.cityIds.length; j += 1) {
        const left = region.cityIds[i];
        const right = region.cityIds[j];
        if (!left || !right) continue;
        if (built.has(roadKey(left, right))) continue;
        const a = WORLD.citiesById.get(left);
        const b = WORLD.citiesById.get(right);
        if (!a || !b) continue;
        pending.push({ a: left, b: right, cost: roadCost(Math.hypot(a.x - b.x, a.y - b.y), index, economy) });
      }
    }
    pending.sort((a, b) => a.cost - b.cost);
    for (const road of pending) {
      invest();
      afford(road.cost);
      const left = links.get(road.a) ?? [];
      left.push(road.b);
      links.set(road.a, left);
      const right = links.get(road.b) ?? [];
      right.push(road.a);
      links.set(road.b, right);
      built.add(roadKey(road.a, road.b));
      invest();
    }
  }

  function orderFrom(start: string, continent: "na" | "eu"): string[] {
    const tier = new Map<string, number>([[start, 0]]);
    const queue = [start];
    for (let i = 0; i < queue.length; i += 1) {
      const current = queue[i];
      const region = current ? WORLD.regionById.get(current) : undefined;
      if (!region) continue;
      for (const next of region.neighbors) {
        const neighbor = WORLD.regionById.get(next);
        if (!neighbor || neighbor.continent !== continent || tier.has(next)) continue;
        tier.set(next, (tier.get(current ?? "") ?? 0) + 1);
        queue.push(next);
      }
    }
    return [...tier.entries()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).map(([id]) => id);
  }

  function waitLevel(need: number, label: string): void {
    let spins = 0;
    while (level < need) {
      const earning = Math.max(1e-6, totals().xp);
      advance(Math.max(0.05, (xpNeed(level) - xp) / earning), "xp");
      spins += 1;
      if (spins > 80) throw new Error(`${policy.name} erreicht Stufe ${need} für ${label} nicht`);
    }
  }

  const planned: Array<{ id: string; seconds: number }> = [];
  for (const id of [...orderFrom(START_NA, "na"), ...orderFrom(START_EU, "eu")]) {
    if (id === START_NA || id === START_EU) continue;
    const region = WORLD.regionById.get(id);
    if (!region) continue;
    planned.push({ id, seconds: digSeconds(region.tier, economy) });
  }
  planned.sort((a, b) => b.seconds - a.seconds || a.id.localeCompare(b.id));
  const skipDigs = new Set(planned.slice(0, Math.max(0, Math.floor(policy.digSkips))).map((row) => row.id));

  buyMesh(START_NA);
  let naOpened = 1;
  for (const id of orderFrom(START_NA, "na")) {
    if (id === START_NA) continue;
    const region = WORLD.regionById.get(id);
    if (!region) continue;
    waitLevel(region.requiredLevel, id);
    if (!skipDigs.has(id)) advance(digSeconds(region.tier, economy), "dig");
    rank.set(id, naOpened);
    naOpened += 1;
    open.add(id);
    buyMesh(id);
  }

  let spins = 0;
  const naOpen = () => [...open].filter((id) => WORLD.regionById.get(id)?.continent === "na").length;
  while (level < EUROPE_LEVEL || naOpen() < EUROPE_OPEN_REGIONS) {
    const earning = Math.max(1e-6, totals().xp);
    advance(Math.max(0.05, (xpNeed(level) - xp) / earning), "xp");
    spins += 1;
    if (spins > 100) throw new Error(`${policy.name} öffnet Europa nicht`);
  }

  rank.set(START_EU, 0);
  open.add(START_EU);
  buyMesh(START_EU);
  let euOpened = 1;
  for (const id of orderFrom(START_EU, "eu")) {
    if (id === START_EU) continue;
    const region = WORLD.regionById.get(id);
    if (!region) continue;
    waitLevel(region.requiredLevel, id);
    if (!skipDigs.has(id)) advance(digSeconds(region.tier, economy), "dig");
    rank.set(id, euOpened);
    euOpened += 1;
    open.add(id);
    buyMesh(id);
  }
  if (open.size !== WORLD.regions.length) throw new Error(`${policy.name} unvollständig: ${open.size}`);
  let maxed = 0;
  for (const value of levelOf.values()) {
    if (value >= CITY_MAX) maxed += 1;
  }
  return { seconds: time, coinWait, digWait, xpWait, maxed };
}
