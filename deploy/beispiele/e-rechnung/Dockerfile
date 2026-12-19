# Zusatzdienst „E-Rechnung“ für Ablago (#2140) – baut sich beim ersten Start auf deinem Gerät (docker compose up -d --build).
#
# Holt die amtlichen Werkzeuge der KoSIT in festen Versionen und prüft jede Datei mit ihrer SHA-256-Prüfsumme:
#   - Validator (Maven Central, enthält Saxon HE)
#   - Prüfregeln für XRechnung und EN 16931 (validator-configuration-xrechnung)
#   - Visualisierung (xrechnung-visualization, nur die XSLT-Dateien)
# und übersetzt den kleinen Dienst ERechnungDienst.java. Das fertige Image enthält nur die Java-Laufzeit, die Werkzeuge
# und den Dienst; es braucht danach kein Internet mehr.
#
# Neue Versionen: unten Version und Prüfsumme gemeinsam ändern. Die Probe der CI (probe.sh) nennt die richtige
# Prüfsumme, wenn sie nicht passt.
#
# Basis-Images mit festem Digest (Scorecard „Pinned-Dependencies“): Ein ausgetauschtes Tag bei Docker Hub käme so nicht
# unbemerkt ins Image. Dependabot (Ökosystem docker, dieser Ordner) hebt Tag und Digest per Pull Request.

FROM eclipse-temurin:25-jdk-noble@sha256:0538ad255ad3893e3598b0b46f0314ae258481d483428c28f0ec3743602ac210 AS bau
ARG VALIDATOR_VERSION=1.6.3
ARG VALIDATOR_SHA256=799e64befca97d4080e03608c80b85dd5a5ecc5f4ae4f35d1116ec2855b9a7c9
ARG KONFIGURATION_TAG=v2026-08-31
ARG KONFIGURATION_DATEI=xrechnung-3.0.2-validator-configuration-2026-08-31.zip
ARG KONFIGURATION_SHA256=2530cd107c414511c5d0462ec10f886910395abfca820db82e83d70bf01221a8
ARG VISUALISIERUNG_TAG=v2026-12-03
ARG VISUALISIERUNG_SHA256=fd6bc1751b7f87d50c0fb57fcf816cf902f13ea9c69e8335e7e80cc28b027a56
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip && rm -rf /var/lib/apt/lists/*
WORKDIR /bau
# Jede Datei laden und prüfen; passt eine Prüfsumme nicht, bricht der Bau ab und nennt die gefundenen. Danach die
# Ordner mit scenarios.xml (der oberste) und src/xsl übernehmen, gleich wie tief sie im Archiv liegen.
RUN set -eu; falsch=0; \
  hole() { \
    curl -fsSL --retry 3 -o "$1" "$2"; \
    ist=$(sha256sum "$1" | cut -d' ' -f1); \
    if [ "$ist" != "$3" ]; then echo "Prüfsumme falsch: $1 ($2) hat $ist, erwartet $3" >&2; falsch=1; fi; \
  }; \
  hole validator.jar "https://repo1.maven.org/maven2/org/kosit/validator/${VALIDATOR_VERSION}/validator-${VALIDATOR_VERSION}-standalone.jar" "$VALIDATOR_SHA256"; \
  hole konfiguration.zip "https://github.com/itplr-kosit/validator-configuration-xrechnung/releases/download/${KONFIGURATION_TAG}/${KONFIGURATION_DATEI}" "$KONFIGURATION_SHA256"; \
  hole visualisierung.tar.gz "https://github.com/itplr-kosit/xrechnung-visualization/archive/refs/tags/${VISUALISIERUNG_TAG}.tar.gz" "$VISUALISIERUNG_SHA256"; \
  [ "$falsch" = 0 ]; \
  mkdir -p /opt/kosit/konfiguration /opt/kosit/visualisierung /opt/kosit/dienst; \
  mv validator.jar /opt/kosit/validator.jar; \
  mkdir -p auspacken/konfiguration auspacken/visualisierung; \
  unzip -q konfiguration.zip -d auspacken/konfiguration; \
  tar -xzf visualisierung.tar.gz -C auspacken/visualisierung; \
  szenarien=$(find auspacken/konfiguration -name scenarios.xml -printf '%d %p\n' | sort -n | head -n 1 | cut -d' ' -f2-); \
  ansicht=$(find auspacken/visualisierung -path '*/src/xsl/xrechnung-html.xsl' -print | head -n 1); \
  if [ -z "$szenarien" ] || [ -z "$ansicht" ]; then \
    echo "Archiv anders aufgebaut als erwartet:" >&2; find auspacken -maxdepth 3 >&2; exit 1; \
  fi; \
  cp -a "$(dirname "$szenarien")"/. /opt/kosit/konfiguration/; \
  cp -a "$(dirname "$ansicht")"/. /opt/kosit/visualisierung/; \
  rm -rf auspacken konfiguration.zip visualisierung.tar.gz
COPY ERechnungDienst.java .
RUN javac -encoding UTF-8 -cp /opt/kosit/validator.jar -d /opt/kosit/dienst ERechnungDienst.java \
  && chmod -R a+rX /opt/kosit

FROM eclipse-temurin:25-jre-noble@sha256:4d4dcd22a86e89648ddee73ca484ae307df38d26c33a7475fe0b0458d2da2c0e
ARG VALIDATOR_VERSION=1.6.3
ARG KONFIGURATION_TAG=v2026-08-31
ARG VISUALISIERUNG_TAG=v2026-12-03
ENV VALIDATOR_VERSION=${VALIDATOR_VERSION} \
    KONFIGURATION_VERSION=${KONFIGURATION_TAG} \
    VISUALISIERUNG_VERSION=${VISUALISIERUNG_TAG} \
    KOSIT_ORDNER=/opt/kosit \
    PORT=8080
COPY --from=bau /opt/kosit /opt/kosit
# Kein root: der Dienst läuft als „nobody“, braucht keine Rechte und schreibt nur nach /tmp.
USER 65534:65534
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD ["java", "-Xmx32m", "-cp", "/opt/kosit/dienst", "Gesund"]
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-XX:+ExitOnOutOfMemoryError", "-Xss4m", "-Djava.io.tmpdir=/tmp", \
  "-cp", "/opt/kosit/validator.jar:/opt/kosit/dienst", "ERechnungDienst"]
