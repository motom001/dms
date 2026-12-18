art: minor

## Neu

- **E-Rechnungen prüfen und lesbar anzeigen** (#2140): Mit dem neuen, freiwilligen **Zusatzdienst E-Rechnung** prüft Ablago E-Rechnungen (XRechnung, ZUGFeRD/Factur-X im Profil EN 16931) mit den amtlichen Werkzeugen der KoSIT. Über dem geöffneten Dokument – auch in der Post – steht dann „Gültige E-Rechnung“ oder „E-Rechnung mit 2 Fehlern“ mit den Meldungen zum Aufklappen, und **Lesbar anzeigen** öffnet die Rechnung als übersichtliche Seite. Eine XRechnung als `.xml` zeigt Ablago gleich lesbar. Der Dienst läuft als eigener Container im Heimnetz, ohne Internet (Beispiel in `deploy/beispiele/e-rechnung`, Anleitung im Administratorhandbuch unter *E-Rechnung prüfen und anzeigen*); die Adresse trägst du unter *Werkbank → Pakete → E-Rechnung lesen* ein. Ohne den Dienst bleibt alles wie bisher.
