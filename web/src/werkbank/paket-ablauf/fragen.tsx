import { FortschrittAnzeige } from '../PaketFortschritt';
import { inMB, type AblaufEingabe, type AblaufErgebnis, type AblaufPlan } from '../../../../shared/src/pakete';
import { beschreibungInSprache, type EinstellungFeld } from '../../../../shared/src/paketeinstellungen';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Aufklapper, Feld, HakenFeld, Knopf, Knopfleiste, Schrittleiste, useSchrittAnfang } from '../../bausteine';
import type { PaketVorschau } from '../../api/pakete';
import { Hilfe } from '../../Hilfe';
import { t } from '../../sprache';
import { HerkunftZeile } from '../Herkunft';
import { NamenskonfliktHinweis } from '../Namenskonflikt';
import { automatisierungHinweis, AutomatisierungenSchalter } from '../PaketAutomatisierungen';
import { DienstHinweis } from '../PaketDienst';
import { Eingabe } from '../PaketEinstellungen';
import { AblaufMeldung } from './auswahl';
import {
  installiere,
  konfliktSichten,
  konfliktTypen,
  leer,
  nochmal,
  useFragen,
  wahlVon,
  type AblaufPaketV,
  type FragenZustand,
} from './fragen-zustand';
import type { PaketVorgabe, PaketWahl } from './kontext';
import {
  ablaufSchritte,
  dienstHeikel,
  kurzfassung,
  nichtsZuEntscheiden,
  ohneNichtErlaubte,
  schritteMitUebersicht,
  zusammengefasst,
  type AblaufSchritt,
  type SchrittEingabe,
} from './schritte';
import { Heikles, mitNamen, PaketRechte, Uebersicht } from './uebersicht';

/**
 * Fragen im Paket-Ablauf (#405; #1279 aus PaketAblauf.tsx gezogen; #1515 in Schritten): jede Frage einmal und nur, wenn
 * sie sich stellt – Herkunft, Rechte, Namen nur bei Konflikten, Beispiele, Automatisierungen, Pflicht-Einstellungen –,
 * je Schritt eine Seite mit der Schrittleiste darüber und unten „Zurück“ und „Weiter: …“ bzw. „Installieren“. Welche
 * Schritte es gibt, steht im Plan des Servers (schritte.ts); der letzte ist die Übersicht (uebersicht.tsx, #2646).
 */

type Z = FragenZustand;
type Plan = AblaufPlan<PaketVorschau>;
const gleich = (a: string | undefined, b: string) => (a ?? '').trim().toLowerCase() === b.toLowerCase();

/** Probleme des Plans und Pakete, die sich nicht laden ließen (#646) – mit „Nochmal versuchen“. */
function Probleme({ z, plan, nochmalLos, ohne }: { z: Z; plan: Plan; nochmalLos(): void; ohne?(ids: string[]): void }) {
  const zuviel = ohneNichtErlaubte(plan.pakete);
  return (
    <>
      {z.probleme.length > 0 && (
        <div className="hinweis schlecht">
          <ul>
            {z.probleme.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          {/* Was „Was Ablago darf“ nicht erlaubt (#2645), hält nur sich selbst auf und was es braucht. */}
          {ohne && zuviel.weg.length > 0 && zuviel.bleibt > 0 && (
            <div className="knoepfe">
              <Knopf gesperrt={z.laeuft} onClick={() => ohne(zuviel.weg)}>
                {t('pakete.ablauf.ohne-diese')}
              </Knopf>
            </div>
          )}
        </div>
      )}
      {/* Ein Paket, das sich nicht laden lässt, hält nur sich selbst und was es braucht auf (#646). */}
      {!!plan.ausgelassen?.length && (
        <div className="hinweis warn stapel" role="status">
          <p>{t('pakete.ablauf.ausgelassen')}</p>
          <ul>
            {plan.ausgelassen.map((a) => (
              <li key={a.id}>
                <strong>{a.name}</strong> {a.version}: {a.grund}
              </li>
            ))}
          </ul>
          <div className="knoepfe">
            <Knopf gesperrt={z.laeuft} onClick={nochmalLos}>
              {t('pakete.ablauf.ausgelassen.nochmal')}
            </Knopf>
          </div>
        </div>
      )}
    </>
  );
}

/** Herkunft (nicht geprüfte Quelle) und erstmals gesetzte Herausgeber (#1084): ein Haken für beides. */
function Herkunft({ z, plan }: { z: Z; plan: Plan }) {
  const ja = [
    plan.herkunftBestaetigen ? t('pakete.ablauf.herkunft.ja') : '',
    z.erstmals.length
      ? t('pakete.ablauf.herausgeber.ja', {
          liste: z.erstmals.map((p) => `${p.name}: ${p.vorschau.herausgeberBestaetigen}`).join(', '),
        })
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const ok = (!plan.herkunftBestaetigen || z.herkunftOk) && (!z.erstmals.length || z.herausgeberOk);
  return (
    <section className="blatt stapel" aria-label={t('pakete.ablauf.herkunft')}>
      <h2 className="h3">{t('pakete.ablauf.herkunft')}</h2>
      {plan.herkunftBestaetigen && <HerkunftZeile p={plan.herkunft} />}
      <div className="hinweis warn" data-fehlt={!ok || undefined}>
        <p>{plan.herkunftBestaetigen ? t('pakete.ablauf.herkunft.text') : t('pakete.ablauf.herausgeber.text')}</p>
        <HakenFeld beschriftung={ja}>
          <input
            type="checkbox"
            checked={ok}
            onChange={(e) => {
              if (plan.herkunftBestaetigen) z.setHerkunftOk(e.target.checked);
              if (z.erstmals.length) z.setHerausgeberOk(e.target.checked);
            }}
          />
        </HakenFeld>
      </div>
    </section>
  );
}

/**
 * Heikle Punkte (Prüfung Sicherheit, Punkt 3) aller Pakete, deren Rechte neu zu erlauben sind – bei mehreren mit Namen.
 * Nennt der Server für ein Paket genau, welche Bereiche an welches Ziel gehen (Dienste im Netz, #1635), steht sein Satz
 * statt des allgemeinen „Schickt Inhalte … an einen Dienst“ da – Text von Ablago, nicht vom Paketautor.
 */
function heikleSaetze(z: Z): string[] {
  const allgemein = t('pakete.ablauf.kurz.ki');
  const je = z.mitCode
    .filter((p) => p.vorschau.laeufer!.bestaetigen)
    .map((p) => {
      const satz = p.vorschau.dienste?.satz;
      const h = kurzfassung(p.vorschau.laeufer!.rechte).heikel.filter((x) => !satz || x !== allgemein);
      return { name: p.name, saetze: [...h, ...(satz ? [satz] : []), ...dienstHeikel(p.vorschau)] };
    });
  return zusammengefasst(je).map((x) => mitNamen(x, z));
}

/**
 * Rechte (#1515): erst in einfachen Sätzen, was jedes Paket tut (feste Texte je Art des Rechts), Heikles mit eigenem
 * Haken, alles im Einzelnen zum Aufklappen. Erlaubt wird mit „Weiter“ bzw. „Installieren“ – das sagt der letzte Satz.
 */
function Rechte({ z, plan, heikel, letzter }: { z: Z; plan: Plan; heikel: string[]; letzter: boolean }) {
  const [details, setDetails] = useState(false);
  const eins = z.mitCode.length === 1;
  return (
    <section className="blatt stapel" aria-label={t('pakete.ablauf.rechte')}>
      <h2 className="h3">
        {t('pakete.ablauf.rechte')} <Hilfe ort="werkbank.pakete.ablauf" />
      </h2>
      <p>{t('pakete.ablauf.rechte.einleitung', { anzahl: z.mitCode.length, name: z.mitCode[0].name })}</p>
      {z.mitCode.map((p) => (
        <div key={p.schluessel} className="pa-kurz">
          {!eins && <h3 className="klein">{p.name}</h3>}
          <ul>
            {kurzfassung(p.vorschau.laeufer!.rechte).saetze.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {!p.vorschau.laeufer!.bestaetigen && <p className="leise klein">{t('pakete.ablauf.rechte.gleich')}</p>}
        </div>
      ))}
      {z.mitCode.map((p) => (
        <DienstHinweis key={p.schluessel} p={p.vorschau.paket} mitName={!eins} />
      ))}
      <Heikles z={z} heikel={heikel} />
      {z.mitCode.some((p) => p.vorschau.laeufer!.rechte.some((r) => r.hilfe === 'pakete.recht.adresse')) && (
        <p className="klein">{t('pakete.ablauf.adresse.hinweis')}</p>
      )}
      <div>
        <Aufklapper offen={details} umschalten={() => setDetails(!details)} steuert="pa-rechte-details">
          {t('pakete.ablauf.rechte.details')}
        </Aufklapper>
        {details && (
          <div id="pa-rechte-details" className="stapel">
            {z.mitCode.map((p) => (
              <PaketRechte key={p.schluessel} p={p} pk={z.pk} />
            ))}
          </div>
        )}
      </div>
      {plan.rechte.bestaetigen && <p className="leise">{t(letzter ? 'pakete.ablauf.rechte.letzter' : 'pakete.ablauf.rechte.weiter')}</p>}
    </section>
  );
}

/** Namen, die es schon gibt (#1123): je Paket neue Namen für Mappentypen und Ansichten. */
function Namen({ z }: { z: Z }) {
  const mitKonflikt = z.pk.filter((p) => konfliktTypen(p).length || konfliktSichten(p).length);
  if (!mitKonflikt.length) return null;
  return (
    <section className="blatt stapel" aria-label={t('pakete.ablauf.namen')}>
      <h2 className="h3">{t('pakete.ablauf.namen')}</h2>
      <p className="leise">{t('pakete.ablauf.namen.text')}</p>
      {mitKonflikt.map((p) => (
        <div key={p.schluessel} className="stapel">
          <h3 className="klein">{p.name}</h3>
          {konfliktTypen(p).map((x) => (
            <div
              key={x.schluessel}
              data-fehlt={leer(z.namen[p.id]?.[x.schluessel]) || gleich(z.namen[p.id]?.[x.schluessel], x.name) || undefined}>
              <Feld
                beschriftung={t('pakete.ablauf.namen.typ', { name: x.name })}
                fehler={gleich(z.namen[p.id]?.[x.schluessel], x.name) ? x.konflikt : undefined}>
                <input
                  value={z.namen[p.id]?.[x.schluessel] ?? ''}
                  onChange={(e) => z.setNamen({ ...z.namen, [p.id]: { ...z.namen[p.id], [x.schluessel]: e.target.value } })}
                />
              </Feld>
            </div>
          ))}
          {konfliktSichten(p).map((x) => (
            <div
              key={x.schluessel}
              data-fehlt={leer(z.sichtNamen[p.id]?.[x.schluessel]) || gleich(z.sichtNamen[p.id]?.[x.schluessel], x.name) || undefined}>
              <Feld
                beschriftung={t('pakete.ablauf.namen.sicht', { name: x.name })}
                fehler={gleich(z.sichtNamen[p.id]?.[x.schluessel], x.name) ? x.konflikt : undefined}>
                <input
                  value={z.sichtNamen[p.id]?.[x.schluessel] ?? ''}
                  onChange={(e) => z.setSichtNamen({ ...z.sichtNamen, [p.id]: { ...z.sichtNamen[p.id], [x.schluessel]: e.target.value } })}
                />
              </Feld>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

/** Beispiel-Mappen: ein Haken für alle, je Paket abwählbar; Zahl und Größe der Beispiel-Dokumente (#878). */
function Beispiele({ z }: { z: Z }) {
  const mit = z.mitBeispielen;
  if (!mit.length) return null;
  return (
    <section className="blatt stapel" aria-label={t('pakete.ablauf.beispiele')}>
      <h2 className="h3">{t('pakete.ablauf.beispiele')}</h2>
      <HakenFeld
        beschriftung={
          mit.length === 1
            ? t('pakete.ablauf.beispiele.eins', { anzahl: mit[0].vorschau.beispiele, name: mit[0].name })
            : t('pakete.ablauf.beispiele.alle', { anzahl: mit.length })
        }>
        <input type="checkbox" checked={z.beispiele} onChange={(e) => z.setBeispiele(e.target.checked)} />
      </HakenFeld>
      {/* Beispiel-Dokumente (#878): wie viele und wie groß, damit niemand von 100 MB überrascht wird. */}
      {mit.some((p) => p.vorschau.beispielDokumente?.anzahl) && (
        <p className="leise klein">
          {t('pakete.ablauf.beispiele.dokumente', {
            anzahl: mit.reduce((n, p) => n + (p.vorschau.beispielDokumente?.anzahl ?? 0), 0),
            mb: inMB(mit.reduce((n, p) => n + (p.vorschau.beispielDokumente?.bytes ?? 0), 0)),
          })}
        </p>
      )}
      {z.beispiele && mit.length > 1 && (
        <details className="pa-je-paket">
          <summary className="klein">{t('pakete.ablauf.beispiele.je')}</summary>
          {mit.map((p) => (
            <HakenFeld
              key={p.schluessel}
              className="klein"
              beschriftung={t('pakete.ablauf.beispiele.paket', { name: p.name, anzahl: p.vorschau.beispiele })}>
              <input
                type="checkbox"
                checked={!z.ohneBeispiele.includes(p.id)}
                onChange={(e) =>
                  z.setOhneBeispiele(e.target.checked ? z.ohneBeispiele.filter((x) => x !== p.id) : [...z.ohneBeispiele, p.id])
                }
              />
            </HakenFeld>
          ))}
        </details>
      )}
    </section>
  );
}

/** Mitgelieferte Automatisierungen (#1174): Schalter statt Haken – angelegt werden alle, gewählt wird, welche gleich laufen. */
function Automatisierungen({ z }: { z: Z }) {
  if (!z.mitAutomatisierungen.length) return null;
  return (
    <section className="blatt stapel" aria-label={t('pakete.ablauf.automatisierungen')}>
      <h2 className="h3">{t('pakete.ablauf.automatisierungen')}</h2>
      <AutomatisierungenSchalter
        aus={z.ohneAutomatisierung}
        setAus={z.setOhneAutomatisierung}
        liste={z.mitAutomatisierungen.flatMap((p) =>
          (p.vorschau.automatisierungen ?? [])
            .filter((a) => a.neu)
            .map((a) => ({
              schluessel: `${p.id}|${a.schluessel}`,
              name: a.name,
              hinweis: automatisierungHinweis(a, p.vorschau.mitkommt, [t('pakete.ablauf.automatisierungen.paket', { name: p.name })]),
            })),
        )}
      />
    </section>
  );
}

/** Pflicht-Einstellungen eines Pakets – oder „Später ausfüllen“. */
function PflichtEinstellungen({ z, p, plan, sammeln }: { z: Z; p: AblaufPaketV; plan: Plan; sammeln: boolean }) {
  const setze = (f: EinstellungFeld, v: unknown) => z.setWerte((w) => ({ ...w, [p.id]: { ...w[p.id], [f.schluessel]: v } }));
  return (
    <fieldset className="pa-einstellungen stapel">
      <legend>
        <strong>{p.name}</strong>
      </legend>
      <HakenFeld beschriftung={t('pakete.ablauf.einstellungen.spaeter')} className="klein">
        <input
          type="checkbox"
          checked={z.spaeter.includes(p.id)}
          onChange={(e) => z.setSpaeter(e.target.checked ? [...z.spaeter, p.id] : z.spaeter.filter((x) => x !== p.id))}
        />
      </HakenFeld>
      {!z.spaeter.includes(p.id) &&
        p.einstellungen.map((f: EinstellungFeld) => (
          <div key={f.schluessel} data-fehlt={leer(z.werte[p.id]?.[f.schluessel]) || undefined}>
            <Eingabe
              f={f}
              wert={z.werte[p.id]?.[f.schluessel]}
              fehler={z.fehler[`${p.id}.${f.schluessel}`]?.replace(`${p.name}: `, '')}
              auswahl={plan.auswahl}
              id={`pa-${p.id}-${f.schluessel}`}
              setze={(v) => setze(f, v)}
            />
            {f.typ === 'adresse' && f.beispiel && leer(z.werte[p.id]?.[f.schluessel]) && (
              <Knopf groesse="klein" onClick={() => setze(f, f.beispiel)}>
                {t('pakete.ablauf.einstellungen.beispiel', { beispiel: f.beispiel })}
              </Knopf>
            )}
          </div>
        ))}
      {/* #2268: Prüfen geht erst nach dem Installieren – gleich auf der Ergebnisseite bzw. am Ende der Einrichtung. */}
      {!z.spaeter.includes(p.id) && !!p.aktionen?.length && (
        <p className="leise klein">
          {t(sammeln ? 'pakete.ablauf.einstellungen.testen.einrichtung' : 'pakete.ablauf.einstellungen.testen', {
            aktionen: beschreibungInSprache({ bloecke: [], aktionen: p.aktionen })
              .aktionen.map((a) => a.name)
              .join(', '),
          })}
        </p>
      )}
      {z.spaeter.includes(p.id) && <p className="leise klein">{t('pakete.ablauf.einstellungen.spaeter.text')}</p>}
    </fieldset>
  );
}

function Einstellungen({ z, plan, sammeln }: { z: Z; plan: Plan; sammeln: boolean }) {
  if (!z.mitEinstellungen.length) return null;
  return (
    <section className="blatt stapel" aria-label={t('pakete.ablauf.einstellungen')}>
      <h2 className="h3">{t('pakete.ablauf.einstellungen')}</h2>
      <p className="leise">{t('pakete.ablauf.einstellungen.text')}</p>
      {z.mitEinstellungen.map((p) => (
        <PflichtEinstellungen key={p.schluessel} z={z} p={p} plan={plan} sammeln={sammeln} />
      ))}
      {z.adressen.length > 0 && (
        <div className="hinweis warn" data-fehlt={!z.adresseOk || undefined}>
          <HakenFeld beschriftung={t('pakete.ablauf.adresse.ja', { adressen: z.adressen.map((a) => `${a.paket} → ${a.wert}`).join(', ') })}>
            <input type="checkbox" checked={z.adresseOk} onChange={(e) => z.setAdresseOk(e.target.checked)} />
          </HakenFeld>
        </div>
      )}
    </section>
  );
}

/** Die Schritte dieses Plans (schritte.ts) aus dem Zustand der Fragen. */
function schritteVon(z: Z, plan: Plan, heikel: string[], ohneBeispielfrage?: boolean, knapp?: boolean): AblaufSchritt[] {
  const mitKonflikt = z.pk.some((p) => konfliktTypen(p).length || konfliktSichten(p).length);
  const eingabe: SchrittEingabe = {
    herkunftBestaetigen: !!plan.herkunftBestaetigen,
    herkunftOk: z.herkunftOk,
    erstmals: z.erstmals.length,
    herausgeberOk: z.herausgeberOk,
    mitCode: z.mitCode.length,
    heikel: heikel.length,
    heikelOk: z.heikelOk,
    namenOffen: mitKonflikt ? z.leereNamen || z.nochKonflikt : null,
    beispiele: ohneBeispielfrage ? 0 : z.mitBeispielen.length,
    automatisierungen: z.mitAutomatisierungen.length,
    einstellungen: z.mitEinstellungen.length,
    offenePflicht: z.offenePflicht.map((p) => p.name),
    adressen: z.adressen.length,
    adresseOk: z.adresseOk,
  };
  // Knapp (#1997): Rechte innerhalb der Grenze und die Automatisierungen stehen kurz im letzten Schritt. Heikles behält
  // seinen Schritt mit eigenem Haken (Prüfung Sicherheit, Punkt 3) – das kommt unter „Empfohlen“ aber nicht vor.
  return knapp
    ? ablaufSchritte(eingabe).filter((x) => x.schluessel !== 'automatisierungen' && (x.schluessel !== 'rechte' || heikel.length > 0))
    : schritteMitUebersicht(eingabe);
}

/**
 * Knapp (#1997) statt der Schritte „Rechte“ und „Automatisierungen“: je eine Zeile, aufklappbar – „Rechte ansehen“ zeigt
 * alle Rechte im Einzelnen, „Ansehen und ändern“ die Schalter der Automatisierungen.
 */
function Knapp({ z, mitGrenze }: { z: Z; mitGrenze: boolean }) {
  const [rechte, setRechte] = useState(false);
  if (!mitGrenze && !z.mitAutomatisierungen.length) return null;
  return (
    <div className="stapel pa-knapp">
      {mitGrenze && (
        <div>
          <p className="klein">{t('pakete.ablauf.knapp.rechte')}</p>
          <Aufklapper offen={rechte} umschalten={() => setRechte(!rechte)} steuert="pa-knapp-rechte">
            {t('pakete.ablauf.knapp.rechte.ansehen')}
          </Aufklapper>
          {rechte && (
            <div id="pa-knapp-rechte" className="stapel">
              {z.mitCode.map((p) => (
                <PaketRechte key={p.schluessel} p={p} pk={z.pk} />
              ))}
            </div>
          )}
        </div>
      )}
      <AutomatisierungenKurz z={z} />
    </div>
  );
}

/** Automatisierungen in einer Zeile: wie viele an sind, die Schalter zum Aufklappen (#1997, #2646). */
function AutomatisierungenKurz({ z }: { z: Z }) {
  const [offen, setOffen] = useState(false);
  if (!z.mitAutomatisierungen.length) return null;
  return (
    <div>
      <p className="klein">
        {z.anzahlAn ? t('pakete.ablauf.knapp.automatisierungen', { anzahl: z.anzahlAn }) : t('pakete.ablauf.knapp.automatisierungen.keine')}
      </p>
      <Aufklapper offen={offen} umschalten={() => setOffen(!offen)} steuert="pa-knapp-automatisierungen">
        {t('pakete.ablauf.knapp.automatisierungen.ansehen')}
      </Aufklapper>
      {offen && (
        <div id="pa-knapp-automatisierungen">
          <Automatisierungen z={z} />
        </div>
      )}
    </div>
  );
}

/** Inhalt des aktuellen Schritts – im letzten dazu die Zusammenfassung. */
function SchrittInhalt(x: {
  z: Z;
  plan: Plan;
  jetzt?: AblaufSchritt;
  heikel: string[];
  letzter: boolean;
  sammeln: boolean;
  ohneBeispielfrage?: boolean;
  knapp?: { kopf?: ReactNode; mitGrenze: boolean; erster: boolean };
}) {
  const { z, plan, knapp } = x;
  const k = x.jetzt?.schluessel;
  return (
    <>
      {knapp?.erster && knapp.kopf}
      {k === 'herkunft' && <Herkunft z={z} plan={plan} />}
      {k === 'rechte' && <Rechte z={z} plan={plan} heikel={x.heikel} letzter={x.letzter} />}
      {k === 'namen' && <Namen z={z} />}
      {k === 'beispiele' && <Beispiele z={z} />}
      {k === 'einstellungen' && <Einstellungen z={z} plan={plan} sammeln={x.sammeln} />}
      {k === 'uebersicht' && (
        <Uebersicht z={z} plan={plan} heikel={x.heikel}>
          <AutomatisierungenKurz z={z} />
          {!x.ohneBeispielfrage && <Beispiele z={z} />}
        </Uebersicht>
      )}
      {x.letzter && knapp && (
        <>
          <Knapp z={z} mitGrenze={knapp.mitGrenze} />
          <AblaufMeldung m={z.meldung} />
          {z.nochKonflikt && z.namenskonflikte.length > 0 && <NamenskonfliktHinweis liste={z.namenskonflikte} />}
        </>
      )}
    </>
  );
}

/** Knöpfe unten (wie im Assistenten, B7/C12): ganz rechts „Weiter: …“ bzw. im letzten Schritt „Installieren“, davor „Zurück“. */
function Knoepfe(x: {
  bereich: RefObject<HTMLElement | null>;
  z: Z;
  schritte: AblaufSchritt[];
  aktiv: number;
  sammeln: boolean;
  zurueck(): void;
  weiter(): void;
  los(): void;
  /** Knapp (#1997): Text des letzten Knopfs und weitere Knöpfe davor. */
  losText?: string;
  zurueckText?: string;
  zusatz?: ReactNode;
}) {
  const { z, schritte, aktiv } = x;
  const offen = schritte[aktiv]?.offen ?? [];
  const naechster = schritte[aktiv + 1] as AblaufSchritt | undefined;
  const dazu = z.pk.filter((p) => !p.gewaehlt).length;
  return (
    <Knopfleiste
      fehlt={z.probleme.length ? [] : offen}
      bereich={x.bereich}
      hinweis={
        <>
          {/* Warum es mehr sind als gewählt (#2644): Überschrift und Knopf nennen sonst verschiedene Zahlen. */}
          {!naechster && dazu > 0 && !z.laeuft && <p>{t('pakete.ablauf.kommen-dazu', { anzahl: dazu })}</p>}
          <FortschrittAnzeige stand={z.fortschritt} />
        </>
      }>
      <Knopf gesperrt={z.laeuft} onClick={x.zurueck}>
        {aktiv > 0 ? t('pakete.ablauf.zurueck-schritt') : (x.zurueckText ?? t('pakete.ablauf.zurueck'))}
      </Knopf>
      {x.zusatz}
      {naechster ? (
        <Knopf art="haupt" gesperrt={offen.length > 0} onClick={x.weiter}>
          {t('pakete.ablauf.weiter-zu', { name: naechster.name })}
        </Knopf>
      ) : (
        <Knopf
          art="haupt"
          gesperrt={z.probleme.length > 0 || schritte.some((s) => s.offen.length)}
          laeuft={z.laeuft}
          laeuftText={t('pakete.ablauf.installiere')}
          onClick={x.los}>
          {x.losText ??
            (x.sammeln
              ? t('einrichtung.pakete.uebernehmen', { anzahl: z.pk.length })
              : t('pakete.ablauf.installieren', { anzahl: z.pk.length }))}
        </Knopf>
      )}
    </Knopfleiste>
  );
}

/** Welcher Schritt gerade dran ist und wie weit die Person schon war (nach vorn springt die Leiste nur bis dahin). */
function useSchritt(z: Z, schritte: AblaufSchritt[]) {
  const [aktiv, setAktiv] = useState(0);
  const [weitest, setWeitest] = useState(0);
  const jetzt = schritte[aktiv] as AblaufSchritt | undefined;
  const offenBis = (i: number) => schritte.slice(0, i).find((s) => s.offen.length);
  const gehe = (i: number) => {
    // Wer die Rechte gesehen hat und nach vorn geht, erlaubt sie (#1515) – nur für den Stand dieses Plans.
    if (jetzt?.schluessel === 'rechte' && i > aktiv) z.setRechteOk(true);
    setAktiv(i);
    setWeitest(Math.max(weitest, i));
  };
  return {
    aktiv,
    jetzt,
    gehe,
    letzter: aktiv >= schritte.length - 1,
    erledigt: (i: number) => i < aktiv || (i <= weitest && !schritte[i].offen.length),
    klick: (i: number) => (i < aktiv || (i <= weitest && !offenBis(i)) ? () => gehe(i) : null),
    gesperrt: (i: number) => {
      const vorher = offenBis(i) ?? schritte[weitest];
      return vorher ? t('pakete.ablauf.gesperrt', { name: vorher.name }) : null;
    },
  };
}

/**
 * Jede Frage einmal (#405), in Schritten (#1515), die Zusammenfassung im letzten. Exportiert für den Test ohne Konto (#881).
 * „Weiter“ geht erst, wenn im Schritt nichts mehr fehlt; nach vorn springt die Leiste nur zu Schritten, die schon zu
 * sehen waren – so erlaubt niemand Rechte, die er nicht gesehen hat (Prüfung Sicherheit, Punkt 2).
 */
export function Fragen({
  plan,
  eingabe,
  zurueck,
  neuerPlan,
  fertig,
  sammeln,
  vorgabe,
  ohneBeispielfrage,
  knapp,
  zurueckText,
  ohne,
  gleichLos,
}: {
  plan: Plan;
  /** Installiert sofort, wenn es nichts zu entscheiden gibt (#2646): Der Klick davor hieß schon „Installieren“. */
  gleichLos?: boolean;
  /**
   * Einrichtung mit „Empfohlen“ (#1997): Rechte innerhalb der Grenze gelten als erteilt, Rechte und Automatisierungen
   * stehen als je eine Zeile zum Aufklappen. `kopf` steht über dem ersten Schritt, `zusatz` vor dem letzten Knopf.
   */
  knapp?: { kopf?: ReactNode; zusatz?: ReactNode; losText?: string; zurueckText?: string };
  /** Text des ersten „Zurück“, wenn es keine Auswahl davor gibt (#2645). */
  zurueckText?: string;
  /** Ohne diese Pakete neu planen (#2645). */
  ohne?(ids: string[]): void;
  /** Keine eigene Frage nach Beispielen (#1592, Einrichtungsassistent): dort fragt nur die Beispiel-Ablage. */
  ohneBeispielfrage?: boolean;
  eingabe(): AblaufEingabe;
  zurueck(): void;
  neuerPlan(p: Plan): void;
  fertig(e: AblaufErgebnis): void;
  sammeln?(w: PaketWahl): void;
  vorgabe?: PaketVorgabe;
}) {
  const z = useFragen({ plan, vorgabe, eingabe });
  const heikel = heikleSaetze(z);
  const schritte = schritteVon(z, plan, heikel, ohneBeispielfrage, !!knapp);
  const s = useSchritt(z, schritte);
  // Knapp ohne eigenen Schritt „Rechte“: Die Rechte gelten mit der Grenze als erteilt (#1997), das Journal nennt es.
  const mitGrenze = !!knapp && z.mitCode.length > 0 && !schritte.some((x) => x.schluessel === 'rechte');
  // Mit „Installieren“ unter den Rechten gelten die Rechte als erlaubt, bevor der Zustand nachzieht.
  const extra = mitGrenze
    ? { rechteStand: plan.rechte.stand, rechteMitGrenze: true }
    : s.jetzt?.schluessel === 'rechte' || s.jetzt?.schluessel === 'uebersicht'
      ? { rechteStand: plan.rechte.stand }
      : {};
  const bereich = useSchrittAnfang<HTMLDivElement>(s.aktiv);
  // Im Einrichtungsassistenten (#804): nur merken – installiert wird erst mit „Jetzt einrichten“.
  const los = () => (sammeln ? sammeln(wahlVon(z, extra)) : void installiere(z, { plan, eingabe, neuerPlan, fertig }, extra));
  // Nichts zu entscheiden (#2646): „Installieren“ war schon der Klick davor. Genau einmal je Plan – scheitert es, steht hier
  // die Übersicht mit der Meldung und dem Knopf.
  const begonnen = useRef(false);
  useEffect(() => {
    if (!gleichLos || begonnen.current || !nichtsZuEntscheiden(plan)) return;
    begonnen.current = true;
    los();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- nur, wenn der Plan kommt
  return (
    <div ref={bereich} tabIndex={-1} className="stapel pa-fragen schrittanfang">
      {schritte.length > 1 && (
        <Schrittleiste schritte={schritte.map((x) => x.name)} aktiv={s.aktiv} erledigt={s.erledigt} klick={s.klick} gesperrt={s.gesperrt} />
      )}
      <Probleme z={z} plan={plan} nochmalLos={() => void nochmal(z, eingabe, neuerPlan)} ohne={ohne} />
      <SchrittInhalt
        z={z}
        plan={plan}
        jetzt={s.jetzt}
        heikel={heikel}
        letzter={s.letzter}
        sammeln={!!sammeln}
        ohneBeispielfrage={ohneBeispielfrage}
        knapp={knapp && { kopf: knapp.kopf, mitGrenze, erster: s.aktiv === 0 }}
      />
      <Knoepfe
        bereich={bereich}
        z={z}
        schritte={schritte}
        aktiv={s.aktiv}
        sammeln={!!sammeln}
        zurueck={s.aktiv > 0 ? () => s.gehe(s.aktiv - 1) : zurueck}
        weiter={() => s.gehe(s.aktiv + 1)}
        los={los}
        losText={knapp?.losText}
        zurueckText={knapp?.zurueckText ?? zurueckText}
        zusatz={knapp?.zusatz}
      />
    </div>
  );
}
