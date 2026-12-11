# Architektur · v28

## JavaScript

Die App verwendet weiterhin klassische Skripte, jetzt in fachliche Dateien aufgeteilt. Die Skripte sind in `index.html` als `defer` eingebunden und werden in Dokumentreihenfolge ausgeführt. Es ist kein Bundler, kein Modullader und keine zusätzliche Runtime erforderlich. Die Entscheidung für klassische Skripte vermeidet eine neue ES-Modul-Anforderung für ältere Browser. Die bereits in v24 verwendeten JavaScript-Sprachmerkmale bleiben erhalten; dadurch ist keine pauschale Kompatibilität mit jedem Altbrowser garantiert.

Gemeinsame Konstanten, Funktionen und Zustände werden über globale **lexikalische Bindungen** (`const`/`let`) geteilt, nicht als neue Properties auf `window`. Dies ist keine vollständig gekapselte ES-Modul-Architektur. Abhängigkeiten über die Fachgrenzen sind weiterhin vorhanden, etwa zwischen Player, Recovery, EQ und Diagnose. Die Initialisierung von Einstellungen erfolgt nach `config.js` und `state.js`. Listener, Watchdog und Hörzeituhr werden erst durch `app.js` aktiviert, nachdem sämtliche Fachdateien geladen sind. Funktionsdeklarationen aus v24 wurden auf benannte Funktionsausdrücke mit `const` umgestellt, um globale `window`-Namenskollisionen (z. B. `openDatabase`) zu vermeiden.

| Datei | Verantwortlichkeit |
| --- | --- |
| `app.js` | Einstieg, Listener verbinden, Favoriten laden, Menü wiederherstellen |
| `js/core/config.js` | API-/DB-Konstanten, DOM-Referenzen, SVG-Icons |
| `js/core/state.js` | Gemeinsamer Zustand, Sender, Tabs, Favoriten, Playback |
| `js/core/settings.js` | Einstellungen lesen und zusammenführen |
| `js/core/database.js` | IndexedDB, Favoriten, Discovery-Cache |
| `js/platform/pwa.js` | Service-Worker-Registrierung, Installationsdialog |
| `js/audio/player.js` | Stream, Wiedergabe, HLS, Media Session, Medienereignisse |
| `js/audio/recovery.js` | Wiedergabewunsch, Watchdog, Backoff, WLAN-/Standby-Recovery |
| `js/audio/diagnostics.js` | Diagnoseprotokoll, manuelle Audiowahl, Neustart |
| `js/audio/spectrum.js` | Web-Audio-Graph, EQ, direkter Audio-Fallback |
| `js/audio/volume.js` | Lautstärke, Eingabe, SVG-Marker und Kreisbogen |
| `js/favorites/store.js` | Favoriten hinzufügen, löschen und umordnen |
| `js/favorites/sorting.js` | Drag-and-drop, Touch, Tastatur-/Sortierereignisse |
| `js/favorites/presets.js` | Kurzlabels, Label-Dialog, mechanischer Tastenklick |
| `js/stations/api.js` | API-Requests, Spiegelserver, Abbruch, Timeout |
| `js/stations/model.js` | Normalisierung, Anzeigenamen, URL-Prüfung |
| `js/stations/artwork.js` | Fallback-Logo, Komprimierung, Blob-URLs |
| `js/stations/discovery.js` | Entdecken, Suche, Filter, Länder, lokaler Cache |
| `js/ui/common.js` | Status, Info-Dialog, Toast und Hörzeituhr |
| `js/ui/menu.js` | Tabs und Menü-Drehknopf |
| `js/ui/station-cards.js` | Karten, Listen, Favoriten-/Wiedergabeanzeigen |

Die Startreihenfolge steht in `index.html`; `app.js` muss als letztes Skript geladen werden. Neue Event-Registrierungen gehören in die passende `bind…`-Funktion, die beim Start einmal aufgerufen wird. Keine Fachdatei sollte eigenständig den Startvorgang auslösen. Keine Testschnittstellen im Produktionscode; der Browser-Test greift im Testkontext auf vorhandene lexikalische Bindungen zu.

### Audioablauf

`player.js` hält den Wiedergabewunsch unabhängig vom tatsächlichen Medienzustand. `recovery.js` reagiert auf Fehler, unerwartete Pausen und fehlenden Medienfortschritt (15 s, Prüfung alle 3 s). Wiederverbindungsintervalle aus v24: 1 / 3 / 5 / 10 / 30 s, anschließend 30 s. `spectrum.js` steuert den optionalen Web-Audio-Graph und Fallback auf direkte Wiedergabe. `diagnostics.js` schreibt maximal 150 lokale Einträge; der bisherige Schlüssel mit Suffix `V24` bleibt absichtlich erhalten. Eine manuelle Pause oder ein Senderwechsel beendet veraltete Wiederverbindungsversuche.

## CSS

Die Stylesheets sind in `index.html` direkt verlinkt. Die Reihenfolge entspricht der ursprünglichen v24-Kaskade; insbesondere ältere Responsive-Regeln und später ergänzte Overrides werden nicht zusammengezogen oder neu sortiert. Bei der Aufteilung wurden alle CSS-Regeln und ihre Reihenfolge erhalten (nur Einrückungen und Leerzeilen geändert).

| Datei in Lade-Reihenfolge | Verantwortlichkeit |
| --- | --- |
| `style.css` | Designvariablen, Reset, Grundlayout und Icons |
| `css/radio.css` | Signalstatus, Radio-Hero, Regler, erste Preset-Regeln |
| `css/panels.css` | Sektionen und Leerzustände |
| `css/filters.css` | Entdecken-Filter und Formular |
| `css/station-cards.css` | Senderkarten, Logos, Ladezustände |
| `css/player.css` | Playerleiste und Lautstärke-Slider |
| `css/dialogs.css` | Info-Dialog, Buttons und Toast |
| `css/responsive.css` | Gemeinsame Breakpoints und reduzierte Bewegung |
| `css/radio-controls.css` | Tastenbewegung und magisches Auge |
| `css/favorites-sort.css` | Sortierzustände und Drag-Ghost |
| `css/spectrum.css` | EQ-Bänder, Modi und EQ-Toggle |
| `css/presets.css` | Tastenbeschriftung und Label-Editor |
| `css/responsive-refinements.css` | Mobile Radio-Zuschnitte, Filter und SVG-Feinanpassung |
| `css/menu-tabs.css` | Tabs und leere Preset-Taste |
| `css/diagnostics.css` | Diagnose-Bereich und Legacy-Dialog |

Künftige Anpassungen möglichst in der zuständigen Fachdatei vornehmen. Bei Kaskadenänderungen auf Reihenfolge, Spezifität und mobile Breakpoints achten. Die Originalgrafik bleibt im Stammverzeichnis. Neue relative CSS-Ressourcen müssen relativ zur jeweiligen CSS-Datei aufgelöst werden.

## PWA, Speicherung, Deployment

- Manifest-Identität, Start-URL und Scope bleiben `./`.
- IndexedDB: `weltwelle-radio`, Schema 2, Stores `favorites` und `discoveryCache`.
- Einstellungen: `weltwelleRadio`; Diagnose: `weltwelleRadioStreamDiagnosticsV24`.
- `sw.js` precacht alle Laufzeitdateien inklusive aller versionierten JS-/CSS-Dateien. Navigation bleibt network-first mit Offline-Fallback; versionierte App-Shell-Assets bleiben cache-first. Fremde Streams, API und Logos werden nicht abgefangen.
- `boiler-room.json` enthält die Laufzeitressourcen ohne Querystring; `index.html` und `sw.js` benutzen für CSS/JS denselben Versionsquery `?v=25`.
- `docs/` und `tests/` bleiben außerhalb des App-Shell-Caches. Sie können bei einem reinen Produktionsdeployment weggelassen werden.
- Release-Dateien gemeinsam deployen (idealerweise atomar), App-Basis-URL und gespeicherte Browserdaten nicht verändern.

Die Anzahl der Preset-Tasten wird als `presetCount` in den vorhandenen lokalen Einstellungen gespeichert (1–5, Standard 5). `bindPresetCount()` stellt sie vor dem Laden der Favoriten wieder her; `renderFavoritePresets()` begrenzt nur die Knopfleiste, nicht die Kachelliste.
