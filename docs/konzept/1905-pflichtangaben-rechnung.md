# Konzept: Pflichtangaben auf eingehenden Rechnungen (#1905)

**Stand:** Freigegeben am 17.12.2026, wird gebaut. Kern: 0.355.0 und das folgende Release (Leistungsdatum, Steuersatz). Paket: `rechnung_bestellung` 1.15.0.

**Abweichungen beim Bauen:** Fehlende Positionen und fehlende Nettobeträge meldet das Paket nicht, wenn sie in Ablago nur nicht erfasst sind – sonst stünde der Hinweis an fast jeder Rechnung zu Unrecht. Ein leerer Rechnungsempfänger zählt als „wir“. Das Leistungsdatum füllt eine eigene Erkennungsart (`leistungszeit`), den Steuersatz liefert `steuerangabe` mit (`satz: 19`).

**Persona:** Selbständige oder Kleinbetrieb, Merkmal „beruflich genutzt“. Für einen Haushalt ändert sich nichts.

**Ziel:** An einer eingehenden Rechnung steht ein Hinweis, wenn eine Angabe fehlt, die man für den Vorsteuerabzug braucht (§ 15 Abs. 1 Nr. 1 UStG verlangt eine Rechnung nach §§ 14, 14a UStG). Ablago zeigt nur, was fehlt. Es sperrt nichts, rechnet keine Steuer und gibt keine Steuerberatung.

## 1. Rahmen (aus der Entscheidung vom 16.12.2026)

- Nur bei **„beruflich“** bzw. im Betrieb. Ohne das Merkmal prüft Ablago nichts und zeigt nichts.
- Nur **eingehende** Rechnungen: Der Rechnungsempfänger (`an`) ist eine eigene Organisation, oder der Rechnungssteller (`von`) ist keine. Ausgangsrechnungen sind ein eigenes Thema (siehe Abschnitt 8).
- **Hinweis an der Rechnung, keine Sperre.** Speichern, Übernehmen aus der Post und Bezahlen gehen immer.
- Jeder Hinweis endet mit „Ablago prüft nur, ob die Angaben da sind. Keine Steuerberatung.“
- Abschaltbar in den Einstellungen des Pakets.

## 2. Die Pflichtangaben und was Ablago heute davon hat

Paket **Rechnungen und Bestellungen** (`rechnung_bestellung` 1.11.1 in dms-registry), Mappentyp *Rechnung*, dazu *Organisation* aus **Basis**.

| Nr. (§ 14 Abs. 4 UStG) | Pflichtangabe | Heute in Ablago | Vorschlag |
| --- | --- | --- | --- |
| 1 | Name und Anschrift von Aussteller und Empfänger | `von` und `an` als Verweis auf eine Organisation; die Anschrift steht dort (`strasse`, `plz`, `ort`) | **prüfen:** Verweis gesetzt und die Organisation hat eine Anschrift. Ob die Anschrift auf dem Papier steht, prüft Ablago nicht. |
| 2 | Steuernummer oder USt-IdNr. des Ausstellers | an der Organisation (`steuernummer`, `ustid`), nicht an der Rechnung | **neu, nur geprüft:** Feld `gefundene_steuerangabe` an der Rechnung, gefüllt von der Erkennung (`art: ustid` gibt es schon, dazu ein Muster für die Steuernummer), versteckt wie `gefundene_kundennummer`. |
| 3 | Ausstellungsdatum | `datum` (Rechnungsdatum) | **prüfen** |
| 4 | Fortlaufende Rechnungsnummer | `rechnungsnummer` | **prüfen**, nur ob vorhanden. Ob sie „fortlaufend“ ist, kann man an einer einzelnen Rechnung nicht sehen. |
| 5 | Menge und Art der Lieferung bzw. Umfang und Art der Leistung | `positionen` (Beschreibung, Menge) oder `arbeiten` | **prüfen:** mindestens eine Position oder Text in *Arbeiten*. Ob die Bezeichnung „handelsüblich“ ist, prüft Ablago nicht. |
| 6 | Zeitpunkt der Lieferung oder Leistung | fehlt | **neues Feld** `leistungsdatum` (Datum oder Zeitraum, Text wie „November 2026“ erlaubt), nur bei „beruflich“ sichtbar, Erkennung über Wörter wie „Leistungsdatum“, „Lieferdatum“, „Leistungszeitraum“. „Leistungsdatum entspricht Rechnungsdatum“ gilt als vorhanden. |
| 7 | Entgelt nach Steuersätzen aufgeschlüsselt | `steuerzeilen` (Netto je Satz), `netto_gesamt` | **prüfen:** mindestens eine Steuerzeile mit Netto, oder Netto und Umsatzsteuer gesamt |
| 8 | Steuersatz und Steuerbetrag, oder Hinweis auf eine Steuerbefreiung | `steuerzeilen` (Satz, Steuer), `ust_gesamt` | **prüfen;** der Hinweis auf eine Befreiung wird **nur geprüft** (Abschnitt 4) |
| 7 | im Voraus vereinbarte Minderungen (Skonto, Boni) | `skonto`, `skonto_bis` | **nicht prüfen:** Ob eine Minderung vereinbart war, weiß Ablago nicht. |
| 9 | Hinweis auf Aufbewahrungspflicht bei Leistungen am Grundstück an Nicht-Unternehmer | – | **nicht prüfen:** betrifft Rechnungen an Privatleute, nicht den Vorsteuerabzug |
| 10 | Wort „Gutschrift“, wenn der Empfänger abrechnet | – | **nicht prüfen** in Stufe 1 (selten bei Eingangsrechnungen eines Kleinbetriebs) |

Neu gespeichert werden damit **zwei Felder**: `leistungsdatum` (sichtbar, weil es auch für die Buchhaltung nützt) und `gefundene_steuerangabe` (versteckt, nur für die Prüfung). Alles andere steht schon da oder wird nur aus vorhandenen Feldern abgeleitet.

## 3. Kleinbetragsrechnungen (§ 33 UStDV)

Bis **250 € brutto** genügen weniger Angaben: Name und Anschrift des Ausstellers, Ausstellungsdatum, Menge und Art, Entgelt und Steuer **in einer Summe** sowie der Steuersatz (oder der Hinweis auf eine Befreiung). Es fehlen also Empfänger, Steuernummer, Rechnungsnummer, Leistungsdatum und die Aufteilung nach Netto.

**Regel:** Ist `betrag` höchstens 250 €, prüft Ablago nur diese Angaben. Für den Steuersatz genügt eine Steuerzeile mit Satz, oder ein Satz aus der Erkennung. Fehlt nur der Steuersatz, lautet der Hinweis entsprechend kurz. Die Grenze steht als Wert im Paket, nicht im Code, damit eine Änderung des Gesetzes nur ein neues Paket braucht.

Fahrausweise (§ 34 UStDV) behandelt Stufe 1 wie Kleinbetragsrechnungen, wenn der Betrag passt; sonst kein eigener Fall.

## 4. Wann Ablago gar nicht prüft

Ein Hinweis auf fehlende Angaben wäre hier falsch oder nutzlos, weil es ohnehin keine Vorsteuer gibt:

- **Keine Umsatzsteuer auf der Rechnung:** weder Steuerzeilen noch `ust_gesamt`, und die Erkennung hat keinen Steuersatz gefunden. Das ist der Fall bei Versicherungsbeiträgen, steuerfreien Leistungen (etwa Arzt, Miete ohne Option, Bank) und Rechnungen von Kleinunternehmern (§ 19 UStG, § 34a UStDV). Dann kein Hinweis.
- **Versicherungsbeiträge:** Ist der Aussteller eine Organisation der Art *Versicherung*, prüft Ablago nicht. Beiträge sind nach § 4 Nr. 10 UStG steuerfrei; die Versicherungsteuer darauf ist keine Vorsteuer. Das ist der Fall aus #1879 (Beitragsrechnung ohne Rechnungsnummer).
- **Hinweis auf Befreiung oder Umkehr der Steuerschuld** im Text („steuerfrei nach § 4 …“, „Steuerschuldnerschaft des Leistungsempfängers“, „Reverse Charge“, „Kleinunternehmer“): Die Erkennung legt das als `gefundene_steuerangabe` mit Art ab; dann gilt Nr. 8 als erfüllt und die Aufteilung nach Sätzen entfällt.
- **Gutschrift mit Minus** (Erstattung): keine Prüfung.
- **Ausgangsrechnungen** (Abschnitt 1).

Im Zweifel lieber kein Hinweis als ein falscher: Ein Hinweis, der oft nicht stimmt, lernt man zu übersehen.

## 5. Wie der Hinweis aussieht

Ein Hinweis des Pakets an der Rechnung über `dms:hinweise` (Schlüssel `pflichtangaben`), wie heute schon „Die Positionen ergeben …“. Höchstens 300 Zeichen, also nur die Namen der Felder:

> Für den Vorsteuerabzug fehlen vielleicht: Leistungsdatum, Steuernummer oder USt-IdNr. des Ausstellers. Ablago prüft nur, ob die Angaben da sind. Keine Steuerberatung.

Kleinbetrag:

> Kleinbetragsrechnung: Es fehlt vielleicht der Steuersatz. Ablago prüft nur, ob die Angaben da sind. Keine Steuerberatung.

Englisch entsprechend. Ist alles da, entfernt das Paket den Hinweis. Er wird neu berechnet bei `mappe.angelegt` und `mappe.geaendert` der Rechnung, ihrer Positionen und Steuerzeilen, also dieselben Ereignisse wie die Summenprüfung heute.

Bewusst **nicht** in Stufe 1: eine Ansicht „Rechnungen mit fehlenden Angaben“ (Hinweise sind keine Felder und lassen sich nicht filtern). Braucht man sie, kommt ein verstecktes Ja/Nein-Feld dazu.

## 6. Einschalten

- Einstellung im Paket: **„Pflichtangaben prüfen (§ 14 UStG)“**, Ja/Nein, Vorgabe **Ja**, Hilfe: „Nur bei beruflicher Nutzung und nur bei eingehenden Rechnungen mit Umsatzsteuer.“
- Das Merkmal „beruflich“ kennt der Code eines Pakets heute nicht (`kern.merkmale()` gibt es nur im Kern). **Vorschlag:** Der Kern gibt Paket-Code die Merkmale der Ablage zum Lesen (`GET /api/v1/merkmale`, ohne neues Recht, nur Ja/Nein-Werte). So schaltet sich die Prüfung von selbst ein und aus, wenn jemand das Merkmal ändert.
- Alternative ohne Kern-Änderung: Vorgabe **Nein**, und die Einrichtung schaltet die Einstellung bei „beruflich“ ein. Nachteil: Wer das Merkmal später ändert, muss die Einstellung selbst nachziehen.

## 7. Umsetzung in Stufen

1. **dms (Kern):** Merkmale für Paket-Code lesbar (Abschnitt 6); Muster für Steuernummer und für Befreiungs- und Reverse-Charge-Sätze in der Erkennung, neben dem vorhandenen `ustid`. Tests, Entwicklerhandbuch.
2. **dms-registry, Paket `rechnung_bestellung` 1.12.0:** Felder `leistungsdatum` und `gefundene_steuerangabe` (nur „beruflich“), Grenze 250 € als Wert, Einstellung, Prüfung in `rechnung.h` (reine Funktion, Tabellentests wie bei `summenhinweis`), Hinweis setzen und entfernen. Erst nach dem dms-Release aus Schritt 1.
3. **Handbuch:** Abschnitt „Pflichtangaben“ bei Rechnungen im Benutzerhandbuch (de/en), mit Verweis auf „Keine Steuerberatung“; Glossar-Eintrag „Pflichtangaben“.

Abnahme: Qualität (der Hinweis ist kurz, verständlich und selten falsch) und eine Probe mit den Demo-Rechnungen (Versicherung, Handwerker, Tankquittung unter 250 €, Rechnung ohne Leistungsdatum).

## 8. Nicht in diesem Konzept

- **Ausgangsrechnungen** prüfen, die man selbst schreibt (dort wäre der Nutzen größer, aber Ablago schreibt keine Rechnungen).
- **E-Rechnungen** (#339): XRechnung und ZUGFeRD tragen die Angaben strukturiert. Sobald Ablago sie liest, prüft dieselbe Regel die Werte daraus statt der Erkennung.
- Prüfen, ob eine USt-IdNr. gültig ist (Bestätigungsabfrage beim Bundeszentralamt für Steuern): braucht Internet und ist ein eigenes Paket.
- Ob die Rechnungsnummer „fortlaufend“ ist, ob die Bezeichnung „handelsüblich“ ist und ob vereinbarte Minderungen fehlen.

## 9. Offene Fragen an Thomas

1. **Merkmale für Paket-Code lesbar machen** (empfohlen) oder Einstellung mit Vorgabe Nein, die die Einrichtung einschaltet?
2. **Leistungsdatum als sichtbares Feld** (empfohlen, nützt auch der Buchhaltung) oder nur versteckt für die Prüfung?
3. Reicht der Hinweis an der Rechnung, oder soll Stufe 1 schon eine Ansicht „Rechnungen mit fehlenden Angaben“ bringen?

## Quellen

- [§ 14 UStG](https://www.gesetze-im-internet.de/ustg_1980/__14.html) (Abs. 4: Pflichtangaben), [§ 14a UStG](https://www.gesetze-im-internet.de/ustg_1980/__14a.html) (Sonderfälle), [§ 15 UStG](https://www.gesetze-im-internet.de/ustg_1980/__15.html) (Vorsteuerabzug)
- [§ 33 UStDV](https://www.gesetze-im-internet.de/ustdv_1980/__33.html) (Kleinbetragsrechnungen bis 250 €), [§ 34 UStDV](https://www.gesetze-im-internet.de/ustdv_1980/__34.html) (Fahrausweise), [§ 34a UStDV](https://www.gesetze-im-internet.de/ustdv_1980/__34a.html) (Kleinunternehmer)
- [§ 4 Nr. 10 UStG](https://www.gesetze-im-internet.de/ustg_1980/__4.html) (Versicherungsleistungen steuerfrei)
