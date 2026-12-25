# Windows server without Docker

!!! info "Tested: automatically with every change"
    GitHub's machines test the installer on **Windows Server** (windows-latest): silent install, service under its own account, HTTPS and firewall rule, setup and sign-in in the browser over HTTPS, update from the previous version including a new PostgreSQL version, service restart, own database, uninstall with and without data. There is no report from a specific server yet, see [Tested platforms](plattformen.md).

On a computer with **Windows Server 2019, 2022 or 2025** (or Windows 10/11 running around the clock) you install Ablago as a **Windows service**: it starts with Windows, even when nobody is signed in, and is reachable on the network over **HTTPS**. Everyone in the household or office signs in with their own account. Ablago brings its own database (PostgreSQL) – or you use your own.

**You need:** a computer with Intel/AMD (64-bit), 4 GB of memory, about 1 GB for Ablago, space for documents and backups, and admin rights for the installation.

!!! tip "Just for you on your own PC?"
    That is what [Windows without Docker](windows-programm.md) is for, with the same setup: no admin rights, an icon in the taskbar and no password.

## 1. Download and run the installer

Download `Ablago-Setup-<Version>.exe` from the [latest release](https://github.com/motom001/dms/releases/latest) and run it. The setup first asks how you want to use Ablago: choose **As a server for several people on the network**; Windows then asks for admin rights. After that it is about two things:

- **HTTPS port** – default `8443`.
- **Own database** – leave empty to use the PostgreSQL that comes with Ablago. Otherwise a connection like `postgres://user:password@host:5432/ablago`; the database must already exist (empty is fine).

The installer creates the service **Ablago** (account `NT SERVICE\Ablago`, without admin rights, starts automatically), generates a certificate for HTTPS and opens the port in the Windows firewall for domain and private networks.

!!! note "Windows warning (SmartScreen)"
    As long as the installer is not yet signed, Windows shows “Windows protected your PC”. Click **More info → Run anyway** to continue. The checksum is in `Ablago-Setup-<Version>.exe.sha256` in the same release (`Get-FileHash`).

Without any window, e.g. for deployment: `Ablago-Setup-<Version>.exe /ALLUSERS /VERYSILENT /PORT=8443 /DATENBANK=postgres://…`. `/ALLUSERS` stands for the server; `/CURRENTUSER` sets Ablago up only for the signed-in user.

## 2. Set up

Open `https://<server name>:8443` in the browser – on the server itself via **Start menu › Ablago**. The setup wizard creates your archive and your account; the database is already connected. If you open it from outside the local network, it asks for the **setup code** – it is on the server in `C:\ProgramData\Ablago\ablago\geheim\EINRICHTUNGSCODE` (readable by administrators only).

## Certificate on the other devices

The certificate is issued by a small certificate authority of its own on this server, so the browser warns on the first visit. To make the warning go away, trust it once on each device:

- The file (the authority's certificate) is on the server at `C:\ProgramData\Ablago\tls\ablago.cer`.
- **Windows:** double-click › **Install Certificate** › *Local Machine* › *Place all certificates in the following store* › **Trusted Root Certification Authorities**. In a domain this also works via Group Policy.
- **macOS:** double-click opens Keychain Access; choose **Always Trust** for the certificate.
- **iPhone, iPad, Android:** send the file to the device, install it as a profile or CA certificate and (iOS) turn it on under *General › About › Certificate Trust Settings*.

The server certificate is valid for a little over two years. To renew it, delete `ablago.pfx` and run the setup again; the devices keep trusting it because the authority stays.

To use your own certificate (e.g. from your company CA), put it as `ablago.pfx` with its password in `passwort.txt` into the same folder and restart the service.

## Updates

An update is the installer of the new version. Choose **As a server for several people on the network** again (without a window: `/ALLUSERS /VERYSILENT`). It stops the service, puts the new version next to the old one and starts the service again; your settings stay. Before the first start of the new version Ablago backs up the bundled database (in `C:\ProgramData\Ablago\updates`) and migrates it itself when PostgreSQL gets a new major version (`pg_upgrade`). If the new version does not start, the service keeps running with the previous one and reports this in the Event Viewer.

You back up and upgrade your own database yourself; Ablago creates its encrypted backups on schedule as always.

!!! note "Used Ablago-Server-Setup before?"
    There used to be a separate file for the server. The shared setup updates that installation; data and settings stay. Your own scripts need the new file name and `/ALLUSERS`.

## Operation

| What | Where |
|---|---|
| Program | `C:\Program Files\Ablago Server` |
| Documents, database, backups, logs | `C:\ProgramData\Ablago` (service and administrators only) |
| Settings (port, database) | `C:\ProgramData\Ablago\server.json` – changes apply after restarting the service |
| Service log | `C:\ProgramData\Ablago\protokolle\dienst.log` |

Start and stop the service under **Services** (`services.msc`) or in PowerShell with `Restart-Service Ablago`. When it stops, Ablago and PostgreSQL shut down cleanly. If it crashes, Windows restarts it after one minute.

## Uninstall

Under **Settings › Apps › Installed apps › Ablago Server › Uninstall**: service, firewall rule and program are removed. Ablago asks whether your data should be deleted too – the default is *No*. Silently: `unins000.exe /VERYSILENT` in the program folder, with `/DATENLOESCHEN` the data as well.
