// Throwaway trial for #2576: tiny read-only WebDAV server with several kinds of folder shortcuts.
import http from 'node:http';
import { appendFileSync, readFileSync, existsSync } from 'node:fs';
const PORT = 8080;
const u16 = (s) => Buffer.from(s, 'utf16le');
const u16z = (s) => u16(s + '\0');
const ansiz = (s) => Buffer.from(s + '\0', 'latin1');
function lnk({ host, path, rel, icon }) {
  let flags = 0x80, head = Buffer.alloc(76);
  const parts = [];
  if (host) {
    flags |= 2;
    const net = `\\\\${host}\\DavWWWRoot`, suffix = path;
    const a = ansiz(net), w = u16z(net);
    const cn = Buffer.alloc(0x1c);
    cn.writeUInt32LE(0x1c + a.length + w.length, 0); cn.writeUInt32LE(2, 4); cn.writeUInt32LE(0x1c, 8); cn.writeUInt32LE(0, 12);
    cn.writeUInt32LE(0x002e0000, 16); cn.writeUInt32LE(0x1c + a.length, 20); cn.writeUInt32LE(0, 24);
    const cnrl = Buffer.concat([cn, a, w]);
    const sa = ansiz(suffix), sw = u16z(suffix), e = u16z('');
    const li = Buffer.alloc(0x24);
    li.writeUInt32LE(0x24 + cnrl.length + sa.length + e.length + sw.length, 0); li.writeUInt32LE(0x24, 4); li.writeUInt32LE(2, 8);
    li.writeUInt32LE(0x24, 20); li.writeUInt32LE(0x24 + cnrl.length, 24);
    li.writeUInt32LE(0, 28); li.writeUInt32LE(0x24 + cnrl.length + sa.length + e.length, 32);
    parts.push(li, cnrl, sa, e, sw);
  }
  const str = (s) => { const n = Buffer.alloc(2); n.writeUInt16LE(s.length); parts.push(n, u16(s)); };
  if (rel) { flags |= 8; str(rel); }
  if (icon) { flags |= 0x40; str(icon[0]); head.writeInt32LE(icon[1], 56); }
  parts.push(Buffer.alloc(4));
  head.writeUInt32LE(0x4c, 0); Buffer.from('0114020000000000c000000000000046', 'hex').copy(head, 4);
  head.writeUInt32LE(flags, 20); head.writeUInt32LE(0x10, 24); head.writeUInt32LE(1, 60);
  return Buffer.concat([head, ...parts]);
}
const F = (s) => ({ file: Buffer.isBuffer(s) ? s : Buffer.from(s) });
const ICON = ['%SystemRoot%\\System32\\shell32.dll', 3];
const target = 'webdav\\Kontakte\\Fachbetrieb Müller';
const root = () => ({ webdav: {
  Kontakte: { 'Fachbetrieb Müller': { 'Visitenkarte.txt': F('Fachbetrieb') } },
  Heizung: {
    'Wartungsprotokoll.txt': F('Protokoll'), 'Echter Ordner': { 'a.txt': F('a') },
    'A Netzpfad.lnk': F(lnk({ host: 'localhost@8080', path: target })),
    'B Netzpfad mit Symbol.lnk': F(lnk({ host: 'localhost@8080', path: target, icon: ICON })),
    'C Relativ.lnk': F(lnk({ rel: '..\\Kontakte\\Fachbetrieb Müller', icon: ICON })),
    'D Netzpfad Punktname.lnk': F(lnk({ host: 'ablago.example.org@8080', path: target, icon: ICON })),
    ...(existsSync('reference.lnk') ? { 'R Von Windows.lnk': F(readFileSync('reference.lnk')) } : {}),
    'X Weiterleitung': { redirect: '/webdav/Kontakte/Fachbetrieb%20M%C3%BCller/' },
  } } });
const find = (p) => p.reduce((n, x) => (n && !n.file && !n.redirect ? n[Object.keys(n).find((k) => k.toLowerCase() === x.toLowerCase())] : undefined), root());
const esc = (s) => s.replace(/&/g, '&amp;');
const D = new Date('2026-03-12T10:00:00Z').toUTCString();
function entry(p, n) {
  const dir = !n.file, h = '/' + p.map(encodeURIComponent).join('/') + (dir && p.length ? '/' : '');
  const type = n.redirect ? `<D:redirectref/>` : dir ? '<D:collection/>' : '';
  const extra = n.redirect ? `<D:reftarget><D:href>${n.redirect}</D:href></D:reftarget><D:redirect-lifetime><D:temporary/></D:redirect-lifetime>` : '';
  return `<D:response><D:href>${h}</D:href><D:propstat><D:prop><D:displayname>${esc(p.at(-1) ?? '')}</D:displayname><D:resourcetype>${type}</D:resourcetype>${extra}<D:getlastmodified>${D}</D:getlastmodified><D:creationdate>2026-03-12T10:00:00Z</D:creationdate>${n.file ? `<D:getcontentlength>${n.file.length}</D:getcontentlength>` : ''}</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>`;
}
http.createServer((q, r) => {
  const p = decodeURIComponent(q.url).split('/').filter(Boolean), n = find(p);
  const send = (s, h = {}, b = '') => { appendFileSync('access.log', `${q.method} ${decodeURIComponent(q.url)} ${s} host=${q.headers.host} depth=${q.headers.depth ?? '-'} ua=${q.headers['user-agent']}\n`); r.writeHead(s, { 'content-length': Buffer.byteLength(b), ...h }); r.end(q.method === 'HEAD' ? undefined : b); };
  q.resume();
  if (q.method === 'OPTIONS') return send(200, { DAV: '1, 2', 'MS-Author-Via': 'DAV', Allow: 'OPTIONS, GET, HEAD, PROPFIND, LOCK, UNLOCK' });
  if (!n) return send(404);
  if (n.redirect) return send(302, { Location: `http://${q.headers.host}${n.redirect}`, 'Redirect-Ref': n.redirect });
  if (q.method === 'PROPFIND') {
    const l = [entry(p, n)];
    if (q.headers.depth !== '0' && !n.file) for (const [k, c] of Object.entries(n)) l.push(entry([...p, k], c));
    return send(207, { 'content-type': 'text/xml; charset="utf-8"' }, `<?xml version="1.0" encoding="utf-8"?><D:multistatus xmlns:D="DAV:">${l.join('')}</D:multistatus>`);
  }
  if (q.method === 'GET' || q.method === 'HEAD') return n.file ? send(200, { 'content-type': 'application/octet-stream', 'last-modified': D }, n.file) : send(200, {}, 'folder');
  send(405);
}).listen(PORT, () => console.log('listening'));
