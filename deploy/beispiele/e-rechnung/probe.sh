#!/usr/bin/env bash
# Probe des Beispiels „Zusatzdienst E-Rechnung“ (#2140), läuft in der CI (erechnung-beispiel.yml):
#   1. gültiges Compose ohne Port nach außen, mit den Regeln für Container; dms-anbinden.yml passt zu den Vorlagen
#   2. Image bauen – lädt die Werkzeuge der KoSIT und prüft ihre Prüfsummen (bei einer falschen nennt der Bau die richtige)
#   3. starten, bis der Healthcheck „healthy“ meldet; das Netz dms-erechnung ist intern, vom Host aus nichts erreichbar
#   4. aus dem Netz dms-erechnung (wie Ablago): Status, Prüfen (gültig, Fehler, DOCTYPE abgelehnt), lesbare Ansicht
#
#   deploy/beispiele/e-rechnung/probe.sh
set -euo pipefail
cd "$(dirname "$0")"
PROJEKT=probe-erechnung
CLIENT=alpine:3.22
# Beispiele der EN 16931 (CEN, Apache-2.0) in einem festen Stand, mit Prüfsumme.
CEN=https://raw.githubusercontent.com/ConnectingEurope/eInvoicing-EN16931/b17b2695e5e3e021945c38658326b78a76f80f84
arbeit=$(mktemp -d)
compose() { docker compose -p "$PROJEKT" -f docker-compose.yml "$@"; }
aufraeumen() {
  compose down -v --rmi local >/dev/null 2>&1 || true
  rm -rf "$arbeit" || true
}
trap aufraeumen EXIT
set -E
trap 'echo "::error::e-rechnung: Zeile $LINENO: $BASH_COMMAND (Code $?)"; compose logs --tail 40 2>&1 | sed "s/^/::error::/" || true' ERR
fehler() { echo "::error::e-rechnung: $*"; compose logs --tail 60 2>&1 || true; exit 1; }

echo "::group::Dateien prüfen"
compose config -q
json=$(compose config --format json)
[ "$(echo "$json" | jq '[.services[] | select((.ports // []) | length > 0)] | length')" = 0 ] || fehler "Port nach außen"
echo "$json" | jq -e '.services["e-rechnung"] | .read_only == true and .cap_drop == ["ALL"] and (.security_opt | index("no-new-privileges:true")) != null and .user == "65534:65534"' >/dev/null \
  || fehler "Regeln für Container: read_only, cap_drop ALL, no-new-privileges, user 65534"
echo "$json" | jq -e '.networks["dms-erechnung"].internal == true' >/dev/null || fehler "Netz dms-erechnung ist nicht intern"
for vorlage in nas synology ugreen qnap truenas unraid; do
  netze=$(DB_PASSWORD=probe docker compose -f "../../$vorlage/docker-compose.yml" -f dms-anbinden.yml config --format json \
    | jq -r '.services.app.networks | keys | join(",")')
  [ "$netze" = "default,dms-erechnung" ] || fehler "dms-anbinden.yml mit $vorlage: Netze $netze"
done
echo "ok: dms-anbinden.yml passt zu den Vorlagen"
echo "::endgroup::"

echo "::group::Image bauen"
gebaut=0
compose build --progress plain >"$arbeit/bau.log" 2>&1 || gebaut=$?
# Nur Ausgaben der Schritte („#12 0.479 …“), nicht die Zeile des RUN-Befehls, die den Text selbst enthält.
falsch=$(grep -E '^#[0-9]+ [0-9.]+ Prüfsumme falsch' "$arbeit/bau.log" | sed -E 's/^#[0-9]+ [0-9.]+ //' | sort -u || true)
if [ -n "$falsch" ]; then
  echo "$falsch"
  fehler "$(echo "$falsch" | head -3 | tr '\n' ' ')– im Dockerfile eintragen"
fi
if [ "$gebaut" != 0 ]; then
  # Die Ausgaben der Schritte („#12 0.479 …“) zeigen, warum; der Rest nennt den Befehl.
  grep -E '^#[0-9]+ [0-9.]+ ' "$arbeit/bau.log" | tail -40 || true
  tail -15 "$arbeit/bau.log"
  fehler "Bau fehlgeschlagen"
fi
docker image inspect dms-beispiel/e-rechnung:2026-12 >/dev/null || fehler "Bau fehlgeschlagen"
echo "::endgroup::"

echo "::group::Starten"
compose up -d
id=$(compose ps -q e-rechnung)
for _ in $(seq 1 60); do
  zustand=$(docker inspect -f '{{.State.Health.Status}}' "$id")
  [ "$zustand" = healthy ] && break
  [ "$zustand" = unhealthy ] && fehler "Healthcheck: unhealthy"
  sleep 3
done
[ "$zustand" = healthy ] || fehler "nach 3 Minuten nicht bereit ($zustand)"
[ "$(docker inspect -f '{{.Config.User}}' "$id")" = "65534:65534" ] || fehler "läuft nicht als nobody"
docker stats --no-stream --format '{{.Name}}: {{.MemUsage}}' "$id"
echo "::endgroup::"

echo "::group::Aus dem Netz dms-erechnung fragen (wie Ablago)"
hole() { curl -fsSL "$CEN/$1" -o "$arbeit/$2"; echo "$3  $arbeit/$2" | sha256sum -c --quiet; }
hole cii/examples/CII_example1.xml cii.xml 0c12e3ca9aab58299e6271b89d061274694c62159510ca2d848f13d287ee4f99
hole ubl/examples/ubl-tc434-example1.xml ubl.xml 507a03e3c45761c435cf81e4a32097bedb3cb9b724572a9989028a4dfc2c7b51
# Kaputt: ein unbekanntes Element vor der Rechnungsart → Fehler im XML-Schema.
sed 's#<ram:TypeCode>380</ram:TypeCode>#<ram:Unsinn>1</ram:Unsinn><ram:TypeCode>380</ram:TypeCode>#' "$arbeit/cii.xml" >"$arbeit/kaputt.xml"
printf '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "b">]><x>&a;</x>' >"$arbeit/doctype.xml"
cp ../../../shared/leistungen/testdateien/rechnung.xml "$arbeit/ablago.xml"
chmod a+r "$arbeit"/*.xml
frage() { docker run --rm --network dms-erechnung -v "$arbeit:/x:ro" "$CLIENT" wget -qO- -T 120 "$@"; }
status=$(frage http://e-rechnung:8080/status)
echo "Status: $status"
echo "$status" | jq -e '.konfiguration | test("XRechnung")' >/dev/null || fehler "Status nennt die Konfiguration nicht"
for f in cii ubl; do
  e=$(frage --header 'Content-Type: application/xml' --post-file "/x/$f.xml" http://e-rechnung:8080/pruefen)
  echo "$f: $(echo "$e" | jq -c '{ergebnis, regelwerk, meldungen: (.meldungen | length)}')"
  echo "$e" | jq -e '.ergebnis == "gueltig" and (.regelwerk | test("EN16931"))' >/dev/null || fehler "$f ist nicht gültig: $e"
done
e=$(frage --post-file /x/kaputt.xml http://e-rechnung:8080/pruefen)
echo "kaputt: $(echo "$e" | jq -c '{ergebnis, meldungen: [.meldungen[] | .code]}')"
echo "$e" | jq -e '.ergebnis == "fehler" and ([.meldungen[] | select(.stufe == "fehler")] | length > 0)' >/dev/null || fehler "kaputt nicht erkannt: $e"
e=$(frage --post-file /x/ablago.xml http://e-rechnung:8080/pruefen)
echo "Testdatei von Ablago: $(echo "$e" | jq -c '{ergebnis, regelwerk, meldungen: [.meldungen[] | .code]}')"
echo "$e" | jq -e '.ergebnis == "gueltig" or .ergebnis == "fehler"' >/dev/null || fehler "Testdatei von Ablago: $e"
if frage --post-file /x/doctype.xml http://e-rechnung:8080/pruefen >/dev/null 2>&1; then fehler "DOCTYPE angenommen"; fi
for sprache in de en; do
  html=$(frage --post-file /x/cii.xml "http://e-rechnung:8080/anzeigen?sprache=$sprache")
  echo "$html" | grep -q "<html lang=\"$sprache\"" || fehler "Ansicht ($sprache) ohne <html lang>"
  echo "Ansicht $sprache: $(echo "$html" | wc -c) Zeichen"
done
if curl -fsS --max-time 3 http://127.0.0.1:8080/status >/dev/null 2>&1; then fehler "Dienst ist vom Host aus erreichbar"; fi
echo "::endgroup::"
echo "E-Rechnung-Beispiel in Ordnung."
