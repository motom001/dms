import type { CardValue } from '@basis-app/ui';
import { feldLabel, optionText } from '../../../../../shared/src/beschriftung';
import {
  NUR_WENN,
  setzbar,
  verknuepfteTypen,
  type DannKarte,
  type DannVerknuepft,
  type NurWenn,
} from '../../../../../shared/src/automatisierung';
import type { Feld as FeldDef } from '../../../../../shared/src/model';
import { gemeinsameFelder, jedeMappe, zieleVon } from '../../../../../shared/src/verweisziele';
import { Knopf, type PlatzhalterGruppe } from '../../../bausteine';
import { t } from '../../../sprache';
import { platzhalterGruppen } from '../../AutomatisierungAussen';
import { aufzaehlung, eingabeWert, lesbar, satz, TextEingabe, wahlWert, type Teil, type Umfeld } from './satz';

/**
 * „Feld ändern“ und „Feld in verknüpfter Mappe setzen“ (#1557) als Satz (#2310): „Setze Status auf wird geprüft, Notiz
 * auf …“. Werte fest oder mit Platzhaltern; ein Platzhalter allein übernimmt den Wert unverändert.
 */

type Werte = Record<string, unknown>;
interface Zuweisung {
  werte: Werte;
  setze: (w: Werte) => void;
  /** Alle Felder, auch die nicht (mehr) wählbaren – für Namen und Eingabe. */
  felder: readonly FeldDef[];
  waehlbar: readonly FeldDef[];
  gruppen: PlatzhalterGruppe[];
  /** Beispiel in einem leeren Datumsfeld. */
  datum: string;
}

/** Ein Feld gegen ein anderes tauschen, an derselben Stelle; der Wert passt dann meist nicht mehr. */
const tausche = (werte: Werte, alt: string, neu: string): Werte =>
  Object.fromEntries(Object.entries(werte).map(([k, v]) => (k === alt ? [neu, ''] : [k, v])));

function wertText(f: FeldDef | undefined, v: unknown, gruppen: PlatzhalterGruppe[]): string {
  if (typeof v === 'boolean' || f?.typ === 'janein') return t(v === true ? 'automatisierung.ui.ja' : 'automatisierung.ui.nein');
  const s = String(v ?? '');
  if (!s) return t('automatisierung.satz.leer.wert');
  return f?.typ === 'auswahl' && !s.includes('{') ? optionText(f, s) : lesbar(s, gruppen);
}

function wertWert(z: Zuweisung, key: string): CardValue {
  const f = z.felder.find((x) => x.key === key);
  const v = z.werte[key];
  const setze = (w: unknown) => z.setze({ ...z.werte, [key]: w });
  const id = `wert-${key}`;
  const label = t('automatisierung.satz.frage.wert', { feld: f ? feldLabel(f) : key });
  const text = wertText(f, v, z.gruppen);
  if (f?.typ === 'janein')
    return wahlWert({
      id,
      label,
      wert: v === true ? 'ja' : 'nein',
      optionen: [
        { id: 'ja', label: t('automatisierung.ui.ja') },
        { id: 'nein', label: t('automatisierung.ui.nein') },
      ],
      setze: (x) => setze(x === 'ja'),
    });
  if (f?.typ === 'auswahl' && !String(v ?? '').includes('{'))
    return wahlWert({
      id,
      label,
      wert: String(v ?? ''),
      text,
      optionen: [
        { id: '', label: t('automatisierung.satz.leer.wert') },
        ...(f.optionen ?? []).map((o) => ({ id: o, label: optionText(f, o) })),
      ],
      setze,
    });
  return eingabeWert({
    id,
    label,
    text,
    breit: true,
    eingabe: () => (
      <TextEingabe
        label={label}
        wert={String(v ?? '')}
        setze={setze}
        gruppen={z.gruppen}
        zeilen={f?.typ === 'langtext' ? 3 : 1}
        beispiel={f?.typ === 'datum' ? z.datum : undefined}
      />
    ),
  });
}

/** „Status auf wird geprüft, Notiz auf …“ mit einem Platz für ein weiteres Feld. */
function zuweisungen(z: Zuweisung): Teil[] {
  const keys = Object.keys(z.werte);
  const frei = z.waehlbar.filter((f) => !keys.includes(f.key)).map((f) => ({ id: f.key, label: feldLabel(f) }));
  const eintraege = keys.map((key) => {
    const f = z.felder.find((x) => x.key === key);
    return satz('dann.zuweisung', {
      feld: wahlWert({
        id: `feld-${key}`,
        label: t('automatisierung.satz.frage.feld'),
        wert: key,
        text: f ? feldLabel(f) : key,
        optionen: [...(f ? [{ id: key, label: feldLabel(f) }] : []), ...frei],
        setze: (neu) => neu !== key && z.setze(tausche(z.werte, key, neu)),
        fuss:
          keys.length > 1
            ? (zu) => (
                <Knopf
                  groesse="klein"
                  symbol="schliessen"
                  onClick={() => {
                    zu();
                    z.setze(Object.fromEntries(Object.entries(z.werte).filter(([k]) => k !== key)));
                  }}>
                  {t('automatisierung.satz.feld-nicht-setzen')}
                </Knopf>
              )
            : undefined,
      }),
      wert: wertWert(z, key),
    });
  });
  const dazu = wahlWert({
    id: 'dazu',
    label: t('automatisierung.satz.frage.feld'),
    leer: t(keys.length ? 'automatisierung.satz.feld-dazu' : 'automatisierung.satz.leer.feld'),
    wert: null,
    optionen: frei,
    setze: (key) => z.setze({ ...z.werte, [key]: z.waehlbar.find((f) => f.key === key)?.typ === 'janein' ? true : '' }),
  });
  if (!keys.length) return [dazu];
  return frei.length ? [...aufzaehlung(eintraege), ' ', { ...dazu, empty: false }] : aufzaehlung(eintraege);
}

export function feldSatz(d: Extract<DannKarte, { art: 'feld' }>, u: Umfeld, setze: (d: DannKarte) => void): Teil[] {
  // Berechnete Felder (#1034) schreibt nur ihr Paket, zusammengesetzte (#1050) bildet Ablago – beide nicht zur Wahl.
  const felder = (u.typ?.felder ?? []).filter((f) => f.typ !== 'passwort' && f.typ !== 'zusammengesetzt');
  return satz('dann.feld', {
    zuweisungen: zuweisungen({
      werte: d.werte,
      setze: (werte) => setze({ ...d, werte }),
      felder,
      waehlbar: felder.filter((f) => !f.berechnetVon),
      gruppen: platzhalterGruppen(u.wenn, u.typ),
      datum: t('automatisierung.ui.karte.dann.feld.datum'),
    }),
  });
}

export function verknuepftSatz(d: DannVerknuepft, u: Umfeld, setze: (d: DannKarte) => void): Teil[] {
  const verweise = (u.typ?.felder ?? []).filter((f) => f.typ === 'referenz' && !jedeMappe(f) && zieleVon(f).length > 0);
  const felder = gemeinsameFelder(verknuepfteTypen(d, u.typ, u.k.typen).ziele.map((z) => z.felder));
  return satz(d.ueber ? 'dann.verknuepft' : 'dann.verknuepft.offen', {
    ueber: wahlWert({
      id: 'ueber',
      label: t('automatisierung.ui.karte.dann.verknuepft.ueber'),
      leer: t('automatisierung.satz.leer.verweisfeld'),
      wert: d.ueber,
      text: d.ueber,
      optionen: verweise.map((f) => ({ id: f.key, label: feldLabel(f) })),
      setze: (ueber) => setze({ ...d, ueber, werte: {} }),
      hinweis: verweise.length
        ? t('automatisierung.ui.karte.dann.verknuepft.text')
        : t('automatisierung.ui.karte.dann.verknuepft.ohne-verweis'),
    }),
    zuweisungen: zuweisungen({
      werte: d.werte,
      setze: (werte) => setze({ ...d, werte }),
      felder,
      waehlbar: felder.filter((f) => setzbar(f)),
      gruppen: platzhalterGruppen(u.wenn, u.typ),
      datum: t('automatisierung.ui.karte.dann.verknuepft.datum'),
    }),
    nurwenn: wahlWert({
      id: 'nurwenn',
      label: t('automatisierung.ui.karte.dann.verknuepft.nur-wenn'),
      wert: d.nurWenn ?? 'immer',
      optionen: NUR_WENN.map((id) => ({ id, label: t.frei(`automatisierung.ui.karte.dann.verknuepft.nur-wenn.${id}`) })),
      setze: (x) => {
        const { nurWenn: _alt, ...rest } = d;
        setze(x === 'immer' ? rest : { ...rest, nurWenn: x as NurWenn });
      },
    }),
  });
}
