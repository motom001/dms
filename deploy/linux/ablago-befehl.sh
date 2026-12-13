#!/bin/sh
# Befehl „ablago“ (#1958): wie „dms“ im Container (#244) – spricht mit dem laufenden Dienst, z. B.
#   sudo ablago status      sudo ablago benutzer      sudo ablago passwort <email>      sudo ablago hilfe
# Läuft als Benutzer ablago (der Dienst legt die Konsolendatei nur für ihn lesbar an). Dazu:
#   sudo ablago datenbank-einrichten   PostgreSQL der Distribution für Ablago einrichten (wie bei der Installation)
set -eu
APP=/usr/lib/ablago
if [ "${1:-}" = datenbank-einrichten ]; then
  shift
  exec "$APP/bin/datenbank-einrichten" "$@"
fi
export ABLAGO_KONSOLE_DATEI=/run/ablago/konsole.json
if [ "$(id -u)" = 0 ]; then
  exec setpriv --reuid=ablago --regid=ablago --init-groups --no-new-privs -- \
    env HOME=/var/lib/ablago "$APP/node/bin/node" --enable-source-maps "$APP/server/dist/dms.js" "$@"
fi
if [ "$(id -un)" = ablago ]; then
  exec "$APP/node/bin/node" --enable-source-maps "$APP/server/dist/dms.js" "$@"
fi
echo "Bitte mit sudo aufrufen: sudo ablago $*" >&2
exit 1
