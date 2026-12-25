# Windows without Docker

!!! info "Tested: automatically with every change"
    GitHub's machines test the installer on **Windows** (windows-latest): silent install, start Ablago and sign in, update from the previous version including a new PostgreSQL version, rollback when an update does not start, uninstall with and without data. There is no report from a specific PC yet, see [Tested platforms](plattformen.md).

On a PC with **Windows 10 (1809 or later) or Windows 11** you install Ablago like any other program – without Docker, without admin rights and only for your Windows user. Ablago then runs in the background, shows an icon in the taskbar and opens in the browser. It brings its own database (PostgreSQL).

**You need:** a PC with Intel/AMD (64-bit), 4 GB of memory, about 1 GB for Ablago, plus space for your documents and backups.

!!! tip "Just for you or for everyone?"
    This page describes Ablago on a PC you work at yourself. If Ablago should run around the clock for several devices on your home network, [Windows server without Docker](windows-server.md) (the same setup, Ablago runs as a service with HTTPS) or a [server with Docker](windows.md) is the better way.

## 1. Download the installer

Download `Ablago-Setup-<version>.exe` from the [latest release](https://github.com/motom001/dms/releases/latest) and run it. The setup first asks how you want to use Ablago: choose **Just for me on this PC**. After that it only asks whether Ablago should start when you sign in and whether you want a desktop shortcut.

!!! note "Windows warning (SmartScreen)"
    As long as the installer is not signed yet, Windows shows "Windows protected your PC". Click **More info → Run anyway** to continue. To be sure, compare the checksum with the file `Ablago-Setup-<version>.exe.sha256` from the same release first: in PowerShell `Get-FileHash .\Ablago-Setup-<version>.exe`.

## 2. Open Ablago

Right after the installation your browser opens. A page shows what Ablago is doing; the first start takes a few minutes. It then continues by itself: you are signed in, no password needed, and the setup assistant takes you through eight steps such as language, name of your library, usage and packages.

Later you open Ablago from the **Start menu**, the desktop icon or by double-clicking the **icon in the taskbar**. If it is not running yet, you first see how far the start has got. If Ablago starts when you sign in to Windows, the browser stays closed until you open it. Right-click the icon to open Ablago, start a backup or quit (the menu is in German for now: **Ablago öffnen**, **Sicherung jetzt**, **Beenden**).

Who can reach Ablago from this PC is set under **Workbench › Operation › Access on this PC**: the default is *only my Windows user*. For other users of this PC or for phones and tablets on your home network choose another level there; your account needs a password for that. If the Windows firewall asks, allow Ablago for *private networks*. With *Open on the network* you can also connect the [iPhone app](https://github.com/motom001/dms-clients/blob/main/ios/README.en.md): the QR code under **My account › My devices** then holds the address of the PC in your home network. The PC has to be running.

## Updates

Ablago looks for a new stable version at start and daily after that, downloads it and installs it silently in the background – Ablago keeps running. The icon reports "Update ready"; the new version applies from the next start (right-click › **Neu starten mit Version …** or the next time you sign in).

- Before a new version starts for the first time, Ablago backs up the database (in `%LOCALAPPDATA%\Ablago\updates`, the last three are kept).
- If the new version brings a new major version of PostgreSQL, Ablago migrates the database itself (`pg_upgrade`); the previous state is kept until the next update.
- If the new version does not start, Ablago goes back to the previous one on its own, with the database as it was before the update, and does not offer that version again.

## Where your data is

| What | Folder |
|---|---|
| Program | `%LOCALAPPDATA%\Programs\Ablago` |
| Documents, database, backups, logs | `%LOCALAPPDATA%\Ablago` |

Only your Windows user can read the data folder. Copy the backups (folder `ablago\sicherung` in it) to another place regularly, e.g. a USB drive or OneDrive – they are encrypted. If the drive is not encrypted with **BitLocker**, Ablago points this out once.

## Uninstall

Under **Settings › Apps › Installed apps › Ablago › Uninstall**. Ablago asks whether your documents and data should be deleted as well – the default is *No*, so you can reinstall Ablago later and everything is back.
