import type { CityDef, ContinentId, RegionDef } from "../core/types";
import { hashString } from "../core/rng";
import { ANCHOR_SLIVER_SPAN, MIN_CITY_SEP, START_EU, START_NA, baseKeyCost, requiredLevelForTier } from "./balance";
import { GEO } from "./geo";

export interface BuiltWorld {
  regions: RegionDef[];
  cities: CityDef[];
  citiesById: Map<string, CityDef>;
  regionById: Map<string, RegionDef>;
  citiesByRegion: Map<string, CityDef[]>;
}

const REGION_LINES = `
na-ak|Alaska|90|80|58|Anchorage|Fairbanks|Juneau|Sitka
na-yt|Yukon|230|70|48|Whitehorse|Dawson|Watson Lake
na-nt|Nordwest-Territorien|400|62|52|Yellowknife|Inuvik|Hay River
na-nu|Nunavut|590|58|56|Iqaluit|Rankin Inlet|Cambridge Bay
na-bc|British Columbia|160|210|56|Vancouver|Victoria|Kelowna|Prince George
na-ab|Alberta|320|190|50|Calgary|Edmonton|Banff
na-sk|Saskatchewan|460|186|48|Saskatoon|Regina|Prince Albert
na-mb|Manitoba|600|198|48|Winnipeg|Brandon|Thompson
na-on|Ontario|790|214|62|Toronto|Ottawa|Thunder Bay|London
na-qc|Québec|990|176|60|Montreal|Québec|Saguenay
na-nlfd|Neufundland|1160|140|46|St. John's|Corner Brook|Gander
na-nb|New Brunswick|1060|270|40|Fredericton|Moncton|Saint John
na-ns|Nova Scotia|1170|300|38|Halifax|Sydney|Truro
na-pe|Prince Edward Island|1080|330|30|Charlottetown|Summerside
na-wa|Washington|170|360|50|Seattle|Spokane|Tacoma|Olympia
na-or|Oregon|150|480|50|Portland|Eugene|Bend
na-ca|Kalifornien|140|630|62|Los Angeles|San Francisco|San Diego|Sacramento|Fresno
na-id|Idaho|310|370|46|Boise|Idaho Falls|Coeur d'Alene
na-nv|Nevada|280|530|50|Las Vegas|Reno|Carson City
na-az|Arizona|290|680|50|Phoenix|Tucson|Flagstaff
na-ut|Utah|400|510|46|Salt Lake City|Provo|St. George
na-mt|Montana|450|340|52|Billings|Missoula|Great Falls
na-wy|Wyoming|470|460|46|Cheyenne|Casper|Jackson
na-co|Colorado|490|590|48|Denver|Colorado Springs|Boulder
na-nm|New Mexico|450|710|48|Albuquerque|Santa Fe|Las Cruces
na-nd|North Dakota|620|340|46|Fargo|Bismarck|Grand Forks
na-sd|South Dakota|620|460|46|Sioux Falls|Rapid City|Pierre
na-ne|Nebraska|640|570|46|Omaha|Lincoln|Kearney
na-ks|Kansas|660|680|46|Wichita|Topeka|Lawrence
na-ok|Oklahoma|640|800|48|Oklahoma City|Tulsa|Norman
na-tx|Texas|590|940|70|Houston|Dallas|Austin|San Antonio|El Paso
na-mn|Minnesota|780|370|48|Minneapolis|Duluth|Rochester
na-ia|Iowa|800|500|44|Des Moines|Cedar Rapids|Davenport
na-mo|Missouri|810|630|48|Kansas City|St. Louis|Springfield
na-ar|Arkansas|780|770|44|Little Rock|Fayetteville|Jonesboro
na-la|Louisiana|760|900|46|New Orleans|Baton Rouge|Shreveport
na-wi|Wisconsin|930|400|46|Milwaukee|Madison|Green Bay
na-il|Illinois|930|530|48|Chicago|Springfield|Peoria
na-ms|Mississippi|880|860|44|Jackson|Gulfport|Hattiesburg
na-al|Alabama|990|840|46|Birmingham|Montgomery|Mobile
na-tn|Tennessee|990|700|50|Nashville|Memphis|Knoxville
na-ky|Kentucky|1010|600|46|Louisville|Lexington|Bowling Green
na-in|Indiana|1010|500|42|Indianapolis|Fort Wayne|Evansville
na-mi|Michigan|1040|360|50|Detroit|Grand Rapids|Lansing
na-oh|Ohio|1130|510|46|Columbus|Cleveland|Cincinnati
na-ga|Georgia|1080|840|48|Atlanta|Savannah|Augusta
na-fl|Florida|1160|1000|58|Miami|Orlando|Tampa|Jacksonville
na-sc|South Carolina|1160|790|40|Columbia|Charleston|Greenville
na-nc|North Carolina|1180|680|48|Charlotte|Raleigh|Asheville
na-va|Virginia|1200|590|46|Richmond|Virginia Beach|Roanoke
na-wv|West Virginia|1110|580|38|Charleston|Morgantown|Huntington
na-pa|Pennsylvania|1280|490|46|Philadelphia|Pittsburgh|Harrisburg
na-ny|New York|1320|370|52|New York|Buffalo|Albany|Rochester
na-vt|Vermont|1400|300|32|Burlington|Montpelier
na-nh|New Hampshire|1470|290|32|Manchester|Concord|Nashua
na-me|Maine|1550|230|48|Portland|Bangor|Augusta
na-ma|Massachusetts|1510|370|36|Boston|Worcester|Springfield
na-ri|Rhode Island|1570|400|26|Providence|Newport
na-ct|Connecticut|1470|420|30|Hartford|New Haven|Stamford
na-nj|New Jersey|1410|460|32|Newark|Jersey City|Trenton
na-del|Delaware|1360|530|26|Wilmington|Dover
na-md|Maryland|1300|560|36|Baltimore|Annapolis|Frederick
na-dc|District of Columbia|1240|575|24|Washington|Georgetown
na-hi|Hawaii|40|820|36|Honolulu|Hilo|Kailua
mx-bcn|Baja California|70|1120|40|Tijuana|Mexicali|Ensenada
mx-bcs|Baja California Sur|50|1240|36|La Paz|Cabo San Lucas
mx-son|Sonora|190|1140|46|Hermosillo|Nogales|Guaymas
mx-chh|Chihuahua|320|1160|50|Chihuahua|Ciudad Juárez|Delicias
mx-coa|Coahuila|460|1180|46|Saltillo|Torreón|Piedras Negras
mx-nle|Nuevo León|580|1220|40|Monterrey|Guadalupe|San Nicolás
mx-tam|Tamaulipas|690|1240|42|Reynosa|Tampico|Matamoros
mx-sin|Sinaloa|170|1280|40|Culiacán|Mazatlán|Los Mochis
mx-dur|Durango|300|1300|40|Durango|Gómez Palacio|Lerdo
mx-zac|Zacatecas|420|1340|38|Zacatecas|Fresnillo|Jerez
mx-slp|San Luis Potosí|540|1360|40|San Luis Potosí|Ciudad Valles|Matehuala
mx-nay|Nayarit|140|1380|34|Tepic|Compostela
mx-jal|Jalisco|260|1400|46|Guadalajara|Puerto Vallarta|Zapopan
mx-agu|Aguascalientes|380|1420|28|Aguascalientes|Jesús María
mx-gto|Guanajuato|480|1440|36|León|Guanajuato|Irapuato
mx-que|Querétaro|580|1440|32|Querétaro|San Juan del Río
mx-hid|Hidalgo|670|1420|34|Pachuca|Tulancingo
mx-ver|Veracruz|780|1400|48|Veracruz|Xalapa|Coatzacoalcos
mx-col|Colima|160|1480|28|Colima|Manzanillo
mx-mic|Michoacán|300|1500|42|Morelia|Uruapan|Lázaro Cárdenas
mx-mex|Estado de México|500|1520|40|Toluca|Ecatepec|Naucalpan
mx-cmx|Mexiko-Stadt|590|1540|30|Mexiko-Stadt|Coyoacán|Xochimilco
mx-tla|Tlaxcala|680|1520|26|Tlaxcala|Apizaco
mx-mor|Morelos|520|1600|28|Cuernavaca|Cuautla
mx-pue|Puebla|680|1600|36|Puebla|Tehuacán|Cholula
mx-gro|Guerrero|360|1640|42|Acapulco|Chilpancingo|Iguala
mx-oax|Oaxaca|540|1700|44|Oaxaca|Salina Cruz|Juchitán
mx-chp|Chiapas|680|1760|42|Tuxtla Gutiérrez|San Cristóbal|Tapachula
mx-tab|Tabasco|820|1660|36|Villahermosa|Cárdenas
mx-cam|Campeche|900|1740|36|Campeche|Ciudad del Carmen
mx-yuc|Yucatán|980|1680|36|Mérida|Valladolid
mx-roo|Quintana Roo|1060|1760|38|Cancún|Chetumal|Playa del Carmen
eu-is|Island|80|70|40|Reykjavík|Akureyri
eu-ie|Irland|150|280|42|Dublin|Cork|Galway
eu-gb|Vereinigtes Königreich|300|220|56|London|Manchester|Edinburgh|Cardiff
eu-no|Norwegen|360|60|50|Oslo|Bergen|Tromsø
eu-se|Schweden|490|80|52|Stockholm|Göteborg|Malmö
eu-fi|Finnland|640|60|48|Helsinki|Tampere|Oulu
eu-dk|Dänemark|380|190|36|Kopenhagen|Aarhus|Odense
eu-nl|Niederlande|320|300|36|Amsterdam|Rotterdam|Utrecht
eu-be|Belgien|300|380|34|Brüssel|Antwerpen|Gent
eu-lu|Luxemburg|370|410|26|Luxemburg|Esch
eu-fr|Frankreich|250|500|58|Paris|Lyon|Marseille|Toulouse
eu-es|Spanien|120|640|52|Madrid|Barcelona|Sevilla|Valencia
eu-pt|Portugal|20|660|36|Lissabon|Porto|Coimbra
eu-ch|Schweiz|400|490|36|Zürich|Genf|Bern
eu-de|Deutschland|460|340|56|Berlin|Hamburg|München|Köln|Frankfurt
eu-pl|Polen|620|320|52|Warschau|Krakau|Danzig
eu-cz|Tschechien|510|430|36|Prag|Brünn|Ostrau
eu-at|Österreich|500|520|40|Wien|Salzburg|Graz
eu-sk|Slowakei|610|470|34|Bratislava|Košice|Žilina
eu-hu|Ungarn|650|550|42|Budapest|Debrecen|Szeged
eu-si|Slowenien|490|600|30|Ljubljana|Maribor
eu-hr|Kroatien|540|670|40|Zagreb|Split|Rijeka
eu-ba|Bosnien und Herzegowina|590|730|34|Sarajevo|Banja Luka|Mostar
eu-rs|Serbien|680|710|40|Belgrad|Novi Sad|Niš
eu-me|Montenegro|590|800|28|Podgorica|Nikšić
eu-al|Albanien|660|840|32|Tirana|Durrës|Vlora
eu-mk|Nordmazedonien|740|840|32|Skopje|Bitola|Ohrid
eu-gr|Griechenland|740|960|46|Athen|Thessaloniki|Patras
eu-bg|Bulgarien|820|780|42|Sofia|Plowdiw|Warna
eu-ro|Rumänien|830|630|48|Bukarest|Cluj-Napoca|Iași
eu-ua|Ukraine|920|440|56|Kiew|Lwiw|Odessa
eu-md|Moldau|820|540|30|Chișinău|Bălți
eu-by|Belarus|800|280|46|Minsk|Gomel|Brest
eu-lt|Litauen|720|210|34|Vilnius|Kaunas|Klaipėda
eu-lv|Lettland|740|140|34|Riga|Daugavpils|Liepāja
eu-ee|Estland|660|90|32|Tallinn|Tartu|Narva
eu-it|Italien|420|680|52|Rom|Mailand|Neapel|Turin
`.trim();

const LINK_LINES = `
na-ak na-yt
na-ak na-bc
na-yt na-nt
na-yt na-bc
na-nt na-nu
na-nt na-bc
na-nt na-ab
na-nt na-sk
na-nu na-mb
na-nu na-qc
na-bc na-ab
na-bc na-wa
na-bc na-id
na-ab na-sk
na-ab na-mt
na-sk na-mb
na-sk na-nd
na-sk na-mt
na-mb na-on
na-mb na-nd
na-mb na-mn
na-on na-qc
na-on na-mn
na-on na-mi
na-on na-ny
na-qc na-nb
na-qc na-nlfd
na-qc na-ny
na-qc na-vt
na-qc na-nh
na-qc na-me
na-nb na-ns
na-nb na-pe
na-nb na-me
na-ns na-pe
na-wa na-or
na-wa na-id
na-or na-ca
na-or na-id
na-or na-nv
na-ca na-nv
na-ca na-az
na-ca na-hi
na-ca mx-bcn
na-id na-nv
na-id na-ut
na-id na-mt
na-id na-wy
na-nv na-ut
na-nv na-az
na-az na-ut
na-az na-nm
na-az mx-son
na-ut na-nm
na-ut na-co
na-ut na-wy
na-mt na-wy
na-mt na-nd
na-mt na-sd
na-wy na-co
na-wy na-sd
na-wy na-ne
na-co na-nm
na-co na-ok
na-co na-ks
na-co na-ne
na-nm na-ok
na-nm na-tx
na-nm mx-chh
na-nd na-sd
na-nd na-mn
na-sd na-ne
na-sd na-mn
na-sd na-ia
na-ne na-ks
na-ne na-mo
na-ne na-ia
na-ks na-ok
na-ks na-mo
na-ok na-tx
na-ok na-ar
na-ok na-mo
na-tx na-ar
na-tx na-la
na-tx mx-chh
na-tx mx-coa
na-tx mx-nle
na-tx mx-tam
na-mn na-ia
na-mn na-wi
na-ia na-mo
na-ia na-wi
na-ia na-il
na-mo na-ar
na-mo na-tn
na-mo na-ky
na-mo na-il
na-ar na-la
na-ar na-ms
na-ar na-tn
na-la na-ms
na-wi na-il
na-wi na-mi
na-il na-ky
na-il na-in
na-ms na-tn
na-ms na-al
na-al na-tn
na-al na-ga
na-al na-fl
na-tn na-ky
na-tn na-ga
na-tn na-nc
na-tn na-va
na-ky na-in
na-ky na-oh
na-ky na-wv
na-ky na-va
na-in na-mi
na-in na-oh
na-mi na-oh
na-oh na-wv
na-oh na-pa
na-ga na-nc
na-ga na-sc
na-ga na-fl
na-sc na-nc
na-nc na-va
na-va na-wv
na-va na-md
na-va na-dc
na-wv na-pa
na-wv na-md
na-pa na-ny
na-pa na-nj
na-pa na-md
na-pa na-del
na-ny na-vt
na-ny na-ma
na-ny na-ct
na-ny na-nj
na-vt na-nh
na-vt na-ma
na-nh na-me
na-nh na-ma
na-ma na-ri
na-ma na-ct
na-ri na-ct
na-nj na-del
na-del na-md
na-md na-dc
mx-bcn mx-bcs
mx-bcn mx-son
mx-son mx-chh
mx-son mx-sin
mx-chh mx-coa
mx-chh mx-dur
mx-chh mx-sin
mx-coa mx-nle
mx-coa mx-dur
mx-coa mx-zac
mx-nle mx-tam
mx-nle mx-slp
mx-tam mx-slp
mx-tam mx-ver
mx-sin mx-dur
mx-sin mx-nay
mx-dur mx-zac
mx-dur mx-nay
mx-zac mx-slp
mx-zac mx-agu
mx-zac mx-jal
mx-zac mx-nay
mx-zac mx-gto
mx-slp mx-hid
mx-slp mx-que
mx-slp mx-gto
mx-slp mx-ver
mx-nay mx-jal
mx-jal mx-agu
mx-jal mx-gto
mx-jal mx-mic
mx-jal mx-col
mx-agu mx-gto
mx-gto mx-que
mx-gto mx-mic
mx-que mx-hid
mx-que mx-mex
mx-hid mx-pue
mx-hid mx-mex
mx-hid mx-ver
mx-hid mx-tla
mx-ver mx-pue
mx-ver mx-oax
mx-ver mx-tab
mx-mex mx-cmx
mx-cmx mx-mor
mx-mex mx-mor
mx-mex mx-gro
mx-mex mx-mic
mx-mex mx-pue
mx-mex mx-tla
mx-tla mx-pue
mx-mor mx-pue
mx-mor mx-gro
mx-pue mx-oax
mx-pue mx-gro
mx-mic mx-gro
mx-mic mx-col
mx-mic mx-que
mx-gro mx-oax
mx-oax mx-chp
mx-chp mx-tab
mx-tab mx-cam
mx-cam mx-yuc
mx-cam mx-roo
mx-yuc mx-roo
eu-ie eu-gb
eu-gb eu-is
eu-gb eu-fr
eu-gb eu-be
eu-gb eu-nl
eu-no eu-se
eu-no eu-fi
eu-se eu-fi
eu-se eu-dk
eu-dk eu-de
eu-nl eu-be
eu-nl eu-de
eu-be eu-fr
eu-be eu-de
eu-be eu-lu
eu-lu eu-fr
eu-lu eu-de
eu-fr eu-es
eu-fr eu-de
eu-fr eu-it
eu-fr eu-ch
eu-es eu-pt
eu-ch eu-de
eu-ch eu-it
eu-ch eu-at
eu-de eu-pl
eu-de eu-cz
eu-de eu-at
eu-it eu-at
eu-it eu-si
eu-at eu-cz
eu-at eu-sk
eu-at eu-hu
eu-at eu-si
eu-cz eu-pl
eu-cz eu-sk
eu-sk eu-pl
eu-sk eu-hu
eu-sk eu-ua
eu-pl eu-ua
eu-pl eu-by
eu-pl eu-lt
eu-hu eu-hr
eu-hu eu-ua
eu-hu eu-ro
eu-hu eu-rs
eu-hu eu-si
eu-si eu-hr
eu-hr eu-ba
eu-hr eu-rs
eu-hr eu-me
eu-ba eu-rs
eu-ba eu-me
eu-rs eu-ro
eu-rs eu-bg
eu-rs eu-mk
eu-rs eu-me
eu-me eu-al
eu-al eu-mk
eu-al eu-gr
eu-mk eu-gr
eu-mk eu-bg
eu-bg eu-gr
eu-bg eu-ro
eu-ro eu-ua
eu-ro eu-md
eu-ua eu-md
eu-ua eu-by
eu-by eu-lt
eu-by eu-lv
eu-lt eu-lv
eu-lv eu-ee
`.trim();

interface RawRegion {
  id: string;
  name: string;
  x: number;
  y: number;
  r: number;
  cities: string[];
}

function continentOf(id: string): ContinentId {
  return id.startsWith("eu-") ? "eu" : "na";
}

function parseRegions(block: string): RawRegion[] {
  const rows: RawRegion[] = [];
  const seen = new Set<string>();
  for (const line of block.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [id, name, xs, ys, rs, ...cities] = trimmed.split("|");
    if (!id || !name || !xs || !ys || !rs || cities.length < 2) {
      throw new Error(`Ungültige Gebietszeile: ${trimmed}`);
    }
    if (seen.has(id)) throw new Error(`Doppeltes Gebiet ${id}`);
    seen.add(id);
    rows.push({
      id,
      name,
      x: Number(xs),
      y: Number(ys),
      r: Number(rs),
      cities,
    });
  }
  return rows;
}

function parseLinks(block: string): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (const line of block.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [a, b] = trimmed.split(/\s+/);
    if (!a || !b) throw new Error(`Ungültige Grenze: ${trimmed}`);
    pairs.push([a, b]);
  }
  return pairs;
}

function asRing(ring: readonly number[][]): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (const pair of ring) {
    const x = pair[0];
    const y = pair[1];
    if (x === undefined || y === undefined) continue;
    points.push([x, y]);
  }
  const first = points[0];
  const last = points[points.length - 1];
  if (first && last && points.length > 1 && first[0] === last[0] && first[1] === last[1]) points.pop();
  return points;
}

function placeCities(id: string, names: string[]): CityDef[] {
  const shape = GEO[id];
  if (!shape) throw new Error(`Keine Umrisse für ${id}`);
  return names.map((name, index) => {
    const point = shape.cities[name];
    const x = point?.[0];
    const y = point?.[1];
    if (x === undefined || y === undefined) throw new Error(`Keine Lage für ${id} ${name}`);
    return { id: `${id}:${index}`, name, x, y, regionId: id };
  });
}

const ISLET_GAP = 8;
const ISLET_RADIUS = 7.5;

function roundTenth(n: number): number {
  return Math.round(n * 10) / 10;
}

function edgeGap(x: number, y: number, ring: Array<[number, number]>): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    if (!a || !b) continue;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = dx * dx + dy * dy;
    const t = len <= 1e-6 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len));
    best = Math.min(best, Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t)));
  }
  return best;
}

function centroid(ring: Array<[number, number]>): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const point of ring) {
    x += point[0];
    y += point[1];
  }
  const count = Math.max(1, ring.length);
  return { x: x / count, y: y / count };
}

function seedInside(ring: Array<[number, number]>): { x: number; y: number } | null {
  const center = centroid(ring);
  if (pointInRing(center.x, center.y, ring)) return center;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const point of ring) {
    minX = Math.min(minX, point[0]);
    minY = Math.min(minY, point[1]);
    maxX = Math.max(maxX, point[0]);
    maxY = Math.max(maxY, point[1]);
  }
  for (let gy = 1; gy < 9; gy += 1) {
    for (let gx = 1; gx < 9; gx += 1) {
      const x = minX + ((maxX - minX) * gx) / 9;
      const y = minY + ((maxY - minY) * gy) / 9;
      if (pointInRing(x, y, ring)) return { x, y };
    }
  }
  return null;
}

function nearestRing(region: RegionDef, x: number, y: number): Array<[number, number]> {
  let best = region.rings[0] ?? [];
  let bestGap = Number.POSITIVE_INFINITY;
  for (const ring of region.rings) {
    const gap = pointInRing(x, y, ring) ? 0 : edgeGap(x, y, ring);
    if (gap < bestGap) {
      bestGap = gap;
      best = ring;
    }
  }
  return best;
}

function pullOnto(ring: Array<[number, number]>, x: number, y: number): { x: number; y: number } {
  if (pointInRing(x, y, ring)) return { x, y };
  const seed = seedInside(ring);
  if (!seed) return { x, y };
  let lo = 0;
  let hi = 1;
  for (let step = 0; step < 22; step += 1) {
    const mid = (lo + hi) / 2;
    const px = seed.x + (x - seed.x) * mid;
    const py = seed.y + (y - seed.y) * mid;
    if (pointInRing(px, py, ring)) lo = mid;
    else hi = mid;
  }
  const t = Math.max(0, lo * 0.9);
  return { x: seed.x + (x - seed.x) * t, y: seed.y + (y - seed.y) * t };
}

function isletRing(x: number, y: number, radius: number): Array<[number, number]> {
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    ring.push([roundTenth(x + Math.cos(angle) * radius), roundTenth(y + Math.sin(angle) * radius)]);
  }
  return ring;
}

function insideOther(x: number, y: number, regions: readonly RegionDef[], selfId: string): boolean {
  for (const region of regions) {
    if (region.id === selfId) continue;
    if (pointInRegion(x, y, region)) return true;
  }
  return false;
}

function ringSpan(ring: Array<[number, number]>): number {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const point of ring) {
    minX = Math.min(minX, point[0]);
    minY = Math.min(minY, point[1]);
    maxX = Math.max(maxX, point[0]);
    maxY = Math.max(maxY, point[1]);
  }
  return Math.min(maxX - minX, maxY - minY);
}

function sampleInside(ring: Array<[number, number]>): Array<{ x: number; y: number }> {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const point of ring) {
    minX = Math.min(minX, point[0]);
    minY = Math.min(minY, point[1]);
    maxX = Math.max(maxX, point[0]);
    maxY = Math.max(maxY, point[1]);
  }
  const found: Array<{ x: number; y: number }> = [];
  const steps = 16;
  for (let gy = 0; gy < steps; gy += 1) {
    for (let gx = 0; gx < steps; gx += 1) {
      const x = minX + ((maxX - minX) * (gx + 0.5)) / steps;
      const y = minY + ((maxY - minY) * (gy + 0.5)) / steps;
      if (pointInRing(x, y, ring)) found.push({ x, y });
    }
  }
  const seed = seedInside(ring);
  if (found.length === 0 && seed) found.push(seed);
  return found;
}

function spreadFar(group: CityDef[], ring: Array<[number, number]>): void {
  const samples = sampleInside(ring);
  const first = samples[0];
  if (!first) return;
  const center = centroid(ring);
  let start = first;
  let startDist = -1;
  for (const sample of samples) {
    const dist = Math.hypot(sample.x - center.x, sample.y - center.y);
    if (dist > startDist) {
      startDist = dist;
      start = sample;
    }
  }
  const chosen: Array<{ x: number; y: number }> = [start];
  while (chosen.length < group.length) {
    let best = first;
    let bestDist = -1;
    for (const sample of samples) {
      let nearest = Number.POSITIVE_INFINITY;
      for (const picked of chosen) nearest = Math.min(nearest, Math.hypot(sample.x - picked.x, sample.y - picked.y));
      if (nearest > bestDist) {
        bestDist = nearest;
        best = sample;
      }
    }
    if (bestDist < 0.05) break;
    chosen.push(best);
  }
  for (let i = 0; i < chosen.length; i += 1) {
    const city = group[i];
    const point = chosen[i];
    if (!city || !point) continue;
    city.x = point.x;
    city.y = point.y;
  }
}

function relaxOnRing(group: CityDef[], ring: Array<[number, number]>): void {
  const span = ringSpan(ring);
  const goal = Math.min(MIN_CITY_SEP, Math.max(1.6, span / (group.length + 0.35)));
  for (let pass = 0; pass < 36; pass += 1) {
    let moved = false;
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];
        if (!a || !b) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist >= goal) continue;
        if (dist < 0.15) {
          dx = Math.cos((i + 1) * 1.7);
          dy = Math.sin((j + 1) * 1.3);
          dist = 1;
        }
        const push = (goal - dist) / 2;
        const ax = a.x - (dx / dist) * push;
        const ay = a.y - (dy / dist) * push;
        const bx = b.x + (dx / dist) * push;
        const by = b.y + (dy / dist) * push;
        if (!pointInRing(ax, ay, ring) || !pointInRing(bx, by, ring)) continue;
        a.x = ax;
        a.y = ay;
        b.x = bx;
        b.y = by;
        moved = true;
      }
    }
    if (!moved) break;
  }
}

function settleCities(cities: CityDef[], regions: RegionDef[]): void {
  const groups = new Map<string, CityDef[]>();
  for (const city of cities) {
    const list = groups.get(city.regionId) ?? [];
    list.push(city);
    groups.set(city.regionId, list);
  }
  for (const region of regions) {
    const group = groups.get(region.id) ?? [];
    for (const city of group) {
      if (pointInRegion(city.x, city.y, region)) continue;
      const gap = Math.min(...region.rings.map((ring) => edgeGap(city.x, city.y, ring)));
      if (gap > ISLET_GAP && region.r > 40 && !insideOther(city.x, city.y, regions, region.id)) {
        region.rings.push(isletRing(city.x, city.y, ISLET_RADIUS));
        continue;
      }
      const ring = nearestRing(region, city.x, city.y);
      const pulled = pullOnto(ring, city.x, city.y);
      city.x = pulled.x;
      city.y = pulled.y;
    }
    const byRing = new Map<number, CityDef[]>();
    for (const city of group) {
      let index = region.rings.findIndex((ring) => pointInRing(city.x, city.y, ring));
      if (index < 0) {
        const ring = nearestRing(region, city.x, city.y);
        const pulled = pullOnto(ring, city.x, city.y);
        city.x = pulled.x;
        city.y = pulled.y;
        index = Math.max(0, region.rings.indexOf(ring));
      }
      const list = byRing.get(index) ?? [];
      list.push(city);
      byRing.set(index, list);
    }
    for (const [index, list] of byRing) {
      const ring = region.rings[index];
      if (!ring || list.length < 2) continue;
      if (ringSpan(ring) < MIN_CITY_SEP) spreadFar(list, ring);
      else relaxOnRing(list, ring);
    }
  }
}

export function regionRings(region: RegionDef): Array<Array<[number, number]>> {
  return region.rings.length > 0 ? region.rings : [region.polygon];
}

export function pointInRing(x: number, y: number, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const current = ring[i];
    const previous = ring[j];
    if (!current || !previous) continue;
    const xi = current[0];
    const yi = current[1];
    const xj = previous[0];
    const yj = previous[1];
    const hit = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

export function pointInRegion(x: number, y: number, region: RegionDef): boolean {
  return regionRings(region).some((ring) => pointInRing(x, y, ring));
}

export function cityLabel(city: CityDef, world: BuiltWorld): string {
  const duplicated = world.cities.some((other) => other.id !== city.id && other.name === city.name);
  const region = world.regionById.get(city.regionId);
  const clashesWithRegion = world.regions.some((item) => item.name === city.name);
  if ((duplicated || clashesWithRegion) && region) return `${city.name}, ${region.name}`;
  return city.name;
}

function ringArea(ring: Array<[number, number]>): number {
  let area = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const current = ring[i];
    const next = ring[(i + 1) % ring.length];
    if (!current || !next) continue;
    area += current[0] * next[1] - next[0] * current[1];
  }
  return Math.abs(area) / 2;
}

function shorterSpan(region: RegionDef): number {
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

function occupiedByNeighbor(x: number, y: number, region: RegionDef, regions: readonly RegionDef[]): boolean {
  for (const other of regions) {
    if (other.id === region.id || other.continent !== region.continent) continue;
    if (pointInRegion(x, y, other)) return true;
  }
  return false;
}

/** Deepest interior point of the largest ring, skipping land that belongs to a neighbor. */
function deepestLand(region: RegionDef, regions: readonly RegionDef[]): { x: number; y: number } | null {
  let best: { x: number; y: number; depth: number; area: number } | null = null;
  for (const ring of region.rings) {
    const area = ringArea(ring);
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const point of ring) {
      minX = Math.min(minX, point[0]);
      minY = Math.min(minY, point[1]);
      maxX = Math.max(maxX, point[0]);
      maxY = Math.max(maxY, point[1]);
    }
    const steps = 40;
    for (let gy = 0; gy < steps; gy += 1) {
      for (let gx = 0; gx < steps; gx += 1) {
        const x = minX + ((maxX - minX) * (gx + 0.5)) / steps;
        const y = minY + ((maxY - minY) * (gy + 0.5)) / steps;
        if (!pointInRing(x, y, ring)) continue;
        if (occupiedByNeighbor(x, y, region, regions)) continue;
        const depth = edgeGap(x, y, ring);
        if (!best || area > best.area + 1 || (Math.abs(area - best.area) <= 1 && depth > best.depth)) {
          best = { x, y, depth, area };
        }
      }
    }
  }
  if (!best) return null;
  return { x: best.x, y: best.y };
}

function seatLabels(regions: RegionDef[]): void {
  const missed: string[] = [];
  for (const region of regions) {
    if (pointInRegion(region.x, region.y, region)) continue;
    const next = deepestLand(region, regions);
    if (next && pointInRegion(next.x, next.y, region) && !occupiedByNeighbor(next.x, next.y, region, regions)) {
      region.x = next.x;
      region.y = next.y;
      continue;
    }
    if (shorterSpan(region) >= ANCHOR_SLIVER_SPAN) missed.push(region.id);
  }
  if (missed.length > 0) throw new Error(`Namensanker außerhalb: ${missed.join(", ")}`);
}

/**
 * Gómez Palacio and Lerdo start on a sliver of the simplified Durango outline,
 * about 0.6 units apart, so coarse hit circles overlap even at maximum zoom.
 * These spots stay inside Durango, clear of the capital and of neighboring states.
 */
function spreadLaguna(cities: CityDef[]): void {
  const moves: Record<string, { x: number; y: number }> = {
    "Gómez Palacio": { x: -75, y: 295.4 },
    Lerdo: { x: -92.3, y: 302.6 },
  };
  for (const city of cities) {
    if (city.regionId !== "mx-dur") continue;
    const next = moves[city.name];
    if (!next) continue;
    city.x = next.x;
    city.y = next.y;
  }
}

function bfsTier(start: string, ids: Set<string>, adj: Map<string, Set<string>>): Map<string, number> {
  const tier = new Map<string, number>();
  const queue: string[] = [start];
  tier.set(start, 0);
  for (let i = 0; i < queue.length; i += 1) {
    const current = queue[i];
    if (!current) continue;
    const nextTier = (tier.get(current) ?? 0) + 1;
    for (const neighbor of adj.get(current) ?? []) {
      if (!ids.has(neighbor) || tier.has(neighbor)) continue;
      tier.set(neighbor, nextTier);
      queue.push(neighbor);
    }
  }
  return tier;
}

export function buildWorld(): BuiltWorld {
  const raw = parseRegions(REGION_LINES);
  const pairs = parseLinks(LINK_LINES);
  const errors: string[] = [];
  const idSet = new Set(raw.map((row) => row.id));
  const adj = new Map<string, Set<string>>();
  for (const id of idSet) adj.set(id, new Set());
  for (const [a, b] of pairs) {
    if (!idSet.has(a) || !idSet.has(b)) {
      errors.push(`Unbekannte Grenze ${a}–${b}`);
      continue;
    }
    if (a === b) {
      errors.push(`Grenze auf sich selbst: ${a}`);
      continue;
    }
    adj.get(a)?.add(b);
    adj.get(b)?.add(a);
  }

  const naIds = new Set([...idSet].filter((id) => continentOf(id) === "na"));
  const euIds = new Set([...idSet].filter((id) => continentOf(id) === "eu"));
  if (!naIds.has(START_NA)) errors.push(`Start ${START_NA} fehlt`);
  if (!euIds.has(START_EU)) errors.push(`Start ${START_EU} fehlt`);
  const naTier = bfsTier(START_NA, naIds, adj);
  const euTier = bfsTier(START_EU, euIds, adj);
  for (const id of naIds) {
    if (!naTier.has(id)) errors.push(`Nordamerika nicht erreichbar: ${id}`);
  }
  for (const id of euIds) {
    if (!euTier.has(id)) errors.push(`Europa nicht erreichbar: ${id}`);
  }
  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }

  const regions: RegionDef[] = [];
  const cities: CityDef[] = [];
  for (const row of raw) {
    const continent = continentOf(row.id);
    const tier = (continent === "eu" ? euTier : naTier).get(row.id) ?? 0;
    const shape = GEO[row.id];
    if (!shape) errors.push(`Keine Umrisse für ${row.id}`);
    const rings = (shape?.rings ?? []).map(asRing).filter((ring) => ring.length >= 3);
    const polygon = rings[0];
    if (!polygon) errors.push(`Leerer Umriss ${row.id}`);
    const placed = placeCities(row.id, row.cities);
    cities.push(...placed);
    const frameX = shape?.x ?? row.x;
    const frameY = shape?.y ?? row.y;
    regions.push({
      id: row.id,
      name: row.name,
      continent,
      x: frameX,
      y: frameY,
      frameX,
      frameY,
      r: shape?.r ?? row.r,
      tier,
      keyCost: baseKeyCost(row.id, tier),
      requiredLevel: requiredLevelForTier(tier),
      hue: hashString(row.id) % 360,
      neighbors: [...(adj.get(row.id) ?? [])].sort(),
      polygon: polygon ?? [],
      rings,
      cityIds: placed.map((city) => city.id),
    });
  }
  settleCities(cities, regions);
  spreadLaguna(cities);
  seatLabels(regions);
  if (errors.length > 0) throw new Error(errors.join("\n"));

  const citiesById = new Map(cities.map((city) => [city.id, city]));
  const regionById = new Map(regions.map((region) => [region.id, region]));
  const citiesByRegion = new Map<string, CityDef[]>();
  for (const city of cities) {
    const list = citiesByRegion.get(city.regionId) ?? [];
    list.push(city);
    citiesByRegion.set(city.regionId, list);
  }
  return { regions, cities, citiesById, regionById, citiesByRegion };
}

export const WORLD: BuiltWorld = buildWorld();
