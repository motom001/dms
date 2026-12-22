import type { CardValue } from '@basis-app/ui';
import {
  AUSSEN_GRENZEN,
  EREIGNIS_PERSON,
  istEmailFeld,
  PERSONEN_IM_EREIGNIS,
  zeigtAufPersonen,
  type Empfaenger,
  type MailEmpfaenger,
} from '../../../../../shared/src/automatisierung';
import { Auswahl, Feld, Knopf, type AuswahlGruppe } from '../../../bausteine';
import { t } from '../../../sprache';
import { Symbol } from '../../../Symbol';
import { useAbStufe } from '../../stufe';
import { ohneMappeWenn } from '../hilfen';
import { eingabeWert, type Umfeld } from './satz';

/** Wer etwas bekommt (#675, als Satz #2310): Personen, Rollen, Felder der Mappe, Personen aus dem Ereignis, Adressen. */

const schluessel = (e: MailEmpfaenger) =>
  e.art === 'feld' || e.art === 'ereignis'
    ? `${e.art}:${e.feld}`
    : e.art === 'ersteller'
      ? 'ersteller:'
      : `${e.art}:${e.art === 'adresse' ? e.adresse : e.id}`;

function ausSchluessel(s: string): Empfaenger {
  const [art, ...rest] = s.split(':');
  const wert = rest.join(':');
  if (art === 'feld' || art === 'ereignis') return { art, feld: wert };
  return art === 'ersteller' ? { art } : { art: art as 'person' | 'rolle', id: wert };
}

/** Name eines Empfängers im Satz („an …“); `form` wählt eine andere Beugung, z. B. „Favorit von …“. */
function empfaengerName(e: MailEmpfaenger, { typ, k }: Pick<Umfeld, 'typ' | 'k'>, form: 'an' | 'von' = 'an'): string {
  if (e.art === 'adresse') return e.adresse || '…';
  if (e.art === 'person') return k.benutzer.find((b) => b.id === e.id)?.name ?? '?';
  const name =
    e.art === 'rolle'
      ? (k.rollen.find((r) => r.id === e.id)?.name ?? '?')
      : e.art === 'ereignis'
        ? (EREIGNIS_PERSON[e.feld] ?? e.feld)
        : e.art === 'feld'
          ? (typ?.felder.find((f) => f.key === e.feld)?.label ?? e.feld)
          : '';
  if (e.art === 'rolle' && e.einer) return t('automatisierung.satz.an.rolle-einer', { name });
  return t.frei(`automatisierung.satz.${form}.${e.art}`, { name });
}

/** Alle wählbaren Empfänger, gruppiert; `email` nimmt E-Mail-Felder der Mappe dazu (#671). */
function wahl({ wenn, typ, k }: Umfeld, email: boolean): AuswahlGruppe[] {
  // Werkbank-Karten (#677) haben keine Mappe: kein Ersteller, keine Felder.
  const felder = ohneMappeWenn(wenn) ? [] : (typ?.felder ?? []);
  const personen = felder.filter((f) => zeigtAufPersonen(f, k.typen));
  const adressen = email ? felder.filter((f) => istEmailFeld(f)) : [];
  const gruppe = (title: string, items: Array<{ id: string; label: string }>) => (items.length ? [{ title, items }] : []);
  return [
    ...(ohneMappeWenn(wenn) ? [] : [{ items: [{ id: 'ersteller:', label: t('automatisierung.ui.empfaenger.ersteller') }] }]),
    ...gruppe(
      t('automatisierung.ui.empfaenger.ereignis'),
      (PERSONEN_IM_EREIGNIS[wenn.art] ?? []).map((p) => ({ id: `ereignis:${p}`, label: EREIGNIS_PERSON[p] ?? p })),
    ),
    ...gruppe(
      t('automatisierung.ui.empfaenger.felder'),
      personen.map((f) => ({ id: `feld:${f.key}`, label: f.label })),
    ),
    ...gruppe(
      t('automatisierung.ui.karte.dann.email.felder'),
      adressen.map((f) => ({ id: `feld:${f.key}`, label: f.label })),
    ),
    ...gruppe(
      t('automatisierung.ui.empfaenger.personen'),
      k.benutzer.filter((b) => b.aktiv !== false).map((b) => ({ id: `person:${b.id}`, label: b.name })),
    ),
    ...gruppe(
      t('automatisierung.ui.empfaenger.rollen'),
      k.rollen.map((r) => ({ id: `rolle:${r.id}`, label: r.name })),
    ),
  ];
}

/** Genau eine Person oder Rolle, z. B. „Favorit von …“. */
export function einEmpfaenger(e: Empfaenger, u: Umfeld, setze: (e: Empfaenger) => void): CardValue {
  const gewaehlt = !(e.art === 'person' && !e.id);
  return eingabeWert({
    id: 'von',
    label: t('automatisierung.satz.frage.wer'),
    text: gewaehlt ? empfaengerName(e, u, 'von') : '',
    leer: t('automatisierung.satz.leer.wem'),
    eingabe: (zu) => (
      <Auswahl
        inline
        beschriftung={t('automatisierung.satz.frage.wer')}
        value={schluessel(e)}
        gruppen={wahl({ ...u, wenn: { art: 'mappe.angelegt' } }, false)}
        waehle={(x) => {
          setze(ausSchluessel(x.id));
          zu();
        }}
      />
    ),
  });
}

/** `email` erlaubt dazu Adressen und E-Mail-Felder; `aufgabe` je Rolle die Wahl „einer für alle“ oder „jedem eine“ (#2245). */
type Empfaengerart = 'personen' | 'email' | 'aufgabe';

/** Einer oder mehrere Empfänger. */
export function empfaengerWert<E extends MailEmpfaenger>(
  liste: E[],
  u: Umfeld,
  setze: (e: E[]) => void,
  art: Empfaengerart = 'personen',
): CardValue {
  const da = liste.filter((e) => !(e.art === 'person' && !e.id));
  return eingabeWert({
    id: 'empfaenger',
    label: t('automatisierung.satz.frage.wer-bekommt'),
    text: da.map((e) => empfaengerName(e, u)).join(', '),
    leer: t('automatisierung.satz.leer.an-wen'),
    breit: true,
    eingabe: () => <EmpfaengerListe liste={da} u={u} setze={(x) => setze(x as E[])} art={art} />,
  });
}

function EmpfaengerListe({
  liste,
  u,
  setze,
  art,
}: {
  liste: MailEmpfaenger[];
  u: Umfeld;
  setze: (e: MailEmpfaenger[]) => void;
  art: Empfaengerart;
}) {
  const email = art === 'email';
  const mitWahl = useAbStufe('selbstaendig');
  const eigene = new Set(u.k.rollen.filter((r) => !r.system).map((r) => r.id));
  const neu = (e: Empfaenger): Empfaenger => (art === 'aufgabe' && e.art === 'rolle' && eigene.has(e.id) ? { ...e, einer: true } : e);
  const schon = new Set(liste.map(schluessel));
  const voll = email && liste.length >= AUSSEN_GRENZEN.an;
  return (
    <>
      {liste.length > 0 && (
        <ul className="satz-liste">
          {liste.map((e, i) => (
            <li key={e.art === 'adresse' ? `adresse${i}` : schluessel(e)}>
              {e.art === 'adresse' ? (
                <Feld beschriftung={t('automatisierung.ui.karte.dann.email.adresse.feld')} beschriftungVerbergen>
                  <input
                    type="email"
                    value={e.adresse}
                    placeholder="lena@example.org"
                    onChange={(x) => setze(liste.map((y, j) => (j === i ? { art: 'adresse', adresse: x.target.value } : y)))}
                  />
                </Feld>
              ) : (
                <span>{empfaengerName(e, u)}</span>
              )}
              {art === 'aufgabe' && e.art === 'rolle' && eigene.has(e.id) && mitWahl && (
                <Feld
                  beschriftung={t('automatisierung.satz.rolle.wahl', { name: u.k.rollen.find((r) => r.id === e.id)?.name ?? '' })}
                  beschriftungVerbergen>
                  <select
                    value={e.einer ? 'einer' : 'jeder'}
                    onChange={(x) =>
                      setze(
                        liste.map((y, j) =>
                          j === i ? { art: 'rolle', id: e.id, ...(x.target.value === 'einer' ? { einer: true } : {}) } : y,
                        ),
                      )
                    }>
                    <option value="einer">{t('automatisierung.satz.rolle.einer')}</option>
                    <option value="jeder">{t('automatisierung.satz.rolle.jeder')}</option>
                  </select>
                </Feld>
              )}
              <Knopf
                groesse="klein"
                nurSymbol={t('automatisierung.satz.entfernen', { name: empfaengerName(e, u) })}
                onClick={() => setze(liste.filter((_, j) => j !== i))}>
                <Symbol name="schliessen" />
              </Knopf>
            </li>
          ))}
        </ul>
      )}
      {!voll && (
        <Auswahl
          inline
          beschriftung={t('automatisierung.satz.frage.wer-bekommt')}
          gruppen={wahl(u, email)
            .map((g) => ({ ...g, items: g.items.filter((x) => !schon.has(x.id)) }))
            .filter((g) => g.items.length)}
          waehle={(x) => setze([...liste, neu(ausSchluessel(x.id))])}
        />
      )}
      {email && !voll && (
        <Knopf groesse="klein" onClick={() => setze([...liste, { art: 'adresse', adresse: '' }])}>
          {t('automatisierung.satz.adresse-hinzu')}
        </Knopf>
      )}
      {email && <p className="leise klein">{t('automatisierung.ui.karte.dann.email.an.hilfe')}</p>}
      {email && liste.some((e) => e.art === 'feld') && <p className="leise klein">{t('automatisierung.ui.karte.dann.email.an.feld')}</p>}
    </>
  );
}
