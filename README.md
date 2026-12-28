# Alexander Fink · Projekte

Persönliche Portfolio-Seite. Reines HTML, CSS und JavaScript, ohne Framework und ohne Build-Schritt.

## Lokal ansehen
Die Seite nutzt ES-Module. Deshalb funktioniert ein Doppelklick auf `index.html` nicht, sie braucht einen kleinen Webserver:

```
cd portfolio
python -m http.server 8000
```
Dann im Browser http://localhost:8000 öffnen. Alternativ in VS Code die Erweiterung „Live Server“.

## Tests
Die Seite selbst braucht kein Node. Node (ab Version 22) wird nur für die Tests gebraucht:

```
npm install
npx playwright install chromium
npm test            # alles
npm run test:unit   # Daten und HTML, ohne Browser (node --test)
npm run test:e2e    # im Browser: Desktop, Handy, reduzierte Bewegung (Playwright)
```
`tests/serve.mjs` startet dabei einen kleinen Webserver, der sich wie GitHub Pages verhält. Wer ein installiertes Chrome nutzen will, setzt `CHROME_PATH`. Bei jedem Pull Request und auf `main` laufen die Tests und eine Linkprüfung als GitHub Action (`.github/workflows/checks.yml`).

## Aufbau
- `index.html`  Struktur und Texte
- `style.css`   Aussehen, auch für Impressum und Datenschutz
- `js/data.js`  alle Projekte (neues Projekt = neuer Eintrag hier)
- `js/wake.js`  weckt die Live-Demo von Boratio beim Laden der Seite
- `js/blackhole.js`  schwarzes Loch als WebGL-Shader
- `js/orbits.js`  Planeten auf relativistischen Bahnen (Schwarzschild), mit Linseneffekt
- `js/fx.js`    einzelne Effekte (Scramble, Ereignishorizont, Federphysik, 3D-Neigung)
- `js/main.js`  Ablauf: Inhalte erzeugen, Sprache, Scroll-Schleife
- `img/`, `fonts/`  Bilder und lokale Schriften (keine Anfrage an Google)
- `bungalow/`  eigenständiger Website-Entwurf mit Beispieldaten unter /bungalow/, nicht für Suchmaschinen
- `tools/og.mjs`  nimmt mit `npm run og` das Vorschaubild für geteilte Links neu auf, nötig nach Änderungen an Rolle, Tagline oder Projektzahl

## Online: GitHub Pages mit eigener Domain
Die Seite läuft unter https://fink-alexander.de. GitHub Pages liefert die Dateien aus dem Branch `main` aus, ein Build-Schritt ist nicht nötig.
- `CNAME` sagt GitHub, unter welcher Domain die Seite erreichbar ist
- `.nojekyll` schaltet die Jekyll-Verarbeitung ab, die Dateien gehen unverändert online
- Einstellung im Repo: Settings, Pages, Branch `main`, Ordner `/ (root)`, „Enforce HTTPS“ an
- DNS beim Registrar: vier A-Einträge für `@` auf `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` und ein CNAME-Eintrag `www` auf `ratioai.github.io`
