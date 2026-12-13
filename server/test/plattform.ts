/**
 * Tests, die Linux voraussetzen (#1959): Container und Start-Skripte, /proc, Unix-Rechte (chmod), Prozessgruppen und
 * nice je Faden, Symlinks, Dateinamen mit Doppelpunkt oder Shell-Skripte als Ersatzprogramme. Unter Windows werden sie
 * übersprungen – mit Grund im Protokoll; das Gegenstück für Windows prüft die CI dort eigens.
 */
export const NUR_LINUX: string | false =
  process.platform === 'win32' ? 'setzt Linux voraus (Container, /proc, Unix-Rechte, Symlinks oder Shell)' : false;
