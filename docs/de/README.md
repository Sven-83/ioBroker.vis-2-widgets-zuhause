# vis-2-widgets-zuhause – Anleitung

Widget-Satz für ein Wand-Tablet im dunklen Design: Kacheln, PIN-Dialog, Wetter, Werte-Karte, Schul-Liste,
Karten-Hintergrund und Grundriss-Seiten (Licht, Steckdose, Rollo, Sicherheit) mit Seitenleiste und Fußbodenheizung.

## Installation

Von GitHub, ohne npm-Release:

```
iob url https://github.com/Sven-83/ioBroker.vis-2-widgets-zuhause
iob add vis-2-widgets-zuhause
iob restart vis-2.0
```

Danach im VIS-2-Editor den Browser mit Strg+F5 neu laden. Die Widgets stehen in der Palette unter **Zuhause**.

## Farben (Projekt-CSS)

Alle Widgets lesen CSS-Variablen und haben dunkle Standardwerte. Zum Anpassen im Projekt-CSS überschreiben:

```css
:root {
  --bg: #232325;  --card: #2b2b2f;  --border: #36363b;
  --text: #ece9e1;  --text-2: #a3a19a;
  --sw-off-bg: #333338;  --sw-off-bd: #44444a;  --sw-off-fg: #cfccc3;
  --sw-on: #f2c14e;  --sw-on-fg: #2a2108;
  --st-on-bg: #183323;  --st-on-bd: #3f8f57;  --st-on-fg: #9fe0b2;  --st-led: #6fe08a;
  --st-off-bd: #4f4f56;
  --warn-bg: #3a1d1f;  --warn-bd: #e5484d;  --warn-fg: #ffb3b3;
  --co2: #4aa3ff;  --light: #f2c14e;  --lock-open: #e5484d;  --lock-closed: #1f7a3a;
  --radius-card: 18px;  --radius-tile: 14px;
}
```

Die Schrift Barlow ist im Widget enthalten (keine Anfrage an Google).

## Umgekehrte Datenpunkte („!“)

Manche Datenpunkte meinen das Gegenteil dessen, was die Widgets erwarten:

- Homematic `UNREACH`: `true` = **kein** Empfang.
- Zigbee `contact`: `true` = **zu**.

Statt eines Alias genügt ein `!` vor der ID, in den Feldern der Kachel und der Fußbodenheizung genauso wie in der Geräteliste des Grundrisses:

```
!hm-rpc.0.ABC1234567.0.UNREACH
!zigbee.0.00158d0001a2b3c4.contact
```

- Gelesen wird das Gegenteil (`true` ↔ `false`, Zahl > 0 ↔ 0); ein unbekannter Wert bleibt unbekannt.
- Schaltet eine Kachel einen umgekehrten Datenpunkt, schreibt sie ebenfalls das Gegenteil.
- Gedacht für An/Aus-Datenpunkte. Für Rollos 0 = offen gibt es weiter `invertieren`.
- Ein Fensterkontakt als Zahl (0 zu, 1 gekippt, 2 offen) braucht nichts: alles über 0 gilt als offen.

## Kachel

Eine Kachel ist 88 × 88 px groß. Wird das Widget größer oder kleiner gezogen, skaliert die Kachel mit; auf dem Handy sind z. B. 72 × 72 px sinnvoll.

| Typ | Aus / normal | An | Tippen |
|---|---|---|---|
| Schalter | grau, Kippschalter links | gelb | schaltet um |
| Schalter, Aus mit PIN | wie Schalter + „PIN“ | gelb | Ein direkt, Aus öffnet den PIN-Dialog |
| Status + Ausschalten | gestrichelt | grün + Power-Symbol | nur Aus; bei „aus“ passiert nichts |
| Status | gestrichelt | grün, LED | keine Aktion |
| Status mit Warnung | grün oder grau | rot + Text der Warnung | keine Aktion |

- **Warnung bei true:** Post = an (true = Post da), Fenster = aus (false = Fenster offen).
- **Befehle:** Die Kachel schreibt den Wert und zeigt einen kleinen Kreisel, bis der Datenpunkt mit `ack = true` zurückkommt. Kommt nach 5 s keine Bestätigung, bekommt die Kachel einen roten Rahmen.
- **Gedrückt halten (500 ms):** öffnet die unter „Popup“ gewählte View, z. B. Details zum Kühlschrank. Das Popup schließt nach der eingestellten Zeit ohne Eingabe (Standard 5 s, 0 = nie).
- **Badges:**
  - Schloss: grün = abgeschlossen, rot = offen.
  - CO₂-Punkt (blau) und Licht-Punkt (gelb).
  - Diagnose unten rechts, blinkt rot:
    - WLAN-Symbol bei Empfang 0 bzw. `false`.
    - Batterie-Symbol unter 20 %.
  - Welche Diagnose möglich ist, legt die **Geräteklasse** fest.
- **Empfang-Grenze:** 0 = nur bei 0 oder `false`. Für dBm-Werte z. B. -90 eintragen.
- **Veraltet nach:** Ist der Wert älter als die eingestellten Minuten, wird die Kachel gedimmt und zeigt ein „?“.
- **Alarm ausgelöst:** Ist der Datenpunkt `true`, blinkt die Kachel rot und zeigt den Alarmtext. Für den Alarm aus Skript B: `0_userdata.0.vis.sicherheit.alarmAusgeloest`.
- **Animation:**
  - Läuft nur, solange die Kachel aktiv ist oder warnt.
  - Stufen: voll, dezent, aus. Optional nachts aus (22–6 Uhr).
  - `prefers-reduced-motion` des Geräts wird immer beachtet.

## PIN-Dialog

Das Widget **PIN-Dialog** einmal auf jede View legen, auf der eine PIN-Kachel liegt. Es ist zur Laufzeit unsichtbar.

1. Kachel „Alarm“ antippen, während sie an ist: Der Dialog schreibt das Ziel (`alarm` / `kameras`) nach `…sicherheit.pinZiel` und öffnet den Ziffernblock.
2. Nach der 4. Ziffer schreibt er die Eingabe nach `…sicherheit.pinEingabe` und schließt sich.
3. Skript B (`sicherheit-pin.js`) prüft die PIN und meldet über `…sicherheit.meldung`. Der Dialog zeigt die Meldung als Toast.

Die PIN steht nie im Browser. Fehlt das PIN-Widget auf der Seite, öffnet die Kachel einen eigenen Ziffernblock mit den Standard-Datenpunkten von Skript B.

## Wetter, Werte-Karte, Schul-Liste, Karte

- **Wetter:**
  - Pro Tag eine Temperatur und einen WMO-Wettercode, z. B. vom Adapter open-meteo-weather.
  - Die Tage heißen automatisch HEUTE, MORGEN und dann nach dem Wochentag.
  - Nur das Icon von heute bewegt sich.
- **Werte-Karte:**
  - Bis zu 8 Werte, jeweils mit Einheit und Nachkommastellen.
  - Darstellung „groß“ für Temperaturen, „kompakt“ für Energie.
  - Die Fußzeile darf VIS-Bindings wie `{0_userdata.0.x}` enthalten.
  - „Tippen öffnet View“ macht die ganze Karte zur Schaltfläche.
  - „Platzhalter“ zeigt die Karte gestrichelt, z. B. für Victron.
- **Schul-Liste:**
  - Liest die Datenpunkte von Skript C.
  - Die Klassen-Chips schreiben die Auswahl als JSON nach `…schule.klassen`.
  - Ist Tag 2 eingetragen, erscheint ein Umschalter.
  - „Ganzen Plan öffnen“ zeigt eine View als Popup.
- **Karte:**
  - Hintergrund mit bis zu drei Gruppentiteln.
  - Die Position der Gruppen 2 und 3 wird in px von oben angegeben; dort liegt die Trennlinie.
  - Die Kacheln legt man im Editor oben drauf.
- **Kopfzeile:**
  - Links eine kleine Oberzeile (z. B. Familienname) und der Seitentitel, rechts Datum und Uhr.
  - Die Uhr springt zur vollen Minute um.
  - „Reiter“ zeigt Knöpfe zum Wechseln der View, z. B. `Wohnung:Licht-Wohnung, Keller:Licht-Keller`. Der Reiter der eigenen View ist hell.
  - Liegt die View in einem Seiten-Wechsel (siehe unten), wechseln die Reiter dort drin und die übrige Seite bleibt.
- **Legende:**
  - Eine Zeile mit den Zeichen der Kacheln: Schalter, tippen = aus, Status, Warnung, CO₂, PIN.
  - Jeder Eintrag lässt sich abschalten.

## Grundriss

Das Widget **Grundriss** zeigt einen Plan mit Geräte-Pins und dem Lichtschein je Zone.

**SVG-Datei:**
- Räume als `<polygon id="bad" data-name="Bad" points="…">`, am besten in `<g id="raeume">`.
- Die Datei in den VIS-Dateibereich hochladen, z. B. nach `img/grundriss-wohnung.svg`, und im Feld „Grundriss-SVG“ wählen.
- Der Plan wird als Bild gezeigt; Skripte in der Datei laufen nicht.
- Bringt die Datei eigene `<text>`-Beschriftungen mit, zeichnet das Widget keine Raumnamen darüber.

**Geräte (JSON):** eine Liste von Objekten. `x`/`y` sind Koordinaten in den Einheiten der viewBox des SVG.

```json
[
  { "typ": "lampe", "raum": "bad", "x": 168, "y": 37, "oid": "shelly.0.bad.Relay0.Switch" },
  { "typ": "dimmer", "name": "Eingang 2", "raum": "eingang", "x": 369, "y": 99,
    "oid": "hue.0.eingang2.on", "oidHelligkeit": "hue.0.eingang2.level" },
  { "typ": "rollo", "name": "Wohnen Couch", "raum": "wohnen", "x": 705, "y": 241,
    "oid": "", "oidPosition": "shelly.0.rollo6.Shutter.Position" },
  { "typ": "fenster", "name": "Fenster Bad", "raum": "bad", "x": 0, "y": 45,
    "oid": "zigbee.0.fenster1.opened", "oidBatterie": "zigbee.0.fenster1.battery" }
]
```

| Feld | Bedeutung |
|---|---|
| `typ` | `lampe`, `dimmer`, `steckdose`, `rollo`, `fenster`, `tuer`, `tor`, `glasbruch`, `rauchmelder`, `sirene`, `bewegung`, `wasser`, `thermometer`, `geraet` |
| `name` | für Listen und Popups; leer = Raumname |
| `raum` | id des Raum-Polygons im SVG |
| `x`, `y` | Position in viewBox-Einheiten |
| `oid` | Hauptdatenpunkt: an/aus, offen (true = offen), ausgelöst, Wert |
| `oidSchreiben` | wenn Befehle auf einen anderen Datenpunkt gehen |
| `oidHelligkeit` | Dimmer 0–100; macht „gedrückt halten = Helligkeit“ möglich |
| `oidPosition` | Rollo 0 (zu) bis 100 (offen) |
| `oidFaehrt` | Rollo fährt (Lamellen bewegen sich) |
| `rollo` | Rollo über ein Kalibrier-Skript: Basis der Datenpunkte, z. B. `0_userdata.0.rollo.r1`. Dann kommen Position (live beim Fahren), „fährt“, Ziel und Kalibrierung aus `<basis>.position`, `.faehrt`, `.ziel`, `.roh`, `.kurve`; Befehle gehen auf `<basis>.position`, beim Kalibrieren auf `<basis>.kalibrieren.ziel`. `oidPosition`, `oidFaehrt` und `invertieren` sind dann nicht nötig |
| `oidRauch`, `oidSirene` | Rauchmelder: eigene Detektion und Ansteuerung durch den Alarm-Adapter; Rauch hat Vorrang |
| `oidEmpfang`, `empfangGrenze` | WLAN-Badge |
| `oidBatterie`, `batterieGrenze` | Batterie-Badge, nur bei batteriebetriebenen Typen; Standard 20 % |
| `invertieren` | Kontakte: true = zu; Rollos: 0 = offen. Für An/Aus-Datenpunkte geht auch `!` vor der ID |
| `icon` | bei `geraet`: Icon aus dem Satz, z. B. `waschmaschine` |
| `einheit`, `nachkomma` | bei `thermometer`, Standard `°` und 1 |

**Bedienung:**
- **Tippen:**
  - Lampe, Steckdose: an/aus.
  - Rollo: auf/zu.
  - Garagentor: nur mit eigenem `oidSchreiben` öffnet bzw. schließt es, sonst nur Anzeige (die `oid` ist meist der Endschalter, ein Tor soll nie aus Versehen fahren).
  - Sensoren: keine Aktion, nur Anzeige.
- **Gedrückt halten (500 ms):**
  - Dimmer: Helligkeit.
  - Rollo: Höhe. Mit `rollo` zählt die Anzeige beim Fahren mit (Richtung und Ziel darunter), und unten gibt es „Kalibrieren“: Punkt 25 / 50 / 75 % wählen, mit ▲ / ▼ (1 %, gedrückt halten 5 %) so stellen, dass es richtig aussieht, speichern. „Zurücksetzen“ (zweimal tippen) macht die Kurve wieder gleichmäßig. In dieser Ansicht schließt das Popup nicht von selbst und nicht durch Tippen daneben.
  - Schließzeiten: 0,6 s nach einer Schnellwahl, 1,2 s nach dem Regler, ohne Eingabe nach 5 s.

**Lichtzonen (JSON):** Offene Bereiche ohne Wand bilden eine gemeinsame Zone, damit der Lichtschein nicht an unsichtbaren Kanten endet:

```json
[{ "id": "offen", "raeume": ["eingang", "flur", "kueche", "wohnen"] }]
```

**Lichtschein und Tönung:**
- Eingeschaltete Lampen färben ihre Zone gelb, Dimmer je nach Helligkeit.
- Offene Rollos lassen Tageslicht herein.
- Offene Fenster und Türen, Glasbruch und Rauch tönen den Raum rot, Wasser blau.

**Pin-Größe:** 1 entspricht dem Entwurf, bei dem der Plan 884 px breit ist. Die Pins wachsen und schrumpfen mit dem Plan.

Ein vollständiges Beispiel mit erfundenem Plan liegt in [`docs/beispiel`](../beispiel).

## Seiten-Wechsel

Für Seiten in einem Rahmen wie dem Jäger-Menü. Ohne das Widget verlässt ein Reiter der Kopfzeile den Rahmen, weil er die ganze View wechselt.

- Eine eigene View anlegen (z. B. `Licht`) und darin nur dieses Widget in voller Größe platzieren.
- „Start-View“ ist die Seite, die zuerst erscheint, z. B. `Licht-Wohnung`.
- Der Menüpunkt zeigt die View `Licht`. Tippt man in der Kopfzeile auf „Keller“, erscheint `Licht-Keller` im Widget, Menü und Rahmen bleiben.
- Wird die Seite einzeln geöffnet (ohne Seiten-Wechsel), wechseln die Reiter wie bisher die ganze View.

## Tablets

Akkustand von bis zu drei Wand-Tablets, die über eine schaltbare Steckdose laden. Die Kachel zeigt nur an, geschaltet
wird vom Ladeskript.

- Je Tablet ein Ring: grün = läuft auf Akku, gold mit umlaufendem Licht = lädt, rot = Problem. Der Blitz in der Mitte
  leuchtet, solange ein Tablet lädt. Auf der Kachel steht nur, ob die Steckdose Empfang hat.
- Antippen öffnet die Einzelheiten: Steckdose, Leistung, Signalstärke, Akku-Temperatur und Ladeziel.
- Feld „Tablets (JSON)“, höchstens drei Einträge:

```json
[
  { "name": "Tablet 1", "kurz": "1", "basis": "0_userdata.0.vis.tablet1",
    "fully": "fullybrowser.0.Tablet1", "dose": "shelly.0.SHPLG-S#AABBCC#1", "messung": true }
]
```

| Feld | Bedeutung |
|---|---|
| `basis` | Ordner des Ladeskripts mit `akku`, `warnung`, `grund`, `ziel` |
| `fully` | Gerät im Fully-Adapter (`Info.isPlugged`, `Info.batteryTemperature`) |
| `dose` | Shelly-Kanal (`online`, `rssi`, `Relay0.Switch`, `Relay0.Power`) |
| `messung` | `false`, wenn die Steckdose keine Leistung misst |

## Gartenlicht

Alle Gartenlampen auf einer Kachel. Im Bild leuchtet genau, was an ist.

- Kurz tippen: Brennt etwas, gehen alle aus, sonst gehen alle an. Lang drücken öffnet das Popup.
- Popup: jede Lampe einzeln, dazu die Gruppen „Alle“ und, sobald es eine Kugel-Lampe gibt, alle anderen Lampen.
  Bis zu drei eigene Gruppen, ändern oder löschen per langem Druck auf die Gruppe.
- Laufzeiten: eine gemeinsame Liste, jede Laufzeit nennt ihre Lampen und Tage. Start als Uhrzeit oder Sonnenuntergang
  ± Minuten, ohne Ende gilt 23:00, nie über Mitternacht.
- Feld „Lampen (JSON)“, höchstens acht Einträge. `key` ist der Ordner im Skript, `form` ist `lampe` oder `kugel`:

```json
[
    { "key": "lampe1", "name": "Lampe 1", "oid": "shelly.0.SHSW-1#AABBCC#1.Relay0.Switch" },
    { "key": "kugel", "name": "Kugel", "oid": "shelly.0.SHSW-1#DDEEFF#1.Relay0.Switch", "form": "kugel" }
]
```

- Das Schalten nach Zeit übernimmt ein ioBroker-Skript. Es liest `<Ordner>.laufzeiten` und `<Ordner>.gruppen` (JSON)
  und bestätigt sie mit ack. Je Lampe schreibt es `hand`, `handBis`, `nachtTimer` und `naechsterStart`.

## Rücksprung

Unsichtbares Widget für die View mit dem Jäger-Menü (ein Mal pro Tablet-Oberfläche).

- Nach der eingestellten Zeit ohne Berührung (Standard 120 s, 0 = aus) schließt es zuerst offene Popups und
  Detailansichten (das oberste zuerst), stellt die Seiten-Wechsel auf ihre Start-View zurück und schaltet das
  Jäger-Menü auf den Startseiten-Eintrag (Adresse `#<View>/<Widget-ID>/<Menüname>`).
- Danach dimmt es ein Fully-Kiosk-Tablet auf die eingestellte Helligkeit, aber nur nach einem Rücksprung, nicht
  wenn man ohnehin auf der Startseite war. Die erste Berührung auf dem dunklen Bildschirm weckt nur, sie schaltet
  nichts. Bewegung vor der Kamera weckt ebenfalls (Fully-Bewegungserkennung).
- Solange das Display gedimmt ist, stehen alle Endlos-Animationen still (spart Akku). Beim Aufwecken laufen sie an
  derselben Stelle weiter. Einmalige Animationen und der Alarm laufen immer.
- Voraussetzung fürs Dimmen: in Fully „Advanced Web Settings → Enable JavaScript Interface“ (Plus-Lizenz), am
  besten mit URL-Whitelist. Ohne Schnittstelle (PC-Browser) wird nur zurückgesprungen.
- Berührungen in eingebetteten Seiten derselben Adresse (z. B. Klima, Kamera) zählen mit; solange dort ein Video
  oder ein Livebild läuft, springt es nicht zurück.
- Finger auf einem Schieber oder eine offene Eingabe halten den Rücksprung auf, höchstens für das Sicherheitslimit
  (Standard 300 s).
- Lange Popups (Aquarium, Weihnacht, Gartenlicht, ioBroker-Status, Stundenplan) melden sich beim Widget an und lassen ihren
  eigenen Timer weg; Energie, Netzwerk und Auto-Seiten schweigen mit ihrem eigenen Rücksprung. Fehlt das Widget,
  gelten die alten Zeiten. Kurz-Popups (Licht, Dimmer, Rollo, …) schließen weiter nach ihren wenigen Sekunden.

## Etagen-Panel

Die Seitenleiste neben dem Grundriss. Im Feld „Grundriss-Widget“ den Plan wählen; das Panel nutzt dessen Geräteliste. Bleibt das Feld leer (oder passt die ID nach einem View-Import nicht mehr), nimmt das Panel den einzigen Grundriss der eigenen View.

| Funktion | Inhalt |
|---|---|
| Licht | „x an“, „Alle aus“, Wartungshinweis, Raumliste (Tippen schaltet alle Lampen des Raums) |
| Steckdose | was an ist, Wartung; ohne Sammelaktion |
| Rollo | „a offen · b teilweise · c zu“, Alle hoch / Alle runter, Schnellwahl je Rollo |
| Sicherheit | Alarm scharf/unscharf (Aus mit PIN, Hinweis bei offenen Fenstern), Übersicht, offene Fenster/Türen, Wartungsliste |

## Netzwerk (UniFi)

Für den Adapter `unifi-map`. Wie Energie in zwei Darstellungen:

- **Kachel** für die Startseite: skizzierte UDR. Grün = alles läuft; gelber Punkt = ein Uplink ist langsamer als gewohnt; „U“ = Firmware-Update verfügbar; blau = Update läuft; rot = Gerät ausgefallen; grau mit Symbol = keine aktuellen Daten. Im Feld „Tippen öffnet View“ die Netzwerk-Seite wählen.
- **Seite** (1357 × 900): Karte von der Konsole abwärts mit Port und Tempo an jeder Verbindung, Kabel grau, Mesh blau gestrichelt, Abschnitt ohne UniFi (z. B. Powerline) orange gepunktet. Antippen eines Geräts zeigt Details. Zurück über den Pfeil, Wischen nach rechts oder automatisch nach der eingestellten Zeit (Standard 2 Minuten).

Das Widget liest nur; Firmware-Updates folgen später.

## Fußbodenheizung (Klima)

Kachel mit Ist-Temperatur groß, Soll klein und Status. Solange der Stellantrieb offen ist, wird sie orange und Wärme steigt auf.

Gedrückt halten öffnet die Solltemperatur: −/+ in 0,5°-Schritten und Schnellwahl. Die Schnellwahl wird als `Name:Wert` eingetragen, z. B. `Eco:19, Komfort:21.5, Bad:24`.

## Heizung (Seite, JUNG HOME)

Ganze Seite (1050 × 575, passt sich der Widget-Größe an) für die Fußbodenheizung mit dem Adapter
`junghome-bt-mesh`. Die Räume des Grundrisses leuchten von der Mitte aus in der Farbe ihrer Temperatur
(18 °C blau, 21 °C neutral, 24 °C orange); in jedem Raum sitzt ein rundes Symbol. Heizt ein Kreis, pulsiert es orange.

- **Raum mit JUNG-HOME-Thermostat:** Symbol mit Ist, Soll und Bogen. Antippen öffnet das Einstellrad (ziehen
  oder −/+ in 0,5°-Schritten, wird nach kurzer Pause einmal gesendet) und den Boost-Knopf.
- **Raum mit Heizkreis, aber altem Thermostat:** gestricheltes Symbol „LS 990 · folgt“, nur Anzeige.
- **Raum ohne Heizkreis:** kleines Symbol mit dem Sensorwert oder leer.
- **Kopfzeile:** wie viele Kreise heizen, Außentemperatur, Knopf **Urlaub** (Rückkehr mit Tag und Uhrzeit oder
  ohne Ende; zeigt, ab wann vorgeheizt wird). Läuft der Urlaub, steht „Urlaub bis …“ im Knopf; im Raum-Popup
  lässt sich ein von Hand verstellter Raum zurück in die Absenkung holen.
- **Linke Spalte:** Innen-Mittel, wärmster und kühlster Raum, wie viele Thermostate schon JUNG HOME sind.

Felder: Grundriss-SVG (Räume als Polygone in `<g id="raeume">`), Räume (JSON), Adapter-Instanz
(`junghome-bt-mesh.0`), Außentemperatur (Datenpunkt), Boost-Dauer (nur für die Anzeige, die Dauer stellt der Adapter).

Räume (JSON), ein Eintrag je Raum:

```json
[
    { "id": "wohnen", "name": "Wohnen", "flaechen": ["wohnen"], "thermostat": "junghome-bt-mesh.0.thermostats.0006" },
    { "id": "bad", "name": "Bad", "flaechen": ["bad"], "heizkreis": true,
      "ist": "zigbee2mqtt.0.….temperature", "quelle": "Zigbee-Sensor" },
    { "id": "flur", "name": "Flur", "flaechen": ["230,0 409,0 409,330 230,330"], "mitte": [320, 62],
      "heizkreis": true, "ist": "…", "quelle": "Rauchmelder", "decke": true }
]
```

- `flaechen`: IDs von Raum-Polygonen der SVG **oder** eigene Punktlisten (z. B. um zwei Räume zusammenzulegen).
- `mitte`: Mitte von Schein und Symbol, sonst die Mitte der Flächen.
- `thermostat`: Kanal des Thermostats im Adapter; `ist` ersetzt dort die angezeigte Temperatur.
- `heizkreis`: Raum hat einen eigenen Fußbodenkreis (ohne Thermostat = altes LS 990).
- `quelle`, `decke`: Text im Popup („gemessen vom Rauchmelder an der Decke – vorläufig“).
- `klein`: kleineres Symbol für schmale Räume.

Echte Raumnamen und Pläne gehören nur ins VIS-Projekt, nie in dieses Repository; Beispiel:
`docs/beispiel/heizung-raeume-demo.json` zum Demo-Plan.

## Abweichungen von der Übergabe (bewusst)

- **Pins:** Sie liegen im Grundriss-Widget und werden als JSON-Liste mit Plan-Koordinaten gepflegt, nicht als einzelne Widgets zum Ziehen. Gründe:
  - Lichtschein und Tönung brauchen die Positionen aller Geräte.
  - Die Koordinaten der Entwürfe lassen sich direkt übernehmen.
  - Bei 36 Sensoren bleibt die Pflege überschaubar.
- **Rollo-Auswahl:** Sie ist das Popup des Grundriss-Widgets und kein eigenes Widget.
- **Kachelgröße:** Sie folgt der Widget-Größe. Ein Feld „Größe 88/72“ gibt es nicht.
- **Feld „Animation“:**
  - Es kennt nur „automatisch“ und „keine“, weil jedes Icon genau eine Animation hat.
  - Die Stufe (voll, dezent, aus, nachts aus) wird je Widget eingestellt.
