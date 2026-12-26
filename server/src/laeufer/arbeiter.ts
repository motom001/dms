/**
 * Paket-Läufer (#338): der Worker-Thread, in dem ein Aufruf eines Pakets läuft – er kommt aus `@basis-app/packages` (#2499).
 * Eigene Datei, weil der Läufer im Betrieb nur dist/ lesen darf: `npm run build` bündelt sie zu arbeiter.mjs.
 */
import '@basis-app/packages/worker';
