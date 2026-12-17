art: minor

## Verbessert

- **Schrittleiste der Einrichtung ohne übersprungene Schritte** (#1996): Aus dem Heimnetz fällt „Code“ weg, mit schon angebundener Datenbank (Image `dms-komplett`, `ABLAGO_DATABASE_URL`) auch „Datenbank“. Beide stehen dann nicht mehr mit Haken in der Leiste und zählen nicht mit – „Schritt 3 von 10“ statt „Schritt 5 von 12“. Die Schritte haben jetzt überall gleiche Abstände, auch die schon erledigten.
- **Namen statt Schlüssel in „Was mitkommt“** (#1998): Erinnert ein Paket an ein Feld eines anderen Pakets, das im selben Durchgang kommt (Einrichtung, Sammeldatei, Abhängigkeiten), steht dort jetzt „6 Wochen vor „Hauptfälligkeit“ (Vertrag)“ statt „„hauptfaelligkeit“ (vertrag)“. Kommt das andere Paket gar nicht mit, nennt Ablago wenigstens den Typ mit seinem Namen aus dem Katalog.
- **Beispiel-Ablage als eigene Frage** (#2000): „Möchtest du mit Beispielen starten?“ steht jetzt im Schritt „Nutzung“, nicht mehr versteckt unter „Optionales“ – zu Hause vorgewählt „Ja, mit Beispielen“, beruflich „Nein, gleich leer“. Fehlen dafür Pakete, sagen es „Optionales“ und die Zusammenfassung.
