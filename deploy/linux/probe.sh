#!/usr/bin/env bash
# Probe des Linux-Pakets (#1958) – in der CI je Distribution und Architektur (.github/workflows/linux-paket.yml), lokal
# mit Docker. Läuft in einem Container mit systemd, so wie auf einem echten Rechner:
#
#   deploy/linux/probe.sh <basis-image> <neu.deb> [alt.deb]
#   z. B. deploy/linux/probe.sh debian:13 aus/ablago_0.353.0_amd64.deb
#
#  1. Paketlager (deploy/linux/paketlager.sh, Wegwerf-Schlüssel) mit der Vorversion: alt.deb, ohne Angabe neu.deb
#     umgepackt als „<version>~vorher“. apt install ablago aus dem Lager wie in der Anleitung → beide Dienste laufen,
#     PostgreSQL der Distribution eingerichtet (kommt über Recommends im selben Lauf), Assistent beginnt beim Konto.
#  2. Einrichten im Browser (Rauchtest: Assistent ab dem Konto, Anmelden, Seitenbild aus den Dokumentwerkzeugen,
#     Offline-Hilfe), Befehl ablago (status, benutzer, passwort), Dokumentwerkzeuge getrennt,
#     begrenzt und ohne Netz (.github/werkzeuge/werkzeuge-pruefen.mjs), Werkzeug-Benutzer liest /var/lib/ablago nicht.
#  3. Update über das Paketlager: neu.deb ins Lager, apt update && apt upgrade → neue Version läuft, eigene Einstellung
#     in /etc/ablago/ablago.env bleibt, Anmeldung klappt weiter.
#  4. Rauchtest im Browser nach dem Update. Beide Rauchtests: deploy/linux/rauchtest.mjs mit Playwright aus web/rauchtest;
#     RAUCHTEST=0 überspringt sie (dann Einrichten über die Schnittstelle).
#  5. Neustart des Rechners nachgestellt (systemctl restart) → Ablago kommt wieder.
#  6. apt remove → Dienste und Programm weg, Daten und Einstellungen bleiben; purge → /etc/ablago weg;
#     wieder installieren → dieselbe Ablage, Anmeldung klappt.
#
# Variablen: PROBE_NETZ=host (Container im Netz des Rechners, etwa wenn Docker sonst nicht ins Netz kommt),
# PROBE_PORT (Vorgabe 18080), PROBE_LAGER_PORT (Vorgabe 18081), FEHLERORDNER (Bilder des Rauchtests).
set -euo pipefail
BASIS=${1:?Basis-Image angeben, z. B. debian:13}
NEU=$(readlink -f "${2:?neues .deb angeben}")
ALT=${3:+$(readlink -f "$3")}
HIER=$(cd "$(dirname "$0")" && pwd)
WURZEL=$(cd "$HIER/../.." && pwd)
PORT=${PROBE_PORT:-18080}
LAGER_PORT=${PROBE_LAGER_PORT:-18081}
NAME=probe-linux-$$
BILD=ablago-probe-linux:$(echo "$BASIS" | tr ':/' '--')
arbeit=$(mktemp -d)
LAGER_PID=""
EMAIL=lena@example.org
PASSWORT=rauchtest-passwort-1

aufraeumen() {
  [ -z "$LAGER_PID" ] || kill "$LAGER_PID" 2>/dev/null || true
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  rm -rf "$arbeit"
}
trap aufraeumen EXIT
set -E
trap 'echo "::error::Linux-Paket ($BASIS): Zeile $LINENO: $BASH_COMMAND (Code $?)"; protokoll' ERR
protokoll() { docker exec "$NAME" journalctl -u ablago -u ablago-werkzeuge --no-pager -n 60 -o cat 2>&1 | sed 's/^/  /' || true; }
fehler() { echo "::error::Linux-Paket ($BASIS): $*"; protokoll; exit 1; }
im() { docker exec "$NAME" bash -c "$1"; }
curl() { command curl --connect-timeout 10 --max-time 60 "$@"; }
schritt() { echo "::endgroup::"; echo "::notice::Linux-Paket ($BASIS): $1"; }

if [ "${PROBE_NETZ:-}" = host ]; then
  netz=(--network host)
  URL="http://127.0.0.1:8080"
  LAGER_URL="http://127.0.0.1:$LAGER_PORT"
else
  netz=(-p "$PORT:8080" --add-host=host.docker.internal:host-gateway)
  URL="http://127.0.0.1:$PORT"
  LAGER_URL="http://host.docker.internal:$LAGER_PORT"
fi
api() { curl -fsS -H 'x-dms: 1' -H 'content-type: application/json' "$@"; }
warte() {
  for _ in $(seq 1 90); do
    curl -fsS "$URL/api/konto/status" >/dev/null 2>&1 && return 0
    sleep 2
  done
  fehler "Ablago antwortet nicht unter $URL"
}
anmelden() {
  api -X POST "$URL/api/konto/anmelden" -d "{\"email\":\"$EMAIL\",\"passwort\":\"$1\"}" >/dev/null
}

echo "::group::Vorbereiten: Container mit systemd ($BASIS), Paketlager"
# Je System eine Stufe mit festem Digest in probe/Dockerfile: debian:13 → debian-13, ubuntu:24.04 → ubuntu-24.04.
STUFE=$(echo "$BASIS" | tr ':' '-')
grep -qE "^FROM [^ ]+ AS ${STUFE//./\\.}\$" "$HIER/probe/Dockerfile" || fehler "Kein System $BASIS in deploy/linux/probe/Dockerfile (Stufe $STUFE fehlt)"
docker build -q --network host -t "$BILD" --target "$STUFE" "$HIER/probe" >/dev/null
# Paketlager mit Wegwerf-Schlüssel.
export GNUPGHOME="$arbeit/gnupg"
mkdir -m 700 "$GNUPGHOME"
gpg --batch --quiet --passphrase '' --quick-gen-key "Ablago Probe <probe@ablago.invalid>" ed25519 sign never
mkdir -p "$arbeit/alt" "$arbeit/neu" "$arbeit/lager"
v_neu=$(dpkg-deb -f "$NEU" Version)
if [ -n "$ALT" ]; then
  cp "$ALT" "$arbeit/alt/"
else
  # Vorversion aus dem neuen Paket: gleicher Inhalt, kleinere Version – prüft den Weg des Updates (apt, Neustart,
  # Daten, Einstellungen), auch solange es noch kein veröffentlichtes Paket gibt.
  dpkg-deb -R "$NEU" "$arbeit/umpacken"
  sed -i "s/^Version: .*/Version: ${v_neu}~vorher/" "$arbeit/umpacken/DEBIAN/control"
  sed -i "s/^ABLAGO_VERSION=.*/ABLAGO_VERSION=${v_neu}-vorher/" "$arbeit/umpacken/usr/lib/ablago/fassung.env"
  dpkg-deb --root-owner-group -Zxz -z1 --build "$arbeit/umpacken" "$arbeit/alt/" >/dev/null
fi
v_alt=$(dpkg-deb -f "$arbeit"/alt/*.deb Version)
dpkg --compare-versions "$v_neu" gt "$v_alt" || fehler "neue Version $v_neu ist nicht größer als $v_alt"
cp "$NEU" "$arbeit/neu/"
ABLAGO_PAKETLAGER_URL="$LAGER_URL" "$HIER/paketlager.sh" "$arbeit/alt" "$arbeit/lager"
python3 -m http.server "$LAGER_PORT" --bind 0.0.0.0 --directory "$arbeit/lager" >/dev/null 2>&1 &
LAGER_PID=$!
docker run -d --name "$NAME" "${netz[@]}" --privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw \
  --tmpfs /run --tmpfs /run/lock --tmpfs /tmp "$BILD" >/dev/null
for _ in $(seq 1 30); do
  s=$(im 'systemctl is-system-running 2>/dev/null' || true)
  case "$s" in running | degraded) break ;; esac
  sleep 1
done
docker cp "$arbeit/lager/ablago.gpg" "$NAME:/usr/share/keyrings/ablago.gpg"
docker cp "$arbeit/lager/ablago-stabil.sources" "$NAME:/etc/apt/sources.list.d/ablago.sources"
schritt "Container und Paketlager bereit (Vorversion $v_alt, neu $v_neu)"

echo "::group::1. Installieren aus dem Paketlager"
im 'apt-get update -qq && apt-get install -y -qq ablago' > "$arbeit/installieren.log" 2>&1 || { tail -40 "$arbeit/installieren.log"; fehler "apt install ablago"; }
grep -E "^ablago:|Ablago ist installiert|Einrichtungscode" "$arbeit/installieren.log" || true
[ "$(im "dpkg-query -W -f='\${Version}' ablago")" = "$v_alt" ] || fehler "nicht die Version aus dem Lager"
warte
im 'systemctl is-active ablago ablago-werkzeuge' >/dev/null || fehler "Dienste laufen nicht"
im 'systemctl is-enabled ablago' >/dev/null || fehler "Dienst startet nicht beim Hochfahren"
s=$(curl -fsS "$URL/api/konto/status")
[ "$(jq -r '.einrichtung.phase' <<< "$s")" = konto ] || fehler "Assistent beginnt nicht beim Konto (Datenbank nicht angebunden?): $(jq -c .einrichtung <<< "$s")"
# shellcheck disable=SC2016 # läuft im Container
im 'test "$(stat -c %U:%a /var/lib/ablago/geheim/datenbank.json)" = ablago:600' || fehler "Anbindungsdatei nicht nur für ablago"
im 'runuser -u postgres -- psql -tAc "SELECT rolsuper FROM pg_roles WHERE rolname = '"'ablago'"'"' | grep -qx f || fehler "Rolle ablago fehlt oder ist Superuser"
schritt "aus dem Paketlager installiert, PostgreSQL $(im 'pg_lsclusters -h | cut -d" " -f1') eingerichtet"

echo "::group::2. Einrichten im Browser (Rauchtest), Befehl ablago, Dokumentwerkzeuge getrennt"
code=$(im 'cat /var/lib/ablago/geheim/EINRICHTUNGSCODE')
if [ "${RAUCHTEST:-1}" != 0 ]; then
  # Der Einrichtungsassistent im Browser wie bei allen Rauchtests, danach die Wege des Pakets (deploy/linux/rauchtest.mjs).
  # Installiert ist hier die Vorversion: Mit einem echten älteren Paket (ALT) gehört dazu ihr eigener Rauchtest
  # (RAUCHTEST_VORVERSION: Ordner mit deploy/linux und web/rauchtest aus ihrem Tag); der neue prüft nach dem Update.
  test_vorher="$HIER/rauchtest.mjs"
  if [ -n "$ALT" ] && [ -n "${RAUCHTEST_VORVERSION:-}" ]; then test_vorher="$RAUCHTEST_VORVERSION/deploy/linux/rauchtest.mjs"; fi
  ABLAGO_URL="$URL" ABLAGO_EINRICHTUNGSCODE="$code" node "$test_vorher" "${FEHLERORDNER:-$arbeit/rauchtest-fehler}" \
    || fehler "Rauchtest im Browser (frisch installiert)"
else
  api -X POST "$URL/api/konto/einrichten" -H "x-einrichtungscode: $code" \
    -d "{\"mandant\":\"Familie Probe\",\"name\":\"Lena Beispiel\",\"email\":\"$EMAIL\",\"passwort\":\"$PASSWORT\"}" >/dev/null || fehler "Einrichten scheitert"
fi
im 'systemctl restart ablago'
warte
[ "$(curl -fsS "$URL/api/konto/status" | jq -r .einrichtungNoetig)" = false ] || fehler "nach dem Neustart wieder uneingerichtet"
anmelden "$PASSWORT" || fehler "Anmeldung scheitert"
im 'ablago hilfe' | grep -q "passwort <email>" || fehler "ablago hilfe"
im 'ablago benutzer' | grep -q "$EMAIL" || fehler "ablago benutzer"
status=$(im 'ablago status --json')
[ "$(jq -r .dms.version <<< "$status")" = "${v_alt//\~/-}" ] || fehler "ablago status nennt Version $(jq -r .dms.version <<< "$status")"
[ "$(jq -r .laufzeit.benutzer <<< "$status")" = "$(im 'id -u ablago')" ] || fehler "Ablago läuft nicht als Benutzer ablago"
jq -e '.abschirmung.getrennt == true and .abschirmung.speicherMb > 0 and .abschirmung.cpuS > 0 and .abschirmung.ohneNetz == true' <<< "$status" >/dev/null \
  || fehler "Dokumentwerkzeuge nicht getrennt, ohne Grenze oder mit Netz: $(jq -c .abschirmung <<< "$status")"
im 'ablago passwort '"$EMAIL"' --passwort ein-anderes-probe-passwort' >/dev/null || fehler "ablago passwort"
anmelden ein-anderes-probe-passwort || fehler "Anmeldung mit dem Passwort aus ablago passwort"
im 'ablago passwort '"$EMAIL"' --passwort '"$PASSWORT" >/dev/null
docker cp "$WURZEL/.github/werkzeuge/werkzeuge-pruefen.mjs" "$NAME:/var/tmp/werkzeuge-pruefen.mjs"
im 'chmod 644 /var/tmp/werkzeuge-pruefen.mjs'
ergebnis=$(im 'setpriv --reuid=ablago --regid=ablago --init-groups /usr/lib/ablago/node/bin/node /var/tmp/werkzeuge-pruefen.mjs') \
  || { echo "$ergebnis"; fehler "Prüfung der Dokumentwerkzeuge"; }
echo "::notice::Dokumentwerkzeuge: $ergebnis"
curl -fsS "$URL/api/gesundheit" >/dev/null || fehler "Ablago antwortet nach dem riesigen PDF nicht mehr"
als_werkzeug() { im "runuser -u ablago-werkzeug -- sh -c '$1'" >/dev/null 2>&1; }
als_werkzeug 'ls /var/lib/ablago/files' && fehler "Werkzeug-Benutzer liest /var/lib/ablago"
als_werkzeug 'cat /var/lib/ablago/geheim/datenbank.json' && fehler "Werkzeug-Benutzer liest die Anbindungsdatei"
als_werkzeug 'cat /etc/ablago/ablago.env' && fehler "Werkzeug-Benutzer liest /etc/ablago/ablago.env"
schritt "eingerichtet, Befehl ablago und getrennte Dokumentwerkzeuge funktionieren"

echo "::group::3. Update über das Paketlager ($v_alt → $v_neu)"
im 'echo "# eigene Einstellung (Probe)" >> /etc/ablago/ablago.env'
ABLAGO_PAKETLAGER_URL="$LAGER_URL" "$HIER/paketlager.sh" "$arbeit/neu" "$arbeit/lager" >/dev/null
im 'apt-get update -qq && apt-get upgrade -y -qq' > "$arbeit/update.log" 2>&1 || { tail -40 "$arbeit/update.log"; fehler "apt upgrade"; }
[ "$(im "dpkg-query -W -f='\${Version}' ablago")" = "$v_neu" ] || fehler "nach apt upgrade nicht Version $v_neu"
warte
[ "$(im 'ablago status --json' | jq -r .dms.version)" = "${v_neu//\~/-}" ] || fehler "nach dem Update läuft noch die alte Version"
im 'grep -q "eigene Einstellung (Probe)" /etc/ablago/ablago.env' || fehler "eigene Einstellung in ablago.env beim Update verloren"
anmelden "$PASSWORT" || fehler "Anmeldung nach dem Update scheitert"
schritt "Update über das Paketlager: $v_alt → $v_neu"

if [ "${RAUCHTEST:-1}" != 0 ]; then
  echo "::group::4. Rauchtest im Browser nach dem Update"
  ABLAGO_URL="$URL" LINUX_RAUCHTEST=nach-update node "$HIER/rauchtest.mjs" "${FEHLERORDNER:-$arbeit/rauchtest-fehler}" \
    || fehler "Rauchtest im Browser (nach dem Update)"
  schritt "Rauchtest im Browser nach dem Update bestanden"
fi

echo "::group::5. Neustart"
im 'systemctl restart postgresql ablago'
warte
anmelden "$PASSWORT" || fehler "Anmeldung nach dem Neustart scheitert"
schritt "Ablago kommt nach einem Neustart wieder"

echo "::group::6. Entfernen, purge und wieder installieren"
im 'apt-get remove -y -qq ablago' > "$arbeit/entfernen.log" 2>&1 || { tail -20 "$arbeit/entfernen.log"; fehler "apt remove"; }
im 'systemctl is-active ablago' >/dev/null 2>&1 && fehler "Dienst läuft nach apt remove weiter"
im 'test ! -e /usr/lib/ablago/server && test ! -e /usr/bin/ablago' || fehler "Programm nach apt remove noch da"
im 'test -s /var/lib/ablago/geheim/datenbank.json && test -f /etc/ablago/ablago.env' || fehler "Daten oder Einstellungen nach apt remove weg"
curl -fsS "$URL/api/konto/status" >/dev/null 2>&1 && fehler "Port antwortet nach apt remove"
im 'apt-get purge -y -qq ablago' >> "$arbeit/entfernen.log" 2>&1 || fehler "apt purge"
im 'test ! -e /etc/ablago' || fehler "/etc/ablago nach purge noch da"
im 'test -s /var/lib/ablago/geheim/datenbank.json' || fehler "Daten nach purge weg (sollen bleiben)"
im 'apt-get install -y -qq ablago' >> "$arbeit/entfernen.log" 2>&1 || { tail -20 "$arbeit/entfernen.log"; fehler "wieder installieren"; }
warte
[ "$(curl -fsS "$URL/api/konto/status" | jq -r .einrichtungNoetig)" = false ] || fehler "nach dem erneuten Installieren uneingerichtet"
anmelden "$PASSWORT" || fehler "Anmeldung nach dem erneuten Installieren scheitert"
schritt "entfernt (Daten bleiben), purge, wieder installiert mit derselben Ablage"
echo "Linux-Paket ($BASIS, $(dpkg-deb -f "$NEU" Architecture)): alles bestanden"
