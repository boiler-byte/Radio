## v5
### Radio Knopfleiste
- Begrenze die Buttons auf 5.
- Wenn man einen Button das zweite mal drückt, wird der Sender pausiert.

### Manuelle Favoriten-Sortierung
- Man kann Favoriten verschieben. Einfach die Kachel ziehen. Deterministisch/ Vorhersehbar.

### Magisches Auge
Das kleine Sichtfenster oben rechts im Lautsprecherbereich leuchtet grün, sobald ein Stream erfolgreich abgespielt wird.

### Mechanische Tasten
Die Tasten bewegen sich beim Drücken mit einem leisen mechanischen Klickgeräusch.


## v6
### Menü-Buttons Favoriten und Entdecken
Die Buttons können die Siete mit einem zweiten Klick ausblenden.
Mach den jeweils aktiven Button optisch kenntlich.

### Entdecken Liste - Favoriten kennzeichnen
Favoriten sind kaum zu erkennen.

## v7

Mach die Fußleiste (© RADIO ... ) zu einem Dialog/Modal, dass beim Klick auf "Signal verbunden" erscheint.

Speichere den Zustand der Menü-Buttons in localStorage.weltwelleRadio = {...}.


## v8

### Player
- Ein Klick auf eine Radio-Kachel öffnet den Player
- Der Player enthält ein Favoriten-Toggle

### Deine Favoriten
- Entferne den Hinweis für die Reihenfolge in den Favoriten
- Entferne das Favoriten-Toggle aus der Radio-Kachel


## v9

### Player
- Verschiebe den Favoriten-Button auf die linke Seite.
- Entferne den Schließen-Button.
- Das magic-eye ist auch ein Play-Button-Toggler, wenn der Player geöffnet ist.

### v10

### Magic Eye
- Bei einem pausierten Stream leuchtet das Auge gelb.

### Radio Kachel-Klick
- Ein Klick auf eine Radio-Kachel (außerhalb des Hören-Buttons) öffnet den Player ohne den Stream zu starten.

### Radio Kachel Grip-Icon
- Entferne das Grip-Icon

## v11

### Radio-Bild - Frequenzbereich als Audio-Visualisierung
Die drei Balken reagieren auf den laufenden Stream.
Zum Beispiel:
- Balken 1: tiefe Frequenzen
- Balken 2: mittlere Frequenzen
- Balken 3: hohe Frequenzen
Dann bewegen sich die Balken je nach Musik, Sprache oder Pegel unterschiedlich.

## v12, v13 - EQ Balken

## v14

### Menü Favoriten/Entdecken - Toggle
- Der Favoriten-Button wechselt 3 Modi
    - Favoriten
    - Entdecken
    - Leere Seite

### Lautstärke Drehregler
- Der rechte Drehknopf im Radio wird zu einem Drehknopf für die Lautstärke im passenden Design.


## v15

### Lautstärke Drehregler
- Zeige einen dezenten, gelben Balken für die Lautsärke um den drehregler an.
- Der drehregler wird wie ein vertikaler rangeslider bedient. Nach oben ziehen wird lauter, nach unten leiser.

## v16

### Cache von der Entdecken-Seite mit default settings
Cache das Ergebnis in der indexeddb mit den default Settings (Deutschlan/MV) um unnötige API Aufrufe zu vermeiden.

### Größeres Radio auf kleinen Bildschirmen
Bei Smartphone Hochkant Ansicht das Radio so weit heran zoomen, dass die braunen Ränder links und rechts abgeschnitten sind, damit die Buttons zugänglicher werden.

### Radiostation Icon
Das Icon des Radiosenders soll erhalten bleiben, wenn ein Sender als Favorit markiert wird. Icons werden auch in indexeddb gespeichert.

### Radio Knopfleiste
Die Buttons zeigen das Icon des radio senders.

## v17

### EQ-Anzeige als Toggler
Ein Klick auf die EQ-Anzeige im Frequenz-Abschnitt des Radio-Bilds blendet die EQ-Anzeige aus und ein weiterer wieder ein.

## v19

### EQ-Anzeige
- Entferne den Hinweis #spectrum-status

### Einfache Entdecken Filter
- Vereinfache das Filtermenü, damit ist auf Smartphones besser nutzbar ist.

## v20

### EQ-Anzeige Toggle Modi
1. EQ-Anzeige mit Balken von links nach rechts (wie bisher)
2. EQ-Anzeige mit Balken von der Innen nach Außen
3. EQ-Anzeige mit Balken von Außen nach Innen
4. EQ-Anzeige aus

## v21
### EQ-Anzeige Toggle Modi
Default: 2. Balken von der Innen nach Außen



