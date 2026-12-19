# Checking and showing e-invoices {#e-rechnung-prufen-und-anzeigen}

Ablago **recognises** e-invoices (XRechnung, ZUGFeRD/Factur-X) by itself and takes the invoice number, date, due date, amounts and the issuer from them when assigning ([Fill in from document](https://help.ablago.app/benutzer/aktuell/en/mappen/)). It can **check** them and **show them readable** with an **add-on service**: a small container next to Ablago with the official tools of KoSIT (the German Coordination Office for IT Standards) – the validator with the checking rules for XRechnung and the visualisation.

After that, every e-invoice says whether it is valid ("Valid e-invoice", "E-invoice with 2 errors"), and **Show readable** opens it as a clear page. An XRechnung as `.xml` is shown readable straight away instead of "cannot be displayed". The original stays the archived document.

Without the service, everything stays as before. Java does not go into Ablago's image.

## What you need

- Docker with Compose on the device Ablago runs on.
- Internet for the **first start**: the service builds on your device and downloads the tools (about 40 MB) in fixed versions, each with a checksum. After that it needs **no internet**.
- About **500 MB of memory** (the example limits the container to 1 GB).

## Setting up step by step { #einrichtung }

### 1. Start the add-on service

1. Create a folder, e.g. `/volume1/docker/dms-erechnung/`, and put the files from the example [`deploy/beispiele/e-rechnung/`](https://github.com/motom001/dms/tree/main/deploy/beispiele/e-rechnung) into it: `docker-compose.yml`, `Dockerfile`, `ERechnungDienst.java` (and `dms-anbinden.yml` for step 2).
2. Start the project – on the command line in the folder with `docker compose up -d --build`, in the NAS interface as a new project (name e.g. `dms-erechnung`). The first start takes a few minutes.
3. The service is ready when Docker shows it as **healthy** (`docker compose ps`).

The project creates the Docker network **`dms-erechnung`**. It is `internal`: the service does not reach the internet and has **no port to the outside**. It has no sign-in – so only what is in the same network reaches it.

### 2. Put Ablago into the network `dms-erechnung`

In **Ablago's** Compose file, add the networks to the service `app` (called `dms` in `dms-komplett`) and the `networks:` block at the end – or add [`dms-anbinden.yml`](https://github.com/motom001/dms/blob/main/deploy/beispiele/e-rechnung/dms-anbinden.yml) with `-f`:

```yaml
services:
  app:
    networks:
      - default
      - dms-erechnung

networks:
  dms-erechnung:
    external: true
```

Then restart Ablago. Start the add-on service first: it creates the network.

### 3. Enter it in Ablago

*Workbench → Packages → Included with Ablago → Read e-invoice*, section **Check and show readable (add-on service)**: enter the address `http://e-rechnung:8080`, **Test connection** (shows the version of the checking rules), **Save**. An empty field switches the service off again.

## What is checked { #was-geprueft-wird }

- **XRechnung** in UBL and CII (also Extension and CVD) against KoSIT's rules.
- **EN 16931** without the XRechnung rules, e.g. ZUGFeRD/Factur-X in the EN 16931 profile (COMFORT) or UBL according to EN 16931.
- For other profiles (ZUGFeRD BASIC, EXTENDED, MINIMUM) the tools have no rules. Ablago then says "there are no checking rules for this format"; the readable view is still there.

Ablago remembers the result for one day per file; it does not go into the database or the backup.

## What goes to the service

Only the XML of the e-invoice – from an `.xml` file or unpacked from the PDF – when someone opens the e-invoice who may read it. The service stores nothing. The readable view is KoSIT's HTML; Ablago removes the scripts and shows it in a sandbox that loads nothing and runs nothing.

## Updating

KoSIT usually brings new checking rules twice a year. Versions and checksums are at the top of the example's `Dockerfile`; with a new state of the example you rebuild: `docker compose up -d --build`. The Ablago project checks the example every month in its CI.

## If it does not work { #fehlersuche }

- **"The e-invoice add-on service cannot be reached":** is the container running (`docker compose ps`)? Is Ablago in the network `dms-erechnung` (step 2), and was it restarted afterwards?
- **"No e-invoice add-on service answers at this address":** the address points to another service. The right one is `http://e-rechnung:8080`.
- **The build stops with "Prüfsumme falsch" (wrong checksum):** a downloaded file does not match the fixed version. Take the current state of the example.
