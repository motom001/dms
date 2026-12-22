import type { CardValue } from '@basis-app/ui';
import type { ReactNode } from 'react';
import {
  istAufruf,
  istBetrieb,
  istPaketWenn,
  PROTOKOLL_FILTER_MAX,
  PROTOKOLL_STUFEN,
  WOCHENTAGE,
  type Kontextdaten,
  type WennBetrieb,
  type WennKarte,
} from '../../../../../shared/src/automatisierung';
import { EREIGNISKATALOG, ereignisSchluessel } from '../../../../../shared/src/ereignisse';
import { VORLAUF_EINHEITEN, WIEDERHOLUNGEN, type VorlaufEinheit } from '../../../../../shared/src/fristen';
import type { Mappentyp } from '../../../../../shared/src/model';
import { gebietsschema } from '../../../../../shared/src/sprache';
import { MODULE } from '../../../../../shared/src/protokollmodule';
import { Feld } from '../../../bausteine';
import { t } from '../../../sprache';
import { AufrufWenn } from '../../AutomatisierungAufruf';
import { paketWennKarte } from '../neu';
import { eingabeWert, HakenListe, satz, uhrzeitWert, wahlWert, zahlWert, type Teil } from './satz';

/** Die Wenn-Karte als Satz (#2310): „Bei einer Mappe vom Typ Vertrag ist Kündigung bis in 30 Tagen.“ */

type Setze = (w: WennKarte) => void;
type Datum = Extract<WennKarte, { art: 'datum' }>;
type Zeitplan = Extract<WennKarte, { art: 'zeitplan' }>;

/** Die Wenn-Karte, wenn sie die allgemeine Wahl „Mappentyp“ hat (nicht bei Zeitplan, Werkbank, Aufruf, Paket, Benutzer). */
function mitTypWahl(w: WennKarte) {
  if (w.art === 'zeitplan' || istBetrieb(w) || istAufruf(w) || istPaketWenn(w)) return null;
  return w.art !== 'datum' && EREIGNISKATALOG[w.art].gruppe === 'benutzer' ? null : w;
}

const beliebig = (label: string) => ({ id: '', label, text: t('automatisierung.satz.beliebig') });

function typWert(w: NonNullable<ReturnType<typeof mitTypWahl>>, k: Kontextdaten, setze: Setze): CardValue {
  const typen = k.typen.filter((x) => x.system !== 'benutzer' && x.system !== 'rolle').map((x) => ({ id: x.id, label: x.name }));
  return wahlWert({
    id: 'typ',
    label: t('automatisierung.ui.wenn.typ'),
    leer: t('automatisierung.satz.leer.typ'),
    wert: w.typ,
    optionen: w.art === 'datum' ? typen : [beliebig(t('automatisierung.ui.wenn.alle-typen')), ...typen],
    setze: (id) => setze(w.art === 'datum' ? { ...w, typ: id, feld: '' } : { ...w, typ: id || null, felder: [] }),
  });
}

const vorlaufWort = (n: number, einheit: VorlaufEinheit) =>
  n
    ? t.frei(`automatisierung.satz.vorlauf.${n > 0 ? 'in' : 'vor'}.${einheit}`, { anzahl: Math.abs(n) })
    : t('automatisierung.satz.vorlauf.heute');

function datumSatz(w: Datum, k: Kontextdaten, typ: Mappentyp | null, setze: Setze): Teil[] {
  return satz('wenn.datum', {
    typ: typWert(w, k, setze),
    feld: wahlWert({
      id: 'feld',
      label: t('automatisierung.ui.wenn.feld'),
      leer: t('automatisierung.satz.leer.datumsfeld'),
      wert: w.feld,
      text: w.feld,
      optionen: (typ?.felder ?? []).filter((f) => f.typ === 'datum').map((f) => ({ id: f.key, label: f.label })),
      setze: (feld) => setze({ ...w, feld }),
    }),
    vorlauf: zahlWert({
      id: 'vorlauf',
      label: t('automatisierung.ui.wenn.vorlauf'),
      text: vorlaufWort(w.vorlauf, w.einheit),
      wert: w.vorlauf,
      min: -3650,
      max: 3650,
      setze: (n) => setze({ ...w, vorlauf: n ?? 0 }),
      hinweis: t('automatisierung.satz.vorlauf.hilfe'),
      daneben: (
        <Feld beschriftung={t('automatisierung.ui.wenn.einheit')} beschriftungVerbergen>
          <select value={w.einheit} onChange={(x) => setze({ ...w, einheit: x.target.value as VorlaufEinheit })}>
            {Object.entries(VORLAUF_EINHEITEN).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </Feld>
      ),
    }),
    uhrzeit: uhrzeitWert(w.uhrzeit, (uhrzeit) => setze({ ...w, uhrzeit })),
    wiederholung: wahlWert({
      id: 'wiederholung',
      label: t('automatisierung.ui.wenn.wiederholung'),
      wert: w.wiederholung ? String(w.wiederholung) : '',
      optionen: [
        { id: '', label: t('automatisierung.ui.wenn.einmalig') },
        ...Object.entries(WIEDERHOLUNGEN).map(([id, label]) => ({ id, label })),
      ],
      setze: (m) => setze({ ...w, wiederholung: m ? Number(m) : null }),
      hinweis: t('automatisierung.ui.wenn.wiederholung.hilfe'),
    }),
  });
}

const TAGE = WOCHENTAGE.map(String);
const tagName = (d: string) => t.frei(`automatisierung.satz.tag.${d}`);
const tageText = (tage: readonly number[]) => {
  const alle = tage.join('');
  if (alle === '1234567') return t('automatisierung.satz.tage.taeglich');
  if (alle === '12345') return t('automatisierung.satz.tage.werktags');
  return tage.map((d) => tagName(String(d))).join(', ');
};

function zeitplanSatz(w: Zeitplan, k: Kontextdaten, setze: Setze): Teil[] {
  const profil = w.jeBenutzer && !!w.profilzeit;
  return satz(profil ? 'wenn.zeitplan.profil' : w.jeBenutzer ? 'wenn.zeitplan.je-benutzer' : 'wenn.zeitplan', {
    tage: eingabeWert({
      id: 'tage',
      label: t('automatisierung.ui.wenn.zeitplan.tage'),
      text: tageText(w.tage),
      leer: t('automatisierung.satz.leer.tage'),
      eingabe: () => (
        <HakenListe
          label={t('automatisierung.ui.wenn.zeitplan.tage')}
          optionen={TAGE.map((id) => ({ id, label: tagName(id) }))}
          gewaehlt={w.tage.map(String)}
          setze={(x) => setze({ ...w, tage: x.map(Number).sort() })}
        />
      ),
    }),
    uhrzeit: uhrzeitWert(w.uhrzeit, (uhrzeit) => setze({ ...w, uhrzeit }), 900),
    feiertage: wahlWert({
      id: 'feiertage',
      label: t('automatisierung.satz.frage.feiertage'),
      wert: w.feiertage ? 'ohne' : 'mit',
      optionen: [
        { id: 'mit', label: t('automatisierung.satz.feiertage.mit') },
        { id: 'ohne', label: t('automatisierung.satz.feiertage.ohne') },
      ],
      setze: (x) => setze({ ...w, feiertage: x === 'ohne' }),
      hinweis: t('automatisierung.satz.feiertage.hilfe'),
    }),
    fuer: wahlWert({
      id: 'fuer',
      label: t('automatisierung.satz.frage.fuer'),
      wert: w.jeBenutzer ? 'je' : '',
      optionen: [
        { id: '', label: t('automatisierung.satz.fuer.einmal'), hint: t('automatisierung.satz.fuer.einmal.hilfe') },
        { id: 'je', label: t('automatisierung.satz.fuer.je'), hint: t('automatisierung.satz.fuer.je.hilfe') },
      ],
      setze: (x) =>
        setze(
          x
            ? { ...w, jeBenutzer: true, rolle: w.rolle ?? null, profilzeit: !!w.profilzeit }
            : { art: 'zeitplan', uhrzeit: w.uhrzeit, tage: w.tage, feiertage: w.feiertage, jeBenutzer: false },
        ),
    }),
    rolle: wahlWert({
      id: 'rolle',
      label: t('automatisierung.ui.wenn.zeitplan.rolle'),
      wert: w.rolle,
      text: w.rolle ?? undefined,
      optionen: [beliebig(t('automatisierung.ui.wenn.zeitplan.alle')), ...k.rollen.map((r) => ({ id: r.id, label: r.name }))],
      setze: (r) => setze({ ...w, rolle: r || null }),
    }),
    quelle: wahlWert({
      id: 'quelle',
      label: t('automatisierung.satz.frage.quelle'),
      wert: profil ? 'profil' : '',
      optionen: [
        { id: '', label: t('automatisierung.satz.quelle.hier') },
        { id: 'profil', label: t('automatisierung.satz.quelle.profil'), hint: t('automatisierung.satz.quelle.profil.hilfe') },
      ],
      setze: (x) => setze({ ...w, profilzeit: x === 'profil' }),
    }),
  });
}

/** „Mappe gespeichert“: auf Wunsch nur bei bestimmten Feldern und auch beim Anlegen (#1001). */
function geaendertSatz(w: Extract<WennKarte, { angelegt?: boolean }>, k: Kontextdaten, typ: Mappentyp | null, setze: Setze): Teil[] {
  const felder = (typ?.felder ?? []).map((f) => ({ id: f.key, label: f.label }));
  const namen = (w.felder ?? []).map((x) => felder.find((f) => f.id === x)?.label ?? x);
  return satz(typ ? 'wenn.mappe.geaendert' : 'wenn.mappe.geaendert.ohne-typ', {
    typ: typWert(w, k, setze),
    wie: wahlWert({
      id: 'wie',
      label: t('automatisierung.satz.frage.wie'),
      wert: w.angelegt ? 'angelegt' : '',
      optionen: [
        { id: '', label: t('automatisierung.satz.wie.gespeichert') },
        { id: 'angelegt', label: t('automatisierung.satz.wie.angelegt'), hint: t('automatisierung.satz.wie.angelegt.hilfe') },
      ],
      setze: (x) => setze({ ...w, angelegt: x ? true : undefined }),
    }),
    felder: eingabeWert({
      id: 'felder',
      label: t('automatisierung.satz.frage.felder'),
      text: namen.length
        ? new Intl.ListFormat(gebietsschema(), { type: 'disjunction' }).format(namen)
        : t('automatisierung.satz.irgendein-feld'),
      eingabe: () => (
        <HakenListe
          label={t('automatisierung.satz.frage.felder')}
          optionen={felder}
          gewaehlt={w.felder ?? []}
          setze={(x) => setze({ ...w, felder: x })}
          hinweis={t('automatisierung.satz.felder.hilfe')}
        />
      ),
    }),
  });
}

function protokollSatz(w: Extract<WennBetrieb, { art: 'protokoll.meldung' }>, setze: Setze): Teil[] {
  return satz('wenn.protokoll.meldung', {
    stufe: wahlWert({
      id: 'stufe',
      label: t('automatisierung.ui.wenn.protokoll.stufe'),
      wert: w.stufe,
      optionen: PROTOKOLL_STUFEN.map((id) => ({ id, label: t.frei(`automatisierung.ui.wenn.protokoll.ab-${id}`) })),
      setze: (x) => setze({ ...w, stufe: x === 'warn' ? 'warn' : 'error' }),
    }),
    modul: wahlWert({
      id: 'modul',
      label: t('automatisierung.ui.wenn.protokoll.modul'),
      wert: w.modul,
      text: w.modul ?? undefined,
      optionen: [
        { id: '', label: t('automatisierung.ui.wenn.protokoll.alle-module') },
        ...MODULE.filter((m) => m !== 'automatisierung' && m !== 'ereignisse').map((id) => ({
          id,
          label: t.frei(`werkbank.protokoll.modul.${id}`),
        })),
      ],
      setze: (x) => setze({ ...w, modul: x || null }),
    }),
    enthaelt: eingabeWert({
      id: 'enthaelt',
      label: t('automatisierung.ui.wenn.protokoll.enthaelt'),
      text: w.enthaelt ? t('automatisierung.satz.zitat', { text: w.enthaelt }) : t('automatisierung.satz.beliebig'),
      eingabe: () => (
        <Feld
          beschriftung={t('automatisierung.ui.wenn.protokoll.enthaelt')}
          beschriftungVerbergen
          hinweis={t('automatisierung.ui.wenn.protokoll.enthaelt.hilfe')}>
          <input
            value={w.enthaelt ?? ''}
            maxLength={PROTOKOLL_FILTER_MAX}
            onChange={(x) => setze({ ...w, enthaelt: x.target.value || null })}
          />
        </Feld>
      ),
    }),
  });
}

/** Wenn-Karte eines Pakets (#1318): Name der Karte fest, Mappentyp nur aus den angemeldeten. */
function paketSatz(w: Extract<WennKarte, { art: 'paket' }>, k: Kontextdaten, setze: Setze): Teil[] {
  const karte = paketWennKarte(k, w.paket, w.karte);
  return satz(w.mappe ? 'wenn.paket.mit-mappe' : 'wenn.paket', {
    paket: { id: 'paket', label: '', text: k.pakete?.find((p) => p.id === w.paket)?.name ?? w.paket },
    karte: { id: 'karte', label: '', text: karte?.name ?? w.karte },
    typ: wahlWert({
      id: 'typ',
      label: t('automatisierung.ui.wenn.typ'),
      wert: w.typ,
      text: w.typ ?? undefined,
      optionen: [
        beliebig(t('automatisierung.ui.wenn.alle-angemeldeten')),
        ...k.typen.filter((x) => karte?.typen?.includes(x.id)).map((x) => ({ id: x.id, label: x.name })),
      ],
      setze: (x) => setze({ ...w, typ: x || null }),
    }),
  });
}

/** Wenn-Karte „Aufruf von außen“ (#679): Namen der Angaben, die ein Aufruf mitschicken darf. */
const aufrufSatz = (w: Extract<WennKarte, { art: 'aufruf' }>, setze: Setze): Teil[] =>
  satz('wenn.aufruf', {
    parameter: eingabeWert({
      id: 'parameter',
      label: t('automatisierung.ui.aufruf.parameter'),
      text: w.parameter.join(', ') || t('automatisierung.satz.ohne-angaben'),
      breit: true,
      eingabe: () => <AufrufWenn w={w} setze={setze} />,
    }),
  });

export function wennSatz(w: WennKarte, k: Kontextdaten, typ: Mappentyp | null, setze: Setze): Teil[] {
  if (istPaketWenn(w)) return paketSatz(w, k, setze);
  if (w.art === 'datum') return datumSatz(w, k, typ, setze);
  if (w.art === 'zeitplan') return zeitplanSatz(w, k, setze);
  if (w.art === 'aufruf') return aufrufSatz(w, setze);
  if (w.art === 'protokoll.meldung') return protokollSatz(w, setze);
  if (w.art === 'mappe.geaendert') return geaendertSatz(w, k, typ, setze);
  const mitTyp = mitTypWahl(w);
  return satz(`wenn.${ereignisSchluessel(w.art)}`, { typ: mitTyp && typWert(mitTyp, k, setze) });
}

/** Was nicht in den Satz passt: die Beschreibung einer Karte aus einem Paket, der Rat bei Fehlern im Modul E-Mail (#671). */
export function wennZusatz(w: WennKarte, k: Kontextdaten): ReactNode {
  if (istPaketWenn(w)) {
    const text = paketWennKarte(k, w.paket, w.karte)?.beschreibung;
    return text ? <p className="leise klein">{text}</p> : null;
  }
  return w.art === 'protokoll.meldung' && w.modul === 'mail' ? (
    <p className="hinweis info klein">{t('automatisierung.ui.wenn.protokoll.mail')}</p>
  ) : null;
}
