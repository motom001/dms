/**
 * „Original“ einer E-Mail (#1322): Kopf (Von, An, Cc, Datum, Betreff), Text und Anhänge zum Lesen, ohne die .eml
 * oder .msg (#1884) herunterzuladen. Nur Text – HTML-Mails zeigt Ablago als Text, ohne Skripte, Bilder oder Links, die sich selbst öffnen.
 * Geht das Lesen schief, bleibt der Satz mit „Original herunterladen“ wie bisher (#946, #1211).
 */
import { useEffect, useState } from 'react';
import type { Dokument } from '../../../../shared/src/model';
import { mailTyp } from '../../../../shared/src/archivfassung';
import type { MailAnsicht } from '../../../../shared/src/mailansicht';
import { t } from '../../sprache';
import { dokumenteApi, dokumentUrl } from '../../api/dokumente';
import { Knopf } from '../../bausteine';
import { groesse, zeit } from './hilfen';

/** Zeigt Ablago dieses Original als Mail? `.eml` und Outlook `.msg` (#1884). */
const istLesbareMail = (x: Dokument) => mailTyp(x.mime, x.name) !== null;

/** Original, das der Browser nicht zeigt (#946, #1211): eine E-Mail zum Lesen (#1322), sonst ein Satz und „Original herunterladen“. */
export function OhneBrowseransicht({ x, herunterladen }: { x: Dokument; herunterladen: boolean }) {
  return istLesbareMail(x) ? <MailOriginal x={x} herunterladen={herunterladen} /> : <NichtAnzeigbar x={x} herunterladen={herunterladen} />;
}

/** Ein Original, das der Browser nicht zeigt: ein Satz und „Original herunterladen“. */
function NichtAnzeigbar({ x, herunterladen }: { x: Dokument; herunterladen: boolean }) {
  const endung = /\.([^.]{1,8})$/.exec(x.name)?.[1]?.toLowerCase();
  return (
    <div className="dokansicht-leer">
      <p>{endung ? t('ablage.dokumente.original-nicht-anzeigbar', { endung }) : t('ablage.dokumente.original-nicht-anzeigbar-ohne')}</p>
      {herunterladen && <Herunterladen x={x} />}
    </div>
  );
}

function Herunterladen({ x }: { x: Dokument }) {
  return (
    <Knopf
      symbol="herunterladen"
      onClick={() => {
        location.assign(dokumentUrl(x.id, true));
      }}>
      {t('ablage.dokumente.original-herunterladen')}
    </Knopf>
  );
}

function MailOriginal({ x, herunterladen }: { x: Dokument; herunterladen: boolean }) {
  const [m, setM] = useState<MailAnsicht | null | 'fehler'>(null);
  useEffect(() => {
    let aktiv = true;
    setM(null);
    dokumenteApi.mail(x.id).then(
      (r) => aktiv && setM(r),
      () => aktiv && setM('fehler'),
    );
    return () => {
      aktiv = false;
    };
  }, [x.id, x.sha256]);
  if (m === 'fehler') return <NichtAnzeigbar x={x} herunterladen={herunterladen} />;
  if (!m) return <p className="dokansicht-lade leise">{t('ablage.dokumente.mail.laedt')}</p>;
  const kopf: Array<[string, string]> = [
    [t('ablage.dokumente.mail.von'), m.von.join(', ')],
    [t('ablage.dokumente.mail.an'), m.an.join(', ')],
    [t('ablage.dokumente.mail.cc'), m.cc.join(', ')],
    [t('ablage.dokumente.mail.datum'), m.datum ? zeit(m.datum) : ''],
  ];
  return (
    <article className="mailansicht" aria-label={t('ablage.dokumente.mail.ansicht', { name: x.name })}>
      {/* Keine Überschrift: Die Ansicht steht unter verschiedenen Ebenen (Liste, Übernehmen) – axe heading-order. */}
      <p className="mailansicht-betreff">{m.betreff || t('ablage.dokumente.mail.ohne-betreff')}</p>
      <dl className="dok-ueber">
        {kopf
          .filter(([, w]) => w)
          .map(([k, w]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{w}</dd>
            </div>
          ))}
      </dl>
      <div className="mailansicht-text" tabIndex={0} role="region" aria-label={t('ablage.dokumente.mail.text')}>
        {m.text || <span className="leise">{t('ablage.dokumente.mail.ohne-text')}</span>}
      </div>
      {m.gekuerzt && <p className="leise klein">{t('ablage.dokumente.mail.gekuerzt')}</p>}
      {m.anhaenge.length > 0 && (
        <section aria-label={t('ablage.dokumente.mail.anhaenge', { anzahl: m.anhaenge.length })}>
          <p className="mailansicht-anhaenge">{t('ablage.dokumente.mail.anhaenge', { anzahl: m.anhaenge.length })}</p>
          <ul>
            {m.anhaenge.map((a, i) => (
              <li key={i}>
                {a.name} {a.groesse > 0 && <span className="leise">· {groesse(a.groesse)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {herunterladen && (
        <div>
          <Herunterladen x={x} />
        </div>
      )}
    </article>
  );
}
