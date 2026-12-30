# KNX-Planer
Start: `index.html` im Browser öffnen. Es gibt keinen Build-Schritt.

- `js/katalog.js` Produkte, Preise, Adressschema, Raumvorlagen, Schrankbauteile
- `js/modell.js` Projektdaten, automatische Planung, Prüfung, Import und Export
- `js/sim.js` virtueller Bus, Geräteverhalten, Haus
- `js/plan.js`, `js/schrank.js`, `js/ansichten.js`, `js/app.js` Oberfläche

Projektdatei (JSON, `v: 1`): `floors`, `rooms`, `points` (Verbraucher), `devices` (Geräte mit `par`, `ch`, `keys`, `links` und dem geladenen Abbild `prog`), `gas` (Gruppenadressen), `cab` (Zählerschrank), `preise` (eigene Preise).

Annahmen: 10 mA je Busteilnehmer, vereinfachte Wärmebilanz, Nennwerte der automatisch gesetzten Sicherungen. Eine Elektrofachkraft muss sie prüfen.

- `js/mdt.js` einplanbare MDT-Geräte, `js/kabel.js` Verkabelung im Zählerschrank, `js/suche.js` Bauteilsuche
- Prüfung der Programmlogik: `node test/kern.js`

Produktfotos liegen bewusst nicht in diesem Repository, weil sie den Herstellern gehören.
