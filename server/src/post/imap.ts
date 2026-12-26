import { ImapFlow, type MessageStructureObject } from 'imapflow';
import { simpleParser } from 'mailparser';
import type { GeleseneMail, ImapSitzung, ImapVerbinder, MailKopf, MailLeser } from './postfach-typen';
import { t } from '../sprache/sprache';
import { MAIL_INLINE_BILD_MAX } from '../grundlagen/grenzen';

/**
 * Anbindung der Postfächer (#196) an imapflow und mailparser (beide MIT). Getrennt von postfach.ts,
 * damit der Ablauf ohne Mailserver testbar bleibt.
 */

/** Der Tag davor als Datum: Der Server zählt Tage in seiner Zeitzone, genau prüft postfach.ts. */
const tagVorher = (tag: string) => new Date(Date.parse(`${tag}T00:00:00Z`) - 24 * 3600_000);

/** Anhänge am Aufbau erkennen (Probe, #2495): alles außer Text und eingebetteten Bildern, wie `liesMail`. */
function hatAnhang(x: MessageStructureObject | undefined): boolean {
  if (!x) return false;
  if (x.type?.startsWith('multipart/')) return !!x.childNodes?.some(hatAnhang);
  if (x.disposition === 'attachment') return true;
  if (x.type?.startsWith('image/')) return x.disposition !== 'inline' && !x.id;
  return !x.type?.startsWith('text/') || !!x.dispositionParameters?.filename;
}

export const verbindeImap: ImapVerbinder = async (z, ordner) => {
  const client = new ImapFlow({
    host: z.server,
    port: z.port,
    secure: z.verschluesselung === 'ssl',
    // STARTTLS: verlangen (kein stilles Zurückfallen auf Klartext); „keine“: ausdrücklich ohne.
    doSTARTTLS: z.verschluesselung === 'starttls' ? true : z.verschluesselung === 'keine' ? false : undefined,
    // OAuth 2.0 (#358): imapflow meldet sich dann per OAUTHBEARER bzw. XOAUTH2 an.
    auth: z.zugriffstoken ? { user: z.benutzer, accessToken: z.zugriffstoken } : { user: z.benutzer, pass: z.passwort },
    logger: false,
    connectionTimeout: 20_000,
    socketTimeout: 120_000,
    disableAutoIdle: true,
  });
  await client.connect();
  let lock: { release(): void } | null = null;
  try {
    lock = await client.getMailboxLock(ordner);
  } catch (e) {
    await client.logout().catch(() => {});
    throw e;
  }
  const box = client.mailbox;
  const sitzung: ImapSitzung = {
    uidValidity: box ? String(box.uidValidity) : '',
    anzahl: box ? box.exists : 0,
    async neue(abUid, o = {}) {
      const aus: MailKopf[] = [];
      if (!client.mailbox || !client.mailbox.exists) return aus;
      let bereich = `${Math.max(1, abUid)}:*`;
      if (o.seit) {
        const uids = await client.search({ uid: bereich, since: tagVorher(o.seit) }, { uid: true });
        if (!uids || !uids.length) return aus;
        bereich = uids.join(',');
      }
      const felder = { uid: true, envelope: true, internalDate: true, bodyStructure: o.aufbau };
      for await (const m of client.fetch(bereich, felder, { uid: true })) {
        if (m.uid < abUid) continue;
        const von = m.envelope?.from?.[0];
        const datum = m.internalDate ?? m.envelope?.date;
        aus.push({
          uid: m.uid,
          messageId: m.envelope?.messageId,
          betreff: m.envelope?.subject,
          absenderName: von?.name,
          absenderAdresse: von?.address?.toLowerCase(),
          datum: datum ? new Date(datum) : undefined,
          ...(o.aufbau ? { anhang: hatAnhang(m.bodyStructure) } : {}),
        });
      }
      return aus.sort((a, b) => a.uid - b.uid);
    },
    async quelle(uid) {
      const m = await client.fetchOne(String(uid), { source: true }, { uid: true });
      if (!m || !m.source) throw new Error(`Mail ${uid} nicht mehr vorhanden`);
      return m.source;
    },
    async verschiebe(uid, ziel) {
      const liste = await client.list();
      if (!liste.some((x) => x.path === ziel)) await client.mailboxCreate(ziel).catch(() => {});
      await client.messageMove(String(uid), ziel, { uid: true });
    },
    async gelesen(uid) {
      await client.messageFlagsAdd(String(uid), ['\\Seen'], { uid: true });
    },
    async loesche(uid) {
      await client.messageDelete(String(uid), { uid: true });
    },
    async ordnerListe() {
      return (await client.list()).map((x) => x.path);
    },
    async legeOrdnerAn(name) {
      await client.mailboxCreate(name);
    },
    async schliessen() {
      lock?.release();
      await client.logout().catch(() => {});
    },
    // Externe Dienste (#565): Bytes der Sitzung laut imapflow.
    bytes() {
      const s = client.stats();
      return { hin: s.sent, zurueck: s.received };
    },
  };
  return sitzung;
};

/** Kleine eingebettete Bilder (Logos, Signaturen) überspringen; angehängte Mails bleiben ein Dokument. */
export const liesMail: MailLeser = async (quelle) => {
  const m = await simpleParser(quelle, { skipImageLinks: true });
  const von = m.from?.value?.[0];
  const anhaenge: GeleseneMail['anhaenge'] = m.attachments.map((a, i) => {
    const bild = a.contentType.startsWith('image/');
    const eingebettet = bild && (a.related === true || (a.contentDisposition === 'inline' && a.size < MAIL_INLINE_BILD_MAX));
    const endung = a.contentType === 'message/rfc822' ? '.eml' : '';
    const name = (a.filename || t('meldungen.imap.anhang', { wert: i + 1, endung })).replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim();
    return {
      name: endung && !name.toLowerCase().endsWith('.eml') ? `${name}${endung}` : name,
      mime: a.contentType,
      inhalt: a.content,
      eingebettet,
    };
  });
  // Nur Text: HTML wandelt mailparser in Text um; externe Inhalte werden nie geladen.
  // Bild-Adressen (Logos, Zählpixel) aus der Umwandlung entfernen; Links bleiben lesbar.
  // Reine HTML-Mail mit eingebetteten Bildern oder Anhängen: mailparser macht dann keinen Text daraus (#1322) –
  // das HTML allein noch einmal umwandeln, sonst bliebe die Post ohne Text.
  const roh =
    m.text ||
    (typeof m.html === 'string'
      ? ((await simpleParser(Buffer.from(`Content-Type: text/html; charset=utf-8\r\n\r\n${m.html}`, 'utf8'), { skipImageLinks: true }))
          .text ?? '')
      : '');
  const text = roh
    .replace(/\[https?:\/\/[^\]\s]{0,512}\.(gif|png|jpe?g|webp|svg|bmp)(\?[^\]\s]{0,512})?\]/gi, '')
    .replace(/\r/g, '')
    .replace(/(?<![ \t])[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return {
    messageId: m.messageId,
    betreff: (m.subject ?? '').trim(),
    datum: m.date ?? null,
    absenderName: von?.name ?? '',
    absenderAdresse: (von?.address ?? '').toLowerCase(),
    text,
    anhaenge,
  };
};
