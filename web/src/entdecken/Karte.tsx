import type { ReactNode, Ref } from 'react';
import type { Rundgang, TippAnzeige } from '../../../shared/src/entdecken';
import { Etikett, Knopf, KnopfLink } from '../bausteine';
import { t } from '../sprache';
import { AnsichtSymbol, Symbol } from '../Symbol';
import s from './Entdecken.module.css';
import { schlagworteVon, schlagwortText, stelleVon, tippTitel, type Schlagwort, type Stelle } from './karten';
import { rundgangSymbol, THEMA_SYMBOLE } from './symbole';
import { handbuchSeite, tippHandlung, zeigeZiel } from './stand';

/** Karten im Karteikasten „Ablago entdecken“ (#2405): Reiter, Blatt und Stapel, dazu Schlagworte, Skizze und Knöpfe. */

/** Lupe und Glühbirne stehen unter den Symbolen der Oberfläche, der Rest unter denen der Ansichten. */
export function KartenSymbol({ name, className }: { name: string; className?: string }) {
  if (name === 'suche' || name === 'tipp') return <Symbol name={name} className={className} />;
  return <AnsichtSymbol name={name} className={className} />;
}

/** Symbol auf seinem Feld; bekannte Tipps tragen dort den Haken. */
export function Zeichen({ name, bekannt, gross }: { name: string; bekannt?: boolean; gross?: boolean }) {
  return (
    <span className={[s.zeichen, bekannt && s.bekannt, gross && s.gross].filter(Boolean).join(' ')}>
      {bekannt ? <Symbol name="haken" /> : <KartenSymbol name={name} />}
    </span>
  );
}

const WORT_SYMBOL: Partial<Record<Schlagwort, string>> = {
  handy: 'smartphone',
  handbuch: 'book-open',
  rundgang: 'map',
  verwalten: 'wrench',
  paket: 'boxes',
};

export function Schlagworte({ x }: { x: TippAnzeige }) {
  const worte = schlagworteVon(x);
  if (!worte.length) return null;
  return (
    <span className={s.worte}>
      {worte.map((w) => (
        <Etikett key={w} art={w === 'neu' ? 'gut' : 'leise'} klein>
          <AnsichtSymbol name={WORT_SYMBOL[w]} /> {schlagwortText(w, x)}
        </Etikett>
      ))}
    </span>
  );
}

interface KarteProps {
  /** Reiter oben an der Karte: Symbol und Name des Fachs. */
  reiter: { symbol: string; text: string };
  /** Kleine Zeile über der Überschrift, z. B. „Tipp 2 von 5“. */
  nr?: string;
  bekannt?: string;
  titel: string;
  titelRef?: Ref<HTMLHeadingElement>;
  text?: string;
  /** Am Handy: großes Symbol über der Überschrift. */
  zeichen?: string;
  children?: ReactNode;
}

/** Eine Karte aus dem Kasten: oben der Reiter, unten die Ränder der Karten dahinter. */
export function Karte({ reiter, nr, bekannt, titel, titelRef, text, zeichen, children }: KarteProps) {
  return (
    <article className={s.karte}>
      <p className={s.reiter}>
        <KartenSymbol name={reiter.symbol} /> {reiter.text}
      </p>
      <div className={s.blatt}>
        {/* Beim Blättern und nach „Verstanden“ bleibt der Fokus am Knopf: Der neue Stand wird vorgelesen. */}
        <div aria-live="polite">
          {(zeichen || nr || bekannt) && (
            <p className={s.kartenkopf}>
              {zeichen ? <Zeichen name={zeichen} gross /> : <span className="leise klein">{nr}</span>}
              {bekannt && (
                <Etikett art="gut" className={s.stempel}>
                  <Symbol name="haken" /> {bekannt}
                </Etikett>
              )}
            </p>
          )}
          <h2 ref={titelRef} tabIndex={titelRef ? -1 : undefined}>
            {titel}
          </h2>
        </div>
        {text && <p className={s.text}>{text}</p>}
        {children}
      </div>
    </article>
  );
}

/** Angaben einer Tipp-Karte. Ohne Überschrift (Pakete, eigene Tipps) steht der Satz selbst groß da, nicht doppelt. */
export function tippKarte(x: TippAnzeige) {
  return {
    reiter: { symbol: THEMA_SYMBOLE[x.bereich], text: t.frei(`entdecken.bereich.${x.bereich}`) },
    bekannt: x.ausgeblendet ? t('entdecken.seite.kenne-ich') : undefined,
    titel: tippTitel(x),
    text: x.titel ? x.text : undefined,
  };
}

/**
 * Knöpfe einer Tipp-Karte: der Weg zur Stelle (im Handbuch, im Rundgang) und „Verstanden“ bzw. „Wieder zeigen“.
 * `vorher`/`nachher`: um „Verstanden“ herum, z. B. den Fokus setzen. `desTages`: Wer den Tipp des Tages ansieht, hat ihn für heute erledigt – wie im Assistenten (#1219).
 */
export function TippKnoepfe(p: { x: TippAnzeige; desTages: boolean; starte(rundgang: string): void; vorher?(): void; nachher?(): void }) {
  const { x } = p;
  const handbuch = handbuchSeite(x.handbuch);
  const art = x.ausgeblendet ? 'neben' : 'haupt';
  const erledigt = () => {
    if (p.desTages) void tippHandlung(x.schluessel, 'erledigt');
  };
  return (
    <div className={s.knoepfe}>
      {handbuch ? (
        <KnopfLink art={art} href={handbuch} neuesFenster>
          {t('entdecken.seite.handbuch')}
        </KnopfLink>
      ) : (
        (x.rundgang || x.ziel) && (
          <Knopf
            art={art}
            onClick={() => {
              erledigt();
              if (x.rundgang) p.starte(x.rundgang);
              else void zeigeZiel(x);
            }}>
            {x.rundgang ? t('entdecken.seite.starten') : t('entdecken.seite.zeigen')}
          </Knopf>
        )
      )}
      <Knopf
        title={x.ausgeblendet ? t('entdecken.seite.einblenden.titel') : undefined}
        onClick={async () => {
          p.vorher?.();
          await tippHandlung(x.schluessel, x.ausgeblendet ? 'einblenden' : 'ausblenden');
          p.nachher?.();
        }}>
        {x.ausgeblendet ? t('entdecken.seite.einblenden') : t('entdecken.seite.verstanden')}
      </Knopf>
    </div>
  );
}

/** „Hier findest du es“: die Oberfläche als Skizze, die Stelle hervorgehoben. Der Satz daneben sagt dasselbe. */
export function Skizze({ x }: { x: TippAnzeige }) {
  const stelle = stelleVon(x);
  if (!stelle) return null;
  const an = (...hier: Stelle[]) => (hier.includes(stelle) ? s.hier : undefined);
  return (
    <figure className={s.skizze}>
      <div className={s.schirm} aria-hidden="true">
        <div className={s.schirmkopf}>
          <i />
          <i className={an('suche')} />
          <i className={an('neu')} />
          <i className={an('konto')} />
        </div>
        <div className={s.schirmrumpf}>
          <div>
            <i />
            <i className={an('ansichten', 'werkbank')} />
            <i />
            <i />
          </div>
          <div className={s.schirmliste}>
            <i className={an('liste')} />
            <i className={an('liste')} />
            <i className={an('liste')} />
          </div>
          <div className={s.schirmmappe}>
            <i className={an('mappe')} />
            <i />
            <i />
          </div>
        </div>
        {stelle === 'assistent' && <i className={`${s.schirmassistent} ${s.hier}`} />}
      </div>
      <figcaption>
        <AnsichtSymbol name="map-pin" />
        <span>
          <strong>{t('entdecken.seite.hier')}</strong>
          <br />
          {t(`entdecken.seite.ort.${stelle}`)}
        </span>
      </figcaption>
    </figure>
  );
}

/** Schritte eines Rundgangs, nummeriert; am Handy als Karte mit großem Symbol, der Knopf steht dort unten am Rand. */
export function RundgangKarte({ r, gesehen, gross, children }: { r: Rundgang; gesehen: boolean; gross?: boolean; children?: ReactNode }) {
  return (
    <Karte
      reiter={{ symbol: 'map', text: t('entdecken.seite.rundgang') }}
      nr={gross ? undefined : t('entdecken.seite.schritte', { anzahl: r.schritte.length })}
      bekannt={gesehen ? t('entdecken.seite.gesehen') : undefined}
      zeichen={gross ? rundgangSymbol(r.schluessel) : undefined}
      titel={r.titel}
      text={r.beschreibung}>
      <ol className={s.schritte}>
        {r.schritte.map((x) => (
          <li key={x.schluessel}>{x.titel}</li>
        ))}
      </ol>
      {children}
    </Karte>
  );
}
