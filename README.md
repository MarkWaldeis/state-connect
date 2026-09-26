# State Connect: Traffic Control

Unabhängiges Fan-Remake zum Spielen im Browser, auf dem PC und auf dem Handy. Kein offizielles Spiel, keine Werbung, kein Konto.

## Starten

Im Ordner `Traffic`:

```powershell
npm install
npm run dev
```

Dann im Browser öffnen: [http://localhost:5173/](http://localhost:5173/)

Zum Prüfen der Karte und Typen:

```powershell
npm run typecheck
npm run check:world
```

Eine statische Fassung entsteht mit `npm run build`. Die Dateien liegen danach in `dist`. Vorschau: `npm run preview`.

## Spielen

- **Spielen** oder **Fortsetzen** startet die Karte. Der erste Lauf erklärt das Ziehen.
- Ziehe von einer Stadt zur anderen. Die Wagen fahren allein und bringen Münzen, solange der Tab sichtbar und nicht pausiert ist.
- Tippe eine Stadt zum Ausbauen (bis Stufe 6).
- **Garage:** Brett mit Wagen. Drei gleiche Stufen werden eine höhere. Tempo, Lohn und Erfahrung steigen mit. Der Preis gilt pro Kauf.
- **Karten:** Truhen geben passive Boni. Die Chancen sind Platzhalter.
- **Aufträge** und der **Bonus** bringen Münzen, manchmal einen Schlüssel, Kristalle oder Tickets.
- Nachbargebiete kosten Schlüssel und einen Bagger von mehreren Minuten, später etwa 20. Fertig ist ein Gebiet erst, wenn alle Städte darin verbunden sind. Es läuft nur ein Bagger.
- **Mehr → Weltkarte** wechselt später nach Europa. Der andere Kontinent rechnet weiter. Europa braucht eine hohe Stufe und viele offene Gebiete in Nordamerika.
- **Abriss** unter Mehr: nur dann entfernt ein Tipp eine Straße.
- **Pause**, **Ton** und **Einstellungen** liegen oben und unter Mehr. Ein Lauf lässt sich zurücksetzen; die Karte und die Laufziele werden leer, Karten bleiben.
- Mausrad, die Tasten + und − oder zwei Finger zoomen. Ziehen auf leerer Fläche verschiebt die Karte. F zeigt den ganzen Kontinent.

Der Spielstand liegt in `localStorage` in diesem Browser.
