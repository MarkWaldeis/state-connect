import { Game } from "./game/app";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("App-Wurzel fehlt");

try {
  new Game(root).start();
} catch (error) {
  const message = error instanceof Error ? error.message : "Unbekannter Fehler";
  root.innerHTML = `<main class="boot-error"><h1>Karte konnte nicht geladen werden</h1><pre>${message}</pre></main>`;
}
