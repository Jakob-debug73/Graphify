# KNX-Planer
Start: `index.html` im Browser öffnen. Es gibt keinen Build-Schritt.

- `js/katalog.js` Produkte, Preise, Adressschema, Raumvorlagen, Schrankbauteile
- `js/modell.js` Projektdaten, automatische Planung, Prüfung, Import und Export
- `js/sim.js` virtueller Bus, Geräteverhalten, Haus
- `js/mdt.js` einplanbare MDT-Geräte mit Listenpreis
- `js/produkte.js` Produktpalette von knx.org und Preisliste, Nummern der Fotos (erzeugt)
- `js/kabel.js` Verkabelung im Zählerschrank, `js/auswahl.js` Materialauswahl und Fotos, `js/suche.js` Bauteilsuche
- `bilder/` Bildbögen: `m` = MDT (8 × 8 je 160 px), `k` = knx.org (10 × 10 je 96 px). Die Fotos gehören den Herstellern und sind nur für die private App.
- `js/bedienfeld.js` Bedienfeld neben dem angetippten Bauteil in der Simulation
- `js/plan.js`, `js/schrank.js`, `js/ansichten.js`, `js/app.js` Oberfläche

Projektdatei (JSON, `v: 1`): `floors`, `rooms`, `points` (Verbraucher), `devices` (Geräte mit `par`, `ch`, `keys`, `links` und dem geladenen Abbild `prog`), `gas` (Gruppenadressen), `cab` (Zählerschrank), `preise` (eigene Preise).

Annahmen: 10 mA je Busteilnehmer, vereinfachte Wärmebilanz, Nennwerte der automatisch gesetzten Sicherungen. Eine Elektrofachkraft muss sie prüfen.

In diesem öffentlichen Repository fehlen die Produktfotos (`bilder/`) und der Gerätekatalog von knx.org. Die App zeigt dann „Kein Foto“.

Prüfung der Programmlogik: `node test/kern.js`
