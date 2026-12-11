# Radio — Mehr nicht. · v28

Progressive Web App für Live-Radio, Favoriten und Sendersuche. v28 erlaubt die Auswahl von 1 bis 5 Favoriten für die Radio-Knopfleiste. Die Projektstruktur aus v25 bleibt erhalten.

## Starten

Alle Dateien und Unterordner an derselben HTTPS-App-Basis-URL bereitstellen. Kein Build, kein npm und kein Backend nötig. `index.html`, `sw.js`, `manifest.webmanifest` und `boiler-room.json` bleiben im Stammverzeichnis. Für einen lokalen Test:

```sh
python3 -m http.server 8000
```

Dann `http://localhost:8000/` öffnen. HTTPS oder localhost ist für den Service Worker erforderlich. Bei einem Update die gesamte App gemeinsam ausliefern, nicht nur einzelne Skripte oder Stylesheets. Alte, nicht mehr benötigte Dateien können nach der Veröffentlichung entfernt werden. Die App-URL und Browserdaten beibehalten, damit vorhandene Favoriten und Einstellungen weiterhin verfügbar sind.

## Projektstruktur

```text
radio/
├── index.html              HTML und geordnete Ressourcenliste
├── app.js                  Start und Initialisierung
├── style.css               Variablen und Basisgestaltung
├── js/                     Fachlogik
│   ├── core/               Konfiguration, Zustand, Speicher
│   ├── audio/              Player, Recovery, EQ, Lautstärke, Diagnose
│   ├── favorites/          Favoriten, Sortierung, Presets
│   ├── stations/           API, Suche, Senderdaten, Artwork
│   ├── ui/                 Menüs, Karten, Dialoge
│   └── platform/           PWA-Installation
├── css/                    Komponenten- und Responsive-Styles
├── icons/                  PWA-Icons
├── radio.webp              Originales Radiobild
├── manifest.webmanifest    PWA-Identität
├── boiler-room.json        Metadaten / Offline-Ressourcen
├── sw.js                   App-Shell-Cache
├── docs/                   Architektur, Release-Historie, Testanleitung
└── tests/                  Automatisierte Struktur-, Cache- und Browsertests
```

## Weiterführend

- [Architektur und Dateiverantwortung](docs/ARCHITEKTUR.md)
- [Tests und Release-Checkliste](docs/TESTS.md)
- [Änderungen in v28](docs/CHANGELOG.md)
- [Originaldokumentation bis v24](docs/Versionshistorie-bis-v24.txt)

Offline sind App-Oberfläche und lokal gespeicherte Favoriten verfügbar; Live-Streams und neue Sendersuchen benötigen Internet. Details zu Diagnose und Recovery stehen in der historischen v24-Dokumentation und der Architekturübersicht. `docs/` und `tests/` sind Entwicklungsressourcen, keine zur Laufzeit benötigten Offline-Ressourcen.
