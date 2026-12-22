import {
  AUTOMATISIERUNG_GRENZEN,
  FUER_WEN,
  paketKarteLeer,
  type DannAuskunft,
  type DannKarte,
  type KontextPaket,
} from '../../../../../shared/src/automatisierung';
import { feldLabel } from '../../../../../shared/src/beschriftung';
import { Feld } from '../../../bausteine';
import { t } from '../../../sprache';
import { platzhalterGruppen } from '../../AutomatisierungAussen';
import { RollenWahl } from '../../RollenWahl';
import { ohneMappeWenn } from '../hilfen';
import { emailSatz, urlSatz, UrlZusatz } from './aussen';
import { empfaengerWert } from './empfaenger';
import { feldSatz, verknuepftSatz } from './felder';
import { eingabeWert, satz, TextEingabe, wahlWert, zahlWert, zitat, type Teil, type Umfeld } from './satz';

/** Eine Dann- oder Sonst-Karte als Satz (#676–#680, #2310): „Gib die Aufgabe „Bitte prüfen“ an Petra, fällig in 7 Tagen.“ */

type Setze = (d: DannKarte) => void;
type Karte<A extends DannKarte['art']> = Extract<DannKarte, { art: A }>;

function aufgabeSatz(d: Karte<'aufgabe'>, u: Umfeld, setze: Setze): Teil[] {
  const [allgemein, ...rest] = platzhalterGruppen(u.wenn, u.typ);
  // „dich“ oder der Name der Rolle (#2245) – nur diese Karte kennt ihre Empfänger.
  const fuerWen = { key: FUER_WEN, text: t('automatisierung.ui.karte.dann.aufgabe.fuer-wen') };
  const gruppen = [{ ...allgemein, eintraege: [...allgemein.eintraege, fuerWen] }, ...rest];
  const frist = u.wenn.art === 'datum';
  return satz(`dann.${d.als === 'aufgabe' ? (frist ? 'frist' : 'aufgabe') : 'benachrichtigung'}`, {
    als: wahlWert({
      id: 'als',
      label: t('automatisierung.satz.frage.als'),
      wert: d.als,
      optionen: (['aufgabe', 'benachrichtigung'] as const).map((id) => ({
        id,
        label: t.frei(`automatisierung.karte.aufgabe.als-${id}`),
        hint: t.frei(`automatisierung.satz.als.${id}`),
      })),
      setze: (x) => setze({ ...d, als: x === 'aufgabe' ? 'aufgabe' : 'benachrichtigung' }),
      hinweis: d.als === 'aufgabe' && frist ? t('automatisierung.ui.karte.dann.aufgabe.frist') : undefined,
    }),
    text: eingabeWert({
      id: 'text',
      label: t('automatisierung.ui.karte.dann.aufgabe.text'),
      text: zitat(d.text, gruppen),
      leer: t('automatisierung.satz.leer.text'),
      breit: true,
      eingabe: () => (
        <TextEingabe
          label={t('automatisierung.ui.karte.dann.aufgabe.text')}
          wert={d.text}
          setze={(text) => setze({ ...d, text })}
          max={AUTOMATISIERUNG_GRENZEN.text}
          gruppen={gruppen}
          hinweis={
            ohneMappeWenn(u.wenn)
              ? t('automatisierung.ui.karte.dann.aufgabe.ohne-mappe')
              : t('automatisierung.ui.karte.dann.aufgabe.rechte')
          }
        />
      ),
    }),
    empfaenger: empfaengerWert(d.empfaenger, u, (empfaenger) => setze({ ...d, empfaenger }), d.als === 'aufgabe' ? 'aufgabe' : 'personen'),
    faellig: zahlWert({
      id: 'faellig',
      label: t('automatisierung.ui.karte.dann.aufgabe.faellig'),
      text: d.faellig == null ? t('automatisierung.satz.faellig.ohne') : t('automatisierung.satz.faellig', { anzahl: d.faellig }),
      wert: d.faellig,
      min: 0,
      max: 3650,
      setze: (faellig) => setze({ ...d, faellig }),
    }),
  });
}

/** Auskunftsanfrage melden oder zurückziehen (#669): Person, Eingang und Kanal aus Feldern der Mappe. */
function auskunftSatz(d: DannAuskunft, u: Umfeld, setze: Setze): Teil[] {
  const felder = u.typ?.felder ?? [];
  const option = (f: (typeof felder)[number]) => ({ id: f.key, label: feldLabel(f) });
  const mit = (k: 'eingang' | 'kanal', v: string) => {
    const { [k]: _alt, ...rest } = d;
    setze(v ? { ...rest, [k]: v } : rest);
  };
  return satz(`dann.auskunft.${d.was}`, {
    was: wahlWert({
      id: 'was',
      label: t('automatisierung.ui.karte.dann.auskunft.was'),
      wert: d.was,
      optionen: (['melden', 'zurueckziehen'] as const).map((id) => ({
        id,
        label: t.frei(`automatisierung.ui.karte.dann.auskunft.was.${id}`),
      })),
      setze: (x) => setze({ ...d, was: x === 'zurueckziehen' ? 'zurueckziehen' : 'melden' }),
      hinweis: t.frei(`automatisierung.ui.karte.dann.auskunft.text.${d.was}`),
    }),
    person: wahlWert({
      id: 'person',
      label: t('automatisierung.ui.karte.dann.auskunft.person'),
      leer: t('automatisierung.satz.leer.verweisfeld'),
      wert: d.person,
      text: d.person,
      optionen: felder.filter((f) => f.typ === 'referenz').map(option),
      setze: (person) => setze({ ...d, person }),
    }),
    eingang: wahlWert({
      id: 'eingang',
      label: t('automatisierung.ui.karte.dann.auskunft.eingang'),
      wert: d.eingang,
      text: d.eingang ?? undefined,
      optionen: [
        { id: '', label: t('automatisierung.ui.karte.dann.auskunft.eingang.heute') },
        ...felder.filter((f) => f.typ === 'datum').map(option),
      ],
      setze: (x) => mit('eingang', x),
    }),
    kanal: wahlWert({
      id: 'kanal',
      label: t('automatisierung.ui.karte.dann.auskunft.kanal'),
      wert: d.kanal,
      text: d.kanal ?? undefined,
      optionen: [
        { id: '', label: t('automatisierung.ui.karte.dann.auskunft.kanal.ohne') },
        ...felder.filter((f) => f.typ !== 'passwort' && f.typ !== 'tabelle').map(option),
      ],
      setze: (x) => mit('kanal', x),
    }),
  });
}

/** Wer Favoriten-Änderungen bekommt und die Vorgabe für neue Benutzer (#1001). */
function favoritenSatz(d: Karte<'favoriten'>, u: Umfeld, setze: Setze): Teil[] {
  const namen = (d.rollen ?? []).map((r) => u.k.rollen.find((x) => x.id === r)?.name ?? '?').join(', ');
  return satz('dann.favoriten', {
    rollen: eingabeWert({
      id: 'rollen',
      label: t('automatisierung.ui.karte.dann.favoriten.rollen'),
      text: namen ? t('automatisierung.satz.favoriten.nur', { rollen: namen }) : t('automatisierung.satz.favoriten.alle'),
      breit: true,
      eingabe: () => (
        <RollenWahl
          beschriftung={t('automatisierung.ui.karte.dann.favoriten.rollen')}
          rollen={u.k.rollen}
          gewaehlt={d.rollen ?? []}
          setze={(neu) => setze({ ...d, rollen: neu.length ? neu : undefined })}
          hinweis={t('automatisierung.ui.karte.dann.favoriten.rollen.hilfe')}
        />
      ),
    }),
    vorgabe: wahlWert({
      id: 'vorgabe',
      label: t('automatisierung.satz.frage.vorgabe'),
      wert: d.vorgabe === false ? 'aus' : 'an',
      optionen: (['an', 'aus'] as const).map((id) => ({ id, label: t.frei(`automatisierung.satz.vorgabe.${id}`) })),
      setze: (x) => setze({ ...d, vorgabe: x === 'aus' ? false : undefined }),
      hinweis: t('automatisierung.ui.karte.dann.favoriten.vorgabe.hilfe'),
    }),
  });
}

const anmeldeschutzSatz = (d: Karte<'anmeldeschutz'>, setze: Setze): Teil[] =>
  satz('dann.anmeldeschutz', {
    was: wahlWert({
      id: 'was',
      label: t('automatisierung.ui.karte.dann.anmeldeschutz.was'),
      wert: d.was,
      optionen: (['sammel', 'konto'] as const).map((id) => ({
        id,
        label: t.frei(`automatisierung.satz.anmeldeschutz.${id}`),
      })),
      setze: (x) => setze({ ...d, was: x === 'konto' ? 'konto' : 'sammel' }),
      hinweis: t.frei(`automatisierung.ui.karte.dann.anmeldeschutz.${d.was}.text`),
    }),
  });

/** Karten aus dem Paket (#680) mit Namen, dazu die Kennungen der mitgelieferten Automatisierungen und die gewählte. */
function aufgabenWahl(p: KontextPaket | undefined, aufgabe: string | null) {
  const karten = p?.karten ?? [];
  const kennungen = [...new Set([...(p?.aufgaben ?? []), ...(aufgabe ? [aufgabe] : [])])].filter(
    (x) => !karten.some((c) => c.schluessel === x),
  );
  return {
    karte: karten.find((c) => c.schluessel === aufgabe),
    optionen: [
      { id: '', label: t('automatisierung.ui.karte.dann.paket.ohne-aufgabe'), text: t('automatisierung.satz.uebliche-aufgabe') },
      ...karten.map((c) => ({ id: c.schluessel, label: c.name })),
      ...kennungen.map((id) => ({ id, label: id })),
    ],
  };
}

/**
 * „Paket nach Zeitplan ausführen“ (#1082) oder eine Karte aus einem Paket (#680) mit ihren Feldern. Eine mitgelieferte
 * Automatisierung ruft nur ihr eigenes Paket – es steht dann fest im Satz.
 */
function paketSatz(d: Karte<'paket'>, u: Umfeld, setze: Setze): Teil[] {
  const pakete = u.k.pakete ?? [];
  const eigenes = u.a?.herkunft === 'paket' ? (u.a.paketId ?? '') : null;
  const ziel = eigenes ?? d.paket;
  const gewaehlt = pakete.find((p) => p.id === ziel);
  const { karte, optionen } = aufgabenWahl(gewaehlt, d.aufgabe ?? null);
  const setzeWert = (s: string, w: string | number | boolean | null) => {
    const { [s]: _alt, ...rest } = d.werte ?? {};
    setze({ ...d, werte: w === null || w === '' ? rest : { ...rest, [s]: w } });
  };
  const felder = (karte?.felder ?? []).flatMap((f): Teil[] => {
    const v = d.werte?.[f.schluessel];
    return satz('dann.paket.feld', {
      name: f.name,
      wert:
        f.typ === 'janein'
          ? wahlWert({
              id: `wert-${f.schluessel}`,
              label: f.name,
              wert: v === true ? 'ja' : 'nein',
              optionen: [
                { id: 'ja', label: t('automatisierung.ui.ja') },
                { id: 'nein', label: t('automatisierung.ui.nein') },
              ],
              setze: (x) => setzeWert(f.schluessel, x === 'ja'),
            })
          : eingabeWert({
              id: `wert-${f.schluessel}`,
              label: f.name,
              text: String(v ?? ''),
              leer: t('automatisierung.satz.ohne-angabe'),
              eingabe: () => (
                <Feld beschriftung={f.name} beschriftungVerbergen>
                  <input
                    type={f.typ === 'zahl' ? 'number' : 'text'}
                    value={String(v ?? '')}
                    onChange={(x) =>
                      setzeWert(f.schluessel, f.typ === 'zahl' && x.target.value !== '' ? Number(x.target.value) : x.target.value)
                    }
                  />
                </Feld>
              ),
            }),
    });
  });
  return [
    ...satz('dann.paket', {
      paket:
        eigenes !== null
          ? { id: 'paket', label: '', text: gewaehlt?.name ?? ziel }
          : wahlWert({
              id: 'paket',
              label: t('automatisierung.ui.karte.dann.paket.paket'),
              leer: t('automatisierung.satz.leer.paket'),
              wert: ziel,
              text: ziel,
              optionen: pakete.filter((p) => p.zeitplan || p.id === ziel).map((p) => ({ id: p.id, label: p.name })),
              setze: (paket) => setze({ ...d, paket, aufgabe: null }),
              hinweis: t(
                pakete.some((p) => p.zeitplan) ? 'automatisierung.ui.karte.dann.paket.text' : 'automatisierung.ui.karte.dann.paket.keine',
              ),
            }),
      aufgabe: wahlWert({
        id: 'aufgabe',
        label: t('automatisierung.ui.karte.dann.paket.aufgabe'),
        wert: d.aufgabe,
        optionen,
        setze: (x) => setze({ ...d, aufgabe: x || null, werte: undefined }),
      }),
    }),
    ...felder,
  ];
}

export function dannSatz(d: DannKarte, u: Umfeld, setze: Setze): Teil[] {
  switch (d.art) {
    case 'aufgabe':
      return aufgabeSatz(d, u, setze);
    case 'feld':
      return feldSatz(d, u, setze);
    case 'feld_verknuepft':
      return verknuepftSatz(d, u, setze);
    case 'auskunft':
      return auskunftSatz(d, u, setze);
    case 'favoriten':
      return favoritenSatz(d, u, setze);
    case 'anmeldeschutz':
      return anmeldeschutzSatz(d, setze);
    case 'paket':
      return paketSatz(d, u, setze);
    case 'url':
      return urlSatz(d, u, setze);
    case 'email':
      return emailSatz(d, u, setze);
    default:
      return satz(`dann.${d.art}`);
  }
}

/** Was nicht in den Satz passt: Hilfe einer Karte aus einem Paket, Geheimnis und Hinweise von „URL aufrufen“. */
export function dannZusatz(d: DannKarte, u: Umfeld) {
  if (d.art === 'url') return <UrlZusatz d={d} u={u} />;
  if (d.art !== 'paket') return null;
  const paket = u.a?.herkunft === 'paket' ? u.a.paketId : d.paket;
  const hilfe = u.k.pakete?.find((p) => p.id === paket)?.karten?.find((c) => c.schluessel === d.aufgabe)?.hilfe;
  return hilfe ? <p className="leise klein">{hilfe}</p> : null;
}

/** Warum eine Karte gerade nichts täte, obwohl sie gültig ist: nach außen gesperrt (#1564), Paket fehlt (#1082). */
export function dannHindernis(d: DannKarte, u: Umfeld): string | null {
  if ((d.art === 'url' || d.art === 'email') && u.k.nachAussen?.frei === false) return u.k.nachAussen.grund ?? null;
  if (d.art !== 'paket') return null;
  const paket = u.a?.herkunft === 'paket' ? u.a.paketId : d.paket;
  return paket ? paketKarteLeer(paket, u.k.pakete ?? []) : null;
}
