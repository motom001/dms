#!/bin/sh
# Prüfstand Erkennung auf dem NAS: je Lauf eine frische Ablago, danach ein Bericht. Siehe README.md.
#
#   ./start.sh                                  # Läufe „messen“ (ohne KI) und „messen-claude“ (mit KI aus ki.env)
#   HOECHSTENS=50 ./start.sh                    # nur die ersten 50 Dokumente je Lauf
#   LAEUFE="messen-claude" ./start.sh           # nur mit KI
#   ABLAGO_IMAGE=ghcr.io/motom001/dms-komplett:main ./start.sh   # anderer Stand von Ablago
set -eu
cd "$(dirname "$0")"
LAEUFE="${LAEUFE:-messen messen-claude}"
STEMPEL=$(date +%Y-%m-%dT%H%M)
export STEMPEL HOECHSTENS="${HOECHSTENS:-}"
mkdir -p "ergebnis/$STEMPEL"
case "$LAEUFE" in *claude*|*dienst*)
  [ -s ki.env ] || { echo "ki.env fehlt – Vorlage kopieren: cp ki.env.beispiel ki.env" >&2; exit 1; } ;;
esac
[ -f ki.env ] || touch ki.env
chmod 600 ki.env

aufraeumen() { docker compose down -v --remove-orphans >/dev/null 2>&1 || true; }
trap aufraeumen EXIT INT TERM

echo "Ablago-Image holen …"
docker compose pull -q ablago
for lauf in $LAEUFE; do
  echo "== $lauf (${HOECHSTENS:-alle} Dokumente) =="
  aufraeumen
  docker compose up -d ablago >/dev/null
  LAUF="$lauf" docker compose run --rm pruefstand || echo "!! Lauf $lauf gescheitert – Protokoll: ergebnis/$STEMPEL/$lauf.log"
  docker compose logs --no-color ablago > "ergebnis/$STEMPEL/$lauf.ablago.log" 2>&1 || true
done
aufraeumen
docker compose run --rm --no-deps pruefstand bericht
