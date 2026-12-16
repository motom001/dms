# Varianten

## A Zitatbalken

> <details>
> <summary><b>Schnellstart:</b> Ablago in wenigen Minuten installieren</summary>
>
>
> <br>
>
> **Mit Docker** (PC, Mini-PC, Raspberry Pi, Server) – ein einziger Container mit Ablago und Datenbank:
>
> ```sh
> docker run -d --name dms --restart unless-stopped --stop-timeout 60 -p 8080:3000 \
>   -v /pfad/zu/dms/files:/data/files \
>   -v /pfad/zu/dms/geheim:/data/geheim \
>   -v /pfad/zu/dms/sicherung:/data/sicherung \
>   -v /pfad/zu/dms/postgres:/data/postgres \
>   ghcr.io/motom001/dms-komplett:stabil
> ```
>
> **Debian 13 oder Ubuntu 24.04, ohne Docker:**
>
> ```sh
> sudo apt install -y curl
> sudo curl -fsSLo /usr/share/keyrings/ablago.gpg https://apt.ablago.app/ablago.gpg
> sudo curl -fsSLo /etc/apt/sources.list.d/ablago.sources https://apt.ablago.app/ablago-stabil.sources
> sudo apt update && sudo apt install ablago
> ```
>
> Danach `http://<Gerät>:8080` öffnen: Der Einrichtungsassistent führt durch alles Weitere.
>
> **Windows:** `Ablago-Setup-<Version>.exe` aus dem [neuesten Release](https://github.com/motom001/dms/releases/latest) laden und starten ([Anleitung](https://help.ablago.app/installieren/aktuell/windows-programm/)). Ablago öffnet sich danach im Browser.
>
> **umbrelOS, ZimaOS, CasaOS:** Ablago aus dem [Ablago App Store](https://github.com/motom001/dms-appstore) mit einem Klick.
>
> Alle Wege, auch für dein NAS: **[Wie komme ich an ein DMS?](https://help.ablago.app/installieren/aktuell/)**
>
>
> </details>

Statt loser Dateien in Ordnern legst du **Mappen** an: für den Vertrag, die Rechnung.


## B Tabelle als Rahmen

<table><tr><td>

<details>
<summary><b>Schnellstart:</b> Ablago in wenigen Minuten installieren</summary>


<br>

**Mit Docker** (PC, Mini-PC, Raspberry Pi, Server) – ein einziger Container mit Ablago und Datenbank:

```sh
docker run -d --name dms --restart unless-stopped --stop-timeout 60 -p 8080:3000 \
  -v /pfad/zu/dms/files:/data/files \
  -v /pfad/zu/dms/geheim:/data/geheim \
  -v /pfad/zu/dms/sicherung:/data/sicherung \
  -v /pfad/zu/dms/postgres:/data/postgres \
  ghcr.io/motom001/dms-komplett:stabil
```

**Debian 13 oder Ubuntu 24.04, ohne Docker:**

```sh
sudo apt install -y curl
sudo curl -fsSLo /usr/share/keyrings/ablago.gpg https://apt.ablago.app/ablago.gpg
sudo curl -fsSLo /etc/apt/sources.list.d/ablago.sources https://apt.ablago.app/ablago-stabil.sources
sudo apt update && sudo apt install ablago
```

Danach `http://<Gerät>:8080` öffnen: Der Einrichtungsassistent führt durch alles Weitere.

**Windows:** `Ablago-Setup-<Version>.exe` aus dem [neuesten Release](https://github.com/motom001/dms/releases/latest) laden und starten ([Anleitung](https://help.ablago.app/installieren/aktuell/windows-programm/)). Ablago öffnet sich danach im Browser.

**umbrelOS, ZimaOS, CasaOS:** Ablago aus dem [Ablago App Store](https://github.com/motom001/dms-appstore) mit einem Klick.

Alle Wege, auch für dein NAS: **[Wie komme ich an ein DMS?](https://help.ablago.app/installieren/aktuell/)**


</details>

</td></tr></table>

Statt loser Dateien in Ordnern legst du **Mappen** an: für den Vertrag, die Rechnung.


## C Tabelle + Hinweis

<table><tr><td>

<details>
<summary>🚀 <b>Schnellstart:</b> Ablago in wenigen Minuten installieren <sub>(zum Aufklappen klicken)</sub></summary>


<br>

**Mit Docker** (PC, Mini-PC, Raspberry Pi, Server) – ein einziger Container mit Ablago und Datenbank:

```sh
docker run -d --name dms --restart unless-stopped --stop-timeout 60 -p 8080:3000 \
  -v /pfad/zu/dms/files:/data/files \
  -v /pfad/zu/dms/geheim:/data/geheim \
  -v /pfad/zu/dms/sicherung:/data/sicherung \
  -v /pfad/zu/dms/postgres:/data/postgres \
  ghcr.io/motom001/dms-komplett:stabil
```

**Debian 13 oder Ubuntu 24.04, ohne Docker:**

```sh
sudo apt install -y curl
sudo curl -fsSLo /usr/share/keyrings/ablago.gpg https://apt.ablago.app/ablago.gpg
sudo curl -fsSLo /etc/apt/sources.list.d/ablago.sources https://apt.ablago.app/ablago-stabil.sources
sudo apt update && sudo apt install ablago
```

Danach `http://<Gerät>:8080` öffnen: Der Einrichtungsassistent führt durch alles Weitere.

**Windows:** `Ablago-Setup-<Version>.exe` aus dem [neuesten Release](https://github.com/motom001/dms/releases/latest) laden und starten ([Anleitung](https://help.ablago.app/installieren/aktuell/windows-programm/)). Ablago öffnet sich danach im Browser.

**umbrelOS, ZimaOS, CasaOS:** Ablago aus dem [Ablago App Store](https://github.com/motom001/dms-appstore) mit einem Klick.

Alle Wege, auch für dein NAS: **[Wie komme ich an ein DMS?](https://help.ablago.app/installieren/aktuell/)**


</details>

</td></tr></table>

Statt loser Dateien in Ordnern legst du **Mappen** an: für den Vertrag, die Rechnung.


## D Hinweisblock TIP

> [!TIP]
> <details>
> <summary><b>Schnellstart:</b> Ablago in wenigen Minuten installieren</summary>
>
>
> <br>
>
> **Mit Docker** (PC, Mini-PC, Raspberry Pi, Server) – ein einziger Container mit Ablago und Datenbank:
>
> ```sh
> docker run -d --name dms --restart unless-stopped --stop-timeout 60 -p 8080:3000 \
>   -v /pfad/zu/dms/files:/data/files \
>   -v /pfad/zu/dms/geheim:/data/geheim \
>   -v /pfad/zu/dms/sicherung:/data/sicherung \
>   -v /pfad/zu/dms/postgres:/data/postgres \
>   ghcr.io/motom001/dms-komplett:stabil
> ```
>
> **Debian 13 oder Ubuntu 24.04, ohne Docker:**
>
> ```sh
> sudo apt install -y curl
> sudo curl -fsSLo /usr/share/keyrings/ablago.gpg https://apt.ablago.app/ablago.gpg
> sudo curl -fsSLo /etc/apt/sources.list.d/ablago.sources https://apt.ablago.app/ablago-stabil.sources
> sudo apt update && sudo apt install ablago
> ```
>
> Danach `http://<Gerät>:8080` öffnen: Der Einrichtungsassistent führt durch alles Weitere.
>
> **Windows:** `Ablago-Setup-<Version>.exe` aus dem [neuesten Release](https://github.com/motom001/dms/releases/latest) laden und starten ([Anleitung](https://help.ablago.app/installieren/aktuell/windows-programm/)). Ablago öffnet sich danach im Browser.
>
> **umbrelOS, ZimaOS, CasaOS:** Ablago aus dem [Ablago App Store](https://github.com/motom001/dms-appstore) mit einem Klick.
>
> Alle Wege, auch für dein NAS: **[Wie komme ich an ein DMS?](https://help.ablago.app/installieren/aktuell/)**
>
>
> </details>

Statt loser Dateien in Ordnern legst du **Mappen** an: für den Vertrag, die Rechnung.


## E kbd

<details>
<summary><kbd>&nbsp;<b>Schnellstart:</b> Ablago in wenigen Minuten installieren&nbsp;</kbd></summary>


<br>

**Mit Docker** (PC, Mini-PC, Raspberry Pi, Server) – ein einziger Container mit Ablago und Datenbank:

```sh
docker run -d --name dms --restart unless-stopped --stop-timeout 60 -p 8080:3000 \
  -v /pfad/zu/dms/files:/data/files \
  -v /pfad/zu/dms/geheim:/data/geheim \
  -v /pfad/zu/dms/sicherung:/data/sicherung \
  -v /pfad/zu/dms/postgres:/data/postgres \
  ghcr.io/motom001/dms-komplett:stabil
```

**Debian 13 oder Ubuntu 24.04, ohne Docker:**

```sh
sudo apt install -y curl
sudo curl -fsSLo /usr/share/keyrings/ablago.gpg https://apt.ablago.app/ablago.gpg
sudo curl -fsSLo /etc/apt/sources.list.d/ablago.sources https://apt.ablago.app/ablago-stabil.sources
sudo apt update && sudo apt install ablago
```

Danach `http://<Gerät>:8080` öffnen: Der Einrichtungsassistent führt durch alles Weitere.

**Windows:** `Ablago-Setup-<Version>.exe` aus dem [neuesten Release](https://github.com/motom001/dms/releases/latest) laden und starten ([Anleitung](https://help.ablago.app/installieren/aktuell/windows-programm/)). Ablago öffnet sich danach im Browser.

**umbrelOS, ZimaOS, CasaOS:** Ablago aus dem [Ablago App Store](https://github.com/motom001/dms-appstore) mit einem Klick.

Alle Wege, auch für dein NAS: **[Wie komme ich an ein DMS?](https://help.ablago.app/installieren/aktuell/)**


</details>

Statt loser Dateien in Ordnern legst du **Mappen** an: für den Vertrag, die Rechnung.
