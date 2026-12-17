/*
 * Teilen → Ablago (#2002). Android (Chrome, Edge) schickt geteilte Dateien als POST an /teilen (`share_target` im
 * Manifest). Dieser Service Worker nimmt sie an, legt sie im Speicher des Browsers ab und leitet auf die Seite
 * /teilen weiter. Dort legt die angemeldete Person sie mit einem Tipp in „Neue Post“ – über denselben Weg wie beim
 * Hochladen (mit X-DMS, Sitzung, Rechteprüfung). Eine fremde Seite kann so höchstens etwas zum Bestätigen hinlegen,
 * aber nichts selbst in Ablago ablegen.
 *
 * Bewusst klein: keine anderen Anfragen, kein Zwischenspeichern der Oberfläche.
 */
const SPEICHER = 'ablago-teilen';
const PFAD = '/teilen';

self.addEventListener('install', () => {
  void self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'POST' || url.origin !== self.location.origin || url.pathname !== PFAD) return;
  e.respondWith(annehmen(e.request));
});

async function annehmen(anfrage) {
  try {
    const form = await anfrage.formData();
    const dateien = form.getAll('dateien').filter((d) => typeof d === 'object' && d !== null && 'size' in d && d.size > 0);
    const speicher = await caches.open(SPEICHER);
    // Was vom letzten Teilen noch liegt, ersetzt das neue – es zählt, was gerade geteilt wurde.
    for (const alt of await speicher.keys()) await speicher.delete(alt);
    const zeit = String(Date.now());
    for (const [i, d] of dateien.entries()) {
      const koepfe = {
        'content-type': d.type || 'application/octet-stream',
        'x-name': encodeURIComponent(d.name || 'datei'),
        'x-zeit': zeit,
      };
      await speicher.put(`${PFAD}/datei/${i}`, new Response(d, { headers: koepfe }));
    }
    return Response.redirect(`${PFAD}?geteilt=${dateien.length}`, 303);
  } catch {
    return Response.redirect(`${PFAD}?fehler=1`, 303);
  }
}
