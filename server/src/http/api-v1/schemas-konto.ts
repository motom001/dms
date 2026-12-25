/** OpenAPI-Schemas (#1278, vorher in `http/api-v1.ts`), Teil Konto. */
import type { Schema } from './typen';
import { uuid, zeit, weitereRollen, liste, ref } from './schema-hilfen';

/** Benutzer, Rollen, Konto, Zusammenfassung, Region, Abwesenheit, Entdecken, Zählerstand und „Wer bin ich?“. */
export const SCHEMAS_KONTO: Record<string, Schema> = {
  Benutzer: {
    type: 'object',
    properties: {
      id: uuid,
      email: { type: 'string', format: 'email' },
      name: { type: 'string' },
      rolle: {
        type: 'string',
        enum: ['admin', 'mitglied'],
        description: 'Wirksame Rolle der Anfrage: admin nur im Verwaltungsmodus (#819), mit API-Schlüssel immer mitglied',
      },
      verwaltung: {
        type: 'array',
        items: { type: 'string' },
        description: 'Verwaltungsrecht an der Person (#818): leer, ["*"] = Gesamte Verwaltung, sonst Werkbank-Bereiche',
      },
      aktiv: { type: 'boolean' },
      hatPasswort: { type: 'boolean' },
      anbieter: {
        type: 'object',
        description: 'Herkunft: Anbieter, über den sich der Benutzer anmeldet; fehlt bei lokalen Benutzern',
        properties: { aussteller: { type: 'string' }, seit: zeit },
      },
      erstellt: zeit,
      letzteAnmeldung: { ...zeit, nullable: true },
      rollen: weitereRollen,
    },
  },
  BenutzerListe: liste('Benutzer'),
  BenutzerEingabe: {
    type: 'object',
    required: ['email'],
    properties: { email: { type: 'string', format: 'email' }, name: { type: 'string' }, rollen: weitereRollen },
  },
  BenutzerAenderung: { type: 'object', properties: { name: { type: 'string' }, aktiv: { type: 'boolean' }, rollen: weitereRollen } },
  RollenListe: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: uuid,
        name: { type: 'string' },
        system: { type: 'boolean', description: 'Systemrolle (Mitglied, Systemkonto, Paket)' },
      },
    },
  },
  LinkErgebnis: {
    type: 'object',
    properties: {
      benutzer: ref('Benutzer'),
      mailVerschickt: { type: 'boolean' },
      link: { type: 'string', description: 'Nur ohne E-Mail-Versand' },
    },
  },
  ZusammenfassungEingabe: {
    type: 'object',
    properties: {
      aktiv: { type: 'boolean' },
      uhrzeit: { type: 'string', nullable: true, example: '07:00' },
      tage: { type: 'array', items: { type: 'integer', minimum: 1, maximum: 7 } },
      feiertage: { type: 'boolean' },
    },
  },
  Region: {
    type: 'object',
    required: ['land', 'bundesland', 'zeitzone'],
    properties: {
      land: { type: 'string', description: 'ISO 3166-1, z. B. DE' },
      bundesland: { type: 'string', nullable: true, description: 'Kürzel, z. B. BY; null = ohne Feiertage' },
      zeitzone: { type: 'string', description: 'IANA, z. B. Europe/Berlin' },
      formate: {
        type: 'object',
        description: 'Formate der Region (#1610); null = wie die Sprache',
        properties: {
          datum: { type: 'string', nullable: true, enum: ['tt.mm.jjjj', 'jjjj-mm-tt', 'tt/mm/jjjj', 'mm/tt/jjjj'] },
          uhrzeit: { type: 'string', nullable: true, enum: ['24', '12'] },
          zahlen: { type: 'string', nullable: true, enum: ['1.234,56', '1,234.56', '1 234,56', '1’234.56'] },
          waehrungStellung: { type: 'string', nullable: true, enum: ['vorne', 'hinten'] },
          waehrung: { type: 'string', example: 'EUR' },
          telefon: { type: 'string', enum: ['kanonisch', 'din-international', 'din-national'] },
          vorwahl: { type: 'string', example: '49', description: 'Standard-Ländervorwahl ohne +' },
          arbeitstage: { type: 'array', items: { type: 'integer', minimum: 1, maximum: 7 } },
          wochenbeginn: { type: 'integer', nullable: true, enum: [1, 6, 7] },
        },
      },
    },
  },
  Zusammenfassung: {
    type: 'object',
    properties: {
      aktiv: { type: 'boolean' },
      uhrzeit: { type: 'string', nullable: true },
      tage: { type: 'array', items: { type: 'integer' } },
      feiertage: { type: 'boolean' },
      standard: {
        type: 'object',
        properties: {
          uhrzeit: { type: 'string' },
          tage: { type: 'array', items: { type: 'integer' } },
          bundesland: { type: 'string', nullable: true },
          feiertageIn: { type: 'string', nullable: true, description: 'Region bzw. Land der Feiertage in Worten; null = keine' },
        },
      },
      versand: { type: 'boolean' },
    },
  },
  Abwesenheit: {
    type: 'object',
    required: ['an'],
    properties: {
      an: { type: 'boolean' },
      von: { type: 'string', format: 'date', nullable: true },
      bis: { type: 'string', format: 'date', nullable: true },
      vertreterId: { ...uuid, nullable: true },
    },
  },
  EntdeckenStand: {
    type: 'object',
    required: ['rundgaenge', 'tipps', 'tipp', 'tippsAn', 'starten'],
    properties: {
      rundgaenge: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            schluessel: { type: 'string' },
            herkunft: { type: 'string', description: 'ablago oder paket:<id>' },
            start: { type: 'string', enum: ['manuell', 'erste_anmeldung', 'nach_installation', 'nach_update'] },
            oeffne: { type: 'object', description: '{ seite } oder { mappe: <Mappentyp> } bzw. { neu: <Mappentyp> }' },
            ersatz: { type: 'string' },
            titel: { type: 'string' },
            beschreibung: { type: 'string' },
            ende: { type: 'string' },
            schritte: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  schluessel: { type: 'string' },
                  ziel: { type: 'array', items: { type: 'string' }, description: 'Anker; der erste sichtbare gilt' },
                  titel: { type: 'string' },
                  text: { type: 'string' },
                  textHandy: { type: 'string' },
                  ort: { type: 'string', description: 'Wo die Stelle steht (für Screenreader)' },
                },
              },
            },
          },
        },
      },
      tipps: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            schluessel: { type: 'string' },
            herkunft: { type: 'string' },
            bereich: { type: 'string', enum: ['suche', 'post', 'fristen', 'mappen', 'konto', 'verwalten'] },
            titel: { type: 'string', description: 'Überschrift; fehlt bei Tipps aus Paketen und eigenen' },
            text: { type: 'string' },
            ziel: {
              type: 'object',
              properties: {
                anker: { type: 'string' },
                seite: { type: 'string', description: 'Pfad in der Oberfläche, z. B. /ablage/start' },
                typ: { type: 'string', description: 'Ohne seite: Die Stelle liegt in einer Mappe dieses Typs' },
              },
            },
            rundgang: { type: 'string' },
            neu: { type: 'boolean' },
            wartet: { type: 'string', enum: ['nachsehen'], description: 'Kommt erst, wenn die Funktion etwas zu zeigen hat' },
            gilt: { type: 'string', enum: ['nachsehen'], description: 'Die Funktion hat jetzt zum ersten Mal etwas zu zeigen' },
            issue: { type: 'integer', description: 'Issue der Funktion, passend zu den Release-Notizen' },
            ausgeblendet: { type: 'boolean' },
            clients: { type: 'boolean' },
            verwalten: { type: 'boolean', description: 'Nur für Personen, die Ablago verwalten' },
            handy: { type: 'boolean', description: 'Geht auch am Handy' },
            paket: { type: 'string', description: 'Name des Pakets, aus dem der Tipp kommt' },
          },
        },
      },
      tipp: {
        type: 'object',
        nullable: true,
        properties: { schluessel: { type: 'string' }, weitere: { type: 'integer', description: 'Weitere Neuheiten („und 2 weitere“)' } },
      },
      tippsAn: { type: 'boolean' },
      starten: { type: 'string', nullable: true },
      gesehen: { type: 'array', items: { type: 'string' }, description: 'Schlüssel der Rundgänge, die die Person schon gesehen hat' },
    },
  },
  TippHandlung: {
    type: 'object',
    required: ['aktion'],
    properties: { aktion: { type: 'string', enum: ['gezeigt', 'erledigt', 'ausblenden', 'einblenden'] } },
  },
  RundgangMerker: { type: 'object', required: ['stand'], properties: { stand: { type: 'string', enum: ['gesehen', 'spaeter'] } } },
  AbwesenheitStand: {
    type: 'object',
    properties: { abwesenheit: { ...ref('Abwesenheit'), nullable: true }, offeneAufgaben: { type: 'integer' } },
  },
  Zaehlerstand: {
    type: 'object',
    required: ['neuePost', 'zuErledigen', 'ueberfaellig', 'stand', 'geaendert'],
    additionalProperties: false,
    properties: {
      neuePost: {
        type: 'integer',
        minimum: 0,
        description: 'Post im Stand „Neu“ für dich, für eine deiner Rollen (#2244) oder ohne „An“ (bis 0.241 „Für“)',
      },
      zuErledigen: { type: 'integer', minimum: 0, description: 'Mappen unter „Zu erledigen“' },
      ueberfaellig: { type: 'integer', minimum: 0, description: 'Offene Fristen, Erinnerungen und Aufgaben mit Datum vor heute' },
      stand: { type: 'integer', minimum: 1, description: 'Zählt hoch, sobald sich eine Zahl ändert' },
      geaendert: { ...zeit, description: 'Wann sich die Zahlen zuletzt geändert haben (beim Abruf bemerkt)' },
    },
    example: { neuePost: 2, zuErledigen: 5, ueberfaellig: 1, stand: 42, geaendert: '2026-11-03T07:15:00.000Z' },
  },
  Betriebszustand: {
    type: 'object',
    required: ['ablago', 'pakete', 'sicherung', 'warnungen'],
    additionalProperties: false,
    properties: {
      ablago: { type: 'object', required: ['version'], properties: { version: { type: 'string', description: 'Installierte Version' } } },
      pakete: {
        type: 'array',
        nullable: true,
        description: 'Installierte Pakete; null ohne den Bereich Pakete',
        items: {
          type: 'object',
          required: ['id', 'name', 'version', 'katalog'],
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            version: { type: 'string', description: 'Installierte Version' },
            katalog: {
              type: 'string',
              nullable: true,
              description:
                'Katalog, aus dem das Paket stammt (dort steht die neueste Version), ohne Query und Zugangsdaten; null bei hochgeladenen',
            },
          },
        },
      },
      sicherung: {
        type: 'object',
        nullable: true,
        description: 'null ohne den Bereich Sicherung',
        required: ['zustand', 'letzteErfolgreiche'],
        properties: {
          zustand: { type: 'string', enum: ['ok', 'zu-alt', 'fehlgeschlagen', 'keine'] },
          letzteErfolgreiche: { ...zeit, nullable: true, description: 'Ende der letzten erfolgreichen Sicherung' },
        },
      },
      warnungen: {
        type: 'object',
        required: ['kritisch', 'warnung', 'hinweis', 'codes'],
        description: 'Offene Meldungen der Übersicht der Werkbank in den eigenen Bereichen (bewusst akzeptierte zählen nicht)',
        properties: {
          kritisch: { type: 'integer', minimum: 0, description: 'Rot' },
          warnung: { type: 'integer', minimum: 0, description: 'Gelb' },
          hinweis: { type: 'integer', minimum: 0 },
          codes: {
            type: 'array',
            items: {
              type: 'object',
              required: ['code', 'stufe', 'anzahl'],
              properties: {
                code: { type: 'string', description: 'Fester Code ohne Ids und Namen, z. B. sicherung.fehler' },
                stufe: { type: 'string', enum: ['kritisch', 'warnung', 'hinweis'] },
                anzahl: { type: 'integer', minimum: 1 },
              },
            },
          },
        },
      },
    },
    example: {
      ablago: { version: '9.9.9' }, // bewusst keine echte Version: openapi-version.test.ts sucht die laufende Version im Text
      pakete: [{ id: 'rechnungen', name: 'Rechnungen', version: '1.4.0', katalog: 'https://katalog.example.org/katalog.json' }],
      sicherung: { zustand: 'ok', letzteErfolgreiche: '2026-12-02T03:00:12.000Z' },
      warnungen: { kritisch: 0, warnung: 1, hinweis: 0, codes: [{ code: 'mail', stufe: 'warnung', anzahl: 1 }] },
    },
  },
  KoppelnAnfrage: {
    type: 'object',
    required: ['art'],
    properties: {
      art: { type: 'string', enum: ['thunderbird', 'iphone'], description: 'Welches Gerät sich verbinden möchte' },
      einladung: { type: 'string', description: 'Aus dem QR-Code unter Meine Geräte (#2467); dann gibt niemand einen Code ein' },
      name: { type: 'string', description: 'Mit einladung: wie das Gerät heißt, z. B. iPhone 17 Pro' },
    },
  },
  Koppelcode: {
    type: 'object',
    required: ['code', 'abholen', 'gueltigBis', 'intervall'],
    properties: {
      code: { type: 'string', description: 'Zum Anzeigen, z. B. K7PX-3MNA; die Person gibt ihn in Ablago ein' },
      abholen: { type: 'string', description: 'Geheim: nur das Gerät kennt es; damit holt es den Schlüssel ab' },
      vergleich: {
        type: 'string',
        description: 'Nur mit einladung (#2467): Zahl zum Vergleichen, z. B. 47. Ablago zeigt dieselbe im Browser; code ist dann ebenso',
      },
      gueltigBis: zeit,
      intervall: { type: 'integer', description: 'Sekunden zwischen zwei Abholversuchen' },
    },
    example: { code: 'K7PX-3MNA', abholen: '…', gueltigBis: '2026-12-16T20:10:00.000Z', intervall: 3 },
  },
  KoppelnAbholen: { type: 'object', required: ['abholen'], properties: { abholen: { type: 'string' } } },
  KoppelnAbholung: {
    type: 'object',
    required: ['stand'],
    properties: {
      stand: { type: 'string', enum: ['wartet', 'erlaubt', 'abgelehnt'] },
      intervall: { type: 'integer', description: 'Bei „wartet“: Sekunden bis zum nächsten Versuch' },
      schluessel: { type: 'string', description: 'Bei „erlaubt“: der Schlüssel (Authorization: Bearer …), nur dieses eine Mal' },
      name: { type: 'string' },
      recht: { type: 'string', description: 'Stufe des Schlüssels, z. B. einliefern' },
    },
  },
  Profil: {
    type: 'object',
    properties: {
      id: uuid,
      name: { type: 'string' },
      email: { type: 'string', format: 'email', nullable: true },
      ablage: { type: 'string', description: 'Name der Ablage; leer = keiner eingestellt' },
      profilbild: ref('ProfilbildStand'),
    },
  },
  ProfilEingabe: { type: 'object', required: ['name'], properties: { name: { type: 'string', maxLength: 120 } } },
  ProfilbildStand: {
    type: 'object',
    properties: {
      an: { type: 'boolean', description: 'false = Ablago zeigt überall nur Initialen' },
      selbst: { type: 'boolean', description: 'Die Person darf ihr Bild selbst ändern' },
      bild: { type: 'string', nullable: true, description: 'Stand des Bilds; null = keines' },
      quelle: { type: 'string', nullable: true, enum: ['eigen', 'verwaltung', 'anbieter'] },
    },
  },
  Ich: {
    type: 'object',
    properties: {
      benutzer: ref('Benutzer'),
      schluessel: {
        type: 'object',
        nullable: true,
        properties: {
          name: { type: 'string' },
          recht: {
            type: 'string',
            enum: ['lesen', 'schreiben', 'zaehler', 'betrieb', 'einliefern'],
            description:
              'zaehler = „nur Zähler“ (#625): nur GET /ich/zaehler; betrieb = „Betriebszustand“ (#1822): nur GET /betrieb/zustand; einliefern = „Post einliefern“ (#1921): nur POST /post/maildatei und GET /post/maildatei/{id}',
          },
          passwoerter: { type: 'boolean', description: 'Recht „Passwörter lesen“' },
          ablauf: { ...zeit, nullable: true },
        },
      },
    },
  },
};
