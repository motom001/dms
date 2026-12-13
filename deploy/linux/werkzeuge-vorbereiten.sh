#!/bin/sh
# Ordner des Werkzeugdienstes (#1958), als root vor dem Start von ablago-werkzeuge.service – dieselben Rechte wie im
# Image (werkzeuge_starten in deploy/image/start-hilfen.sh, #1354):
#   <wurzel>         root:ablago-werkzeug 0750  nur die Gruppe kommt hinein (Ablago ist Mitglied)
#   <wurzel>/arbeit  root:ablago-werkzeug 3730  Gruppe darf anlegen, nicht auflisten; setgid, sticky
#   <wurzel>/heim    ablago-werkzeug      0700  Zwischenspeicher von fontconfig
#   <wurzel>/dienst  ablago-werkzeug      0750  Socket; anlegen darf dort nur der Werkzeugdienst
#   werkzeuge-vorbereiten /run/ablago-werkzeuge
set -eu
W=${1:?Ordner angeben, z. B. /run/ablago-werkzeuge}
mkdir -p "$W/arbeit" "$W/heim" "$W/dienst"
# Arbeitsordner von einem früheren Lauf leeren.
find "$W/arbeit" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
chown root:ablago-werkzeug "$W" "$W/arbeit"
chown ablago-werkzeug:ablago-werkzeug "$W/heim" "$W/dienst"
chmod 0750 "$W" "$W/dienst"
chmod 3730 "$W/arbeit"
chmod 0700 "$W/heim"
