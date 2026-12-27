/** OpenAPI-Schemas (#1278, vorher in `http/api-v1.ts`), Teil Post. */
import type { Schema } from './typen';
import { uuid, ref, zeit } from './schema-hilfen';

/** Post: zuordnen, abtrennen, Abgleich, Klassifizieren, Vorschläge, Erkennung, Fotos, E-Mail und Erinnerungen. */
export const SCHEMAS_POST: Record<string, Schema> = {
  PostEingabe: {
    type: 'object',
    properties: {
      betreff: { type: 'string', description: 'Standard „Neue Post“' },
      datum: { type: 'string', format: 'date' },
      von: {
        type: 'string',
        description: 'Wer die Post geschickt hat („Von“, #1042); ohne Angabe leer (bis 0.99: Name des Benutzers, #494)',
      },
      an: {
        ...uuid,
        description:
          'Id eines Benutzers oder einer eigenen Rolle („An“, #1042, #2244; für eine Rolle eine Aufgabe für alle Mitglieder): Mit der Automatisierung „Post für dich“ (Paket Benachrichtigungen, #1001) bekommt er eine Aufgabe unter „Zu erledigen“, solange die Post neu ist.',
      },
      absender: { type: 'string', deprecated: true, description: 'Alter Name für von (bis 1.0.0, #1042); gilt nur ohne von' },
      fuer: { ...uuid, deprecated: true, description: 'Alter Name für an (bis 1.0.0, #1042); gilt nur ohne an' },
      nachricht: { type: 'string' },
      kanal: { type: 'string', enum: ['Hochgeladen', 'E-Mail', 'Scan', 'Ordner', 'Import', 'API', 'WebDAV'] },
      werte: { ...ref('Werte'), description: 'Werte weiterer Felder, die der Administrator am Typ Post ergänzt hat' },
    },
  },
  MaildateiStand: {
    type: 'object',
    required: ['id', 'titel', 'neu', 'link'],
    properties: {
      id: uuid,
      titel: { type: 'string' },
      neu: { type: 'boolean', description: 'Liegt noch in „Neue Post“ (Stand „Neu“)' },
      link: { type: 'string', description: 'Pfad der Post in der Oberfläche, an die Adresse von Ablago anzuhängen' },
    },
  },
  Zuordnen: {
    type: 'object',
    required: ['ziel'],
    properties: {
      ziel: { ...uuid, description: 'Id der Mappe, zu der die Post gehört' },
      register: { type: 'string', description: 'Kennung eines Dokumentenregisters der Zielmappe; Standard: das erste' },
      dokumente: { type: 'array', items: uuid, description: 'Ids von Dokumenten der Post; Standard: alle' },
      kopieren: { type: 'boolean', description: 'true = Dokumente bleiben auch in der Post' },
      aufloesen: {
        type: 'boolean',
        description: 'Post auflösen (#936, #934): aus der Post wird die Zielmappe (neu oder bestehend); siehe Beschreibung',
      },
      originalEmail: {
        type: 'boolean',
        description:
          'Original-E-Mail (#999): geht mit dem Dokument, an dem sie hängt (Standard: ja); false – sie bleibt als eigenes Dokument in der Post, denn sie enthält alle Anhänge der Mail',
      },
      namen: ref('NamenBeimZuordnen'),
      leerseiten: {
        type: 'string',
        enum: ['weglassen', 'behalten'],
        description:
          'Leerseiten (#997): weglassen (Standard) – markierte Seiten fallen weg, das Dokument in der Mappe ist eine neue Fassung ohne sie, das Original bleibt als frühere Version; behalten – alle Seiten bleiben',
      },
    },
  },
  Abtrennen: {
    type: 'object',
    required: ['dokumente'],
    properties: {
      dokumente: { type: 'array', items: uuid, description: 'Ids von Dokumenten der Post, die als neue Post abgetrennt werden' },
    },
  },
  Abgetrennt: {
    type: 'object',
    properties: { post: ref('Mappe'), neu: { ...ref('Mappe'), description: 'Die neue Post mit den abgetrennten Dokumenten' } },
  },
  AbgleichEingabe: {
    type: 'object',
    properties: {
      dokumente: { type: 'array', items: uuid, description: 'Dokumente (höchstens 10)' },
      typ: { ...uuid, description: 'Gewählter Mappentyp: Vorschläge für seine Verweisfelder und die Warnung vor Doppelten' },
    },
  },
  Abgleich: {
    type: 'object',
    properties: {
      treffer: { type: 'array', items: ref('Abgleichtreffer'), description: 'Wiedergefundene Mappen, beste zuerst' },
      verweise: {
        type: 'object',
        additionalProperties: { type: 'array', items: ref('Abgleichtreffer') },
        description: 'Nur mit typ: je Verweisfeld die passenden Mappen, beste zuerst',
      },
      doppelt: {
        type: 'array',
        items: ref('Abgleichtreffer'),
        description: 'Nur mit typ: Mappen dieses Typs, deren Werte zum Wiederfinden alle im Dokument stehen',
      },
      dazu: {
        type: 'array',
        items: {
          allOf: [ref('Abgleichtreffer'), { type: 'object', properties: { feldKey: { type: 'string' }, feld: { type: 'string' } } }],
        },
        description:
          'Nur mit typ (#1043): Mappen anderer Typen mit eigenem starkem Beleg im Dokument, deren Verweisfeld feldKey auf diesen Typ zeigt und noch leer ist – z. B. der Lieferschein zur Rechnung',
      },
      eigene: {
        type: 'array',
        items: uuid,
        description: 'Treffer, die eigene Organisationen oder Personen des Haushalts sind (#1043) – nie als „von“ vorgeschlagen',
      },
      bezuege: { type: 'object', additionalProperties: { type: 'object', properties: { titel: { type: 'string' }, typId: uuid } } },
      ohneText: { type: 'array', items: uuid, description: 'Dokumente ohne Volltext' },
      typ: {
        type: 'object',
        nullable: true,
        description: 'Nur ohne typ: Vorschlag für „Wohin gehört das?“',
        properties: { typId: uuid, wort: { type: 'string' }, fundstelle: { type: 'string' } },
      },
    },
  },
  Abgleichtreffer: {
    type: 'object',
    properties: {
      mappeId: uuid,
      typId: uuid,
      sicherheit: { type: 'string', enum: ['hoch', 'mittel', 'niedrig'] },
      unsicher: { type: 'boolean', description: 'Nur schwache Belege (z. B. nur der Name) oder widerspruch' },
      widerspruch: {
        type: 'string',
        description: 'Diese andere Firma steht im Briefkopf; für die Mappe sprechen nur IBAN oder Umsatzsteuer-Id (#2472)',
      },
      punkte: { type: 'number' },
      belege: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            mappeId: uuid,
            typId: uuid,
            feldKey: { type: 'string' },
            feld: { type: 'string' },
            wert: { type: 'string' },
            fundstelle: { type: 'string' },
            stark: { type: 'boolean' },
            ueber: {
              type: 'object',
              description: 'Über ein Verweisfeld geerbt',
              properties: { feldKey: { type: 'string' }, feld: { type: 'string' } },
            },
          },
        },
      },
    },
  },
  Zugeordnet: {
    type: 'object',
    properties: {
      post: ref('Mappe'),
      ziel: ref('Mappe'),
      aufgeloest: {
        type: 'boolean',
        description:
          'true = die Post ist aufgelöst (#936); post zeigt ihren Stand vor dem Papierkorb; abgetrennt ist die neue Post mit den nicht gewählten Dokumenten (falls es welche gab)',
      },
      papierkorb: {
        type: 'boolean',
        description: 'Nur bei aufgeloest: true = die Post liegt im Papierkorb, false = sie ist endgültig gelöscht (Papierkorb aus)',
      },
      abgetrennt: ref('Mappe'),
      hinweis: {
        type: 'string',
        description: 'aufloesen war gewünscht, ging aber nicht (z. B. kein Recht zum Löschen der Post) – die Post ist nur zugeordnet',
      },
      leerseiten: { type: 'integer', description: 'Leerseiten (#997): so viele markierte Seiten sind weggelassen (fehlt ohne)' },
    },
  },
  KlassifizierenEingabe: {
    type: 'object',
    required: ['dokumente'],
    properties: { dokumente: { type: 'array', items: uuid, description: 'Dokumente (höchstens 10)' } },
  },
  Klassifizierung: {
    type: 'object',
    properties: {
      vorschlag: {
        ...ref('Typeinschaetzung'),
        nullable: true,
        description: 'Der eine Vorschlag (bester Typ ab der Schwelle, Vorgabe 0,3) – null, wenn kein Weg genug fand',
      },
      typen: { type: 'array', items: ref('Typeinschaetzung'), description: 'Bis zu drei Typen, bester zuerst' },
      wege: {
        type: 'array',
        description: 'Wie jeder Weg gelaufen ist',
        items: {
          type: 'object',
          properties: {
            weg: {
              type: 'string',
              enum: ['ki', 'aehnlichkeit', 'kern', 'abgleich', 'absender', 'erkennbar', 'gelernt', 'auswahl', 'code', 'steckbrief'],
            },
            stand: {
              type: 'string',
              enum: ['ok', 'leer', 'fehler', 'gesperrt', 'aus'],
              description: 'aus: Paket mit Netz, nicht als Standard gewählt; gesperrt: nichts ging hinaus (KI-Dienste, #796)',
            },
            paket: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
            unfertig: {
              type: 'boolean',
              description:
                'Nur beim Weg aehnlichkeit (#2013): Die Vergleichsdaten sind noch nicht fertig – leer heißt dann nicht „nichts gefunden“',
            },
            hinweis: { type: 'string' },
            verworfen: { type: 'integer', description: 'Angaben, die die Prüfung verworfen hat' },
          },
        },
      },
      ohneText: { type: 'array', items: uuid, description: 'Dokumente ohne Volltext' },
      bezuege: {
        type: 'object',
        additionalProperties: { type: 'object', properties: { titel: { type: 'string' }, typId: uuid } },
        description: 'Titel der Mappen aus Belegen des Abgleichs und des Absenders (nur lesbare)',
      },
      schwelle: {
        type: 'number',
        description: 'Ab dieser Sicherheit ist ein Typ der Vorschlag (#1645): Vorgabe 0,3, in der Werkbank im Expertenmodus einstellbar',
      },
      gruende: {
        type: 'object',
        description:
          'Wie sicher ist Ablago? (#1645) Je möglichem Mappentyp (Id), was fehlte bzw. dafür sprach – nur Kennungen und Zahlen, keine Inhalte aus dem Dokument: ueberschrift-fehlt (Name nicht als Überschrift), merkmal-fehlt (feld: Verweisfeld, typId: Typ, von dem keine bekannte Mappe im Dokument steht, z. B. kein bekanntes Konto), erkennbar (gefunden von von Angaben aus „Woran man ihn erkennt“ stehen im Dokument, eine Oder-Liste zählt als eine Angabe; dokumentart: das Dokument nennt sich in einer Überschrift wie eine der Arten vom Anfang, #1793), erkennbar-leer, aehnlich (anzahl ähnliche abgelegte Mappen, davon sehr sehr ähnliche, beste Ähnlichkeit; nur mit einem Paket für Ähnlichkeit), ohne-beispiele (noch keine Mappe dieses Typs: höchstens „wahrscheinlich“, #1673), pflicht-fehlt (feld: Pflichtfeld wie Datum, Betrag oder Nummer, für das nichts im Dokument steht: höchstens „wahrscheinlich“, #1693), gesenkt (gegen Gegenanzeichen haben die Sicherheit gesenkt, #1672), werbung (gefunden Hinweise auf Werbung aus Regionspaketen stehen im Dokument; ab 2 ein Gegenanzeichen für jeden Typ und kein Typ „sicher“, #1694). merkmal-fehlt hat pflicht: true, wenn das Verweisfeld ein Pflichtfeld ist.',
        additionalProperties: {
          type: 'array',
          items: {
            type: 'object',
            required: ['art'],
            properties: {
              art: {
                type: 'string',
                enum: [
                  'ueberschrift-fehlt',
                  'merkmal-fehlt',
                  'erkennbar',
                  'erkennbar-leer',
                  'aehnlich',
                  'ohne-beispiele',
                  'pflicht-fehlt',
                  'gesenkt',
                  'werbung',
                ],
              },
              feld: { type: 'string' },
              typId: uuid,
              gefunden: { type: 'integer' },
              von: { type: 'integer' },
              anzahl: { type: 'integer' },
              pflicht: { type: 'boolean' },
              sehr: { type: 'integer' },
              beste: { type: 'number' },
              gegen: { type: 'integer' },
              dokumentart: { type: 'boolean' },
            },
          },
        },
      },
      keinTyp: {
        type: 'object',
        required: ['grund'],
        description:
          'Kein passender Mappentyp (#1694): Es gibt Text und Typen, aber keiner liegt über der Schwelle – nichts ist vorgewählt, die Post bleibt in Neue Post. Fehlt, wenn es einen Vorschlag gibt oder kein Text da ist.',
        properties: {
          grund: {
            type: 'string',
            enum: ['belege', 'werbung'],
            description: 'belege: kein Typ hat genug Belege; werbung: dazu stehen mehrere Hinweise auf Werbung im Dokument',
          },
          werbung: { type: 'integer', description: 'Nur bei werbung: so viele Hinweise auf Werbung stehen im Dokument' },
        },
      },
    },
  },
  Typeinschaetzung: {
    type: 'object',
    properties: {
      typId: uuid,
      sicherheit: { type: 'number', minimum: 0, maximum: 1, description: 'Aus allen Wegen verbunden' },
      belege: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            weg: {
              type: 'string',
              enum: ['ki', 'aehnlichkeit', 'kern', 'abgleich', 'absender', 'erkennbar', 'gelernt', 'auswahl', 'code', 'steckbrief'],
            },
            sicherheit: { type: 'number' },
            paket: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
            begruendung: { type: 'string', description: 'Kurze Begründung des Pakets (reiner Text)' },
            zitat: { type: 'string', description: 'Wörtlich aus dem Dokument (geprüft)' },
            wort: { type: 'string', description: 'kern: Name des Typs im Text; code (#1728): Art des Codes, z. B. qr' },
            seite: { type: 'integer', description: 'code (#1728): Seite des Codes, der auf das Code-Muster eines Felds passt' },
            fundstelle: { type: 'string' },
            mappeId: { ...uuid, description: 'abgleich: wiedergefundene Mappe; absender: der Absender (nur, wenn lesbar)' },
            feld: {
              type: 'string',
              description: 'abgleich: Verweisfeld des Typs, das auf sie zeigt; code (#1728): Feld mit dem Code-Muster',
            },
            merkmal: { type: 'string', description: 'abgleich: Feld und Wert, an dem sie erkannt wurde' },
            anzahl: { type: 'integer', description: 'absender: so oft lag Post des Absenders bisher in diesem Typ (#1680)' },
            gefunden: { type: 'integer', description: 'erkennbar: Wörter aus „Woran man ihn erkennt“ im Dokument (#1673)' },
            von: { type: 'integer', description: 'erkennbar: Wörter in „Woran man ihn erkennt“' },
            gelernt: {
              type: 'object',
              description: 'gelernt (#1681): aus einer Korrektur am (ISO) von (Benutzer-Id); mappeId ist die Mappe, aus der gelernt wurde',
              properties: { am: { type: 'string' }, von: { type: 'string', nullable: true } },
            },
          },
        },
      },
    },
  },
  VorschlaegeEingabe: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'Text, z. B. von Fotos (höchstens 200.000 Zeichen)' },
      dokumente: { type: 'array', items: uuid, description: 'Dokumente mit Volltext (höchstens 10)' },
      mappe: { ...uuid, description: 'Mappe dieses Typs, die gefüllt wird' },
      positionen: {
        type: 'boolean',
        description: 'E-Rechnung (#1043): Positionen auch liefern, wenn die Mappe schon welche hat (sonst bleibt zeilen dann leer)',
      },
    },
  },
  TypVorschlaege: {
    type: 'object',
    properties: {
      engine: {
        type: 'object',
        description:
          'Womit erkannt wurde (#511): { art: eingebaut } oder { art: paket, id, name } – ein Paket mit dms:erkennen, gewählt in der Werkbank oder am Mappentyp',
        properties: { art: { type: 'string', enum: ['eingebaut', 'paket'] }, id: { type: 'string' }, name: { type: 'string' } },
      },
      hinweis: {
        type: 'string',
        description:
          'z. B. wenn das gewählte Paket nicht antwortete oder nichts Brauchbares lieferte und die eingebaute Erkennung übernahm',
      },
      hinweisPaket: {
        type: 'object',
        description: 'Nur vorhanden, wenn das gewählte Paket nicht geantwortet hat (#2471): das Paket, um das es im hinweis geht',
        properties: { id: { type: 'string' }, name: { type: 'string' } },
      },
      gekuerzt: {
        type: 'boolean',
        enum: [true],
        description:
          'Nur vorhanden, wenn das Paket nur einen Teil des Texts gelesen hat (#564; ab 0.138.0) – der Kern schickt höchstens 50.000 Zeichen, ein Paket kann für seinen Dienst weiter kürzen',
      },
      vorschlaege: {
        type: 'object',
        additionalProperties: {
          type: 'object',
          properties: {
            wert: { description: 'Wert im Format der Feldart (wie Werte)' },
            sicherheit: { type: 'string', enum: ['hoch', 'mittel', 'niedrig'] },
            fundstelle: {
              type: 'string',
              description:
                'Textausschnitt, in dem der Wert steht; von einem Paket nur, wenn er wörtlich im Dokument steht (#939), sonst leer',
            },
            stelle: {
              type: 'object',
              description:
                'Nur mit dokumente (#939): wo die Fundstelle liegt – aus der Textebene bzw. der Texterkennung. Fehlt, wenn sie sich nicht finden ließ (Wert ohne Rahmen).',
              properties: {
                dokument: uuid,
                bereiche: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      seite: { type: 'integer', description: 'ab 1' },
                      x: { type: 'number' },
                      y: { type: 'number' },
                      b: { type: 'number' },
                      h: { type: 'number' },
                    },
                    description: 'Rahmen relativ zur Seite (0…1, Ursprung oben links), wie bei den Wortpositionen',
                  },
                },
              },
            },
            aus: {
              type: 'object',
              description:
                'Beim Auswählen übernehmen (#1037): Der Wert stammt aus der Mappe mappe, die für das Verweisfeld feld vorgeschlagen ist – nicht aus dem Dokument.',
              properties: { feld: { type: 'string' }, mappe: uuid },
            },
            hinweis: {
              type: 'string',
              description:
                'Hinweis des Kerns (#1043), z. B. „Gutschrift – als negativer Betrag übernommen“ oder „ausgehend? Bitte prüfen“ – nie aus einem Paket',
            },
            strittig: {
              type: 'boolean',
              description: 'Der Briefkopf nennt eine andere Firma (#2472): nur zur Wahl stellen, nicht eintragen',
            },
          },
        },
        description: 'Je Feldkennung',
      },
      bezuege: {
        type: 'object',
        additionalProperties: { type: 'object', properties: { titel: { type: 'string' }, typId: uuid } },
        description: 'Titel der vorgeschlagenen Mappen in Verweisfeldern',
      },
      neu: {
        type: 'object',
        additionalProperties: {
          type: 'object',
          properties: { typId: uuid, werte: { type: 'object', additionalProperties: { type: 'string' } }, fundstelle: { type: 'string' } },
        },
        description: 'Verweisfeld ohne passende Mappe: Vorschlag, eine neue (z. B. Organisation) mit diesen Werten anzulegen',
      },
      verworfen: { type: 'integer', description: 'Werte, die die Prüfung gegen die Feldtypen verworfen hat' },
      zeichen: { type: 'integer', description: 'Länge des gelesenen Texts' },
      erechnung: {
        type: 'object',
        description:
          'Nur, wenn eine E-Rechnung gelesen wurde (#1043; XRechnung UBL/CII als Datei bzw. Dokument, ZUGFeRD/Factur-X aus dem PDF-Anhang) – ihre Werte gehen vor',
        properties: {
          syntax: { type: 'string', enum: ['ubl', 'cii'] },
          gutschrift: { type: 'boolean' },
          profil: { type: 'string' },
          nummer: { type: 'string' },
        },
      },
      positionen: {
        type: 'object',
        description:
          'Nur mit E-Rechnung (#1043): Positionen für die Tabelle feld; je Zeile Werte für eine Mappe des Typs typId, deren Feld feldKey auf die neue Mappe zeigen soll. Nur, wenn der Schlüssel Mappen dieses Typs anlegen darf; angelegt wird nichts.',
        properties: {
          feld: { type: 'string' },
          typId: uuid,
          feldKey: { type: 'string' },
          zeilen: { type: 'array', items: { type: 'object', additionalProperties: true } },
          weitere: { type: 'integer', description: 'Positionen über der Grenze (500), nicht übernommen' },
          vorhanden: { type: 'integer', description: 'So viele lesbare Positionen hat die Mappe (mappe) schon' },
          zurueckgehalten: {
            type: 'integer',
            description:
              'Hat die Mappe schon Positionen und fehlt positionen: true in der Anfrage, bleibt zeilen leer – so viele wären es gewesen',
          },
        },
      },
      dazu: {
        type: 'array',
        description:
          'Gehört dazu (#1043): lesbare Mappen anderer Typen, die im Dokument stehen und über ihr leeres Verweisfeld feldKey zu einer Mappe dieses Typs gehören könnten (z. B. Lieferschein → Rechnung)',
        items: {
          type: 'object',
          properties: {
            mappeId: uuid,
            typId: uuid,
            titel: { type: 'string' },
            feldKey: { type: 'string' },
            feld: { type: 'string' },
            gruende: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      stammdaten: {
        type: 'array',
        description:
          'Stammdatenabgleich (#1555): lesbare verknüpfte Mappen (Verweisfeld feld, nie „an“ oder eigene), deren IBAN, USt-IdNr., Anschrift oder Kunden-/Vertragsnummer im Dokument anders steht. werte: was „übernehmen“ per PUT /mappen/{id} in die Felder dieser Mappe schreiben würde. Geändert wird nichts.',
        items: {
          type: 'object',
          properties: {
            mappeId: uuid,
            typId: uuid,
            titel: { type: 'string' },
            feld: { type: 'string' },
            abweichungen: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  art: { type: 'string', enum: ['iban', 'ustid', 'anschrift', 'nummer', 'name'] },
                  label: { type: 'string' },
                  hinterlegt: { type: 'string' },
                  imDokument: { type: 'string' },
                  fundstelle: { type: 'string' },
                  werte: { type: 'object', additionalProperties: { type: 'string' } },
                },
              },
            },
          },
        },
      },
      angebote: {
        type: 'array',
        description:
          'Angebote von Paketen (#1724): Steht auf einem der Dokumente ein Code, zu dem ein Paket unter code.angebote Daten holen kann, je Angebot Paket, Schlüssel, Text (mit beschriftungen je Sprache), Knopf und das Dokument mit dem Code. Nur mit Bearbeiten an der Mappe bzw. Anlegen im Typ, nur von laufenden, nicht angehaltenen Paketen; abgerufen wird erst mit POST /typen/{id}/angebote/{paket}/{angebot}.',
        items: {
          type: 'object',
          properties: {
            paket: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
            schluessel: { type: 'string' },
            text: { type: 'string' },
            knopf: { type: 'string' },
            beschriftungen: { type: 'object', additionalProperties: true },
            dokument: uuid,
          },
        },
      },
      text: { type: 'string', description: 'Nur bei /datei: der gelesene Text' },
      info: { type: 'string', description: 'Nur bei /datei: wie gelesen wurde' },
    },
  },
  AngebotEingabe: {
    type: 'object',
    required: ['dokument'],
    properties: {
      dokument: { ...uuid, description: 'Das Dokument mit dem Code (aus angebote[].dokument)' },
      mappe: { ...uuid, description: 'Die Mappe, die bearbeitet wird; fehlt bei einer neuen Mappe' },
      lauf: { ...uuid, description: 'Nur nach einem Dialog des Pakets: die Kennung aus der Antwort' },
      antworten: {
        type: 'object',
        additionalProperties: true,
        description: 'Nur mit lauf: Antworten auf den Dialog wie bei den Paket-Aktionen',
      },
    },
  },
  AngebotErgebnis: {
    type: 'object',
    properties: {
      paket: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
      vorschlaege: {
        type: 'object',
        additionalProperties: true,
        description:
          'Wie bei TypVorschlaege, Fundstelle „abgerufen über …“; Verweise nur als Id einer lesbaren Mappe, die Ablago über Felder mit eindeutig gefunden hat',
      },
      bezuege: { type: 'object', additionalProperties: true, description: 'Titel und Typ der vorgeschlagenen Mappen' },
      neu: {
        type: 'object',
        additionalProperties: true,
        description: 'Verweisfeld ohne passende Mappe: „neue Mappe anlegen“ mit den gelieferten Werten (wie bei TypVorschlaege)',
      },
      hinweis: { type: 'string', description: 'Wenn das Paket nichts Passendes geliefert hat' },
      lauf: { ...uuid, description: 'Nur bei einem Dialog des Pakets: Kennung für den nächsten Aufruf' },
      schritt: { type: 'integer' },
      dialog: {
        type: 'object',
        additionalProperties: true,
        description: 'Dialog-Beschreibung wie bei den Paket-Aktionen (höchstens zwei je Abruf)',
      },
    },
  },
  JsonSchema: { type: 'object', description: 'JSON Schema 2020-12', additionalProperties: true },
  Rueckgaengig: {
    type: 'object',
    properties: { post: ref('Mappe'), dokumente: { type: 'integer', description: 'Dokumente, die zurück in die Post kamen' } },
  },
  Erkennung: {
    type: 'object',
    properties: {
      zeit: { type: 'string', format: 'date-time' },
      dokumente: { type: 'integer', description: 'Dokumente der Post mit Volltext' },
      absender: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            mappeId: uuid,
            typId: uuid,
            titel: { type: 'string' },
            stark: { type: 'boolean', description: 'an einem eindeutigen Merkmal erkannt (Kundennummer, IBAN, E-Mail …)' },
            punkte: { type: 'number' },
            gruende: { type: 'array', items: { type: 'string' }, description: 'z. B. „Kundennummer 100-4711“' },
            nurGeteilt: {
              type: 'boolean',
              description: 'Nur an IBAN oder Umsatzsteuer-Id erkannt – Firmen eines Konzerns teilen sie sich',
            },
            widerspruch: { type: 'string', description: 'Diese andere Firma steht im Briefkopf (#2472): nicht sicher' },
          },
        },
      },
      eindeutig: { ...uuid, nullable: true, description: 'Eindeutig erkannter Absender' },
      angaben: {
        type: 'object',
        properties: {
          datum: {
            type: 'object',
            nullable: true,
            properties: {
              wert: { type: 'string', format: 'date' },
              sicherheit: { type: 'string', enum: ['hoch', 'mittel', 'niedrig'] },
              fundstelle: { type: 'string' },
            },
          },
          betrag: {
            type: 'object',
            nullable: true,
            properties: {
              wert: { type: 'object', properties: { betrag: { type: 'number' }, waehrung: { type: 'string' } } },
              sicherheit: { type: 'string' },
              fundstelle: { type: 'string' },
            },
          },
          nummern: {
            type: 'array',
            items: { type: 'object', properties: { label: { type: 'string' }, wert: { type: 'string' }, fundstelle: { type: 'string' } } },
          },
          gutschrift: {
            type: 'object',
            description: '#1043: „Gutschrift“, „Erstattung“ oder „Rückzahlung“ im Kopf bzw. neben dem Betrag (wert = das Wort)',
            properties: { wert: { type: 'string' }, fundstelle: { type: 'string' } },
          },
        },
      },
      neuerAbsender: {
        type: 'object',
        nullable: true,
        properties: { typId: uuid, werte: { type: 'object', additionalProperties: { type: 'string' } }, fundstelle: { type: 'string' } },
      },
      ausgehend: {
        type: 'object',
        nullable: true,
        description:
          'Ausgehend? (#1043): In der Absenderzeile steht eine eigene Organisation bzw. Person des Haushalts – nur ein Hinweis, die Richtung ändert die Erkennung nie; solche Post wird nie automatisch zugeordnet. titel nur, wenn lesbar.',
        properties: { titel: { type: 'string' }, fundstelle: { type: 'string' } },
      },
      ziele: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            mappeId: uuid,
            typId: uuid,
            titel: { type: 'string' },
            punkte: { type: 'number' },
            gruende: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
  },
  FotoAbgelegt: { type: 'object', properties: { id: { ...uuid, description: 'Kennung des Fotos im Stapel' } } },
  PostFotos: {
    type: 'object',
    required: ['stapel'],
    properties: {
      stapel: { type: 'array', items: uuid, description: 'Kennungen aus POST /fotostapel, höchstens 50' },
      betreff: { type: 'string' },
      an: { ...uuid, description: 'Id eines Benutzers („An“, #1042)' },
      fuer: { ...uuid, deprecated: true, description: 'Alter Name für an (bis 1.0.0, #1042)' },
    },
  },
  FotosAnhaengen: {
    type: 'object',
    required: ['stapel'],
    properties: {
      stapel: { type: 'array', items: uuid },
      dokument: { ...uuid, description: 'PDF der Mappe, an das die Seiten kommen' },
      register: { type: 'string' },
    },
  },
  FotosAngehaengt: { type: 'object', properties: { dokument: ref('Dokument'), seiten: { type: 'integer' } } },
  Zusammenlegen: {
    type: 'object',
    required: ['quelle'],
    properties: { quelle: { ...uuid, description: 'Id der Post, deren Seiten angehängt werden' } },
  },
  PostAusFotos: { type: 'object', properties: { post: ref('Mappe'), dokument: ref('Dokument'), seiten: { type: 'integer' } } },
  EmailEingabe: {
    type: 'object',
    required: ['an', 'betreff'],
    properties: {
      an: { type: 'string', description: 'Eine oder mehrere Adressen, durch Komma getrennt' },
      betreff: { type: 'string' },
      nachricht: { type: 'string' },
      dokumente: { type: 'array', items: uuid, description: 'Ids von Dokumenten dieser Mappe' },
      mitAnlagen: { type: 'boolean', description: 'Anlagen (#998): hinter jedem gewählten Dokument seine Anlagen (Standard: ja)' },
      originalEmail: {
        type: 'boolean',
        description: 'Original-E-Mail (#999): geht als Anlage mit (Standard: ja); false lässt sie weg – sie enthält alle Anhänge der Mail',
      },
    },
  },
  EmailVersendet: { type: 'object', properties: { id: { ...uuid, description: 'Id der neuen E-Mail-Mappe' }, typId: uuid } },
  NotizEingabe: { type: 'object', required: ['text'], properties: { text: { type: 'string' } } },
  Erinnerung: {
    type: 'object',
    properties: {
      id: uuid,
      mappeId: uuid,
      empfaengerId: { ...uuid, nullable: true },
      datum: { type: 'string', format: 'date' },
      text: { type: 'string' },
      erstellt: zeit,
      erstelltVon: { ...uuid, nullable: true },
      hinweis: { type: 'string', description: 'Wenn der Empfänger die Mappe nicht lesen darf' },
    },
  },
};
