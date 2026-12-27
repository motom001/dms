// Throwaway trial for #2576: tiny read-only WebDAV server with several kinds of folder shortcuts.
import https from 'node:https';
import { appendFileSync, readFileSync, existsSync } from 'node:fs';
const PORT = 443;
const u16 = (s) => Buffer.from(s, 'utf16le');
const u16z = (s) => u16(s + '\0');
const ansiz = (s) => Buffer.from(s + '\0', 'latin1');
const CLSID = '0114020000000000c000000000000046';
const block = (sig, body) => { const h = Buffer.alloc(8); h.writeUInt32LE(8 + body.length, 0); h.writeUInt32LE(sig, 4); return Buffer.concat([h, body]); };
function envBlock(p) { const b = Buffer.alloc(260 + 520); Buffer.from(p, 'latin1').copy(b, 0, 0, 259); u16(p).copy(b, 260, 0, 518); return block(0xa0000001, b); }
const item = (b) => { const n = Buffer.alloc(2); n.writeUInt16LE(b.length + 2); return Buffer.concat([n, b]); };
function folderItem(name) {
  const main = Buffer.concat([Buffer.from([0x35, 0]), Buffer.alloc(8), Buffer.from([0x10, 0]), u16z(name)]);
  const head = Buffer.alloc(46); const n = u16z(name), end = Buffer.alloc(2); end.writeUInt16LE(main.length + 2);
  head.writeUInt16LE(46 + n.length + 2, 0); head.writeUInt16LE(9, 2); head.writeUInt32LE(0xbeef0004, 4); head.writeUInt16LE(0x2e, 16);
  return item(Buffer.concat([main, head, n, end]));
}
function idList(net, dirs) {
  const root = item(Buffer.from('1f58602c8d20ea3a6910a2d708002b30309d', 'hex'));
  const share = item(Buffer.concat([Buffer.from([0xc3, 0x01, 0xa5]), ansiz(net), ansiz('Web Client Network'), Buffer.from([0x2e, 0])]));
  return Buffer.concat([root, share, ...dirs.map(folderItem), Buffer.alloc(2)]);
}
function linkInfo(net, suffix) {
  const a = Buffer.from(net + '\0', 'latin1'), s = Buffer.from(suffix + '\0', 'latin1'), h = Buffer.alloc(0x1c + 0x14);
  h.writeUInt32LE(h.length + a.length + s.length, 0); h.writeUInt32LE(0x1c, 4); h.writeUInt32LE(2, 8); h.writeUInt32LE(0x1c, 20); h.writeUInt32LE(h.length + a.length, 24);
  h.writeUInt32LE(0x14 + a.length, 0x1c); h.writeUInt32LE(2, 0x20); h.writeUInt32LE(0x14, 0x24); h.writeUInt32LE(0x2e0000, 0x2c);
  return Buffer.concat([h, a, s]);
}
function lnk({ host, dirs, rel, icon, info, env, vista, ids }) {
  const net = `\\\\${host}\\DavWWWRoot`, parts = [], head = Buffer.alloc(76); let flags = 0x80;
  const str = (s) => { const n = Buffer.alloc(2); n.writeUInt16LE(s.length); parts.push(n, u16(s)); };
  if (ids) { flags |= 1; const l = idList(net, dirs), n = Buffer.alloc(2); n.writeUInt16LE(l.length); parts.push(n, l); }
  if (info) { flags |= 2; parts.push(linkInfo(net, dirs.join('\\'))); }
  if (rel) { flags |= 8; str(rel); }
  if (icon) { flags |= 0x40; str(icon[0]); head.writeInt32LE(icon[1], 56); }
  if (env) { flags |= 0x200; parts.push(envBlock(`${net}\\${dirs.join('\\')}`)); }
  if (vista) parts.push(block(0xa000000c, idList(net, dirs)));
  parts.push(Buffer.alloc(4));
  head.writeUInt32LE(0x4c, 0); Buffer.from(CLSID, 'hex').copy(head, 4);
  head.writeUInt32LE(flags, 20); head.writeUInt32LE(0x10, 24); head.writeUInt32LE(1, 60);
  return Buffer.concat([head, ...parts]);
}
const F = (s) => ({ file: Buffer.isBuffer(s) ? s : Buffer.from(s) });
const ICON = ['%SystemRoot%\\System32\\shell32.dll', 3];
const dirs = ['webdav', 'Kontakte', 'Fachbetrieb Müller'];
const TARGET = '/webdav/Kontakte/Fachbetrieb%20M%C3%BCller/';
const root = (h) => { const host = h.replace(/:.*/, '') + '@SSL'; return { webdav: {
  Kontakte: { 'Fachbetrieb Müller': { 'Visitenkarte.txt': F('Fachbetrieb') } },
  Heizung: {
    'Wartungsprotokoll.txt': F('Protokoll'), 'Echter Ordner': { 'a.txt': F('a') },
    'F Pfad wie Windows.lnk': F(lnk({ host, dirs, info: true, env: true, vista: true, icon: ICON })),
    'G Liste ohne Symbol.lnk': F(lnk({ host, dirs, ids: true, info: true })),
    ...(existsSync('reference.lnk') ? { 'R Von Windows.lnk': F(readFileSync('reference.lnk')) } : {}),
    'H Ordnerverknuepfung': { ro: true, items: { 'desktop.ini': { file: Buffer.from('[.ShellClassInfo]\r\nCLSID2={0AFACED1-E828-11D1-9187-B532F1E9575D}\r\nFlags=2\r\n'), hidden: true }, 'target.lnk': F(lnk({ host, dirs, info: true, env: true, vista: true })) } },
    'I Ordner mit Symbol': { ro: true, items: { 'desktop.ini': { file: Buffer.from('[.ShellClassInfo]\r\nIconResource=%SystemRoot%\\System32\\shell32.dll,43\r\n'), hidden: true }, 'b.txt': F('b') } },
    'X Weiterleitung': { redirect: TARGET },
    'Y Weiterleitung als Ordner': { redirect: TARGET, coll: true },
  } } }; };
const kids = (n) => n.items ?? n;
const find = (p, h) => p.reduce((n, x) => (n && !n.file && !n.redirect ? kids(n)[Object.keys(kids(n)).find((k) => k.toLowerCase() === x.toLowerCase())] : undefined), root(h));
const esc = (s) => s.replace(/&/g, '&amp;');
const D = new Date('2026-03-12T10:00:00Z').toUTCString();
function entry(p, n) {
  const dir = !n.file, h = '/' + p.map(encodeURIComponent).join('/') + (dir && p.length ? '/' : '');
  const type = n.coll ? '<D:collection/>' : n.redirect ? `<D:redirectref/>` : dir ? '<D:collection/>' : '';
  const extra = n.ro ? '<Z:Win32FileAttributes xmlns:Z="urn:schemas-microsoft-com:">00000011</Z:Win32FileAttributes>' : n.hidden ? '<Z:Win32FileAttributes xmlns:Z="urn:schemas-microsoft-com:">00000006</Z:Win32FileAttributes>' : '';
  return `<D:response><D:href>${h}</D:href><D:propstat><D:prop><D:displayname>${esc(p.at(-1) ?? '')}</D:displayname><D:resourcetype>${type}</D:resourcetype>${extra}<D:getlastmodified>${D}</D:getlastmodified><D:creationdate>2026-03-12T10:00:00Z</D:creationdate>${n.file ? `<D:getcontentlength>${n.file.length}</D:getcontentlength>` : ''}</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>`;
}
https.createServer({ pfx: readFileSync('trial.pfx'), passphrase: 'trial' }, (q, r) => {
  const p = decodeURIComponent(q.url).split('/').filter(Boolean), n = find(p, q.headers.host ?? 'x');
  const send = (s, h = {}, b = '') => { appendFileSync('access.log', `${q.method} ${decodeURIComponent(q.url)} ${s} host=${q.headers.host} depth=${q.headers.depth ?? '-'} ua=${q.headers['user-agent']}\n`); r.writeHead(s, { 'content-length': Buffer.byteLength(b), ...h }); r.end(q.method === 'HEAD' ? undefined : b); };
  q.resume();
  if (q.headers.authorization !== 'Basic ' + Buffer.from('lena@example.org:dms_trial').toString('base64')) return send(401, { 'WWW-Authenticate': 'Basic realm="Ablago", charset="UTF-8"' });
  if (q.method === 'OPTIONS') return send(200, { DAV: '1, 2', 'MS-Author-Via': 'DAV', Allow: 'OPTIONS, GET, HEAD, PROPFIND, LOCK, UNLOCK' });
  if (!n) return send(404);
  if (n.redirect) return send(302, { Location: `https://${q.headers.host}${n.redirect}`, 'Redirect-Ref': n.redirect });
  if (q.method === 'PROPFIND') {
    const l = [entry(p, n)];
    if (q.headers.depth !== '0' && !n.file) for (const [k, c] of Object.entries(kids(n))) l.push(entry([...p, k], c));
    return send(207, { 'content-type': 'text/xml; charset="utf-8"' }, `<?xml version="1.0" encoding="utf-8"?><D:multistatus xmlns:D="DAV:">${l.join('')}</D:multistatus>`);
  }
  if (q.method === 'GET' || q.method === 'HEAD') return n.file ? send(200, { 'content-type': 'application/octet-stream', 'last-modified': D }, n.file) : send(200, {}, 'folder');
  send(405);
}).listen(PORT, '127.0.0.1', () => console.log('listening'));
