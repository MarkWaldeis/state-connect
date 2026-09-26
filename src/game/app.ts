import type { CardId, ContinentId, GameSave, PanelId } from "../core/types";
import { assertNever } from "../core/types";
import { continentLabel, formatCoins, formatDuration } from "../core/format";
import {
  BONUS_COOLDOWN_MS,
  CITY_MAX,
  COARSE_HIT_PX,
  COMPLETION_KEYS,
  EUROPE_LEVEL,
  EUROPE_OPEN_REGIONS,
  MAX_ZOOM,
  MIN_ZOOM,
  START_EU,
  START_NA,
  STARTER_TICKETS,
  keyPrice,
} from "../data/balance";
import { cardDef, cardsOfRarity, rollRarity } from "../data/cards";
import { WORLD, regionRings, type BuiltWorld } from "../data/world";
import type { Action } from "./actions";
import { parseAction } from "./actions";
import { AudioBus } from "./audio";
import { frameBox, focusZoom, minSeparation } from "./focus";
import { mergeOnce } from "./garage";
import {
  bigChestCost,
  digSeconds,
  l1Cost,
  quoteRoad,
  smallChestCost,
  upgradeCost,
  xpNeed,
} from "./economy";
import { collectMilestones, milestoneById, runMilestoneCrystals } from "./milestones";
import {
  connectedCityIds,
  openCount,
  rebuildLinks,
  refreshCompletions,
  roadKey,
  splitRoad,
  touchesOpen,
  unfinishedOpen,
} from "./network";
import { closedRegionHits } from "./pick";
import { addQuestProgress, fillQuests } from "./quests";
import { renderFrame, screenToWorld } from "./render";
import { clearSave, loadSave, newGame, persistSave } from "./save";
import { stepSim, type Floater, type LiveCar } from "./sim";
import { dockHtml, hudHtml, menuHtml, modalHtml, sheetHtml, tutorialHtml } from "../ui/markup";

interface PointerPoint {
  x: number;
  y: number;
}

export class Game {
  private save: GameSave;
  private readonly world: BuiltWorld = WORLD;
  private readonly audio = new AudioBus();
  private cars: LiveCar[] = [];
  private floaters: Floater[] = [];
  private links = new Map<string, string[]>();
  private connected = new Set<string>();
  private lastFloat = new Map<string, number>();
  private menu = true;
  private paused = false;
  private pauseMenu = false;
  private panel: PanelId | null = null;
  private selectedCity: string | null = null;
  private selectedRoad: string | null = null;
  private selectedRegion: string | null = null;
  private confirm: "run" | "all" | null = null;
  private offerStarter = false;
  private incomePerSec = 0;
  private earnWindow: Array<{ t: number; v: number }> = [];
  private toasts: Array<{ text: string; life: number }> = [];
  private pointers = new Map<number, PointerPoint>();
  private gesture: "none" | "pan" | "road" | "pinch" = "none";
  private gestureFrom: string | null = null;
  private downRoad: string | null = null;
  private downRegions: string[] = [];
  private regionChoices: string[] | null = null;
  private startX = 0;
  private startY = 0;
  private panX = 0;
  private panY = 0;
  private pinchDist = 0;
  private pinchZoom = 1;
  private dragFrom: string | null = null;
  private dragAt: { x: number; y: number } | null = null;
  private dragTarget: string | null = null;
  private dragOk = false;
  private dragScreen: PointerPoint | null = null;
  private tutorialBaseline = 0;
  private simSave = 0;
  private simDirty = false;
  private highlightTier: number | null = null;
  private highlightUntil = 0;
  private milestoneTimer = 0;
  private uiTimer = 0;
  private lastSheet = "";
  private lastHud = "";
  private lastDock = "";
  private lastTutorial = "";
  private lastModal = "";
  private menuStamp = "";
  private last = 0;
  private hidden = false;
  private readonly canvas: HTMLCanvasElement;
  private readonly hud: HTMLElement;
  private readonly dock: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly tutorial: HTMLElement;
  private readonly toastsEl: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly menuEl: HTMLElement;
  private readonly dragLabel: HTMLElement;

  constructor(root: HTMLElement) {
    const canvas = root.querySelector<HTMLCanvasElement>("#map");
    const hud = root.querySelector<HTMLElement>("#hud");
    const dock = root.querySelector<HTMLElement>("#dock");
    const sheet = root.querySelector<HTMLElement>("#sheet");
    const tutorial = root.querySelector<HTMLElement>("#tutorial");
    const toastsEl = root.querySelector<HTMLElement>("#toasts");
    const modal = root.querySelector<HTMLElement>("#modal");
    const menuEl = root.querySelector<HTMLElement>("#menu");
    const dragLabel = root.querySelector<HTMLElement>("#draglabel");
    if (!canvas || !hud || !dock || !sheet || !tutorial || !toastsEl || !modal || !menuEl || !dragLabel) {
      throw new Error("Die Spielfläche ist unvollständig.");
    }
    this.canvas = canvas;
    this.hud = hud;
    this.dock = dock;
    this.sheet = sheet;
    this.tutorial = tutorial;
    this.toastsEl = toastsEl;
    this.modal = modal;
    this.menuEl = menuEl;
    this.dragLabel = dragLabel;
    this.save = loadSave(this.world);
    this.audio.enabled = this.save.sound;
    this.links = rebuildLinks(this.save.roads);
    this.connected = connectedCityIds(this.save.roads);
    if (this.save.tutorialStep === -1 && !this.save.starterClaimed && !this.save.starterDismissed) {
      this.offerStarter = true;
    }
  }

  start(): void {
    this.bind();
    this.resize();
    this.paintMenu();
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private bind(): void {
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("keydown", (event) => this.onKey(event));
    window.addEventListener("pointerdown", () => this.audio.resume(), { once: false });
    window.addEventListener("beforeunload", () => this.flushSave());
    document.addEventListener("visibilitychange", () => {
      this.hidden = document.hidden;
      if (document.hidden) this.flushSave();
      else this.last = performance.now();
    });
    this.canvas.addEventListener("pointerdown", (event) => this.onPointerDown(event));
    this.canvas.addEventListener("pointermove", (event) => this.onPointerMove(event));
    this.canvas.addEventListener("pointerup", (event) => this.onPointerUp(event));
    this.canvas.addEventListener("pointercancel", (event) => this.onPointerUp(event));
    this.canvas.addEventListener("wheel", (event) => this.onWheel(event), { passive: false });
    const app = this.canvas.parentElement;
    app?.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest<HTMLElement>("[data-act]");
      if (!button || button.hasAttribute("disabled")) return;
      const action = parseAction(button);
      if (!action) return;
      this.audio.resume();
      this.dispatch(action);
    });
  }

  private frame = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const running = !this.menu && !this.paused && !this.hidden;
    if (running) {
      this.save.stats.playSeconds += dt;
      const result = stepSim(this.world, this.save, this.cars, this.floaters, this.links, dt, now, this.lastFloat);
      if (result.earned > 0) this.earnWindow.push({ t: now, v: result.earned });
      if (result.arrivals > 0) this.audio.coin();
      this.updateDig(dt);
      this.checkLevel();
      if (this.save.tutorialStep === 1 && this.save.stats.coinsEarned > this.tutorialBaseline) {
        this.save.tutorialStep = 2;
      }
      this.simDirty = true;
      this.milestoneTimer += dt;
      if (this.milestoneTimer > 1.2) {
        this.milestoneTimer = 0;
        this.grantMilestones();
        this.checkEurope();
      }
    }
    if (this.highlightTier !== null && now > this.highlightUntil) this.highlightTier = null;
    if (this.simDirty) {
      this.simSave += dt;
      if (this.simSave > 0.35) {
        this.simSave = 0;
        this.simDirty = false;
        this.flushSave();
      }
    }
    this.earnWindow = this.earnWindow.filter((entry) => now - entry.t < 4000);
    const sum = this.earnWindow.reduce((total, entry) => total + entry.v, 0);
    this.incomePerSec = sum / 4;
    for (const toast of this.toasts) toast.life -= dt;
    this.toasts = this.toasts.filter((toast) => toast.life > 0);
    this.render();
    this.uiTimer += dt;
    if (this.uiTimer > 0.2) {
      this.uiTimer = 0;
      this.paintUi();
    }
    requestAnimationFrame(this.frame);
  };

  private resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
  }

  private render(): void {
    const tutorialCities =
      this.save.tutorialStep === 0
        ? (this.world.regionById.get("na-wa")?.cityIds.slice(0, 2) ?? [])
        : [];
    renderFrame(this.canvas, {
      world: this.world,
      save: this.save,
      cars: this.cars,
      floaters: this.floaters,
      hoverCity: this.dragTarget,
      selectedCity: this.selectedCity,
      selectedRoad: this.selectedRoad,
      dragFrom: this.dragFrom,
      dragAt: this.dragAt,
      dragTarget: this.dragTarget,
      dragOk: this.dragOk,
      tutorialCities,
      now: performance.now(),
    });
  }

  private paintUi(): void {
    document.body.dataset.mode = this.menu ? "menu" : "play";
    this.paintMenu();
    const hud = hudHtml(this.save, this.world, formatCoins(this.incomePerSec));
    if (hud !== this.lastHud) {
      this.hud.innerHTML = hud;
      this.lastHud = hud;
    }
    const ready = Date.now() >= this.save.bonusReadyAt;
    const bonusLabel = ready ? "Bonus" : formatDuration((this.save.bonusReadyAt - Date.now()) / 1000);
    const dock = dockHtml({ income: "", bonusLabel, bonusReady: ready }, this.save.abriss);
    if (dock !== this.lastDock) {
      this.dock.innerHTML = dock;
      this.lastDock = dock;
    }
    const showTutorial = !this.menu && this.save.tutorialStep >= 0 && this.panel === null && !this.pauseMenu;
    this.tutorial.hidden = !showTutorial;
    if (showTutorial) {
      const html = tutorialHtml(this.save.tutorialStep);
      if (html !== this.lastTutorial) {
        this.tutorial.innerHTML = html;
        this.lastTutorial = html;
      }
    }
    const showSheet = this.panel !== null && !this.pauseMenu;
    this.sheet.hidden = !showSheet;
    if (showSheet && this.panel) {
      const html = sheetHtml(
        this.panel,
        this.save,
        this.world,
        this.selectedCity,
        this.selectedRoad,
        this.selectedRegion,
        this.highlightTier,
        this.regionChoices,
      );
      if (html !== this.lastSheet) {
        const top = this.sheet.scrollTop;
        this.sheet.innerHTML = html;
        this.sheet.scrollTop = top;
        this.lastSheet = html;
      }
    } else this.lastSheet = "";
    this.paintModal();
    this.paintToasts();
    this.paintDrag();
  }

  private paintMenu(): void {
    this.menuEl.hidden = !this.menu;
    if (!this.menu) {
      this.menuStamp = "";
      return;
    }
    const resume = this.save.roads.length > 0 || this.save.stats.roadsBuilt > 0 || this.save.level > 1;
    const html = menuHtml(resume, this.world);
    if (html === this.menuStamp) return;
    this.menuEl.innerHTML = html;
    this.menuStamp = html;
  }

  private paintModal(): void {
    let html = "";
    if (!this.menu && this.pauseMenu) html = modalHtml("pause", "");
    else if (!this.menu && this.save.welcomePending) {
      const grant = Math.max(50, Math.round(this.incomePerSec * 15)) * 3;
      html = modalHtml("welcome", formatCoins(grant));
    } else if (!this.menu && this.offerStarter) html = modalHtml("starter", "");
    else if (this.confirm) html = modalHtml(this.confirm, "");
    this.modal.hidden = html.length === 0;
    if (html !== this.lastModal) {
      this.modal.innerHTML = html;
      this.lastModal = html;
    }
  }

  private paintToasts(): void {
    this.toastsEl.innerHTML = this.toasts
      .slice(-3)
      .map((toast) => `<p>${toast.text}</p>`)
      .join("");
  }

  private paintDrag(): void {
    if (!this.dragFrom || !this.dragScreen) {
      this.dragLabel.hidden = true;
      return;
    }
    this.dragLabel.hidden = false;
    this.dragLabel.style.left = `${this.dragScreen.x + 18}px`;
    this.dragLabel.style.top = `${this.dragScreen.y + 18}px`;
    if (!this.dragTarget || this.dragTarget === this.dragFrom) {
      this.dragLabel.textContent = "Zur Stadt ziehen";
      this.dragOk = false;
      return;
    }
    if (this.save.roads.includes(roadKey(this.dragFrom, this.dragTarget))) {
      this.dragLabel.textContent = "Gibt es schon";
      this.dragOk = false;
      return;
    }
    const quote = quoteRoad(this.save, this.world, this.dragFrom, this.dragTarget);
    if (!quote) {
      this.dragLabel.textContent = "Geht nicht";
      this.dragOk = false;
      return;
    }
    this.dragOk = quote.ok;
    this.dragLabel.textContent = quote.ok ? formatCoins(quote.cost) : `${formatCoins(quote.cost)} · ${quote.reason}`;
  }

  private dispatch(action: Action): void {
    switch (action.type) {
      case "play":
        this.menu = false;
        this.pauseMenu = false;
        this.frameFreshStart();
        this.audio.click();
        break;
      case "pause":
        this.paused = true;
        this.pauseMenu = true;
        this.panel = null;
        break;
      case "resume":
        this.paused = false;
        this.pauseMenu = false;
        break;
      case "toggle-sound":
        this.save.sound = !this.save.sound;
        this.audio.enabled = this.save.sound;
        this.audio.click();
        break;
      case "open-panel":
        this.pauseMenu = false;
        this.panel = action.panel;
        if (action.panel === "garage" && this.save.tutorialStep === 3) this.save.tutorialStep = 4;
        this.audio.click();
        break;
      case "close-panel":
        this.panel = null;
        this.regionChoices = null;
        break;
      case "buy-cars":
        this.buyCars(action.count);
        break;
      case "merge-tier":
        this.mergeTier(action.level);
        break;
      case "chest":
        this.openChest(action.chest);
        break;
      case "claim-quest":
        this.claimQuest(action.id);
        break;
      case "claim-bonus":
        this.claimBonus();
        break;
      case "claim-welcome":
        this.claimWelcome();
        break;
      case "claim-starter":
        this.claimStarter();
        break;
      case "dismiss-starter":
        // starterDismissed only hides the overlay. Do not set starterClaimed here;
        // that flag means the reward was taken and removes the settings button.
        this.save.starterDismissed = true;
        this.offerStarter = false;
        break;
      case "upgrade-city":
        this.upgradeCity();
        break;
      case "remove-road":
        this.removeRoad();
        break;
      case "start-dig":
        this.startDig();
        break;
      case "skip-dig":
        this.skipDig();
        break;
      case "pick-region":
        this.regionChoices = null;
        this.selectRegion(action.id);
        break;
      case "select-continent":
        this.selectContinent(action.continent);
        break;
      case "fit-map":
        this.fit();
        break;
      case "zoom":
        this.zoomAt(window.innerWidth / 2, window.innerHeight / 2, action.dir > 0 ? 1.12 : 0.89);
        break;
      case "reset-run":
        this.confirm = "run";
        break;
      case "reset-all":
        this.confirm = "all";
        break;
      case "confirm-yes":
        if (this.confirm === "run") this.resetRun();
        else if (this.confirm === "all") this.resetAll();
        this.confirm = null;
        break;
      case "confirm-no":
        this.confirm = null;
        break;
      case "tutorial-next":
        this.advanceTutorial();
        break;
      case "tutorial-skip":
        this.finishTutorial();
        break;
      case "abriss":
        this.save.abriss = !this.save.abriss;
        this.toast(this.save.abriss ? "Abriss an: Straße antippen" : "Abriss aus");
        break;
      default: {
        const unexpected: never = action;
        assertNever(unexpected);
      }
    }
    this.dirtyUi();
    this.flushSave();
  }

  private dirtyUi(): void {
    this.lastHud = "";
    this.lastDock = "";
    this.lastSheet = "";
    this.lastTutorial = "";
    this.lastModal = "";
    this.paintUi();
  }

  private onKey(event: KeyboardEvent): void {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    switch (event.key) {
      case "Escape":
        if (this.confirm) this.confirm = null;
        else if (this.offerStarter) this.dispatch({ type: "dismiss-starter" });
        else if (this.panel) this.panel = null;
        else if (this.paused) this.dispatch({ type: "resume" });
        else if (!this.menu) this.dispatch({ type: "pause" });
        this.dirtyUi();
        break;
      case " ":
        if (event.target !== document.body) return;
        event.preventDefault();
        if (!this.menu) this.dispatch(this.paused ? { type: "resume" } : { type: "pause" });
        break;
      case "+":
      case "=":
        this.zoomAt(window.innerWidth / 2, window.innerHeight / 2, 1.12);
        break;
      case "-":
      case "_":
        this.zoomAt(window.innerWidth / 2, window.innerHeight / 2, 0.89);
        break;
      case "f":
      case "F":
        this.fit();
        break;
      case "ArrowUp":
      case "w":
      case "W":
        this.panBy(0, -48);
        break;
      case "ArrowDown":
      case "s":
      case "S":
        this.panBy(0, 48);
        break;
      case "ArrowLeft":
      case "a":
      case "A":
        this.panBy(-48, 0);
        break;
      case "ArrowRight":
      case "d":
      case "D":
        this.panBy(48, 0);
        break;
      case "Delete":
      case "Backspace":
        if (this.selectedRoad) this.removeRoad();
        break;
      case "1":
        this.dispatch({ type: "open-panel", panel: "garage" });
        break;
      case "2":
        this.dispatch({ type: "open-panel", panel: "inventory" });
        break;
      case "3":
        this.dispatch({ type: "open-panel", panel: "quests" });
        break;
      default:
        return;
    }
    if (event.key !== "Escape") this.dirtyUi();
  }

  private onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.zoomAt(event.clientX, event.clientY, event.deltaY > 0 ? 0.92 : 1.08);
  }

  private onPointerDown(event: PointerEvent): void {
    if (this.menu) return;
    this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      if (a && b) this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      this.pinchZoom = this.camera().zoom;
      this.gesture = "pinch";
      this.dragFrom = null;
      return;
    }
    const world = screenToWorld(this.canvas, this.save, event.clientX, event.clientY);
    const city = this.hitCity(world);
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.panX = this.camera().x;
    this.panY = this.camera().y;
    this.gesture = "none";
    this.gestureFrom = city?.id ?? null;
    this.downRoad = city ? null : this.hitRoad(world);
    this.downRegions = city || this.downRoad ? [] : closedRegionHits(
      this.world.regions,
      world.x,
      world.y,
      this.camera().zoom,
      this.save.continent,
      (id) => this.save.regions[id]?.status !== "open",
    );
  }

  private onPointerMove(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.gesture === "pinch" && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      if (!a || !b || this.pinchDist <= 0) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (this.pinchZoom * (dist / this.pinchDist)) / this.camera().zoom);
      return;
    }
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    if (this.gesture === "none" && Math.hypot(dx, dy) > 14) {
      this.gesture = this.gestureFrom ? "road" : "pan";
    }
    if (this.gesture === "pan") {
      const cam = this.camera();
      cam.x = this.panX - dx / cam.zoom;
      cam.y = this.panY - dy / cam.zoom;
      this.clampCamera();
    }
    if (this.gesture === "road" && this.gestureFrom) {
      const world = screenToWorld(this.canvas, this.save, event.clientX, event.clientY);
      this.dragFrom = this.gestureFrom;
      this.dragAt = world;
      this.dragScreen = { x: event.clientX, y: event.clientY };
      this.dragTarget = this.hitCity(world)?.id ?? null;
      this.paintDrag();
    }
  }

  private onPointerUp(event: PointerEvent): void {
    const was = this.gesture;
    const from = this.gestureFrom;
    this.pointers.delete(event.pointerId);
    if (this.pointers.size === 0) this.gesture = "none";
    if (was === "road" && from) {
      const world = screenToWorld(this.canvas, this.save, event.clientX, event.clientY);
      const city = this.hitCity(world);
      if (city) this.tryBuild(from, city.id);
    } else if (was === "none") {
      if (from) this.selectCity(from);
      else if (this.downRoad && this.save.abriss) {
        this.selectedRoad = this.downRoad;
        this.removeRoad();
      } else if (this.downRoad) {
        this.toast("Abriss ist aus. Unter Mehr einschalten, dann eine Straße antippen.");
      } else if (this.downRegions.length === 1) {
        const only = this.downRegions[0];
        if (only) this.selectRegion(only);
      } else if (this.downRegions.length > 1) this.openRegionPicker(this.downRegions);
    }
    this.dragFrom = null;
    this.dragAt = null;
    this.dragTarget = null;
    this.dragScreen = null;
    this.dragLabel.hidden = true;
    this.dirtyUi();
    if (!this.menu) this.flushSave();
  }

  private selectCity(id: string): void {
    const city = this.world.citiesById.get(id);
    const region = city ? this.world.regionById.get(city.regionId) : undefined;
    if (region && region.r < 32 && this.cityCrowded(id)) {
      this.frameRegion(region.id);
      this.toast(`${region.name}: näher herangeholt.`);
      return;
    }
    this.selectedCity = id;
    this.selectedRoad = null;
    this.selectedRegion = null;
    this.panel = "city";
    if (this.save.tutorialStep === 2) this.save.tutorialStep = 3;
    this.audio.click();
  }

  private selectRegion(id: string): void {
    this.regionChoices = null;
    this.selectedRegion = id;
    this.selectedCity = null;
    this.selectedRoad = null;
    this.panel = "region";
    const region = this.world.regionById.get(id);
    if (region && (region.r < 36 || this.regionCrowded(region.id))) this.frameRegion(id);
  }

  private openRegionPicker(ids: string[]): void {
    this.regionChoices = ids;
    this.selectedRegion = null;
    this.selectedCity = null;
    this.selectedRoad = null;
    this.panel = "region";
    this.toast("Mehrere Gebiete. Bitte eines wählen.");
  }

  private frameFreshStart(): void {
    if (this.save.roads.length > 0 || this.save.continent !== "na") return;
    const open = this.world.regions.filter((region) => this.save.regions[region.id]?.status === "open");
    if (open.length !== 1 || open[0]?.id !== START_NA) return;
    this.frameRegion(START_NA);
  }

  private tryBuild(fromId: string, toId: string): void {
    if (fromId === toId) return;
    const id = roadKey(fromId, toId);
    if (this.save.roads.includes(id)) {
      this.toast("Diese Straße gibt es schon.");
      return;
    }
    const quote = quoteRoad(this.save, this.world, fromId, toId);
    if (!quote || !quote.ok) {
      this.toast(quote?.reason || "Diese Straße geht nicht.");
      this.audio.fail();
      this.hud.classList.add("shake");
      window.setTimeout(() => this.hud.classList.remove("shake"), 420);
      return;
    }
    this.save.coins -= quote.cost;
    this.save.roads.push(id);
    this.save.stats.roadsBuilt += 1;
    addQuestProgress(this.save, "roads", 1);
    this.links = rebuildLinks(this.save.roads);
    this.noteConnections();
    const newly = refreshCompletions(this.save, this.world);
    if (newly.length > 0) {
      addQuestProgress(this.save, "complete", newly.length);
      for (const regionId of newly) {
        const name = this.world.regionById.get(regionId)?.name ?? "Gebiet";
        this.toast(`${name} ist verbunden. +${COMPLETION_KEYS} Schlüssel`);
      }
      this.audio.unlock();
    } else this.audio.build();
    if (this.save.tutorialStep === 0) {
      this.save.tutorialStep = 1;
      this.tutorialBaseline = this.save.stats.coinsEarned;
    }
    this.grantMilestones();
  }

  private noteConnections(): void {
    const now = connectedCityIds(this.save.roads);
    let fresh = 0;
    for (const id of now) if (!this.connected.has(id)) fresh += 1;
    if (fresh > 0) addQuestProgress(this.save, "connect", fresh);
    this.connected = now;
  }

  private upgradeCity(): void {
    const id = this.selectedCity;
    if (!id) return;
    const city = this.world.citiesById.get(id);
    const region = city ? this.world.regionById.get(city.regionId) : undefined;
    if (!city || !region) return;
    const level = this.save.cityLevels[id] ?? 0;
    if (level >= CITY_MAX) return;
    const cost = upgradeCost(level, region.tier, Math.max(0, this.save.regions[region.id]?.openIndex ?? 0));
    if (this.save.coins < cost) {
      this.toast("Zu wenig Münzen. Die Wagen müssen weiterfahren.");
      this.audio.fail();
      return;
    }
    this.save.coins -= cost;
    this.save.cityLevels[id] = level + 1;
    this.save.stats.upgradesBought += 1;
    addQuestProgress(this.save, "upgrade", 1);
    if (level + 1 >= CITY_MAX) addQuestProgress(this.save, "upgradeFull", 1);
    this.audio.upgrade();
    this.toast(`${city.name} ist jetzt Stufe ${level + 1}.`);
    this.grantMilestones();
  }

  private removeRoad(): void {
    if (!this.selectedRoad) return;
    this.save.roads = this.save.roads.filter((road) => road !== this.selectedRoad);
    this.save.stats.roadsRemoved += 1;
    this.links = rebuildLinks(this.save.roads);
    this.connected = connectedCityIds(this.save.roads);
    this.selectedRoad = null;
    this.panel = null;
    this.toast("Straße entfernt.");
    this.audio.click();
  }

  private startDig(): void {
    const id = this.selectedRegion;
    if (!id) return;
    const region = this.world.regionById.get(id);
    const state = this.save.regions[id];
    if (!region || !state || state.status !== "locked") return;
    if (!touchesOpen(this.save, this.world, id)) {
      this.toast("Zuerst ein Nachbargebiet öffnen.");
      this.audio.fail();
      return;
    }
    if (this.save.level < region.requiredLevel) {
      this.toast(`Erfordert Stufe ${region.requiredLevel}. Sammle Erfahrung durch Lieferungen.`);
      this.audio.fail();
      return;
    }
    const busy = this.world.regions.some((item) => this.save.regions[item.id]?.status === "dig");
    if (busy) {
      this.toast("Es arbeitet schon ein Bagger. Warte oder überspringe ihn mit einem Ticket.");
      this.audio.fail();
      return;
    }
    const price = keyPrice(region.keyCost, unfinishedOpen(this.save, this.world, region.continent));
    if (this.save.keys < price) {
      this.toast("Nicht genug Schlüssel. Schließe ein Gebiet ab.");
      this.audio.fail();
      return;
    }
    this.save.keys -= price;
    state.status = "dig";
    state.digLeft = digSeconds(region.tier, this.save);
    this.toast(`Bagger arbeitet in ${region.name}.`);
    this.audio.build();
  }

  private skipDig(): void {
    const id = this.selectedRegion;
    const state = id ? this.save.regions[id] : undefined;
    if (!id || !state || state.status !== "dig") return;
    if (this.save.tickets < 1) {
      this.toast("Kein Ticket. Aufträge können welche geben.");
      this.audio.fail();
      return;
    }
    this.save.tickets -= 1;
    this.finishDig(id);
  }

  private updateDig(dt: number): void {
    for (const region of this.world.regions) {
      const state = this.save.regions[region.id];
      if (state?.status !== "dig") continue;
      state.digLeft -= dt;
      if (state.digLeft <= 0) this.finishDig(region.id);
    }
  }

  private finishDig(id: string): void {
    const state = this.save.regions[id];
    const region = this.world.regionById.get(id);
    if (!state || !region || state.status === "open") return;
    state.openIndex = openCount(this.save, this.world, region.continent);
    state.status = "open";
    state.digLeft = 0;
    if (region.continent === this.save.continent) this.frameRegion(id);
    this.toast(`${region.name} ist offen.`);
    this.audio.unlock();
    this.flushSave();
    this.checkEurope();
    this.grantMilestones();
  }

  private buyCars(count: number): void {
    let bought = 0;
    while (bought < count) {
      const cost = l1Cost(this.save);
      if (this.save.coins < cost) break;
      this.save.coins -= cost;
      this.save.bins["1"] = (this.save.bins["1"] ?? 0) + 1;
      this.save.stats.carsBought += 1;
      bought += 1;
    }
    if (bought <= 0) {
      this.toast("Zu wenig Münzen für neue Wagen.");
      this.audio.fail();
      return;
    }
    this.audio.click();
    this.grantMilestones();
  }

  private mergeTier(level: number): void {
    if (!mergeOnce(this.save.bins, level)) {
      this.toast("Es liegen keine drei Wagen dieser Stufe.");
      return;
    }
    this.save.stats.merges += 1;
    addQuestProgress(this.save, "merge", 1);
    this.highlightTier = level + 1;
    this.highlightUntil = performance.now() + 2600;
    this.toast(`Drei Stufe ${level} werden Stufe ${level + 1}.`);
    this.audio.merge();
    this.grantMilestones();
  }

  private openChest(chest: "small" | "big"): void {
    if (chest === "small") {
      const cost = smallChestCost(this.save);
      if (this.save.coins < cost) {
        this.toast("Zu wenig Münzen für die kleine Truhe.");
        this.audio.fail();
        return;
      }
      this.save.coins -= cost;
    } else {
      const cost = bigChestCost();
      if (this.save.crystals < cost) {
        this.toast("Zu wenig Kristalle für die große Truhe.");
        this.audio.fail();
        return;
      }
      this.save.crystals -= cost;
    }
    const rarity = rollRarity(chest, Math.random());
    const pool = cardsOfRarity(rarity);
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (!picked) return;
    this.save.stats.chestsOpened += 1;
    this.toast(this.grantCard(picked.id));
    this.audio.unlock();
    this.grantMilestones();
  }

  private grantCard(id: CardId): string {
    const def = cardDef(id);
    const rank = this.save.cards[id] ?? 0;
    if (rank <= 0) {
      this.save.cards[id] = 1;
      return `${def.name} ist neu.`;
    }
    if (rank >= 5) {
      this.addCoins(80);
      return `${def.name} ist maximal. +80 Münzen.`;
    }
    this.save.cardDupes[id] = (this.save.cardDupes[id] ?? 0) + 1;
    if ((this.save.cardDupes[id] ?? 0) >= rank) {
      this.save.cardDupes[id] -= rank;
      this.save.cards[id] = rank + 1;
      return `${def.name} steigt auf Rang ${rank + 1}.`;
    }
    return `${def.name}: Duplikat ${this.save.cardDupes[id]}/${rank}.`;
  }

  private claimQuest(id: string): void {
    const index = this.save.quests.findIndex((quest) => quest.id === id);
    const quest = this.save.quests[index];
    if (!quest || quest.progress < quest.target) return;
    this.addCoins(quest.rewardCoins);
    this.save.crystals += quest.rewardCrystals;
    this.save.keys += quest.rewardKeys;
    this.save.tickets += quest.rewardTickets;
    this.save.stats.questKeysEarned += quest.rewardKeys;
    this.save.stats.questTicketsEarned += quest.rewardTickets;
    this.save.stats.questsClaimed += 1;
    this.save.quests.splice(index, 1);
    fillQuests(this.save, this.world, this.incomePerSec);
    this.toast("Auftrag abgeholt.");
    this.audio.upgrade();
    this.grantMilestones();
  }

  private claimBonus(): void {
    if (Date.now() < this.save.bonusReadyAt) {
      this.toast("Der Münzbonus lädt noch.");
      return;
    }
    const grant = Math.max(120, Math.round(this.incomePerSec * 25));
    this.addCoins(grant);
    this.save.bonusReadyAt = Date.now() + BONUS_COOLDOWN_MS;
    this.toast(`Münzbonus +${formatCoins(grant)}.`);
    this.audio.coin();
  }

  private claimWelcome(): void {
    const grant = Math.max(50, Math.round(this.incomePerSec * 15)) * 3;
    this.addCoins(grant);
    this.save.welcomePending = false;
    this.toast(`Rückkehrbonus +${formatCoins(grant)}.`);
    this.audio.level();
  }

  private claimStarter(): void {
    this.addCoins(250);
    this.save.crystals += 3;
    this.save.tickets += STARTER_TICKETS;
    this.save.starterClaimed = true;
    this.offerStarter = false;
    this.toast("Startpaket eingesammelt.");
    this.audio.level();
  }

  private addCoins(amount: number): void {
    this.save.coins += amount;
    this.save.stats.coinsEarned += amount;
    addQuestProgress(this.save, "earn", amount);
  }

  private checkLevel(): void {
    let gained = 0;
    while (this.save.xp >= xpNeed(this.save.level) && this.save.level < 160) {
      this.save.xp -= xpNeed(this.save.level);
      this.save.level += 1;
      gained += 1;
      if (this.save.level % 5 === 0) this.save.crystals += 1;
    }
    if (gained > 0) {
      this.toast(`Stufe ${this.save.level}.`);
      this.audio.level();
      this.checkEurope();
    }
  }

  private checkEurope(): void {
    if (this.save.europeUnlocked) return;
    if (this.save.level < EUROPE_LEVEL || openCount(this.save, this.world, "na") < EUROPE_OPEN_REGIONS) return;
    this.save.europeUnlocked = true;
    const ireland = this.save.regions[START_EU];
    if (ireland && ireland.status === "locked") {
      ireland.status = "open";
      ireland.openIndex = 0;
      ireland.digLeft = 0;
    }
    this.toast("Europa ist auf der Weltkarte offen.");
    this.audio.level();
    this.grantMilestones();
  }

  private grantMilestones(): void {
    const earned = collectMilestones(this.save, this.world);
    for (const milestone of earned) this.toast(`Ziel: ${milestone.text}`);
  }

  private selectContinent(continent: ContinentId): void {
    if (continent === "eu" && !this.save.europeUnlocked) {
      this.toast(`Europa öffnet ab Stufe ${EUROPE_LEVEL}.`);
      this.audio.fail();
      return;
    }
    this.save.continent = continent;
    this.panel = null;
    this.toast(continentLabel(continent));
  }

  private advanceTutorial(): void {
    switch (this.save.tutorialStep) {
      case 0:
        return;
      case 1:
        this.save.tutorialStep = 2;
        break;
      case 2:
        this.save.tutorialStep = 3;
        break;
      case 3:
        this.save.tutorialStep = 4;
        break;
      case 4:
      case -1:
        this.finishTutorial();
        break;
      default: {
        const unexpected: never = this.save.tutorialStep;
        assertNever(unexpected);
      }
    }
  }

  private finishTutorial(): void {
    this.save.tutorialStep = -1;
    if (!this.save.starterClaimed && !this.save.starterDismissed) this.offerStarter = true;
  }

  private resetRun(): void {
    const keepCards = this.save.cards;
    const keepDupes = this.save.cardDupes;
    const crystals = this.save.crystals;
    const tickets = this.save.tickets;
    const milestones = [...this.save.stats.milestones];
    const sound = this.save.sound;
    const playSeconds = this.save.stats.playSeconds;
    const fresh = newGame(this.world);
    fresh.cards = keepCards;
    fresh.cardDupes = keepDupes;
    fresh.crystals = Math.max(0, crystals - runMilestoneCrystals(milestones));
    fresh.tickets = tickets;
    fresh.stats.milestones = milestones.filter((id) => milestoneById(id)?.keep === true);
    fresh.stats.questsClaimed = 0;
    fresh.stats.questKeysEarned = this.save.stats.questKeysEarned;
    fresh.stats.questTicketsEarned = this.save.stats.questTicketsEarned;
    fresh.stats.playSeconds = playSeconds;
    fresh.sound = sound;
    fresh.tutorialStep = -1;
    fresh.starterClaimed = true;
    this.adopt(fresh);
    this.toast("Lauf zurückgesetzt. Karten bleiben.");
  }

  private resetAll(): void {
    clearSave();
    this.adopt(newGame(this.world));
    this.menu = true;
    this.offerStarter = false;
    this.toast("Spielstand gelöscht.");
  }

  private adopt(save: GameSave): void {
    this.save = save;
    this.audio.enabled = save.sound;
    this.cars = [];
    this.floaters = [];
    this.earnWindow = [];
    this.incomePerSec = 0;
    this.lastFloat.clear();
    this.highlightTier = null;
    this.links = rebuildLinks(save.roads);
    this.connected = connectedCityIds(save.roads);
    this.panel = null;
    this.selectedCity = null;
    this.selectedRoad = null;
    this.selectedRegion = null;
    this.paused = false;
    this.pauseMenu = false;
    this.confirm = null;
  }

  private camera(): GameSave["camera"]["na"] {
    return this.save.camera[this.save.continent];
  }

  private zoomAt(sx: number, sy: number, factor: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const x = sx - rect.left;
    const y = sy - rect.top;
    const cam = this.camera();
    const wx = (x - rect.width / 2) / cam.zoom + cam.x;
    const wy = (y - rect.height / 2) / cam.zoom + cam.y;
    cam.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cam.zoom * factor));
    cam.x = wx - (x - rect.width / 2) / cam.zoom;
    cam.y = wy - (y - rect.height / 2) / cam.zoom;
    this.clampCamera();
  }

  private panBy(dx: number, dy: number): void {
    const cam = this.camera();
    cam.x += dx / cam.zoom;
    cam.y += dy / cam.zoom;
    this.clampCamera();
  }

  private fit(): void {
    const regions = this.world.regions.filter((region) => region.continent === this.save.continent);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const region of regions) {
      minX = Math.min(minX, region.frameX - region.r);
      maxX = Math.max(maxX, region.frameX + region.r);
      minY = Math.min(minY, region.frameY - region.r);
      maxY = Math.max(maxY, region.frameY + region.r);
    }
    const rect = this.canvas.getBoundingClientRect();
    const pad = 80;
    const zoom = Math.min((rect.width - pad) / Math.max(1, maxX - minX), (rect.height - pad) / Math.max(1, maxY - minY));
    const cam = this.camera();
    cam.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
    cam.x = (minX + maxX) / 2;
    cam.y = (minY + maxY) / 2;
  }

  private clampCamera(): void {
    const regions = this.world.regions.filter((region) => region.continent === this.save.continent);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const region of regions) {
      minX = Math.min(minX, region.frameX - region.r - 120);
      maxX = Math.max(maxX, region.frameX + region.r + 120);
      minY = Math.min(minY, region.frameY - region.r - 120);
      maxY = Math.max(maxY, region.frameY + region.r + 120);
    }
    const cam = this.camera();
    cam.x = Math.min(maxX, Math.max(minX, cam.x));
    cam.y = Math.min(maxY, Math.max(minY, cam.y));
  }

  private hitCity(point: { x: number; y: number }): { id: string } | null {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const radius = (coarse ? 34 : 24) / this.camera().zoom;
    let best: { id: string } | null = null;
    let bestDist = radius;
    for (const city of this.world.cities) {
      const region = this.world.regionById.get(city.regionId);
      if (!region || region.continent !== this.save.continent) continue;
      if (this.save.regions[region.id]?.status !== "open") continue;
      const dist = Math.hypot(city.x - point.x, city.y - point.y);
      if (dist <= bestDist) {
        best = city;
        bestDist = dist;
      }
    }
    return best;
  }

  private hitRoad(point: { x: number; y: number }): string | null {
    const limit = 16 / this.camera().zoom;
    let best: string | null = null;
    let bestDist = limit;
    for (const road of this.save.roads) {
      const [a, b] = splitRoad(road);
      const from = this.world.citiesById.get(a);
      const to = this.world.citiesById.get(b);
      if (!from || !to) continue;
      const region = this.world.regionById.get(from.regionId);
      if (region?.continent !== this.save.continent) continue;
      const dist = segmentDistance(point, from, to);
      if (dist < bestDist) {
        best = road;
        bestDist = dist;
      }
    }
    return best;
  }

  private toast(text: string): void {
    this.toasts.push({ text, life: 2.8 });
    this.paintToasts();
  }

  private flushSave(): void {
    this.simSave = 0;
    this.simDirty = false;
    persistSave(this.save);
  }

  private frameRegion(id: string): void {
    const region = this.world.regionById.get(id);
    if (!region || region.continent !== this.save.continent) return;
    const points = regionRings(region).flatMap((ring) => ring.map(([x, y]) => ({ x, y })));
    const cities = this.world.citiesByRegion.get(id) ?? [];
    for (const city of cities) points.push(city);
    const box = frameBox(points);
    const rect = this.canvas.getBoundingClientRect();
    const cam = this.camera();
    cam.x = box.cx;
    cam.y = box.cy;
    cam.zoom = focusZoom(box, minSeparation(cities), rect.width || 390, rect.height || 844);
    this.clampCamera();
  }

  private regionCrowded(regionId: string): boolean {
    const cities = this.world.citiesByRegion.get(regionId) ?? [];
    const dist = minSeparation(cities);
    if (!Number.isFinite(dist)) return false;
    return dist * this.camera().zoom < COARSE_HIT_PX * 2;
  }

  private cityCrowded(id: string): boolean {
    const city = this.world.citiesById.get(id);
    if (!city) return false;
    const limit = (COARSE_HIT_PX * 2) / this.camera().zoom;
    const cities = this.world.citiesByRegion.get(city.regionId) ?? [];
    return cities.some((other) => other.id !== id && Math.hypot(other.x - city.x, other.y - city.y) < limit);
  }
}

function segmentDistance(
  point: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  if (len <= 0.0001) return Math.hypot(point.x - a.x, point.y - a.y);
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / len));
  return Math.hypot(point.x - (a.x + dx * t), point.y - (a.y + dy * t));
}
