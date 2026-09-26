import type { ChestId, ContinentId, PanelId } from "../core/types";
import { PANEL_IDS } from "../core/types";

export type Action =
  | { type: "play" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "toggle-sound" }
  | { type: "open-panel"; panel: PanelId }
  | { type: "close-panel" }
  | { type: "buy-cars"; count: number }
  | { type: "merge-tier"; level: number }
  | { type: "chest"; chest: ChestId }
  | { type: "claim-quest"; id: string }
  | { type: "claim-bonus" }
  | { type: "claim-welcome" }
  | { type: "claim-starter" }
  | { type: "dismiss-starter" }
  | { type: "upgrade-city" }
  | { type: "remove-road" }
  | { type: "start-dig" }
  | { type: "skip-dig" }
  | { type: "pick-region"; id: string }
  | { type: "select-continent"; continent: ContinentId }
  | { type: "fit-map" }
  | { type: "zoom"; dir: 1 | -1 }
  | { type: "reset-run" }
  | { type: "reset-all" }
  | { type: "confirm-yes" }
  | { type: "confirm-no" }
  | { type: "tutorial-next" }
  | { type: "tutorial-skip" }
  | { type: "abriss" };

function isPanel(value: string | undefined): value is PanelId {
  return Boolean(value && (PANEL_IDS as readonly string[]).includes(value));
}

export function parseAction(el: HTMLElement): Action | null {
  const act = el.dataset.act;
  if (!act) return null;
  switch (act) {
    case "play":
      return { type: "play" };
    case "pause":
      return { type: "pause" };
    case "resume":
      return { type: "resume" };
    case "toggle-sound":
      return { type: "toggle-sound" };
    case "close-panel":
      return { type: "close-panel" };
    case "merge-tier": {
      const level = Math.floor(Number(el.dataset.n ?? "0"));
      if (!Number.isFinite(level) || level < 1) return null;
      return { type: "merge-tier", level };
    }
    case "claim-bonus":
      return { type: "claim-bonus" };
    case "claim-welcome":
      return { type: "claim-welcome" };
    case "claim-starter":
      return { type: "claim-starter" };
    case "dismiss-starter":
      return { type: "dismiss-starter" };
    case "upgrade-city":
      return { type: "upgrade-city" };
    case "remove-road":
      return { type: "remove-road" };
    case "start-dig":
      return { type: "start-dig" };
    case "skip-dig":
      return { type: "skip-dig" };
    case "pick-region": {
      const id = el.dataset.id;
      if (!id || !/^[a-z0-9-]+$/.test(id)) return null;
      return { type: "pick-region", id };
    }
    case "fit-map":
      return { type: "fit-map" };
    case "reset-run":
      return { type: "reset-run" };
    case "reset-all":
      return { type: "reset-all" };
    case "confirm-yes":
      return { type: "confirm-yes" };
    case "confirm-no":
      return { type: "confirm-no" };
    case "tutorial-next":
      return { type: "tutorial-next" };
    case "tutorial-skip":
      return { type: "tutorial-skip" };
    case "abriss":
      return { type: "abriss" };
    case "open-panel":
      if (!isPanel(el.dataset.panel)) return null;
      return { type: "open-panel", panel: el.dataset.panel };
    case "buy-cars": {
      const count = Math.floor(Number(el.dataset.n ?? "1"));
      if (!Number.isFinite(count) || count <= 0) return null;
      return { type: "buy-cars", count: Math.min(1000, count) };
    }
    case "chest": {
      const chest = el.dataset.chest;
      if (chest !== "small" && chest !== "big") return null;
      return { type: "chest", chest };
    }
    case "claim-quest": {
      const id = el.dataset.id;
      if (!id) return null;
      return { type: "claim-quest", id };
    }
    case "select-continent": {
      const continent = el.dataset.c;
      if (continent !== "na" && continent !== "eu") return null;
      return { type: "select-continent", continent };
    }
    case "zoom": {
      const dir = Number(el.dataset.n);
      if (dir !== 1 && dir !== -1) return null;
      return { type: "zoom", dir };
    }
    default:
      return null;
  }
}
