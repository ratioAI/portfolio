# Alexander Fink · Projekte

Persönliche Portfolio-Seite. Reines HTML, CSS und JavaScript, ohne Framework und ohne Build-Schritt.

## Lokal ansehen
Die Seite nutzt ES-Module. Deshalb funktioniert ein Doppelklick auf `index.html` nicht, sie braucht einen kleinen Webserver:

```
cd Portfolio
python -m http.server 8000
```
Dann im Browser http://localhost:8000 öffnen. Alternativ in VS Code die Erweiterung „Live Server“.

## Aufbau
- `index.html`  Struktur und Texte
- `style.css`   Aussehen, auch für Impressum und Datenschutz
- `js/data.js`  alle Projekte (neues Projekt = neuer Eintrag hier)
- `js/blackhole.js`  schwarzes Loch als WebGL-Shader
- `js/fx.js`    einzelne Effekte (Cursor, Scramble, Hyperspace, Federphysik, 3D-Neigung)
- `js/main.js`  Ablauf: Inhalte erzeugen, Sprache, Scroll-Schleife
- `img/`, `fonts/`  Bilder und lokale Schriften (keine Anfrage an Google)

## Vor dem Veröffentlichen
- In `index.html`: LinkedIn-Adresse eintragen

## Online: GitHub Pages mit eigener Domain
Die Seite läuft unter https://fink-alexander.de. GitHub Pages liefert die Dateien aus dem Branch `main` aus, ein Build-Schritt ist nicht nötig.
- `CNAME` sagt GitHub, unter welcher Domain die Seite erreichbar ist
- `.nojekyll` schaltet die Jekyll-Verarbeitung ab, die Dateien gehen unverändert online
- Einstellung im Repo: Settings, Pages, Branch `main`, Ordner `/ (root)`, „Enforce HTTPS“ an
- DNS beim Registrar: vier A-Einträge für `@` auf `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` und ein CNAME-Eintrag `www` auf `ratioai.github.io`
