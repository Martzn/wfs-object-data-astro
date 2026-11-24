# Astro Starter Kit: Minimal

```sh
npm create astro@latest -- --template minimal
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
├── src/
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).

## Navigation und lokale Markenassets

`npm run build` lädt vor dem Astro-Build einmal die Menülinks von
https://firmen.standort-sachsen.de/company/de/ mit Cheerio. Die geprüften Daten
werden in `src/data/navigation.de.json` gespeichert. Abruf- oder Strukturfehler
brechen den Build ab; gespeicherte Menüdaten werden nicht als Ersatz verwendet. Netzwerkzugriff ist beim
Build erforderlich; im Browser werden keine Menüdaten nachgeladen.

- `npm run sync:navigation`: Menüdaten manuell aktualisieren.
- `npm run sync:assets`: zusätzlich Logos, Favicons, Original-Styles und Webfonts aktualisieren.
- `npm run dev -- --background`: Entwicklung mit den gespeicherten Menüdaten.

Die Assets unter `public/brand/` stammen von der genannten Quellseite; das
Sachsen-Logo wurde aus dem Inline-SVG extrahiert. Header und Footer verwenden das Original-Markup und lokale Original-Styles;
die Dropdown-Bedienung ist ohne jQuery lokal implementiert. Kontaktangaben und Markenbeschriftungen sind lokal gepflegt.

## Mehrsprachigkeit

`src/i18n/config.ts` enthält ausschließlich aktivierte Sprachen, Standardsprache
fest. Sprachnamen stehen sprachspezifisch in den jeweiligen `layout.ts`-Dateien. Die UI-Texte liegen nach Sprache und Bereich getrennt in `src/i18n/de/` und
`src/i18n/en/`, jeweils mit folgenden Dateien:

- `src/i18n/de/common.ts`: gemeinsame Texte.
- `src/i18n/de/layout.ts`: Header, Footer und Sprachwahl.
- `src/i18n/de/search.ts`: Suche und Navigation zwischen Treffern.
- `src/i18n/de/objectDetails.ts`: Detailseiten.

`src/i18n/messages.ts` bündelt die Bereiche und prüft über `Record<Locale, Messages>`,
dass jede aktivierte Sprache alle Bereiche, Schlüssel und Werttypen bereitstellt.
Komponenten verwenden beispielsweise `translate(locale).search`.
Externe Menüinhalte liegen in `src/data/navigation.de.json` und
`src/data/navigation.en.json`. Der Build importiert beide Quellen; relative URLs
werden anhand der endgültigen URL nach Weiterleitungen aufgelöst.

Alle Inhaltsseiten haben ein Sprachpräfix: `/de/areas/`, `/de/properties/` und die entsprechenden englischen Pfade.
Detailseiten liegen beispielsweise unter `/de/areas/detail/area-60-005-260/`.
`src/i18n/paths.ts` erzeugt diese Pfade zentral, auch für Suchlinks und Rücksprünge.
Die statischen Routen unter `src/pages/[locale]/` werden für die aktivierten
Sprachen erzeugt. `/areas.json` und `/properties.json` liefern die beiden sprachunabhängigen
Suchdatenbestände. Detail-URLs werden mit Sprache und Bereich erzeugt.

`/` leitet über Astros i18n-Konfiguration (`redirectToDefaultLocale: true`)
auf `/de/` weiter; `/de/` und `/en/` leiten zur jeweiligen Flächensuche
(`areas`) weiter. Alte
Objektrouten ohne Sprachpräfix existieren nicht. Im statischen Build erzeugt
Astro für die Startseite eine HTML-Weiterleitung; HTTP-Weiterleitungen können
später beim Hosting ergänzt werden.

Deutsch und Englisch sind aktiviert. Die Sprachwahl behält die aktuelle Seite
bei und übernimmt mit JavaScript auch Suchparameter und URL-Fragmente. Auf
Detailseiten wird dasselbe Objekt in der anderen Sprachversion geöffnet.
Objektnamen, Beschreibungen, Kategorien und andere Objektinhalte bleiben in
beiden Sprachen unverändert; Oberfläche und Navigation werden übersetzt.
Die Quellseite für englische Menüs ist `/company/en/` und leitet derzeit auf
https://companies.business-saxony.com/company/en/ weiter. Deutschsprachige
Portaltexte in dieser Quelle werden unverändert importiert.
`sync:assets` speichert zusätzlich die englischen Sachsen- und WFS-Logos lokal.

Für weitere Sprachen Übersetzungsbereiche und Menüdaten ergänzen und in
`messages.ts`, `navigation.ts` und `scripts/sync-navigation.mjs` registrieren,
dann die Sprache in `locales` und den übersetzten `languageNames` ergänzen. Die Inhaltsrouten
und die Sprachwahl werden automatisch erweitert.

Node.js mindestens 22.19 verwenden (Cheerio-Abhängigkeit).

### Originalgetreuer Header und Footer

`npm run sync:styles` aktualisiert die drei Original-Stylesheets (`font.css`,
`wfs.min.css`, `kwec.css`), 16 Webfonts und das mobile Footer-Logo.
Die unveränderten CSS-Quelldateien liegen zusammen mit dem generierten
`chrome.css` unter `public/brand/original/`. Die Schriftdefinitionen werden auf
lokale WOFF2-/WOFF-Dateien umgestellt. Es gibt keine externen Font-Anfragen.

Die Originalregeln gelten global für Header, Inhalt und Footer. Bootstrap,
Reset, Breakpoints, Typografie, Farben und Raster stammen aus der Vorlage.
Eigene Komponenten ergänzen nur die anwendungsspezifische Darstellung.
Mit `npm run sync:styles -- --offline` lässt sich das globale Stylesheet aus
den bereits gespeicherten CSS-Quelldateien ohne Download neu erzeugen.
Die Sprachwahl bietet Deutsch und Englisch an. Die Versionszeile verwendet
Name und Version dieser Anwendung statt der KWeC-Versionsangabe der Quelle.

### Flächen und Immobilien

Die Suche besitzt zwei verlinkbare Reiter: `areas` (Flächen) und `properties`
(Immobilien). `src/lib/objectTypes.ts` definiert die Bereiche, den Standard
`areas` und die Datenendpunkte. Die Reiter laden getrennte Daten von `/areas.json` und `/properties.json`.
Detailseiten werden aus dem jeweiligen JSON-Datenbestand erzeugt.

Beim Reiterwechsel bleiben Suchfilter erhalten und die Seitennummer wird
zurückgesetzt. Detailnavigation, Rücksprung und Sprachwahl erhalten den Bereich.
Die Reiter sind normale Navigationslinks und funktionieren auch ohne JavaScript;
die eigentliche Suche benötigt JavaScript.

### Aktuelle JSON-Daten

Die Website verwendet die gespeicherten öffentlichen JSON-Dateien
`data/published/areas.json` (75 Flächen) und `data/published/properties.json`
(73 Immobilien). `src/lib/objects.ts` lädt diese Daten für Anzahl und Detailseiten;
die Suche lädt dieselben Datensätze über `/areas.json` bzw. `/properties.json`.
Die Sprachvarianten verwenden dieselben unveränderten Objektinhalte.

Es gibt derzeit keinen Importer und keine automatische Verarbeitung der CSVs.
Die internen JSON-Snapshots unter `data/normalized/` sowie die übrigen JSON-Dateien
bleiben erhalten, werden aber nicht für die öffentlichen Seiten verwendet.
Die ursprünglichen CSV-Dateien bleiben als Arbeitsunterlagen erhalten.
`data/objects.json` ist ein ungenutzter Beispieldatenbestand.

Die Suche bietet Freitext (inklusive Gemeinde), Landkreis, Gemeinde,
Gesamtfläche von/bis, Lage und Eigentumskategorie.
Die Gemeindeauswahl richtet sich nach dem gewählten Landkreis. Änderungen
werden mit „Suchen“ angewendet; „Zurücksetzen“ zeigt alle Datensätze ab Seite 1.
Ohne Filter wird ebenfalls sofort die erste Ergebnisseite mit zehn Treffern
angezeigt. Die Blätternavigation und Detail-Rücksprünge erhalten die Seite auch
ohne gesetzte Filter.

Flächenbereiche beziehen sich auf `totalAreaM2`; fehlende oder nicht positive
Größen werden bei einem gesetzten Größenfilter nicht berücksichtigt. Ungültige
Bereiche werden mit einem Hinweis zurückgewiesen. Die Filter stehen als
`q`, `district`, `municipality`, `minArea`, `maxArea`, `location` und
`ownership` in der URL.

Selects verwenden das Erscheinungsbild der Original-Selectric-Felder mit
nativen, per Tastatur bedienbaren Auswahllisten; zusätzliches jQuery ist nicht
erforderlich. Buttons verwenden die vorhandenen Original-CSS-Klassen. Bei Flächen wird keine Kategorieauswahl angezeigt, weil alle aktuellen
Einträge dieselbe Kategorie besitzen. Die Trefferliste zeigt die Gesamtfläche.
Fehlende Werte bleiben leer bzw. werden mit einem Gedankenstrich dargestellt.
Detailseiten zeigen vorhandene Objektangaben in getrennten Boxenreihen.
Karten nutzen Koordinaten, sofern vorhanden, ansonsten Straße, PLZ und Ort.
Ohne Straße wird nur der Ort dargestellt und entsprechend gekennzeichnet.
Die Google-Maps-Einbettung sucht die Adresse beim Kartendienst; daraus werden
keine Koordinaten in unsere JSON-Dateien geschrieben und die genaue Objektlage
ist ohne Koordinaten nicht garantiert. Interne Rohdaten und Verantwortliche werden nicht ausgeliefert.

## Einheitliche Formatierung

Prettier formatiert die unterstützten Projektdateien, einschließlich Astro, Vue,
TypeScript, JavaScript, JSON, Markdown und CSS. Die gemeinsamen Regeln stehen in
`.prettierrc.json`; Astro-Dateien verwenden `prettier-plugin-astro`.

- `npm run format`: Dateien automatisch formatieren.
- `npm run format:check`: Formatierung prüfen, ohne Dateien zu ändern (auch für CI).

Build-Ausgaben, Abhängigkeiten, importierte Markenassets, generierte Menüdaten
und die npm-Lockdatei sind über `.prettierignore` ausgenommen.
CSV-Dateien werden von Prettier nicht unterstützt.

VS Code empfiehlt die Erweiterung `esbenp.prettier-vscode`. Mit installierter
Erweiterung wird beim Speichern automatisch die Projektkonfiguration verwendet.
