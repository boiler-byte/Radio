# Versionshistorie

## v28 — Einstellbare Radio-Knopfleiste (2026-12-11)

- Inline-Dropdown 1–5 oberhalb der Favoritenliste; Standard 5.
- Sofortige Aktualisierung der Knopfleiste, lokale Speicherung der Auswahl; Favoriten bleiben unverändert.
- Cache und Ressourcenreferenzen auf v28 aktualisiert.

## v27 — Passgenauer Menü-Toggle (2026-12-11)

- Linken Toggle anhand der Originalbildkoordinaten positioniert und dimensioniert; inneres Symbolfeld an die Knopffläche angepasst.
- Hover- und Fokus-Skalierung entfernt; Druckeffekt beim aktiven Klick bleibt erhalten.
- Regressionstest für fünf Bildschirmbreiten und beide Menüzustände ergänzt; Cache und Ressourcenreferenzen auf v27 aktualisiert.

## v26 — Menü-Toggle ohne inaktives Symbol (2026-12-11)

- Bei geschlossenem Menü ist die Knopffläche leer; Herz und Lupe+ bleiben bei geöffnetem Menü erhalten.
- Klickfläche, Tab-Auswahl und Bedienbarkeit bleiben unverändert.
- App-Shell und Ressourcenreferenzen auf v26 aktualisiert.

## v25 — Projektstruktur, Dokumentation und Tests (2026-12-11)

- `app.js` von 1.932 auf 50 Zeilen verkleinert; 20 zusätzliche JavaScript-Dateien nach Verantwortlichkeit unter `js/`.
- `style.css` von 554 auf 43 Zeilen verkleinert; 14 zusätzliche Stylesheets unter `css/`, ursprüngliche Kaskade beibehalten.
- Event-Registrierung in `bind…`-Funktionen und zentraler Start nach Laden aller Fachdateien.
- `docs/` mit Architektur, Testanleitung, Release-Checkliste und bisheriger Dokumentation.
- `tests/` mit Struktur-/Syntax-, Service-Worker- und Chromium-Regressionstests.
- Service-Worker-Cache, Metadaten und Ressourcenreferenzen auf v25 aktualisiert.
- Keine beabsichtigten funktionalen oder visuellen Änderungen. Speicheridentität, Favoriten und Diagnosehistorie beibehalten.

Prüfstatus und Einschränkungen: [TESTS.md](TESTS.md).

## v24 und frühere Versionen

Die originale Dokumentation wurde vollständig archiviert: [Versionshistorie-bis-v24.txt](Versionshistorie-bis-v24.txt). Darin genannte alte Dateipfade und Prüfstände sind historisch, nicht die aktuelle Projektstruktur.
