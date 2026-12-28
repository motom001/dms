/** Bereich „Neue Mappe“ einer Ansicht (#2651): Felder und Werte, mit denen eine hier angelegte Mappe beginnt. */
import { useState } from 'react';
import { feldLabel } from '../../../../shared/src/beschriftung';
import { ausgeblendeteFelder } from '../../../../shared/src/darstellung';
import type { Feld as FeldDef, Mappentyp, Wert, Werte } from '../../../../shared/src/model';
import { heuteIn, sichtVorbelegung, vorbelegbareFelder, type Sicht, type SichtDaten } from '../../../../shared/src/sichten';
import type { Bezuege } from '../../api/mappen';
import { FeldEingabe } from '../../ablage/mappe-formular/FeldEingabe';
import { Bereich, Feld, Knopf, type Klappe } from '../../bausteine';
import { useDaten } from '../../daten';
import { useKonto } from '../../konto';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { ausRoh, zuRoh, type Roh, type RohWerte } from '../../werte';

const gleich = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Felder, die sich schon aus den Bedingungen ergeben – ohne die eigenen Werte. */
function useVonSelbst(e: SichtDaten, typ: Mappentyp | undefined): FeldDef[] {
  const d = useDaten();
  const { ich } = useKonto();
  if (!typ) return [];
  const probe: Sicht = { ...e, vorbelegung: null, id: 'entwurf', elternId: null, erstellt: '', geaendert: '' };
  const werte = sichtVorbelegung([probe], probe.id, typ, { heute: heuteIn(), ich: ich.id, merkmale: d.zaehler.merkmale });
  return typ.felder.filter((f) => f.key in werte);
}

export function NeueMappeWerte({
  e,
  setE,
  typen,
  klappe,
}: {
  e: SichtDaten;
  setE: (f: (x: SichtDaten) => SichtDaten) => void;
  /** Mappentypen der Ansicht samt Unteransichten: Nur mit genau einem lassen sich dort Mappen anlegen. */
  typen: Mappentyp[];
  klappe: Klappe;
}) {
  const typ = typen.length === 1 ? typen[0] : undefined;
  const vonSelbst = useVonSelbst(e, typ);
  const anzahl = Object.keys(e.vorbelegung ?? {}).length;
  return (
    <Bereich
      id="neue-mappe"
      titel={t('werkbank.sichten.neue-mappe.titel')}
      klappe={klappe}
      kurz={anzahl ? t('werkbank.sichten.neue-mappe.kurz', { anzahl }) : t('werkbank.sichten.keine')}
      beschreibung={typ ? t('werkbank.sichten.neue-mappe.text') : undefined}>
      {!typ ? (
        <p className="leise">{t('werkbank.sichten.neue-mappe.nur-ein-typ')}</p>
      ) : (
        <>
          {vonSelbst.length > 0 && (
            <p>{t('werkbank.sichten.neue-mappe.von-selbst', { felder: vonSelbst.map((f) => feldLabel(f)).join(', ') })}</p>
          )}
          <Werteliste
            key={typ.id}
            typ={typ}
            werte={e.vorbelegung ?? {}}
            setze={(f) => setE((x) => ({ ...x, vorbelegung: f(x.vorbelegung ?? {}) }))}
          />
        </>
      )}
    </Bereich>
  );
}

/** Die gewählten Felder mit ihrer Eingabe wie an der Mappe, darunter „Feld ausfüllen“. */
function Werteliste({ typ, werte, setze }: { typ: Mappentyp; werte: Werte; setze: (f: (w: Werte) => Werte | null) => void }) {
  const [bekannt, setBekannt] = useState<Bezuege>({});
  // Eben gewählte Felder ohne Wert und halb getippte Eingaben: nur hier, gespeichert wird erst ein ganzer Wert.
  const [offen, setOffen] = useState<string[]>([]);
  const [getippt, setGetippt] = useState<RohWerte>({});
  const aus = ausgeblendeteFelder(typ);
  const moeglich = vorbelegbareFelder(typ);
  const gewaehlt = moeglich.filter((f) => f.key in werte || offen.includes(f.key));
  const frei = moeglich.filter((f) => !gewaehlt.includes(f) && !aus.has(f.key));
  const ohne = (w: Werte, k: string) => {
    const rest = Object.fromEntries(Object.entries(w).filter(([x]) => x !== k));
    return Object.keys(rest).length ? rest : null;
  };
  const setzeWert = (k: string, w: Wert) => setze((x) => (gleich(w, null) || gleich(w, []) ? ohne(x, k) : { ...x, [k]: w }));
  /** Getipptes gilt, solange es zum gespeicherten Wert passt – nach „Verwerfen“ zählt wieder der Wert. */
  const rohVon = (f: FeldDef): Roh => {
    const r = getippt[f.key];
    const w = f.key in werte ? werte[f.key] : null;
    return r !== undefined && (gleich(ausRoh(f, r), w) || (w === null && gleich(ausRoh(f, r), []))) ? r : zuRoh(f, w);
  };
  return (
    <>
      {gewaehlt.length > 0 && (
        <ul className="wertliste">
          {gewaehlt.map((f) => (
            <li key={f.key}>
              <FeldEingabe
                // Ohne „(optional)“: Wer das Feld hier wählt, will es ausfüllen.
                feld={{ ...f, pflicht: true }}
                roh={rohVon(f)}
                setze={(r) => {
                  setOffen((x) => (x.includes(f.key) ? x : [...x, f.key]));
                  setGetippt((x) => ({ ...x, [f.key]: r }));
                  setzeWert(f.key, ausRoh(f, r));
                }}
                bekannt={bekannt}
                merke={(id, b) => setBekannt((x) => (x[id]?.titel === b.titel ? x : { ...x, [id]: b }))}
                neuesFormular={() => null}
              />
              <Knopf
                nurSymbol={t('werkbank.sichten.neue-mappe.entfernen', { feld: feldLabel(f) })}
                onClick={() => {
                  setOffen((x) => x.filter((k) => k !== f.key));
                  setze((x) => ohne(x, f.key));
                }}>
                <Symbol name="schliessen" />
              </Knopf>
            </li>
          ))}
        </ul>
      )}
      {frei.length > 0 && (
        <Feld beschriftung={t('werkbank.sichten.neue-mappe.dazu')} className="wertliste-dazu">
          <select
            value=""
            onChange={(ev) => {
              const f = frei.find((x) => x.key === ev.target.value);
              if (!f) return;
              setOffen((x) => [...x, f.key]);
              // Ja/Nein beginnt mit „ja“: Sonst stünde ein leerer Haken da, der noch nichts bedeutet.
              if (f.typ === 'janein') setzeWert(f.key, true);
            }}>
            <option value="">{t('werkbank.sichten.neue-mappe.waehlen')}</option>
            {frei.map((f) => (
              <option key={f.key} value={f.key}>
                {feldLabel(f)}
              </option>
            ))}
          </select>
        </Feld>
      )}
    </>
  );
}
