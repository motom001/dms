# Konzept: Andere Länder, andere Ordner

**Stand:** Freigegeben am 23. Dezember 2026, alle Fragen wie empfohlen (letzter Abschnitt). Stufe 0 ist fertig: #2435, #2436, #2437, motom001/dms-registry#423, motom001/basis-app#437. Stufe 1 ist gebaut und veröffentlicht: #2441, #2442, #2443, #2446, motom001/dms-registry#425 bis #428 und #442, motom001/dms-website#40. Offen ist die Prüfung vor Ort: „Verstehen“ und „Zu Hause“ gibt es für Österreich erst, wenn jemand von dort mit echten Unterlagen verglichen hat (entschieden am 26. Dezember 2026).

## Zielbild

**Egal, wo du lebst und in welcher Sprache: Ablago versteht deine Post, kennt deine Ämter und fühlt sich an, als wäre es bei dir um die Ecke gebaut.**

Heute stimmt dieser Satz für Deutschland. Drei erfundene Geschichten zeigen, was er anderswo heißt:

- **Wien, gleiche Sprache:** Eine Familie richtet Ablago auf Deutsch ein und wählt Österreich. Sie bekommt österreichische Feiertage und Ämter-Vorlagen und sieht nirgends eine Steuer-ID, die es bei ihr nicht gibt.
- **Dresden und Valencia, zwei Länder:** Jemand lebt in Deutschland und besitzt eine Wohnung in Spanien. Die Post beider Länder landet in den richtigen Mappentypen, ohne dass zwischen Ländern umgeschaltet wird.
- **Leipzig, andere Leserichtung:** Jemand liest am liebsten Arabisch, bekommt aber deutsche Bescheide. Die Oberfläche läuft von rechts nach links, das Dokument bleibt, wie es gedruckt wurde.

## Grundsätze

1. **Land und Sprache sind zweierlei.** Die Sprache gehört zur Person, das Land zur Post. Österreich spricht Deutsch und hat trotzdem andere Ämter.
2. **Mehrere Länder gleichzeitig sind normal.** Ein Land wird vorgeschlagen, andere werden nie gesperrt.
3. **In Deutschland wird nichts komplizierter.** Wer heute zufrieden ist, bekommt keine neue Frage und keinen neuen Schritt.
4. **Lieber ehrlich halb fertig als scheinbar fertig.** Jedes Land zeigt offen, was schon geht und was fehlt.
5. **Ländersachen gehören in Pakete.** Der Kern kennt keine Behörde und kein Formular.
6. **Ohne Menschen vor Ort gilt kein Land als fertig.** Maschinelle Übersetzung ist ein Anfang, eine Prüfung ersetzt sie nicht.

## Der Länder-Reisepass

Jedes Land hat einen Pass mit fünf Stempeln. Einen Stempel gibt es erst, wenn alles darunter stimmt.

| Stempel | Heißt |
| --- | --- |
| 1 Sprechen | Oberfläche, Meldungen, E-Mails und die wichtigsten Hilfeseiten in der Landessprache |
| 2 Lesen | Texterkennung, Suche und eigene PDFs kommen mit Sprache und Schrift zurecht |
| 3 Verstehen | Pakete kennen Ämter, Begriffe, Fristen und verbreitete Standardbriefe |
| 4 Rechnen | Feiertage, Regionen, Währung, Telefon und Formate stimmen |
| 5 Zu Hause | Jemand, der dort lebt, hat alles geprüft und hilft bei der Pflege |

### Wo wir im Dezember 2026 stehen

Deutschland ist das Muster. Die drei anderen Länder sind Beispiele für einen kurzen, einen mittleren und einen weiten Weg.

| Stempel | Deutschland | Österreich | Spanien | China |
| --- | --- | --- | --- | --- |
| 1 Sprechen | da | da | 105 von rund 16.900 Texten | fehlt |
| 2 Lesen | da | da | da | fehlt |
| 3 Verstehen | da | fehlt | fehlt | fehlt |
| 4 Rechnen | da | teilweise | teilweise | teilweise |
| 5 Zu Hause | da | niemand gefunden | niemand gefunden | niemand gefunden |

„Teilweise“ heißt: Datum, Zahlen, Währung und Vorwahl lassen sich schon einstellen. Als Land steht aber nur Deutschland zur Wahl, deshalb fehlen Feiertage und Regionen.

## Bausteine

### Pakete je Land

Ein Paket kann heute nicht sagen, für welches Land es gedacht ist. Außerdem darf eine Ergänzung die Mappentypen eines anderen Pakets nicht verändern, und Steckbriefe für Standardbriefe gelten nur für Typen des eigenen Pakets.

**Länderangabe:** Im Manifest steht künftig zum Beispiel `laender: [DE]`. Fehlt die Angabe, passt das Paket überall. Der Katalog zeigt Passendes zuerst und weist bei anderen Ländern darauf hin.

**Zwei Wege für ländertypische Inhalte:**

|  | A: Kern plus Länder-Ergänzung | B: Eigenes Paket je Land |
| --- | --- | --- |
| Beispiel | „Ämter“ plus „Ämter Österreich“ | „Ämter Deutschland“ und „Ämter Österreich“ nebeneinander |
| Mappentypen | Ein Bescheid ist überall ein Bescheid | Je Land ein eigener Bescheid |
| Post aus zwei Ländern | Eine Liste, eine Suche | Zwei Typen, doppelte Ansichten |
| Pflege | Verbesserungen am Kern nützen allen | Jede Verbesserung mehrfach |
| Arbeit in Ablago | Ergänzungen müssen mehr dürfen | Geht heute schon |

**Entschieden: Weg A.** Ergänzungen dürfen dann Steckbriefe, Auswahlwerte, Suchwörter und Hilfetexte für das ergänzte Paket mitbringen, aber keine Felder entfernen. Deutsche Inhalte ziehen dabei aus „Ämter“ in eine Ergänzung „Ämter Deutschland“ um. Bestehende Installationen bekommen sie beim Update von selbst.

**Welche Pakete betroffen sind**, nach einer ersten Durchsicht:

- **Stark:** Ämter & Papiere, Fahrzeuge, KBA-Abruf, Finanzen, Nachlass, Verfügungen, Vermietung
- **Teilweise:** Haushalt, Haus, Gesundheit, Compliance, Rechnungen und Bestellungen
- **Kaum:** Basis, Verträge, Vollmachten und alles Technische

### Region

Regionspakete für Feiertage und Regionen gibt es, bisher nur für Deutschland. Zur Wahl steht deshalb nur Deutschland. Künftig ist jedes Land wählbar, damit Hinweise zu Paketen auch dort stimmen, wo es noch kein Regionspaket gibt. Feiertage und Regionen kommen aus dem Regionspaket; fehlt es, sagt Ablago das.

### Sprache

Sprachpakete, Mehrzahlregeln und der Rückfall auf Englisch sind fertig. Es fehlen vollständige Übersetzungen und ein Weg, sie bei jeder neuen Version aktuell zu halten.

### Schrift und Suche

Chinesisch und Japanisch trennen Wörter nicht durch Leerzeichen, darauf ist die Volltextsuche nicht vorbereitet. Für Chinesisch, Japanisch und Koreanisch fehlt außerdem die Texterkennung. In eigenen PDFs steht für diese Schriften, für Arabisch und für Hebräisch heute „�“. Eine Schrift für Chinesisch hat gut 16 MB und gehört deshalb ins Sprachpaket.

### Leserichtung

Von rechts nach links wird Ablago gespiegelt: Navigation rechts, Liste in der Mitte, Dokument links. Dokumente, IBAN und Zahlen bleiben unverändert. Umzustellen sind grob 390 Stellen im Stylesheet mit festem „links“ oder „rechts“, davon 266 in Ablago und 123 in der basis-app. Dazu kommen Pfeiltasten, Ziehen und Pfeilsymbole.

## Wie wir Länder auswählen

Ein Land kommt an die Reihe, wenn drei Fragen gut beantwortet sind. Die dritte entscheidet: Ohne sie bleibt es bei der Länderangabe und einer Einladung zum Mitmachen.

1. **Fragt jemand danach?** Hinweise geben Issues, Downloads und die Verbreitung der Geräte, auf denen Ablago läuft.
2. **Wie viele Stempel fehlen?** Ein Land mit bekannter Sprache und Schrift ist deutlich weniger Arbeit.
3. **Hilft uns jemand, der dort lebt?**

## Mitmachen und Pflege

- **Übersetzen:** Der erste Durchgang ist maschinell und als solcher gekennzeichnet. Wer ihn prüft, wird im Paket genannt, wenn er oder sie das möchte.
- **Länderwissen:** Gesucht sind Beschreibungen typischer Briefe, niemals echte Briefe. Beispiele werden erfunden.
- **Neue Versionen:** Fehlende Texte erscheinen auf Englisch. Sinkt eine Sprache unter einen festgelegten Anteil, verliert das Land den Stempel „Sprechen“.
- **Recht und Fristen:** Jede ländertypische Angabe nennt ihre amtliche Quelle und das Datum der letzten Prüfung. Ablago gibt keine Rechtsberatung.

## Stufen

Jede Stufe nützt für sich allein. Nach jeder Stufe wird neu entschieden, ob die nächste sich lohnt.

| Stufe | Was entsteht | Fertig, wenn |
| --- | --- | --- |
| 0 Koffer packen | Länderangabe in Paketen und Katalog, jedes Land wählbar, Regel „Anfang/Ende“ statt „links/rechts“ für neuen Code | Alle deutschen Pakete sind gekennzeichnet und wer in Deutschland lebt, merkt keinen Unterschied |
| 1 Über die Grenze | Ergänzungen dürfen mehr, „Ämter“ wird aufgeteilt, Österreich oder die Schweiz als erstes Land | Der Pass des ersten Landes hat alle fünf Stempel |
| 2 Neue Sprache | Eine europäische Sprache vollständig, mit Hilfeseiten und einem Land dazu | Fünf Stempel und zwei Ablago-Versionen lang gepflegt |
| 3 Andere Schrift | Suche, Texterkennung und PDFs für eine Sprache wie Chinesisch | Ein gescannter Brief wird gefunden, auch über ein Wort mitten im Satz |
| 4 Andere Richtung | Gespiegelte Oberfläche für Arabisch oder Hebräisch | Alle Seiten sind gespiegelt geprüft, auch auf dem Handy |

Stufe 0 und 1 bauen aufeinander auf. Die Stufen 2, 3 und 4 lassen sich tauschen, wenn sich für eine davon Helfer finden.

## Nicht in diesem Konzept

- Schnittstellen zu ausländischen Behörden
- Steuer- oder Rechtsberatung für irgendein Land
- Preise oder Bezahlmodelle je Land

## Wo der Reisepass steht

- **Webseite:** eine eigene Seite (`/laender`, `/en/countries`) mit allen Ländern, ihren Stempeln und der Einladung zum Mitmachen. Sie erscheint mit Stufe 1, wenn das erste Land unterwegs ist.
- **Hilfe:** nur die Anleitung, also Land einstellen, passende Pakete finden und Post aus zwei Ländern ablegen. Für den Stand verlinkt sie auf die Webseite.
- **Katalog und Ablago:** Am Paket steht, für welches Land es gedacht ist.
- **Quelle:** eine Datei im Paketkatalog, aus der die Seite entsteht. Den Anteil übersetzter Texte rechnet `werkzeuge/sprachen.py` aus, „Verstehen“ und „Zu Hause“ setzt ein Mensch.

## Entscheidungen

1. **Pakete je Land:** Weg A, gemeinsamer Kern mit Länder-Ergänzung.
2. **Erstes Land:** Österreich, weil dort Euro und eine einzige Amtssprache gelten.
3. **Stempel „Zu Hause“:** Eine Person vor Ort reicht, mit Nennung im Paket, wenn sie das möchte.
4. **Reisepass zeigen:** auf der Webseite, als Einladung zum Mitmachen.
