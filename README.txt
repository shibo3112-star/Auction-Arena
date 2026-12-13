Auction Arena 2.2
Öffne index.html lokal oder lade die App-Dateien in dein GitHub Pages Repository. Offline-Funktion benötigt HTTPS und einen ersten Online-Aufruf.
Entwickler: Bearbeite candidates.js mit einem Texteditor. Jede Kategorie enthält name, icon, size, roles und pool. Jeder Kandidat hat name, role und score (1–100). Rolle muss in roles vorkommen. Für vier Spieler mindestens 4 * size Kandidaten vorsehen. Kandidaten.csv ist die ursprüngliche Übersicht, nicht die Datenquelle. Nach Änderungen an candidates.js auch die Cache-Version in sw.js erhöhen, damit installierte Apps aktualisieren.
Spiel: Alle Spieler bieten über eigene Flächen. +$1/2/5 erhöht das aktuelle Gebot. Kein Zeitlimit. Die Auktion endet, wenn niemand mehr überbieten kann oder alle übrigen Spieler gepasst haben. Passen ist endgültig für das Los. Letzter Spieler erhält nächste verfügbare Kandidaten für $1 je Platz. Wenn der Pool erschöpft ist, bleiben Plätze leer. Neue Version beginnt ohne alten Spielstand; Spielhistorie entfällt ab Version 5.2.

Version 2.3: Positionen in candidates.js über role (Standard) und positions (erlaubte Positionen) bearbeiten. Fußballwertung: 4-3-3 mit LV, IV, RV, drei Mittelfeldspielern und LW, ST, RW. Sportlose werden nach Standardposition gruppiert und gemischt. Ergebnisanimation dauert zwei Sekunden. Alte Spielstände werden nicht übernommen.

Version 3.0: Cartoon-Design. Welten in worlds/*.svg, Farben in style.css. Spielmechanik und Speicherformat aus 2.3 unverändert.

Version 3.2: NBA current:true markiert Kandidaten für Current Players. Auswahl ist manuell gepflegt, keine Live-Daten. All-Time enthält beide Pools.

Version 3.3: Optionaler Timer (Aus/15/20/30 Sekunden), Neustart bei Gebot; Kandidaten vor Start ausschließen. Ausschlüsse gelten für den ausgewählten Pool in der aktuellen Sitzung.

Version 3.4: Einheitliches dunkelviolettes Design ohne Szenenbilder; gelbe Auswahl- und Aktionsbuttons. Spielregeln unverändert.

Version 3.5: Positionsbasierte Kaderansicht; Restbudget ohne Einfluss auf Bewertung oder Rang.

3.7: Kompaktes Auktions-HUD, Kader direkt unter Geboten. Bilder: image in candidates.js bearbeiten und Datei in images/ ablegen. Ohne Datei werden Initialen angezeigt. Für neue Bilddateien offline ist ein erneuter Online-Aufruf erforderlich; Bilder werden bei erfolgreichem Abruf zwischengespeichert.

3.8: Zentrierte App mit maximal 900px Breite; vier Spieler im 2x2-Raster. Spielstandsschlüssel unverändert gegenüber 3.7.

Version 4.4: Einzelratings bleiben in der Entwicklerdatei; Ergebnisbegründung basiert auf Stärke und Rollenbalance.

Version 5.2: Pokémon 3–6 Plätze, sonst außerhalb Sport 3–5. Spielhistorie entfernt; Mystery-Frage nach Kategorie.
