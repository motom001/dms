#!/usr/bin/env bash
# Signiertes apt-Paketlager für Ablago (#1958): legt die .deb aus <pakete> in <ziel> ab und schreibt die Listen samt
# Signatur, damit „apt upgrade“ neue Versionen bringt.
#
#   deploy/linux/paketlager.sh <pakete> <ziel>
#
# - Schlüssel: ABLAGO_PAKETLAGER_SCHLUESSEL (privater OpenPGP-Schlüssel, ASCII) oder ein schon eingerichtetes GNUPGHOME
#   mit genau einem geheimen Schlüssel. Die CI-Tests nehmen einen Wegwerf-Schlüssel, das Release den aus den Secrets.
# - Bestand: Liegt in <ziel> schon ein Lager (etwa aus gh-pages geholt), bleiben dessen Pakete; je Architektur höchstens
#   ABLAGO_PAKETLAGER_BEHALTEN Versionen (Vorgabe 3), damit ein Zurück auf die Vorversion möglich bleibt.
# - Suite ABLAGO_PAKETLAGER_SUITE (Vorgabe stabil), Komponente main. stabil folgt :stabil (stabil.yml), aktuell jedem
#   Release (linux-paket.yml) – wie die Image-Tags.
#
# Aufbau (für /etc/apt/sources.list.d/ablago.sources):
#   <ziel>/ablago.gpg                          öffentlicher Schlüssel (binär, für Signed-By)
#   <ziel>/ablago.asc                          derselbe als Text
#   <ziel>/ablago-<suite>.sources              fertige Quelle zum Herunterladen (URL aus ABLAGO_PAKETLAGER_URL)
#   <ziel>/pool/<suite>/a/ablago/*.deb             je Suite eigene Pakete (stabil, aktuell)
#   <ziel>/dists/<suite>/{InRelease,Release,Release.gpg}
#   <ziel>/dists/<suite>/main/binary-<arch>/Packages{,.gz}
set -euo pipefail
QUELLE=$(cd "${1:?Ordner mit .deb angeben}" && pwd)
ZIEL=$(mkdir -p "${2:?Zielordner angeben}" && cd "$2" && pwd)
SUITE=${ABLAGO_PAKETLAGER_SUITE:-stabil}
BEHALTEN=${ABLAGO_PAKETLAGER_BEHALTEN:-3}
URL=${ABLAGO_PAKETLAGER_URL:-https://apt.ablago.app}
ARCHS="amd64 arm64"

if [ -n "${ABLAGO_PAKETLAGER_SCHLUESSEL:-}" ]; then
  GNUPGHOME=$(mktemp -d)
  export GNUPGHOME
  trap 'rm -rf "$GNUPGHOME"' EXIT
  printf '%s\n' "$ABLAGO_PAKETLAGER_SCHLUESSEL" | gpg --batch --quiet --import
fi
schluessel=$(gpg --batch --with-colons --list-secret-keys | awk -F: '$1 == "fpr" { print $10; exit }')
[ -n "$schluessel" ] || { echo "paketlager.sh: kein geheimer Schlüssel (ABLAGO_PAKETLAGER_SCHLUESSEL oder GNUPGHOME)" >&2; exit 1; }

# Je Suite ein eigener Pool: Sonst sähe „stabil“ auch die neueren Pakete von „aktuell“, und apt nähme das neueste.
pool="$ZIEL/pool/$SUITE/a/ablago"
mkdir -p "$pool"
n=0
for d in "$QUELLE"/*.deb; do
  [ -e "$d" ] || continue
  [ "$(dpkg-deb -f "$d" Package)" = ablago ] || { echo "paketlager.sh: $d ist kein Ablago-Paket" >&2; exit 1; }
  cp -f "$d" "$pool/"
  n=$((n + 1))
done
[ "$n" -gt 0 ] || { echo "paketlager.sh: keine .deb in $QUELLE" >&2; exit 1; }

# Ältere Versionen je Architektur ausdünnen – nach der Versionsordnung von dpkg (wegen „~“ nicht sort -V), absteigend.
for a in $ARCHS; do
  sortiert=()
  for d in "$pool"/*_"$a".deb; do
    [ -e "$d" ] || continue
    v=$(dpkg-deb -f "$d" Version)
    i=0
    while [ "$i" -lt "${#sortiert[@]}" ] && dpkg --compare-versions "$(dpkg-deb -f "${sortiert[$i]}" Version)" gt "$v"; do i=$((i + 1)); done
    sortiert=("${sortiert[@]:0:$i}" "$d" "${sortiert[@]:$i}")
  done
  for d in "${sortiert[@]:$BEHALTEN}"; do rm -f "$d"; done
done

cd "$ZIEL"
for a in $ARCHS; do
  mkdir -p "dists/$SUITE/main/binary-$a"
  apt-ftparchive --arch "$a" packages "pool/$SUITE" > "dists/$SUITE/main/binary-$a/Packages"
  gzip -9nkf "dists/$SUITE/main/binary-$a/Packages"
done
apt-ftparchive \
  -o "APT::FTPArchive::Release::Origin=Ablago" \
  -o "APT::FTPArchive::Release::Label=Ablago" \
  -o "APT::FTPArchive::Release::Suite=$SUITE" \
  -o "APT::FTPArchive::Release::Codename=$SUITE" \
  -o "APT::FTPArchive::Release::Architectures=$ARCHS" \
  -o "APT::FTPArchive::Release::Components=main" \
  -o "APT::FTPArchive::Release::Description=Ablago – Dokumentenablage" \
  release "dists/$SUITE" > "dists/$SUITE/Release.neu"
mv -f "dists/$SUITE/Release.neu" "dists/$SUITE/Release"
rm -f "dists/$SUITE/InRelease" "dists/$SUITE/Release.gpg"
gpg --batch --yes --local-user "$schluessel" --digest-algo SHA512 --clearsign -o "dists/$SUITE/InRelease" "dists/$SUITE/Release"
gpg --batch --yes --local-user "$schluessel" --digest-algo SHA512 --armor --detach-sign -o "dists/$SUITE/Release.gpg" "dists/$SUITE/Release"
gpg --batch --yes --export "$schluessel" > ablago.gpg
gpg --batch --yes --armor --export "$schluessel" > ablago.asc
cat > "ablago-$SUITE.sources" <<EOF
Types: deb
URIs: $URL
Suites: $SUITE
Components: main
Signed-By: /usr/share/keyrings/ablago.gpg
EOF
echo "Paketlager $ZIEL: $(find "pool/$SUITE" -name '*.deb' | wc -l) Pakete, Suite $SUITE, Schlüssel $schluessel"
