# Grenzen und Warnungen

Ab wann warnt Ablago, ab wann bremst es? Das stellst du unter **Werkbank → Einstellungen → Grenzen und Warnungen** ein – an einer Stelle für:

- die **Schwellen für den Speicherplatz** (Warnschwelle und Grenze),
- die **langen Datenbankzugriffe** (ab wann ein Zugriff lang ist und wie lange die Liste ihn behält),
- die **Preise und das Budget der KI**.

Was gerade los ist – wie voll die Ordner sind, welche Zugriffe lang waren, was die KI diesen Monat gekostet hat –, zeigt weiter der [Systemzustand](speicherplatz.md). Dort steht bei jedem Wert ein Verweis hierher.

Die Seite hat **eine Speicherleiste** ganz unten: **Grenzen und Warnungen speichern** speichert alles, was du auf ihr geändert hast, auf einmal; **Änderungen verwerfen** setzt alles zurück.

**Wer darf das?** Wer den *Systemzustand* verwalten darf, darf auch diese Seite ändern. Du kannst das Recht auf *Grenzen und Warnungen* auch einzeln vergeben (siehe [Wer darf Ablago verwalten?](verwalten.md)).

![Werkbank → Grenzen und Warnungen](bilder/werkbank-grenzen.png)

## Schwellen für den Speicherplatz { #schwellen }

Beide stellst du in **GB frei** oder **% frei** ein; Prozent beziehen sich auf die Größe des jeweiligen Datenträgers. Sie gelten für jeden Ordner einzeln.

| Stufe | Standard | Was passiert |
| --- | --- | --- |
| **Warnschwelle** | unter 10 % frei | Hinweis in der [Übersicht](uebersicht.md) und im Systemzustand, **eine Mail** an alle, die den Systemzustand verwalten (einmal je Unterschreiten – erst wenn wieder genug frei war, gibt es beim nächsten Mal eine neue). Alle arbeiten normal weiter. |
| **Grenze** | unter 2 GB frei | **Hochladen sofort gesperrt** (neue Dokumente, Logos); Werte speichern geht noch. Mail an alle, die den Systemzustand verwalten, und der [Wartungsmodus](wartungsmodus.md) startet mit **5 Minuten Vorlauf** und dem Text **„Speicherplatzlimit erreicht“**. |

Die Warnschwelle muss mehr freien Platz verlangen als die Grenze – sonst käme die Warnung erst danach. Nach dem Speichern misst Ablago sofort neu.

## Lange Datenbankzugriffe { #lange-zugriffe }

Jeder Datenbankzugriff wird gestoppt. Was länger dauert als die Schwelle, landet in der Liste im [Systemzustand](speicherplatz.md) und als Warnung im [Protokoll](fehlersuche.md#protokoll).

- **Lang ab** – die Schwelle in Millisekunden (Standard 500),
- **Aufbewahren** – wie viele Tage die Einträge bleiben (Standard 30).

Mehr zur Liste unter [Lange Datenbankzugriffe](installation.md#lange-datenbankzugriffe).

## Preise und Budget der KI { #ki-kosten }

Mit diesen Angaben schätzt Ablago, was ein KI-Paket mit einem Anbieter im Internet kostet. Die Kosten je Monat, Paket, Person und Funktion stehen im Systemzustand unter [KI-Kosten und Budget](speicherplatz.md#ki-kosten).

- **Preis je 1 Mio. Token:** Je installiertem KI-Paket der Preis für Eingabe- und Ausgabe-Token, wie er in der Preisliste des Anbieters steht. Ein neuer Preis gilt für Aufrufe ab jetzt. Ohne Preis kostet ein Paket nichts (z. B. Ollama auf dem NAS).
- **Währung:** drei Buchstaben, z. B. EUR.
- **Monatsbudget:** Ab **80 %** gibt es einen Hinweis im Systemzustand und eine Warnung im Protokoll, ebenso beim Erreichen.
- **Harte Grenze:** Ist sie an und das Budget erreicht, **pausieren die kostenpflichtigen KI-Funktionen** bis zum nächsten Monatsanfang. Ein höheres Budget hebt die Pause sofort auf.
