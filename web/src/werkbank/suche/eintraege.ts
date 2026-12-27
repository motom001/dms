/**
 * Einträge der Werkbank-Suche (#2204): Bereiche, Benutzer, Mappentypen, Pakete und eine Auswahl der Einstellungen des
 * Haushalts, je mit Pfad, Art und aktuellem Wert. Gesucht wird in `shared/src/werkbank-suche.ts`.
 */
import { feldHilfe, typBeschreibung } from '../../../../shared/src/beschriftung';
import type { Hilfeort } from '../../../../shared/src/hilfe';
import { feldtypName, type Mappentyp } from '../../../../shared/src/model';
import { gebietsschema } from '../../../../shared/src/sprache';
import { bereichName, bereichWoerter } from '../../../../shared/src/werkbankansicht';
import type { FeldArt, SucheEinstellungen, SuchEintrag, SuchWert, WerkbankSucheDaten } from '../../../../shared/src/werkbank-suche';
import { t } from '../../sprache';

/** Ein Bereich der Leiste, wie ihn die Suche braucht. */
export interface SucheBereich {
  pfad: string;
  name: string;
  weg?: string;
}

export const artText = (a: FeldArt) => t(`werkbank.suche.feldart.${a}`);

/** Wert als Text: an/aus, gesetzt, Listen mit Komma; leer bleibt leer. */
export function wertText(w: SuchWert | undefined): string | undefined {
  if (w === null || w === undefined || w === '') return undefined;
  if (typeof w === 'boolean') return w ? t('werkbank.suche.wert.an') : t('werkbank.suche.wert.aus');
  if (typeof w === 'number') return w.toLocaleString(gebietsschema());
  if (Array.isArray(w)) return w.length ? w.join(', ') : undefined;
  if (typeof w === 'object') return 'gesetzt' in w && w.gesetzt ? t('werkbank.suche.wert.gesetzt') : t('werkbank.suche.wert.nicht-gesetzt');
  return String(w);
}

const tag = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(gebietsschema(), { dateStyle: 'medium' });

function abwesenheitText(a: NonNullable<NonNullable<WerkbankSucheDaten['benutzer']>[number]['abwesenheit']>): string {
  if (!a.an) return t('werkbank.suche.wert.aus');
  if (a.von && a.bis) return t('werkbank.suche.wert.an-von-bis', { von: tag(a.von), bis: tag(a.bis) });
  if (a.bis) return t('werkbank.suche.wert.an-bis', { bis: tag(a.bis) });
  return t('werkbank.suche.wert.an');
}

/** Ein Feld in einem Abschnitt; `hilfe`, `haupt`, `geheim` und `handbuch` liest nur die ausführliche Suche (#2409). */
type Feldangabe = { name: string; art?: string; wert?: string } & Pick<SuchEintrag, 'hilfe' | 'haupt' | 'geheim' | 'handbuch'>;

/** Ein Abschnitt mit seinen Feldern: der Abschnitt selbst (er nennt seine Felder) und je Feld ein Eintrag. */
export function abschnitt(pfad: readonly string[], ziel: string, felder: Feldangabe[], auch?: string[]): SuchEintrag[] {
  return [
    { pfad, art: 'abschnitt', ziel, felder: felder.map((f) => f.name), auch },
    ...felder.map(({ name, art, ...rest }): SuchEintrag => ({ ...rest, pfad: [...pfad, name], art: 'feld', artText: art, ziel })),
  ];
}

/** Ein Geheimnis: nur, ob es gesetzt ist. */
export const geheimesFeld = (name: string, gesetzt: boolean, handbuch?: Hilfeort): Feldangabe => ({
  name,
  art: artText('geheim'),
  wert: wertText({ gesetzt }),
  geheim: true,
  handbuch,
});

/** Abschnitte im Benutzer, die die Suche kennt (Anker wie in `benutzerBereiche`). */
const TEIL = {
  grunddaten: () => t('werkbank.benutzer.bereich.grunddaten'),
  rechte: () => t('werkbank.benutzer.bereich.rechte'),
  vertretung: () => t('werkbank.benutzer.bereich.vertretung'),
};
type Teil = keyof typeof TEIL;

function benutzerEintraege(liste: NonNullable<WerkbankSucheDaten['benutzer']>): SuchEintrag[] {
  const b = bereichName('benutzer');
  return liste.flatMap((u) => {
    const ziel = `/werkbank/benutzer/${encodeURIComponent(u.id)}`;
    const pfad = [b, u.name || u.email];
    const teil = (k: Teil) => [...pfad, TEIL[k]()];
    return [
      {
        pfad,
        art: 'abschnitt',
        ziel,
        auch: [u.email],
        eintrag: t('werkbank.detailsuche.eintrag.benutzer'),
        felder: (['grunddaten', 'rechte', 'vertretung'] as const).map((k) => TEIL[k]()),
      } satisfies SuchEintrag,
      ...abschnitt(teil('grunddaten'), `${ziel}#grunddaten`, [
        { name: t('werkbank.benutzer.name'), art: artText('text'), wert: u.name },
        { name: t('werkbank.benutzer.e-mail-adresse-2'), art: artText('text'), wert: u.email },
        {
          name: t('werkbank.benutzer.status'),
          art: artText('auswahl'),
          wert: u.aktiv ? t('werkbank.benutzer.status.aktiv') : t('werkbank.benutzer.status.deaktiviert'),
        },
      ]),
      ...abschnitt(teil('rechte'), `${ziel}#rechte`, [
        { name: t('werkbank.benutzer.rollen'), art: artText('liste'), wert: wertText(u.rollen) },
        { name: t('werkbank.suche.benutzer.verwaltung'), art: artText('schalter'), wert: wertText(u.verwaltet) },
      ]),
      ...abschnitt(teil('vertretung'), `${ziel}#vertretung`, [
        {
          name: t('werkbank.suche.benutzer.abwesenheit'),
          art: artText('schalter'),
          wert: u.abwesenheit ? abwesenheitText(u.abwesenheit) : wertText(false),
        },
        { name: t('werkbank.suche.benutzer.vertreter'), art: artText('verweis'), wert: u.abwesenheit?.vertreter ?? undefined },
      ]),
    ];
  });
}

function typEintraege(typen: readonly Mappentyp[]): SuchEintrag[] {
  const b = bereichName('typen');
  return typen.flatMap((m) => {
    const ziel = `/werkbank/typen/${encodeURIComponent(m.id)}`;
    const pfad = [b, m.name];
    return [
      {
        pfad,
        art: 'abschnitt',
        ziel,
        felder: m.felder.map((f) => f.label),
        auch: m.schluessel ? [m.schluessel] : undefined,
        eintrag: t('werkbank.detailsuche.eintrag.typ'),
        hilfe: typBeschreibung(m) || undefined,
      } satisfies SuchEintrag,
      ...abschnitt(
        [...pfad, t('mappentypen.bereich.felder')],
        `${ziel}#felder`,
        m.felder.map((f) => ({ name: f.label, art: feldtypName(f.typ), hilfe: feldHilfe(f) || undefined })),
      ),
      ...abschnitt(
        [...pfad, t('mappentypen.bereich.register')],
        `${ziel}#register`,
        m.register.map((r) => ({ name: r.name })),
      ),
    ];
  });
}

function paketEintraege(liste: NonNullable<WerkbankSucheDaten['pakete']>): SuchEintrag[] {
  const b = bereichName('pakete');
  return liste.flatMap((p) => {
    const ziel = `/werkbank/pakete/${encodeURIComponent(p.id)}?reiter=einstellungen`;
    const pfad = [b, p.name];
    return [
      {
        pfad,
        art: 'abschnitt',
        ziel,
        felder: p.abschnitte.map((a) => a.titel),
        auch: [p.id],
        eintrag: t('werkbank.detailsuche.eintrag.paket'),
      } satisfies SuchEintrag,
      ...p.abschnitte.flatMap((a) =>
        abschnitt(
          [...pfad, a.titel],
          ziel,
          a.felder.map((f) => ({
            name: f.name,
            art: artText(f.art),
            wert: wertText(f.wert),
            hilfe: f.hilfe,
            ...(f.art === 'geheim' ? { geheim: true as const } : {}),
          })),
        ),
      ),
    ];
  });
}

/** Einstellungen des Haushalts mit Wert: je Bereich ein Abschnitt mit seinen Feldern. */
function haushaltEintraege(e: SucheEinstellungen): SuchEintrag[] {
  const erg: SuchEintrag[] = [];
  const zu = (bereich: string, titel: string, felder: Parameters<typeof abschnitt>[2], anker = '') =>
    erg.push(...abschnitt([bereichName(bereich), titel], `/werkbank/${bereich}${anker}`, felder));
  if (e.region)
    zu(
      'region',
      t('werkbank.region.titel'),
      [
        { name: t('werkbank.region.land'), art: artText('auswahl'), wert: e.region.land },
        {
          name: t('werkbank.region.bundesland'),
          art: artText('auswahl'),
          wert: e.region.bundesland ?? undefined,
          hilfe: t('werkbank.region.bundesland.hinweis'),
        },
        {
          name: t('werkbank.region.zeitzone'),
          art: artText('auswahl'),
          wert: e.region.zeitzone,
          hilfe: t('werkbank.region.zeitzone.hinweis'),
        },
      ],
      '#region',
    );
  if (e.sicherung)
    zu(
      'sicherung',
      t('werkbank.sicherung.schalter'),
      [
        { name: t('werkbank.suche.feld.eingeschaltet'), art: artText('schalter'), wert: wertText(e.sicherung.aktiv), haupt: true },
        { name: t('werkbank.sicherung.uhrzeit'), art: artText('uhrzeit'), wert: e.sicherung.uhrzeit ?? undefined },
      ],
      '#zeitplan',
    );
  if (e.mail) {
    const handbuch = 'werkbank.mail';
    zu(
      'betrieb',
      t('werkbank.mail.schalter'),
      [
        {
          name: t('werkbank.suche.feld.eingeschaltet'),
          art: artText('schalter'),
          wert: wertText(e.mail.aktiv),
          haupt: true,
          hilfe: t('werkbank.mail.unter'),
          handbuch,
        },
        { name: t('werkbank.mail.server'), art: artText('text'), wert: e.mail.server || undefined, handbuch },
        { name: t('werkbank.mail.port'), art: artText('zahl'), wert: wertText(e.mail.port), handbuch },
        { name: t('werkbank.mail.benutzer'), art: artText('text'), wert: e.mail.benutzer || undefined, handbuch },
        geheimesFeld(t('werkbank.mail.passwort'), e.mail.passwort, handbuch),
        { name: t('werkbank.mail.absender'), art: artText('text'), wert: e.mail.absender || undefined, handbuch },
      ],
      '#mail',
    );
  }
  if (e.webdav) {
    zu(
      'webdav',
      t('werkbank.webdav.grunddaten'),
      [{ name: t('werkbank.webdav.schalter'), art: artText('schalter'), wert: wertText(e.webdav.aktiv) }],
      '#grunddaten',
    );
    zu(
      'webdav',
      t('werkbank.webdav.verhalten'),
      [
        {
          name: t('werkbank.webdav.aufbau'),
          art: artText('auswahl'),
          wert: t(`werkbank.webdav.aufbau.${e.webdav.aufbau}`),
          hilfe: t(`werkbank.webdav.aufbau.${e.webdav.aufbau}.hinweis`),
        },
        {
          name: t('werkbank.webdav.nur-lesend'),
          art: artText('schalter'),
          wert: wertText(e.webdav.nurLesend),
          hilfe: t('werkbank.webdav.nur-lesend.hinweis'),
        },
      ],
      '#verhalten',
    );
  }
  if (e.papierkorb)
    zu('papierkorb', t('ablage.papierkorb.aufbewahrung'), [
      { name: t('ablage.papierkorb.tage-feld'), art: artText('zahl'), wert: wertText(e.papierkorb.tage) },
    ]);
  return erg;
}

/**
 * Alle Einträge: zuerst die Bereiche (sie stehen immer da, auch bevor die Daten geladen sind), dann Einstellungen des
 * Haushalts, Benutzer, Pakete und Mappentypen. `daten` null: noch nicht geladen – nur Bereiche und Mappentypen.
 */
export function sucheEintraege(
  bereiche: readonly SucheBereich[],
  daten: WerkbankSucheDaten | null,
  typen: readonly Mappentyp[],
): SuchEintrag[] {
  return [
    ...bereiche.map((b): SuchEintrag => ({
      pfad: [b.name],
      art: 'bereich',
      ziel: b.weg ?? (b.pfad === 'uebersicht' ? '/werkbank' : `/werkbank/${b.pfad}`),
      auch: bereichWoerter(b.pfad),
      hilfe: bereichWoerter(b.pfad)[0],
    })),
    ...(daten ? haushaltEintraege(daten.einstellungen) : []),
    ...(daten?.benutzer ? benutzerEintraege(daten.benutzer) : []),
    ...(daten?.pakete ? paketEintraege(daten.pakete) : []),
    ...(bereiche.some((b) => b.pfad === 'typen') ? typEintraege(typen) : []),
  ];
}
