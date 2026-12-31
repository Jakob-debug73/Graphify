# Hausdraht (früher KNX-Planer)
Start: `index.html` im Browser öffnen. Es gibt keinen Build-Schritt.

- `js/katalog.js` Produkte, Preise, Adressschema, Raumvorlagen, Schrankbauteile
- `js/modell.js` Projektdaten, automatische Planung, Prüfung, Import und Export
- `js/sim.js` virtueller Bus, Geräteverhalten, Haus
- `js/mdt.js` einplanbare MDT-Geräte mit Listenpreis
- `js/produkte.js` Produktpalette von knx.org und Preisliste, Nummern der Fotos (erzeugt)
- `js/kabel.js` Verkabelung im Zählerschrank, `js/auswahl.js` Materialauswahl und Fotos, `js/suche.js` Bauteilsuche
- `bilder/` Bildbögen: `m` = MDT (8 × 8 je 160 px), `k` = knx.org (10 × 10 je 96 px). Die Fotos gehören den Herstellern und sind nur für die private App.
- `js/bedienfeld.js` Bedienfeld neben dem angetippten Bauteil in der Simulation
- `js/schutz.js` Aussehen von FI, LS und FI/LS je Marke (ABB, Eaton, Hager, Schneider Electric, Siemens), auch im 3D-Zählerkasten
- `js/info.js` Info-Fenster zu jedem Gerät (was es ist, was es braucht, was es macht), beim Draufgehen am PC und über das „i“ am Handy
- `js/kasten.js` Zählerkasten suchen und übernehmen, Liste mit Händlerpreisen in `js/kastendaten.js` (im Repository leer)
- `js/zoom.js` Zoom und Vollbild für Zählerschrank und Verkabelung
- `js/scan.js` Räume mit Kamera und Neigungssensor oder mit Fotos messen
- `js/haus3d.js` Haus in 3D (Rundblick, Durchgehen, Werkbank zum Selberinstallieren), `js/montage.js` Regeln dafür: welche Ader wohin gehört, Fehler, Punkte. Der Übungsstand (`bau3d`) ändert Plan, Schrank und Simulation nicht.
- `js/three.js` three.js r159 (MIT-Lizenz), wird erst beim Öffnen der 3D-Ansicht geladen
- `js/loxprodukte.js` Produkte und Nettopreise aus dem Loxone-Shop, `js/lox.js` Loxone-Geräte, Bausteine, automatische Planung und virtueller Miniserver, `js/programm.js` Programmieroberfläche mit Live-Test
- `js/pv.js` Bereich PV: Dachflächen, Strings, Ertrag, Zählerschrank, Simulation
- `js/normal.js` FI und LS-Schalter: Marke, Werte, Preis, eigene Einträge, Produktwahl im Zählerschrank; `js/normdaten.js` Händlerpreise mit Quelle
- `js/plan.js`, `js/schrank.js`, `js/ansichten.js`, `js/app.js` Oberfläche

Projektdatei (JSON, `v: 1`): `floors`, `rooms`, `points` (Verbraucher), `devices` (Geräte mit `par`, `ch`, `keys`, `links` und dem geladenen Abbild `prog`), `gas` (Gruppenadressen), `cab` (Zählerschrank), `preise` (eigene Preise), `eigen` (selbst eingetragene Bauteile), `sys` (`knx` oder `lox`), `alt` (ruhender Stand des anderen Systems), `lp` (Loxone-Programm: Bausteine `b`, Verbindungen `c`, gespeicherter Stand `s`), `pv`.

PV: Richtwert 1.000 kWh je kWp für Süd 30°, einfaches Sonnenmodell ohne Schatten. Loxone Config kann das Programm nicht einlesen, die App gibt eine Programmliste aus.

Annahmen: 10 mA je Busteilnehmer, vereinfachte Wärmebilanz, Nennwerte der automatisch gesetzten Sicherungen. Eine Elektrofachkraft muss sie prüfen.

In diesem öffentlichen Repository fehlen die Produktfotos (`bilder/`) und der Gerätekatalog von knx.org. Die Preislisten für FI, LS-Schalter und Steckdosen sind hier leer. Aus dem Loxone-Shop sind nur die einplanbaren Geräte enthalten. Die App zeigt dann „Kein Foto“.

Prüfung der Programmlogik: `node test/kern.js` und `node test/loxone.js`
