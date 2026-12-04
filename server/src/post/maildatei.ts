/**
 * Mail als Datei ablegen (#1884): Wer eine E-Mail aus dem Mailprogramm in „Neue Post“ zieht, bekommt eine `.msg`
 * (Outlook) oder `.eml`. Ablago macht daraus dieselbe Post wie aus dem Postfach (#999): Betreff, Absender, Datum und
 * Text an der Post, jeder Anhang ein eigenes Dokument in der Reihenfolge der Mail, die abgelegte Datei unverändert als
 * „Original-E-Mail“ dahinter (ohne Anhänge: als Hauptdokument).
 *
 * Die `.eml` liest mailparser wie beim Postfach (imap.ts), die `.msg` msgreader im Arbeiter (formate/msg.ts): ein
 * fremdes Binärformat, darum mit Zeit- und Speichergrenze außerhalb des Hauptfadens.
 */
import { NOTIZ_MAX, POST_KANAL, type Mappe } from '../../../shared/src/model';
import { tagIn } from '../../../shared/src/region';
import { arbeiteBis } from '../arbeit';
import { msgText } from '../dokumente';
import { Fachfehler } from '../grundlagen/fehler';
import { MSG_LESEN_MS } from '../grundlagen/grenzen';
import { t } from '../sprache/sprache';
import type { Zugriff } from '../kern';
import { liesMail } from './imap';
import type { PostDienst } from './post.dienst';
import { legeAnhaengeAb, type AnhaengeDienst } from './postfach-anhaenge';
import type { GeleseneMail } from './postfach-typen';

const CFB = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
/** Outlook-Nachricht am Inhalt erkannt (Compound File), nicht am Namen. */
const istCfb = (b: Buffer) => b.length >= 8 && CFB.every((x, i) => b[i] === x);

/** Eine abgelegte Mail-Datei lesen: `.msg` (am Inhalt erkannt) im Arbeiter, sonst als `.eml` mit mailparser. */
async function liesMailDatei(quelle: Buffer): Promise<GeleseneMail & { art: 'eml' | 'msg' }> {
  if (!istCfb(quelle)) return { ...(await liesMail(quelle)), art: 'eml' };
  let m;
  try {
    m = await arbeiteBis(MSG_LESEN_MS, 'liesMsg', quelle, true);
  } catch (e) {
    throw new Fachfehler(422, t('meldungen.maildatei.nicht-lesbar', { grund: (e as Error).message }));
  }
  const datum = m.datum ? new Date(m.datum) : null;
  return {
    ...(m.messageId ? { messageId: m.messageId } : {}),
    betreff: m.betreff,
    datum,
    absenderName: m.absenderName,
    absenderAdresse: m.absenderAdresse,
    text: await msgText(m),
    anhaenge: m.anhaenge.map(({ name, mime, inhalt, eingebettet }) => ({ name, mime, inhalt, eingebettet })),
    art: 'msg',
  };
}

export interface MaildateiDienst extends AnhaengeDienst {
  readonly post: Pick<PostDienst, 'legePostAn'>;
}

/**
 * Post aus einer abgelegten Mail-Datei (#1884). `name`: Dateiname, wie er ankam – das Original behält ihn.
 * Abgelehnte Anhänge (zu groß, leer) stehen wie beim Postfach in der Historie der Post.
 */
export async function postAusMaildatei(
  dienst: MaildateiDienst,
  quelle: Buffer,
  e: { name: string; an?: string | null; kanal?: string },
  ich: { id: string; name: string },
  z: Zugriff,
): Promise<{ post: Mappe; dokumente: number }> {
  if (!quelle.length) throw new Fachfehler(422, t('meldungen.dienst.die-datei-ist-leer'));
  const mail = await liesMailDatei(quelle);
  const absender =
    mail.absenderName && mail.absenderAdresse
      ? `${mail.absenderName} <${mail.absenderAdresse}>`
      : mail.absenderAdresse || mail.absenderName;
  const datum = mail.datum && !Number.isNaN(mail.datum.getTime()) ? mail.datum : null;
  const post = await dienst.post.legePostAn(
    {
      betreff: mail.betreff || t('meldungen.postfach.ohne-betreff'),
      von: absender,
      // Kalendertag in der Zone der Region (#1526), wie beim Postfach.
      ...(datum ? { datum: tagIn(datum) } : {}),
      ...(e.an !== undefined ? { an: e.an } : {}),
      nachricht: mail.text.slice(0, NOTIZ_MAX),
    },
    ich,
    z,
    e.kanal ?? POST_KANAL.email,
  );
  const name = e.name.trim() || `${mail.betreff || 'Mail'}.${mail.art}`;
  const dokumente = await legeAnhaengeAb(dienst, {
    postId: post.id,
    mail,
    quelle,
    original: true,
    originalDatei: { name, mime: mail.art === 'msg' ? 'application/vnd.ms-outlook' : 'message/rfc822' },
    von: ich.name,
    benutzerId: ich.id,
  });
  return { post, dokumente };
}
