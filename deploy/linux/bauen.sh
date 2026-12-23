#!/usr/bin/env bash
# Linux-Paket (#1958): baut aus dem gebauten Repository ein .deb für die Architektur dieses Rechners (amd64, arm64).
#
#   npm ci && npm run build                    vorher, mit Node.js in der Hauptversion aus package.json (engines)
#   deploy/linux/bauen.sh <ausgabeordner>
#
# Variablen (alle optional):
#   ABLAGO_PAKET_VERSION  Version des Pakets (Vorgabe: version aus package.json; „-rc.1“ wird zu „~rc.1“, damit apt
#                         die Vorabversion vor der fertigen einsortiert)
#   ABLAGO_COMMIT, ABLAGO_GEBAUT
#                         Stand für die Versionsübersicht in der Werkbank (wie im Image)
#   HILFE_ORDNER          gebaute Offline-Hilfe (docs/handbuch/werkzeuge/offline.py); ohne: Paket ohne /hilfe/
#   NODE                  Node.js, das ins Paket kommt (Vorgabe: node im Suchpfad, also das, mit dem gebaut wurde)
#
# Aufbau des Pakets:
#   /usr/lib/ablago/          Ablago wie /app im Image (server/dist, web/dist, node_modules …), dazu
#     node/bin/node           Node.js – eigenes, nicht das der Distribution (Ablago braucht genau die Hauptversion)
#     bin/                    werkzeug-grenzen, ohne-netz (#1448), werkzeuge-vorbereiten, datenbank-einrichten
#     fassung.env             ABLAGO_VERSION, ABLAGO_COMMIT, ABLAGO_GEBAUT für den Dienst
#   /usr/bin/ablago           Befehl wie „dms“ im Container
#   /usr/lib/systemd/system/  ablago.service, ablago-werkzeuge.service
#   /etc/ablago/ablago.env    eigene Einstellungen (conffile, bleibt bei Updates)
#   /var/lib/ablago           Daten (legt postinst an; gehört nicht zum Paket, bleibt beim Entfernen)
set -euo pipefail
WURZEL=$(cd "$(dirname "$0")/../.." && pwd)
HIER="$WURZEL/deploy/linux"
AUS=$(mkdir -p "${1:?Ausgabeordner angeben}" && cd "$1" && pwd)
NODE=${NODE:-$(command -v node)}

version=${ABLAGO_PAKET_VERSION:-$(jq -r .version "$WURZEL/package.json")}
version=${version#v}
debversion=${version//-/\~}
arch=$(dpkg --print-architecture)
soll=$(jq -r '.engines.node' "$WURZEL/package.json" | sed 's/\.x$//')
ist=$("$NODE" -p 'process.versions.node.split(".")[0]')
[ "$ist" = "$soll" ] || { echo "bauen.sh: Node.js $ist statt $soll (engines in package.json)" >&2; exit 1; }
for d in server/dist web/dist; do
  [ -d "$WURZEL/$d" ] || { echo "bauen.sh: $d fehlt – erst npm run build" >&2; exit 1; }
done

arbeit=$(mktemp -d)
trap 'rm -rf "$arbeit"' EXIT
stufe="$arbeit/ablago_${debversion}_$arch"
app="$stufe/usr/lib/ablago"
mkdir -p "$app/server" "$app/web" "$app/shared" "$app/node/bin" "$app/bin"

# Abhängigkeiten zur Laufzeit wie im Image (Dockerfile, Stufe laufzeit): nur die des Servers, verschlankt (#1399).
cp "$WURZEL/package.json" "$WURZEL/package-lock.json" "$app/"
cp "$WURZEL/server/package.json" "$app/server/"
cp "$WURZEL/web/package.json" "$app/web/"
(cd "$app" && npm ci --omit=dev --workspace server --no-audit --no-fund --loglevel=error)
sh "$WURZEL/deploy/image/abhaengigkeiten-verschlanken.sh" "$app/node_modules"
cp -r "$WURZEL/server/dist" "$WURZEL/server/migrations" "$WURZEL/server/schriften" "$WURZEL/server/lizenzen" "$WURZEL/server/beigelegt" "$app/server/"
cp -r "$WURZEL/shared/entdecken" "$app/shared/"
# Release-Notizen für „Was ist neu“ (#2384) wie im Image.
mkdir -p "$app/server/releases" && cp "$WURZEL"/docs/releases/v*.md "$app/server/releases/"
cp -r "$WURZEL/web/dist" "$app/web/"
if [ -n "${HILFE_ORDNER:-}" ]; then
  rm -rf "$app/web/dist/hilfe"
  cp -r "$HILFE_ORDNER" "$app/web/dist/hilfe"
fi
# Lasttest selbst durchführen (#563) – wie im Image, nur gegen eine eigene Test-Installation.
mkdir -p "$app/lasttest" && cp "$WURZEL/server/test/lasttest.mjs" "$app/lasttest/"

# Node.js mit Lizenz.
install -m 0755 "$NODE" "$app/node/bin/node"
nodelizenz="$(dirname "$(dirname "$(readlink -f "$NODE")")")/LICENSE"
[ -f "$nodelizenz" ] && install -m 0644 "$nodelizenz" "$app/node/LICENSE"

# Hilfsprogramme. ohne-netz (#1448) statisch wie im Image, damit es nicht von der libc der Distribution abhängt.
install -m 0755 "$WURZEL/deploy/image/werkzeug-grenzen.sh" "$app/bin/werkzeug-grenzen"
gcc -O2 -Wall -Wextra -Werror -static -o "$app/bin/ohne-netz" "$WURZEL/deploy/image/ohne-netz.c"
strip "$app/bin/ohne-netz"
install -m 0755 "$HIER/werkzeuge-vorbereiten.sh" "$app/bin/werkzeuge-vorbereiten"
install -m 0755 "$HIER/datenbank-einrichten.sh" "$app/bin/datenbank-einrichten"
printf 'ABLAGO_VERSION=%s\nABLAGO_COMMIT=%s\nABLAGO_GEBAUT=%s\n' "$version" "${ABLAGO_COMMIT:-}" "${ABLAGO_GEBAUT:-}" > "$app/fassung.env"

# Probe (#1399) wie im Image: pdf-lib und fontkit laden nach dem Verschlanken noch.
cp "$WURZEL/deploy/image/pdf-probe.mjs" "$app/pdf-probe.mjs"
(cd "$app" && "$app/node/bin/node" pdf-probe.mjs "$app/server/schriften/NotoSans-Regular.ttf" >/dev/null)
rm "$app/pdf-probe.mjs"

install -D -m 0755 "$HIER/ablago-befehl.sh" "$stufe/usr/bin/ablago"
install -D -m 0644 "$HIER/ablago.service" "$stufe/usr/lib/systemd/system/ablago.service"
install -D -m 0644 "$HIER/ablago-werkzeuge.service" "$stufe/usr/lib/systemd/system/ablago-werkzeuge.service"
install -D -m 0640 "$HIER/ablago.env" "$stufe/etc/ablago/ablago.env"
install -D -m 0644 "$WURZEL/LICENSE" "$stufe/usr/share/doc/ablago/LICENSE"
install -m 0644 "$WURZEL/NOTICE" "$stufe/usr/share/doc/ablago/NOTICE"
printf 'Ablago – https://github.com/motom001/dms\nLizenz: Apache-2.0 (LICENSE, NOTICE). Node.js: /usr/lib/ablago/node/LICENSE.\nLizenzen der Abhängigkeiten: in Ablago unter Werkbank → Technik, „Bestandteile und Lizenzen“.\n' \
  > "$stufe/usr/share/doc/ablago/copyright"

# Rechte einheitlich (umask des Bau-Rechners egal), dann Steuerdateien.
find "$stufe" -type d -exec chmod 0755 {} +
find "$app" -type f ! -perm -u+x -exec chmod 0644 {} +
chmod 0640 "$stufe/etc/ablago/ablago.env"
mkdir -p "$stufe/DEBIAN"
groesse=$(du -sk --exclude=DEBIAN "$stufe" | cut -f1)
sed -e "s/@VERSION@/$debversion/" -e "s/@ARCH@/$arch/" -e "s/@GROESSE@/$groesse/" "$HIER/debian/control.in" > "$stufe/DEBIAN/control"
install -m 0644 "$HIER/debian/conffiles" "$HIER/debian/triggers" "$stufe/DEBIAN/"
for s in postinst prerm postrm; do install -m 0755 "$HIER/debian/$s" "$stufe/DEBIAN/$s"; done
(cd "$stufe" && find . -path ./DEBIAN -prune -o -path ./etc -prune -o -type f -printf '%P\0' | sort -z | xargs -0 md5sum > DEBIAN/md5sums)

datei="$AUS/ablago_${debversion}_$arch.deb"
dpkg-deb --root-owner-group -Zxz --build "$stufe" "$datei" >/dev/null
echo "$datei"
