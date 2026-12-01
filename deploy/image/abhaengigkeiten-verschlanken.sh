#!/bin/sh
# Abhängigkeiten im Image verschlanken (#1399): Entfernt aus node_modules, was Node.js zur Laufzeit nie lädt.
# Aufruf im Dockerfile nach „npm ci --omit=dev“: abhaengigkeiten-verschlanken.sh /app/node_modules
# Lizenzdateien (LICENSE*, NOTICE*, COPYING*) bleiben überall; die Probe danach (deploy/image/pdf-probe.mjs) lädt
# pdf-lib und fontkit und erzeugt ein PDF – ändert ein Update den Einstiegspunkt, scheitert schon der Bau.
set -eu
nm=${1:?Ordner node_modules fehlt}
[ -d "$nm/pdf-lib" ] || { echo "abhaengigkeiten-verschlanken: $nm/pdf-lib fehlt" >&2; exit 1; }

# pdf-lib: Node.js lädt nur cjs/ ("main": "cjs/index.js", kein "exports"). dist/ ist das Browser-Bündel (14 MB),
# es/ das Bündel für Bundler, ts3.4/ und src/ sind Typen und Quelltext.
rm -rf "$nm/pdf-lib/dist" "$nm/pdf-lib/es" "$nm/pdf-lib/ts3.4" "$nm/pdf-lib/src"
# @pdf-lib/*: ebenso nur "main" – fontkit dist/fontkit.umd.js, standard-fonts lib/, upng cjs/.
rm -rf "$nm/@pdf-lib/fontkit/es" "$nm/@pdf-lib/fontkit/dist/fontkit.es.js" "$nm/@pdf-lib/fontkit/dist/fontkit.es.min.js" \
  "$nm/@pdf-lib/fontkit/dist/fontkit.umd.min.js" \
  "$nm/@pdf-lib/standard-fonts/dist" "$nm/@pdf-lib/standard-fonts/es" \
  "$nm/@pdf-lib/upng/dist"

# Alle Pakete: Typdeklarationen und Source-Maps der Abhängigkeiten. Node.js liest keine .d.ts; Stacktraces zeigen
# für Ablagos eigenen Code weiter Datei und Zeile (dessen Maps liegen in server/dist, nicht hier).
# Source-Maps nur, wenn die Datei auch eine ist (beginnt mit {"version":3): Eine Datendatei, die nur zufällig auf .map
# endet, bleibt so stehen.
find "$nm" -type f -name '*.map' -exec sh -c '
  for m; do case $(head -c 16 "$m" | tr -d " \t\r\n") in "{\"version\":3"*) rm "$m" ;; esac; done' sh {} +
find "$nm" -type f \( -name '*.d.ts' -o -name '*.d.cts' -o -name '*.d.mts' \) -delete
