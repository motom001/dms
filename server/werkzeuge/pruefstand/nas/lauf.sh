#!/bin/sh
# Läuft im Container „pruefstand“ (node:24-alpine): Werkzeug und Satz holen, auf Ablago warten, einen Lauf messen –
# oder mit „bericht“ alle Läufe dieses Durchgangs zum Bericht zusammenführen. Aufruf über start.sh – oder mit
# „oberflaeche“ aus docker-compose.oberflaeche.yml (NAS-Oberfläche ohne Konsole): beide Läufe nacheinander, dann Bericht.
set -eu
W=/werkzeug
if [ "${1:-}" = oberflaeche ]; then
  # Je Lauf eine eigene, frisch erstellte Ablago (Dienste ohne-ki und mit-ki, ohne Volumes). Ergebnis in einen Ordner
  # mit Zeitstempel, Bericht am Ende auch ins Protokoll – so ist er in der NAS-Oberfläche lesbar.
  ERGEBNIS="/ergebnis/$(date +%Y-%m-%dT%H%M)"
  export ERGEBNIS
  mkdir -p "$ERGEBNIS"
  fehler=0
  if [ "${OHNE_KI:-ja}" = ja ]; then
    LAUF=messen ABLAGO_URL="${OHNE_KI_URL:-http://ohne-ki:3000}" sh "$0" || { fehler=1; echo "!! Lauf messen gescheitert"; }
  fi
  if [ -n "${KI_ANBIETER:-}" ]; then
    LAUF=ki-assistent ABLAGO_URL="${MIT_KI_URL:-http://mit-ki:3000}" sh "$0" || { fehler=1; echo "!! Lauf ki-assistent gescheitert"; }
  else
    echo "KI_ANBIETER ist leer – Lauf mit KI übersprungen."
  fi
  if ls "$ERGEBNIS"/*.json >/dev/null 2>&1; then
    sh "$0" bericht
    echo; echo "================ bericht.md ================"; cat "$ERGEBNIS/bericht.md"
  fi
  echo "Fertig. Die Ablago-Container laufen noch: Projekt jetzt stoppen. Für einen neuen Lauf vorher bereinigen bzw. neu erstellen."
  exit "$fehler"
fi
mkdir -p "$ERGEBNIS"

holen() {
  command -v git >/dev/null || apk add --no-cache -q git >/dev/null
  # Ein eingebundener Klon gehört meist einem anderen Benutzer als root: Git soll ihn trotzdem lesen (Commit, Herkunft).
  git config --global --add safe.directory '*'
  # Satz: ein lokaler Klon von dms-grundlagen unter /satz (start.sh mit SATZ=…) oder frisch geholt in SATZ_REF.
  if [ -d /satz/demodaten ]; then
    SATZ_ORDNER=/satz/demodaten
  elif [ "$(cat "$W/satz.ref" 2>/dev/null)" != "$SATZ_REF" ] || [ ! -d "$W/satz/demodaten" ]; then
    rm -rf "$W/satz"
    git clone -q --depth 1 --branch "$SATZ_REF" https://github.com/motom001/dms-grundlagen "$W/satz"
    echo "$SATZ_REF" > "$W/satz.ref"
  else
    git -C "$W/satz" pull -q --ff-only || true
  fi
  rm -rf "$W/dms"
  git clone -q --depth 1 --branch "$DMS_REF" --filter=blob:none --sparse https://github.com/motom001/dms "$W/dms"
  git -C "$W/dms" sparse-checkout set server/werkzeuge/pruefstand >/dev/null
  mkdir -p "$W/tool"
  cp "$W/dms/server/werkzeuge/pruefstand/"*.mjs "$W/tool/"
  # yaml genau in der Fassung aus dem package-lock.json von dms, mit dessen Prüfsumme (npm ci statt npm install,
  # Scorecard „Pinned-Dependencies“): Das Werkzeug bekommt ein kleines package-lock.json nur mit diesem Paket.
  [ -d "$W/tool/node_modules/yaml" ] || (cd "$W/tool" && node -e "
    const p = require(process.argv[1]).packages['node_modules/yaml'];
    if (!p || !p.integrity) throw new Error('yaml fehlt im package-lock.json von dms');
    const name = 'pruefstand-werkzeug', abh = { yaml: p.version }, fs = require('node:fs');
    fs.writeFileSync('package.json', JSON.stringify({ name, private: true, dependencies: abh }));
    fs.writeFileSync('package-lock.json', JSON.stringify({ name, lockfileVersion: 3, requires: true, packages: {
      '': { name, dependencies: abh },
      'node_modules/yaml': { version: p.version, resolved: p.resolved, integrity: p.integrity, license: p.license, bin: p.bin, engines: p.engines },
    } }));" "$W/dms/package-lock.json" && npm ci -s --no-audit --no-fund >/dev/null)
  SATZ_ORDNER="${SATZ_ORDNER:-$W/satz/demodaten}"
  echo "Werkzeug: dms@$(git -C "$W/dms" rev-parse --short HEAD), Satz: $SATZ_ORDNER@$(git -C "$SATZ_ORDNER" rev-parse --short HEAD 2>/dev/null || echo ?)"
}

# Dateien gehören danach dem, dem der Ordner ergebnis gehört (nicht root).
eigentuemer() { chown -R "$(stat -c %u:%g /ergebnis)" /ergebnis 2>/dev/null || true; }

if [ "${1:-}" = bericht ]; then
  mkdir -p /ergebnis/berichte
  node "$W/tool/pruefstand.mjs" bericht --ordner /ergebnis/berichte "$ERGEBNIS"/*.json
  neu=$(ls -t /ergebnis/berichte/*.md | head -1)
  cp "$neu" "$ERGEBNIS/bericht.md"
  eigentuemer
  echo "Bericht: ergebnis/${ERGEBNIS#/ergebnis/}/bericht.md"
  exit 0
fi

holen
# Ablago schreibt den Einrichtungscode beim ersten Start; ohne ihn lässt sie kein Konto anlegen. Ohne Ordner /geheim
# (Oberflächen-Variante) läuft Ablago mit ABLAGO_EINRICHTUNGSFENSTER=60 und ist nur im Docker-Netz erreichbar.
code=
if [ -d /geheim ]; then
  i=0
  until [ -s /geheim/EINRICHTUNGSCODE ]; do
    i=$((i + 1)); [ $i -gt 180 ] && { echo "Ablago hat keinen Einrichtungscode geschrieben" >&2; exit 1; }
    sleep 2
  done
  code=$(cat /geheim/EINRICHTUNGSCODE)
fi

set -- --satz "$SATZ_ORDNER" --url "${ABLAGO_URL:-http://ablago:3000}" --email pruefstand@example.org \
  --passwort "pruefstand-$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')" --code "$code" \
  --name "$LAUF" --image "$ABLAGO_IMAGE" --aus "$ERGEBNIS/$LAUF.json"
# Name des Laufs wie im Workflow: lernen… = Lernlauf, Teil „ki-assistent“ (früher „claude“, „dienst“) = KI-Assistent aus
# ki.env bzw. Ollama, Teil „ki“ allein = KI lokal – Ähnlichkeit, ungleichgewicht-<n> = so viele Kontoauszüge auffüllen.
case "$LAUF" in lernen*) set -- "$@" --lernen ;; esac
case "-$LAUF-" in
  *-ki-assistent-*|*-claude-*|*-dienst-*) set -- "$@" --ki ;;
  *-ki-*|ungleichgewicht-*) set -- "$@" --zusatz ki_aehnlich ;;
esac
case "$LAUF" in ungleichgewicht-*) set -- "$@" --auffuellen "${LAUF#ungleichgewicht-}" ;; esac
[ -n "$HOECHSTENS" ] && set -- "$@" --hoechstens "$HOECHSTENS"
# Weitere Schalter des Werkzeugs, z. B. PRUEFSTAND_ARGS="--text-sekunden 300" für ein langsames NAS.
# shellcheck disable=SC2086
[ -n "${PRUEFSTAND_ARGS:-}" ] && set -- "$@" $PRUEFSTAND_ARGS
# Ausgabe sichtbar und im Protokoll; der Rückgabewert des Prüfstands zählt (sh kennt kein pipefail).
{ rc=0; node "$W/tool/pruefstand.mjs" lauf "$@" || rc=$?; echo "$rc" > "$ERGEBNIS/.rc"; } 2>&1 | tee "$ERGEBNIS/$LAUF.log"
rc=$(cat "$ERGEBNIS/.rc"); rm -f "$ERGEBNIS/.rc"
eigentuemer
exit "$rc"
