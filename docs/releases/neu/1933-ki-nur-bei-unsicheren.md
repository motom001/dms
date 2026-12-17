art: minor

## Neu

- **KI-Dienst nur bei unsicheren Briefen** (#1933): Mit einem KI-Dienst im Netz (z. B. KI-Assistent mit Claude) erkennt Ablago neue Post jetzt erst selbst und fragt den Dienst nur, wenn es sich beim Mappentyp nicht sicher ist (unter 75 %). „Aus Dokument ausfüllen“ fragt ihn im Hintergrund nur für den wahrscheinlichsten Mappentyp statt für drei. Das spart einen großen Teil der Aufrufe und damit der Kosten. Einstellbar beim Paket unter „KI fragen: nur bei unsicheren Briefen / bei jedem Brief“, die Schwelle im Expertenmodus unter Werkbank → Texterkennung.

## Für Entwickler

- **Prüfstand liest die Vorberechnung** (#1933): Statt „Erkennung neu starten“ wartet der Prüfstand auf das, was Ablago im Hintergrund vorrechnet, und misst so die Aufrufe des KI-Diensts wie im Alltag. Neu: `KI_WANN` (`unsicher` oder `immer`) und im Bericht „Briefe mit KI · ohne“.
