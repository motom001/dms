/**
 * Teilen → Ablago (#2002): Speicher des Browsers, in den der Service Worker (`web/public/teilen-sw.js`) geteilte
 * Dateien legt. Name und Köpfe müssen zu ihm passen (Test `web/test/teilen.test.ts`).
 */

export const TEILEN_SPEICHER = 'ablago-teilen';
/** Was länger liegt, ist vergessen worden – nicht mehr anbieten. */
const HOECHSTENS_MS = 24 * 60 * 60 * 1000;

/** Geteilte Dateien aus dem Speicher des Browsers; leer ohne Speicher oder Service Worker. */
export async function geteilteDateien(jetzt = Date.now()): Promise<File[]> {
  if (typeof caches === 'undefined') return [];
  const speicher = await caches.open(TEILEN_SPEICHER);
  const dateien: File[] = [];
  for (const anfrage of await speicher.keys()) {
    const r = await speicher.match(anfrage);
    if (!r) continue;
    const zeit = Number(r.headers.get('x-zeit') ?? 0);
    if (!zeit || jetzt - zeit > HOECHSTENS_MS) {
      await speicher.delete(anfrage);
      continue;
    }
    const name = decodeURIComponent(r.headers.get('x-name') ?? '') || 'datei';
    dateien.push(new File([await r.blob()], name, { type: r.headers.get('content-type') ?? '', lastModified: zeit }));
  }
  return dateien;
}

export async function vergessen() {
  if (typeof caches !== 'undefined') await caches.delete(TEILEN_SPEICHER);
}

/** Meldet den Service Worker für „Teilen → Ablago“ an (#2002). Ohne sicheren Kontext oder Unterstützung: nichts. */
export function teilenAnmelden() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !isSecureContext) return;
  navigator.serviceWorker.register('/teilen-sw.js').catch(() => {
    /* Ohne Service Worker geht nur das Teilen nicht – alles andere wie bisher. */
  });
}
