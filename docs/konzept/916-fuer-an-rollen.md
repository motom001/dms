# Konzept: Post und Aufgaben an eine Rolle, einer erledigt für alle (#2141, aus #916)

**Stand:** Freigegeben am 19. Dezember 2026, alle offenen Fragen wie empfohlen (Abschnitt 13). Stufe 1 (#2244) und Stufe 2 (#2245) sind gebaut; Stufe 3 (dms-registry #368, Paket Benachrichtigungen) folgt nach dem Release. Abweichung: Der Ordner jeder Rolle wirkt, auch wenn sie nicht angehakt ist; das Häkchen entscheidet nur, welche Ordner Ablago anlegt.

**Persona:** Büroleitung im Kleinbetrieb (Stufe 7, Tischlerei Brandt), auch Selbständige mit Teilzeitkraft (Stufe 6). Für einen Haushalt (Stufe 1–3) ändert sich nichts, solange niemand eine eigene Rolle mit Mitgliedern anlegt.

**Ziel:** Post und Aufgaben gehen an eine **Rolle** wie „Buchhaltung“. Alle in der Rolle sehen sie unter „Zu erledigen“. Wer sie zuerst erledigt, hat sie **für alle** erledigt. So bleibt nichts liegen, wenn eine einzelne Person fehlt.

**Wörter:** Das Feld an der Post heißt seit 0.241 **An** (#1042, vorher „Für“). Dieses Konzept spricht deshalb von „An an eine Rolle“; die Datei behält den Namen aus dem Issue. Neues Wort für das Glossar: **Aufgabe für eine Rolle** (en: *task for a role*), plain, Benutzer und Verwaltung.

## 1. Heute

- **Post:** `an` ist ein Verweis auf **genau einen Benutzer** (`shared/src/model/systemtypen.ts`). Steht dort jemand, legt die Automatisierung *Post für dich* (Paket Benachrichtigungen) eine Aufgabe an; ist die Person abwesend, bekommt sie ihr Vertreter.
- **Aufgaben** haben genau einen Empfänger (`empfaengerId`) oder keinen (dann die Person für Aufgaben ohne Empfänger, im Verwaltungsmodus alle, die verwalten). Das Handbuch sagt ausdrücklich: „Empfänger sind immer Benutzer, keine Rollen.“
- **Automatisierungen** können eine Aufgabe schon „an alle aktiven Mitglieder einer Rolle“ geben. Sie legen dann **je Mitglied eine eigene Aufgabe** an. Erledigt eine Person ihre, bleiben die der anderen offen.
- **Rollen** sind Mappen des Systemtyps *Rolle* mit nur einem Feld `name` (eindeutig, umbenennbar). Benutzer haben ein Mehrfach-Feld `rollen`. Die Systemrolle *Mitglied* hat jeder.
- **Berechtigungen** kennen schon „Feld der Mappe … zeigt auf Rollen des aktuellen Benutzers“ (`meineRollen`) und „Offene Aufgabe für den Benutzer“.
- **Eingangsordner:** Nur ein Ordner, der genau der E-Mail-Adresse eines aktiven Benutzers entspricht, setzt *An* (#915). Andere Ordner geben Post ohne *An*.
- **Postfach:** Feld *Für* am Postfach, ein Benutzer.

## 2. Das Modell: eine Aufgabe, viele Augen

Eine Aufgabe hat künftig **entweder** einen Benutzer **oder** eine Rolle als Empfänger, nie beides:

- Neue Spalte `empfaenger_rolle_id` an `aufgaben` (Verweis auf die Rollen-Mappe), `empfaenger_id` bleibt dann leer. Eine Prüfung in der Datenbank sorgt dafür, dass höchstens eins gesetzt ist.
- Wer zur Rolle gehört, wird **beim Lesen** bestimmt, nicht beim Anlegen kopiert. Es gibt also keine Liste von Empfängern, die veralten kann.
- Am Post-Feld `an` kommt die Rolle als zweiter Zieltyp dazu: `zielTypen: [benutzer, rolle]`. Die Kennung bleibt `an`, die Schnittstelle nimmt dort eine Benutzer- oder eine Rollen-Id.
- Die **Systemrolle *Mitglied*** ist als Empfänger ausgeschlossen. „An alle“ ist genau das, was nach dem Handbuch liegen bleibt; dafür gibt es weiter Post ohne *An*.

Bewusst **nicht** so: je Mitglied eine Aufgabe anlegen und beim Erledigen die anderen mit schließen. Das ergäbe bei 5 Mitgliedern 5 Einträge in der Historie, 5 Fälle „ohne Leserecht“ und Ärger, sobald jemand eine davon weitergibt.

## 3. Wer sieht was unter „Zu erledigen“, wie zählen die Zahlen

| Wo | Regel |
| --- | --- |
| **Zu erledigen** (Liste) | Mappen mit offenen Aufgaben für mich **oder für eine meiner Rollen**. Die Zeile zeigt vorne „Für Buchhaltung:“ statt „Deine Aufgabe:“, damit klar ist, dass andere sie auch sehen. |
| **Zahl an „Zu erledigen“**, Tab-Titel, Seitenleiste | zählt die Mappe bei jedem Mitglied einmal, wie eine eigene Aufgabe. Hat eine Mappe eine eigene und eine Rollen-Aufgabe, zählt sie einmal (heute zählen Mappen, nicht Aufgaben). |
| **Zähler-Endpunkt** `GET /api/v1/ich/zaehler` (Homey, Home Assistant) | `zuErledigen` wie die Liste. `neuePost` zählt Post im Stand „Neu“, deren *An* ich bin, **eine meiner Rollen** oder leer ist. Die Bedeutung bleibt „das geht mich an“, es kommt kein neues Feld dazu. |
| **Webhook / Ereignis** `aufgabe.angelegt` | **einmal** je Aufgabe, mit `empfaenger: null` und neu `rolle: <id>`. Ein Ereignis je Mitglied gibt es nicht; wer je Person etwas auslösen will, nimmt den Zähler. |
| **Tägliche Zusammenfassung** | nennt Rollen-Aufgaben bei jedem Mitglied, in einem eigenen Abschnitt „Für Buchhaltung“. |
| **Kalender** (Monat, Jahr) | Rollen-Aufgaben mit Datum wie eigene, mit dem Zeichen der Rolle. |
| **Werkbank → Aufgaben** | Empfänger-Filter bekommt die Rollen dazu („Rolle: Buchhaltung“). |

Gezählt wird beim Lesen über die Rollen der Person (`meineRollen` steht im Zugriff schon bereit). Der Zwischenspeicher der Zahlen (#512) hat die Rollen bereits im Schlüssel; eine geänderte Mitgliedschaft ist eine Änderung am Benutzer und macht den Haushaltsstand ohnehin ungültig.

## 4. Vertretung und Abwesenheit

Grundsatz: **Die Rolle ist schon die Vertretung.** Solange mindestens ein Mitglied da ist, wird nichts umgeleitet.

1. **Einige Mitglieder abwesend:** Abwesende sehen die Aufgabe weiter (wer zurückkommt, findet sie vor), bekommen aber keine Tägliche Zusammenfassung dafür. Nichts wird umgeleitet.
2. **Alle Mitglieder abwesend oder deaktiviert:** Die Aufgabe bleibt an der Rolle. **Zusätzlich** sehen sie die eingetragenen Vertreter der Mitglieder, solange alle fehlen, mit dem Hinweis „Für Buchhaltung, vertretungsweise“. Erledigt ein Vertreter, gilt das wie bei einem Mitglied. Kommt ein Mitglied zurück, sehen die Vertreter sie nicht mehr.
3. **Niemand erreichbar** (alle fehlen, kein Vertreter, oder die Rolle hat keine aktiven Mitglieder): Die Aufgabe erscheint zusätzlich bei der Person für Aufgaben ohne Empfänger, und Werkbank → Aufgaben zeigt sie im Filter *abwesend, ohne Vertretung*.

**Alle offenen Aufgaben an den Vertreter geben** (Abwesenheit) betrifft nur die eigenen, nie Rollen-Aufgaben: Die gehören der Person ja nicht allein.

## 5. „Erledigt“ in der Historie

- **Erledigt:** Einer klickt **Erledigt**, die Aufgabe ist für alle erledigt. Historie: „Erledigt von Jonas, für Buchhaltung“. `erledigtVon` ist die Person, die Rolle steht an der Aufgabe.
- **Übernehmen** (neuer Knopf, nur an Rollen-Aufgaben): „Ich kümmere mich.“ Die Aufgabe geht von der Rolle an diese Person und wird eine gewöhnliche eigene Aufgabe. Die anderen sehen sie nicht mehr unter „Zu erledigen“, in der Mappe steht „Jonas kümmert sich (vorher: Buchhaltung)“. Historie: „Jonas hat die Aufgabe für Buchhaltung übernommen“. So arbeiten zwei nicht gleichzeitig an derselben Post.
- **Weitergeben** geht an eine Person oder eine andere Rolle, wie heute mit Historie.
- **Von selbst erledigt** (Post zugeordnet, Anlass weggefallen): wie heute, mit „für Buchhaltung“ in der Historie.
- Gleichzeitig zweimal **Erledigt**: Der zweite Klick findet die Aufgabe schon erledigt und sagt „Schon erledigt von Lena um 9:14“, statt einen Fehler zu zeigen.

## 6. Person verlässt die Rolle, Rolle wird gelöscht

- **Person verlässt die Rolle:** Sie sieht offene Rollen-Aufgaben sofort nicht mehr (Mitgliedschaft zählt beim Lesen). Was sie **übernommen** hat, bleibt bei ihr, weil es ihre eigene Aufgabe ist. Die Benutzerverwaltung zeigt das beim Speichern: „Jonas hat noch 3 übernommene Aufgaben aus Buchhaltung. Weitergeben?“ mit Link auf die Sammel-Weitergabe.
- **Letztes Mitglied verlässt die Rolle:** wie Abschnitt 4, Punkt 3.
- **Rolle wird gelöscht:** Die Rückfrage nennt die offenen Aufgaben („4 offene Aufgaben und 2 Post gehen an Buchhaltung“) und fragt, an wen sie gehen sollen (Person oder andere Rolle). Ohne Wahl gehen sie an die Person für Aufgaben ohne Empfänger; *An* an der Post wird leer. Beides steht in der Historie der Mappen.
- **Rolle wird umbenannt:** nichts zu tun, Aufgaben und Post zeigen auf die Mappe, nicht auf den Namen.

## 7. Rechte: Empfänger heißt nicht Leser

Wie bei Personen gilt: *An* sagt, für wen die Post gedacht ist, nicht wer sie lesen darf.

- **Regel am Mappentyp Post:** „Feld der Mappe · An · zeigt auf · Rollen des aktuellen Benutzers → Lesen und Bearbeiten“. Die Bedingung gibt es schon (`meineRollen`); sie wird für *An* wählbar, sobald *An* auf Rollen zeigen kann. Das Handbuch zum Eingangsordner bekommt sie als vierte Regel neben „Meine Post“.
- **„Offene Aufgabe für den Benutzer“** zählt Aufgaben für eine Rolle des Benutzers mit. Damit wirkt die bestehende Regel „Vertretung“ auch für Rollen, ohne dass jemand etwas ändert. Nachteil: Wer diese Regel hat, gibt allen Mitgliedern Leserecht, solange die Aufgabe offen ist. Das ist gewollt und steht im Handbuch.
- **Ohne Leserecht:** Darf ein Mitglied die Mappe nicht lesen, sieht es nur den Hinweis wie heute („Aufgabe zu einer Mappe, die du nicht sehen darfst“). Ein Fall in Werkbank → Aufgaben entsteht **je Rolle**, nicht je Person: „Rolle Buchhaltung: 1 von 3 darf die Mappe nicht lesen (Jonas)“. Ein Leserecht auf Zeit gibt es dafür nicht; das löst eine Regel am Mappentyp.
- **Beim Zuweisen von Hand** warnt Ablago, wenn **niemand** in der Rolle die Mappe lesen darf, und nennt die Zahl, wenn es nur einige nicht dürfen („2 von 3 in Buchhaltung dürfen die Mappe lesen“).
- Der **Testlauf** der Berechtigungen zeigt an der Bedingung, über welche Rolle sie gegriffen hat.

## 8. Ordnername im Eingangsordner

- Rollen bekommen ein neues Systemfeld **`kennung`** (Schlüssel): Kleinbuchstaben, Ziffern und Bindestrich, 2–40 Zeichen, eindeutig. Beim Anlegen bildet Ablago sie aus dem Namen („Steuern und Finanzen“ → `steuern-und-finanzen`, Umlaute als `ae`/`oe`/`ue`/`ss`). Beim **Umbenennen bleibt sie**; ändern geht nur in der Werkbank mit Hinweis auf den Ordner. Bestehende Rollen bekommen sie beim Update.
- Der Ordner heißt fest **`eingang/rolle-<kennung>/`**, z. B. `eingang/rolle-buchhaltung/`. Er enthält nie ein `@` und kann darum nie mit einem Personenordner verwechselt werden; ein Personenordner ist immer eine vollständige E-Mail-Adresse (#915). Ein Ordner `rolle-…` ohne passende Rolle zählt wie ein fremder Ordner („Ordner „rolle-einkauf“ gehört zu keiner Rolle“).
- Es gelten dieselben Regeln wie bei Personenordnern: Unterordner gehören dazu, `erledigt/` liegt je Rolle unter `eingang/rolle-<kennung>/erledigt/`, im NAS nur für die Mitglieder freigeben.
- **Jetzt anlegen** in Werkbank → Eingangsordner legt Ordner nur für Rollen an, die dort ausdrücklich angehakt sind (Liste „Ordner für diese Rollen“). Rollen bekommen **keinen** Ordner von selbst, damit ein Haushalt mit Rolle „Kinder“ nicht plötzlich Ordner hat.

## 9. Wege, auf denen etwas an eine Rolle geht

| Weg | Wie |
| --- | --- |
| **Post von Hand** (Formular, *Als Post öffnen*) | Feld *An* bietet Personen und darunter Rollen an. Rollen erscheinen nur, wenn es mindestens eine eigene Rolle mit Mitgliedern gibt. |
| **Aufgabe vergeben** | „Für wen“ bietet Personen und Rollen. Text der Aufgabe wie heute. |
| **Erinnern** | nur Personen. Eine Erinnerung an eine Rolle wäre eine Aufgabe mit Datum; dafür gibt es „Aufgabe vergeben“ mit Datum. |
| **Automatisierungen**, Dann-Karte *Aufgabe / Benachrichtigung* | Bei „Rolle“ neu die Wahl **eine Aufgabe für die Rolle (einer erledigt für alle)** oder **jedem Mitglied eine eigene** (wie heute). Bestehende Automatisierungen behalten „jedem eine“; neue starten mit „eine für die Rolle“. *Benachrichtigungen* bleiben je Person. |
| **Post für dich** | Steht eine Rolle in *An*, entsteht **eine** Aufgabe für die Rolle („Post für Buchhaltung – bitte zuordnen“), Schlüssel `an:<rolle>`. |
| **E-Mail-Post**, Feld *Für* am Postfach | Person oder Rolle, z. B. das Postfach `rechnungen@` an *Buchhaltung*. |
| **Eingangsordner** | `eingang/rolle-<kennung>/` (Abschnitt 8). |
| **Schnittstelle** | `an` an der Post nimmt eine Rollen-Id; `POST /api/v1/aufgaben` nimmt `rolle` statt `empfaenger`; `GET /api/v1/aufgaben` liefert Rollen-Aufgaben der eigenen Rollen mit `rolle`. |
| **Paket-Code** | dieselben Wege über `kern.aufgabe(…)`, neues optionales Feld `rolle`. |

## 10. Persona-Prüfung

- **Stufe 1–3 (Haushalt):** Es gibt nur *Mitglied*, und das ist ausgeschlossen. Also erscheinen **keine** Rollen in *An* oder „Aufgabe vergeben“, keine neuen Knöpfe, keine neuen Ordner. Legt Markus eine Rolle „Eltern“ an und ordnet beide Eltern zu, kann er Post an „Eltern“ geben. Das ist gewollt und schadet nicht.
- **Stufe 4 (Für die Eltern sorgen):** nützlich mit einer Rolle „Geschwister“: Post der Eltern geht an alle, wer sich kümmert, klickt *Übernehmen*.
- **Stufe 6 (Katrin mit Teilzeitkraft):** Rolle „Büro“, Eingangsordner `rolle-buero`, beide sehen die Post.
- **Stufe 7 (Tischlerei Brandt):** Rollen „Buchhaltung“, „Auftragsannahme“; Postfach `rechnungen@` an Buchhaltung; Urlaub ist durch die Rolle gedeckt.
- **Werkbank-Stufe:** Die Liste „Ordner für diese Rollen“ im Eingangsordner und die Wahl in der Automatisierungskarte erscheinen erst ab der Stufe **Selbständig**. Alles andere hängt nur daran, ob es Rollen mit Mitgliedern gibt.

## 11. Umsetzung in Stufen

1. **Kern (dms):** Spalte `empfaenger_rolle_id` mit Migration, `an` mit Zieltyp Rolle, Kennung an Rollen (mit Migration für bestehende), „Zu erledigen“, Zahlen, Zähler-Endpunkt, Erledigt/Übernehmen/Weitergeben mit Historie, Vertretung nach Abschnitt 4, „Offene Aufgabe für den Benutzer“ mit Rollen, Fälle ohne Leserecht je Rolle, Rolle löschen mit Rückfrage. Schnittstelle und Ereignis. Tests, Benutzer-, Admin- und Entwicklerhandbuch (de/en), Glossar.
2. **Wege (dms):** *An* und „Aufgabe vergeben“ in der Oberfläche, Postfach *Für*, Eingangsordner `rolle-…`, Dann-Karte mit Wahl, Paket-Code.
3. **dms-registry, Paket Benachrichtigungen:** *Post für dich* für Rollen und Abschnitt „Für Buchhaltung“ in der Täglichen Zusammenfassung. Erst nach dem dms-Release aus Schritt 1 und 2.

Abnahme: Durchlauf mit der Demo-Tischlerei: Postfach an Buchhaltung, eine Person im Urlaub, eine übernimmt, eine verlässt die Rolle; Zähler am Homey-Beispiel; Haushalt ohne Rollen sieht keinen Unterschied (Bildvergleich der Startseite und von „Zu erledigen“).

## 12. Nicht in diesem Konzept

- Verschachtelte Rollen und „Rolle A vertritt Rolle B“.
- Aufgaben an mehrere Personen ohne Rolle („an Lena und Jonas“). Wer das braucht, legt eine Rolle an.
- Arbeitsverteilung (jedes Mitglied bekommt der Reihe nach eine Post). Das wäre eine Automatisierung für sich.
- Abgestufte Verwaltungsrechte (#282).

## 13. Entscheidungen

Freigegeben am 19. Dezember 2026, alle fünf vorher offenen Fragen wie empfohlen:

1. **Übernehmen-Knopf** gibt es schon in Stufe 1, damit nicht zwei an derselben Post arbeiten.
2. **Abwesende Mitglieder** sehen Rollen-Aufgaben weiter, bekommen sie aber nicht in der Täglichen Zusammenfassung.
3. **Automatisierungen „an Rolle“:** Neue Karten starten mit „eine für die Rolle“, bestehende bleiben bei „jedem eine“.
4. **„Offene Aufgabe für den Benutzer“ zählt Rollen-Aufgaben mit**; die Regel „Vertretung“ wirkt damit auch für Rollen. Eine eigene Bedingung gibt es nicht.
5. **Ordner für Rollen** im Eingangsordner gibt es nur für Rollen, bei denen man es anhakt.
