/** Tabelle /api/v1 (#20), Teil Konto (#1278, vorher in `http/api-v1.ts`). */
import type { V1 } from './typen';

/** Konto: wer bin ich, Zähler, Entdecken, Abwesenheit, Zusammenfassung, Merkmale, Region. */
export const V1_KONTO: V1[] = [
  {
    methode: 'GET',
    pfad: '/ich',
    gruppe: 'Konto',
    zusammenfassung: 'Wer bin ich?',
    beschreibung: 'Benutzer und Rechte des verwendeten Schlüssels.',
    antwort: 'Ich',
    handler: async (a) => ({
      body: {
        benutzer: a.benutzer,
        schluessel: a.apiSchluessel
          ? {
              name: a.apiSchluessel.name,
              recht: a.apiSchluessel.recht,
              passwoerter: a.apiSchluessel.passwoerter,
              ablauf: a.apiSchluessel.ablauf,
            }
          : null,
      },
    }),
  },

  {
    methode: 'POST',
    pfad: '/geraete/koppeln',
    gruppe: 'Konto',
    zusammenfassung: 'Gerät koppeln: Code anfragen (ohne Anmeldung)',
    beschreibung:
      'Koppeln per Code (#1921). Ein Gerät, das nur die Adresse von Ablago kennt, fragt einen Code an und zeigt ihn (z. B. K7PX-3MNA). Die Person gibt ihn in Ablago unter Mein Konto → Meine Geräte ein und erlaubt. Danach holt das Gerät mit abholen seinen Schlüssel ab (POST /geraete/koppeln/abholen). Ohne Anmeldung und ohne Schlüssel. art nennt das Gerät (heute: thunderbird, iphone); welche Stufe der Schlüssel bekommt, legt Ablago fest (thunderbird: „Post einliefern“). Mit einladung aus dem QR-Code unter Meine Geräte (#2467) gibt niemand einen Code ein: Die Person bestätigt im Browser, die Antwort nennt dazu vergleich; 409, wenn schon ein anderes Gerät den QR-Code benutzt hat, 410, wenn er nicht mehr gilt. Der Code gilt 10 Minuten; je IP-Bereich höchstens 10 Anfragen in 10 Minuten (429).',
    intern: { methode: 'POST', pfad: '/api/geraete/koppeln' },
    body: 'KoppelnAnfrage',
    antwort: 'Koppelcode',
    status: 201,
  },
  {
    methode: 'POST',
    pfad: '/geraete/koppeln/abholen',
    gruppe: 'Konto',
    zusammenfassung: 'Gerät koppeln: Schlüssel abholen (ohne Anmeldung)',
    beschreibung:
      'Fragt alle intervall Sekunden nach (#1921). 202 mit stand „wartet“, solange die Person noch nicht entschieden hat; 403 mit stand „abgelehnt“; 200 mit stand „erlaubt“ und dem Schlüssel – genau einmal, danach 410. 410 auch, wenn der Code abgelaufen ist.',
    intern: { methode: 'POST', pfad: '/api/geraete/koppeln/abholen' },
    body: 'KoppelnAbholen',
    antwort: 'KoppelnAbholung',
  },
  {
    methode: 'GET',
    pfad: '/ich/zaehler',
    gruppe: 'Konto',
    zusammenfassung: 'Zähler: neue Post, Zu erledigen, Überfälliges (nur Zahlen)',
    beschreibung:
      'Nur Zahlen für den Benutzer des Schlüssels, in dessen Rechten – keine Titel, Namen, Absender oder Inhalte (#625). neuePost: Post im Stand „Neu“, deren „An“ (Kennung an, bis 0.241 „Für“, #1042) du oder eine deiner Rollen ist (#2244) oder leer ist; zuErledigen: wie „Zu erledigen“; ueberfaellig: eigene offene Fristen, Erinnerungen und Aufgaben mit Datum vor heute. Die frühere Zahl anstehend gibt es nicht mehr (#725). stand zählt hoch, sobald sich eine Zahl gegenüber dem letzten Abruf ändert; geaendert ist der Zeitpunkt dieser Änderung. Die Antwort trägt ein ETag: Mit If-None-Match und gleichem ETag kommt 304 ohne Inhalt. Dafür genügt ein Schlüssel der Stufe „nur Zähler“, der sonst nichts darf; „lesen“ und „lesen und schreiben“ dürfen ebenfalls.',
    intern: { methode: 'GET', pfad: '/api/ich/zaehler' },
    antwort: 'Zaehlerstand',
    nichtGeaendert: true,
  },
  {
    methode: 'GET',
    pfad: '/betrieb/zustand',
    gruppe: 'Betrieb',
    zusammenfassung: 'Betriebszustand: Version, Pakete, Sicherung, Warnungen (nur Codes und Zahlen)',
    beschreibung:
      'Für Hausautomatisierung und Monitoring (#1822). Nur mit einem Schlüssel der Stufe „Betriebszustand“ (betrieb), den nur anlegt, wer in der Werkbank etwas verwaltet – und nur mit frischer Anmeldung; andere Schlüssel bekommen 403. Die Bereiche gelten bei jeder Abfrage neu, der Schlüssel bekommt nie Verwaltungsrechte: pakete nur mit dem Bereich Pakete, sicherung nur mit dem Bereich Sicherung (sonst null), warnungen nur aus den eigenen Bereichen wie die Übersicht der Werkbank, ohne bewusst akzeptierte. Verwaltet die Person nichts mehr, kommt 403. Kein freier Text: warnungen nennt je Code (z. B. sicherung.fehler, mail, postfach.abgelaufen) die Stufe (kritisch, warnung, hinweis) und die Anzahl. Ablago fragt dafür nicht nach außen: Ob es eine neuere Version gibt, fragt der Client selbst – Ablago unter den Releases auf GitHub, Pakete im Katalog unter katalog (null bei hochgeladenen Paketen). Die Antwort trägt ein ETag: Mit If-None-Match und gleichem ETag kommt 304 ohne Inhalt.',
    intern: { methode: 'GET', pfad: '/api/betrieb/zustand' },
    antwort: 'Betriebszustand',
    nichtGeaendert: true,
  },
  {
    methode: 'GET',
    pfad: '/entdecken',
    gruppe: 'Konto',
    zusammenfassung: 'Rundgänge und Tipps für die Person (Ablago entdecken)',
    beschreibung:
      'Wie in der Oberfläche (#831, #832): nur, was die Person nutzen darf (Verwaltungsrecht, eingeschaltete Funktionen, lesbare Mappentypen, installierte Pakete), Texte in ihrer Sprache. Je Tipp Anker und Seite (bzw. Anker und Mappentyp, wenn die Stelle in einer Mappe liegt) oder Rundgang, Herkunft (ablago, paket:<id>), neu, ausgeblendet und clients – nur Tipps mit clients=true eignen sich für eine App (kein Rundgang, die Stelle gibt es dort auch). tipp ist der Tipp des Tages (höchstens einer), starten der Rundgang, der jetzt von selbst startet. Dafür genügt ein Schlüssel der Stufe „lesen“ – auch für gesehen und ausgeblendet (POST, unten, #1307).',
    intern: { methode: 'GET', pfad: '/api/entdecken' },
    antwort: 'EntdeckenStand',
  },
  {
    methode: 'POST',
    pfad: '/entdecken/tipps/{schluessel}',
    gruppe: 'Konto',
    zusammenfassung: 'Tipp gesehen, erledigt, ausblenden oder wieder einblenden',
    beschreibung:
      'Merker je Person (#832), damit sich Oberfläche und App nicht doppelt melden: gezeigt (gesehen), erledigt (heute kein Tipp mehr), ausblenden (wie das ×), einblenden. Bleibt in der eigenen Ablago, keine Telemetrie. In einer Vertretung wird nichts gemerkt. Setzt nur Merker der eigenen Person – dafür genügt ein Schlüssel der Stufe „lesen“ (#1307); „nur Zähler“ nicht.',
    intern: { methode: 'POST', pfad: '/api/entdecken/tipps/:schluessel' },
    lesenGenuegt: true,
    parameter: [{ name: 'schluessel', wo: 'path', typ: 'string', pflicht: true, beschreibung: 'Schlüssel des Tipps aus GET /entdecken' }],
    body: 'TippHandlung',
    antwort: null,
    status: 204,
  },
  {
    methode: 'POST',
    pfad: '/entdecken/rundgaenge/{schluessel}',
    gruppe: 'Konto',
    zusammenfassung: 'Rundgang gesehen oder später',
    beschreibung:
      'Merker je Person (#831): gesehen (startet nicht mehr von selbst) oder spaeter (bei der nächsten Anmeldung wieder). Setzt nur Merker der eigenen Person – dafür genügt ein Schlüssel der Stufe „lesen“ (#1307); „nur Zähler“ nicht. In einer Vertretung wird nichts gemerkt.',
    intern: { methode: 'POST', pfad: '/api/entdecken/rundgaenge/:schluessel' },
    lesenGenuegt: true,
    parameter: [
      { name: 'schluessel', wo: 'path', typ: 'string', pflicht: true, beschreibung: 'Schlüssel des Rundgangs aus GET /entdecken' },
    ],
    body: 'RundgangMerker',
    antwort: null,
    status: 204,
  },
  {
    methode: 'GET',
    pfad: '/konto/profil',
    gruppe: 'Konto',
    zusammenfassung: 'Eigenes Profil: Name, E-Mail, Profilbild und Name der Ablage',
    beschreibung:
      'Für „Mein Konto“ in einer App (#2476). email ist null, wenn das Konto keine Adresse hat; ablage ist der Name der Ablage (leer = keiner eingestellt). profilbild.selbst sagt, ob die Person ihr Bild ändern darf; profilbild.bild ist der Stand für GET /profilbild/{id}?v=….',
    intern: { methode: 'GET', pfad: '/api/konto/profil' },
    antwort: 'Profil',
  },
  {
    methode: 'PUT',
    pfad: '/konto/profil',
    gruppe: 'Konto',
    zusammenfassung: 'Eigenen Namen ändern',
    beschreibung: 'Gilt in ganz Ablago, auch im Browser und für alle, die mit dir arbeiten (höchstens 120 Zeichen).',
    handler: async (a, intern) => {
      const e = (a.body ?? {}) as Record<string, unknown>;
      // Nur der Name: Sprache und Entwicklermodus gehören zur Oberfläche.
      return intern('PUT', '/api/konto/profil').handler({ ...a, body: { name: e.name ?? '' } });
    },
    body: 'ProfilEingabe',
    antwort: 'Benutzer',
  },
  {
    methode: 'PUT',
    pfad: '/konto/profilbild',
    gruppe: 'Konto',
    zusammenfassung: 'Eigenes Profilbild setzen',
    beschreibung:
      'PNG, JPEG oder WebP roh im Körper (application/octet-stream), höchstens 512 KB; Metadaten wie der Aufnahmeort werden entfernt. 403, wenn Profilbilder aus sind oder die Person ihres nicht selbst ändern darf, 413 zu groß, 422 kein lesbares Bild.',
    intern: { methode: 'PUT', pfad: '/api/konto/profilbild' },
    body: 'binaer',
    antwort: 'ProfilbildStand',
  },
  {
    methode: 'DELETE',
    pfad: '/konto/profilbild',
    gruppe: 'Konto',
    zusammenfassung: 'Eigenes Profilbild entfernen',
    intern: { methode: 'DELETE', pfad: '/api/konto/profilbild' },
    antwort: 'ProfilbildStand',
  },
  {
    methode: 'GET',
    pfad: '/profilbild/{id}',
    gruppe: 'Konto',
    zusammenfassung: 'Profilbild einer Person',
    beschreibung:
      '404, wenn die Person keines hat oder Profilbilder aus sind. Mit dem Stand als v darf die Antwort lange zwischengespeichert werden.',
    intern: { methode: 'GET', pfad: '/api/profilbild/:id' },
    parameter: [
      { name: 'id', wo: 'path', typ: 'string', pflicht: true, beschreibung: 'Id der Person' },
      { name: 'v', wo: 'query', typ: 'string', beschreibung: 'Stand des Bilds, z. B. profilbild.bild aus GET /konto/profil' },
    ],
    antwort: 'binaer',
  },
  {
    methode: 'GET',
    pfad: '/konto/abwesenheit',
    gruppe: 'Konto',
    zusammenfassung: 'Eigene Abwesenheit',
    beschreibung: 'Abwesenheit mit Vertreter und Anzahl eigener offener Aufgaben.',
    intern: { methode: 'GET', pfad: '/api/konto/abwesenheit' },
    antwort: 'AbwesenheitStand',
  },
  {
    methode: 'PUT',
    pfad: '/konto/abwesenheit',
    gruppe: 'Konto',
    zusammenfassung: 'Eigene Abwesenheit setzen',
    beschreibung:
      'Solange sie wirkt (an, und heute im Zeitraum von–bis, beides optional), gehen neue Aufgaben an den Vertreter. Vertreter ist Pflicht, sobald an=true.',
    intern: { methode: 'PUT', pfad: '/api/konto/abwesenheit' },
    body: 'Abwesenheit',
    antwort: 'Benutzer',
  },
  {
    methode: 'GET',
    pfad: '/konto/zusammenfassung',
    gruppe: 'Konto',
    zusammenfassung: 'Tägliche Zusammenfassung: eigene Einstellung',
    beschreibung:
      'Ob, um wie viel Uhr und an welchen Wochentagen die tägliche Zusammenfassung der Aufgaben kommt; uhrzeit null = Standard der Werkbank.',
    intern: { methode: 'GET', pfad: '/api/konto/zusammenfassung' },
    antwort: 'Zusammenfassung',
  },
  {
    methode: 'PUT',
    pfad: '/konto/zusammenfassung',
    gruppe: 'Konto',
    zusammenfassung: 'Tägliche Zusammenfassung einstellen',
    beschreibung:
      'uhrzeit im 15-Minuten-Raster (HH:MM) oder null, tage 1 = Montag … 7 = Sonntag (leer = aus), feiertage = nicht an Feiertagen des Bundeslands.',
    intern: { methode: 'PUT', pfad: '/api/konto/zusammenfassung' },
    body: 'ZusammenfassungEingabe',
    antwort: 'Zusammenfassung',
  },
  {
    methode: 'GET',
    pfad: '/merkmale',
    gruppe: 'Konto',
    zusammenfassung: 'Merkmale der Ablage, z. B. „beruflich genutzt“',
    beschreibung:
      'Nur lesen (#1032). Anzeige-Bedingungen an Feldern und Abschnitten (#1033) können davon abhängen – eine App, die Formulare zeigt, braucht es. Einstellen in Werkbank → Ablage aufbauen → Nutzung.',
    intern: { methode: 'GET', pfad: '/api/merkmale' },
    antwort: 'Merkmale',
  },
  {
    methode: 'GET',
    pfad: '/region',
    gruppe: 'Konto',
    zusammenfassung: 'Region der Ablage: Land, Bundesland, Zeitzone',
    beschreibung:
      'Nur lesen (#726). Die Zeitzone gilt für „heute“, Fristen, Zeitpläne und die Tägliche Zusammenfassung; das Bundesland für die Feiertage. Einstellen in Werkbank → Einstellungen → Sprache und Region.',
    intern: { methode: 'GET', pfad: '/api/region' },
    antwort: 'Region',
  },
];
