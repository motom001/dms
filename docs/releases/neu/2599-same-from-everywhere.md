art: minor
tipp: keiner – nichts Neues zu bedienen, außer einer Rückfrage für alle hinter einem Reverse-Proxy

## Geändert

- **Notfallzugang geht auch außerhalb des Heimnetzes** (#2599): Der Haken dafür unter *Anmeldeschutz* entfällt.
- **Einrichtung für alle gleich** (#2599): In den ersten 5 Minuten nach dem Start geht sie ohne Einrichtungscode, danach mit Code oder nach einem Neustart.

## Für Administratoren

- **Reverse-Proxy bestätigen** (#2599): Läuft Ablago hinter einem Reverse-Proxy, fragt es unter *Anmeldeschutz*, ob es deiner ist. Mit *Das ist mein Proxy* gilt *Nie sperren* auch für die Geräte dahinter. Wer `ABLAGO_TRUST_PROXY` mit einer Adresse gesetzt hat, muss nichts tun. `ABLAGO_EINRICHTUNGSCODE=aus` aus älteren Vorlagen gilt jetzt wie leer.
