#!/bin/sh
# PostgreSQL der Distribution für Ablago einrichten (#1958) – bei der Installation (postinst) und von Hand mit
#   sudo ablago datenbank-einrichten
# Ablauf wie in dms-komplett (deploy/komplett/start.sh):
# - Rolle ablago (kein Superuser) und Datenbank ablago (UTF-8, Locale C), Eigentümer ablago.
# - pg_trgm und unaccent im Schema erweiterungen_dms (als postgres, bevor die Migrationen laufen).
# - Passwort zufällig, Anmeldung über 127.0.0.1. Es steht nur in der Anbindungsdatei von Ablago
#   (/var/lib/ablago/geheim/datenbank.json, nur für ablago lesbar) – keine Umgebungsvariable, kein Hinweis in der
#   Werkbank, sie aus einer Compose-Datei zu entfernen. Der Einrichtungsassistent beginnt dann beim Konto.
# Nichts zu tun, wenn Ablago schon eine Anbindung hat (Assistent, eigene Datenbank, früherer Lauf) oder kein PostgreSQL
# installiert ist (dann fragt der Assistent nach der Datenbank). Ergebnis 0 auch dann; 1 nur bei einem echten Fehler.
set -eu
DATEN=${ABLAGO_DATENWURZEL:-/var/lib/ablago}
ANBINDUNG="$DATEN/geheim/datenbank.json"
ROLLE=ablago
DB=ablago
log() { echo "ablago: $*"; }

[ "$(id -u)" = 0 ] || { log "Bitte mit sudo aufrufen."; exit 1; }
if [ -s "$ANBINDUNG" ]; then
  log "Datenbank schon angebunden ($ANBINDUNG) – nichts zu tun."
  exit 0
fi
if ! command -v pg_lsclusters >/dev/null 2>&1 || [ -z "$(pg_lsclusters -h 2>/dev/null)" ]; then
  # --still: bei der Installation, wenn PostgreSQL vielleicht erst im selben Lauf kommt (postinst versucht es am Ende
  # noch einmal) – dann noch keine Meldung.
  [ "${1:-}" = --still ] && exit 0
  log "Kein PostgreSQL auf diesem Rechner – der Einrichtungsassistent fragt nach der Datenbank."
  log "Mit PostgreSQL dieses Rechners: sudo apt install postgresql (richtet Ablago dann selbst ein)."
  exit 0
fi
# Neuester Cluster, der läuft oder sich starten lässt (Debian: pg_ctlcluster; mit systemd über postgresql@.service).
CLUSTER=$(pg_lsclusters -h | sort -k1,1n | tail -n 1)
VER=$(echo "$CLUSTER" | awk '{print $1}')
NAME=$(echo "$CLUSTER" | awk '{print $2}')
PORT=$(echo "$CLUSTER" | awk '{print $3}')
if [ "$VER" -lt 16 ] 2>/dev/null; then
  log "PostgreSQL $VER ist zu alt (Ablago braucht 16 oder neuer). Bitte eine neuere Version installieren."
  exit 1
fi
if ! echo "$CLUSTER" | grep -q online; then
  if [ -d /run/systemd/system ]; then systemctl start "postgresql@$VER-$NAME" || true; else pg_ctlcluster "$VER" "$NAME" start || true; fi
fi
i=0
until pg_isready -q -h 127.0.0.1 -p "$PORT"; do
  i=$((i + 1))
  [ "$i" -lt 60 ] || { log "PostgreSQL $VER antwortet nicht auf 127.0.0.1:$PORT."; exit 1; }
  sleep 0.5
done

abfrage() { runuser -u postgres -- psql -p "$PORT" -X -qtA -v ON_ERROR_STOP=1 "$@"; }
[ "$(abfrage -c "SELECT 1 FROM pg_roles WHERE rolname = '$ROLLE'")" = 1 ] || abfrage -c "CREATE ROLE $ROLLE LOGIN NOSUPERUSER" >/dev/null
[ "$(abfrage -c "SELECT 1 FROM pg_database WHERE datname = '$DB'")" = 1 ] \
  || abfrage -c "CREATE DATABASE $DB OWNER $ROLLE ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0" >/dev/null
abfrage -d "$DB" -c "CREATE SCHEMA IF NOT EXISTS erweiterungen_dms AUTHORIZATION $ROLLE" \
  -c "CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA erweiterungen_dms" \
  -c "CREATE EXTENSION IF NOT EXISTS unaccent SCHEMA erweiterungen_dms" >/dev/null
# Passwort über die Standardeingabe, damit es in keiner Befehlszeile steht.
PASSWORT=$(head -c 32 /dev/urandom | base64 | tr -d '+/=\n' | cut -c 1-40)
printf "ALTER ROLE %s WITH LOGIN PASSWORD '%s';\n" "$ROLLE" "$PASSWORT" | abfrage >/dev/null

install -d -o ablago -g ablago -m 0700 "$DATEN/geheim"
TMP="$ANBINDUNG.neu"
( umask 077
  printf '{\n  "host": "127.0.0.1",\n  "port": %s,\n  "datenbank": "%s",\n  "benutzer": "%s",\n  "passwort": "%s"\n}\n' \
    "$PORT" "$DB" "$ROLLE" "$PASSWORT" > "$TMP" )
chown ablago:ablago "$TMP"
mv -f "$TMP" "$ANBINDUNG"
log "Datenbank $DB in PostgreSQL $VER eingerichtet (Port $PORT)."
