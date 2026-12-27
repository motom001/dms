# Aufbau aus Bestandteilen { #aufbau-aus-bestandteilen }

!!! note ""
    Diese Seite entsteht aus den Lockfiles und `.github/werkzeuge/bestandteile-wozu.json` mit `node .github/werkzeuge/bestandteile.mjs --handbuch` – bitte dort ändern, nicht hier. Der Job `stil` schlägt fehl, wenn sich die direkt eingebundenen Pakete, ihr Zweck oder ihr Einsatz geändert haben, und weist nur darauf hin, wenn sich bloß Mitgebrachtes geändert hat.

Ablago bindet nur wenige Pakete **direkt** ein (**Ebene 1**). Was diese brauchen, kommt **mit** (**Ebene 2** und tiefer). Jedes Paket der Ebene 1 hat einen Zweck; ohne ihn schlägt die CI fehl. Welche Version mit welcher Lizenz in einem Release steckt, steht in den Anhängen am Release (Spalten *Ebene*, *Eingebracht durch*, *Einsatz*, *Zweck*), siehe [Bestandteile und Lizenzen](https://help.ablago.app/admin/aktuell/bestandteile/) im Administratorhandbuch. Warum wir neue Abhängigkeiten nur mit Begründung aufnehmen: [Abhängigkeiten](abhaengigkeiten.md).

## Im Betrieb (im Image) { #im-betrieb-im-image }

### Server { #server }

| Paket | Wozu | Lizenz | Bringt mit |
| --- | --- | --- | ---: |
| `@basis-app/packages` | Gemeinsame Adressprüfung der App-Familie aus basis-app: welche Netzadressen ein Aufruf erreichen darf, mit der Public Suffix List (#2444). Dazu Signaturprüfung, Download und Archiv-Leser der Paketverwaltung (#2498) und Prüfung, Worker und eigener Prozess des Paket-Läufers (#2499, #2513). | Apache-2.0 | 0 |
| `@basis-app/postgres` | Gemeinsame Anbindung an PostgreSQL aus basis-app: Verbindungen und ihre Aufteilung auf die Prozesse, Sperren zwischen Prozessen, Gesundheitsprüfung, Migrationen und die Prüfung der Zugangsdaten (#2555). | Apache-2.0 | 0 |
| `@basis-app/server` | Gemeinsamer Sicherungsteil der App-Familie aus basis-app: schreibt und prüft die Sicherungen, räumt nach der Aufbewahrung auf und packt die ZIP zum Herunterladen (#2556). | Apache-2.0 | 43 |
| `@basis-app/workbench` | Gemeinsamer Rahmen der Werkbank aus basis-app, zuerst die Liste der Bereiche: Gruppen, Stufen, Rechte zum Öffnen, Wege und Reihenfolge (#2544); dazu die Navigation und die Schritte am Handy (#2548), die Hinweise der Übersicht und „Werkbank anpassen“ (#2550). | Apache-2.0 | 2 |
| `@kenjiuno/msgreader` | Outlook-Nachrichten (.msg) in Text und Anhänge zerlegen, die man aus Outlook in „Neue Post“ zieht (#1884); nur im Arbeiter-Faden. | Apache-2.0 | 3 |
| `@pdf-lib/fontkit` | Eigene Schriften (Noto Sans) als Teilmenge in PDFs einbetten. | MIT | 1 |
| `@simplewebauthn/server` | Passkeys prüfen (WebAuthn: CBOR, COSE-Schlüssel, Signaturen, Zähler). | MIT | 23 |
| `fastify` | HTTP-Server: Routen, Prüfung der Anfragen, Antworten. | MIT | 46 |
| `imapflow` | Post aus Postfächern über IMAP abholen. | MIT | 23 |
| `libphonenumber-js` | Telefonnummern lesen und einheitlich zeigen: Länge der Ortsvorwahlen je Land (nur die kleinen Daten „min“, #1609). | MIT | 0 |
| `mailparser` | Abgeholte E-Mails in Text und Anhänge zerlegen. | MIT | 13 |
| `nodemailer` | E-Mails über SMTP senden (Einladungen, Hinweise, Mappen versenden). | MIT-0 | 0 |
| `pdf-lib` | PDFs zusammenstellen, verkleinern, schwärzen und stempeln (nur über die PDF-Stelle). | MIT | 4 |
| `postgres` | Zugriff auf PostgreSQL (postgres.js). | Unlicense | 0 |
| `yaml` | Pakete, Rundgänge und Einrichtungsdateien im YAML-Format lesen und schreiben. | ISC | 0 |

<!-- mitgebracht:anfang -->

??? note "@basis-app/server bringt 43 Pakete mit"
    @basis-app/rules, @hexagon/base64, @levischuck/tiny-cbor, @modelcontextprotocol/core, @modelcontextprotocol/server, @node-rs/argon2, @node-rs/argon2-android-arm-eabi, @node-rs/argon2-android-arm64, @node-rs/argon2-darwin-arm64, @node-rs/argon2-darwin-x64, @node-rs/argon2-freebsd-x64, @node-rs/argon2-linux-arm-gnueabihf, @node-rs/argon2-linux-arm64-gnu, @node-rs/argon2-linux-arm64-musl, @node-rs/argon2-linux-x64-gnu, @node-rs/argon2-linux-x64-musl, @node-rs/argon2-win32-arm64-msvc, @node-rs/argon2-win32-ia32-msvc, @node-rs/argon2-win32-x64-msvc, @opentelemetry/api, @peculiar/asn1-android, @peculiar/asn1-asym-key, @peculiar/asn1-cms, @peculiar/asn1-csr, @peculiar/asn1-ecc, @peculiar/asn1-pfx, @peculiar/asn1-pkcs8, @peculiar/asn1-pkcs9, @peculiar/asn1-rsa, @peculiar/asn1-schema, @peculiar/asn1-x509, @peculiar/asn1-x509-attr, @peculiar/asn1-x509-post-quantum, @peculiar/utils, @peculiar/x509, asn1js, pvtsutils, pvutils, reflect-metadata, tslib, tsyringe, uqr, zod

??? note "@basis-app/workbench bringt 2 Pakete mit"
    @basis-app/ui, react

??? note "@kenjiuno/msgreader bringt 3 Pakete mit"
    @kenjiuno/decompressrtf, iconv-lite, safer-buffer

??? note "@pdf-lib/fontkit bringt 1 Paket mit"
    pako

??? note "@simplewebauthn/server bringt 23 Pakete mit"
    @hexagon/base64, @levischuck/tiny-cbor, @peculiar/asn1-android, @peculiar/asn1-asym-key, @peculiar/asn1-cms, @peculiar/asn1-csr, @peculiar/asn1-ecc, @peculiar/asn1-pfx, @peculiar/asn1-pkcs8, @peculiar/asn1-pkcs9, @peculiar/asn1-rsa, @peculiar/asn1-schema, @peculiar/asn1-x509, @peculiar/asn1-x509-attr, @peculiar/asn1-x509-post-quantum, @peculiar/utils, @peculiar/x509, asn1js, pvtsutils, pvutils, reflect-metadata, tslib, tsyringe

??? note "fastify bringt 46 Pakete mit"
    @fastify/ajv-compiler, @fastify/deepmerge, @fastify/error, @fastify/fast-json-stringify-compiler, @fastify/forwarded, @fastify/merge-json-schemas, @fastify/proxy-addr, @pinojs/redact, abstract-logging, ajv, ajv-formats, atomic-sleep, avvio, cookie, dequal, fast-decode-uri-component, fast-deep-equal, fast-json-stringify, fast-querystring, fast-uri, fastq, find-my-way, ipaddr.js, json-schema-ref-resolver, json-schema-traverse, light-my-request, on-exit-leak-free, pino, pino-abstract-transport, pino-std-serializers, process-warning, quick-format-unescaped, real-require, require-from-string, ret, reusify, rfdc, safe-regex2, safe-stable-stringify, secure-json-parse, semver, set-cookie-parser, sonic-boom, split2, thread-stream, toad-cache

??? note "imapflow bringt 23 Pakete mit"
    @pinojs/redact, @zone-eu/mailsplit, atomic-sleep, encoding-japanese, iconv-lite, ip-address, libbase64, libmime, libqp, on-exit-leak-free, pino, pino-abstract-transport, pino-std-serializers, process-warning, quick-format-unescaped, real-require, safe-stable-stringify, safer-buffer, smart-buffer, socks, sonic-boom, split2, thread-stream

??? note "mailparser bringt 13 Pakete mit"
    @zone-eu/mailsplit, encoding-japanese, he, iconv-lite, libbase64, libmime, libqp, linkify-it, nodemailer, punycode.js, safer-buffer, tlds, uc.micro

??? note "pdf-lib bringt 4 Pakete mit"
    @pdf-lib/standard-fonts, @pdf-lib/upng, pako, tslib

<!-- mitgebracht:ende -->

### Weboberfläche { #weboberflaeche }

Die Bibliotheken der Oberfläche bündelt Vite beim Bauen in eine Datei; im Image stehen sie nicht als eigene Pakete. Diese Seite zeigt den Baum aus `package-lock.json` und kann deshalb mehr enthalten, als im Bündel landet (z. B. die Kommandozeile von `qrcode`). Die Liste am Release nimmt nur, was wirklich im Bündel steckt.

| Paket | Wozu | Lizenz | Bringt mit |
| --- | --- | --- | ---: |
| `@basis-app/rules` | Gemeinsame Regeln der App-Familie aus basis-app: Karten eines Ablaufs einfügen, verschieben und duplizieren, Sätze in Text und Werte zerlegen (#2310). | Apache-2.0 | 0 |
| `@basis-app/ui` | Gemeinsame Bausteine der App-Familie aus basis-app, zuerst das große Fenster für Abläufe mit Schritten. | Apache-2.0 | 0 |
| `@basis-app/workbench` | Gemeinsamer Rahmen der Werkbank aus basis-app, zuerst die Liste der Bereiche: Gruppen, Stufen, Rechte zum Öffnen, Wege und Reihenfolge (#2544); dazu die Navigation und die Schritte am Handy (#2548), die Hinweise der Übersicht und „Werkbank anpassen“ (#2550). | Apache-2.0 | 2 |
| `libphonenumber-js` | Telefonnummern lesen und einheitlich zeigen: Länge der Ortsvorwahlen je Land (nur die kleinen Daten „min“, #1609). | MIT | 0 |
| `qrcode` | QR-Codes, z. B. für die Zwei-Faktor-Anmeldung und das Notfallblatt. | MIT | 28 |
| `react` | Grundlage der Weboberfläche. | MIT | 0 |
| `react-dom` | Zeichnet die React-Oberfläche im Browser. | MIT | 1 |

<!-- mitgebracht:anfang -->

??? note "@basis-app/workbench bringt 2 Pakete mit"
    @basis-app/packages, yaml

??? note "qrcode bringt 28 Pakete mit"
    ansi-regex, ansi-styles, camelcase, cliui, color-convert, color-name, decamelize, dijkstrajs, emoji-regex, find-up, get-caller-file, is-fullwidth-code-point, locate-path, p-limit, p-locate, p-try, path-exists, pngjs, require-directory, require-main-filename, set-blocking, string-width, strip-ansi, which-module, wrap-ansi, y18n, yargs, yargs-parser

??? note "react-dom bringt 1 Paket mit"
    scheduler

<!-- mitgebracht:ende -->

### Systemprogramme (Alpine) { #systemprogramme-alpine }

| Programm | Wozu | Variante |
| --- | --- | --- |
| `node` | Laufzeit für Server und Werkzeuge von Ablago; aus dem offiziellen Image „node“ für Alpine (npm, Yarn und Corepack werden entfernt). | `dms`, `dms-komplett` |
| `busybox` | Grundprogramme von Alpine (Shell, wget für die Gesundheitsprüfung des Containers); kommt mit dem Basis-Image. | `dms`, `dms-komplett` |
| `poppler-utils` | Textebene von PDFs (pdftotext), Vorschau- und Seitenbilder, Schwärzen, Verkleinern (pdftoppm). | `dms`, `dms-komplett` |
| `qpdf` | PDF verkleinern: optimiert die Struktur der Datei (bewusst kein Ghostscript). | `dms`, `dms-komplett` |
| `fontconfig` | Findet die Ersatzschriften für PDFs, die ihre Schriften nicht einbetten. | `dms`, `dms-komplett` |
| `font-liberation` | Ersatzschriften, metrisch passend für Helvetica/Arial, Times und Courier (Seiten- und Vorschaubilder, Archivfassung). | `dms`, `dms-komplett` |
| `font-dejavu` | Ersatzschrift für weitere Zeichen. | `dms`, `dms-komplett` |
| `postgresql18` | Datenbank im Container, nur in dms-komplett (nur innerhalb des Containers erreichbar). | `dms-komplett` |
| `postgresql18-contrib` | Erweiterungen pg_trgm und unaccent für die unscharfe Suche und die Suche in Wortteilen. | `dms-komplett` |
| `tini` | Erster Prozess im Container: gibt Signale weiter und beendet Ablago (und in dms-komplett PostgreSQL) sauber. | `dms`, `dms-komplett` |
| `su-exec` | Startet PostgreSQL unter einem eigenen Benutzer statt als root (dms-komplett). | `dms`, `dms-komplett` |
| `gcc` | Nur beim Bau: übersetzt die Netzsperre der Dokumentwerkzeuge (ohne-netz). Kommt nicht ins Image. |  |
| `musl-dev` | Nur beim Bau: C-Bibliothek zum Übersetzen von ohne-netz. Kommt nicht ins Image. |  |
| `linux-headers` | Nur beim Bau: Kopfdateien für seccomp in ohne-netz. Kommt nicht ins Image. |  |
| `setpriv` | Startet Ablago und die Dokumentwerkzeuge als eigene Benutzer statt als root, mit „no new privileges“ (aus util-linux). | `dms`, `dms-komplett` |

Was die Systemprogramme ihrerseits mitbringen, zeigt erst das fertige Image: in der CSV am Release die Spalten *Ebene* und *Eingebracht durch*; Pakete, die keins dieser Programme braucht, kommen mit dem Basis-Image (`node` für Alpine).

### Weitere Bestandteile { #weitere-bestandteile }

- **Node.js** als Laufzeit, aus dem offiziellen Image `node` für Alpine (Basis-Image).
- **Noto Sans** und **Noto Sans Mono** (OFL-1.1) für Ablagos eigene PDFs, unter `server/schriften/`.
- **Lucide** (ISC): Symbole der Oberfläche, als Quelltext übernommen.
- **Offline-Handbuch** mit **Material for MkDocs** (MIT).

## Entwicklung und Test (nicht im Image) { #entwicklung-und-test-nicht-im-image }

Diese Pakete braucht nur, wer Ablago baut oder prüft (`devDependencies` und das eigene Lockfile der Rauchtests in `web/rauchtest/`). Sie stecken **nicht im Image** und zählen in den Lizenzen des Release-Texts nicht mit.

| Paket | Einsatz | Wozu | Lizenz | Bringt mit |
| --- | --- | --- | --- | ---: |
| `@types/node` | Entwicklung | Typen für Node.js. | MIT | 1 |
| `@types/nodemailer` | Entwicklung | Typen für nodemailer. | MIT | 1 |
| `@types/qrcode` | Entwicklung | Typen für qrcode. | MIT | 1 |
| `@types/react` | Entwicklung | Typen für React. | MIT | 1 |
| `@types/react-dom` | Entwicklung | Typen für react-dom. | MIT | 1 |
| `@typescript/native` | Entwicklung | Typprüfung für Server, Oberfläche und shared (TypeScript 7, Befehl tsc). | Apache-2.0 | 20 |
| `@vitejs/plugin-react` | Entwicklung | React-Unterstützung für Vite. | MIT | 70 |
| `axe-core` | Test | Prüft die Barrierefreiheit in den Rauchtests. | MPL-2.0 | 0 |
| `dependency-cruiser` | Entwicklung | Prüft Grenzen und Kreise zwischen den Ordnern; Abhängigkeitsbild. | MIT | 42 |
| `esbuild` | Entwicklung | Bündelt den Server für das Image. | MIT | 26 |
| `knip` | Entwicklung | Findet ungenutzte Dateien, Exporte und Abhängigkeiten. | ISC | 64 |
| `oxlint` | Entwicklung | Prüft Stil und Regeln im Code (mit eigenen Regeln als JS-Plugin). | MIT | 25 |
| `oxlint-tsgolint` | Entwicklung | Regeln mit Typinformation für OXLint (bringt TypeScript 7 mit). | MIT | 6 |
| `playwright` | Test | Steuert den Browser in den Rauchtests (eigenes Lockfile in web/rauchtest). | Apache-2.0 | 1 |
| `prettier` | Entwicklung | Formatiert den Code einheitlich. | MIT | 0 |
| `tsx` | Entwicklung | TypeScript direkt ausführen: Entwicklungsserver, Tests, Werkzeuge. | MIT | 27 |
| `typescript` | Entwicklung | TypeScript 6 mit JS-Schnittstelle für dependency-cruiser; TypeScript 7 hat sie noch nicht. | Apache-2.0 | 1 |
| `vite` | Entwicklung | Baut und bündelt die Weboberfläche; Entwicklungsserver. | MIT | 70 |

<!-- mitgebracht:anfang -->

Zusammen 231 Pakete, die nur für Entwicklung und Test installiert werden.

<!-- mitgebracht:ende -->

<!-- mitgebracht:anfang -->

??? note "@types/node bringt 1 Paket mit"
    undici-types

??? note "@types/nodemailer bringt 1 Paket mit"
    undici-types

??? note "@types/qrcode bringt 1 Paket mit"
    undici-types

??? note "@types/react bringt 1 Paket mit"
    csstype

??? note "@types/react-dom bringt 1 Paket mit"
    csstype

??? note "@typescript/native bringt 20 Pakete mit"
    @typescript/typescript-aix-ppc64, @typescript/typescript-darwin-arm64, @typescript/typescript-darwin-x64, @typescript/typescript-freebsd-arm64, @typescript/typescript-freebsd-x64, @typescript/typescript-linux-arm, @typescript/typescript-linux-arm64, @typescript/typescript-linux-loong64, @typescript/typescript-linux-mips64el, @typescript/typescript-linux-ppc64, @typescript/typescript-linux-riscv64, @typescript/typescript-linux-s390x, @typescript/typescript-linux-x64, @typescript/typescript-netbsd-arm64, @typescript/typescript-netbsd-x64, @typescript/typescript-openbsd-arm64, @typescript/typescript-openbsd-x64, @typescript/typescript-sunos-x64, @typescript/typescript-win32-arm64, @typescript/typescript-win32-x64

??? note "@vitejs/plugin-react bringt 70 Pakete mit"
    @esbuild/aix-ppc64, @esbuild/android-arm, @esbuild/android-arm64, @esbuild/android-x64, @esbuild/darwin-arm64, @esbuild/darwin-x64, @esbuild/freebsd-arm64, @esbuild/freebsd-x64, @esbuild/linux-arm, @esbuild/linux-arm64, @esbuild/linux-ia32, @esbuild/linux-loong64, @esbuild/linux-mips64el, @esbuild/linux-ppc64, @esbuild/linux-riscv64, @esbuild/linux-s390x, @esbuild/linux-x64, @esbuild/netbsd-arm64, @esbuild/netbsd-x64, @esbuild/openbsd-arm64, @esbuild/openbsd-x64, @esbuild/openharmony-arm64, @esbuild/sunos-x64, @esbuild/win32-arm64, @esbuild/win32-ia32, @esbuild/win32-x64, @oxc-project/types, @rolldown/binding-android-arm-eabi, @rolldown/binding-android-arm64, @rolldown/binding-darwin-arm64, @rolldown/binding-darwin-x64, @rolldown/binding-freebsd-x64, @rolldown/binding-linux-arm-gnueabihf, @rolldown/binding-linux-arm64-gnu, @rolldown/binding-linux-arm64-musl, @rolldown/binding-linux-ppc64-gnu, @rolldown/binding-linux-s390x-gnu, @rolldown/binding-linux-x64-gnu, @rolldown/binding-linux-x64-musl, @rolldown/binding-openharmony-arm64, @rolldown/binding-wasm32-wasi, @rolldown/binding-win32-arm64-msvc, @rolldown/binding-win32-x64-msvc, @rolldown/pluginutils, detect-libc, fdir, fsevents, jiti, lightningcss, lightningcss-android-arm64, lightningcss-darwin-arm64, lightningcss-darwin-x64, lightningcss-freebsd-x64, lightningcss-linux-arm-gnueabihf, lightningcss-linux-arm64-gnu, lightningcss-linux-arm64-musl, lightningcss-linux-x64-gnu, lightningcss-linux-x64-musl, lightningcss-win32-arm64-msvc, lightningcss-win32-x64-msvc, nanoid, napi-windows-process-start-time, picocolors, picomatch, postcss, rolldown, source-map-js, tinyglobby, undici-types, yaml

??? note "dependency-cruiser bringt 42 Pakete mit"
    acorn, acorn-jsx, acorn-jsx-walk, acorn-loose, acorn-walk, ansi-styles, chalk, color-convert, color-name, commander, enhanced-resolve, es-errors, function-bind, global-directory, graceful-fs, has-flag, hasown, ignore, ini, interpret, is-core-module, is-installed-globally, is-path-inside, json5, kleur, minimist, path-parse, picomatch, prompts, rechoir, regexp-tree, resolve, safe-regex, semver, sisteransi, strip-bom, supports-color, supports-preserve-symlinks-flag, tapable, tsconfig-paths, tsconfig-paths-webpack-plugin, watskeburt

??? note "esbuild bringt 26 Pakete mit"
    @esbuild/aix-ppc64, @esbuild/android-arm, @esbuild/android-arm64, @esbuild/android-x64, @esbuild/darwin-arm64, @esbuild/darwin-x64, @esbuild/freebsd-arm64, @esbuild/freebsd-x64, @esbuild/linux-arm, @esbuild/linux-arm64, @esbuild/linux-ia32, @esbuild/linux-loong64, @esbuild/linux-mips64el, @esbuild/linux-ppc64, @esbuild/linux-riscv64, @esbuild/linux-s390x, @esbuild/linux-x64, @esbuild/netbsd-arm64, @esbuild/netbsd-x64, @esbuild/openbsd-arm64, @esbuild/openbsd-x64, @esbuild/openharmony-arm64, @esbuild/sunos-x64, @esbuild/win32-arm64, @esbuild/win32-ia32, @esbuild/win32-x64

??? note "knip bringt 64 Pakete mit"
    @emnapi/core, @emnapi/runtime, @emnapi/wasi-threads, @napi-rs/wasm-runtime, @oxc-parser/binding-android-arm-eabi, @oxc-parser/binding-android-arm64, @oxc-parser/binding-darwin-arm64, @oxc-parser/binding-darwin-x64, @oxc-parser/binding-freebsd-x64, @oxc-parser/binding-linux-arm-gnueabihf, @oxc-parser/binding-linux-arm-musleabihf, @oxc-parser/binding-linux-arm64-gnu, @oxc-parser/binding-linux-arm64-musl, @oxc-parser/binding-linux-ppc64-gnu, @oxc-parser/binding-linux-riscv64-gnu, @oxc-parser/binding-linux-riscv64-musl, @oxc-parser/binding-linux-s390x-gnu, @oxc-parser/binding-linux-x64-gnu, @oxc-parser/binding-linux-x64-musl, @oxc-parser/binding-openharmony-arm64, @oxc-parser/binding-win32-arm64-msvc, @oxc-parser/binding-win32-ia32-msvc, @oxc-parser/binding-win32-x64-msvc, @oxc-project/types, @oxc-resolver/binding-android-arm-eabi, @oxc-resolver/binding-android-arm64, @oxc-resolver/binding-darwin-arm64, @oxc-resolver/binding-darwin-x64, @oxc-resolver/binding-freebsd-x64, @oxc-resolver/binding-linux-arm-gnueabihf, @oxc-resolver/binding-linux-arm-musleabihf, @oxc-resolver/binding-linux-arm64-gnu, @oxc-resolver/binding-linux-arm64-musl, @oxc-resolver/binding-linux-ppc64-gnu, @oxc-resolver/binding-linux-riscv64-gnu, @oxc-resolver/binding-linux-riscv64-musl, @oxc-resolver/binding-linux-s390x-gnu, @oxc-resolver/binding-linux-x64-gnu, @oxc-resolver/binding-linux-x64-musl, @oxc-resolver/binding-openharmony-arm64, @oxc-resolver/binding-wasm32-wasi, @oxc-resolver/binding-win32-arm64-msvc, @oxc-resolver/binding-win32-x64-msvc, @standard-schema/spec, @tybys/wasm-util, fd-package-json, formatly, get-tsconfig, globster, jiti, oxc-parser, oxc-resolver, package-manager-detector, parse-standard-args, picomatch, resolve-pkg-maps, smol-toml, strip-json-comments, tinyexec, tslib, unbash, walk-up-path, yaml, zod

??? note "oxlint bringt 25 Pakete mit"
    @oxlint-tsgolint/darwin-arm64, @oxlint-tsgolint/darwin-x64, @oxlint-tsgolint/linux-arm64, @oxlint-tsgolint/linux-x64, @oxlint-tsgolint/win32-arm64, @oxlint-tsgolint/win32-x64, @oxlint/binding-android-arm-eabi, @oxlint/binding-android-arm64, @oxlint/binding-darwin-arm64, @oxlint/binding-darwin-x64, @oxlint/binding-freebsd-x64, @oxlint/binding-linux-arm-gnueabihf, @oxlint/binding-linux-arm-musleabihf, @oxlint/binding-linux-arm64-gnu, @oxlint/binding-linux-arm64-musl, @oxlint/binding-linux-ppc64-gnu, @oxlint/binding-linux-riscv64-gnu, @oxlint/binding-linux-riscv64-musl, @oxlint/binding-linux-s390x-gnu, @oxlint/binding-linux-x64-gnu, @oxlint/binding-linux-x64-musl, @oxlint/binding-openharmony-arm64, @oxlint/binding-win32-arm64-msvc, @oxlint/binding-win32-ia32-msvc, @oxlint/binding-win32-x64-msvc

??? note "oxlint-tsgolint bringt 6 Pakete mit"
    @oxlint-tsgolint/darwin-arm64, @oxlint-tsgolint/darwin-x64, @oxlint-tsgolint/linux-arm64, @oxlint-tsgolint/linux-x64, @oxlint-tsgolint/win32-arm64, @oxlint-tsgolint/win32-x64

??? note "playwright bringt 1 Paket mit"
    playwright-core

??? note "tsx bringt 27 Pakete mit"
    @esbuild/aix-ppc64, @esbuild/android-arm, @esbuild/android-arm64, @esbuild/android-x64, @esbuild/darwin-arm64, @esbuild/darwin-x64, @esbuild/freebsd-arm64, @esbuild/freebsd-x64, @esbuild/linux-arm, @esbuild/linux-arm64, @esbuild/linux-ia32, @esbuild/linux-loong64, @esbuild/linux-mips64el, @esbuild/linux-ppc64, @esbuild/linux-riscv64, @esbuild/linux-s390x, @esbuild/linux-x64, @esbuild/netbsd-arm64, @esbuild/netbsd-x64, @esbuild/openbsd-arm64, @esbuild/openbsd-x64, @esbuild/openharmony-arm64, @esbuild/sunos-x64, @esbuild/win32-arm64, @esbuild/win32-ia32, @esbuild/win32-x64, fsevents

??? note "typescript bringt 1 Paket mit"
    typescript

??? note "vite bringt 70 Pakete mit"
    @esbuild/aix-ppc64, @esbuild/android-arm, @esbuild/android-arm64, @esbuild/android-x64, @esbuild/darwin-arm64, @esbuild/darwin-x64, @esbuild/freebsd-arm64, @esbuild/freebsd-x64, @esbuild/linux-arm, @esbuild/linux-arm64, @esbuild/linux-ia32, @esbuild/linux-loong64, @esbuild/linux-mips64el, @esbuild/linux-ppc64, @esbuild/linux-riscv64, @esbuild/linux-s390x, @esbuild/linux-x64, @esbuild/netbsd-arm64, @esbuild/netbsd-x64, @esbuild/openbsd-arm64, @esbuild/openbsd-x64, @esbuild/openharmony-arm64, @esbuild/sunos-x64, @esbuild/win32-arm64, @esbuild/win32-ia32, @esbuild/win32-x64, @oxc-project/types, @rolldown/binding-android-arm-eabi, @rolldown/binding-android-arm64, @rolldown/binding-darwin-arm64, @rolldown/binding-darwin-x64, @rolldown/binding-freebsd-x64, @rolldown/binding-linux-arm-gnueabihf, @rolldown/binding-linux-arm64-gnu, @rolldown/binding-linux-arm64-musl, @rolldown/binding-linux-ppc64-gnu, @rolldown/binding-linux-s390x-gnu, @rolldown/binding-linux-x64-gnu, @rolldown/binding-linux-x64-musl, @rolldown/binding-openharmony-arm64, @rolldown/binding-wasm32-wasi, @rolldown/binding-win32-arm64-msvc, @rolldown/binding-win32-x64-msvc, @rolldown/pluginutils, detect-libc, fdir, fsevents, jiti, lightningcss, lightningcss-android-arm64, lightningcss-darwin-arm64, lightningcss-darwin-x64, lightningcss-freebsd-x64, lightningcss-linux-arm-gnueabihf, lightningcss-linux-arm64-gnu, lightningcss-linux-arm64-musl, lightningcss-linux-x64-gnu, lightningcss-linux-x64-musl, lightningcss-win32-arm64-msvc, lightningcss-win32-x64-msvc, nanoid, napi-windows-process-start-time, picocolors, picomatch, postcss, rolldown, source-map-js, tinyglobby, undici-types, yaml

<!-- mitgebracht:ende -->
