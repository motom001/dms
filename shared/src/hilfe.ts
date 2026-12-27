/**
 * Kontextbezogene Hilfe (#110), Handbuch je Version (#111), offline im DMS (#219).
 *
 * Eine Tabelle: welche Stelle der Oberfläche auf welche Seite und welchen Abschnitt im Handbuch
 * zeigt. Die CI prüft gegen das gebaute Handbuch, dass jede Seite und jeder Anker existiert
 * (docs/handbuch/werkzeuge/hilfe-pruefen.ts) – eine umbenannte Überschrift fällt sofort auf.
 */

import { sprache as oberflaechensprache } from './sprache';

export const HANDBUCH_BASIS = 'https://help.ablago.app';
export type Handbuch = 'admin' | 'benutzer' | 'entwickler';
export interface Hilfeziel {
  handbuch: Handbuch;
  /** Seite mit Schrägstrich am Ende, z. B. „aufgaben/“. */ seite: string;
  anker?: string;
  /** „Hilfe zu …“ */ titel: string;
}

const admin = (seite: string, titel: string, anker?: string): Hilfeziel => ({ handbuch: 'admin', seite, titel, anker });
const benutzer = (seite: string, titel: string, anker?: string): Hilfeziel => ({ handbuch: 'benutzer', seite, titel, anker });

export const HILFE = {
  // Werkbank: Bereiche
  // Einrichtungsassistent (#278): je Schritt der passende Abschnitt – immer online, s. hilfeOnlineUrl.
  'einrichtung.sprache': admin('installation/', 'Sprache', 'sprache'),
  'einrichtung.code': admin('installation/', 'Einrichtungscode', 'einrichtungscode'),
  'einrichtung.datenbank': admin('installation/', 'Datenbank', 'datenbank'),
  'einrichtung.wahl': admin('installation/', 'Neu einrichten oder wiederherstellen', 'neu-einrichten-oder-wiederherstellen'),
  'einrichtung.mandant': admin('installation/', 'Name deiner Ablage', 'haushalt'),
  'einrichtung.konto': admin('installation/', 'Dein Konto', 'dein-konto'),
  // #1045: „Wofür nutzt du Ablago?“ – privat, beruflich, beides und die eigene Organisation.
  'einrichtung.nutzung': admin('installation/', 'Nutzung', 'nutzung'),
  // #1566: „Was darf Ablago?“ vor den Paketen; Ablago wählt danach die Pakete.
  'einrichtung.darf': admin('installation/', 'Was darf Ablago?', 'was-darf-ablago'),
  'einrichtung.pakete': admin('installation/', 'Pakete dazuholen', 'pakete-dazuholen'),
  'einrichtung.optional': admin('installation/', 'Optionales', 'optionales'),
  'einrichtung.zusammenfassung': admin('installation/', 'Zusammenfassung', 'zusammenfassung'),
  'einrichtung.fertig': admin('installation/', 'Fertig: Notfallblatt', 'fertig'),
  // Konfigurationsdatei (#806)
  'einrichtung.datei': admin('einrichtungsdatei/', 'Einrichtung als Datei'),
  'werkbank.uebersicht': admin('uebersicht/', 'Übersicht', 'ubersicht'),
  // #2385: Entscheidungshilfe zu den beiden Fragen „Was Ablago darf“ – in der Karte und im Einrichtungsassistenten.
  'werkbank.darf.entscheiden': admin('was-ablago-darf/', 'Was passt zu uns?', 'was-passt'),
  'werkbank.ansicht': admin('uebersicht/', 'Werkbank anpassen', 'werkbank-anpassen'),
  'werkbank.typen': admin('mappentypen/', 'Mappentypen'),
  'werkbank.titelfilter': admin('mappentypen/', 'Platzhalter formatieren', 'platzhalter-formatieren'),
  'werkbank.sichten': admin('sichten/', 'Ansichten'),
  // #2592: Verweis im Kennenlernen – festlegen, wer welche Unterlagen sieht.
  'kennenlernen.rechte': admin('fuenf-schritte/', 'Wer darf was sehen?', 'wer-darf-was'),
  'werkbank.benutzer': admin('benutzer/', 'Benutzern und Rollen'),
  // #818: Wer darf Ablago verwalten? Verwaltungsrecht, Bereiche, Verwaltungsmodus.
  'werkbank.verwaltungsrecht': admin('verwalten/', 'Wer darf Ablago verwalten?'),
  // Was für alle Benutzer gilt (#2305): Einstellungen → Benutzer.
  'werkbank.benutzerregeln': admin('benutzerprofile/', 'Einstellungen für Benutzer'),
  'werkbank.aufgabenempfaenger': admin('benutzerprofile/', 'Aufgaben ohne Empfänger', 'aufgaben-ohne-empfanger'),
  'werkbank.systemkonten': admin('benutzer/', 'Systemkonten', 'systemkonten'),
  'werkbank.berechtigungen': admin('berechtigungen/', 'Berechtigungen'),
  'benutzer.wasSieht': admin('benutzer/', 'Was sieht ein Benutzer?', 'was-sieht-ein-benutzer'),
  'berechtigungen.grund': admin('berechtigungen/', 'Standard', 'standard'),
  'berechtigungen.regeln': admin('berechtigungen/', 'Regeln', 'regeln'),
  'berechtigungen.testlauf': admin('berechtigungen/', 'Testlauf', 'testlauf'),
  'werkbank.pakete_am_typ': admin('berechtigungen/', 'Pakete am Mappentyp', 'pakete-am-mappentyp'),
  'werkbank.aufgaben': admin('aufgaben/', 'Benutzer-Aufgaben', 'werkbank-aufgaben'),
  'werkbank.betrieb': admin('installation/', 'E-Mail und Adresse', 'e-mail-und-adresse'),
  'werkbank.mail': admin('e-mail-versand/', 'E-Mail-Versand'),
  'werkbank.mail.oauth': admin('e-mail-versand/', 'Anmeldung über OAuth', 'anmeldung-uber-oauth'),
  'werkbank.benutzerprofile': admin('benutzerprofile/', 'Profil', 'profil'),
  'werkbank.verschluesselung': admin('verschluesselung/', 'Verschlüsselung'),
  'werkbank.designs': admin('designs/', 'Designs'),
  'werkbank.papierkorb': admin('papierkorb/', 'Papierkorb'),
  'werkbank.texterkennung': admin('texterkennung/', 'Texterkennung'),
  'werkbank.texterkennung.sprachpakete': admin('texterkennung/', 'Weitere Sprachen', 'weitere-sprachen'),
  'werkbank.texterkennung.umwandlung': admin('texterkennung/', 'Andere Dateitypen', 'andere-dateitypen'),
  'werkbank.texterkennung.archivfassung': admin('texterkennung/', 'Archivfassung (PDF/A)', 'archivfassung-pdfa'),
  'werkbank.eingangsordner': admin('eingangsordner/', 'Eingangsordner'),
  'werkbank.eingangsordner.personen': admin('eingangsordner/', 'Ordner je Person', 'ordner-je-person'),
  'werkbank.webdav': admin('webdav/', 'WebDAV-Laufwerk'),
  'webdav.aufbau': admin('webdav/', 'Aufbau der Ordner', 'aufbau-der-ordner'),
  'webdav.stempel': admin('webdav/', 'Stempel beim Lesen', 'stempel-beim-lesen'),
  'webdav.nurLesend': admin('webdav/', 'Nur lesend', 'nur-lesend'),
  'werkbank.postfaecher': admin('postfaecher/', 'Postfächer'),
  'werkbank.postfaecher.oauth': admin('postfaecher/', 'Anmeldung mit OAuth', 'anmeldung-mit-oauth'),
  'werkbank.nummernkreise': admin('nummernkreise/', 'Nummernkreise'),
  'werkbank.pakete': admin('pakete/', 'Pakete'),
  'werkbank.pakete.katalog': admin('pakete/', 'Im Katalog ansehen', 'im-katalog-ansehen'),
  'werkbank.pakete.sammeldatei': admin('pakete/', 'Pakete ohne Internet installieren', 'pakete-ohne-internet-installieren'),
  'werkbank.pakete.ablauf': admin(
    'pakete/',
    'Mehrere Pakete in einem Schritt installieren',
    'mehrere-pakete-in-einem-schritt-installieren',
  ),
  'werkbank.pakete.alle': admin('pakete/', 'Alle Pakete aktualisieren', 'alle-pakete-aktualisieren'),
  // Von Ablago mitgeliefert (#1570): Schalter, umgezogene Einstellungen und „Wer macht das?“.
  'werkbank.pakete.mitgeliefert': admin('pakete/', 'Von Ablago mitgeliefert', 'von-ablago-mitgeliefert'),
  'werkbank.pakete.wer-macht': admin('pakete/', 'Wer macht das?', 'wer-macht-das'),
  'werkbank.pakete.mitkommt': admin('pakete/', 'Was mitkommt', 'was-mitkommt'),
  'werkbank.pakete.kurzanleitung': admin('pakete/', 'So nutzt du es', 'so-nutzt-du-es'),
  'werkbank.pakete.erstellen': admin('pakete/', 'Paket aus deinem Ablago erstellen', 'paket-aus-deinem-dms-erstellen'),
  'werkbank.pakete.umwandeln': admin('pakete/', 'Text in Verweise umwandeln', 'text-in-verweise-umwandeln'),
  // Herkunft eines Pakets (#594): signierter Katalog, eigener Katalog mit Schlüssel.
  'werkbank.pakete.herkunft': admin('pakete/', 'Herkunft: signiert oder nicht', 'herkunft-signiert-oder-nicht'),
  'werkbank.pakete.schluessel': admin('pakete/', 'Katalog mit eigenem Schlüssel', 'katalog-mit-eigenem-schlussel'),
  // Rechte-Vorschau eines Pakets mit Code (#449): je Recht und je Ereignis ein Abschnitt.
  'pakete.recht.lesen': admin('pakete/', 'dem Recht „Mappen lesen“', 'recht-mappen-lesen'),
  'pakete.recht.schreiben': admin('pakete/', 'dem Recht „Mappen anlegen und ändern“', 'recht-mappen-anlegen-und-andern'),
  'pakete.recht.dokumente': admin('pakete/', 'den Rechten an Dokumenten', 'recht-dokumente'),
  'pakete.vektoren': admin('pakete/', 'der Ähnlichkeit (Vektoren)', 'aehnlichkeit'),
  // Vorgaben aus Paketen (#1038): Mappen zum Behalten, Updates, Entfernen.
  'pakete.vorgaben': admin('pakete/', 'Vorgaben', 'vorgaben'),
  'pakete.recht.vektoren': admin('pakete/', 'dem Recht „Vektoren zu Dokumenten“', 'recht-vektoren'),
  'pakete.recht.netz': admin('pakete/', 'dem Zugriff auf Netzwerk und Internet', 'recht-netzwerk-und-internet'),
  // Anbieter und Kosten eines Dienstes im Internet (#2431).
  'pakete.dienst': admin('pakete/', 'Diensten im Internet', 'dienste-im-internet'),
  'pakete.recht.antworten': admin('pakete/', 'dem Recht „Fragen an die Ablage beantworten“', 'recht-antworten'),
  'pakete.recht.erkennen': admin('pakete/', 'dem Recht „Felder aus Dokumenten vorschlagen“', 'recht-erkennen'),
  'pakete.recht.uebersetzen': admin('pakete/', 'dem Recht „Inhalte übersetzen“', 'recht-uebersetzen'),
  'pakete.recht.klassifizieren': admin('pakete/', 'dem Recht „Mappentyp vorschlagen“', 'recht-klassifizieren'),
  'pakete.recht.hinweise': admin('pakete/', 'dem Recht „Hinweise an Mappen setzen“', 'recht-hinweise'),
  'pakete.recht.leerseiten': admin('pakete/', 'dem Recht „Leere Seiten in neuer Post markieren“', 'recht-leerseiten'),
  'pakete.recht.anlagen': admin('pakete/', 'dem Recht „Anlagen beim Teilen einer Post anlegen“', 'recht-anlagen'),
  'pakete.recht.codes': admin('pakete/', 'dem Recht „Codes auf Dokumenten lesen“', 'recht-codes'),
  'pakete.recht.nach-aussen': admin('pakete/', 'dem Recht „URL aufrufen und E-Mail senden“', 'recht-nach-aussen'),
  'pakete.recht.einrichtung': admin('pakete/', 'dem Recht „Einrichtung lesen“', 'recht-einrichtung'),
  'pakete.recht.nachweise': admin('pakete/', 'dem Recht „Nachweise lesen“', 'recht-nachweise'),
  'pakete.recht.berechnet': admin('pakete/', 'berechneten Feldern', 'recht-berechnet'),
  'pakete.klassifizieren': admin('pakete/', 'dem Vorschlag „Wohin gehört das?“ durch Pakete', 'wohin-gehoert-das'),
  'werkbank.uebersetzen': admin('sprachen/', 'Inhalte übersetzen', 'inhalte-ubersetzen'),
  'pakete.recht.texterkennung': admin('pakete/', 'dem Recht „Texterkennung übernehmen“', 'recht-texterkennung'),
  'pakete.recht.umwandeln': admin('pakete/', 'dem Recht „Dateien umwandeln“', 'recht-umwandeln'),
  'pakete.recht.volltext': admin('pakete/', 'dem Recht „Volltext liefern“', 'recht-volltext'),
  'pakete.recht.archivfassung': admin('pakete/', 'dem Recht „Archivfassung ablegen“', 'recht-archivfassung'),
  'pakete.recht.sicherung': admin('pakete/', 'dem Recht „Sicherung lesen“', 'recht-sicherung-lesen'),
  'pakete.erkennung': admin('pakete/', 'der Erkennung durch ein Paket', 'erkennung-durch-ein-paket'),
  'pakete.recht.adresse': admin('pakete/', 'der Dienst-Adresse eines Pakets', 'dienst-adresse'),
  'pakete.ki': admin('pakete/', 'Diensten im Netz und Mappentypen', 'ki-dienste'),
  'pakete.netzprotokoll': admin('pakete/', 'dem Protokoll der Netzaufrufe', 'netzaufrufe'),
  'pakete.fragen': admin('pakete/', '„Frag deine Ablage“ (Höchstmenge je Frage)', 'frag-deine-ablage'),
  'pakete.ereignisse': admin('pakete/', 'den Ereignissen für Pakete', 'ereignisse'),
  'pakete.ereignis.post_angelegt': admin('pakete/', 'dem Ereignis „Neue Post ist angelegt“', 'ereignis-post-angelegt'),
  'pakete.ereignis.dokument_hochgeladen': admin(
    'pakete/',
    'dem Ereignis „Ein Dokument wurde hochgeladen“',
    'ereignis-dokument-hochgeladen',
  ),
  'pakete.ereignis.texterkennung_fertig': admin('pakete/', 'dem Ereignis „Texterkennung fertig“', 'ereignis-texterkennung-fertig'),
  'pakete.ereignis.volltext_fertig': admin('pakete/', 'dem Ereignis „Volltext fertig“', 'ereignis-volltext-fertig'),
  'pakete.ereignis.einstellungen_geaendert': admin('pakete/', 'dem Ereignis „Einstellungen geändert“', 'ereignis-einstellungen-geandert'),
  'pakete.ereignis.datei_umwandeln': admin('pakete/', 'dem Ereignis „Datei umwandeln“', 'ereignis-datei-umwandeln'),
  'pakete.ereignis.datei_volltext': admin('pakete/', 'dem Ereignis „Datei braucht Volltext“', 'ereignis-datei-volltext'),
  'pakete.ereignis.datei_archivfassung': admin('pakete/', 'dem Ereignis „Archivfassung erstellen“', 'ereignis-datei-archivfassung'),
  'pakete.ereignis.sicherung_fertig': admin('pakete/', 'dem Ereignis „Sicherung fertig“', 'ereignis-sicherung-fertig'),
  'pakete.ereignis.mappe': admin('pakete/', 'den Ereignissen zu Mappen', 'ereignis-mappe'),
  'pakete.ereignis.frist_erreicht': admin('pakete/', 'dem Ereignis „Frist erreicht“', 'ereignis-frist-erreicht'),
  'pakete.ereignis.zeitplan_ausgefuehrt': admin('pakete/', 'dem Ereignis „Nach Zeitplan ausgeführt“', 'ereignis-zeitplan-ausgefuehrt'),
  'pakete.ereignis.kalender_abgleich': admin('pakete/', 'dem Ereignis „Kalender abgleichen“', 'ereignis-kalender-abgleich'),
  'pakete.ereignis.kalender_aufraeumen': admin('pakete/', 'dem Ereignis „Kalender aufräumen“', 'ereignis-kalender-aufraeumen'),
  // #1082: Dann-Karte „Paket nach Zeitplan ausführen“ und mitgelieferte Zeitpläne in der Rechte-Vorschau.
  'pakete.zeitplan': admin('automatisierungen/', '„Paket nach Zeitplan ausführen“', 'paket-nach-zeitplan'),
  'mappentyp.archiv': admin('archiv/', 'Archivmodus und Aufbewahrung'),
  // #1051: „Ist der Stichtag leer: ab Anlagedatum · läuft noch nicht ab“.
  'mappentyp.archiv.leer': admin('archiv/', '„Ist der Stichtag leer“', 'ist-der-stichtag-leer'),
  'werkbank.stempel': admin('stempel/', 'Stempel-Vorlagen'),
  'werkbank.automatisierungen': admin('automatisierungen/', 'Automatisierungen'),
  'werkbank.ablaufvorlagen': admin('automatisierungsvorlagen/', 'Automatisierungsvorlagen'),
  // #1180: Haken „Datum“ bei „In …“ – das Datum als änderbarer Vorschlag.
  'werkbank.ablaufvorlagen.datum': admin('automatisierungsvorlagen/', 'Datum vorschlagen', 'datum-vorschlagen'),
  'werkbank.suche': admin('suche/', 'Suche: Tippfehler'),
  'werkbank.woerter': admin('suche/', 'Gleichbedeutende Wörter', 'gleichbedeutende-worter'),
  'werkbank.rundgaenge': admin('rundgaenge/', 'Rundgänge'),
  'werkbank.tipps': admin('tipps/', 'Tipps'),
  'mappentyp.stempel': admin('stempel/', 'Stempel je Mappentyp', 'stempel-je-mappentyp'),
  'werkbank.vollexport': admin('export/', 'Daten exportieren'),
  'werkbank.vollexport.kontakte': admin('export/', 'Kontakte als vCard', 'kontakte-als-vcard'),
  'werkbank.aufbewahrung': admin('archiv/', '„Aufbewahrung abgelaufen“', 'nach-der-frist-aufbewahrung-abgelaufen'),
  'werkbank.datenschutz': admin('datenschutz/', 'Datenschutz in Ablago'),
  'werkbank.datenschutz.anrede': admin('datenschutz/', 'Anrede in Unterlagen für Dritte', 'anrede'),
  // Bereich „Auskünfte“ in der Liste der Werkbank-Seiten (#1281): der Abschnitt zur Seite Werkbank → Datenschutz → Auskünfte.
  'werkbank.auskuenfte': admin('datenschutz/', 'Auskunft erteilen', 'auskunft-erteilen'),
  'werkbank.auskunft': admin('datenschutz/', 'Auskunft nach Art. 15 DSGVO', 'auskunft-nach-art-15-dsgvo'),
  // #994: Empfänger, Rechte der Person und Anrede – rechts ohne Auswahl und als Seite vom Assistenten aus.
  'werkbank.auskunft.vorgaben': admin('datenschutz/', 'Vorgaben für jede Auskunft', 'einstellungen'),
  // #471: Auskunft für Benutzer, auch für deaktivierte.
  'werkbank.auskunft-benutzer': admin('datenschutz/', 'Auskunft an einen Benutzer', 'auskunft-an-einen-benutzer'),
  'werkbank.auskunft.zustellen': admin('datenschutz/', 'Auskunft zustellen', 'auskunft-zustellen'),
  'werkbank.loeschkonzept': admin('loeschkonzept/', 'Löschkonzept aus Ablago erzeugen', 'aus-dem-dms-erzeugen'),
  'werkbank.loeschprotokoll': admin('datenschutz/', 'Löschprotokoll', 'loschprotokoll'),
  'werkbank.dateienpruefen': admin('archiv/', 'Alle Dateien prüfen', 'alle-dateien-prufen'),
  'werkbank.auswahlfilter': admin('mappentypen/', 'Auswahlfilter am Verweisfeld', 'auswahl-einschranken'),
  'werkbank.nummernkreise.nachtragen': admin('nummernkreise/', 'Nummern nachträglich vergeben', 'nummern-nachtraglich-vergeben'),
  'werkbank.aufkleber': admin('nummernkreise/', 'Aufkleber für Archivnummern', 'archivnummern-und-aufkleber'),
  'werkbank.region': admin('region/', 'Sprache und Region'),
  'werkbank.nutzung': admin('organisation/', 'Nutzung: privat oder beruflich', 'nutzung'),
  // Eigene Organisation (#995).
  'werkbank.organisation': admin('organisation/', 'Eigene Organisation'),
  // Anzeigen, wenn … (#1033) am Feld und am Abschnitt.
  'mappentyp.anzeigen': admin('mappentypen/', 'Anzeigen, wenn …', 'anzeigen-wenn'),
  'mappentyp.berechnet': admin('mappentypen/', 'Berechnete Felder', 'berechnete-felder'),
  'werkbank.sprachen': admin('sprachen/', 'Sprachen'),
  'werkbank.anmeldeschutz': admin('anmeldeschutz/', 'Anmeldeschutz'),
  // Anmeldeart (#2200: aus Mein Konto in die Werkbank; #2305: unter Einstellungen → Benutzer).
  'werkbank.anmeldeart': admin('benutzerprofile/', 'Anmeldeart', 'schutzart'),
  'werkbank.anbieter': admin('anmeldeschutz/', 'Anmeldung über einen Anbieter', 'anmeldung-uber-einen-anbieter-openid-connect'),
  'werkbank.zweifaktor': admin('anmeldeschutz/', 'Zwei-Faktor-Anmeldung', 'zwei-faktor-anmeldung'),
  // Passkeys (#811): vorschreiben, HTTPS und Adresse.
  'werkbank.passkeys': admin('anmeldeschutz/', 'Passkeys', 'passkeys'),
  'werkbank.wartung': admin('texterkennung/', 'Wartungsoperationen', 'wartungsoperationen'),
  'werkbank.wartung.volltext': admin('texterkennung/', 'Volltext neu erzeugen', 'volltext-neu-erzeugen'),
  'werkbank.wartung.absender': admin('texterkennung/', '„Von“ bereinigen', 'absender-bereinigen'),
  'werkbank.wartung.formate': admin('texterkennung/', 'Angaben, die nicht zum Format passen', 'angaben-die-nicht-zum-format-passen'),
  'werkbank.protokoll': admin('fehlersuche/', 'Protokoll', 'protokoll'),
  'werkbank.fehlermeldungen': admin('fehlersuche/', 'Meldungen', 'meldungen'),
  'werkbank.datenbank': admin('installation/', 'Lange Datenbankzugriffe', 'lange-datenbankzugriffe'),
  'werkbank.technik': admin('fehlersuche/', 'Technik', 'technik'),
  'werkbank.werkzeuge': admin('fehlersuche/', 'Eingebaute Werkzeuge', 'werkzeuge'),
  // #1449: Benutzer von Ablago und der Dokumentwerkzeuge, PUID/PGID.
  'werkbank.ohne-root': admin('aktualisieren/', 'Ohne Administratorrechte', 'ohne-root'),
  // Startseite „Ablago startet …“ (#802): im Fehlerfall zum Protokoll des Containers.
  'start.fehler': admin('fehlersuche/', 'Container-Logs', 'container-logs'),
  // Ältere Version auf neuerer Datenbank (#2590): Schritt für Schritt zurück.
  'start.zurueck': admin('aktualisieren/', 'Zurück auf die vorige Version', 'zurueck'),
  'werkbank.demodaten': admin('demodaten/', 'Demo-Daten'),
  'werkbank.sicherung': admin('sicherung/', 'Sicherung'),
  'werkbank.wiederherstellung': admin('wiederherstellen/', 'Wiederherstellen'),
  'werkbank.wartungsmodus': admin('wartungsmodus/', 'Wartungsmodus'),
  'wartungsmodus.sofort': admin('wartungsmodus/', 'Jetzt sofort sperren', 'jetzt-sofort-sperren'),
  'werkbank.speicherplatz': admin('speicherplatz/', 'Systemzustand'),
  // Grenzen und Warnungen (#1603): Schwellen, lange Datenbankzugriffe, Preise und Budget der KI.
  'werkbank.grenzen-warnungen': admin('grenzen/', 'Grenzen und Warnungen'),
  'werkbank.auslastung': admin('speicherplatz/', 'Auslastung', 'auslastung'),
  // Externe Dienste und KI-Kosten (#565).
  'werkbank.extern': admin('speicherplatz/', 'Externe Dienste', 'externe-dienste'),
  'werkbank.kikosten': admin('speicherplatz/', 'KI-Kosten und Budget', 'ki-kosten'),
  'werkbank.grenzen': admin('technik/', 'Viele gleichzeitige Anfragen', 'last'),
  'werkbank.erweiterungen': admin('suche/', 'Erweiterungen der Datenbank', 'erweiterungen-der-datenbank'),
  'werkbank.verkleinern': admin('speicherplatz/', 'Große PDFs verkleinern', 'grosse-pdfs-verkleinern'),
  'werkbank.erechnung': admin('e-rechnung/', 'E-Rechnung prüfen und anzeigen'),
  'werkbank.anbindung': admin('installation/', 'der Datenbank-Anbindung', 'datenbank-anbindung'),
  // Anmeldung mit SCRAM statt MD5 (#1612).
  'werkbank.scram': admin('installation/', 'der Anmeldung mit SCRAM', 'scram'),
  // Werkbank: Zwischenüberschriften langer Seiten
  'mappentyp.felder': admin('mappentypen/', 'Feldern', 'felder'),
  'mappentyp.register': admin('mappentypen/', 'Registern', 'register'),
  'mappentyp.trefferlisten': admin('mappentypen/', 'Trefferlisten', 'trefferlisten'),
  'mappentyp.ziehen': admin('mappentypen/', 'Ziehen statt klicken', 'ziehen-statt-klicken'),
  'sicht.trefferliste': admin('sichten/', 'der Trefferliste einer Ansicht', 'trefferliste'),
  'sicht.bedingungen': admin('sichten/', 'Bedingungen', 'bedingungen'),
  'sicht.berechtigungen': admin('sichten/', 'Berechtigungen an Ansichten', 'berechtigungen'),
  'benutzer.abwesenheit': admin('benutzer/', 'Abwesenheit', 'abwesenheit'),
  'benutzer.sperren': admin('benutzer/', 'Zugang sperren', 'zugang-sperren'),
  'verschluesselung.schluessel': admin('verschluesselung/', 'Schlüssel', 'schlussel-erzeugen'),
  'verschluesselung.wechseln': admin('verschluesselung/', 'Schlüssel wechseln', 'schlussel-wechseln'),
  'verschluesselung.arten': admin('verschluesselung/', 'Was verschlüsselt ist', 'was-verschlusselt-ist'),
  // Notfallblatt (#106) steht seit #993 nur unter Verschlüsselung.
  'verschluesselung.notfallblatt': admin('verschluesselung/', 'Notfallblatt', 'notfallblatt'),
  // Ablago lädt nicht oder bleibt schwarz (#1198): Startbild, „antwortet gerade nicht“, Leiste „beschäftigt“ – immer online.
  'notfall.laedt-nicht': admin('was-ist-passiert/', 'Ablago lädt nicht oder bleibt schwarz', 'laedt-nicht'),
  // Notfallkontakte (#812): beim Notfallblatt, für „Wen fragen?“.
  'verschluesselung.notfallkontakte': admin('verschluesselung/', 'Notfallkontakte', 'notfallkontakte'),
  'sicherung.zeitplan': admin('sicherung/', 'Zeitplan und Aufbewahrung', 'zeitplan-und-aufbewahrung'),
  'sicherung.speicher': admin('sicherung/', 'Speicherplatz', 'speicherplatz'),
  'sicherung.ort': admin('sicherung/', 'Speicherort', 'speicherort'),
  'werkbank.notfallzugang': admin('anmeldeschutz/', 'Notfallzugang', 'notfallzugang'),
  // #885: warum Ablago „nicht im Heimnetz“ meint.
  'werkbank.notfallzugang.oeffentlich': admin(
    'anmeldeschutz/',
    'Zu Hause über den öffentlichen Namen',
    'zu-hause-uber-den-offentlichen-namen',
  ),
  'werkbank.notfallzugang.proxy': admin('installation/', 'Was der Proxy Ablago mitteilt', 'was-der-proxy-dem-dms-mitteilt'),
  // #1355: Anfragen kommen mit der Gateway-Adresse des Docker-Netzes an.
  'werkbank.notfallzugang.gateway': admin('anmeldeschutz/', 'Heimnetz nicht bestimmbar', 'heimnetz-nicht-bestimmbar'),
  'sicherung.extern': admin('sicherung-ausser-haus/', 'Sicherung außer Haus'),
  'sicherung.probe': admin('wiederherstellen/', 'Probe-Wiederherstellung', 'probe-wiederherstellung'),
  // Ablage und Profil: Benutzerhandbuch
  'ablage.eingang': benutzer('eingang/', 'Zu erledigen und Aufgaben'),
  'ablage.start': benutzer('startseite/', 'Startseite'),
  'ablage.nachsehen': benutzer('nachsehen/', 'Zum Nachsehen'),
  'profil.laufwerk': benutzer('laufwerk/', 'Als Laufwerk einbinden'),
  'stempel.weitergeben': benutzer('versenden/', 'Weitergeben mit Stempel', 'weitergeben-mit-stempel'),
  'ablage.email': benutzer('versenden/', 'mehreren Mappen per E-Mail', 'mehrere-mappen-per-e-mail'),
  'ablage.erinnern': benutzer('eingang/', 'Erinnern', 'erinnern'),
  'mappentyp.erkennungstyp': admin('mappentypen/', 'Erkennung', 'erkennung'),
  'mappentyp.erkennung': admin('mappentypen/', 'Aus Dokument füllen', 'aus-dokument-fullen'),
  'mappentyp.wiederfinden': admin('mappentypen/', 'Zum Wiederfinden nutzen', 'zum-wiederfinden-nutzen'),
  // #1220: Mappen dieses Typs in der Suche oben und in „Frag deine Ablage“ – z. B. nicht bei reinen Auswahllisten.
  'mappentyp.in-suche': admin('mappentypen/', 'In der allgemeinen Suche zeigen', 'in-der-allgemeinen-suche-zeigen'),
  'mappentyp.teil': admin('mappentypen/', 'Ist Teil einer anderen Mappe', 'ist-teil-einer-anderen-mappe'),
  'mappentyp.frist': admin('mappentypen/', 'Erinnerungen an Datumsfeldern', 'fristen-erinnerungen-an-datumsfeldern'),
  'mappentyp.format': admin('mappentypen/', 'Formate und Datumsgrenzen', 'formate-und-datumsgrenzen'),
  'ablage.favoriten': benutzer('ablage/', 'Favoriten', 'favoriten'),
  'ablage.papierkorb': benutzer('ablage/', 'Papierkorb', 'papierkorb'),
  'mappe.mitVerknuepften': benutzer('mappen/', 'Mit verknüpften Mappen löschen', 'mit-verknupften-mappen-loschen'),
  'ablage.sicht': benutzer('ablage/', 'Ansichten und Listen', 'die-liste'),
  'ablage.erweitertesuche': benutzer('ablage/', 'Erweiterte Suche', 'erweiterte-suche'),
  'ablage.aehnlich': benutzer('dokumente/', 'ähnlichen Dokumenten', 'aehnliche-dokumente'),
  'ablage.fragen': benutzer('assistent/', '„Frag deine Ablage“', 'frag-deine-ablage'),
  'ablage.suchvolltext': benutzer('ablage/', 'Volltext in der erweiterten Suche', 'volltext-in-dokumenten-und-notizen'),
  'ablage.post': benutzer('post/', 'Post'),
  'post.zuordnen': benutzer('post/', 'Dokument übernehmen', 'zuordnen'),
  'post.leerseiten': benutzer('post/', 'Leerseiten', 'leerseiten'),
  'mappe.ausdokument': benutzer('mappen/', 'Aus Dokument ausfüllen', 'aus-dokument-ausfullen'),
  'post.erkennung': benutzer('post/', 'Vorschläge beim Zuordnen', 'vorschlage-beim-zuordnen'),
  'dokumente.sortieren': benutzer('dokumente/', 'Sortieren von Dokumenten', 'sortieren'),
  'dokumente.mehrere': benutzer('dokumente/', 'mehreren Dokumenten auf einmal', 'mehrere-auf-einmal'),
  'dokumente.anlagen': benutzer('dokumente/', 'Anlagen', 'anlagen'),
  'dokumente.mitnehmen': benutzer('dokumente/', 'Ansehen ohne Exportrecht', 'ohne-exportrecht'),
  'dokumente.versionen': benutzer('versionen/', 'Versionen verstehen'),
  'dokumente.seiten': benutzer('dokumente/', 'PDF bearbeiten', 'pdf-bearbeiten'),
  'dokumente.verkleinern': benutzer('dokumente/', 'PDF verkleinern', 'pdf-verkleinern'),
  'dokumente.schwaerzen': benutzer('dokumente/', 'Schwärzen', 'schwaerzen'),
  'versenden.verkleinert': benutzer('versenden/', 'Verkleinert weitergeben', 'verkleinert-weitergeben'),
  'dokumente.archivnummer': benutzer('dokumente/', 'Archivnummer', 'archivnummer'),
  'dokumente.sprachen': benutzer('dokumente/', 'Dokumente in mehreren Sprachen', 'mehrere-sprachen'),
  'dokumente.archivfassung': benutzer('dokumente/', 'Archivfassung (PDF/A)', 'archivfassung-pdfa'),
  'dokumente.entsperren': benutzer('dokumente/', 'Passwortgeschützte PDFs', 'passwortgeschuetzte-pdfs'),
  'dokumente.erechnung': benutzer('dokumente/', 'E-Rechnungen prüfen und lesbar anzeigen', 'e-rechnung-pruefen'),
  'profil.rechte': benutzer('profil/', 'deinen Berechtigungen', 'meine-rechte'),
  'profil.abwesenheit': benutzer('profil/', 'Abwesenheit', 'abwesenheit'),
  'profil.sprache': benutzer('profil/', 'Sprache', 'sprache'),
  'profil.uebersetzen': benutzer('profil/', 'Übersetzung anzeigen', 'ubersetzung-anzeigen'),
  'mappen.uebersetzen': benutzer('mappen/', 'Inhalte übersetzen', 'inhalte-ubersetzen'),
  'profil.export': benutzer('profil/', 'Meine Daten exportieren', 'meine-daten-exportieren'),
  'profil.zweifaktor': benutzer('profil/', 'Zwei-Faktor-Anmeldung', 'zwei-faktor-anmeldung'),
  'profil.passkeys': benutzer('profil/', 'Passkeys', 'passkeys'),
  'profil.anmeldung': benutzer('profil/', 'Wie du dich anmeldest', 'anmeldung'),
  'profil.dokumentpasswoerter': benutzer('profil/', 'Passwörter für Dokumente', 'passwoerter-fuer-dokumente'),
  'profil.benachrichtigungen': benutzer('profil/', 'Benachrichtigungen', 'benachrichtigungen'),
  'profil.favoriten': benutzer('ablage/', 'Favoriten als Abo', 'favoriten-als-abo'),
} as const satisfies Record<string, Hilfeziel>;
export type Hilfeort = keyof typeof HILFE;

/**
 * Online gibt es nur noch „aktuell“ (#846). Ältere Fassungen bringt jede Installation unter /hilfe/ mit.
 */
export const HANDBUCH_ONLINE_ORDNER = 'aktuell';

/**
 * Sprachen der Handbücher (#730). Deutsch liegt direkt unter /hilfe/<handbuch>/, jede weitere Sprache
 * mit denselben Seiten und Ankern unter /hilfe/<handbuch>/<sprache>/ (online …/<handbuch>/aktuell/<sprache>/).
 */
export const HANDBUCH_SPRACHEN = ['de', 'en'] as const;
export type Handbuchsprache = (typeof HANDBUCH_SPRACHEN)[number];

/**
 * Handbuchsprache zu einer Sprache der Oberfläche: „en“ und „en-GB“ → Englisch; eine Sprache ohne eigenes
 * Handbuch → Deutsch. Ohne Angabe gilt die Sprache der Oberfläche bzw. des Servers (`setzeSprache`, #729).
 */
export function handbuchsprache(sprache?: string | null): Handbuchsprache {
  const kurz = (sprache ?? oberflaechensprache()).toLowerCase().split(/[-_]/)[0];
  return (HANDBUCH_SPRACHEN as readonly string[]).includes(kurz) ? (kurz as Handbuchsprache) : 'de';
}

/** „“ für Deutsch, sonst „en/“ – der Unterordner der Sprache in jedem Handbuch. */
export function sprachordner(sprache?: string | null): string {
  const s = handbuchsprache(sprache);
  return s === 'de' ? '' : `${s}/`;
}

/**
 * Handbuch im DMS selbst (#219): Das Image bringt die Handbücher seiner Version mit, ohne Internet
 * lesbar unter /hilfe/. Ohne gebaute Handbücher (Entwicklung) leitet der Server auf die Online-Fassung um.
 * `sprache` (#730): ohne Angabe die Sprache der Oberfläche.
 */
export function handbuchUrl(handbuch: Handbuch, _version: string | null | undefined, seite = '', sprache?: string | null): string {
  return `/hilfe/${handbuch}/${sprachordner(sprache)}${seite}`;
}

/**
 * Suchverzeichnis des mitgelieferten Handbuchs (#1219): von mkdocs gebaut, liegt mit dem Handbuch unter /hilfe/. Der
 * Assistent sucht darin, ohne Netz nach draußen; ohne gebaute Handbücher (Entwicklung) gibt es die Datei nicht.
 */
export function handbuchSuchverzeichnisUrl(handbuch: Handbuch, sprache?: string | null): string {
  return `/hilfe/${handbuch}/${sprachordner(sprache)}search/search_index.json`;
}

/** Dieselbe Seite online, immer in der aktuellen Fassung (#846), in der Sprache der Person (#730). */
export function handbuchOnlineUrl(handbuch: Handbuch, seite = '', sprache?: string | null): string {
  return `${HANDBUCH_BASIS}/${handbuch}/${HANDBUCH_ONLINE_ORDNER}/${sprachordner(sprache)}${seite}`;
}

/**
 * Hilfe im Einrichtungsassistenten (#278): immer das Online-Handbuch der aktuellen Version –
 * ob ein lokales Handbuch erreichbar ist, steht dort noch nicht fest.
 */
export function hilfeOnlineUrl(ziel: Hilfeziel, sprache?: string | null): string {
  return `${handbuchOnlineUrl(ziel.handbuch, ziel.seite, sprache)}${ziel.anker ? `#${ziel.anker}` : ''}`;
}
/** Anleitungen je Plattform: „Wie komme ich an ein DMS?“ (Deutsch; in der Sprache der Person: installierenUrl). */
export const INSTALLIEREN_URL = `${HANDBUCH_BASIS}/installieren/${HANDBUCH_ONLINE_ORDNER}/`;
export function installierenUrl(sprache?: string | null): string {
  return `${INSTALLIEREN_URL}${sprachordner(sprache)}`;
}
/** Startseite aller Handbücher (help.ablago.app bzw. help.ablago.app/en/). */
export function handbuchStartUrl(sprache?: string | null): string {
  return `${HANDBUCH_BASIS}/${sprachordner(sprache)}`;
}

export function hilfeUrl(ziel: Hilfeziel, version: string | null | undefined, sprache?: string | null): string {
  return `${handbuchUrl(ziel.handbuch, version, ziel.seite, sprache)}${ziel.anker ? `#${ziel.anker}` : ''}`;
}

export const HANDBUCH_NAME: Record<Handbuch, string> = {
  admin: 'Administratorhandbuch',
  benutzer: 'Benutzerhandbuch',
  entwickler: 'Entwicklerhandbuch',
};
