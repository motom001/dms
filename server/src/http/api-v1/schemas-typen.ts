/** OpenAPI-Schemas (#1278, vorher in `http/api-v1.ts`), Teil Typen. */
import type { Schema } from './typen';
import { SCHLUESSEL, TYP_KENNUNG } from '../../../../shared/src/kennungen';
import { FELDTYPEN, ZIELTYPEN_MAX, REGISTERARTEN, ABSCHNITT_TITEL_MAX, HISTORIENGRUPPEN } from '../../../../shared/src/model';
import { FELDART_BESCHREIBUNG, uuid, beschriftungen, ref, liste, zeit } from './schema-hilfen';
import { ERKENNUNGSARTEN } from '../../../../shared/src/erkennung';
import { ERKENNUNGSWOERTER_MAX, ERKENNUNGSWORT_MAX, ERKENNUNGSWORT_MIN } from '../../grundlagen/grenzen';
import { FELDFORMATE } from '../../../../shared/src/feldformate';
import { VORLAGE_MAX } from '../../../../shared/src/zusammengesetzt';
import { DATUM_GENAUIGKEITEN, MONATSTAGE } from '../../../../shared/src/monatsdatum';
import { ANZEIGE_BEDINGUNGEN_MAX } from '../../../../shared/src/anzeige';
import { MERKMALE } from '../../../../shared/src/merkmale';
import { AUSDATUM_FELDER_MAX } from '../../../../shared/src/ausdatum';

/** Fehler, Prüfergebnis, Felder, Register, Mappentypen und ihre Fassungen. */
export const SCHEMAS_TYPEN: Record<string, Schema> = {
  Fehler: {
    type: 'object',
    required: ['fehler'],
    properties: {
      fehler: { type: 'string', description: 'Meldung auf Deutsch' },
      details: { description: 'Je nach Fehler, z. B. Prüfergebnis bei 422' },
    },
  },
  Pruefergebnis: {
    type: 'object',
    properties: {
      allgemein: { type: 'array', items: { type: 'string' } },
      felder: {
        type: 'object',
        additionalProperties: { type: 'array', items: { type: 'string' } },
        description: 'Meldungen je Feldschlüssel',
      },
    },
  },
  Feld: {
    type: 'object',
    required: ['key', 'label', 'typ'],
    properties: {
      key: { type: 'string', pattern: SCHLUESSEL.source },
      label: { type: 'string' },
      typ: { type: 'string', enum: Object.keys(FELDTYPEN), description: FELDART_BESCHREIBUNG },
      pflicht: { type: 'boolean', description: 'Nie bei typ=tabelle und typ=zusammengesetzt' },
      eindeutig: {
        type: 'boolean',
        description:
          'Bei typ=text, zahl und zusammengesetzt (#1050: die Kombination; bei Doppelung 422 mit der Meldung am ersten beteiligten Feld)',
      },
      hilfe: { type: 'string' },
      minLen: { type: 'integer' },
      maxLen: { type: 'integer' },
      min: {
        oneOf: [{ type: 'number' }, { type: 'string' }],
        description: 'Zahl, Betrag und Prozent: Zahl. Datum (#535): „heute“ oder JJJJ-MM-TT – frühestes erlaubtes Datum',
      },
      max: {
        oneOf: [{ type: 'number' }, { type: 'string' }],
        description:
          'Zahl, Betrag und Prozent: Zahl. Datum (#535): „heute“ oder JJJJ-MM-TT – spätestes erlaubtes Datum, z. B. heute für einen Geburtstag',
      },
      nachkomma: { type: 'integer', description: 'Zahl und Prozent: höchstens so viele Nachkommastellen' },
      negativ: {
        type: 'boolean',
        description: 'Nur bei typ=betrag (#1035): negative Beträge erlaubt (Gutschrift, Erstattung). Fehlt = nein – dann gilt ≥ 0.',
      },
      genauigkeit: {
        type: 'string',
        enum: [...DATUM_GENAUIGKEITEN],
        description:
          'Nur bei typ=datum (#1722, ab 0.336.0): monat – nur Monat und Jahr („nächste HU 04/2028“); jahr (#1715, ab 0.355.0) – nur das Jahr („geeicht bis 2031“). Der Wert ist immer ein Datum (JJJJ-MM-TT) – der Monats- bzw. Jahresletzte (2028-04-30, 2031-12-31), mit monatstag erster der Erste; beim Schreiben gilt auch JJJJ-MM, JJJJ (bei jahr) oder ein Tag darin. Fehlt = tag (wie bisher).',
      },
      monatstag: {
        type: 'string',
        enum: [...MONATSTAGE],
        description:
          'Nur bei typ=datum mit genauigkeit monat oder jahr (#1715, ab 0.355.0): welcher Tag gespeichert wird – letzter (Fälligkeit, „HU fällig“) oder erster (Abrechnungsmonat). Fehlt = letzter.',
      },
      standard: {
        oneOf: [{ type: 'string' }, { type: 'boolean' }],
        nullable: true,
        description: 'Standardwert für neue Mappen. Zeitraum (#1035) als P3M oder „3 Monate“ (gespeichert P3M), Prozent als Zahl („19“).',
      },
      muster: { type: 'string' },
      optionen: {
        type: 'array',
        items: { type: 'string' },
        description:
          'Bei typ=auswahl: die festen Werte (#728). In der Mappe steht immer der feste Wert – auch über die API lesen und schreiben; die Beschriftung je Sprache steht in beschriftungen.<sprache>.optionen.',
      },
      system: {
        type: 'boolean',
        readOnly: true,
        description: 'Systemfeld eines Systemmappentyps: nicht entfernbar, nur Bezeichnung und Hilfetext änderbar',
      },
      mehrfach: { type: 'boolean' },
      zielTypen: {
        type: 'array',
        maxItems: ZIELTYPEN_MAX,
        items: { type: 'string' },
        description:
          'Bei typ=referenz (#1036): Ids der Ziel-Mappentypen – einer oder mehrere; ["*"] = jede Mappe (nur Systemfelder). Beim Speichern prüft Ablago, dass jede verwiesene Mappe einen dieser Typen hat. Leer nur, wenn zielOptional etwas nennt.',
      },
      zielTyp: {
        ...uuid,
        deprecated: true,
        description:
          'Veraltet (#1036), statt dessen zielTypen. Beim Lesen bei genau einem Zieltyp (oder "*") gesetzt, bei mehreren nicht; beim Schreiben gilt es nur ohne zielTypen.',
      },
      gleicherTyp: {
        type: 'boolean',
        description:
          'Bei typ=referenz mit mehrfach (#1036): alle gewählten Mappen vom selben Mappentyp – ist die erste ein Fahrzeug, dürfen die weiteren nur Fahrzeuge sein. Prüft Ablago beim Speichern.',
      },
      zielOptional: {
        type: 'array',
        maxItems: ZIELTYPEN_MAX,
        items: { type: 'string', pattern: TYP_KENNUNG.source },
        description:
          'Bei typ=referenz (#1036, aus Paketen): Kennungen paket:schluessel von Zieltypen anderer Pakete, von denen das Paket nicht abhängt. Sobald es einen davon gibt, steht seine Id in zielTypen.',
      },
      verweisart: { type: 'string', enum: ['zugehoerigkeit', 'bezug'] },
      waehrung: { type: 'string' },
      folgtAus: {
        type: 'object',
        nullable: true,
        required: ['feld', 'zielFeld'],
        description:
          'Bei typ=referenz (#886): Das Feld folgt aus einem anderen Verweisfeld dieser Mappe (feld, nur eine Mappe) über ein Verweisfeld der Mappe, auf die es zeigt (zielFeld, nur eine Mappe, auf denselben Zieltyp). Beispiel Person: organisation folgt aus niederlassung → organisation. Beim Anlegen und Ändern füllt Ablago ein leeres Feld, wenn die Quelle neu gesetzt oder geändert wird und die Anfrage das Feld nicht selbst nennt (auch nicht als null) – nur mit Mappen, die der Schlüssel lesen darf; ein vorhandener Wert wird nie überschrieben. Keine Kreise.',
        properties: { feld: { type: 'string' }, zielFeld: { type: 'string' } },
      },
      ausDatum: {
        type: 'object',
        nullable: true,
        required: ['datumFeld', 'zielFeld'],
        description:
          'Bei typ=referenz mit genau einem Zieltyp (#1648): aus einem Datumsfeld dieser Mappe ableiten – z. B. Steuerjahr aus „Bis“. datumFeld: Datumsfeld dieser Mappe oder eine Liste von bis zu fünf (#1730, es zählt das erste gefüllte, z. B. [bezahlt_am, datum]); zielFeld: Feld des Zieltyps mit dem Jahr (Text oder Zahl wie „2012“, oder ein Datum im selben Jahr). Nur ein Vorschlag in der Oberfläche und bei „Aus Dokument ausfüllen“: genau eine passende Mappe wird vorgeschlagen, sonst „… anlegen“ angeboten. Speichern füllt nichts von selbst.',
        properties: {
          datumFeld: {
            oneOf: [{ type: 'string' }, { type: 'array', minItems: 1, maxItems: AUSDATUM_FELDER_MAX, items: { type: 'string' } }],
          },
          zielFeld: { type: 'string' },
        },
      },
      auswahlReihenfolge: {
        type: 'object',
        nullable: true,
        required: ['feld'],
        description:
          'Bei typ=referenz (#1671): Reihenfolge der Auswahl in der Oberfläche – feld: ein Feld des Zieltyps, nach dem sich sortieren lässt (nur bei genau einem Zieltyp), oder _titel, _erstellt, _geaendert; absteigend: true für absteigend. Fehlt = Titel aufsteigend in natürlicher Reihenfolge (Zahlen als Zahlen). Beispiel Steuerjahr: { feld: jahr, absteigend: true }.',
        properties: { feld: { type: 'string' }, absteigend: { type: 'boolean' } },
      },
      vorbelegen: {
        type: 'array',
        maxItems: 50,
        description:
          'Bei typ=referenz (#1037): „beim Auswählen übernehmen“ – Paare von (Feld der Mappe, auf die verwiesen wird) → nach (Feld dieser Mappe), z. B. kuendigungsfrist → kuendigungsfrist. Wählt man eine Mappe, schlägt die Oberfläche deren Werte in leeren Feldern vor (sichtbar, änderbar, nie überschrieben); „Aus Dokument ausfüllen“ liefert sie als Vorschläge mit aus. Gleiche Feldart nötig (Text auch in Langtext, Mehrfachwerte nur in Mehrfachfelder, Auswahlwerte und Verweisziele enthalten); nie aus oder in Passwortfelder, nie in berechnete Felder; nur Werte, die der Schlüssel lesen darf. Mehrere Zieltypen: gilt für jeden, der das Feld von hat. Speichern füllt nichts von selbst.',
        items: { type: 'object', required: ['von', 'nach'], properties: { von: { type: 'string' }, nach: { type: 'string' } } },
      },
      uebernehmen: {
        type: 'object',
        description:
          'Bei typ=referenz mit genau einem Zieltyp (#1717): Vorschläge in die verknüpfte Mappe. felder: Feld dieser Mappe → Feld des Ziels (gleiche Feldart wie bei vorbelegen); pruefen: Feld dieser Mappe → Feld des Ziels, nur zum Warnen (z. B. FIN); datum: Datumsfeld dieser Mappe – gibt es eine andere Mappe dieses Typs mit neuerem Datum, die auf dasselbe Ziel zeigt, schlägt Ablago nichts vor. Kurzform: nur die Paare der Felder. Die Oberfläche zeigt die Änderungen am Ziel beim Speichern zum Anhaken (leere Zielfelder angehakt, andere nicht); nie still überschrieben. Vorschau: POST /api/mappen/uebernahme.',
        properties: {
          felder: { type: 'object', additionalProperties: { type: 'string' } },
          pruefen: { type: 'object', additionalProperties: { type: 'string' } },
          datum: { type: 'string' },
        },
      },
      abgleich: {
        type: 'object',
        required: ['verweis', 'felder'],
        description:
          'Bei typ=auswahl (#1717): Abgleich „steht im Dokument“. Beim Ausfüllen aus dem Dokument sucht Ablago die Werte der Felder felder der Mappe, auf die das Verweisfeld verweis (ein Zieltyp) zeigt, im Text – ohne Leerzeichen, *, Punkte, / und Bindestriche, Groß- und Kleinschreibung egal, Werte ab 4 Zeichen. Vorschlag: werte[0] (gefunden, sicher), werte[1] (nicht gefunden – selbst prüfen) oder werte[2] (nicht geprüft: keine Mappe, keine Werte). werte fehlt = die ersten drei Optionen. Nur Werte, die die Person lesen darf.',
        properties: {
          verweis: { type: 'string' },
          felder: { type: 'array', minItems: 1, maxItems: 5, items: { type: 'string' } },
          werte: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string' } },
        },
      },
      erkennung: {
        type: 'object',
        nullable: true,
        description:
          'Aus Dokument füllen (#336, #391; bis #938 „Für die Erkennung nutzen“); vorhanden = an. Nur bei Text, Langtext, Zahl, Betrag, Datum, Auswahl, Verweis, Zeitraum und Prozent. art: was im Feld steht (fehlt = aus Feldart und Bezeichnung), hinweis: Erkennungshinweis, z. B. „Muster 100-####“ (# = Ziffer). art=code (#1723, Text und Langtext): der Inhalt eines QR-Codes oder Barcodes, den ein Paket mit dms:codes auf dem Dokument gelesen hat – nie aus dem Text.',
        properties: {
          art: { type: 'string', enum: Object.keys(ERKENNUNGSARTEN) },
          hinweis: { type: 'string', maxLength: 300 },
          endeVon: {
            type: 'string',
            description:
              'Nur am Datumsfeld für das Ende eines Zeitraums (#1646): Kennung des Datumsfelds für den Beginn. Steht im Dokument ein Zeitraum („vom 01.07.2012 – 31.07.2012“), bekommt der Beginn das erste und dieses Feld das zweite Datum. Fehlt = aus Kennung und Bezeichnung (Beginn/Ende, Von/Bis, Mietbeginn/Mietende …).',
          },
          muster: {
            type: 'string',
            maxLength: 200,
            description:
              'Nur mit art=code (#1723): regulärer Ausdruck, der auf den ganzen Inhalt passen muss, z. B. „https://www\\.kba-online\\.de/dub/#/zugriffsdaten/.+“ – mit denselben Grenzen wie das Prüfmuster an Textfeldern (höchstens 200 Zeichen, keine verschachtelten Wiederholungen, Inhalte bis 1000 Zeichen). Passen mehrere Codes, gewinnt der auf der früheren Seite; passt keiner, bleibt das Feld leer. Fehlt = jeder Code.',
          },
          codeart: {
            type: 'string',
            pattern: '^[a-z0-9]{1,20}$',
            description:
              'Nur mit art=code (#1723): Art des Codes als kurzer Bezeichner, z. B. qr, ean13, itf, aztec – so, wie das Paket, das Codes liest, sie nennt. Fehlt = jede.',
          },
          fundort: {
            type: 'string',
            enum: ['kopf', 'ende', 'erste', 'ueberall'],
            description:
              'Wo die Angabe auf dem Papier steht (#1716): kopf = Seite 1 oben, ende = letzte Seite unten, erste = Seite 1, ueberall = ohne Vorzug. Eine Rangfolge, kein Filter: entscheidet zwischen sonst gleich guten Treffern; Treffer in der Fußzeile oder unter „Erläuterungen“ zählen weniger (außer bei ueberall). Fehlt = je Art: Datum und Nummer kopf, Betrag ende, Auswahl erste.',
          },
          ueberschrift: {
            type: 'boolean',
            description:
              'Nur bei Auswahl (#1901): Eine Option zählt nur, wenn eins ihrer Erkennungswörter (woerter.jeOption, nicht ihr Name) als Überschrift auf der ersten Seite steht – am Zeilenanfang oder nach „Betreff:“. Für Angaben wie die Mahnstufe („1. Mahnung“), deren Wörter im Fließtext anderes meinen.',
          },
          standard: {
            type: 'object',
            description:
              'Nur bei Verweisen (#1903): Bleibt das Feld sonst leer, schlägt Ablago die Mappe des Zieltyps vor, an der das Ja/Nein-Feld feld gesetzt ist (z. B. „Standard für Überweisungen“ am Konto) – unsicher. Gilt eine solche Mappe für den Empfänger (Person des Haushalts im Anschriftfeld; über ihre Verweise auf Personen), deren – bei mehreren die mit den wenigsten Personen –, sonst die des Haushalts. Je Personenkreis ein Standard: Setzen an einer Mappe nimmt es den anderen mit denselben Personen. wenn: nur, wenn das Feld wenn.feld dieses Typs den Wert wenn.wert hat oder bekommt.',
            properties: {
              feld: { type: 'string' },
              wenn: { type: 'object', properties: { feld: { type: 'string' }, wert: { type: 'string' } } },
            },
          },
          kennung: {
            oneOf: [
              { type: 'string', maxLength: 12 },
              { type: 'array', maxItems: 5, items: { type: 'string', maxLength: 12 } },
            ],
            description:
              'Amtliche Feldkennung (#1717), z. B. „B“, „2.1“, „P.2/P.4“ auf der Zulassungsbescheinigung oder „0.2“ beim CoC: Der Wert steht rechts neben oder unter ihr (Text in Zeilen mit Spalten, wie die Textebene ihn liefert). Mehrere = Alternativen (ältere und neuere Nummerierung). Steht die Kennung im Text, gilt ihr Kästchen – auch leer; sonst die übliche Erkennung. Nur, wenn der Mappentyp feststeht. Nicht an Verweisfeldern. Gelesen wird zurück als Liste.',
          },
          teil: {
            type: 'integer',
            minimum: 1,
            maximum: 9,
            description:
              'Nur mit kennung (#1717): Teil eines zusammengesetzten Werts, ab 1 – getrennt an „/“, sonst an Leerzeichen. „85/6000“ bei P.2/P.4: 1 = kW, 2 = Drehzahl; „KCA00012 4“ bei 2.2: 1 ohne Prüfziffer.',
          },
          woerter: {
            type: 'object',
            description:
              'Erkennungswörter (#1714), ein Eintrag für Werte und Optionen. vor: Wörter, hinter denen der Wert in derselben Zeile steht („(4)“, „km-Stand“, „Kd.-Nr.“) – nicht an Verweisfeldern; mehrere hintereinander zählen wie eines. Der Wert muss zur Feldart passen: eine Zahl mit fremder Einheit („8867 Betriebsstunden“ im Feld Kilometerstand), ein Platzhalter („–“) oder ein Monat ohne Tag („April 2028“) lassen das Feld leer, statt einen Wert von anderswo zu nehmen. jeOption: nur bei Auswahl, je fester Option weitere Wörter, an denen sie erkannt wird; Optionen, die das Feld nicht hat, fallen weg. Gesetzt wird immer der feste Wert. Je Liste höchstens ' +
              `${ERKENNUNGSWOERTER_MAX} Wörter mit ${ERKENNUNGSWORT_MIN} bis ${ERKENNUNGSWORT_MAX} Zeichen; kürzere und längere fallen weg, ebenso Doppelte (Groß- und Kleinschreibung egal).`,
            properties: {
              vor: {
                type: 'array',
                maxItems: ERKENNUNGSWOERTER_MAX,
                items: { type: 'string', minLength: ERKENNUNGSWORT_MIN, maxLength: ERKENNUNGSWORT_MAX },
              },
              jeOption: {
                type: 'object',
                description: 'Fester Wert der Option → Wörter, z. B. { "ohne Mängel": ["ohne festgestellte Mängel", "keine Mängel"] }',
                additionalProperties: {
                  type: 'array',
                  maxItems: ERKENNUNGSWOERTER_MAX,
                  items: { type: 'string', minLength: ERKENNUNGSWORT_MIN, maxLength: ERKENNUNGSWORT_MAX },
                },
              },
            },
          },
        },
      },
      wiederfinden: {
        type: 'boolean',
        description:
          'Zum Wiederfinden nutzen (#938): Über diesen Wert findet Ablago vorhandene Mappen in Dokumenten wieder (z. B. Kundennummer, Vertragsnummer, Rechnungsnummer, Kennzeichen) – für Vorschläge mit Belegen und die Warnung vor Doppelten. Unabhängig von eindeutig. Nur bei Text, Zahl und Verweis; ohne die Angabe bleibt beim Speichern der bisherige Wert.',
      },
      format: {
        type: 'string',
        nullable: true,
        enum: [...FELDFORMATE],
        description: 'Nur bei typ=text (#535): Format der Angabe. Neue und geänderte Werte müssen passen, gespeicherte bleiben gültig.',
      },
      landFeld: {
        type: 'string',
        nullable: true,
        description:
          'Bei format=plz (#535): Kennung des Felds mit dem Land. Steht dort Deutschland (oder nichts), hat die PLZ genau 5 Ziffern.',
      },
      ausgeblendet: {
        type: 'boolean',
        description:
          'Ausgeblendet (#655): nicht im Formular und in der Mappenansicht der Oberfläche, nicht zur Auswahl für neue Spalten und Bedingungen. Werte bleiben gespeichert und sind über die API les- und schreibbar. Nie Pflicht (beim Ausblenden hebt Ablago Pflicht auf), nie an Systemfeldern. Liegt das Feld auf einem ausgeblendeten Register, gilt es ebenso als ausgeblendet. Ohne die Angabe bleibt beim Speichern der bisherige Wert.',
      },
      beschriftungen: beschriftungen({
        label: { type: 'string' },
        hilfe: { type: 'string' },
        optionen: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'Fester Wert → Beschriftung; auch für de (sonst gilt der feste Wert)',
        },
      }),
      anzeigen: ref('Anzeigeregel'),
      abweichungen: {
        type: 'array',
        maxItems: 10,
        description:
          'Je nach Mappe anders (#2655): Trifft wenn zu, zeigt das Formular einen anderen Namen (label) oder Hilfetext (hilfe), das Feld an Platz oben (1 zuerst) am Anfang des ersten Feldregisters, als Pflicht oder nicht (verbergen). Treffen mehrere zu, gilt je Angabe die erste. Schlüssel und Wert bleiben; Listen, Suche und Export nennen das Feld mit label des Felds. Die Pflicht gilt auch beim Speichern über die Schnittstelle.',
        items: {
          type: 'object',
          required: ['wenn'],
          properties: {
            wenn: ref('Anzeigeregel'),
            label: { type: 'string' },
            hilfe: { type: 'string' },
            oben: { type: 'integer', minimum: 1, maximum: 9 },
            pflicht: { type: 'boolean' },
            verbergen: { type: 'boolean' },
            beschriftungen: beschriftungen({ label: { type: 'string' }, hilfe: { type: 'string' } }),
          },
        },
      },
      quelle: {
        type: 'object',
        required: ['typId', 'feldKey'],
        description:
          'Nur bei typ=tabelle (#1030): Die Tabelle zeigt die Mappen vom Typ typId, die über das Verweisfeld feldKey hierher verweisen, mit den Spalten der Trefferliste trefferliste des anderen Typs (fehlt = Standard; Passwortfelder nie). neu beschriftet „+ Neu“ unter der Tabelle (höchstens 40 Zeichen, sonst „+ <Typname>“; andere Sprachen unter beschriftungen.<sprache>.neu). Eine Tabelle hat keinen eigenen Wert: nicht in werte, nicht im Export, nicht in Bedingungen, Spalten oder der Titel-Vorlage; nie Pflicht. Ihre Zeilen liefert GET /mappen/{id}/tabelle/{feld}.',
        properties: { typId: uuid, feldKey: { type: 'string' }, trefferliste: { type: 'string' }, neu: { type: 'string', maxLength: 40 } },
      },
      gegenseite: {
        type: 'string',
        description:
          'Bei typ=referenz (#2654): Schlüssel des Verweisfelds mit der anderen Partei – am Aussteller steht hier der Empfänger. Höchstens an einem Feld je Mappentyp. Damit gibt es in titelVorlage den Platzhalter {gegenseite} und in Trefferlisten die Spalte _gegenseite: der Aussteller, wenn er nicht zu uns gehört, sonst der Empfänger (leer ohne Empfänger; gehören beide zu uns, der Aussteller). Zu uns gehören eigene Organisationen (bei beruflicher Nutzung) und Personen mit einem Konto.',
      },
      merkmal: {
        type: 'string',
        enum: ['eigeneOrganisation'],
        description:
          'Nur am Ja/Nein-Feld (#995): ja heißt, die Mappe ist eine eigene Organisation. Kommt aus dem Paket (Basis); beim Ändern des Mappentyps bleibt es, wie es ist.',
      },
      schreibschutz: {
        type: 'string',
        enum: ['verwaltung'],
        description:
          'Geschütztes Feld (#995): ändern nur im Verwaltungsmodus mit dem Bereich „Eigene Organisation“ oder mit einer dort freigegebenen Rolle, sonst 403. Kommt aus dem Paket; beim Ändern des Mappentyps bleibt es, wie es ist.',
      },
      vorlage: {
        type: 'string',
        maxLength: VORLAGE_MAX,
        example: '{von} · {rechnungsnummer}',
        description:
          'Nur bei typ=zusammengesetzt (#1050): Platzhalter und Filter wie titelVorlage, aus Feldern dieses Typs der Arten text, zahl, betrag, prozent, datum, zeitraum, janein, auswahl und referenz (ohne Nummernkreis). Ablago setzt den Wert beim Speichern: gespeichert wird ein Schlüssel ohne Sprache (Datum JJJJ-MM-TT, Zahlen mit Punkt, Auswahl als fester Wert, Verweise als Mappen-Id – nie ein Titel). Wird die Vorlage geändert, rechnet Ablago alle Mappen neu.',
      },
      berechnetVon: {
        type: 'string',
        nullable: true,
        description:
          'Berechnet (#1034): Id des Pakets, dessen Code den Wert schreibt (im Paketformat berechnet: true). In der Oberfläche nur lesbar; andere Schreiber bekommen 400. Setzen kann es nur die Paketverwaltung; null beim Ändern des Mappentyps gibt das Feld wieder frei („Feld wieder freigeben“, Werkbank).',
      },
    },
  },
  Anzeigeregel: {
    type: 'object',
    required: ['modus', 'bedingungen'],
    description:
      'Anzeigen, wenn … (#1033) an Feld oder Abschnitt: Das Formular der Oberfläche zeigt es nur, wenn die Regel zutrifft (Apps sollten es genauso halten). Nur Ordnung, kein Schutz – Werte bleiben gespeichert und sind über die API les- und schreibbar; Pflicht ist ein Feld nur, solange es zu sehen ist (der Server wertet dafür genauso aus wie die Oberfläche). Ein ausgeblendeter Abschnitt blendet alle Felder bis zum nächsten Abschnitt aus. Bedingungen mit Problem (Feld entfernt) zählen nicht; ohne gültige Bedingung ist alles zu sehen. Nie an Systemfeldern. Ohne die Angabe bleibt beim Speichern die bisherige Regel; null bzw. ohne Bedingung entfernt sie.',
    properties: {
      modus: { type: 'string', enum: ['alle', 'eine'], description: 'alle: jede Bedingung trifft zu; eine: mindestens eine' },
      bedingungen: {
        type: 'array',
        maxItems: ANZEIGE_BEDINGUNGEN_MAX,
        items: {
          type: 'object',
          required: ['art'],
          properties: {
            art: {
              type: 'string',
              enum: ['merkmal', 'feld', 'verweistyp', 'eigeneOrganisation'],
              description:
                'merkmal: Merkmal der Ablage (#1032); feld: Feldwert der Mappe wie eine Feldbedingung der Ansichten (nur feste Werte oder heute; „zeigt auf“ mit Mappen-Ids = Verweis zeigt auf eine bestimmte Mappe); verweistyp: ein Verweisfeld zeigt auf eine Mappe des Mappentyps typ; eigeneOrganisation (#995): ein Verweisfeld zeigt auf eine eigene Organisation',
            },
            nicht: { type: 'boolean', description: 'umgekehrt' },
            merkmal: { type: 'string', enum: [...MERKMALE] },
            bedingung: { type: 'object', description: 'Bei art=feld: { art: "feld", feld, op, wert?, bis? } wie in Ansichten' },
            feld: { type: 'string', description: 'Bei art=verweistyp und art=eigeneOrganisation: Kennung des Verweisfelds' },
            typ: { ...uuid, description: 'Bei art=verweistyp: Id des Mappentyps' },
          },
        },
      },
    },
  },
  Merkmale: {
    type: 'object',
    required: [...MERKMALE],
    description:
      'Merkmale der Ablage (#1032) – bewusst nur eines. beruflich: Die Ablage wird auch beruflich genutzt (Vorgabe nein). Nutzbar in Anzeige-Bedingungen und in Bedingungen von Rechten, Ansichten und Automatisierungen. Einstellen in Werkbank → Ablage aufbauen → Nutzung (nur Gesamte Verwaltung).',
    properties: { beruflich: { type: 'boolean' } },
  },
  Register: {
    type: 'object',
    required: ['key', 'name', 'art'],
    properties: {
      key: { type: 'string' },
      name: { type: 'string' },
      art: { type: 'string', enum: Object.keys(REGISTERARTEN) },
      beschriftungen: beschriftungen({ name: { type: 'string' } }),
      felder: { type: 'array', items: { type: 'string' } },
      abschnitte: {
        type: 'array',
        description:
          'Feldregister (#890): Abschnitte zwischen den Feldern – nur Darstellung, die Feldliste bleibt. Ab dem Feld vor beginnt eine neue Zeile; mit titel zeigt die Mappe eine Überschrift (Apps: gruppierte Liste), mit eingeklappt ist der Abschnitt beim Öffnen zu (Vorgabe; jede Person kann es sich anders merken). Ohne titel nur ein Umbruch (in schmaler Ansicht ohne Wirkung). Je Feld höchstens einer; Abschnitte vor Feldern anderer Register fallen weg. Ohne die Angabe bleiben beim Speichern die bisherigen.',
        items: {
          type: 'object',
          required: ['vor'],
          properties: {
            vor: { type: 'string', description: 'Kennung des Felds, mit dem der Abschnitt beginnt' },
            titel: { type: 'string', maxLength: ABSCHNITT_TITEL_MAX, example: 'Bankverbindung' },
            eingeklappt: { type: 'boolean', description: 'Nur mit titel' },
            beschriftungen: beschriftungen({ titel: { type: 'string' } }),
            anzeigen: ref('Anzeigeregel'),
          },
        },
      },
      ausgeblendet: {
        type: 'boolean',
        description:
          'Ausgeblendet (#655): Die Mappe zeigt das Register nicht, Felder darauf gelten als ausgeblendet; Werte bleiben. Nicht bei Dokumentenregistern und Registern mit Systemfeldern; ein Register muss sichtbar bleiben. Ohne die Angabe bleibt beim Speichern der bisherige Wert.',
      },
      zeigt: {
        type: 'array',
        items: { type: 'string', enum: Object.keys(HISTORIENGRUPPEN) },
        description: 'Register „Historie“ (#800): welche Gruppen von Einträgen es zeigt; fehlt = Vorauswahl ohne Abrufe',
      },
      quellen: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            typId: uuid,
            feldKey: { type: 'string' },
            trefferliste: {
              type: 'string',
              description: 'Kennung einer Trefferliste des Quelltyps; das Register zeigt dann deren Spalten',
            },
          },
        },
      },
    },
  },
  MappentypEingabe: {
    type: 'object',
    required: ['name', 'felder'],
    properties: {
      autoZuordnen: {
        type: 'boolean',
        description:
          'Post automatisch zuordnen (#337, #1639): Ob Ablago Post von sich aus zuordnet, entscheidet „Was Ablago darf“ für alle Mappentypen (nur bei „Alles erledigen, ich prüfe danach“). true = wie dort, false = „Hier nie automatisch zuordnen“. Zugeordnet wird nur, wenn die Erkennung sicher ist: Absender eindeutig (z. B. Kundennummer, IBAN) und genau eine passende Mappe dieses Typs; bei Archivmodus wirkungslos. Der Empfänger bekommt eine Aufgabe „Automatisch zugeordnet – bitte prüfen“ mit Rückgängig. Bestehende Installationen: false, solange der Schalter bisher aus war und niemand „Alle angleichen“ gewählt hat.',
      },
      ausDokument: {
        type: 'object',
        nullable: true,
        description:
          '„Aus Dokument ausfüllen“ (#391): eigene Beschriftung des Knopfs (höchstens 40 Zeichen) oder aus = true blendet ihn aus; null = Standard. Systemtypen haben den Knopf nie.',
        properties: { aus: { type: 'boolean' }, beschriftung: { type: 'string', example: 'Visitenkarte scannen' } },
      },
      beschriftungen: beschriftungen({
        name: { type: 'string' },
        beschreibung: { type: 'string' },
        erkennbarAn: { type: 'string', maxLength: 300 },
        mehrzahl: { type: 'string', maxLength: 80 },
      }),
      ausPost: {
        type: 'boolean',
        nullable: true,
        description:
          'Kann aus Post angelegt werden (#937): Der Typ steht beim Übernehmen von Post unter „Wohin gehört das?“ zur Wahl (für alle, die dort anlegen dürfen). null = Vorgabe: an, wenn der Typ ein Dokumentenregister hat. Systemtypen nie. Ohne die Angabe bleibt beim Speichern der bisherige Wert.',
      },
      erkennbarAn: {
        type: 'string',
        maxLength: 300,
        example: 'Enthält Rechnungsnummer, Betrag und Zahlungsziel; Absender ist ein Vertragspartner',
        description:
          'Woran man ihn erkennt (#937): kurzer Text für die Klassifizierung von Dokumenten; Übersetzungen unter beschriftungen.<sprache>.erkennbarAn. Bei Systemtypen immer leer. Ohne die Angabe bleibt beim Speichern der bisherige Text.',
      },
      name: { type: 'string' },
      mehrzahl: {
        type: 'string',
        maxLength: 80,
        example: 'Verträge',
        description:
          'Mehrzahl (#1446): Listen zeigen damit „12 Verträge“ statt „12 × Vertrag“; leer = keine. Übersetzungen unter beschriftungen.<sprache>.mehrzahl. Ohne die Angabe bleibt beim Speichern die bisherige.',
      },
      schluessel: {
        type: 'string',
        example: 'rechnung',
        description: 'Feste Kennung; beim Anlegen frei wählbar (sonst aus dem Namen), danach unveränderlich',
      },
      beschreibung: { type: 'string' },
      titelVorlage: { type: 'string', example: '{rechnungsnummer} vom {rechnungsdatum}' },
      felder: liste('Feld'),
      register: liste('Register'),
      trefferlisten: {
        type: 'array',
        description: 'Trefferlisten; genau eine ist Standard',
        items: {
          type: 'object',
          required: ['key', 'name', 'spalten'],
          properties: {
            key: { type: 'string' },
            name: { type: 'string' },
            beschriftungen: beschriftungen({ name: { type: 'string' } }),
            spalten: {
              type: 'array',
              items: { type: 'string' },
              description:
                'Feldschlüssel oder _titel, _erstellt, _erstelltVon, _geaendert, _geaendertVon, _gegenseite (nur mit einem Feld, das gegenseite nennt)',
            },
            sortierung: {
              type: 'array',
              maxItems: 2,
              description:
                'Voreingestellte Sortierung (#2649); der zweite Eintrag ordnet gleiche Werte. Leer = nach Titel; fehlt die Angabe beim Speichern, bleibt die bisherige.',
              items: {
                type: 'object',
                required: ['spalte'],
                properties: {
                  spalte: { type: 'string', description: 'Feldschlüssel oder _titel, _erstellt, _erstelltVon, _geaendert, _geaendertVon' },
                  absteigend: { type: 'boolean' },
                },
              },
            },
            standard: { type: 'boolean' },
          },
        },
      },
      trefferliste: {
        type: 'array',
        items: { type: 'string' },
        description: 'Spalten der Standard-Trefferliste (ältere Form); wenn angegeben, ersetzt sie deren Spalten',
      },
      archiv: {
        type: 'object',
        nullable: true,
        description:
          'Archivmodus (#212); null = aus. Frist bis Ende des Kalenderjahres des Stichtags + jahre; vorher kein Löschen (409). Die Versionierung der Dokumentenregister ist dann Pflicht.',
        properties: {
          jahre: { type: 'integer', minimum: 1, maximum: 30 },
          stichtag: { type: 'string', nullable: true, description: 'Kennung eines Datumsfelds; null = Anlagedatum' },
          leererStichtag: {
            type: 'string',
            enum: ['laeuftNicht'],
            description:
              'Ist der Stichtag leer (#1051): laeuftNicht = die Frist läuft noch nicht, die Mappe bleibt gesperrt, bis das Feld gefüllt ist. Fehlt = ab Anlagedatum (Vorgabe). Nur mit stichtag; „anlage“ wird beim Speichern weggelassen.',
          },
        },
      },
      erstellenErlaubt: {
        type: 'boolean',
        default: true,
        deprecated: true,
        description: 'Ohne Wirkung seit 0.32 – wer anlegen darf, regeln die Berechtigungen (Recht C)',
      },
      teilVon: {
        type: 'string',
        nullable: true,
        example: 'rechnung',
        description:
          'Ist Teil einer anderen Mappe (#1031): Kennung des Verweisfelds, über das jede Mappe dieses Typs zu ihrer übergeordneten Mappe gehört (Verweis auf genau einen anderen Mappentyp, eine Mappe, Pflicht, immer sichtbar; keine Ketten, nie an Systemtypen). Solche Mappen (Teile) erscheinen nicht in Ansichten, Trefferlisten über mehrere Typen, Volltext und erweiterter Suche, nicht unter „Zuletzt geöffnet“ und nicht bei „Wohin gehört das?“; der Typ bekommt keine eigene Ansicht. Über die Schnittstelle, den Export, die Sicherung und direkte Links bleiben sie erreichbar – Ausblenden ist kein Schutz, geschützt wird über Rechte. Beim Einschalten übernimmt ein Typ ohne eigene Berechtigungen einmal die Leserechte des übergeordneten Typs. Wird die übergeordnete Mappe gelöscht, gehen die Teile mit (ein Vorgang im Papierkorb; 403 mit Anzahl, wenn das Recht an einem Teil fehlt); wiederhergestellt ebenso. null = eigenständig. Ohne die Angabe bleibt beim Speichern die bisherige Einstellung.',
      },
      inSuche: {
        type: 'boolean',
        nullable: true,
        description:
          'In der allgemeinen Suche zeigen (#1220): false = Mappen dieses Typs fehlen in der erweiterten Suche ohne gewählten Mappentyp (Suchfeld in der Kopfzeile) und als Quelle von „Frag deine Ablage“ – z. B. für Listen, die nur Werte für ein Auswahlfeld liefern. Mit dem Typ als Filter findet die erweiterte Suche sie; Ansichten, Auswahl- und Verweisfelder, die Schnittstelle und der Export bleiben unverändert. null = Vorgabe (ja). Ohne die Angabe bleibt beim Speichern die bisherige Einstellung.',
      },
      doppelteBestaetigt: {
        type: 'boolean',
        writeOnly: true,
        description:
          'Nur beim Ändern (#1050): Hätten nach der Änderung eines eindeutigen zusammengesetzten Felds mehrere Mappen dieselbe Kombination, kommt ohne diese Angabe 409 mit details.zusammengesetzt (je Feld feld, label, anzahl) und nichts wird gespeichert. Mit true speichert Ablago trotzdem; die Mappen passen dann nicht zur Definition, bis man sie ändert.',
      },
      sichtAnlegen: {
        type: 'boolean',
        default: true,
        writeOnly: true,
        description: 'Nur beim Anlegen: eigene Ansicht in der Ablage anlegen',
      },
      stand: {
        ...zeit,
        writeOnly: true,
        description:
          'Nur beim Ändern, optional (#917): „geaendert“ des Mappentyps, so wie du ihn gelesen hast. Hat ihn seitdem jemand anderes gespeichert, kommt 409 und nichts wird überschrieben. Ohne stand keine Prüfung.',
      },
      loeschenErlaubt: {
        type: 'boolean',
        default: true,
        deprecated: true,
        description: 'Ohne Wirkung seit 0.32 – wer löschen darf, regeln die Berechtigungen (Recht D)',
      },
    },
  },
  Mappentyp: {
    allOf: [
      ref('MappentypEingabe'),
      {
        type: 'object',
        properties: {
          id: uuid,
          erstellt: zeit,
          geaendert: zeit,
          system: {
            type: 'string',
            enum: ['benutzer', 'rolle', 'post'],
            nullable: true,
            description: 'Systemmappentyp: lässt sich erweitern, aber nicht löschen',
          },
          berechnung: {
            type: 'object',
            description:
              'Nur beim Lesen, nur mit berechneten Feldern (#1034): je Paket-Id aus berechnetVon der Name und ob es noch rechnet (aktiv = false: „nicht mehr berechnet“, der letzte Wert bleibt)',
            additionalProperties: { type: 'object', properties: { name: { type: 'string' }, aktiv: { type: 'boolean' } } },
          },
          laender: {
            type: 'object',
            description:
              'Nur beim Lesen, nur mit installierten Länderteilen (#2641): Land der Ablage und je Teil seine Länder mit den Hinweisen und Auswahlwerten, die nur dort gelten',
            properties: { ablage: { type: 'string' }, teile: { type: 'array', items: { type: 'object' } } },
          },
          stempel: {
            type: 'object',
            nullable: true,
            description: 'Stempel beim Weitergeben (#394): vorschlag oder pflicht, mit Id der Vorlage; null = kein Stempel',
            properties: { modus: { type: 'string', enum: ['vorschlag', 'pflicht'] }, vorlage: { type: 'string', nullable: true } },
          },
        },
      },
    ],
  },
  MappentypListe: liste('Mappentyp'),
  Urheber: {
    type: 'object',
    required: ['art'],
    description: 'Wer gespeichert hat (#1006)',
    properties: {
      art: { type: 'string', enum: ['person', 'paket', 'automatisierung', 'update', 'system'] },
      id: { type: 'string', description: 'Person, Paket bzw. Automatisierung' },
      name: { type: 'string', nullable: true, description: 'Paket: Name' },
      version: { type: 'string', nullable: true, description: 'Paket bzw. Update: Version' },
      person: { type: 'string', nullable: true, description: 'Paket: wer es angestoßen hat' },
    },
  },
  Fassung: {
    type: 'object',
    required: ['nr', 'zeit', 'bis', 'urheber', 'wer', 'aenderungen', 'aktuell'],
    properties: {
      nr: { type: 'integer' },
      zeit: { ...zeit, description: 'Beginn' },
      bis: { ...zeit, description: 'Letzte Änderung (dieselbe Person innerhalb von 10 Minuten schreibt die Fassung fort)' },
      name: { type: 'string' },
      urheber: ref('Urheber'),
      wer: { type: 'string', description: 'Urheber lesbar' },
      wiederhergestellt: { type: 'integer', nullable: true, description: 'Aus welcher Fassung wiederhergestellt' },
      geloescht: {
        type: 'object',
        nullable: true,
        description: 'Löschvermerk',
        properties: { zeit, urheber: ref('Urheber'), wer: { type: 'string' } },
      },
      aenderungen: { type: 'array', items: { type: 'string' }, description: 'Lesbare Änderungen zur Fassung davor' },
      aktuell: { type: 'boolean' },
    },
  },
  FassungsListe: {
    type: 'object',
    properties: {
      fassungen: liste('Fassung'),
      stand: { type: 'string', nullable: true, description: 'Stand der neuesten Fassung – beim Wiederherstellen mitschicken' },
      gesamt: { type: 'integer' },
    },
  },
  FassungsVorschau: {
    type: 'object',
    properties: {
      nr: { type: 'integer' },
      aenderungen: { type: 'array', items: { type: 'string' } },
      hinweise: { type: 'array', items: { type: 'string' } },
      stand: { type: 'string', nullable: true },
    },
  },
  FassungWiederherstellen: {
    type: 'object',
    properties: {
      stand: { type: 'string', nullable: true },
      bestaetigt: { type: 'boolean', description: 'Danach dürfte niemand mehr lesen – trotzdem' },
      doppelteBestaetigt: { type: 'boolean', description: 'Zusammengesetzte Felder: Doppelte trotzdem' },
    },
  },
};
