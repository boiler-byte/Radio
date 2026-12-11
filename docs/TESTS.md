# Tests und Release-Checkliste

## Voraussetzungen

Python 3.10+ und Node.js 18+ für Struktur-/Cache-Tests; Python-Playwright mit Chromium für Browser-Regressionstests. Die laufende Radio-App benötigt diese Werkzeuge nicht.

Aus dem Projektstamm:

```sh
python3 tests/test_structure.py
node tests/test_service_worker.cjs
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium
python3 tests/test_browser.py
```

Alternativ kann ein vorhandenes Chromium über `CHROMIUM_PATH=/pfad/zu/chromium python3 tests/test_browser.py` verwendet werden.

| Test | Umfang |
| --- | --- |
| `test_structure.py` | Referenzen, Versionsparameter, Cache-Vollständigkeit, Skriptreihenfolge, JS-Syntax, PWA-Identität und Speicherschlüssel |
| `test_service_worker.cjs` | Realer SW-Code in einer Node-VM: Installation, Cache-Migration, Offline-Navigation, alle Assets, keine Stream-/API-Interzeption; simulierte Cache API |
| `test_browser.py` | Tatsächliche HTML-/CSS-/JS-Dateien in Chromium, jede JS-Datei einzeln als klassisches Skript in HTML-Reihenfolge; Medien, Netz und AudioContext simuliert; 18 Recovery-Szenarien, Menü, leere Preset-Taste, 35 Lautstärkeprüfungen, Favoriten in der Sitzung |

Die Browser-Tests verwenden einen deterministischen virtuellen Zeitgeber. `radio.webp` wird lokal in den Test-DOM geladen. Die Tests verändern den Produktionscode nicht. Das Testverfahren umgeht absichtlich die HTTP-Navigation und benötigt keine laufenden Streams, externe API oder aktive PWA-Installation. IndexedDB-Persistenz, echtes Service-Worker-Hosting, Netzwerkverhalten und reale Audiowiedergabe werden damit nicht vollständig geprüft.

## Prüfstatus v28

- 3 Strukturtests, 4 Service-Worker-Testgruppen und 25 Browser-Testgruppen bestanden; keine Seitenfehler.
- Neue Prüfung: alle fünf Auswahlwerte, Reihenfolge, vollständige Kachelliste, Wiederherstellung aus simuliertem localStorage und leere Knopfleiste.
- Reale Altgeräte-/PWA-Tests nicht durchgeführt.

## Prüfstatus v27 (historisch)

- 3 Strukturtests, 4 Service-Worker-Testgruppen und 24 Browser-Testgruppen bestanden; keine Seitenfehler.
- Geometrie- und Hover-Test für fünf Bildschirmbreiten und beide Menüzustände bestanden. Reale Altgeräte-/PWA-Tests nicht durchgeführt.

## Prüfstatus v26 (historisch)

- 3 Strukturtests und 4 Service-Worker-Testgruppen bestanden.
- 23 Browser-Testgruppen bestanden (Chromium, simulierte Medienereignisse), einschließlich leerer Knopffläche und Wiederherstellung beider Symbole. Keine Seitenfehler.
- Reale PWA-Updates und Altgerätetests nicht durchgeführt.

## Prüfstatus v25 (historisch)

- 3 Strukturtests bestanden (einschließlich JS-Syntax aller 21 App-Skripte und `sw.js`).
- 4 Service-Worker-Testgruppen bestanden (simulierte Cache API, Unterverzeichnis-URL).
- 22 Browser-Testgruppen bestanden; darunter 18 Recovery-Regressionen, 35 Lautstärke-Kombinationen (320/375/430/768/1200 px, 0/25/50/55/67/75/100 %) und Favoritenoperationen. Keine unbehandelten JavaScript-Seitenfehler.
- CSS-Kaskade gegen v24 verglichen: alle Regeln und ihre Reihenfolge erhalten.
- Die Testumgebung blockiert echte lokale HTTP- und Datei-Navigation in Chromium. Ein vollständiger PWA-Installations-/Update-Test, ein IndexedDB-Persistenztest und echte Stream-/Altgerätetests sind daher offen.

## Manuelle Abnahme nach Deployment

1. App unter der bisherigen HTTPS-URL öffnen, einmal neu laden. Diagnose muss V28 zeigen.
2. Entwicklertools: keine fehlenden Skripte oder Styles, Service Worker aktiv, Cache `radio-shell-2026-12-v28` vorhanden.
3. Bestehende Favoriten, Kurzlabels, Lautstärke, EQ- und Menü-Einstellungen prüfen. Favoriten hinzufügen/entfernen und nach Neuladen erneut prüfen.
4. Auf Smartphone und Tablet prüfen: Menü-Tabs, leere Preset-Taste, Regler und Kreisbogen, EQ, Hörzeit.
5. Live-Stream starten, WLAN kurz unterbrechen, wieder verbinden; danach einen Test mit ausgeschaltetem Bildschirm und Kompatibilitätsmodus durchführen.
6. Nach einem vollständigen Online-Aufruf offline neu öffnen: Oberfläche und gespeicherte Favoriten sollten verfügbar sein. Keine externen Streams im Cache erwarten.

## Checkliste für künftige Releases

- `boiler-room.json`: Version, Versionsname, Datum und Laufzeitdateiliste aktualisieren.
- `index.html`: JS-/CSS-Versionen, Dateipfade und Diagnose-Versionsanzeige prüfen.
- `sw.js`: Cache-Version und Precache-URLs synchron zur Metadatenliste halten.
- `app.js`: Startmeldung aktualisieren; Storage-Schlüssel nicht ohne geplante Migration ändern.
- Alle automatisierten Tests und nach Möglichkeit die manuelle Abnahme durchführen.
- Alle Dateien in einem gemeinsamen Release ausliefern; die App-URL bleibt unverändert.
