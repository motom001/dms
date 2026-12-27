#!/usr/bin/env bash
# Test für stabil-pruefen.sh (#714): kein Release → kein :stabil, und die übrigen Bedingungen;
# dazu stabil-auswahl.sh (#907, #1401): welche Version im Wochenlauf bzw. mit „sofort-stabil“ wandert.
set -u
cd "$(dirname "$0")" || exit 1; s=./stabil-pruefen.sh; n=$(mktemp); echo "## Behoben" > "$n"; leer=$(mktemp); f=0
erwarte() { local soll=$1; shift; if "$s" "$@" >/dev/null; then ist=0; else ist=1; fi; [ "$ist" = "$soll" ] || { echo "FEHLER: $* → $ist, erwartet $soll"; f=1; }; }
erwarte 0 0.159.0 true "$n" ""
erwarte 0 0.159.1 true "$n" "bug,freigegeben"
erwarte 1 0.159.0 false "$n" ""            # kein Release (main ohne neue Version, Text-PR)
erwarte 1 0.160.0-rc.1 true "$n" ""        # Vorabversion
erwarte 1 main true "$n" ""
erwarte 1 0.159.0 true "$leer" ""          # Release-Notes leer
erwarte 1 0.159.0 true /gibt/es/nicht ""    # Release-Notes fehlen
erwarte 1 0.159.0 true "$n" "bug,nicht-stabil"

# Auswahl (#907): Notizen in einem eigenen Ordner, „jetzt“ fest auf Di 10.11.2026 04:23 UTC.
d=$(mktemp -d); for v in 0.200.0 0.201.0 0.202.0 0.203.0 0.210.0; do echo "## Geändert" > "$d/v$v.md"; done
jetzt=$(date -u -d 2026-11-10T04:23:00Z +%s)
liste=$'v0.203.0\t2026-11-09T20:00:00Z\t\nv0.202.0\t2026-11-08T10:00:00Z\tnicht-stabil\nv0.201.0\t2026-11-07T10:00:00Z\tbug\nv0.200.0\t2026-11-01T10:00:00Z\t'
auswahl() { local soll=$1 bisher=$2 eingabe=$3 ist; ist=$(printf '%b' "$eingabe" | NOTIZEN="$d" MINDESTALTER="${MA:-86400}" FEHLER="${FE:-}" ./stabil-auswahl.sh "$bisher" "$jetzt" 2>/dev/null) || ist="-"
  [ "$ist" = "$soll" ] || { echo "FEHLER: Auswahl über $bisher → $ist, erwartet $soll"; f=1; }; }
auswahl 0.201.0 0.200.0 "$liste"   # 0.203.0 zu jung, 0.202.0 zurückgehalten → die nächstältere
auswahl - 0.201.0 "$liste"         # schon stabil: nichts zu tun
auswahl - 0.210.0 "$liste"         # nie zurück
auswahl - 0.202.0 "$liste"         # darüber nur eine zu junge
auswahl - "" ""                    # gar keine Releases
auswahl 0.201.0 0.200.0 $'0.201.0\t2026-11-07T10:00:00Z\t\n0.199.9-rc.1\t2026-11-02T10:00:00Z\t'
auswahl - 0.200.0 $'0.204.0\t2026-11-01T10:00:00Z\t'   # ohne Release-Notes
auswahl 0.201.0 0.200.0 $'0.201.0\t2026-11-07T10:00:00Z\t\n0.202.0-rc.1\t2026-11-08T10:00:00Z\t'   # Vorabversion nie
MA=0 auswahl 0.203.0 0.200.0 "$liste"     # sofort-stabil: ohne Mindestalter
MA=0 auswahl - 0.200.0 $'0.202.0\t2026-11-10T04:00:00Z\tsofort-stabil,nicht-stabil'   # „nicht-stabil“ gewinnt

# Ruhezeit 7 Tage (#2569): Standard ohne MINDESTALTER; 0.201.0 ist erst 66 Stunden alt, 0.200.0 fast neun Tage.
ist=$(printf '%b' "$liste" | NOTIZEN="$d" ./stabil-auswahl.sh 0.199.0 "$jetzt" 2>/dev/null) || ist="-"
[ "$ist" = 0.200.0 ] || { echo "FEHLER: Standard-Ruhezeit 7 Tage → $ist, erwartet 0.200.0"; f=1; }
# Offene schwere Fehler (#1401): Zeilen <nummer> <Ablago-Version> <erstellt> <schwere>, 0.200.0 und 0.201.0 sind alt genug.
fe=$(mktemp)
fehler() { printf '%b' "$1" > "$fe"; FE="$fe" auswahl "$2" "$3" "$liste"; }
fehler $'7\t0.201.0\t2026-11-08T10:00:00Z\tschwere: hoch' 0.200.0 0.199.0      # Fehler mit Version: zurück auf die ältere
fehler $'7\tv0.200.0\t2026-11-08T10:00:00Z\tschwere: kritisch' - 0.199.0      # gilt für 0.200.0 und alles darüber
# Ohne Version gilt die neueste Version, die beim Anlegen schon veröffentlicht war.
fehler $'7\t-\t2026-11-07T12:00:00Z\tschwere: hoch' 0.200.0 0.199.0            # damals neueste 0.201.0 → 0.200.0 geht
fehler $'7\t-\t2026-11-08T10:00:00Z\tschwere: hoch' 0.201.0 0.199.0            # damals neueste 0.202.0 → 0.201.0 geht
fehler $'7\t-\t2026-11-05T10:00:00Z\tschwere: hoch' - 0.199.0                  # damals neueste 0.200.0 → alle gesperrt
fehler $'7\t-\t2026-10-01T10:00:00Z\tschwere: hoch' - 0.199.0                  # vor allen Releases → alle gesperrt
fehler $'7\t-\t2026-11-09T21:00:00Z\tschwere: hoch' 0.201.0 0.200.0            # nur 0.203.0 betroffen
fehler $'7\t0.201.0\t2026-11-08T10:00:00Z\tschwere: mittel' 0.201.0 0.199.0   # mittel zählt nicht
fehler '' 0.201.0 0.199.0                                                     # geschlossen: steht nicht in der Liste
# Behoben (#2569): zählt nur für Versionen, die vor der Behebung erschienen sind.
fehler $'7\t0.200.0\t2026-11-06T10:00:00Z\tschwere: hoch\t2026-11-07T09:00:00Z' 0.201.0 0.199.0   # in 0.201.0 behoben
fehler $'7\t0.200.0\t2026-11-06T10:00:00Z\tschwere: hoch\t2026-11-08T09:00:00Z' - 0.199.0         # erst danach behoben
fehler $'7\t0.201.0\t2026-11-08T08:00:00Z\tschwere: hoch\t2026-11-08T09:00:00Z' 0.200.0 0.199.0   # 0.200.0 nicht betroffen
fehler $'7\t0.199.5\t2026-11-08T10:00:00Z\tschwere: hoch' - 0.200.0           # nie unter oder gleich dem bisherigen Stand
fehler $'7\t0.200.0\t2026-11-08T10:00:00Z\tschwere: hoch\n8\t0.300.0\t2026-11-09T10:00:00Z\tschwere: hoch' - 0.199.0
# Der Grund steht je übersprungener Version auf stderr.
printf '%b' $'7\t0.201.0\t2026-11-08T10:00:00Z\tschwere: hoch' > "$fe"
grund=$(printf '%b' "$liste" | FEHLER="$fe" NOTIZEN="$d" MINDESTALTER=86400 ./stabil-auswahl.sh 0.199.0 "$jetzt" 2>&1 >/dev/null)
grep -q '^0.201.0: offenes Issue #7 (schwere: hoch, gemeldet für 0.201.0)$' <<< "$grund" || { echo "FEHLER: Grund fehlt: $grund"; f=1; }
grep -q '^0.203.0: jünger als 24 Stunden$' <<< "$grund" || { echo "FEHLER: Grund Ruhezeit fehlt: $grund"; f=1; }
# Schon entschiedene Versionen (#2569) stehen nicht mehr zur Wahl.
AUSGENOMMEN='0.201.0' auswahl 0.200.0 0.199.0 "$liste"
AUSGENOMMEN='0.201.0 0.200.0' auswahl - 0.199.0 "$liste"
# Sofort-Weg (#1401): ohne FEHLER keine Fehlerprüfung.
MA=0 auswahl 0.203.0 0.199.0 "$liste"
rm -f "$fe"

# Offene schwere Fehler aus GitHub (#1401): Version aus „Ablago-Version: …“, sonst „-“; Pull Requests zählen nicht.
ist=$(printf '%s' '[{"number":5,"created_at":"2026-11-08T10:00:00Z","labels":[{"name":"bug"},{"name":"schwere: hoch"}],"body":"Was passiert\r\nAblago-Version: v0.291.3\r\n"},{"number":6,"created_at":"2026-11-09T10:00:00Z","labels":[{"name":"schwere: kritisch"},{"name":"bug"}],"body":"Ablago-Version: \n\nkeine Angabe"},{"number":9,"created_at":"2026-11-09T10:00:00Z","labels":[],"body":null,"pull_request":{}},{"number":10,"created_at":"2026-11-09T10:00:00Z","labels":[{"name":"bug"},{"name":"schwere: hoch"},{"name":"abnahme: offen"}],"body":"Ablago-Version: 0.291.3"},{"number":11,"created_at":"2026-11-09T10:00:00Z","closed_at":"2026-11-09T12:00:00Z","state_reason":"completed","labels":[{"name":"schwere: hoch"}],"body":"Ablago-Version: 0.291.3"},{"number":12,"created_at":"2026-11-09T10:00:00Z","closed_at":"2026-11-09T12:00:00Z","state_reason":"not_planned","labels":[{"name":"schwere: hoch"}],"body":"Ablago-Version: 0.291.3"}]' | ./stabil-fehler.sh -)
soll=$'5\t0.291.3\t2026-11-08T10:00:00Z\tschwere: hoch\n6\t-\t2026-11-09T10:00:00Z\tschwere: kritisch\n10\t0.291.3\t2026-11-09T10:00:00Z\tschwere: hoch\t2026-11-09T10:00:00Z\n11\t0.291.3\t2026-11-09T10:00:00Z\tschwere: hoch\t2026-11-09T12:00:00Z'
[ "$ist" = "$soll" ] || { echo "FEHLER: stabil-fehler.sh → $(printf '%q' "$ist")"; f=1; }
rm -rf "$d"
rm -f "$n" "$leer"; [ "$f" = 0 ] && echo "stabil-pruefen: alle Fälle richtig"; exit $f
