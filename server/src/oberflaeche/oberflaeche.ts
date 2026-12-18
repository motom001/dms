import { eingebautGewuenscht, hilfeAntwort, hilfeSenden, type HilfeOptionen } from './hilfe';
import type { FastifyReply } from 'fastify';
import { t } from '../sprache/sprache';

/**
 * Ausweichregel für die Oberfläche (#932) – gleich in allen Betriebsarten (normal, Einrichtungsmodus, Lasttestmodus).
 *
 * Seiten der Oberfläche (`/ablage/…`, `/werkbank/…`) gibt es nur im Browser: Ein unbekannter Pfad bekommt index.html.
 * Eine fehlende **Datei** der Oberfläche dagegen bekommt 404 – sonst lädt der Browser die Startseite als Skript oder
 * Stylesheet, meldet nur einen MIME-Fehler, und die Oberfläche erkennt nicht, dass sie zu einer anderen Version gehört.
 *
 * Als Datei gilt alles unter `/assets/` und jeder Pfad, dessen letzter Abschnitt auf eine Endung der Oberfläche endet.
 * Bewusst eine feste Liste statt „irgendein Punkt“: Seiten der Oberfläche enthalten Punkte (`/ablage/email/lena@example.org`,
 * Kennungen von Paketen), die keine Dateien sind.
 */
const ENDUNGEN = new Set([
  'js',
  'mjs',
  'cjs',
  'css',
  'map',
  'json',
  'webmanifest',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'avif',
  'svg',
  'ico',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'wasm',
  'txt',
  'xml',
  'bcmap',
  'pfb',
]);

export function istDateipfad(url: string): boolean {
  const pfad = url.split('?', 1)[0].split('#', 1)[0];
  if (pfad === '/assets' || pfad.startsWith('/assets/')) return true;
  const letztes = pfad.slice(pfad.lastIndexOf('/') + 1);
  const punkt = letztes.lastIndexOf('.');
  return punkt >= 0 && ENDUNGEN.has(letztes.slice(punkt + 1).toLowerCase());
}

type Antwort = Parameters<typeof hilfeSenden>[0] & {
  request: { method: string };
  dateiZurAdresse(url: string): string | null;
};

/**
 * Für `setNotFoundHandler`: Datei der Oberfläche aus der festen Liste (#1468, nur GET und HEAD), sonst Handbuch (eigene
 * Regeln), fehlende Datei (404) oder index.html.
 */
export function oberflaecheSenden(url: string, reply: Antwort, webDir: string | undefined, hilfe: HilfeOptionen = {}) {
  const m = reply.request.method;
  // Handbuch mit Bildern (#2115) vor der eingebauten Fassung – außer „Hilfe online öffnen“ (#1560) leitet ohnehin um.
  if (hilfe.mitBildern && (m === 'GET' || m === 'HEAD') && (!hilfe.online || eingebautGewuenscht(url.split('?', 2)[1], hilfe.referer))) {
    const gesendet = hilfe.mitBildern(url, reply as unknown as FastifyReply);
    if (gesendet) return gesendet;
  }
  const rel = m === 'GET' || m === 'HEAD' ? reply.dateiZurAdresse(url) : null;
  if (rel) return reply.sendFile(rel);
  const h = hilfeAntwort(url, webDir, hilfe);
  if (h) return hilfeSenden(reply, h);
  if (istDateipfad(url)) return reply.code(404).type('text/plain; charset=utf-8').send(t('meldungen.http.diese-datei-gibt-es'));
  return reply.sendFile('index.html');
}

/**
 * Zwischenspeichern (#1198), gleich in allen Betriebsarten – gesetzt vom Auslieferer (`auslieferer.ts`, #1468).
 * Ein Jahr: Dateien unter /assets/ tragen ihren Inhalt im Namen (Vite) und ändern sich nie. */
export const ASSETS_CACHE = 'public, max-age=31536000, immutable';
/** Alles andere (index.html, Symbole, Manifest): jedes Mal beim Server nachfragen (ETag), nie ungefragt aus dem Cache. */
export const SEITE_CACHE = 'no-cache';
