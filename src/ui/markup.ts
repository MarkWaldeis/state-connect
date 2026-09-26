import type { GameSave, PanelId, TutorialStep } from "../core/types";
import { assertNever } from "../core/types";
import { continentLabel, esc, formatCoins, formatDuration, formatPct, formatPlay, rarityLabel } from "../core/format";
import {
  BASE_SPEED,
  CITY_MAX,
  COMPLETION_KEYS,
  EUROPE_LEVEL,
  EUROPE_OPEN_REGIONS,
  MAX_QUEST_KEYS,
  MAX_QUEST_TICKETS,
  STARTER_TICKETS,
  keyPrice,
} from "../data/balance";
import { bonusLabel, CARD_DEFS } from "../data/cards";
import { cityLabel, type BuiltWorld } from "../data/world";
import {
  bigChestCost,
  carLevel,
  cityProfit,
  digSeconds,
  incomeMul,
  l1Cost,
  smallChestCost,
  speedPx,
  upgradeCost,
  vehicleCount,
  xpMul,
  xpNeed,
} from "../game/economy";
import { milestoneList } from "../game/milestones";
import { meshProgress, openCount, touchesOpen, unfinishedOpen } from "../game/network";

export interface HudBits {
  income: string;
  bonusLabel: string;
  bonusReady: boolean;
}

function mult(n: number): string {
  return `×${n.toFixed(2).replace(".", ",")}`;
}

export function menuHtml(resume: boolean, world: BuiltWorld): string {
  return `
    <div class="menu-art" aria-hidden="true">
      <svg viewBox="0 0 420 520" class="atlas">
        <rect x="24" y="36" width="300" height="420" rx="28" class="sheet" />
        <path d="M70 150 C140 90 180 210 250 130" class="road" />
        <path d="M120 250 C190 210 200 320 290 280" class="road" />
        <g class="town" transform="translate(70 150)"><path d="M0 18 L18 -8 L36 18 Z"/><rect x="6" y="18" width="24" height="22" rx="2"/></g>
        <g class="town alt" transform="translate(232 112)"><path d="M0 18 L18 -8 L36 18 Z"/><rect x="6" y="18" width="24" height="22" rx="2"/></g>
        <g class="town" transform="translate(104 250)"><path d="M0 18 L18 -8 L36 18 Z"/><rect x="6" y="18" width="24" height="22" rx="2"/></g>
        <g class="town alt" transform="translate(270 262)"><path d="M0 18 L18 -8 L36 18 Z"/><rect x="6" y="18" width="24" height="22" rx="2"/></g>
        <circle class="menu-car" r="7" cx="0" cy="0" />
      </svg>
      <p class="stamp">Netz</p>
    </div>
    <div class="menu-copy">
      <p class="eyebrow">Unabhängiges Fan-Remake</p>
      <h1>State Connect<span>: Traffic Control</span></h1>
      <p class="lede">Zieh Straßen zwischen den Städten. Die Wagen fahren von allein, bringen Münzen und öffnen das nächste Gebiet.</p>
      <p class="meta">${world.regions.length} Gebiete · ${world.cities.length} Städte · Nordamerika und Europa</p>
      <div class="menu-actions">
        <button type="button" class="primary" data-act="play">${resume ? "Fortsetzen" : "Spielen"}</button>
        <button type="button" data-act="open-panel" data-panel="help">Anleitung</button>
        <button type="button" data-act="open-panel" data-panel="settings">Einstellungen</button>
      </div>
    </div>
  `;
}

export function hudHtml(save: GameSave, world: BuiltWorld, income: string): string {
  const mesh = meshProgress(save, world, save.continent);
  const need = xpNeed(save.level);
  const pct = Math.max(0, Math.min(100, (save.xp / need) * 100));
  const tempo = speedPx(save) / BASE_SPEED;
  return `
    <div class="hud-row">
      <button type="button" class="icon" data-act="pause" aria-label="Pause">Pause</button>
      <div class="brand">
        <strong>State Connect</strong>
        <span>${esc(continentLabel(save.continent))} · ${formatPct(mesh.done, mesh.total)}</span>
      </div>
      <button type="button" class="icon" data-act="toggle-sound">${save.sound ? "Ton an" : "Ton aus"}</button>
    </div>
    <div class="stats">
      <span class="coin"><b>${formatCoins(save.coins)}</b> Münzen</span>
      <span class="key"><b>${save.keys}</b> Schlüssel</span>
      <span class="lvl">Stufe <b>${save.level}</b></span>
    </div>
    <div class="xp" aria-hidden="true"><span style="width:${pct}%"></span></div>
    <p class="rates">Tempo ${mult(tempo)} · Lohn ${mult(incomeMul(save))} · Erfahrung ${mult(xpMul(save))} · ${esc(income)}/s</p>
  `;
}

export function dockHtml(bits: HudBits, abriss: boolean): string {
  return `
    <button type="button" data-act="open-panel" data-panel="garage">Garage</button>
    <button type="button" data-act="open-panel" data-panel="inventory">Karten</button>
    <button type="button" data-act="open-panel" data-panel="quests">Aufträge</button>
    <button type="button" data-act="claim-bonus" class="${bits.bonusReady ? "ready" : ""}">${esc(bits.bonusLabel)}</button>
    <button type="button" data-act="open-panel" data-panel="more" class="${abriss ? "armed" : ""}">Mehr</button>
  `;
}

export function tutorialHtml(step: TutorialStep): string {
  const copy = tutorialCopy(step);
  return `
    <p class="kicker">Erste Fahrt</p>
    <h2>${esc(copy.title)}</h2>
    <p>${esc(copy.body)}</p>
    <div class="row">
      ${copy.next ? `<button type="button" class="primary" data-act="tutorial-next">Weiter</button>` : ""}
      <button type="button" data-act="tutorial-skip">Überspringen</button>
    </div>
  `;
}

function tutorialCopy(step: TutorialStep): { title: string; body: string; next: boolean } {
  switch (step) {
    case -1:
      return { title: "", body: "", next: false };
    case 0:
      return {
        title: "Zieh eine Straße",
        body: "Zieh von einer leuchtenden Stadt zur anderen. Maus oder Finger, beides gilt.",
        next: false,
      };
    case 1:
      return {
        title: "Die Wagen fahren selbst",
        body: "Jeder Halt an einer Stadt bringt Münzen. Es gibt kein Einkommen, solange der Tab zu ist.",
        next: true,
      };
    case 2:
      return {
        title: "Stadt ausbauen",
        body: "Tippe eine Stadt. Ausbauen erhöht Wagenzahl und Lohn, bis Stufe 6.",
        next: true,
      };
    case 3:
      return {
        title: "Garage",
        body: "Unten in der Garage kaufst du Wagen. Drei gleiche Stufen werden zur nächsten. Das hebt Tempo und Lohn.",
        next: true,
      };
    case 4:
      return {
        title: "Neue Gebiete",
        body: "Nachbargebiete kosten Schlüssel und einen Bagger von mehreren Minuten. Fertig ist ein Gebiet, wenn darin jede Stadt mit jeder verbunden ist. Der Straßenpreis gehört zum Gebiet: große Gebiete früh öffnen.",
        next: true,
      };
    default: {
      const unexpected: never = step;
      return assertNever(unexpected);
    }
  }
}

export function sheetHtml(
  panel: PanelId,
  save: GameSave,
  world: BuiltWorld,
  selectedCity: string | null,
  selectedRoad: string | null,
  selectedRegion: string | null,
  highlightTier: number | null,
  regionChoices: string[] | null = null,
): string {
  switch (panel) {
    case "garage":
      return garageHtml(save, highlightTier);
    case "inventory":
      return inventoryHtml(save);
    case "quests":
      return questsHtml(save);
    case "goals":
      return goalsHtml(save);
    case "world":
      return worldHtml(save, world);
    case "settings":
      return settingsHtml(save);
    case "help":
      return helpHtml();
    case "city":
      return cityHtml(save, world, selectedCity);
    case "region":
      if (regionChoices && regionChoices.length > 1) return regionPickHtml(world, regionChoices);
      return regionHtml(save, world, selectedRegion);
    case "road":
      return roadHtml(save, world, selectedRoad);
    case "more":
      return moreHtml(save);
    default: {
      const unexpected: never = panel;
      return assertNever(unexpected);
    }
  }
}

function head(title: string, sub: string): string {
  return `<header class="sheet-head"><div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div><button type="button" data-act="close-panel" aria-label="Schließen">Schließen</button></header>`;
}

function carGlyph(tier: number): string {
  const skin = ((tier - 1) % 4) + 1;
  return `<svg class="glyph g${skin}" viewBox="0 0 64 32" aria-hidden="true"><rect x="4" y="12" width="40" height="12" rx="4"/><rect x="36" y="6" width="16" height="12" rx="3"/><circle cx="16" cy="26" r="4"/><circle cx="46" cy="26" r="4"/></svg>`;
}

function garageHtml(save: GameSave, highlightTier: number | null): string {
  const level = carLevel(save);
  const cost = l1Cost(save);
  const afford = Math.max(0, Math.floor(save.coins / Math.max(1, cost)));
  const maxBuy = Math.min(1000, afford);
  const rows = Object.entries(save.bins)
    .map(([lv, count]) => ({ lv: Number(lv), count }))
    .filter((row) => row.count > 0)
    .sort((a, b) => a.lv - b.lv);
  const board = rows
    .map((row) => {
      const shown = Math.min(12, row.count);
      const tokens = Array.from({ length: shown }, (_, index) => {
        const fresh = highlightTier === row.lv && index === shown - 1;
        return `<span class="token tier-${((row.lv - 1) % 6) + 1} ${fresh ? "fresh" : ""}">${carGlyph(row.lv)}</span>`;
      }).join("");
      const extra = row.count > shown ? `<span class="more">+${row.count - shown}</span>` : "";
      return `<section class="tier-row">
        <header><span>Stufe ${row.lv}</span><b>${row.count}</b></header>
        <div class="slots">${tokens}${extra}</div>
        <button type="button" data-act="merge-tier" data-n="${row.lv}" ${row.count >= 3 ? "" : "disabled"}>Drei zu Stufe ${row.lv + 1}</button>
      </section>`;
    })
    .join("");
  return `
    ${head("Garage", `Fahrzeugstufe ${level}`)}
    <p class="note">Drei gleiche Wagen werden einer der nächsten Stufe. Tempo, Lohn und Erfahrung hängen an dieser Stufe. Der Preis gilt pro Kauf und steigt nach der Zusammenführung.</p>
    <p class="rates">Tempo ${mult(speedPx(save) / BASE_SPEED)} · Lohn ${mult(incomeMul(save))} · Erfahrung ${mult(xpMul(save))}</p>
    <div class="board">${board || "<p>Noch keine Wagen auf dem Brett.</p>"}</div>
    <p class="price">Ein Wagen der Stufe 1 kostet ${formatCoins(cost)}.</p>
    <div class="row wrap">
      <button type="button" class="primary" data-act="buy-cars" data-n="1">Kaufen ×1</button>
      <button type="button" data-act="buy-cars" data-n="10">×10</button>
      <button type="button" data-act="buy-cars" data-n="100">×100</button>
      <button type="button" data-act="buy-cars" data-n="${Math.max(1, maxBuy)}" ${maxBuy < 1 ? "disabled" : ""}>Max</button>
    </div>
  `;
}

function inventoryHtml(save: GameSave): string {
  const cards = CARD_DEFS.map((def) => {
    const rank = save.cards[def.id] ?? 0;
    const dupes = save.cardDupes[def.id] ?? 0;
    const owned = rank > 0;
    const need = rank >= 5 ? 0 : Math.max(1, rank);
    const progress = owned && rank < 5 ? `${dupes}/${need} zum nächsten Rang` : owned ? "Maximal" : "Noch nicht gezogen";
    return `<article class="card rarity-${def.rarity} ${owned ? "owned" : "locked"}">
      <p class="rarity">${esc(rarityLabel(def.rarity))}</p>
      <h3>${esc(def.name)}</h3>
      <p>${owned ? esc(bonusLabel(def.kind, def.perRank, rank)) : esc(def.blurb)}</p>
      <p class="progress">${esc(progress)}</p>
      <div class="pips">${[1, 2, 3, 4, 5].map((pip) => `<i class="${pip <= rank ? "on" : ""}"></i>`).join("")}</div>
    </article>`;
  }).join("");
  return `
    ${head("Karten", "Passive Boni aus Truhen")}
    <div class="card-grid">${cards}</div>
    <div class="row wrap">
      <button type="button" class="primary" data-act="chest" data-chest="small">Kleine Truhe · ${formatCoins(smallChestCost(save))}</button>
      <button type="button" data-act="chest" data-chest="big">Große Truhe · ${bigChestCost()} Kristalle</button>
    </div>
    <p class="note">Kristalle: ${save.crystals}. Tickets: ${save.tickets}. Chancen und Kartenwerte sind Platzhalter, keine offiziellen Zahlen.</p>
  `;
}

function questsHtml(save: GameSave): string {
  const items = save.quests
    .map((quest) => {
      const done = quest.progress >= quest.target;
      const rewards = [
        `${formatCoins(quest.rewardCoins)} Münzen`,
        quest.rewardCrystals ? `${quest.rewardCrystals} Kristall` : "",
        quest.rewardKeys ? `${quest.rewardKeys} Schlüssel` : "",
        quest.rewardTickets ? `${quest.rewardTickets} Ticket` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      return `<article class="quest ${done ? "done" : ""}">
        <h3>${esc(quest.text)}</h3>
        <div class="bar"><span style="width:${Math.min(100, (quest.progress / quest.target) * 100)}%"></span></div>
        <p>${formatCoins(quest.progress)} / ${formatCoins(quest.target)} · ${esc(rewards)}</p>
        <button type="button" class="primary" data-act="claim-quest" data-id="${esc(quest.id)}" ${done ? "" : "disabled"}>Abholen</button>
      </article>`;
    })
    .join("");
  return `${head("Aufträge", "Kurze Ziele, danach kommt ein neuer Satz")}${items}`;
}

function goalsHtml(save: GameSave): string {
  const run = milestoneList().filter((milestone) => !milestone.keep);
  const kept = milestoneList().filter((milestone) => milestone.keep);
  const list = (items: typeof run) =>
    items
      .map((milestone) => {
        const done = save.stats.milestones.includes(milestone.id);
        return `<li class="${done ? "done" : ""}"><span>${esc(milestone.text)}</span><b>${done ? "fertig" : `${milestone.crystals} Krist.`}</b></li>`;
      })
      .join("");
  return `${head("Ziele", "Laufziele starten mit der leeren Karte")}<h3>Dieser Lauf</h3><ul class="goals">${list(run)}</ul><h3>Sammlung</h3><ul class="goals">${list(kept)}</ul>`;
}

function worldHtml(save: GameSave, world: BuiltWorld): string {
  const na = meshProgress(save, world, "na");
  const eu = meshProgress(save, world, "eu");
  const open = openCount(save, world, "na");
  const euLock = save.europeUnlocked
    ? ""
    : `<p class="note">Europa öffnet ab Stufe ${EUROPE_LEVEL} und ${EUROPE_OPEN_REGIONS} offenen Gebieten in Nordamerika. Jetzt: Stufe ${save.level}, ${open} Gebiete.</p>`;
  return `
    ${head("Weltkarte", "Beide Kontinente rechnen weiter")}
    ${euLock}
    <div class="continents">
      <button type="button" data-act="select-continent" data-c="na" class="${save.continent === "na" ? "current" : ""}">
        <strong>Nordamerika</strong>
        <span>${formatPct(na.done, na.total)} verbunden</span>
      </button>
      <button type="button" data-act="select-continent" data-c="eu" ${save.europeUnlocked ? "" : "disabled"}>
        <strong>Europa</strong>
        <span>${save.europeUnlocked ? `${formatPct(eu.done, eu.total)} verbunden` : "Noch zu"}</span>
      </button>
    </div>
  `;
}

function settingsHtml(save: GameSave): string {
  return `
    ${head("Einstellungen", "Kein Konto, alles bleibt in diesem Browser")}
    <div class="row wrap">
      <button type="button" data-act="toggle-sound">${save.sound ? "Ton ausschalten" : "Ton einschalten"}</button>
      ${save.starterClaimed ? "" : `<button type="button" data-act="claim-starter">Startpaket holen</button>`}
    </div>
    <p class="note">Spielzeit in dieser Sitzungsreihe: ${formatPlay(save.stats.playSeconds)}. Münzen laufen nur, solange der Tab sichtbar und nicht pausiert ist.</p>
    <div class="row wrap">
      <button type="button" data-act="reset-run">Lauf zurücksetzen</button>
      <button type="button" data-act="reset-all">Alles löschen</button>
    </div>
    <p class="note">Lauf zurücksetzen leert Karte, Münzen, Stufe, Garage und die Ziele dieses Laufs. Kristalle aus diesen Zielen gehen mit. Karten und die Sammlung bleiben. Alles löschen ist ein neuer Spielstand.</p>
  `;
}

function helpHtml(): string {
  return `
    ${head("Anleitung", "So funktioniert das Netz")}
    <div class="help">
      <h3>Straßen</h3>
      <p>Zieh von Stadt zu Stadt im selben Gebiet oder zwischen Nachbargebieten, nicht quer über die Karte. Die Wagen gehören den Städten. Abreißen geht nur, wenn Abriss unter Mehr an ist: dann entfernt ein Tipp die Straße.</p>
      <h3>Städte</h3>
      <p>Jede Stadt hat bis zu sechs Ausbaustufen. Volle Städte schicken bis zu neun Wagen. Gleichnamige Städte tragen den Gebietsnamen.</p>
      <h3>Schlüssel und Bagger</h3>
      <p>Ein Gebiet ist fertig, wenn jede Stadt mit jeder anderen im Gebiet verbunden ist. Dafür gibt es ${COMPLETION_KEYS} Schlüssel. Es läuft immer nur ein Bagger, auch auf dem anderen Kontinent zählt seine Zeit. Frühe Gebiete dauern wenige Minuten, späte etwa 20. Das Startpaket hat ${STARTER_TICKETS} Ticket. Aufträge geben höchstens ${MAX_QUEST_TICKETS} weitere Tickets, nicht bei jedem Ausbau. Die meisten Gebiete kosten 1 oder 2 Schlüssel, abgelegene höchstens 4. Wer viele Gebiete öffnet, ohne die Netze fertigzubauen, zahlt einen Aufschlag und kann ohne Schlüssel dastehen. Fertige Netze und bis zu ${MAX_QUEST_KEYS} Auftrags-Schlüssel holen dich da wieder raus. Irland ist beim Europa-Start frei.</p>
      <h3>Preis</h3>
      <p>Der Straßenpreis hängt daran, als wievieltes Gebiet du dieses geöffnet hast. Die ersten Öffnungen verdoppeln ihn ungefähr. Danach steigt er stärker, auch wenn du Bagger mit Tickets überspringst. Ein später geöffnetes kleines Gebiet wird teuer, Texas bleibt beim Preis, den es beim Öffnen hatte. Zwischen Nachbargebieten gibt es mindestens eine Straße. Nunavut–Québec, Finnland–Norwegen und die Nordwest-Territorien–Saskatchewan dürfen länger sein. Quer über die Karte, etwa Seattle–Miami, geht nicht.</p>
      <h3>Garage und Karten</h3>
      <p>Auf dem Brett werden drei gleiche Wagen zu einem der nächsten Stufe. Tempo, Lohn und Erfahrung steigen mit. Der Preis gilt je Kauf und steigt nach der Zusammenführung. Karten aus Truhen sind Platzhalter. Kleine Truhe: 70 % gewöhnlich, 22 % selten, 7 % episch, 1 % legendär. Große Truhe: 40 / 35 / 18 / 7. Das sind keine offiziellen Chancen.</p>
      <h3>Zwei Karten</h3>
      <p>Nordamerika startet in Washington. Europa kommt erst nach einer hohen Stufe und vielen offenen Gebieten. Beide Karten rechnen weiter, wenn du wechselst: Wagen auf dem anderen Kontinent fahren und zahlen mit. Hundert Prozent heißt: in jedem Gebiet sind alle Städte untereinander verbunden. Liegen mehrere geschlossene Gebiete unter dem Finger, kommt eine Liste statt des falschen Staats.</p>
      <h3>Bedienung</h3>
      <p>Ziehen auf leerer Karte verschiebt die Ansicht, das Mausrad oder die Plus- und Minus-Tasten zoomen, zwei Finger zoomen auf dem Handy. Leertaste oder Pause hält an. F zeigt den ganzen Kontinent. Es gibt keine Niederlage: fehlt Geld, fahren die Wagen weiter, Aufträge und der Münzbonus helfen.</p>
    </div>
  `;
}

function cityHtml(save: GameSave, world: BuiltWorld, cityId: string | null): string {
  const city = cityId ? world.citiesById.get(cityId) : undefined;
  if (!city) return `${head("Stadt", "Nichts gewählt")}<p>Tippe eine offene Stadt.</p>`;
  const region = world.regionById.get(city.regionId);
  const level = save.cityLevels[city.id] ?? 0;
  const openIndex = Math.max(0, region ? (save.regions[region.id]?.openIndex ?? 0) : 0);
  const cost = upgradeCost(level, region?.tier ?? 0, openIndex);
  const maxed = level >= CITY_MAX;
  return `
    ${head(cityLabel(city, world), region?.name ?? "Stadt")}
    <p class="note">Stufe ${level} von ${CITY_MAX}. Wagen: ${vehicleCount(level)}. Lohn pro Halt: ${formatCoins(cityProfit(level, save))}.</p>
    <button type="button" class="primary" data-act="upgrade-city" ${maxed ? "disabled" : ""}>
      ${maxed ? "Voll ausgebaut" : `Ausbauen · ${formatCoins(cost)}`}
    </button>
  `;
}

function regionHtml(save: GameSave, world: BuiltWorld, regionId: string | null): string {
  const region = regionId ? world.regionById.get(regionId) : undefined;
  if (!region) return `${head("Gebiet", "Nichts gewählt")}<p>Tippe ein geschlossenes Gebiet.</p>`;
  const state = save.regions[region.id];
  const neighbor = touchesOpen(save, world, region.id);
  const seconds = digSeconds(region.tier, save);
  let body = "";
  if (!state || state.status === "locked") {
    const levelOk = save.level >= region.requiredLevel;
    const unfinished = unfinishedOpen(save, world, region.continent);
    const price = keyPrice(region.keyCost, unfinished);
    const keyOk = save.keys >= price;
    const surcharge = price > region.keyCost ? ` Mit Aufschlag ${price} statt ${region.keyCost}, weil offene Netze noch fehlen.` : "";
    body = `
      <p class="note">${region.cityIds.length} Städte. Schlüsselpreis ${price}.${surcharge} Bagger etwa ${formatDuration(seconds)}. Erfordert Stufe ${region.requiredLevel}.</p>
      <p class="note">${neighbor ? "Liegt an deinem Netz." : "Noch kein offener Nachbar."} ${levelOk ? "" : "Deine Stufe reicht noch nicht."}</p>
      <button type="button" class="primary" data-act="start-dig" ${neighbor && levelOk && keyOk ? "" : "disabled"}>Bagger starten</button>
    `;
  } else if (state.status === "dig") {
    body = `
      <p class="note">Bagger noch ${formatDuration(state.digLeft)}. Tickets: ${save.tickets}.</p>
      <button type="button" class="primary" data-act="skip-dig" ${save.tickets > 0 ? "" : "disabled"}>Mit Ticket überspringen</button>
    `;
  } else {
    body = `<p class="note">${state.completed ? "Alle Städte sind untereinander verbunden." : "Noch fehlt mindestens eine Straße innerhalb des Gebiets."}</p>`;
  }
  return `${head(region.name, continentLabel(region.continent))}${body}<p class="note">Der Straßenpreis dieses Gebiets bleibt so, wie er beim Öffnen war. Ein Bagger arbeitet allein.</p>`;
}

function regionPickHtml(world: BuiltWorld, ids: readonly string[]): string {
  const buttons = ids
    .map((id) => {
      const name = world.regionById.get(id)?.name ?? id;
      return `<button type="button" data-act="pick-region" data-id="${esc(id)}">${esc(name)}</button>`;
    })
    .join("");
  return `${head("Welches Gebiet?", "Mehrere Gebiete liegen unter dem Finger.")}<div class="pick-list">${buttons}</div>`;
}

function roadHtml(save: GameSave, world: BuiltWorld, roadId: string | null): string {
  if (!roadId || !save.roads.includes(roadId)) {
    return `${head("Straße", "Nichts gewählt")}<p>Tippe eine Straße, um sie zu entfernen.</p>`;
  }
  const index = roadId.indexOf("|");
  const a = world.citiesById.get(roadId.slice(0, index));
  const b = world.citiesById.get(roadId.slice(index + 1));
  return `
    ${head("Straße", `${a?.name ?? "Stadt"} – ${b?.name ?? "Stadt"}`)}
    <p class="note">Entfernen gibt kein Geld zurück. Der Schlüssel eines fertigen Gebiets bleibt.</p>
    <button type="button" class="primary" data-act="remove-road">Straße entfernen</button>
  `;
}

function moreHtml(save: GameSave): string {
  return `
    ${head("Mehr", save.abriss ? "Abriss ist an: Straße antippen" : "Karte, Ziele, Pause")}
    <div class="row wrap">
      <button type="button" data-act="open-panel" data-panel="world">Weltkarte</button>
      <button type="button" data-act="open-panel" data-panel="goals">Ziele</button>
      <button type="button" data-act="open-panel" data-panel="help">Anleitung</button>
      <button type="button" data-act="open-panel" data-panel="settings">Einstellungen</button>
      <button type="button" data-act="abriss">${save.abriss ? "Abriss aus" : "Abriss an"}</button>
      <button type="button" data-act="pause">Pause</button>
    </div>
  `;
}

export function modalHtml(kind: "pause" | "welcome" | "starter" | "run" | "all", detail: string): string {
  switch (kind) {
    case "pause":
      return `<div class="modal-card"><h2>Pause</h2><p>Die Wagen warten.</p><div class="row wrap"><button type="button" class="primary" data-act="resume">Weiter</button><button type="button" data-act="open-panel" data-panel="settings">Einstellungen</button><button type="button" data-act="open-panel" data-panel="help">Anleitung</button></div></div>`;
    case "welcome":
      return `<div class="modal-card"><h2>Willkommen zurück</h2><p>Dreifacher Rückkehrbonus: <b>${esc(detail)}</b>. Das ist eine Kiste, nicht dein ganzes Guthaben, und es gab keinen Verdienst während der Abwesenheit.</p><button type="button" class="primary" data-act="claim-welcome">Bonus nehmen</button></div>`;
    case "starter":
      return `<div class="modal-card"><h2>Startpaket</h2><p>250 Münzen, 3 Kristalle, 1 Ticket. Im Original ein kleines Kaufangebot, hier einmal gratis.</p><div class="row wrap"><button type="button" class="primary" data-act="claim-starter">Nehmen</button><button type="button" data-act="dismiss-starter">Nicht jetzt</button></div></div>`;
    case "run":
      return `<div class="modal-card"><h2>Lauf zurücksetzen?</h2><p>Karte, Münzen, Stufe, Garage und die Ziele dieses Laufs gehen auf Anfang. Kristalle aus diesen Zielen gehen mit. Karten bleiben.</p><div class="row wrap"><button type="button" class="primary" data-act="confirm-yes">Zurücksetzen</button><button type="button" data-act="confirm-no">Abbrechen</button></div></div>`;
    case "all":
      return `<div class="modal-card"><h2>Alles löschen?</h2><p>Der komplette Spielstand in diesem Browser wird entfernt.</p><div class="row wrap"><button type="button" class="primary" data-act="confirm-yes">Löschen</button><button type="button" data-act="confirm-no">Abbrechen</button></div></div>`;
    default: {
      const unexpected: never = kind;
      return assertNever(unexpected);
    }
  }
}
