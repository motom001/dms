# Wörterbuch für Entwickler

<!-- Erzeugt von docs/handbuch/werkzeuge/woerterbuch.py aus docs/glossar.yml und docs/glossar.en.yml (#1780). Nicht von Hand ändern. -->

Code, Oberfläche und Handbuch von Ablago benutzen dieselben deutschen Wörter. Diese Liste nennt zu jedem Begriff aus dem Glossar, der im Code vorkommt, den Bezeichner im Code und das englische Wort der Oberfläche. Ein neuer Begriff kommt mit dem Feld `code` in `docs/glossar.yml` (und sein englisches Wort in `docs/glossar.en.yml`); `python3 docs/handbuch/werkzeuge/woerterbuch.py` schreibt diese Seite neu.

| Begriff | Im Code | Englisch |
| --- | --- | --- |
| Abgleich | `kalender.abgleich` | Sync |
| Ablage | `mandant`, `haushalt_id` | Library |
| Ablageort | `basis:ablageort` | Storage location |
| Abmelden nach Ruhezeit | `ruhezeit` | Sign out after inactivity |
| Abwesenheit | `Abwesenheit` | Absence |
| Allgemeine Suche | `inSuche`, `inAllgemeinerSuche` | General search |
| An (Post) | `an` | To (post) |
| Anlage | `Dokument.anlageZu`, `Dokument.anlageNr`, `dms:anlagen` | Enclosure |
| Ansicht | `Sicht` | View |
| Anzeigen, wenn … | `anzeigen (Anzeigeregel)` | Show if … |
| Archivfassung | `Archivfassung` | Archive version |
| Archivmodus | `Archiv` | Archive mode |
| Archivnummer | `archivnummer` | Archive number |
| Assistent | `Begleiter` | Assistant |
| Aufgabe | `Aufgabe`, `AUFGABENARTEN` | Task |
| Aufgabe für eine Rolle | `empfaenger_rolle_id`, `AufgabenRollen` | Task for a role |
| Aufruf von außen | `WennAufruf`, `art: aufruf`, `/api/aufruf/:kennung` | Call from outside |
| Auftrag | `Auftrag` | Job |
| Aus Dokument füllen | `Feld.erkennung` | Fill from document |
| Ausführliche Suche | `Detailsuche` | Detailed search |
| Automatisierungsvorlage | `Ablaufvorlage`, `ablaufvorlagen`, `inhalt.ablaufvorlagen` | Automation template |
| Bedingung | `Bedingung` | Condition |
| Beiblatt | `beiblatt` | Enclosure |
| Beim Auswählen übernehmen | `Feld.vorbelegen` | Copy when selected |
| Beispiel-Mappe | `inhalt/beispiele`, `beispielMappen` | Sample folder |
| Beleg | `dms:belege-zip`, `uebersicht.csv` | Receipt |
| Benutzer | `Benutzer` | User |
| Benutzer-Aufgaben | `aufgaben` | User tasks |
| Berechnetes Feld | `Feld.berechnetVon`, `berechnet (Paket)` | Calculated field |
| Berechtigungen | `Rechte` | Permissions |
| Beruflich genutzt | `merkmale.beruflich` | Used for work |
| Betrieb | `organisation (Vorlage)` | Business |
| Brief aus Vorlage | `textsatz`, `Text setzen` | Letter from template |
| Darf an Dienste im Netz gehen | `ki_typen`, `istKiPaket (intern weiter KI)` | May go to services on the network |
| Demo-Daten | `demodaten` | Demo data |
| Dienste im Netz | `ki (externer Dienst)`, `ki_typen` | Services on the network |
| Dienstkonto | `benutzer.art = 'dienst'` | Service account |
| Dokument | `Dokument` | Document |
| E-Rechnung | `erechnung` | E-invoice |
| Eigene Organisation | `merkmal eigeneOrganisation` | Own organisation |
| Eingebautes Werkzeug | `werkzeuge` | Built-in tool |
| Erinnerung | `MappenAblauf`, `Vorlage erinnern` | Reminder |
| Erweiterte Suche | `Suchformular` | Advanced search |
| Expertenmodus | `useExperteOffen` | Expert mode |
| Fassung | `fassungen`, `Fassungen` | Version (of a setting) |
| Fehler nachstellen | `Vertretung` | Reproduce a problem |
| Feld | `Feld` | Field |
| Feldart | `Feldtyp`, `FELDTYPEN`, `Feld.typ` | Field kind |
| Format | `Feld.format`, `Feld.landFeld`, `FELDFORMATE`, `shared/src/feldformate.ts` | Format |
| Gegenseite | `gegenseite`, `_gegenseite` | Other party |
| Geplant | `mappen_ablaeufe`, `MappenAblauf` | Planned |
| Gleich eingeschaltet | `eingeschaltet (Paket)` | Switched on straight away |
| Gutschrift | `Feld.negativ` | Credit note |
| Herausgeber | `herausgeber`, `InstalliertesPaket.herausgeber` | Publisher |
| Herkunft (eines Benutzers) | `Benutzer.anbieter` | Origin (of a user) |
| Hinweis von Paketen | `PaketHinweis`, `dms:hinweise` | Note from a package |
| Historie | `Historieneintrag` | History |
| Hochlade-Link | `hochladeLinks`, `hochlade_links` | Upload link |
| Im Notfall | `NotfallUebersicht`, `inhalt.notfall`, `/api/mappen/:id/notfall` | In an emergency |
| Ist Teil einer anderen Mappe | `Mappentyp.teilVon`, `gehoertZu`, `shared/src/teile.ts` | Is part of another folder |
| Je nach Mappe anders | `abweichungen (Feldabweichung)` | Different per folder |
| Kachel | `Kachel` | Tile |
| Kalender verbinden | `kalender_caldav` | Connect calendar |
| Kann aus Post angelegt werden | `Mappentyp.ausPost` | Can be created from post |
| Kennenlernen | `Kennenlernen`, `inhalt.kennenlernen` | Getting to know you |
| Kennung | `key`, `schluessel` | Identifier |
| Leerseite | `Dokument.leerseiten`, `dms:leerseiten` | Blank page |
| Link | `Direktlink` | Link (address) |
| Mappe | `Mappe` | Folder |
| Mappentyp | `Mappentyp` | Folder type |
| Meine Geräte | `geraete` | My devices |
| Namensregel | `namensregel`, `dokumentnameAus` | Naming rule |
| Niederlassung | `basis:niederlassung` | Branch |
| Notiz | `Notiz` | Note |
| Nummern an diesem Ort | `archivnummern`, `format: nummernbereich` | Numbers at this location |
| Nummernkreis | `Nummernkreis` | Number sequence |
| Organisation | `basis:organisation` | Organisation |
| Original-E-Mail | `Dokument.originalEmail` | Original email |
| Paket | `InstalliertesPaket` | Package |
| Paket nach Zeitplan ausführen | `DannKarte art: paket`, `zeitplan.ausgefuehrt` | Run package on schedule |
| Paket-Läufer | `Paketlaeufer`, `PaketLaeufer` | Package runner |
| Paketkatalog | `Katalog`, `OFFIZIELLER_KATALOG` | Package catalogue |
| Passkey | `Passkeys`, `passkeys_<Konto>` | Passkey |
| Person | `basis:person` | Person |
| Plakette | `plaketten` | Badge |
| Platzhalter | `Platzhalter (Baustein)`, `platzhalterFuer`, `{feld}` | Placeholder |
| Post einliefern | `einliefern` | Deliver post |
| Probelauf | `trocken` | Trial run |
| Prozent | `prozent`, `shared/src/feldarten.ts` | Percentage |
| Regel | `Regel` | Rule |
| Region | `region` | Region |
| Register | `Register` | Tab |
| Rolle | `rolle (Systemtyp)`, `Benutzer.rollen` | Role |
| Rundgang | `Rundgang`, `rundgaenge.yaml` | Tour |
| Schnellsuche | `useWerkbankSuche` | Quick search |
| Schutzart | `schutzart (voll`, `passwort`, `ohne)` | Sign-in protection |
| Selbsttest | `Selbsttest` | Self-test |
| Sonst | `sonst` | Otherwise |
| Standardkonto | `erkennung.standard`, `shared/src/erkennung/standard.ts` | Default account |
| Startseite anpassen | `startseite_kacheln`, `StartKachel` | Customise home page |
| Stichtag | `stichtag` | Reference date |
| Stufe | `STUFEN`, `Vorlage` | Level |
| Suchfeld oben | `KopfSuche`, `SucheOben` | Search box at the top |
| Systemmappentyp | `Systemtyp` | System folder type |
| Systemrolle | `Rolle`, `Benutzer.rolle` | System role |
| Tabelle | `tabelle`, `Feld.quelle`, `shared/src/tabelle.ts` | Table |
| Teil | `shared/src/teile.ts` | Part |
| Texterkennung | `OcrStand` | Text recognition |
| Tipp | `Tipp`, `tipps.yaml` | Tip |
| Trefferliste | `Trefferliste` | Result list |
| Trefferquote | `Korrekturen` | Hit rate |
| Umbau | `umbau`, `shared/src/umbau.ts` | Conversion |
| Verbleib Originaldokumente | `verbleib_original` | Whereabouts of original documents |
| Verlauf | `paket_verlauf`, `PaketVerlauf` | Activity |
| Version | `DokumentVersion` | Version |
| Vertretung | `Abwesenheit.vertreterId`, `vertretung (Aufgabenart)` | Stand-in |
| Verweis | `referenz`, `Feld.zielTypen` | Link (field) |
| Verweisart | `Verweisart`, `VERWEISARTEN` | Link kind |
| Von (Post) | `von` | From (post) |
| Vorgabe | `vorgabe (Mappe)`, `inhalt.vorgaben` | Preset |
| Vorlage | `inhalt/vorlagen/*.md` | Template |
| Vorschaubild | `vorschau` | Preview |
| Was Ablago darf | `darf`, `DarfStand`, `PAKETE_GRENZEN`, `SELBST_STUFEN (intern Vertrauensstufen)` | What Ablago may do |
| Was mitkommt | `Mitkommt` | What comes with it |
| Wenn-Karte eines Pakets | `WennPaket`, `art: paket`, `code.wenn_karten`, `/api/v1/pakete/wenn/{karte}` | If card of a package |
| Werkbank anpassen | `WerkbankAnsicht`, `VORLAGEN` | Customise the workbench |
| Werkbank-Karte | `BETRIEB_WENN`, `DannKarte art: sicherung`, `SYSTEMKONTO_WERKBANK` | Workbench card |
| Wo du angemeldet bist | `sitzungen` | Where you're signed in |
| Woran man ihn erkennt | `Mappentyp.erkennbarAn` | How to recognise it |
| Zeitraum | `zeitraum`, `Zeitraum`, `shared/src/feldarten.ts` | Period |
| Ziel nach außen | `AussenZiel`, `automatisierung_ziele`, `zielFuer` | Destination outside |
| Zieltyp | `Feld.zielTypen`, `Feld.gleicherTyp`, `Feld.zielOptional`, `zielOptional (Paket)` | Target type |
| Zu erledigen | `eingang` | To do |
| Zugriffsstufe | `pc.stufe (1`, `2`, `3)` | Access level |
| Zum Nachsehen | `nachsehen`, `NachsehenEintrag` | To review |
| Zum Wiederfinden nutzen | `Feld.wiederfinden` | Use to find existing folders |
| Zusammengesetztes Feld | `Feld typ: zusammengesetzt`, `vorlage` | Combined field |
| Zusatzdienst | `erechnung_dienst` | Add-on service |
| Übergeordnete Mappe | `uebergeordneteId`, `shared/src/teile.ts` | Parent folder |
| Übernehmen (Aufgabe) | `uebernehmen` | Take over (task) |
