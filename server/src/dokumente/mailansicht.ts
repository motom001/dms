/**
 * Lese-Ansicht einer E-Mail (#1322): Kopf, Text und Anhänge einer `.eml` mit mailparser (MIT), einer Outlook-`.msg`
 * (#1884) mit msgreader im Arbeiter (formate/msg.ts). Nur Text: HTML wandelt mailparser in Text um; Skripte, Bilder
 * und andere externe Inhalte erreichen den Browser nie.
 */
import type { Readable } from 'node:stream';
import { simpleParser, type AddressObject } from 'mailparser';
import { MAILTEXT_MAX, type MailAnsicht } from '../../../shared/src/mailansicht';
import { arbeiteBis } from '../arbeit';
import { MSG_LESEN_MS } from '../grundlagen/grenzen';

const adressen = (a: AddressObject | AddressObject[] | undefined): string[] =>
  (Array.isArray(a) ? a : a ? [a] : [])
    .flatMap((x) => x.value)
    .map((v) => (v.name && v.address ? `${v.name} <${v.address}>` : v.address || v.name || ''))
    .filter(Boolean);

/** Bild-Adressen (Logos, Zählpixel) aus dem umgewandelten Text entfernen – wie beim Abholen aus dem Postfach. */
const bereinigeMailtext = (text: string) =>
  text
    .replace(/\[https?:\/\/[^\]\s]{0,512}\.(gif|png|jpe?g|webp|svg|bmp)(\?[^\]\s]{0,512})?\]/gi, '')
    .replace(/\r/g, '')
    .replace(/(?<![ \t])[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/**
 * mailparser macht aus HTML nur dann Text, wenn es keinen Textteil gibt und das HTML die ganze Mail ist – eine reine
 * HTML-Mail mit eingebetteten Bildern oder Anhängen bliebe ohne Text. Dann das HTML allein noch einmal umwandeln.
 */
async function textAusHtml(html: string): Promise<string> {
  const m = await simpleParser(Buffer.from(`Content-Type: text/html; charset=utf-8\r\n\r\n${html}`, 'utf8'), { skipImageLinks: true });
  return m.text ?? '';
}

export async function mailAnsicht(quelle: Buffer | Readable): Promise<MailAnsicht> {
  const m = await simpleParser(quelle, { skipImageLinks: true });
  const text = bereinigeMailtext(m.text || (typeof m.html === 'string' ? await textAusHtml(m.html) : ''));
  return {
    betreff: (m.subject ?? '').trim(),
    von: adressen(m.from),
    an: adressen(m.to),
    cc: adressen(m.cc),
    datum: m.date && !Number.isNaN(m.date.getTime()) ? m.date.toISOString() : null,
    text: text.slice(0, MAILTEXT_MAX),
    gekuerzt: text.length > MAILTEXT_MAX,
    // Eingebettete Bilder (Logos, Signaturen) sind Teil der HTML-Mail, keine Anhänge.
    anhaenge: m.attachments
      .filter((a) => !(a.contentType.startsWith('image/') && a.related === true))
      .map((a, i) => ({
        name: a.filename || (a.contentType === 'message/rfc822' ? `${i + 1}.eml` : String(i + 1)),
        mime: a.contentType,
        groesse: a.size,
      })),
  };
}

/** Text einer gelesenen .msg (#1884): der Textteil, sonst das HTML als Text – bereinigt wie bei der .eml. */
export async function msgText(m: { text: string; html: string | null }): Promise<string> {
  return bereinigeMailtext(m.text || (m.html ? await textAusHtml(m.html) : ''));
}

/** Lese-Ansicht einer Outlook-Nachricht (.msg, #1884): gelesen im Arbeiter, ohne die Bytes der Anhänge. */
export async function msgAnsicht(quelle: Buffer): Promise<MailAnsicht> {
  const m = await arbeiteBis(MSG_LESEN_MS, 'liesMsg', quelle, false);
  const text = await msgText(m);
  return {
    betreff: m.betreff,
    von:
      m.absenderName || m.absenderAdresse
        ? [m.absenderName && m.absenderAdresse ? `${m.absenderName} <${m.absenderAdresse}>` : m.absenderAdresse || m.absenderName]
        : [],
    an: m.an,
    cc: m.cc,
    datum: m.datum,
    text: text.slice(0, MAILTEXT_MAX),
    gekuerzt: text.length > MAILTEXT_MAX,
    anhaenge: m.anhaenge.filter((a) => !a.eingebettet).map((a) => ({ name: a.name, mime: a.mime, groesse: a.groesse })),
  };
}
