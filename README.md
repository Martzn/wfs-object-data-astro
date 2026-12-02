# Astro Starter Kit: Minimal

## SOAP-API und Astro

Die Anwendung verwendet ausschließlich die PHP-SOAP-API. CSV-Testdaten,
alte Objekt-JSONs und das Analyseskript wurden entfernt. Die Menü-JSONs unter
`src/data/` bleiben davon unabhängig.

### Lokal starten

```sh
cp api/config.example.php api/config.php
cp .env.example .env
# Konfiguration und Zugangsdaten bei Bedarf anpassen.
ddev start
npm run dev -- --background
```

Bestehende lokale Konfigurationsdateien nicht überschreiben. DDEV betreibt PHP
8.3 mit ext-soap; der Webroot ist `api/public/`. `api/config.php` wird direkt
von PHP geladen, liegt außerhalb des Webroots und ist gitignored.
`OBJECT_API_URL` in Astros `.env` zeigt auf den PHP-Endpunkt, lokal z. B.
`http://objectdata-api.ddev.site/objects.php`. HTTP wird nur lokal verwendet,
um Zertifikatsprobleme zwischen Node und DDEV zu vermeiden; live HTTPS verwenden.
Die API muss für `npm run dev` und `npm run build` erreichbar sein.
Es gibt keinen Ersatzbestand bei API-Fehlern: Seite/Build melden den Fehler.

### Datenfluss

`api/dataset.php` enthält die Klasse `SoapDataProvider`. Die Endpunkte erzeugen
sie mit ihrer Konfiguration und rufen ausschließlich `load($type)` auf. Private
Methoden trennen Moduswahl, Cache-Sperre, Lookups, Listen, Details, Freigaben und
Snapshot-Speicherung. Der SOAP-Client wird erst erzeugt, wenn tatsächlich ein
SOAP-Aufruf nötig ist. Tests können einen simulierten Client und ein eigenes
Speicherverzeichnis übergeben. Die gemeinsame atomare Schreibfunktion liegt in
`api/filesystem.php`, da sie auch Binärdateien speichert.

`objects.php?type=areas` bzw. `objects.php?type=properties` ruft die konfigurierte
SOAP-Suche auf, anschließend für jedes freigegebene Objekt `getAreaById` bzw.
`getRealEstateById`. Die Antwort enthält `{schemaVersion, type, generatedAt,
records}`; `records` enthält die verschachtelten öffentlichen SOAP-Details.
Ein fehlgeschlagener Detailabruf bricht die Aktualisierung ab.
Alle SOAP-Felder bleiben erhalten, einschließlich interner Bemerkungen,
Diagnoseinformationen und freier Listen.
Nicht freigegebene Relationen werden ausgefiltert; anonymisierte Adressen werden
nicht ausgegeben. Freigegebene Bilddateien und Flächen-PDFs werden separat
abgerufen und als Dateien bereitgestellt. Welche erhaltenen Felder die Website
verwendet, entscheidet das Astro-Mapping. Bestehende Snapshots mit zuvor entfernten
Feldern müssen einmal im Live-Modus erneuert werden.

Die API speichert vollständige Bestände atomar unter `api/var/cache/`
(außerhalb des Webroots, gitignored). `cache_ttl_seconds` in `config.php`
bestimmt die Gültigkeit, standardmäßig 300 Sekunden. Änderungen der
SOAP-Konfiguration erzeugen einen eigenen Cache. Parallele Aufrufe werden
pro Bestand gesperrt, damit sie die Detailabrufe nicht mehrfach auslösen.
Nach Ablauf wird beim nächsten Aufruf neu geladen; es gibt keinen stillen
Rückfall auf abgelaufene Daten. Ein kalter Abruf kann bei vielen Objekten dauern.
Auf dem Live-Server müssen PHP-/Proxy-Zeitlimits entsprechend ausgelegt sein.

### Ohne SOAP weiterentwickeln

`data_mode` in `api/config.php` wählt ausdrücklich die Datenquelle:

```php
'data_mode' => 'snapshot', // 'live' für aktuelle SOAP-Abfragen mit Cache
```

Im Modus `live` wird jeder erfolgreich geladene vollständige Bestand zusätzlich
atomar als `api/var/snapshots/areas.json` bzw. `properties.json` gespeichert.
Auch ein noch gültiger Live-Cache kann diese Dateien erstellen. Im Modus
`snapshot` liest PHP ausschließlich diese Dateien – unabhängig von Alter,
SOAP-Erreichbarkeit und den aktuellen Filtern/Zugangsdaten. Die Dateien sind
gitignored und liegen außerhalb des Webroots. `generatedAt` zeigt den Stand an.
Ein fehlender oder ungültiger Snapshot liefert HTTP 503 mit
`snapshot_unavailable`; SOAP wird dabei nicht als Ersatz aufgerufen.

Zur ersten Erstellung in `live` beide API-Endpunkte aufrufen, danach auf
`snapshot` umstellen. Ein DDEV-Neustart ist nicht nötig. Astro hält zusätzlich
einen Speicher-Cache: im Dev-Modus bis zu 60 Sekunden warten oder den Dev-Server
neu starten. Ein neuer Build liest den gewählten Modus sofort. Zurück zu `live`
wechseln, um wieder neue Daten zu beziehen; dabei gilt die normale Cache-Laufzeit.

`src/lib/objects.ts` lädt die PHP-API serverseitig und hält während eines Builds
je Bereich einen gemeinsamen Bestand; im Dev-Modus gilt der Speicher-Cache
60 Sekunden. `src/lib/soapObjects.ts` bildet SOAP-Felder auf das aktuelle
Website-Modell ab. Nicht gelieferte Angaben bleiben leer; IDs basieren auf dem
numerischen SOAP-Identifier. Frühere CSV-basierte Detail-URLs ändern sich dabei.
Die API lädt je Bestand den COMMUNITY-Lookup (Level 3) aus SOAP und speichert
die sächsischen Landkreis-/Stadtnamen unter `lookups.districts` mit. Astro ordnet
die ersten fünf Stellen des Gemeindeschlüssels darüber zu. Es gibt keine feste
Namenstabelle; bei unbekannten Schlüsseln bleibt der Landkreis leer. Auch
Snapshots enthalten den Lookup. Ältere Snapshots ohne Lookup müssen einmal im
Live-Modus erneuert werden.
Verkehrsanbindungen werden vollständig als generische Liste übernommen:
`categoryId`, `category` (SOAP-Originalbezeichnung), `name`, `distanceKm` und
`notes`. Neue Kategorien benötigen keine Mapper-Erweiterung. Die Merkmale
zeigen alle befüllten Kategorien gruppiert an; die Entfernungsfilter wählen
weiterhin gezielt Autobahn und Flughäfen aus. Freigaben bleiben Voraussetzung.

Astro erzeugt weiterhin `/areas.json` und `/properties.json` als Suchdaten für
den Browser sowie statische Detailseiten. Diese Dateien sind Build-Ergebnisse,
keine gepflegten Quelldaten. Die fertige Website benötigt keinen PHP-Zugriff.
Die reichhaltigeren SOAP-Details stehen in der PHP-API für spätere Erweiterungen
bereit. Detailseiten zeigen freigegebene lokale Ansprechpartner mit Organisation,
Funktion, Anschrift, Telefon, E-Mail und Website sowie weiterhin den allgemeinen
WFS-Kontakt. Gemeindeprofile aus `characteristics` erscheinen als „Profil der
Region“, sofern befüllt. Leere Bereiche werden ausgeblendet; externe Websites
werden nur mit HTTP(S)-Adressen verlinkt. Freigegebene Bilder und Pläne
erscheinen in einer Galerie; vorhandene PDFs als Downloads.

### Bilder, Pläne und PDFs

Beim Aktualisieren eines Bestands lädt PHP für freigegebene Bildreferenzen
`getAreaPicture` bzw. `getRealEstatePicture`. Bevorzugt wird `big`, ansonsten
`content`, zuletzt `thumb`. Für Flächen werden außerdem `getAreaNotesPDFs` und
für freigegebene Einträge `getAreaNotePDF` verwendet. Für Immobilien enthält die
WSDL keine entsprechende PDF-Methode. Die aktuellen vier Flächen liefern keine
PDF-Verknüpfungen; der PDF-Ablauf ist mit Testantworten geprüft.

Die Dateien liegen unter `api/var/files/`, außerhalb des Webroots und gitignored.
Astro verwendet öffentliche Datei-URLs mit Bestand, Objekt-ID und ursprünglichem
Dateinamen (`/object-files/areas/60006002/ansicht.jpg`). Unsichere Zeichen werden
ersetzt; bei gleichen Namen wird der Dateihash ergänzt. Die interne Speicherung
bleibt hashbasiert.
Das JSON enthält pro Objekt `files` mit Name, Beschreibung, Größe, MIME-Typ,
SHA-256, Dateischlüssel und relativer Download-URL. Bilder/PDFs werden nicht in
JSON eingebettet. Externe Dateipfade aus SOAP werden nicht automatisch abgerufen.
Die API akzeptiert JPEG, PNG, GIF, WebP und PDF, prüft Dateityp und Größe
(standardmäßig maximal 20 MiB) und veröffentlicht den neuen Bestand erst nach
allen erfolgreichen Abrufen. Die maximale Astro-Downloadgröße ist ebenfalls
20 MiB pro Datei. Ein unvollständiger Download bricht den Build ab.

`api/public/file.php?type=areas&object=…&key=…` liefert eine Datei nur aus,
wenn sie zum aktuell freigegebenen Bestand des Objekts gehört. Freie Pfadangaben
oder beliebige fremde Datei-URLs werden nicht akzeptiert. Die Integrität wird
über SHA-256 geprüft. Snapshots enthalten die Dateimetadaten; die zugehörigen
Dateien müssen im Ordner `api/var/files/` vorhanden bleiben. Ältere Snapshots
müssen einmal im Live-Modus aktualisiert werden. Ein fehlendes oder beschädigtes
Snapshot-Asset führt zu einem Fehler und nicht zu einem SOAP-Fallback.

Astro lädt Dateien beim Build über die API und erzeugt mit der statischen Route
`src/pages/object-files/[file].ts` eigene Dateien unter `dist/object-files/`.
Die Galerie und Downloadlinks zeigen ausschließlich auf diese lokalen Routen.
Damit benötigt die fertige Website auch für Bilder/PDFs keine PHP-Verbindung.
Im Dev-Modus bedient dieselbe Astro-Route die Dateien. Nur die Metadaten werden
an die Suche übertragen, keine Bild-Binärdaten.

Dateitests:

```sh
ddev exec php tests/soap-provider.php
ddev exec php tests/soap-public-data.php
ddev exec php tests/soap-files.php
php -n tests/soap-snapshot.php
node --experimental-strip-types --test tests/soapObjects.test.mjs
```

### SOAP-Konfiguration

`debug` in `api/config.php` ist standardmäßig `false`. Mit `true` enthält die
JSON-Antwort bei einer SOAP-Exception die konkrete Meldung (`message`) und den
SOAP-Fehlercode (`faultCode`). Im normalen Modus bleibt die öffentliche Antwort
allgemein. Die Diagnose wird in beiden Modi im PHP-Serverlog protokolliert.
Bekannte konfigurierte Zugangsdaten werden dabei ersetzt; SOAP-Details und
Stacktraces werden nicht ausgegeben. Debug nur lokal aktivieren. Ein Wechsel
der Debug-Einstellung verändert den Daten-Cache nicht.

Die WSDL ist `https://kwisweb1.saxony.de/KWISwebDataAccess/Service?wsdl`.
Die Beispielkonfiguration verwendet den dokumentierten öffentlichen Lesezugang
`guest`/`guest` und filtert auf FNP-Kategorie 46 („Potenzialfläche Tourismus“),
bei Flächen zusätzlich Grundstücke (`TYPE_OF_AREA_ID=2`). Filter sind in
`arguments` anpassbar. `pageSize=0` lädt alle Treffer; die API prüft die
Vollständigkeit anhand von `totalRecordCount`. Zugangsdaten werden als
`userInformation` im SOAP-Body gesendet.

`api/soap-client.php` verschiebt das direkt unter `definitions` stehende Schema
der KWIS-WSDL in `wsdl:types`, damit ext-soap die Typen erkennt. Dafür wird eine
temporäre WSDL verwendet und nach der Initialisierung gelöscht.
`health.php` prüft nur PHP und die SOAP-Erweiterung, nicht den SOAP-Dienst.
Die API ist derzeit für lokale Entwicklung eingerichtet und hat keinen eigenen
Zugriffsschutz. DDEV-Konfigurationen werden live nicht benötigt; dort PHP mit
SOAP und DOM, denselben Webroot und eine eigene `api/config.php` einrichten.

```sh
curl 'http://objectdata-api.ddev.site/objects.php?type=areas'
ddev exec php -l api/public/objects.php
ddev exec php -l api/dataset.php
ddev describe
ddev logs
ddev stop
```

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

`/` leitet direkt auf die Standardsuche `/de/areas/` weiter; `/de/` und `/en/`
leiten zur jeweiligen Flächensuche (`areas`) weiter. Die Einstiegsseiten verwenden
`Astro.redirect(..., 301)`, sodass der statische Build HTML-Weiterleitungen mit
0 Sekunden Wartezeit erzeugt. Die automatische i18n-Weiterleitung ist deaktiviert,
um einen zusätzlichen Zwischenschritt zu vermeiden. HTTP-Weiterleitungen können
später beim Hosting ergänzt werden. Alte Objektrouten ohne Sprachpräfix existieren
nicht.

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

Die Suche bietet Freitext (inklusive Gemeinde), Landkreis, Gemeinde,
Gesamtfläche von/bis, Lage, Eigentumskategorie sowie maximale Entfernungen
zu Autobahn und Flughafen (Auswahl: 2, 5, 10, 20 oder 50 km).
Die Gemeindeauswahl richtet sich nach dem gewählten Landkreis. Änderungen
werden mit „Suchen“ angewendet; „Zurücksetzen“ zeigt alle Datensätze ab Seite 1.
Ohne Filter wird ebenfalls sofort die erste Ergebnisseite mit zehn Treffern
angezeigt. Die Blätternavigation und Detail-Rücksprünge erhalten die Seite auch
ohne gesetzte Filter.

Flächenbereiche beziehen sich auf `totalAreaM2`; fehlende oder nicht positive
Größen werden bei einem gesetzten Größenfilter nicht berücksichtigt. Ungültige
Bereiche werden mit einem Hinweis zurückgewiesen. Die Filter stehen als
`q`, `district`, `municipality`, `minArea`, `maxArea`, `location`,
`ownership`, `maxMotorwayKm` und `maxAirportKm` in der URL.
Entfernungsgrenzen sind inklusive; bei mehreren Anschlüssen genügt ein
passender Anschluss innerhalb der Grenze. Fehlende Entfernungen erfüllen
einen gesetzten Filter nicht. Beide Entfernungsfilter werden mit UND verknüpft.

Die Ergebnisüberschriften sortieren Name, Gemeinde/Ort, Landkreis und Gesamtfläche.
Klickfolge: aufsteigend, absteigend, unsortiert. Sortiert wird vor der
Seiteneinteilung; fehlende Werte stehen in beiden Richtungen am Ende.
`sort` und `order` erhalten die Reihenfolge in Detailnavigation und Rücksprung.
Ein Sortierwechsel beginnt auf Seite 1; „Zurücksetzen“ hebt die Sortierung auf.

Selects verwenden das Erscheinungsbild der Original-Selectric-Felder mit
nativen, per Tastatur bedienbaren Auswahllisten; zusätzliches jQuery ist nicht
erforderlich. Buttons verwenden die vorhandenen Original-CSS-Klassen. Bei Flächen wird keine Kategorieauswahl angezeigt, weil alle aktuellen
Einträge dieselbe Kategorie besitzen. Die Trefferliste zeigt die Gesamtfläche.
Fehlende Werte bleiben leer bzw. werden mit einem Gedankenstrich dargestellt.
Detailseiten zeigen vorhandene Objektangaben in getrennten Boxenreihen.
Google Maps wird erst nach ausdrücklicher Aktivierung geladen. Die Suche bietet
„Karten aktivieren“ als Freigabe für die Detailseiten; die Ergebnisliste enthält
keine Karten.
Auf Detailseiten ersetzt ein anklickbarer Platzhalter zunächst den Iframe.
Die Freigabe wird in `sessionStorage` für den aktuellen Browser-Tab gespeichert
und zwischen Suche und Detailseiten geteilt. Ohne verfügbaren Browser-Speicher
gilt sie nur für die aktuelle Seite. Über den Schalter in der Suche bzw.
„Karten deaktivieren“ auf der Detailseite lassen sich die Iframes wieder entfernen.
Auch bei gespeicherter Freigabe enthalten die statisch erzeugten HTML-Dateien
keine Maps-Iframes; diese entstehen erst nach der browserseitigen Prüfung.
Ohne JavaScript bleiben Karten deaktiviert.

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

VS Code empfiehlt die Erweiterung `esbenp.prettier-vscode`. Mit installierter
Erweiterung wird beim Speichern automatisch die Projektkonfiguration verwendet.
