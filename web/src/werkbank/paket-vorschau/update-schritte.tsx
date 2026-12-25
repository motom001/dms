import { useEffect, useRef, useState } from 'react';
import { Aufklapper, HakenFeld, Knopf, KnopfLink, Schrittleiste } from '../../bausteine';
import type { PaketVorschau } from '../../api/pakete';
import { hatGesamt } from '../../../../shared/src/verwaltungsrecht';
import { Hilfe } from '../../Hilfe';
import { t as tx, t, tn } from '../../sprache';
import { HerkunftZeile } from '../Herkunft';
import { FEIN_ZIEL } from '../uebersicht/Feinabstimmung';
import { NamenskonfliktHinweis } from '../Namenskonflikt';
import { AktionenVorschau } from '../PaketAktionen';
import { automatisierungHinweis, AutomatisierungenSchalter, GeaenderteAutomatisierungen } from '../PaketAutomatisierungen';
import { DienstHinweis } from '../PaketDienst';
import { MitkommtAufklappen } from '../PaketMitkommt';
import { UmbauVorschau } from '../PaketUmbau';
import { dienstHeikel, kurzfassung, neueHeikle, updateSchritte, type UpdateSchritt } from '../paket-ablauf/schritte';
import { FremdeMappenVorschau, SprachVorschau, VorgabenVorschau } from './abschnitte';
import { Abhaengigkeiten, Ablaufvorlagen, EinstellungenHinweis, HinweisListe, SichtenListe, TypenListe } from './teile';
import type { VorschauAntwort, VorschauZustand } from './zustand';

/**
 * Paket aktualisieren in Schritten (#1817), wie beim Installieren (#1515): Schrittleiste oben, unten „Zurück“ und
 * „Weiter: …“, zuletzt „Aktualisieren“. Schritte nur aus der Vorschau des Servers (`updateSchritte`), höchstens ein Haken
 * je Schritt: Herkunft, Rechte nur bei neuen heiklen Punkten, Umbau. Was sich sonst ändert, steht als Text im letzten
 * Schritt; Wahlen (Ansichten oder Teile ersetzen, Automatisierungen) sind vorbelegt und liegen unter „Anpassen“. Die
 * Prüfungen des Servers (Rechte, Herausgeber, Umbau) bleiben dieselben.
 */

type Z = VorschauZustand;

/** Herkunft (nicht geprüfte Quelle) und erstmals ein Herausgeber (#1084): ein Haken für beides, Texte wie bisher. */
function Herkunft({ v, z }: { v: PaketVorschau; z: Z }) {
  const ja = [
    z.bestaetigen ? t('werkbank.pakete.ich-weiss-woher-das') : '',
    v.herausgeberBestaetigen ? t('werkbank.pakete.herausgeber-bestaetigen', { herausgeber: v.herausgeberBestaetigen }) : '',
  ]
    .filter(Boolean)
    .join(' ');
  const ok = (!z.bestaetigen || z.ok) && (!v.herausgeberBestaetigen || z.herausgeberOk);
  return (
    <section className="stapel" aria-label={t('pakete.ablauf.herkunft')}>
      <h3>{t('pakete.ablauf.herkunft')}</h3>
      <div className="hinweis warn">
        <p>
          {z.bestaetigen
            ? tn('werkbank.pakete.installiere-nur-pakete-deren', {
                b: <strong>{t('werkbank.pakete.nicht-vom-ablago-projekt-2')}</strong>,
                wert: z.pruefWarnung ? `${z.pruefWarnung.replace(/\.$/, '')}. ` : '',
              })
            : t('pakete.ablauf.herausgeber.text')}
        </p>
        <HakenFeld beschriftung={ja}>
          <input
            type="checkbox"
            checked={ok}
            onChange={(e) => {
              if (z.bestaetigen) z.setOk(e.target.checked);
              if (v.herausgeberBestaetigen) z.setHerausgeberOk(e.target.checked);
            }}
          />
        </HakenFeld>
      </div>
    </section>
  );
}

/** Rechte in der Kurzfassung; ein Haken nur für neu dazugekommene heikle Punkte, alles Weitere zum Aufklappen. */
function Rechte({ v, z, heikel, letzter }: { v: PaketVorschau; z: Z; heikel: string[]; letzter: boolean }) {
  const [details, setDetails] = useState(false);
  const l = v.laeufer!;
  return (
    <section className="stapel" aria-label={t('pakete.ablauf.rechte')}>
      <h3>
        {t('pakete.ablauf.schritt.rechte')} <Hilfe ort="werkbank.pakete.ablauf" />
      </h3>
      <p>{t('pakete.update.rechte.einleitung', { name: v.paket.name })}</p>
      <ul>
        {kurzfassung(l.rechte).saetze.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <DienstHinweis p={v.paket} />
      {heikel.length > 0 ? (
        <div className="hinweis warn stapel">
          <p>
            <strong>{t('pakete.update.heikel.titel')}</strong>
          </p>
          <ul>
            {heikel.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          {v.dienste?.satz && (
            <div className="knoepfe">
              <KnopfLink to={FEIN_ZIEL} groesse="klein">
                {t('pakete.ki.zur-feinabstimmung')}
              </KnopfLink>
            </div>
          )}
          <HakenFeld beschriftung={t('pakete.ablauf.heikel.ja')}>
            <input type="checkbox" checked={z.rechteOk} onChange={(e) => z.setRechteOk(e.target.checked)} />
          </HakenFeld>
        </div>
      ) : (
        <p className="leise">{t('pakete.update.rechte.harmlos')}</p>
      )}
      {l.rechte.some((r) => r.hilfe === 'pakete.recht.adresse') && <p className="klein">{t('pakete.ablauf.adresse.hinweis')}</p>}
      <div>
        <Aufklapper offen={details} umschalten={() => setDetails(!details)} steuert="pu-rechte-details">
          {t('pakete.ablauf.rechte.details')}
        </Aufklapper>
        {details && (
          <ul id="pu-rechte-details" className="klein">
            {l.rechte.map((r) => (
              <li key={r.text}>
                {r.text} <Hilfe ort={r.hilfe} />
                {r.unter && (
                  <ul>
                    {r.unter.map((u) => (
                      <li key={u.text}>
                        {u.text} <Hilfe ort={u.hilfe} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {!heikel.length && <p className="leise">{t(letzter ? 'pakete.update.rechte.letzter' : 'pakete.update.rechte.weiter')}</p>}
    </section>
  );
}

/**
 * Wahlen mit Vorgabe (#1125, #1174): Ansichten ersetzen und neue Automatisierungen – zugeklappt. Die Mappentypen stehen
 * offen in „Was sich ändert“: Was entfällt und wohin die Werte gehen, muss man sehen (#1658); „Felder behalten“ ist dort
 * schon zugeklappt.
 */
function Anpassen({ v, z }: { v: PaketVorschau; z: Z }) {
  const [offen, setOffen] = useState(false);
  if (!v.sichten.length && !z.neueAutos.length) return null;
  return (
    <div>
      <Aufklapper offen={offen} umschalten={() => setOffen(!offen)} steuert="pu-anpassen">
        {t('pakete.update.anpassen')}
      </Aufklapper>
      {offen && (
        <div id="pu-anpassen" className="stapel">
          <p className="leise klein">{t('pakete.update.anpassen.text')}</p>
          <SichtenListe v={v} z={z} />
          {z.neueAutos.length > 0 && (
            <section className="stapel" aria-label={tx('pakete.ablauf.automatisierungen')}>
              <h3>{tx('pakete.ablauf.automatisierungen')}</h3>
              <AutomatisierungenSchalter
                aus={z.ohneAuto}
                setAus={z.setOhneAuto}
                liste={z.neueAutos.map((a) => ({ schluessel: a.schluessel, name: a.name, hinweis: automatisierungHinweis(a, v.mitkommt) }))}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

/** Was sich ändert (letzter Schritt): zeigen statt fragen – mit dem Weg zur Feinabstimmung, wo es einen gibt. */
function Aenderungen({ v, z }: { v: PaketVorschau; z: Z }) {
  return (
    <section className="stapel" aria-label={t('pakete.update.schritt.aenderungen')}>
      <h3>{t('pakete.update.schritt.aenderungen')}</h3>
      <p className="leise">{z.umbau.length ? tx('pakete.umbau.vorschau.update') : tx('pakete.vorschau.update')}</p>
      <MitkommtAufklappen m={v.mitkommt} />
      <TypenListe v={{ ...v, typen: v.typen.filter((x) => x.vorhanden || !x.geloescht) }} z={z} />
      {!v.laeufer?.bestaetigen && v.laeufer && <p className="leise">{t('pakete.update.rechte.gleich')}</p>}
      <HinweisListe art="info" liste={v.hinweise ?? []} />
      {/* Dienste im Netz (#1635): wer was bekommt, mit dem Weg zur Feinabstimmung. */}
      {v.dienste && (
        <div className="hinweis info">
          {v.dienste.satz && <p>{v.dienste.satz}</p>}
          {v.dienste.gesundheit && <p>{v.dienste.gesundheit}</p>}
          <div className="knoepfe">
            <KnopfLink to={FEIN_ZIEL} groesse="klein">
              {t('pakete.ki.zur-feinabstimmung')}
            </KnopfLink>
          </div>
        </div>
      )}
      {v.sprache && <SprachVorschau s={v.sprache} />}
      <EinstellungenHinweis v={v} />
      <FremdeMappenVorschau v={v} />
      <AktionenVorschau aktionen={v.aktionen} update />
      <VorgabenVorschau v={v} />
      <GeaenderteAutomatisierungen liste={v.automatisierungen ?? []} />
      <Ablaufvorlagen v={v} />
      <Abhaengigkeiten v={v} z={z} />
      <Anpassen v={v} z={z} />
    </section>
  );
}

/** Knöpfe unten wie beim Installieren: links „Abbrechen“ bzw. „Zurück“, rechts „Weiter: …“ bzw. „Aktualisieren“. */
function Knopfleiste(x: {
  z: Z;
  schritte: UpdateSchritt[];
  aktiv: number;
  zurueck?(): void;
  weiter(): void;
  los(): void;
  zurueckText: string;
}) {
  const { z, schritte, aktiv } = x;
  const offen = schritte[aktiv]?.offen ?? [];
  const naechster = schritte[aktiv + 1] as UpdateSchritt | undefined;
  return (
    <div className="pa-knoepfe">
      {offen.length > 0 && !z.probleme.length && (
        <ul className="leise klein">
          {offen.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
      <div className="knoepfe">
        {x.zurueck && (
          <Knopf gesperrt={z.laeuft} onClick={x.zurueck}>
            {x.zurueckText}
          </Knopf>
        )}
        {naechster ? (
          <Knopf art="haupt" gesperrt={offen.length > 0} onClick={x.weiter}>
            {t('pakete.ablauf.weiter-zu', { name: naechster.name })}
          </Knopf>
        ) : (
          <Knopf
            art="haupt"
            gesperrt={z.gesperrt || schritte.some((s) => s.offen.length)}
            laeuft={z.laeuft}
            laeuftText={t('werkbank.pakete.aktualisiere')}
            onClick={x.los}>
            {t('werkbank.pakete.aktualisieren')}
          </Knopf>
        )}
      </div>
    </div>
  );
}

/** Die Schritte dieses Updates aus Vorschau und Zustand. */
function schritteVon(v: PaketVorschau, z: Z, heikel: string[]): UpdateSchritt[] {
  return updateSchritte({
    herkunft: z.bestaetigen || !!v.herausgeberBestaetigen,
    herkunftOk: (!z.bestaetigen || z.ok) && (!v.herausgeberBestaetigen || z.herausgeberOk),
    rechteGeaendert: !!v.laeufer?.bestaetigen,
    heikelNeu: heikel.length,
    heikelOk: z.rechteOk,
    umbau: z.umbau.length > 0,
    umbauOk: z.umbauStand.bestaetigt && hatGesamt(z.ich),
    namenOffen: z.konflikt || z.leer ? true : v.namenskonflikte?.length ? false : null,
  });
}

/** Die neu dazugekommenen heiklen Punkte; Dienste im Netz (#1635) mit dem genauen Satz statt des allgemeinen. */
function heikleVon(v: PaketVorschau): string[] {
  if (!v.laeufer?.bestaetigen) return [];
  const satz = v.dienste?.satz;
  const allgemein = t('pakete.ablauf.kurz.ki');
  const h = neueHeikle(v.laeufer.rechte, v.laeufer.vorher);
  const ohne = h.filter((x) => !satz || x !== allgemein);
  return [...ohne, ...(satz && ohne.length < h.length ? [satz] : []), ...dienstHeikel(v)];
}

export function UpdateSchritte({
  v,
  z,
  los,
  abbrechen,
  abbrechenText,
  sichertSelbst = false,
}: {
  v: PaketVorschau;
  z: Z;
  /** `los` sichert vorher selbst (#2501): „Vorher sichern“ kommt als `sichern` in der Antwort mit. */
  sichertSelbst?: boolean;
  los(x: VorschauAntwort): Promise<void>;
  abbrechen?(): void;
  abbrechenText: string;
}) {
  const heikel = heikleVon(v);
  const schritte = schritteVon(v, z, heikel);
  const [aktiv, setAktiv] = useState(0);
  const [weitest, setWeitest] = useState(0);
  // Die Vorschau steht unten auf der Paketseite: beim Öffnen und bei jedem Schritt nach oben holen, damit die Knöpfe
  // (am unteren Rand festgehalten) nicht über der Schrittleiste liegen.
  const oben = useRef<HTMLDivElement>(null);
  useEffect(() => {
    oben.current?.parentElement?.scrollIntoView?.({ block: 'start' });
  }, [aktiv]);
  const jetzt = schritte[Math.min(aktiv, schritte.length - 1)];
  const letzter = aktiv >= schritte.length - 1;
  const offenBis = (i: number) => schritte.slice(0, i).find((s) => s.offen.length);
  // Wer geänderte Rechte ohne neue heikle Punkte gesehen hat und weitergeht, erlaubt sie – wie beim Installieren (#1515).
  const rechteGesehen = () => {
    if (jetzt.schluessel === 'rechte' && !heikel.length) z.setRechteOk(true);
  };
  const gehe = (i: number) => {
    if (i > aktiv) rechteGesehen();
    setAktiv(i);
    setWeitest(Math.max(weitest, i));
  };
  const aktualisieren = () => {
    const rechte = jetzt.schluessel === 'rechte' && !heikel.length ? { rechteBestaetigt: true } : {};
    rechteGesehen();
    z.setLaeuft(true);
    void (async () => {
      const { sichern, ...x } = z.antwort;
      if (sichern && !sichertSelbst && !(await z.sichereVorher())) return;
      await los({ ...x, ...rechte, ...(sichern && sichertSelbst ? { sichern } : {}) });
    })().finally(() => z.setLaeuft(false));
  };
  return (
    <div ref={oben} className="stapel pa-fragen">
      {schritte.length > 1 && (
        <Schrittleiste
          schritte={schritte.map((x) => x.name)}
          aktiv={aktiv}
          erledigt={(i) => i < aktiv || (i <= weitest && !schritte[i].offen.length)}
          klick={(i) => (i < aktiv || (i <= weitest && !offenBis(i)) ? () => gehe(i) : null)}
          gesperrt={(i) => {
            const vorher = offenBis(i) ?? schritte[weitest];
            return vorher ? t('pakete.ablauf.gesperrt', { name: vorher.name }) : null;
          }}
        />
      )}
      <HerkunftZeile p={v.pruefung} />
      <HinweisListe art="schlecht" liste={z.probleme} />
      {v.fehlercodes?.includes('darf') && (
        <div className="knoepfe">
          <KnopfLink to="/werkbank#was-ablago-darf" groesse="klein">
            {t('werkbank.darf.erlauben')}
          </KnopfLink>
        </div>
      )}
      {jetzt.schluessel === 'herkunft' && <Herkunft v={v} z={z} />}
      {jetzt.schluessel === 'rechte' && <Rechte v={v} z={z} heikel={heikel} letzter={letzter} />}
      {jetzt.schluessel === 'umbau' && (
        <UmbauVorschau plaene={z.umbau} stand={z.umbauStand} setze={z.setUmbauStand} gesamt={hatGesamt(z.ich)} />
      )}
      {jetzt.schluessel === 'namen' && (
        <section className="stapel">
          <TypenListe v={{ ...v, typen: v.typen.filter((x) => !x.vorhanden && !x.geloescht) }} z={z} />
          <SichtenListe v={{ ...v, sichten: v.sichten.filter((s) => !s.vorhanden && !s.ausgelassen) }} z={z} />
          {z.konflikt && !!v.namenskonflikte?.length && <NamenskonfliktHinweis liste={v.namenskonflikte} />}
        </section>
      )}
      {jetzt.schluessel === 'aenderungen' && <Aenderungen v={v} z={z} />}
      {z.sicherungFehler && (
        <div className="hinweis schlecht" role="alert">
          <p>{z.sicherungFehler}</p>
        </div>
      )}
      <Knopfleiste
        z={z}
        schritte={schritte}
        aktiv={aktiv}
        zurueck={aktiv > 0 ? () => gehe(aktiv - 1) : abbrechen}
        zurueckText={aktiv > 0 ? t('pakete.ablauf.zurueck-schritt') : abbrechenText}
        weiter={() => gehe(aktiv + 1)}
        los={aktualisieren}
      />
    </div>
  );
}
