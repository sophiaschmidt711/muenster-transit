# Münster Transit

Persönliche ÖPNV-App für Münster.

## Ziel

Eine ruhige, mobile-first Oberfläche für:

- Live-Abfahrten
- Live-Fahrzeugpositionen
- komplette Fahrtverläufe
- Haltestellen in der Nähe und Favoriten
- Verspätungsstatistiken
- historische Zuverlässigkeit
- Anschlusswahrscheinlichkeiten
- später: schnellste vs. sicherste Verbindung
- später: installierbare PWA / mögliche native iOS-App

## Designrichtung

Inspiriert von der Informationshierarchie von chuuchuu: große Karten, wenig visuelle Unruhe, klare Statusfarben, Statistik direkt an der Fahrt und eine starke Kartenansicht. Keine 1:1-Kopie.

## Aktueller Stand

Die App nutzt jetzt echte Münster-Livedaten aus dem Busradar-Feed.

### Fertig

- Haltestellen aus der Münster-API
- echte Live-Abfahrten
- Verspätungen und prognostizierte Abfahrtszeit
- Haltestellensuche
- nächste Haltestelle per Geräte-Standort
- Speicherung der zuletzt gewählten Haltestelle
- automatische Aktualisierung alle 20 Sekunden
- mobile chuuchuu-inspirierte Startansicht
- GitHub-Actions-Buildprüfung

### Als Nächstes

1. Fahrt antippen und Fahrtverlauf öffnen
2. echte Live-Karte mit Fahrzeugpositionen
3. Favoriten
4. installierbare PWA mit Service Worker und Icons
5. historische Datensammlung
6. Verspätungsstatistiken
7. Anschlusslogik und Zuverlässigkeitsmodell
8. schnellste vs. sicherste Verbindung

## Lokal starten

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Erweiterung: Fahrplanung (Prototyp)

- Abfahrtsmonitor mit Datum und Uhrzeit, Verbindungen ab gewünschter Abfahrtszeit oder bis zur gewünschten Ankunftszeit.
- Auswahl lokaler Haltestellen, Suche ab dem Geräte-Standort, aufklappbare Fahrtverläufe und Zwischenhalte.
- Live-Karte: optionale Linienfilter, Farbe nach aktueller Verspätung, kompakte Netzkennzahlen.
- Planung über [Transitous/MOTIS](https://transitous.org/api/), lokale Live-Abfahrten und Fahrzeuge weiterhin über Busradar. Fahrplan und Echtzeit werden getrennt angezeigt. Haltestellen werden bei der Planung über Koordinaten aufgelöst; die konkreten Haltestellen/Steige kommen aus dem Planungsdienst.
- Datenquellen: [Transitous](https://transitous.org/sources/), [OpenStreetMap](https://www.openstreetmap.org/copyright), Stadtwerke Münster/Busradar.
- Die Transitous-Anbindung bleibt bis zur Entscheidung über eine passende Open-Source-Lizenz ein Testprototyp. Keine regelmäßigen Routing-Abfragen, nur Suchanfragen auf Nutzeraktion.
