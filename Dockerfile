# Ein Image für Server und Weboberfläche (modularer Monolith).
# Zwei Ziele (#208): „dms“ (Standard, Datenbank extern) und „komplett“ (mit PostgreSQL im Container):
#   docker build -t dms .                         docker build --target komplett -t dms-komplett .

# Basis-Images mit festem Digest (Scorecard „Pinned-Dependencies“): Ein ausgetauschtes Tag bei Docker Hub käme so nicht
# unbemerkt ins Image. Dependabot (Ökosystem docker) hebt Tag und Digest jede Woche per Pull Request.
# Node steht genau einmal hier (#1272): Bau und Laufzeit bauen auf node-basis auf. Als Stufe statt als ARG, weil
# Dependabot und Scorecard nur FROM-Zeilen lesen. Die Hauptversion passt zu `engines` in package.json (die Workflows
# lesen sie mit node-version-file); ein Wechsel ändert beide Stellen.
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS node-basis

FROM node-basis AS bau
WORKDIR /app
# package-lock.json (#215): genau diese Versionen, reproduzierbar mit npm ci.
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY shared shared
COPY server server
COPY web web
RUN npm run build

# Netzsperre der Dokumentwerkzeuge (#1448): kleines C-Programm mit seccomp-Filter (deploy/image/ohne-netz.c), statisch
# gebaut für die Plattform des Images (amd64, arm64). Der Compiler bleibt in dieser Stufe, ins Image kommt nur das Programm.
FROM node-basis AS ohne-netz
RUN apk add --no-cache gcc musl-dev linux-headers
COPY deploy/image/ohne-netz.c /src/ohne-netz.c
RUN gcc -O2 -Wall -Wextra -Werror -static -o /ohne-netz /src/ohne-netz.c && strip /ohne-netz

# Handbücher für die Offline-Hilfe (#219): alle vier und die Startseite, ohne Screenshots,
# ausgeliefert unter /hilfe/. Nur der gebaute Ordner kommt ins Image, nicht Python.
FROM python:3.15-alpine@sha256:13776e2caf0d34b5e76aedb7cec8682d4912b694e2cfda15ec7391124c1d211b AS hilfe
# Feste Versionen mit Hashes (#289), dieselben wie im Handbuch-Workflow.
COPY docs/handbuch/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir --disable-pip-version-check --require-hashes -r /tmp/requirements.txt
WORKDIR /src
COPY package.json ./
COPY docs/releases docs/releases
COPY docs/handbuch docs/handbuch
RUN python3 docs/handbuch/werkzeuge/offline.py /hilfe

FROM node-basis AS laufzeit
# Name und Beschreibung (#687); die Image-Namen ghcr.io/motom001/dms und dms-komplett bleiben, damit Updates weiterlaufen.
LABEL org.opencontainers.image.title="Ablago" \
      org.opencontainers.image.description="Ablago – Dokumentenablage für zu Hause und kleine Betriebe" \
      org.opencontainers.image.url="https://ablago.app" \
      org.opencontainers.image.documentation="https://help.ablago.app" \
      org.opencontainers.image.source="https://github.com/motom001/dms" \
      org.opencontainers.image.licenses="Apache-2.0"
# Alpine-Pakete aktuell halten (#214): Das Datum gehört zur Cache-Kennung dieser Schicht, also holt der erste
# Bau jedes Tages die neuesten Pakete (sonst nähme der Build-Cache die alten). Früher war es die Kalenderwoche –
# dann blieben Korrekturen aus der Wochenmitte bis zum Montag im Cache hängen (libexpat, November 2026).
ARG APK_TAG=""
# poppler (#45): Textebene von PDFs (pdftotext), Vorschau- und Seitenbilder, Schwärzen, Verkleinern (pdftoppm).
# Keine Texterkennung im Image (#459): Scans und Fotos erkennt das Paket „Texterkennung“ aus dem Katalog
# (Tesseract als WebAssembly im Paket-Läufer); weitere Sprachen kommen als Zusatzpakete dazu.
# PDF verkleinern (#393): qpdf (Apache-2.0, Alpine „community“) optimiert die Struktur; die Bilder rechnet
# pdftoppm aus poppler-utils. Bewusst kein Ghostscript (AGPL). Fehlt qpdf, geht es auch ohne.
# Schriften (#1329): PDFs, die ihre Schriften nicht einbetten (Helvetica, Arial, Times, Courier – oft bei Rechnungen
# aus Druckstraßen), rendert poppler mit Ersatz aus dem System; ohne eine einzige Schrift fehlte der Text in Seiten-,
# Vorschaubildern und Archivfassung. font-liberation (SIL OFL 1.1): metrisch passend für Helvetica/Arial, Times und
# Courier; font-dejavu (Bitstream-Vera-Lizenz, frei): weitere Zeichen. fontconfig kommt mit poppler. Zusammen etwa 14 MB.
# Ohne root (#1354): tini (PID 1, gibt Signale weiter), setpriv (Benutzerwechsel mit Zusatzgruppe und no_new_privs, aus
# util-linux) und su-exec (für PostgreSQL in dms-komplett) – zusammen unter 100 KB.
RUN echo "Alpine-Pakete Stand ${APK_TAG}" && apk upgrade --no-cache \
  && apk add --no-cache poppler-utils qpdf fontconfig font-liberation font-dejavu tini setpriv su-exec
# Stand des Images für die Versionsübersicht in der Werkbank (setzt GitHub Actions). ABLAGO_VERSION (#1447): die
# Release-Version aus package.json – Protokoll, Werkbank und der Abgleich der Fassungen beim Start nennen dieselbe.
# Ohne Angabe (eigener Bau) bleibt sie leer, und Ablago verhält sich wie in der Entwicklung.
ARG ABLAGO_COMMIT=""
ARG ABLAGO_GEBAUT=""
ARG ABLAGO_VERSION=""
ENV NODE_ENV=production \
    ABLAGO_COMMIT=$ABLAGO_COMMIT \
    ABLAGO_GEBAUT=$ABLAGO_GEBAUT \
    ABLAGO_VERSION=$ABLAGO_VERSION
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
# Danach npm, Yarn und Corepack entfernen (#220): Ablago braucht sie zur Laufzeit nicht, und sie
# bringen eigene Bibliotheken mit, deren Lücken sonst im Image stünden. Nur node selbst bleibt.
# Abhängigkeiten verschlanken (#1399): Browser-Bündel von pdf-lib, Typdeklarationen und Source-Maps der Pakete –
# in derselben Schicht, sonst stünden die Dateien weiter in der Schicht darunter. Die Lizenzdateien bleiben.
# Das Skript kommt nur eingehängt dazu (--mount), so bleibt es in keiner Schicht.
RUN --mount=type=bind,source=deploy/image/abhaengigkeiten-verschlanken.sh,target=/tmp/abhaengigkeiten-verschlanken.sh \
  npm ci --omit=dev --workspace server --no-audit --no-fund && npm cache clean --force \
  && sh /tmp/abhaengigkeiten-verschlanken.sh /app/node_modules \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
     /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /root/.npm
COPY --from=bau /app/server/dist server/dist
COPY server/migrations server/migrations
# Schriften für Ablagos eigene PDFs (#826): Noto Sans und Noto Sans Mono, schon aufbereitet (server/werkzeuge/schriften/),
# zusammen 1,4 MB, mit der Lizenz (OFL.txt). Der Bau braucht dafür kein Python.
COPY server/schriften server/schriften
# Probe (#1399): pdf-lib und fontkit laden nach dem Verschlanken noch und erzeugen ein PDF mit Noto Sans. Die Datei
# ist nur eingebunden, nicht kopiert; sie muss unter /app liegen, damit Node.js node_modules findet.
RUN --mount=type=bind,source=deploy/image/pdf-probe.mjs,target=/app/pdf-probe.mjs \
  node --enable-source-maps /app/pdf-probe.mjs /app/server/schriften/NotoSans-Regular.ttf
# Lizenztexte für selbst erstellte Pakete (#374, als Datendateien seit #1278): liest server/src/pakete/lizenztexte.ts beim Start.
COPY server/lizenzen server/lizenzen
# Release-Notizen für „Was ist neu“ seit der vorigen Version (#2384): liest server/src/system/neuigkeiten.ts.
COPY docs/releases/v*.md server/releases/
# Beigelegtes Paket „Region Deutschland“ (#2333): liest server/src/pakete/regionspaket.ts.
COPY server/beigelegt server/beigelegt
# Ablagos eigene Rundgänge, Tipps und die Ankerliste (#831, #832): YAML, liest der Server beim Start.
COPY shared/entdecken shared/entdecken
COPY --from=bau /app/web/dist web/dist
COPY --from=hilfe /hilfe web/dist/hilfe
# Ohne root (#1354): Start-Hilfen beider Images, Einstieg von dms, Befehle als Benutzer von Ablago (ablago-als),
# Startprogramm mit den Grenzen der Dokumentwerkzeuge (werkzeug-grenzen) und ihre Netzsperre (ohne-netz, #1448).
COPY deploy/image/start-hilfen.sh /usr/local/lib/ablago/start-hilfen.sh
COPY deploy/image/einstieg.sh /usr/local/bin/ablago-einstieg
COPY deploy/image/ablago-als.sh /usr/local/bin/ablago-als
COPY deploy/image/werkzeug-grenzen.sh /usr/local/lib/ablago/werkzeug-grenzen
COPY --from=ohne-netz /ohne-netz /usr/local/lib/ablago/ohne-netz
# Benutzer (#1354): ablago (1000, statt node aus dem Basis-Image) für Ablago, ablago-werkzeug (61000) für die
# Dokumentwerkzeuge; ablago gehört zusätzlich dessen Gruppe an (gemeinsamer Arbeitsordner). /data gehört ablago – so
# übernimmt ein neues benanntes Docker-Volume die Rechte schon beim Anlegen.
RUN chmod 644 /usr/local/lib/ablago/start-hilfen.sh \
  && chmod 755 /usr/local/bin/ablago-einstieg /usr/local/bin/ablago-als /usr/local/lib/ablago/werkzeug-grenzen /usr/local/lib/ablago/ohne-netz \
  && { deluser --remove-home node 2>/dev/null || true; } && { delgroup node 2>/dev/null || true; } \
  && addgroup -S -g 1000 ablago && adduser -S -D -H -u 1000 -G ablago -h /tmp -s /sbin/nologin ablago \
  && addgroup -S -g 61000 ablago-werkzeug \
  && adduser -S -D -H -u 61000 -G ablago-werkzeug -h /run/ablago-werkzeuge/heim -s /sbin/nologin ablago-werkzeug \
  && addgroup ablago ablago-werkzeug \
  && mkdir -p /data/files /data/geheim /data/sicherung /data/export && chown -R ablago:ablago /data && chmod 750 /data/*
# Befehl dms in der Konsole des Containers (#244): docker exec -it <container> dms hilfe – als Benutzer von Ablago (#1354).
RUN printf '#!/bin/sh\nexec ablago-als node /app/server/dist/dms.js "$@"\n' > /usr/local/bin/dms && chmod 755 /usr/local/bin/dms
# Lasttest selbst durchführen (#563): docker exec -it <Test-Container> dms-lasttest klein – nur gegen eine eigene
# Test-Installation; das Skript prüft das selbst. Ohne Abhängigkeiten, nur node.
# Ohne Konsole (#612): ABLAGO_LASTTEST=klein|mittel|gross|extrem|alle – Ablago startet dieses Skript selbst und zeigt
# Fortschritt und Ergebnis unter seinem Port (server/src/lasttest/lasttestmodus.ts).
COPY server/test/lasttest.mjs /app/lasttest/lasttest.mjs
RUN printf '#!/bin/sh\nexec ablago-als node /app/lasttest/lasttest.mjs "$@"\n' > /usr/local/bin/dms-lasttest && chmod 755 /usr/local/bin/dms-lasttest
# Pakete mit dem Installer dieser Version prüfen (#1124), ohne Datenbank-Server und ohne Netz – für die CI von
# dms-registry: docker run --rm -v "$PWD/pakete:/pakete:ro" ghcr.io/motom001/dms:<version> pakete-pruefen /pakete/basis …
# Der Befehl ersetzt CMD; der Einstieg (bzw. tini in dms-komplett) startet ihn als Benutzer von Ablago (#1354).
RUN printf '#!/bin/sh\nexec ablago-als node --enable-source-maps /app/server/dist/pakete-pruefen.js "$@"\n' > /usr/local/bin/pakete-pruefen && chmod 755 /usr/local/bin/pakete-pruefen
# Alpine-Pakete bei jedem Bau frisch (#1397): Die Schicht mit „apk add“ oben bleibt mit APK_TAG bis zu einen Tag im
# Cache, weil sie vor den COPY-Schritten liegt (dort gehört sie hin, sonst käme poppler bei jedem Bau neu ins Image).
# Diese Schicht liegt bewusst hinter ABLAGO_GEBAUT und allen COPY-Schritten: Beim Bau in GitHub Actions kommt sie nie aus
# dem Cache (Bauzeit und Commit ändern sich jedes Mal, die gebaute Oberfläche ebenso) und hebt nur,
# was Alpine seit der Schicht oben korrigiert hat – meist nichts, also klein. So haben dms und dms-komplett (baut auf
# dieser Stufe auf) dieselben Versionen; früher bekam dms Korrekturen bis zu einen Tag später als dms-komplett.
# Prüfung in der CI: image-probe vergleicht die Paketlisten beider Varianten (.github/werkzeuge/apk-versionen-vergleichen.sh).
RUN apk upgrade --no-cache

# Feste Ordner (#115): /data/files, /data/geheim, /data/sicherung – zugeordnet nur über Volumes.
# Dazu /data/export (#797) für Exporte: ohne eigenes Volume im Container, nie im Sicherungsordner.
ENV PORT=3000
EXPOSE 3000
# Port wie der Server (PORT, Standard 3000) – sonst wäre ein Container mit eigener PORT-Einstellung „unhealthy“ (#321).
HEALTHCHECK --interval=30s --timeout=8s --start-period=20s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/gesundheit" >/dev/null || exit 1
# Ohne root (#1354): Der Einstieg läuft als root, übernimmt die Ordner, startet die Dokumentwerkzeuge als eigenen
# Benutzer und dann den Befehl als PUID:PGID (Vorgabe 1000:1000). Bewusst kein USER: Sonst ginge das Übernehmen der
# Ordner bestehender Installationen nicht; „docker run --user“ geht weiterhin (dann ohne eigenen Werkzeug-Benutzer).
ENTRYPOINT ["/sbin/tini", "--", "/usr/local/bin/ablago-einstieg"]
CMD ["node", "--enable-source-maps", "server/dist/index.js"]

# dms-komplett (#208): Ablago und PostgreSQL 18 (seit #1464, davor 17) in einem Container. PostgreSQL ist nur innerhalb des
# Containers erreichbar (127.0.0.1, „trust“) – kein Passwort, das jemand kennen muss. tini startet das
# Skript, das erst PostgreSQL, dann Ablago startet und beim Stoppen beide sauber beendet. Vom ersten Augenblick an zeigt
# dabei der Vorstart (server/dist/vorstart.js, #1250) die Seite „Ablago startet …“; er läuft wie Ablago ohne root (#1354).
FROM laufzeit AS komplett
# Ohne eigenes „apk upgrade“ (#1397): laufzeit endet mit einer frischen Paketschicht aus demselben Bau. Ein zweites
# Upgrade hier könnte Pakete heben, die dms nicht bekommt. „apk add“ holt die neuesten PostgreSQL-Pakete und hebt nur,
# was sie zwingend brauchen.
RUN apk add --no-cache postgresql18 postgresql18-contrib
COPY deploy/komplett/start.sh /usr/local/bin/dms-komplett
# Eigene pg_hba.conf (#1354): Socket nur für postgres, über 127.0.0.1 nur mit Passwort.
COPY deploy/komplett/pg_hba.conf /usr/local/share/ablago/pg_hba.conf
RUN chmod 755 /usr/local/bin/dms-komplett && chmod 644 /usr/local/share/ablago/pg_hba.conf
ENV ABLAGO_VARIANTE=komplett
HEALTHCHECK --interval=30s --timeout=8s --start-period=40s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/gesundheit" >/dev/null && pg_isready -q -h 127.0.0.1 -U dms -d dms || exit 1
# Zusätzlich zu /data/files, /data/geheim, /data/sicherung: /data/postgres. Bewusst kein VOLUME (#943): Ein anonymes
# Volume ginge beim Neuanlegen mit docker run bzw. in NAS-Oberflächen trotzdem verloren und verdeckte die Warnung in der
# Werkbank – Begründung im Entwicklerhandbuch (Aufbau, „dms-komplett: Datenbank-Ordner“).
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["/usr/local/bin/dms-komplett"]

# Standard-Ziel: nur Ablago, die Datenbank läuft daneben.
FROM laufzeit AS dms
