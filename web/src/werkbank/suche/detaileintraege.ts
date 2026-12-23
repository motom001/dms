/**
 * Einträge der ausführlichen Suche in der Kopfzeile (#2409): dieselben wie in der Schnellsuche (`sucheEintraege`), dazu
 * Ansichten und Postfächer. Abschnitte ohne eigenen Inhalt fallen weg – ihre Felder stehen selbst in der Liste.
 */
import { sichtBeschreibung, sichtName } from '../../../../shared/src/beschriftung';
import type { Mappentyp } from '../../../../shared/src/model';
import type { Sicht } from '../../../../shared/src/sichten';
import { bereichName } from '../../../../shared/src/werkbankansicht';
import type { SuchEintrag, WerkbankSucheDaten } from '../../../../shared/src/werkbank-suche';
import { t } from '../../sprache';
import { abschnitt, artText, geheimesFeld, sucheEintraege, wertText, type SucheBereich } from './eintraege';

export interface Suchquellen {
  /** Nur die Bereiche, die die Person verwalten darf. */
  bereiche: readonly SucheBereich[];
  daten: WerkbankSucheDaten | null;
  typen: readonly Mappentyp[];
  sichten: readonly Sicht[];
}

function sichtEintraege(sichten: readonly Sicht[]): SuchEintrag[] {
  const nach = new Map(sichten.map((s) => [s.id, s]));
  const pfad = (s: Sicht): string[] => {
    const namen: string[] = [];
    // Höchstens so viele Schritte wie Ansichten: Auch ein Kreis in den Eltern endet.
    for (let x: Sicht | undefined = s; x && namen.length < sichten.length; x = x.elternId ? nach.get(x.elternId) : undefined)
      namen.unshift(sichtName(x));
    return namen;
  };
  return sichten.map((s) => ({
    pfad: [bereichName('sichten'), ...pfad(s)],
    art: 'abschnitt',
    ziel: `/werkbank/sichten/${encodeURIComponent(s.id)}`,
    eintrag: t('werkbank.detailsuche.eintrag.sicht'),
    hilfe: sichtBeschreibung(s) || undefined,
  }));
}

function postfachEintraege(liste: NonNullable<WerkbankSucheDaten['postfaecher']>): SuchEintrag[] {
  return liste.flatMap((p): SuchEintrag[] => {
    const ziel = `/werkbank/postfaecher/${encodeURIComponent(p.id)}`;
    const pfad = [bereichName('postfaecher'), p.name];
    const text = artText('text');
    return [
      {
        pfad,
        art: 'abschnitt',
        ziel,
        eintrag: t('werkbank.detailsuche.eintrag.postfach'),
        auch: [p.benutzer],
        felder: (['grunddaten', 'verbindung', 'abholen'] as const).map((k) => t(`werkbank.postfaecher.bereich.${k}`)),
      },
      ...abschnitt([...pfad, t('werkbank.postfaecher.bereich.grunddaten')], `${ziel}#grunddaten`, [
        {
          name: t('werkbank.postfaecher.schalter'),
          art: artText('schalter'),
          wert: wertText(p.aktiv),
          hilfe: t('werkbank.detailsuche.abruf.hilfe'),
        },
      ]),
      ...abschnitt([...pfad, t('werkbank.postfaecher.bereich.verbindung')], `${ziel}#verbindung`, [
        { name: t('werkbank.postfaecher.server'), art: text, wert: p.server || undefined },
        { name: t('werkbank.postfaecher.port'), art: artText('zahl'), wert: wertText(p.port) },
        { name: t('werkbank.postfaecher.benutzername'), art: text, wert: p.benutzer || undefined },
        geheimesFeld(t('werkbank.postfaecher.passwort'), p.passwort),
      ]),
      ...abschnitt([...pfad, t('werkbank.postfaecher.bereich.abholen')], `${ziel}#abholen`, [
        { name: t('werkbank.postfaecher.ordner'), art: text, wert: p.ordner || undefined },
        {
          name: t('werkbank.postfaecher.abrufabstand'),
          art: artText('zahl'),
          wert: wertText(p.abstand),
          hilfe: t('werkbank.postfaecher.in-minuten'),
        },
      ]),
    ];
  });
}

const schluessel = (pfad: readonly string[], ziel: string) => `${ziel}|${pfad.join('|')}`;

/** Alle Einträge; Felder nennen in `felder` ihre Nachbarn („Daneben“ in der Vorschau). */
export function detailEintraege({ bereiche, daten, typen, sichten }: Suchquellen): SuchEintrag[] {
  const alle = [
    ...sucheEintraege(bereiche, daten, typen),
    ...(bereiche.some((b) => b.pfad === 'sichten') ? sichtEintraege(sichten) : []),
    ...(daten?.postfaecher ? postfachEintraege(daten.postfaecher) : []),
  ];
  const felder = new Map(alle.filter((e) => e.art === 'abschnitt').map((e) => [schluessel(e.pfad, e.ziel), e.felder ?? []]));
  return alle.flatMap((e): SuchEintrag[] => {
    if (e.art === 'bereich' || e.eintrag) return [e];
    if (e.art === 'abschnitt') return [];
    const eltern = e.pfad.slice(0, -1);
    const daneben = (felder.get(schluessel(eltern, e.ziel)) ?? []).filter((x) => x !== e.pfad.at(-1));
    // „E-Mail-Versand › Eingeschaltet: aus“ steht als „E-Mail-Versand: aus“ da.
    return [{ ...e, pfad: e.haupt ? eltern : e.pfad, felder: daneben }];
  });
}
