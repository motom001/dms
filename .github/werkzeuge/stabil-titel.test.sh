#!/usr/bin/env bash
# Test für stabil-titel.sh (#1656): „(stabil)“ im Titel und die erste Zeile der Notizen setzen und wieder entfernen.
set -u
cd "$(dirname "$0")" || exit 1; f=0
z='Stabile Version – empfohlen für den Alltag. Neuere Versionen sind frisch und noch in Bewährung.'
pruefe() { local was=$1 ein=$2 soll=$3 ist; ist=$(./stabil-titel.sh "$was" <<< "$ein") || ist="-"
  [ "$ist" = "$(jq -c . <<< "$soll")" ] || { echo "FEHLER: $was $ein"; echo "  ist:      $ist"; echo "  erwartet: $soll"; f=1; }; }
j() { jq -nc --arg n "$1" --arg b "$2" '{name: $n, body: $b}'; }

pruefe markieren "$(j 'Ablago v0.200.0' $'## Neu\n\n- A')" "$(j 'Ablago v0.200.0 (stabil)' "$z"$'\n\n## Neu\n\n- A')"
# Erneuter Lauf: nichts doppelt
pruefe markieren "$(j 'Ablago v0.200.0 (stabil)' "$z"$'\n\n## Neu')" "$(j 'Ablago v0.200.0 (stabil)' "$z"$'\n\n## Neu')"
pruefe markieren "$(j 'Ablago v0.200.0' '')" "$(j 'Ablago v0.200.0 (stabil)' "$z")"
pruefe markieren '{"tag_name":"v0.200.0","name":"","body":null}' "$(j 'Ablago v0.200.0 (stabil)' "$z")"
pruefe entfernen "$(j 'Ablago v0.200.0 (stabil)' "$z"$'\n\n## Neu\n\n- A')" "$(j 'Ablago v0.200.0' $'## Neu\n\n- A')"
pruefe entfernen "$(j 'Ablago v0.200.0 (stabil)' "$z"$'\r\n\r\n## Neu')" "$(j 'Ablago v0.200.0' '## Neu')"
pruefe entfernen "$(j 'Ablago v0.200.0 (stabil)' "$z")" "$(j 'Ablago v0.200.0' '')"
# Nur genau diese Zeile am Anfang: ein Satz, der mit ihr beginnt, oder dieselbe Zeile weiter unten bleibt.
pruefe entfernen "$(j 'Ablago v0.200.0' "$z"' Mehr.')" "$(j 'Ablago v0.200.0' "$z"' Mehr.')"
pruefe entfernen "$(j 'Ablago v0.200.0' $'## Neu\n\n'"$z")" "$(j 'Ablago v0.200.0' $'## Neu\n\n'"$z")"
pruefe entfernen "$(j 'Ablago v0.200.0 (stabil) und mehr' '- A')" "$(j 'Ablago v0.200.0 (stabil) und mehr' '- A')"
[ "$f" = 0 ] && echo "stabil-titel: alle Fälle richtig"; exit $f
