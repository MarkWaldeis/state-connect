/**
 * Offline builder. Reads Natural Earth (public domain) from %TEMP%/traffic-geo
 * and writes src/data/geo.ts. The game never fetches maps at runtime.
 *
 *   node scripts/build-geo.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GEO_DIR = process.env.TRAFFIC_GEO ?? path.join(os.tmpdir(), "traffic-geo");
const OUT = path.join(ROOT, "src", "data", "geo.ts");

const NA_SCALE = 16;
const EU_SCALE = 26;
const NA_LON0 = -98;
const NA_LAT0 = 44;
const EU_LON0 = 10;
const EU_LAT0 = 50;

const ISO = {
  "na-ak": "US-AK",
  "na-yt": "CA-YT",
  "na-nt": "CA-NT",
  "na-nu": "CA-NU",
  "na-bc": "CA-BC",
  "na-ab": "CA-AB",
  "na-sk": "CA-SK",
  "na-mb": "CA-MB",
  "na-on": "CA-ON",
  "na-qc": "CA-QC",
  "na-nlfd": "CA-NL",
  "na-nb": "CA-NB",
  "na-ns": "CA-NS",
  "na-pe": "CA-PE",
  "na-wa": "US-WA",
  "na-or": "US-OR",
  "na-ca": "US-CA",
  "na-id": "US-ID",
  "na-nv": "US-NV",
  "na-az": "US-AZ",
  "na-ut": "US-UT",
  "na-mt": "US-MT",
  "na-wy": "US-WY",
  "na-co": "US-CO",
  "na-nm": "US-NM",
  "na-nd": "US-ND",
  "na-sd": "US-SD",
  "na-ne": "US-NE",
  "na-ks": "US-KS",
  "na-ok": "US-OK",
  "na-tx": "US-TX",
  "na-mn": "US-MN",
  "na-ia": "US-IA",
  "na-mo": "US-MO",
  "na-ar": "US-AR",
  "na-la": "US-LA",
  "na-wi": "US-WI",
  "na-il": "US-IL",
  "na-ms": "US-MS",
  "na-al": "US-AL",
  "na-tn": "US-TN",
  "na-ky": "US-KY",
  "na-in": "US-IN",
  "na-mi": "US-MI",
  "na-oh": "US-OH",
  "na-ga": "US-GA",
  "na-fl": "US-FL",
  "na-sc": "US-SC",
  "na-nc": "US-NC",
  "na-va": "US-VA",
  "na-wv": "US-WV",
  "na-pa": "US-PA",
  "na-ny": "US-NY",
  "na-vt": "US-VT",
  "na-nh": "US-NH",
  "na-me": "US-ME",
  "na-ma": "US-MA",
  "na-ri": "US-RI",
  "na-ct": "US-CT",
  "na-nj": "US-NJ",
  "na-del": "US-DE",
  "na-md": "US-MD",
  "na-dc": "US-DC",
  "na-hi": "US-HI",
  "mx-bcn": "MX-BCN",
  "mx-bcs": "MX-BCS",
  "mx-son": "MX-SON",
  "mx-chh": "MX-CHH",
  "mx-coa": "MX-COA",
  "mx-nle": "MX-NLE",
  "mx-tam": "MX-TAM",
  "mx-sin": "MX-SIN",
  "mx-dur": "MX-DUR",
  "mx-zac": "MX-ZAC",
  "mx-slp": "MX-SLP",
  "mx-nay": "MX-NAY",
  "mx-jal": "MX-JAL",
  "mx-agu": "MX-AGU",
  "mx-gto": "MX-GUA",
  "mx-que": "MX-QUE",
  "mx-hid": "MX-HID",
  "mx-ver": "MX-VER",
  "mx-col": "MX-COL",
  "mx-mic": "MX-MIC",
  "mx-mex": "MX-MEX",
  "mx-cmx": "MX-DIF",
  "mx-tla": "MX-TLA",
  "mx-mor": "MX-MOR",
  "mx-pue": "MX-PUE",
  "mx-gro": "MX-GRO",
  "mx-oax": "MX-OAX",
  "mx-chp": "MX-CHP",
  "mx-tab": "MX-TAB",
  "mx-cam": "MX-CAM",
  "mx-yuc": "MX-YUC",
  "mx-roo": "MX-ROO",
};

const COUNTRY = {
  "eu-is": "Iceland",
  "eu-ie": "Ireland",
  "eu-gb": "United Kingdom",
  "eu-no": "Norway",
  "eu-se": "Sweden",
  "eu-fi": "Finland",
  "eu-dk": "Denmark",
  "eu-nl": "Netherlands",
  "eu-be": "Belgium",
  "eu-lu": "Luxembourg",
  "eu-fr": "France",
  "eu-es": "Spain",
  "eu-pt": "Portugal",
  "eu-ch": "Switzerland",
  "eu-de": "Germany",
  "eu-pl": "Poland",
  "eu-cz": "Czechia",
  "eu-at": "Austria",
  "eu-sk": "Slovakia",
  "eu-hu": "Hungary",
  "eu-si": "Slovenia",
  "eu-hr": "Croatia",
  "eu-ba": "Bosnia and Herzegovina",
  "eu-rs": "Republic of Serbia",
  "eu-me": "Montenegro",
  "eu-al": "Albania",
  "eu-mk": "North Macedonia",
  "eu-gr": "Greece",
  "eu-bg": "Bulgaria",
  "eu-ro": "Romania",
  "eu-ua": "Ukraine",
  "eu-md": "Moldova",
  "eu-by": "Belarus",
  "eu-lt": "Lithuania",
  "eu-lv": "Latvia",
  "eu-ee": "Estonia",
  "eu-it": "Italy",
};

const ALIAS = {
  Washington: "Washington, D.C.",
  Kopenhagen: "Kobenhavn",
  Aarhus: "Aarhus",
  Brüssel: "Brussels",
  Luxemburg: "Luxembourg",
  Sevilla: "Seville",
  Lissabon: "Lisbon",
  Genf: "Geneva",
  Köln: "Cologne",
  München: "Munich",
  Warschau: "Warsaw",
  Krakau: "Krakow",
  Danzig: "Gdansk",
  Prag: "Prague",
  Brünn: "Brno",
  Ostrau: "Ostrava",
  Wien: "Vienna",
  Belgrad: "Belgrade",
  Athen: "Athens",
  Patras: "Patra",
  Rom: "Rome",
  Mailand: "Milan",
  Neapel: "Naples",
  Bukarest: "Bucharest",
  Kiew: "Kiev",
  Lwiw: "Lviv",
  "Chișinău": "Chisinau",
  Plowdiw: "Plovdiv",
  Warna: "Varna",
  Göteborg: "Goteborg",
  "Mexiko-Stadt": "Mexico City",
  Gomel: "Homyel",
  "Liepāja": "Liepaga",
  "Klaipėda": "Klaipeda",
  "Iași": "Iasi",
  Niš: "Nis",
  Durrës: "Durres",
  "Košice": "Kosice",
  Žilina: "Zilina",
  "Bălți": "Balti",
  "San Cristóbal": "San Cristobal de las Casas",
  "Ciudad Juárez": "Ciudad Juarez",
  "San Nicolás": "San Nicolas de los Garza",
  "Gómez Palacio": "Gomez Palacio",
  "Lázaro Cárdenas": "Lazaro Cardenas",
  Juchitán: "Juchitan",
  Tehuacán: "Tehuacan",
  Cárdenas: "Cardenas",
  Vlora: "Vlore",
  "St. John's": "St. John's",
  Québec: "Quebec",
  Montreal: "Montreal",
};

/** lat, lon for places absent from Natural Earth populated places. */
const MANUAL = {
  "na-qc:Saguenay": [48.428, -71.065],
  "na-ns:Truro": [45.365, -63.28],
  "na-pe:Summerside": [46.393, -63.79],
  "na-nh:Nashua": [42.765, -71.467],
  "na-nj:Jersey City": [40.718, -74.043],
  "na-md:Frederick": [39.414, -77.411],
  "na-hi:Kailua": [21.397, -157.74],
  "na-ak:Sitka": [57.053, -135.33],
  "na-wy:Jackson": [43.48, -110.762],
  "na-dc:Georgetown": [38.908, -77.066],
  "mx-tab:Cárdenas": [18.001, -93.375],
  "eu-no:Tromsø": [69.649, 18.955],
  "na-qc:Montreal": [45.502, -73.567],
  "mx-nle:Guadalupe": [25.677, -100.256],
  "mx-nle:San Nicolás": [25.741, -100.302],
  "mx-dur:Lerdo": [25.537, -103.524],
  "mx-zac:Jerez": [22.648, -102.99],
  "mx-jal:Zapopan": [20.722, -103.392],
  "mx-agu:Jesús María": [21.961, -102.343],
  "mx-hid:Tulancingo": [20.083, -98.363],
  "mx-mex:Ecatepec": [19.601, -99.052],
  "mx-mex:Naucalpan": [19.475, -99.237],
  "mx-cmx:Coyoacán": [19.35, -99.162],
  "mx-cmx:Xochimilco": [19.257, -99.103],
  "mx-tla:Apizaco": [19.414, -98.143],
  "mx-mor:Cuautla": [18.812, -98.954],
  "mx-pue:Cholula": [19.064, -98.303],
  "mx-roo:Playa del Carmen": [20.63, -87.074],
  "eu-lu:Esch": [49.496, 5.981],
  "eu-mk:Ohrid": [41.123, 20.802],
  "eu-me:Nikšić": [42.773, 18.944],
  "eu-ua:Lwiw": [49.842, 24.032],
  "eu-ua:Odessa": [46.482, 30.723],
  "eu-by:Gomel": [52.424, 31.014],
};

function norm(value) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function ringArea(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    sum += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return Math.abs(sum) / 2;
}

function centroid(ring) {
  let x = 0;
  let y = 0;
  for (const point of ring) {
    x += point[0];
    y += point[1];
  }
  const n = Math.max(1, ring.length);
  return [x / n, y / n];
}

function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const hit = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function outerRings(geometry) {
  if (!geometry) return [];
  if (geometry.type === "Polygon") return [geometry.coordinates[0]];
  if (geometry.type === "MultiPolygon") return geometry.coordinates.map((poly) => poly[0]);
  return [];
}

function project(lon, lat, lon0, lat0, scale) {
  const x = (lon - lon0) * Math.cos((lat0 * Math.PI) / 180) * scale;
  const y = (lat0 - lat) * scale;
  return [x, y];
}

function keepRing(id, ring) {
  if (ring.length < 4) return false;
  const [lon, lat] = centroid(ring);
  if (id === "na-ak") return lon < -129 && lon > -168 && lat > 54 && lat < 72;
  if (id === "na-hi") return lat > 18 && lat < 23 && lon < -154 && lon > -161;
  if (id === "eu-is") return lon < -12 && lat > 62 && lat < 67.5;
  if (id === "eu-pt") return lon > -12 && lon < -6 && lat > 36.8 && lat < 42.5;
  if (id === "eu-es") return lat > 35 && lon > -10 && lon < 5;
  if (id === "eu-fr") return lat > 41 && lat < 51.5 && lon > -5.5 && lon < 8.5;
  if (id === "eu-no") return lat < 71.6 && lat > 57 && lon > 4 && lon < 32;
  if (id === "eu-gb") return lat > 49.5 && lat < 61 && lon > -8.5 && lon < 2;
  if (id === "eu-gr") return lat > 34 && lat < 42 && lon > 19 && lon < 29;
  if (id.startsWith("eu-")) return lon >= -11 && lon <= 42 && lat >= 34.2 && lat <= 71.5;
  return true;
}

function simplify(points, epsilon) {
  if (points.length < 5) return points.slice();
  const sq = epsilon * epsilon;
  const keep = new Array(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack = [[0, points.length - 1]];
  while (stack.length > 0) {
    const pair = stack.pop();
    if (!pair) break;
    const [start, end] = pair;
    let max = 0;
    let index = -1;
    for (let i = start + 1; i < end; i += 1) {
      const dist = segmentSq(points[i], points[start], points[end]);
      if (dist > max) {
        max = dist;
        index = i;
      }
    }
    if (index !== -1 && max > sq) {
      keep[index] = true;
      stack.push([start, index], [index, end]);
    }
  }
  const next = points.filter((_, index) => keep[index]);
  return next.length >= 4 ? next : points.slice();
}

function segmentSq(point, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  if (len <= 1e-8) {
    const ex = point[0] - a[0];
    const ey = point[1] - a[1];
    return ex * ex + ey * ey;
  }
  let t = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / len;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx;
  const y = a[1] + t * dy;
  return (point[0] - x) ** 2 + (point[1] - y) ** 2;
}

function bbox(rings) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  return { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function mapRings(rings, fn) {
  return rings.map((ring) => ring.map((point) => fn(point)));
}

function ringsHit(aRings, bRings) {
  for (const ring of aRings) {
    for (const point of ring) {
      if (bRings.some((other) => pointInRing(point[0], point[1], other))) return true;
    }
  }
  return false;
}

function loadRegions() {
  const world = fs.readFileSync(path.join(ROOT, "src", "data", "world.ts"), "utf8");
  const block = world.split("const REGION_LINES = `")[1].split("`")[0];
  return block
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|");
      const id = parts[0];
      const cities = parts.slice(5);
      return { id, cities };
    });
}

function indexPlaces(features) {
  const byName = new Map();
  function add(name, feature) {
    if (!name) return;
    const key = norm(name);
    const list = byName.get(key) ?? [];
    list.push(feature);
    byName.set(key, list);
  }
  for (const feature of features) {
    add(feature.properties.NAME, feature);
    add(feature.properties.NAMEASCII, feature);
    add(feature.properties.NAMEALT, feature);
  }
  return byName;
}

function minDegToRings(lon, lat, rings) {
  let best = Infinity;
  for (const ring of rings) {
    if (pointInRing(lon, lat, ring)) return 0;
    for (let i = 0; i < ring.length; i += 3) {
      const point = ring[i];
      if (!point) continue;
      const dist = Math.hypot(point[0] - lon, point[1] - lat);
      if (dist < best) best = dist;
    }
  }
  return best;
}

function locateCity(regionId, city, ringsLonLat, places) {
  const manual = MANUAL[`${regionId}:${city}`];
  if (manual) return { lon: manual[1], lat: manual[0] };
  const alias = ALIAS[city] ?? city;
  const hits = places.get(norm(alias)) ?? places.get(norm(city)) ?? [];
  let best = null;
  let bestDist = Infinity;
  for (const feature of hits) {
    const [lon, lat] = feature.geometry.coordinates;
    const dist = minDegToRings(lon, lat, ringsLonLat);
    if (dist < bestDist) {
      bestDist = dist;
      best = { lon, lat };
    }
  }
  if (!best || bestDist > 1.8) return null;
  return best;
}

function prepareRings(id, geometry) {
  let rings = outerRings(geometry)
    .map((ring) => ring.map(([lon, lat]) => [lon, lat]))
    .filter((ring) => keepRing(id, ring));
  if (id === "na-ak") {
    rings = rings
      .map((ring) => ring.filter(([lon, lat]) => lon > -168 && lat > 51.5))
      .filter((ring) => ring.length >= 4 && ringArea(ring) > 0.2);
  }
  rings.sort((a, b) => ringArea(b) - ringArea(a));
  const keepCount = id === "na-hi" || id === "eu-is" ? 6 : 4;
  const largest = ringArea(rings[0] ?? []);
  rings = rings.filter((ring, index) => index === 0 || (index < keepCount && ringArea(ring) > largest * 0.015)).slice(0, keepCount);
  return rings;
}

function projectRegion(id, ringsLonLat) {
  const europe = id.startsWith("eu-");
  const scale = europe ? EU_SCALE : NA_SCALE;
  const lon0 = europe ? EU_LON0 : NA_LON0;
  const lat0 = europe ? EU_LAT0 : NA_LAT0;
  return mapRings(ringsLonLat, ([lon, lat]) => project(lon, lat, lon0, lat0, scale));
}

function simplifyRings(rings) {
  return rings.map((ring) => {
    const box = bbox([ring]);
    const span = Math.max(box.maxX - box.minX, box.maxY - box.minY);
    const epsilon = span < 40 ? Math.max(0.22, span * 0.03) : Math.min(4.2, Math.max(1.05, span * 0.009));
    const simplified = simplify(ring, epsilon);
    return simplified.map(([x, y]) => [round1(x), round1(y)]);
  });
}

function placeInset(id, rings, obstacles) {
  const box = bbox(rings);
  const width = box.maxX - box.minX;
  const height = box.maxY - box.minY;
  const scale = id === "na-hi" ? 2.35 : 1;
  let shaped = mapRings(rings, ([x, y]) => [box.cx + (x - box.cx) * scale, box.cy + (y - box.cy) * scale]);
  const shapedBox = bbox(shaped);
  const land = bbox(obstacles.flat());
  const gap = 28;
  const candidates = [
    [land.minX - (shapedBox.maxX - shapedBox.minX) - gap, land.maxY - (shapedBox.maxY - shapedBox.minY) - gap],
    [land.minX + 30 - shapedBox.minX, land.maxY + gap - shapedBox.minY],
    [land.minX - (shapedBox.maxX - shapedBox.minX) - gap, land.minY + 40 - shapedBox.minY],
  ];
  if (id === "eu-is") {
    const ireland = obstacles[0] ? bbox(obstacles[0]) : land;
    candidates.unshift([ireland.minX - (shapedBox.maxX - shapedBox.minX) - 36 - shapedBox.minX, ireland.minY - 10 - shapedBox.minY]);
  }
  for (const [dxWant, dyWant] of candidates) {
    const dx = id === "eu-is" ? dxWant : dxWant - shapedBox.minX;
    const dy = id === "eu-is" ? dyWant : dyWant - shapedBox.minY;
    const moved = mapRings(shaped, ([x, y]) => [round1(x + dx), round1(y + dy)]);
    const hit = obstacles.some((ringsOfOther) => ringsHit(moved, ringsOfOther) || ringsHit(ringsOfOther, moved));
    if (!hit) return { rings: moved, dx, dy, scale, origin: box };
  }
  const dx = land.minX - shapedBox.maxX - gap;
  const dy = land.maxY - shapedBox.minY + gap;
  return {
    rings: mapRings(shaped, ([x, y]) => [round1(x + dx), round1(y + dy)]),
    dx,
    dy,
    scale,
    origin: box,
  };
}

function applyCityTransform(lon, lat, id, inset) {
  const europe = id.startsWith("eu-");
  const [x, y] = project(lon, lat, europe ? EU_LON0 : NA_LON0, europe ? EU_LAT0 : NA_LAT0, europe ? EU_SCALE : NA_SCALE);
  if (!inset) return [round1(x), round1(y)];
  const sx = inset.origin.cx + (x - inset.origin.cx) * inset.scale;
  const sy = inset.origin.cy + (y - inset.origin.cy) * inset.scale;
  return [round1(sx + inset.dx), round1(sy + inset.dy)];
}

function main() {
  const admin1 = JSON.parse(fs.readFileSync(path.join(GEO_DIR, "admin1-10m.geojson"), "utf8"));
  const admin0 = JSON.parse(fs.readFileSync(path.join(GEO_DIR, "admin0.geojson"), "utf8"));
  const places = JSON.parse(fs.readFileSync(path.join(GEO_DIR, "places-10m.geojson"), "utf8"));
  const placeIndex = indexPlaces(places.features);
  const byIso = new Map(admin1.features.map((feature) => [feature.properties.iso_3166_2, feature]));
  const byAdmin = new Map(admin0.features.map((feature) => [feature.properties.ADMIN, feature]));
  const regions = loadRegions();
  const missing = [];
  const lonLat = new Map();
  for (const region of regions) {
    const feature = region.id.startsWith("eu-") ? byAdmin.get(COUNTRY[region.id]) : byIso.get(ISO[region.id]);
    if (!feature) {
      missing.push(`Gebiet ${region.id}`);
      continue;
    }
    const rings = prepareRings(region.id, feature.geometry);
    if (rings.length === 0) missing.push(`Leere Umrisse ${region.id}`);
    lonLat.set(region.id, rings);
  }
  if (missing.length > 0) throw new Error(missing.join("\n"));

  const projected = new Map();
  for (const region of regions) {
    if (region.id === "na-hi" || region.id === "eu-is") continue;
    projected.set(region.id, simplifyRings(projectRegion(region.id, lonLat.get(region.id))));
  }
  const naObstacles = [...projected.entries()].filter(([id]) => !id.startsWith("eu-")).map(([, rings]) => rings);
  const euObstacles = [...projected.entries()].filter(([id]) => id.startsWith("eu-")).map(([, rings]) => rings);
  const insets = new Map();
  const hi = placeInset("na-hi", projectRegion("na-hi", lonLat.get("na-hi")), naObstacles);
  insets.set("na-hi", hi);
  projected.set("na-hi", simplifyRings(hi.rings));
  projected.set("eu-is", simplifyRings(projectRegion("eu-is", lonLat.get("eu-is"))));
  console.log(
    "hawaii",
    bbox(projected.get("na-hi")),
    "iceland",
    bbox(projected.get("eu-is")),
    "ireland",
    bbox(projected.get("eu-ie")),
  );

  const geo = {};
  const cityMisses = [];
  for (const region of regions) {
    const rings = projected.get(region.id);
    const source = lonLat.get(region.id);
    const cities = {};
    for (const city of region.cities) {
      const found = locateCity(region.id, city, source, placeIndex);
      if (!found) {
        cityMisses.push(`${region.id}:${city}`);
        continue;
      }
      cities[city] = applyCityTransform(found.lon, found.lat, region.id, insets.get(region.id));
    }
    const box = bbox(rings);
    let radius = 0;
    for (const ring of rings) {
      for (const [x, y] of ring) radius = Math.max(radius, Math.hypot(x - box.cx, y - box.cy));
    }
    geo[region.id] = {
      x: round1(box.cx),
      y: round1(box.cy),
      r: round1(Math.max(8, radius)),
      rings,
      cities,
    };
  }
  if (cityMisses.length > 0) {
    throw new Error(`Städte ohne Lage:\n${cityMisses.join("\n")}`);
  }

  const body = JSON.stringify(geo);
  const source = `/* Generated by scripts/build-geo.mjs from Natural Earth (public domain). Do not hot-link. */\nimport type { GeoShape } from "./geo-types";\n\nexport const GEO = ${body} as Record<string, GeoShape>;\n`;
  fs.writeFileSync(OUT, source);
  const stat = fs.statSync(OUT);
  console.log(`wrote ${OUT} ${stat.size} bytes, regions ${Object.keys(geo).length}`);
}

main();
