import { SETUP_SUMMARY, SetupForm, SetupSummaryPart } from '@basis-app/ui';
import { useState, type ReactNode } from 'react';
import { BUNDESLAENDER } from '../../../shared/src/feiertage';
import { beruflichBei, SAMMELSCHRITTE, type Sammelschritt } from '../../../shared/src/einrichtungsplan';
import { VORLAGEN } from '../../../shared/src/werkbankansicht';
import { DARF_VORGABE } from '../../../shared/src/darf';
import { landname } from '../../../shared/src/laender';
import { Knopf } from '../bausteine';
import { t } from '../sprache';
import { pruefeAlles, speichereDatei } from './datei';
import { useSenden } from './formular';
import { Rahmen, schrittname, type Leiste } from './rahmen';
import { mitBeispielablage, technikVonAblago, type Sammlung } from './sammlung';
import { ablauf, useAssistent, zurueckVon } from './stand';
import { TEXTE } from './texte';

/** Zusammenfassung vor „Jetzt einrichten“ (#1279 aus Schritte.tsx gezogen). */

/** Ein Teil der Zusammenfassung; „Ändern“ öffnet seinen Schritt, danach geht es hierher zurück. */
function Abschnitt({ titel, ziel, children }: { titel: string; ziel: Sammelschritt; children: ReactNode }) {
  return (
    <SetupSummaryPart title={titel} onChange={() => ablauf.change(ziel)} problems={useAssistent().problems[ziel]} texts={TEXTE}>
      {children}
    </SetupSummaryPart>
  );
}

export function Zusammenfassung({ s, zurWahl, leiste }: { s: Sammlung; zurWahl: () => void; leiste: Leiste }) {
  const st = useAssistent();
  // Am PC (#2484): kein Konto anzulegen, und die Konfigurationsdatei ist für Server gedacht.
  const pc = !!st.answers.technisch?.pc;
  const offen = ablauf.notVisited();
  const passt = !SAMMELSCHRITTE.some((a) => st.problems[a]?.length);
  return (
    <Rahmen aktiv={SETUP_SUMMARY} titel={t('einrichtung.zf.titel')} unter={t('einrichtung.zf.unter')} leiste={leiste}>
      <SetupForm
        onBack={() => zurueckVon(SETUP_SUMMARY, zurWahl)}
        nextLabel={t('einrichtung.zf.los')}
        disabled={offen.length > 0}
        onNext={async () => {
          const probleme = await pruefeAlles();
          if (!Object.values(probleme).some((l) => l?.length)) void ablauf.run();
        }}
        texts={TEXTE}>
        {offen.length > 0 && (
          <div className="hinweis info">
            <p>{t('einrichtung.zf.offen', { schritte: offen.map(schrittname).join(', ') })}</p>
          </div>
        )}
        <Abschnitt titel={t('einrichtung.zf.ablage')} ziel="ablage">
          <p>{s.ablage || <span className="leise">{t('einrichtung.zf.fehlt')}</span>}</p>
          {pc && s.konto.name.trim() && <p className="leise klein">{s.konto.name}</p>}
        </Abschnitt>
        {!pc && <ZfKonto s={s} />}
        <Abschnitt titel={t('einrichtung.zf.nutzung')} ziel="nutzung">
          <ZfNutzung s={s} />
        </Abschnitt>
        <Abschnitt titel={t('einrichtung.zf.darf')} ziel="darf">
          <ZfDarf s={s} />
        </Abschnitt>
        <Abschnitt titel={t('einrichtung.zf.pakete')} ziel="pakete">
          <ZfPakete s={s} />
        </Abschnitt>
        <Abschnitt titel={t('einrichtung.zf.optional')} ziel="optional">
          <ZfOptional s={s} pc={pc} />
        </Abschnitt>
        <div className="hinweis info">
          <p>{t('einrichtung.zf.schluessel')}</p>
        </div>
        {!pc && <ZfDatei />}
        {!passt && !offen.length && <p className="leise klein">{t('einrichtung.zf.erst')}</p>}
      </SetupForm>
    </Rahmen>
  );
}

function ZfKonto({ s }: { s: Sammlung }) {
  return (
    <Abschnitt titel={t('einrichtung.zf.konto')} ziel="konto">
      <p>{[s.konto.name, s.konto.email].filter(Boolean).join(' · ') || <span className="leise">{t('einrichtung.zf.fehlt')}</span>}</p>
      <p className="leise klein">
        {t(s.konto.schutzart === 'passwort' ? 'einrichtung.konto.schutzart.passwort' : 'einrichtung.konto.schutzart.voll')} ·{' '}
        {ablauf.secrets.konto ? t('einrichtung.zf.passwort.gesetzt') : t('einrichtung.zf.passwort.fehlt')} ·{' '}
        {t('einrichtung.zf.konto.recht')}
      </p>
    </Abschnitt>
  );
}

function ZfNutzung({ s }: { s: Sammlung }) {
  return s.nutzung ? (
    <>
      <p>{t(`einrichtung.nutzung.${s.nutzung}`)}</p>
      {/* Stufe, Demo-Daten und Organisation kommen nur noch aus einer Datei (#2623). */}
      {s.werkbank && <p className="leise klein">{t('einrichtung.nutzung.vorlage', { vorlage: VORLAGEN[s.werkbank].name })}</p>}
      {mitBeispielablage(s) && (
        <p>
          {t('einrichtung.optional.beispiele.titel')}: {t('einrichtung.zf.beispielablage')}
        </p>
      )}
      {beruflichBei(s.nutzung) && s.organisation && (
        <p>
          {t('einrichtung.zf.organisation')}:{' '}
          {[
            s.organisation.name,
            [s.organisation.strasse, s.organisation.hausnummer].filter(Boolean).join(' '),
            [s.organisation.plz, s.organisation.ort].filter(Boolean).join(' '),
            s.organisation.email,
            s.organisation.telefon,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
    </>
  ) : (
    <p className="leise">{t('einrichtung.zf.fehlt')}</p>
  );
}

/** Was Ablago darf (#1566): beide Antworten als die zwei Sätze der Werkbank-Karte. */
function ZfDarf({ s }: { s: Sammlung }) {
  const d = { ...DARF_VORGABE, ...s.darf };
  return (
    <p>
      {t.frei(`werkbank.darf.pakete.${d.pakete}.satz`)} {t.frei(`werkbank.darf.selbst.${d.selbst}.satz`)}
    </p>
  );
}

/** Im Hintergrund (#2635): was immer kommt und was dazu gewählt ist; sonst die eigene Auswahl. */
function ZfPakete({ s }: { s: Sammlung }) {
  if (technikVonAblago(s))
    return (
      <>
        <p>{[t('einrichtung.zf.technik.immer'), ...s.faehigkeiten.map((f) => t(`einrichtung.technik.${f}`))].join(', ')}</p>
        <p className="leise klein">{t('einrichtung.zf.technik.ohne-internet')}</p>
      </>
    );
  const autoAn = s.pakete?.pakete.reduce((n, q) => n + Object.values(q.automatisierungen).filter(Boolean).length, 0) ?? 0;
  return s.pakete?.pakete.length ? (
    <>
      <p>
        {s.pakete.pakete.map((q) => q.name).join(', ')}
        {autoAn ? ` (${t('einrichtung.zf.pakete.automatisierungen', { anzahl: autoAn })})` : ''}
      </p>
    </>
  ) : s.paketeVorgabe?.length ? (
    <p>
      {s.paketeVorgabe.map((q) => q.id).join(', ')} <span className="leise">– {t('einrichtung.zf.pakete.vorgabe')}</span>
    </p>
  ) : (
    <p className="leise">{t('einrichtung.zf.pakete.keine')}</p>
  );
}

function ZfOptional({ s, pc }: { s: Sammlung; pc: boolean }) {
  const m = s.optional.mail;
  return (
    <dl className="eigenschaften klein">
      {!pc && (
        <>
          <dt>{t('einrichtung.optional.adresse')}</dt>
          <dd>{s.optional.adresse.trim() || <span className="leise">{t('einrichtung.zf.adresse.keine')}</span>}</dd>
        </>
      )}
      <dt>{t(s.optional.land ? 'werkbank.region.land' : 'einrichtung.optional.bundesland')}</dt>
      <dd>
        {s.optional.land ? (
          [landname(s.optional.land), s.optional.regionName].filter(Boolean).join(' · ')
        ) : s.optional.bundesland ? (
          BUNDESLAENDER[s.optional.bundesland as keyof typeof BUNDESLAENDER]
        ) : (
          <span className="leise">{t('einrichtung.optional.bundesland.keins')}</span>
        )}
      </dd>
      {s.optional.hilfeOnline && (
        <>
          <dt>{t('einrichtung.zf.hilfe-online')}</dt>
          <dd>{t('einrichtung.zf.hilfe-online.an')}</dd>
        </>
      )}
      <dt>{t('einrichtung.optional.notfall.titel')}</dt>
      <dd>
        {s.optional.notfallkontakte?.length ? (
          s.optional.notfallkontakte.map((k) => `${k.name} (${k.email})`).join(', ')
        ) : (
          <span className="leise">{t('einrichtung.zf.notfall.keine')}</span>
        )}
      </dd>
      <dt>{t('einrichtung.optional.mail')}</dt>
      <dd>
        {m ? (
          `${m.host}:${m.port}${m.benutzer ? ` · ${m.benutzer}` : ''} · ${m.mitPasswort && ablauf.secrets.mail ? t('einrichtung.zf.passwort.gesetzt') : t('einrichtung.zf.mail.ohne')}${m.aktiv ? '' : ` · ${t('einrichtung.zf.mail.aus')}`}`
        ) : (
          <span className="leise">{t('einrichtung.zf.mail.keine')}</span>
        )}
      </dd>
    </dl>
  );
}

/** Konfigurationsdatei speichern (#806). */
function ZfDatei() {
  const x = useSenden();
  const [gespeichert, setGespeichert] = useState(false);
  return (
    <section className="blatt stapel" aria-label={t('einrichtung.zf.datei')}>
      <h2 className="h3">{t('einrichtung.zf.datei')}</h2>
      <p className="leise klein">{t('einrichtung.zf.datei.text')}</p>
      <div>
        <Knopf
          symbol="herunterladen"
          laeuft={x.sendet}
          onClick={() =>
            x.los(async () => {
              await speichereDatei();
              setGespeichert(true);
            })
          }>
          {t('einrichtung.zf.datei.knopf')}
        </Knopf>
      </div>
      {x.fehler && (
        <p className="fehlertext" role="alert">
          {x.fehler}
        </p>
      )}
      {gespeichert && (
        <p className="gutertext klein" role="status">
          {t('einrichtung.zf.datei.fertig')}
        </p>
      )}
    </section>
  );
}
