import { useEffect, useRef, useState, type FormEvent } from 'react';
import { appLink, GERAETENAME_MAX, IPHONE } from '../../../shared/src/geraete';
import { kontoApi } from '../api/konto';
import { Feld, Knopf, KnopfLink } from '../bausteine';
import { useKonto } from '../konto';
import { geheZu, Link } from '../ort';
import { t } from '../sprache';
import { useNetzadresse } from './netzadresse';
import s from './AppVerbinden.module.css';

/**
 * Die Ablago-App auf iPhone und iPad verbinden (#2467): QR-Code anzeigen (fragt vorher nach dem Passwort, wenn die
 * Anmeldung nicht frisch ist), warten, „Ist das dein iPhone?“. Niemand tippt etwas ab. Der Weg mit Code bleibt daneben
 * für ältere Versionen der App und für Geräte, die nicht scannen können.
 */
const NACHFRAGE_MS = 1500;

/** QR-Code mit dem Link in die App (#2369). Der Browser zeichnet ihn selbst; `qrcode` lädt erst hier. */
function AppQrCode({ link }: { link: string }) {
  const bild = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    void import('qrcode').then((q) => bild.current && q.default.toCanvas(bild.current, link, { margin: 2, width: 240 }));
  }, [link]);
  return (
    <div className="link-qr-bild">
      <canvas ref={bild} role="img" aria-label={t('profil.geraete.ip.qr')} />
    </div>
  );
}

type Lage =
  | { stand: 'start' }
  | { stand: 'warten'; einladung: string }
  | { stand: 'da'; einladung: string; geraet: string; vergleich: string; mehrere: boolean }
  | { stand: 'abgelaufen' }
  | { stand: 'erlaubt'; name: string }
  | { stand: 'abgelehnt'; gemeldet?: boolean };

/** Bis zur Antwort der Person alle {@link NACHFRAGE_MS} fragen: Hat ein Gerät den QR-Code gescannt, oder noch eines? */
function useWarten(lage: Lage, ruht: boolean, setLage: (l: Lage) => void) {
  const einladung = !ruht && (lage.stand === 'warten' || lage.stand === 'da') ? lage.einladung : null;
  useEffect(() => {
    if (!einladung) return;
    let aktiv = true;
    let uhr: ReturnType<typeof setTimeout>;
    const frage = async () => {
      try {
        const r = await kontoApi.einladungStand(einladung);
        if (!aktiv) return;
        if (r.stand === 'da') setLage({ ...r, einladung });
        if (r.stand === 'abgelaufen') return setLage({ stand: 'abgelaufen' });
      } catch {
        // Kurz nicht erreichbar: im nächsten Takt wieder.
      }
      if (aktiv) uhr = setTimeout(() => void frage(), NACHFRAGE_MS);
    };
    uhr = setTimeout(() => void frage(), NACHFRAGE_MS);
    return () => {
      aktiv = false;
      clearTimeout(uhr);
    };
  }, [einladung, setLage]);
}

/** Ablago am PC ist nicht im Netzwerk offen (#2488): sagen, warum das iPhone es nicht erreicht, und zur Einstellung führen. */
export function NurAmPc() {
  return (
    <div className="hinweis stapel">
      <p>{t('profil.geraete.ip.nur-am-pc')}</p>
      <p>
        <Link to="/werkbank/betrieb" className="verweis">
          {t('profil.geraete.ip.nur-am-pc.link')}
        </Link>
      </p>
    </div>
  );
}

export function AppVerbinden({ zurueck, liste, perCode }: { zurueck: string; liste: string; perCode: string }) {
  const [lage, setLage] = useState<Lage>({ stand: 'start' });
  const netz = useNetzadresse();
  const [fehler, setFehler] = useState<string>();
  // Während die Antwort der Person unterwegs ist, wäre die Einladung sonst kurz „abgelaufen“.
  const [entscheidet, setEntscheidet] = useState(false);
  useWarten(lage, entscheidet, setLage);

  async function anzeigen() {
    setFehler(undefined);
    try {
      setLage({ stand: 'warten', einladung: (await kontoApi.einladen(IPHONE.kennung)).einladung });
    } catch (x) {
      setFehler((x as Error).message);
    }
  }
  const zeigeKnopf = (
    <Knopf art="haupt" onClick={anzeigen}>
      {lage.stand === 'start' ? t('profil.geraete.ip.anzeigen') : t('profil.geraete.ip.neu')}
    </Knopf>
  );

  return (
    <div className="blatt stapel" data-anker="konto.geraete.iphone">
      <p>
        <Link to={zurueck} className="verweis">
          {t('profil.geraete.zurueck-wahl')}
        </Link>
      </p>
      <h2 className="h3">{t('profil.geraete.ip.titel')}</h2>
      {lage.stand === 'start' && (
        <>
          <p>{t('profil.geraete.ip.app.text')}</p>
          <p className="leise">{t('profil.geraete.ip.darf')}</p>
          {netz?.gesperrt && <NurAmPc />}
          <div className="knoepfe">
            {netz && !netz.gesperrt && zeigeKnopf}
            <KnopfLink href={IPHONE.download} neuesFenster>
              {t('profil.geraete.ip.anleitung')}
            </KnopfLink>
          </div>
        </>
      )}
      {lage.stand === 'warten' && netz && (
        <>
          <p>{t('profil.geraete.ip.scannen')}</p>
          <AppQrCode link={appLink(netz.adresse, lage.einladung)} />
          <p className={s.warten} role="status">
            <span className={s.kreisel} aria-hidden="true" />
            {t('profil.geraete.ip.warten')}
          </p>
          <div className="knoepfe">
            <KnopfLink href={appLink(netz.adresse, lage.einladung)}>{t('profil.geraete.ip.oeffnen')}</KnopfLink>
          </div>
          <p className="leise klein">
            <Link to={perCode} className="verweis">
              {t('profil.geraete.ip.mit-code')}
            </Link>
          </p>
        </>
      )}
      {lage.stand === 'da' && <Bestaetigen lage={lage} fertig={setLage} unterwegs={setEntscheidet} />}
      {lage.stand === 'abgelaufen' && <p role="status">{t('profil.geraete.ip.abgelaufen')}</p>}
      {lage.stand === 'erlaubt' && (
        <div className="hinweis gut stapel" role="status">
          <p>
            <strong>{t('profil.geraete.ip.verbunden', { name: lage.name })}</strong>
          </p>
          <p>{t('profil.geraete.ip.verbunden.text')}</p>
        </div>
      )}
      {lage.stand === 'abgelehnt' && (
        <div role="status">
          <p>{t('profil.geraete.ip.nein.text')}</p>
          {lage.gemeldet !== undefined && <p>{t(lage.gemeldet ? 'profil.geraete.gemeldet' : 'profil.geraete.nicht-gemeldet')}</p>}
        </div>
      )}
      {fehler && <p className="fehlertext">{fehler}</p>}
      {(lage.stand === 'abgelaufen' || lage.stand === 'abgelehnt') && <div className="knoepfe">{zeigeKnopf}</div>}
      {lage.stand === 'erlaubt' && (
        <div className="knoepfe">
          <Knopf art="haupt" onClick={() => geheZu(liste)}>
            {t('profil.geraete.zur-liste')}
          </Knopf>
        </div>
      )}
    </div>
  );
}

/** „Ist das dein iPhone?“ – Modell und Zahl wie auf dem Gerät, dazu ein Name, unter dem es in der Liste steht. */
function Bestaetigen({
  lage,
  fertig,
  unterwegs,
}: {
  lage: Extract<Lage, { stand: 'da' }>;
  fertig: (l: Lage) => void;
  unterwegs: (ja: boolean) => void;
}) {
  const { ich } = useKonto();
  const geraet = lage.geraet.startsWith('iPad') ? 'iPad' : 'iPhone';
  const [name, setName] = useState(() => t('profil.geraete.ip.name.vorschlag', { geraet, person: ich.name.split(' ')[0] }));
  const [fehler, setFehler] = useState<string>();
  async function entscheiden(erlauben: boolean, melden = false) {
    setFehler(undefined);
    unterwegs(true);
    try {
      const r = await kontoApi.einladungEntscheiden(lage.einladung, { erlauben, name, melden });
      if (erlauben) fertig({ stand: 'erlaubt', name: r.name });
      else fertig({ stand: 'abgelehnt', gemeldet: melden ? r.gemeldet : undefined });
    } catch (x) {
      setFehler((x as Error).message);
    } finally {
      unterwegs(false);
    }
  }
  return (
    <form
      className="stapel"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void entscheiden(true);
      }}>
      <div role="status">
        <p>
          <strong>{t('profil.geraete.ip.deins', { geraet })}</strong>
        </p>
        <p>{t('profil.geraete.ip.vergleich', { name: lage.geraet })}</p>
        <p className={s.zahl}>{lage.vergleich}</p>
        {lage.mehrere && <p className="fehlertext">{t('profil.geraete.ip.mehrere')}</p>}
      </div>
      <Feld beschriftung={t('profil.geraete.ip.name')}>
        <input value={name} maxLength={GERAETENAME_MAX} onChange={(e) => setName(e.target.value)} />
      </Feld>
      {fehler && <p className="fehlertext">{fehler}</p>}
      <div className="knoepfe">
        <Knopf art="haupt" type="submit">
          {t('profil.geraete.ip.ja')}
        </Knopf>
        <Knopf onClick={() => entscheiden(false)}>{t('profil.geraete.ip.nein')}</Knopf>
        <Knopf symbol="warnung" onClick={() => entscheiden(false, true)}>
          {t('profil.geraete.melden')}
        </Knopf>
      </div>
    </form>
  );
}
