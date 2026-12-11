RADIO — MEHR NICHT. | Progressive Web App

DATEIEN
- index.html: HTML-Struktur der App
- style.css: Gestaltung und responsive Layouts
- app.js: App-Logik, Player, Favoriten und PWA-Registrierung
- radio.webp: das bestehende Hero-Bild
- manifest.webmanifest: Installations-Metadaten
- sw.js: Offline-Cache fuer die App-Oberflaeche
- icons/: App- und iOS-Icons

STARTEN UND INSTALLIEREN
1. Alle Dateien und Unterordner unveraendert auf einen HTTPS-Webserver hochladen.
2. Die Website im Browser oeffnen und ueber dessen App-Installieren-Menue installieren.
   In kompatiblen Browsern erscheint zusaetzlich unten der Button 'App installieren'.
   Auf iPhone/iPad in Safari: Teilen > Zum Home-Bildschirm.
3. Lokal zum Testen: im entpackten Verzeichnis `python3 -m http.server 8000`
   ausfuehren und http://localhost:8000/ oeffnen.

OFFLINE
Die App-Oberflaeche und lokal in IndexedDB gespeicherte Favoriten stehen
nach dem ersten erfolgreichen Laden ohne Internet zur Verfuegung.
Sendersuche, Stations-Logos aus dem Netz und Radiostreams brauchen Internet.
Favoriten sind pro Browser-/App-Installation gespeichert.
Der Service Worker wird auf HTTPS oder localhost registriert, nicht ueber file://.

BOILER ROOM - METADATENSTANDARD V2
- manifest.webmanifest, boiler-room.json und sw.js liegen in der App-Basis-URL.
- Die bestehende PWA-Identitaet (id, start_url, scope), App-Logik,
  IndexedDB und Service-Worker-Strategie bleiben unveraendert.
- Technische App-Version 1: erstmalige Zuordnung nach Standard v2.
  Der vorhandene Cache-Name und die IndexedDB-Schemaversion sind keine
  bisherigen technischen App-Versionsnummern.
- created ist null: das Erstveroeffentlichungsdatum ist nicht belegt.
- updated: 2026-12-08, Datum des bereitgestellten Integrationspakets.
  Bei spaeterer Erstveroeffentlichung dieses Pakets das Datum anpassen.
- Offline-Modus partial: App-Oberflaeche, gespeicherte Favoriten und
  lokal gespeicherte Favoritenbilder bleiben nutzbar. Senderverzeichnis,
  Streams, externe HLS-Bibliothek und nicht gespeicherte Logos brauchen Internet.
- Die Dateien aus boiler-room.json sind relativ zur App-Basis-URL.
- Ein Workspace-Einstieg kann auf die vorhandene App-URL zeigen.
  Eine bestehende Workspace-Konfiguration wird nicht veraendert.
- Bei jeder weiteren Veroeffentlichung die technische App-Version erhoehen
  und das Veroeffentlichungsdatum sowie die Offline-Ressourcen pruefen.

PRUEFSTATUS DES VORHERIGEN INTEGRATIONSPAKETS (V1)
- Bestanden: JSON-Schema v2 mit Datumsformatpruefung, Manifest-Pflichtfelder,
  unveraenderte PWA-Identitaet und Icon-Abmessungen, alle Schnittstellendateien
  und Offline-Ressourcen per lokalem HTTP unter einer Unterverzeichnis-URL,
  JavaScript-Syntax von sw.js und index.html.
- index.html, sw.js und Bilder sind bytegleich mit dem Originalpaket.
- Offline-Einstufung und Ressourcenliste anhand Quellcode und bestehender
  Precache-Liste geprueft. Browser-Laufzeittest (Offline, Favoriten, iframe)
  durch Umgebungsrichtlinie blockiert; nicht als bestanden gewertet.
- Live-Streams, produktiver Boiler-Room-Workspace und produktive
  Server-Header wurden nicht getestet.

V3 RADIO KNOPFLEISTE
- Die fotografierte Drucktastenreihe wird durch echte Sendertasten im
  Retro-Stil ueberdeckt. Dieselben sortierten Favoriten wie in der Liste
  werden von links nach rechts angezeigt (zuletzt gespeichert zuerst).
- Bei vielen Favoriten laesst sich die Reihe horizontal scrollen.
- Ein Klick startet den Sender ueber den vorhandenen Player; der
  ausgewaehlte Sender wird als gedrueckte Taste dargestellt.
- Favoritenliste, Drehknopf-Navigation, PWA-Identitaet und IndexedDB
  bleiben erhalten.
- Technische App-Version 3, Schema-Version weiterhin 2. Der Service-
  Worker-Cache erhaelt einen neuen Namen fuer die aktualisierte Oberflaeche.
- V3-Pruefung: Schema und JavaScript-Syntax bestanden. Ein isolierter
  DOM-Funktionstest mit Testobjekten bestaetigt Reihenfolge, leeren Zustand,
  Klick-Weiterleitung, Auswahl, Hinzufuegen und Entfernen von Favoriten.
  Der Browser-Aufruf wurde durch ERR_BLOCKED_BY_ADMINISTRATOR verhindert;
  Darstellung, Touch-Bedienung, Offline-Update und Live-Streams sind nicht
  im laufenden Browser verifiziert.

V4 APP AUFTEILEN
- CSS und JavaScript aus index.html in style.css und app.js ausgelagert.
- Die Stylesheet- und Script-Positionen sowie der Inhalt der ausgelagerten
  Bloecke bleiben erhalten. Keine Aenderung an Design oder App-Logik.
- Beide Dateien sind in boiler-room.json und im Service-Worker-Precache
  enthalten. Cache-Name und technische App-Version auf v4 aktualisiert.
- Schema-Version 2, PWA-Identitaet und IndexedDB bleiben unveraendert.
- V4-Pruefung: Ausgelagerte Bloecke bytegleich mit V3, HTML durch
  Rueckeinsetzen bytegleich rekonstruierbar; JavaScript-Syntax, Schema v2,
  Offline-Dateiliste und HTTP-Erreichbarkeit bestanden. Browser-Laufzeittest
  durch ERR_BLOCKED_BY_ADMINISTRATOR blockiert; Offline-Neustart und
  Live-Streams nicht im Browser verifiziert.

V5 RADIO KNOPFLEISTE, SORTIERUNG UND MAGISCHES AUGE
- Maximal fuenf Sendertasten, in der Reihenfolge der ersten fuenf Favoriten.
  Alle weiteren Favoriten bleiben in der Liste verfuegbar. Erneutes Druecken
  pausiert den Sender (auch waehrend des Verbindungsaufbaus), ein weiterer
  Druck setzt ihn fort. Ein anderer Sender ersetzt die aktuelle Wiedergabe.
- Kacheln ausserhalb der Herz- und Play-Buttons mit der Maus ziehen. Auf
  dem Touchscreen die Kachel kurz halten oder direkt am Griff ziehen.
  Die Zielposition ist die naechstgelegene feste Rasterposition; die
  Vorschau zeigt die neue Reihenfolge. Loslassen ausserhalb der Liste oder
  Escape bricht ab. An den Bildschirmraendern wird automatisch gescrollt.
  Alternativ: Kachel fokussieren und Alt + Pfeiltasten verwenden.
- Reihenfolge wird als position im bestehenden IndexedDB-Favoritenspeicher
  abgelegt; alte Favoriten werden in ihrer bisherigen Reihenfolge migriert.
  Neue Favoriten werden angehaengt. Kein Loeschen der bestehenden Datenbank.
- Das Magische Auge im originalen Sichtfenster leuchtet ausschliesslich
  bei bestaetigter Wiedergabe (playing). Es erlischt bei Pause, Puffern,
  Fehler, Senderwechsel und Schliessen des Players.
- Sendertasten haben mechanischen Hub und einen leisen, lokal mit Web Audio
  erzeugten Klick. Keine neue externe Abhaengigkeit oder Audiodatei.
  Bei blockiertem Web Audio bleibt die Radiofunktion erhalten.
- Die Wiedergabesteuerung ist mit Sendertasten, Kacheln und Player konsistent.
  Ein pausierter HLS-Verbindungsaufbau startet nicht von selbst neu.
- Technische App-Version 5, Schema-Version 2, Cache-Name v5. Die bisherige
  PWA-Identitaet, Offline-Ressourcenliste und IndexedDB-Version bleiben.
- V5-Pruefung: JavaScript-Syntax, Boiler-Room-Schema inkl. Datumsformat,
  lokale Ressourcen und isolierter JavaScript-Funktionstest mit simuliertem
  DOM, IndexedDB und Audioereignissen. Der Funktionstest umfasst Migration,
  Fuenf-Tasten-Grenze, Ziehen/Vorschau/Abbruch, Speicherung/Neustart,
  Hinzufuegen/Entfernen, Klicksignalerzeugung, Pause/Fortsetzen, Puffern,
  Fehler/Schliessen und HLS-Verbindungsabbruch. Browser-Navigation wurde
  weiterhin durch ERR_BLOCKED_BY_ADMINISTRATOR verhindert. Die tatsaechliche
  Darstellung, Touch-Bedienung, akustische Ausgabe, reale Streams, Offline-
  Neustart und der produktive Boiler-Room-Workspace sind nicht live geprueft.

V6 RADIO MENUE UND FAVORITENKENNZEICHNUNG
- Die beiden Drehknoepfe Favoriten und Entdecken oeffnen ihre jeweilige
  Liste. Erneutes Druecken des aktiven Knopfs klappt diese Liste zu.
  Ein Wechsel zum anderen Knopf schliesst die bisherige Liste. Sind beide
  geschlossen, bleibt das Radio mit den Sendertasten weiterhin bedienbar.
- Der aktive Menueknopf ist mit einer hellen Messingflaeche und leuchtendem
  Ring markiert. Beide Knoepfe bleiben per Tastatur erreichbar; ihr Zustand
  wird ueber aria-expanded mitgeteilt. Favoriten bleiben der Startbereich.
- Gespeicherte Sender sind in Entdecken am ausgefuellten Herz, hellen
  Herzbutton, goldenen Kachelrahmen und Schriftzug Favorit erkennbar.
  Hinzufuegen und Entfernen aktualisieren die Kennzeichnung automatisch.
- Suchergebnisse und Filter bleiben beim Schliessen erhalten; eine noch
  ausstehende Filtersuche wird beim erneuten Oeffnen ausgefuehrt.
- Player, Sendertasten, Favoritenreihenfolge, Magisches Auge, Datenbank,
  PWA-Identitaet und Offline-Einstufung bleiben erhalten.
- Technische App-Version 6, Schema-Version 2, neuer Cache-Name v6.
- V6-Pruefung: Schema mit Datumsformat, JavaScript- und CSS-Syntax,
  HTTP-Ressourcen, ZIP-Integritaet und simulierte Funktionstests fuer
  Navigation, Favoritenmarkierung, Sucherhalt und die v5-Funktionen bestanden.
  Der Browser-Aufruf war erneut durch ERR_BLOCKED_BY_ADMINISTRATOR gesperrt.
  Visuelle Darstellung, Touch-Bedienung, Offline-Neustart und Live-Streams
  wurden deshalb nicht in einem laufenden Browser verifiziert.

V7 RADIO INFO-DIALOG UND MENUEZUSTAND
- Die bisherige Fussleiste wird als modaler Info-Dialog geoeffnet, wenn
  die Signal-Statusanzeige am Radio angeklickt wird. Das funktioniert in
  allen Signalzustaenden, auch offline. Copyright, Radio-Browser-Link,
  Datenhinweis und PWA-Installationsbutton bleiben erhalten.
- Schliessen ueber X, Escape oder Klick ausserhalb des Dialogs; Fokus
  kehrt zum Signalbutton zurueck. Der Player laeuft im Hintergrund weiter.
- Der Menuezustand wird in localStorage unter weltwelleRadio gespeichert:
  {"activeTab":"favorites"}, {"activeTab":"discover"} oder
  {"activeTab":null}. Weitere vorhandene Einstellungen bleiben erhalten.
  Beim Start wird die gespeicherte Liste geoeffnet (inkl. ggf. Sendersuche),
  bzw. bleiben beide Listen geschlossen. Ohne gueltigen gespeicherten Wert
  werden Favoriten angezeigt. Bei blockiertem Speicher bleibt die App
  bedienbar, der Zustand kann dann nicht dauerhaft gespeichert werden.
- IndexedDB, PWA-Identitaet, Offline-Ressourcen und Funktionen aus V6
  bleiben erhalten. App-Version 7, Schema-Version 2, neuer Cache-Name v7.
- V7-Pruefung: Schema inkl. Datumsformat, JavaScript- und CSS-Syntax,
  HTML-Referenzen, HTTP-Ressourcen, unveraenderte PWA-Identitaet und
  simulierte Funktionstests fuer die drei Menuezustaende inkl. Neustart,
  ungueltigen/gesperrten Speicher, Dialog in allen Signalzustaenden,
  Schliessen und Fokus-Rueckgabe sowie V5/V6-Regressionen bestanden.
  Browser-Aufruf erneut durch ERR_BLOCKED_BY_ADMINISTRATOR gesperrt.
  Visuelle Darstellung, natives Escape-/Fokusverhalten, Touch-Bedienung,
  Offline-Neustart und Live-Streams sind nicht im Browser verifiziert.

V8 RADIO PLAYER UND FAVORITEN
- Ein Klick oder Tipp auf eine Senderkachel in Favoriten oder Entdecken
  oeffnet den Player und startet bei einem neuen Sender die Wiedergabe.
  Ein Klick auf die Kachel des bereits ausgewaehlten Senders aendert den
  Wiedergabezustand nicht. Play/Pause bleibt separat bedienbar.
  Fokussierte Kacheln koennen auch mit Enter oder Leertaste geoeffnet werden.
- Im Player zeigt ein Herz an, ob der aktuelle Sender gespeichert ist.
  Das Herz speichert oder entfernt ihn, ohne die Wiedergabe zu unterbrechen.
  Favoritenliste, Sendertasten und Kennzeichnung in Entdecken werden aktualisiert.
- Unter Deine Favoriten entfallen der sichtbare Sortierhinweis und die
  Herzbuttons in den Kacheln. In Entdecken bleiben Herzbuttons erhalten.
  Griff, Drag-and-drop und Alt + Pfeiltasten bleiben funktionsfaehig;
  nach dem Ziehen wird kein Sender versehentlich durch einen Klick gestartet.
- Der Player ist fuer schmale Displays neu angeordnet. Bestehende
  PWA-Identitaet, Offline-Ressourcen, IndexedDB und Menuezustand bleiben
  erhalten. App-Version 8, Schema-Version 2, neuer Cache-Name v8.
- V8-Pruefung: JavaScript-Syntax, CSS-Syntax, HTML-Referenzen, Metadaten,
  Offline-Dateiliste und ZIP-Integritaet sowie isolierte Funktionstests
  mit simuliertem DOM, IndexedDB und Audio bestanden (Kachelklick,
  Tastatur, Favoriten-Toggle, Entdecken-Markierung, Sortierung,
  Sendertasten, Wiedergabezustand und Schliessen/Wiederoeffnen).
  Browser-Navigation war durch ERR_BLOCKED_BY_ADMINISTRATOR gesperrt.
  Darstellung, native Touch-Bedienung, Offline-Update und reale Streams
  wurden deshalb nicht in einem laufenden Browser geprueft.

V9 RADIO PLAYER UND MAGIC EYE
- Der Favoriten-Button befindet sich ganz links im Player, vor dem
  Senderlogo. Diese Anordnung gilt auch auf schmalen Displays.
- Der Schliessen-Button im Player entfaellt. Play/Pause bleibt erhalten;
  beim Pausieren bleibt der Player geoeffnet. Die optionale Stop-Aktion
  der Media Session kann den Player wie bisher schliessen.
- Das Magic Eye ist bei geoeffnetem Player ein zusaetzlicher nativer
  Play/Pause-Button (Maus, Touch und Tastatur). Beide Play/Pause-Buttons
  nutzen dieselbe Wiedergabefunktion und aktualisieren ihre Beschriftung
  synchron. Die Leuchtanzeige zeigt weiterhin die tatsaechliche Wiedergabe
  an, nicht den angeforderten Wiedergabezustand. Die transparente
  Klickflaeche ist mindestens 44 x 44 CSS-Pixel gross. Bei geschlossenem
  Player ist sie deaktiviert.
- Favoriten, Sortierung, Menuezustand, PWA-Identitaet, Offline-Ressourcen
  und IndexedDB bleiben erhalten. App-Version 9, Schema-Version 2,
  neuer Service-Worker-Cache v9.
- V9-Pruefung: JavaScript- und CSS-Syntax, HTML-Struktur, DOM-Referenzen,
  Metadaten und Offline-Dateiliste sowie simulierte DOM-, Audio- und
  IndexedDB-Funktionstests bestanden. Magic Eye: deaktivierter Zustand,
  Start, Pause, Pufferung, Fehler/Wiederholung, Leuchtanzeige, synchrone
  Beschriftung, Stop und erneutes Oeffnen getestet. Die bisherigen
  Favoriten-, Sortier- und Kachelfunktionen sind ebenfalls getestet.
  Browser-Navigation war durch ERR_BLOCKED_BY_ADMINISTRATOR gesperrt.
  Darstellung, native Touch-/Tastatur-Bedienung, Offline-Update und
  reale Streams wurden nicht in einem laufenden Browser verifiziert.

V10 RADIO MAGIC EYE UND KACHELAUSWAHL
- Das Magic Eye leuchtet gruen bei bestaetigter Wiedergabe und gelb bei
  Pause sowie bei einem ausgewaehlten, noch nicht gestarteten Sender.
  Beim Verbinden, Puffern, bei Fehlern und geschlossenem Player bleibt
  es dunkel. Das Play/Pause-Toggle bleibt wie in v9 erhalten.
- Klick/Tipp auf eine Kachel (auch Enter oder Leertaste bei fokussierter
  Kachel) waehlt den Sender aus und oeffnet den Player ohne Streamabruf,
  HLS-Initialisierung oder Meldung an den Sender-Klickzaehler. Beim
  Wechsel wird die bisherige Wiedergabe beendet. Ein Klick auf die
  bereits ausgewaehlte Kachel veraendert den Wiedergabezustand nicht.
  Hoeren, Player-Play, Magic Eye und Sendertasten starten die Wiedergabe
  weiterhin aktiv. Der Entdecken-Favoritenbutton bleibt separat.
- Das Grip-Icon entfaellt. Sortierung funktioniert weiterhin per Ziehen
  der Kachel mit Maus/Stift, kurzem Halten und Ziehen per Touch sowie
  Alt + Pfeiltasten. Ein schneller Wisch vor dem Halten bleibt Scrollen.
- Bestehende Favoriten, Sortierung, Menuezustand, PWA-Identitaet und
  IndexedDB bleiben erhalten. App-Version 10, neuer Cache-Name v10.
- V10-Pruefung: JavaScript- und CSS-Syntax, HTML-Referenzen, Metadaten,
  Offline-Dateien und ZIP-Integritaet; simulierte DOM-, Audio-, HLS- und
  IndexedDB-Funktionstests fuer die neuen Funktionen und Regressionen
  bestanden. Die Browser-Navigation war durch ERR_BLOCKED_BY_ADMINISTRATOR
  gesperrt. Echte Streams, visuelle Darstellung, native Touch-Bedienung
  und das Offline-Update wurden nicht in einem laufenden Browser geprueft.

V11 RADIO FREQUENZVISUALISIERUNG
- Die drei goldenen horizontalen MW-, SW- und FM-Skalenbalken im
  Radiobild werden bei laufender, analysierbarer Wiedergabe zu drei
  separat reagierenden Audiopegelanzeigen. Frequenzzuordnung von oben
  nach unten: 40-250 Hz (Bass), 250-2000 Hz (Mitten), 2000-12000 Hz
  (Hoehen). Web Audio AnalyserNode, FFT 4096, Spitzenwerte je Band,
  geglaetteter Anstieg und Abfall. Keine Zufallsanimation.
- Bei Pause, Verbindungsaufbau, Fehler, geschlossenem Player und
  ausgeblendetem Tab wird die Originalskala wieder angezeigt. Bei
  prefers-reduced-motion wird auf die Animation verzichtet.
- Echte Frequenzanalyse erfordert Web Audio und CORS-freigegebenen
  Medienzugriff (oder geeigneten HLS/MSE-Zugriff). Die App probiert
  einen separaten analysierbaren Audioplayer und faellt bei Fehlern
  auf den bisherigen, nicht mit Web Audio verbundenen Audioplayer
  zurueck. Dieser spielt ohne Frequenzvisualisierung. Browser koennen
  bei automatischem Wiederanlauf einen erneuten Play-Klick verlangen.
  Es gibt keine Audio-Uebermittlung an einen Analyse-Dienst.
- Bestehende Favoriten, Sortierung, Menuezustand, Magic Eye, PWA-
  Identitaet und IndexedDB bleiben erhalten. App-Version 11,
  Schema-Version 2, neuer Cache-Name v11. Keine neue Bibliothek.
- V11-Pruefung: JavaScript/CSS, HTML-Referenzen, Metadaten und
  ZIP-Integritaet. Simulierte Tests: v10-Regressionen, getrennte
  FFT-Frequenzbereiche und Pegel, Stille, Pause, Pufferung, Sichtbarkeit,
  CORS-Fallback, veraltete Events, Lautstaerke, Kontext-Timeout,
  HLS-Fallback, reduzierte Bewegung. Browser-Navigation war durch
  ERR_BLOCKED_BY_ADMINISTRATOR gesperrt. Echte Streams, native
  Web-Audio-Ausgabe, mobile Hintergrundwiedergabe und die visuelle
  Darstellung konnten nicht im Browser verifiziert werden.


V13 DEZENTE FREQUENZBALKEN
- Die drei Frequenzbalken bleiben auch bei Pause, Stille und fehlendem
  Analysezugriff als goldumrandete, dunkel hinterlegte Skalen sichtbar.
  Groessere Hoehe, heller Live-Pegel, mindestens 5 px auf kleinen
  Displays. Lage auf den drei vorhandenen MW/SW/FM-Linien unveraendert.
  Die Sendertastenleiste waechst bei kleinen Displays nach unten,
  nicht mehr ueber die Frequenzbalken. Die Balken enden vor den
  vergroesserten Drehknopf-Touchflaechen.
- Status unter dem Radiobild zeigt Live-Analyse, Pause, Verbindung,
  keinen messbaren Pegel oder fehlenden Analysezugriff. Kein
  erfundener Pegel und keine Zufallsanimation. Der Pegelbereich
  wurde fuer leisere Signale angepasst. Reduzierte Bewegung wird
  weiterhin respektiert, ohne die Skalen auszublenden.
- Die Wiedergabe faellt bei gesperrtem Analysezugriff auf den normalen
  Audioplayer zurueck. Kein CORS-Proxy, kein neuer externer Dienst.
  Nicht jeder Sender kann im Browser analysiert werden.
- CSS- und JS-URLs mit v13-Cachekennung, aktualisierter Service-Worker-Cache.
  Favoriten, Reihenfolge, Datenbank und App-Identitaet bleiben gleich.
- Pruefung: JavaScript-Syntax, CSS-Parsing, HTML-Referenzen, simulierte
  v10/v11-Regressionen, Frequenzbaender, Statuswechsel, CORS-Fallback,
  rechnerische Layout-Abstaende und ZIP-Integritaet. Kein echter
  Browser- oder Live-Stream-Test in dieser Umgebung moeglich.


V14 MENUE-TOGGLE UND LAUTSTAERKEREGLER
- Linker Drehknopf: Favoriten -> Entdecken -> leere Ansicht ->
  Favoriten. Das Symbol wechselt passend zum Modus. Pfeiltasten
  wechseln vor/zurueck. Der letzte Zustand bleibt gespeichert.
- Leere Ansicht: beide Inhaltsbereiche geschlossen; das Radiobild,
  die Sendertasten und ein geoeffneter Player bleiben sichtbar.
- Rechter Drehknopf: originaler Fotoknopf mit drehbarer Positionsmarke.
  270 Grad Regelweg, Maus/Touch per Antippen oder Drehen, Pfeiltasten,
  Bild auf/ab, Pos1/Ende und Mausrad bei Fokus. 0 bis 100 Prozent.
  Der vorhandene Player-Schieberegler bleibt synchron; beide Audio-
  Pfade erhalten dieselbe Lautstaerke, auch beim Senderwechsel.
  Der Wert bleibt lokal gespeichert. Mobilbrowser koennen die
  eigentliche Lautstaerke der Systemsteuerung vorbehalten.
- App- und Cache-Version 14. CSS/JS-Precache-URLs stimmen wieder
  exakt mit index.html ueberein. Favoriten und Datenbank unveraendert.
- Pruefung: simulierte v10/v12-Regressionen, Frequenzanalyse und
  CORS-Fallback, drei Menue-Modi, Lautstaerke per Drehbewegung,
  Touch, Tastatur und Mausrad, Synchronisierung, Speicherung,
  HTML-/Cache-Referenzen sowie JavaScript/CSS und ZIP. Ein Browser-
  Screenshot konnte in dieser Umgebung nicht erstellt werden.


V15 VERTIKALER LAUTSTAERKEREGLER
- Dezenter gelber 270-Grad-Pegelring um den originalen Fotoknopf.
  Bei 0 Prozent ist nur die dunkle Skala sichtbar, bei 100 Prozent
  der gesamte gelbe Bogen. Die Positionsmarke bleibt synchron.
- Ziehen nach oben macht lauter, nach unten leiser. Der Regelweg
  betraegt 150 CSS-Pixel fuer 0 bis 100 Prozent. Antippen und
  horizontales Ziehen veraendern die Lautstaerke nicht. Pointer-
  Capture unterstuetzt Maus, Touch und Stift auch ausserhalb des
  Drehknopfs. Tastatur und Mausrad bei Fokus bleiben erhalten.
- Player-Regler, beide Audio-Pfade, lokale Speicherung und alle
  anderen Funktionen bleiben unveraendert. App-/Cache-Version 15.
- Pruefung: JavaScript-Syntax, CSS, HTML-/Cache-Referenzen,
  simulierte Maus-/Touch-/Stiftgesten, Grenzen, Abbruch, Tastatur,
  Mausrad, Regler-Synchronisierung, Speicherung und Regressionstests
  fuer Menue, Favoriten, Wiedergabe und HLS. Kein Browser-Livetest.

V16 ENTDECKEN-CACHE, RADIO-ZOOM UND SENDERLOGOS
- IndexedDB-Version 2: neuer Store discoveryCache, Favoriten unveraendert.
- Standardfilter Deutschland/Mecklenburg-Vorpommern, Beliebtheit, sonst keine Filter: 24 Stunden Cache inklusive geladener Seiten und Offset.
- Nach Ablauf erfolgt ein Neuabruf; bei Offline/Fehler bleibt der letzte Stand verfuegbar. Aktualisieren umgeht den frischen Cache. Andere Filter werden weiterhin live gesucht.
- Vollstaendige Laenderliste erst bei Nutzung der Laenderauswahl.
- Smartphone-Hochkant bis 600 CSS-Pixel: Radio mit allen Overlays auf 118 Prozent, Holzraender abgeschnitten.
- Originale Senderlogos bevorzugt; wenn abrufbar, als komprimierte Bild-Blobs in IndexedDB. Bei CORS-Sperre bleibt die URL erhalten, offline lokales Ersatzbild/Initialen. Bestehende Favoriten werden vorsichtig nachmigriert.
- Sendertasten zeigen Logos bzw. Initialen; Bedienung, Reihenfolge und fuenf Tasten unveraendert.
- App-Shell Cache v16. Live-Streams werden nicht gecacht.

V17 EQ-ANZEIGE ALS TOGGLER
- Klick oder Tipp auf die drei Frequenzbalken blendet EQ und Statuszeile aus; ein weiterer Tipp auf denselben Bereich blendet sie wieder ein. Die originalen fotografierten Skalenlinien bleiben sichtbar.
- EQ-Sichtbarkeit wird in den vorhandenen lokalen Einstellungen gespeichert (standardmaessig eingeschaltet).
- Im ausgeblendeten Zustand werden die Frequenz-Abtastung und die Animation pausiert. Der bestehende Audiopfad bleibt verbunden, damit die Wiedergabe ohne Unterbrechung weiterlaeuft.
- Transparente native Schaltflaeche, auch per Tastatur bedienbar; Drehregler, Magic Eye und Sendertasten bleiben unveraendert.
- App-Shell Cache v17, IndexedDB-Version weiterhin 2.


V18 BAKELIT-SENDERTASTEN
- Fuenf mechanische Sendertasten mit matten Oberflaechen, gravierten Kurzlabels
  und gelbem Lichtstrich an der aktiven Taste; Senderlogos bleiben in Karten
  und Player erhalten.
- Automatische Kurzlabels (max. 8 Zeichen). Ueber das Label mit Stift in
  einer Favoritenkarte individuell aenderbar, in IndexedDB als shortLabel
  gespeichert. Leer lassen bzw. Automatisch setzt den Vorschlag wieder ein.
  Vorhandene Favoriten erhalten ohne DB-Migration sofort ein Standardlabel.
- Markantes, lokal synthetisiertes 95-ms-Schaltgeraeusch bei jeder Betaetigung
  der Sendertasten (kein Netzwerkabruf; Audiofreigabe des Browsers erforderlich).
- App-Shell Cache v18. Datenbankversion bleibt 2; Favoriten, Logos, Cache,
  Reihenfolge und Einstellungen werden nicht geloescht.


V19 KOMPAKTE ENTDECKEN-FILTER
- EQ-Statuszeile vollstaendig aus HTML, CSS und JavaScript entfernt; EQ-Toggle
  und Frequenzanalyse bleiben erhalten.
- Entdecken zeigt Suchfeld, Filter-Schaltflaeche und aktuelle Region mit Anzahl
  weiterer Filter. Alle bisherigen Filter in einem standardmaessig geschlossenen
  Bereich; grosse Touch-Ziele, native Auswahlfelder, 16px Eingabeschrift mobil.
- Filter wirken weiterhin sofort (Textsuche mit kurzer Verzoegerung). Fertig
  klappt nur das Menue zu; Filter zuruecksetzen stellt die MV-Vorgaben wieder her.
- Standard-Cache, Aktualisieren, Favoriten und Audiopfad unveraendert. App-Shell
  Cache v19, Datenbankversion weiterhin 2.


V20 EQ-ANZEIGE MIT VIER MODI
- Klick auf die Frequenzskala wechselt: links nach rechts, innen nach aussen,
  aussen nach innen, aus, dann wieder links nach rechts. Die drei Frequenzwerte
  bleiben gleich; nur die Geometrie der Pegelanzeige wechselt.
- Modus wird lokal gespeichert. Alte Einstellung EQ aus bleibt beim Upgrade
  erhalten; EQ an entspricht dem ersten Modus. Aus stoppt die Messanimation,
  aber nicht die Wiedergabe. Die originalen Skalenlinien bleiben sichtbar.
- App-Shell Cache v20; IndexedDB-Version weiterhin 2.


V21 EQ-STANDARD INNEN NACH AUSSEN
- Ohne gespeicherten Modus startet die EQ-Anzeige in Modus 2.
- Gespeicherte Modi und eine alte EQ-aus-Einstellung bleiben erhalten.
- Reihenfolge, Audioanalyse und Wiedergabe bleiben unveraendert.
- App-Shell Cache v21; IndexedDB-Version weiterhin 2.

V22 MENUE-TABS UND LAUTSTAERKE
- Favoriten und Entdecken als Tabs; linker Drehknopf blendet das Menue ein/aus.
- Leere Sendertastenleiste oeffnet Entdecken.
- Lautstaerkemarker und Pegelbogen teilen ein SVG-Koordinatensystem.
- App-Shell Cache v22; IndexedDB unveraendert.

V23 TAB-PANEL UND LAUTSTAERKE
- Abschnittsueberschriften aus beiden Tab-Panels entfernt.
- Lautstaerke-Fuellbogen als echte SVG-Bogengeometrie aus demselben Winkel wie der Drehmarker; keine skalierungsabhaengigen Strichlaengen.
- App-Shell Cache v23; gespeicherte Einstellungen unveraendert.

V24 – STREAM-RECOVERY UND DIAGNOSE (2026-12-11)
- Wiedergabewunsch und tatsaechlicher Medienzustand sind getrennt. Unerwartete
  Pause, Streamende, Medien-/HLS-Fehler und ausbleibender Medienfortschritt
  loesen eine Wiederverbindung mit demselben Sender aus.
- Der Watchdog prueft alle 3 Sekunden, ob die Medienzeit voranschreitet.
  Nach mindestens 15 Sekunden ohne Fortschritt wird die Quelle abgebaut und
  neu aufgebaut. Hintergrund-Timer koennen browserbedingt spaeter laufen.
- Wartezeiten: 1, 3, 5, 10, danach jeweils 30 Sekunden. Nach 30 Sekunden
  kontinuierlichem Medienfortschritt wird die Wartezeit wieder zurueckgesetzt.
  Pause, Stop und Senderwechsel annullieren ausstehende Wiederverbindungen.
- Bei gemeldetem Offline-Zustand wartet die App auf das Netzwerk. Bei Online,
  Rueckkehr in den Vordergrund oder Wiederaufnahme wird der Zustand geprueft.
- Bei Web-Audio-/CORS-Problemen oder zwei Abbruechen im Analysemodus innerhalb
  von 15 Minuten wechselt der aktive Sender automatisch zur Direktwiedergabe.
  Ein Senderwechsel ermoeglicht wieder die automatische Audiowahl.
- Radio-Info (Signal-Anzeige) > STREAM-DIAGNOSE: manueller Neustart ohne
  Senderwechsel, optional dauerhaft gespeicherter Kompatibilitaetsmodus
  ohne EQ, lokales Protokoll mit Kopier- und Loeschfunktion. Das Protokoll
  umfasst maximal 150 Eintraege mit UTC-Zeit und Sendernamen, ohne Stream-URLs.
  Bei blockiertem lokalen Speicher bleibt das Protokoll nur in dieser Sitzung.
- Lautstaerke, Favoriten, EQ-Praeferenz und bisherige Menue-/PWA-Identitaet
  bleiben erhalten. Bei einem Reconnect bleibt die bisherige Hoerzeit erhalten.
- Ist Autoplay vom Browser blockiert, wird ein erneuter manueller Play-Klick
  verlangt. Wenn der Browser die App einfriert/beendet, kann die App nicht
  selbststaendig im Hintergrund weiterarbeiten. Es wird kein Wake Lock benutzt.
- App-Shell Cache und Ressourcenreferenzen auf v24 aktualisiert.
- Pruefung: 18 automatisierte Chromium-Szenarien mit Original-HTML/CSS/JS,
  simulierten Medienereignissen, HLS, AudioContext und Zeitsteuerung bestanden;
  keine JavaScript-Seitenfehler. HTTP-Navigation in der Testumgebung blockiert;
  deshalb kein echter Live-Stream-, Service-Worker- oder Geraete-Langzeittest.
