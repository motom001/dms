# Connecting Ablago to home automation {#ablago-in-die-hausautomatisierung-einbinden}

A lamp in the hallway that lights up when new post has arrived. A notification on your phone when a deadline is coming up. The number of open tasks on the wall tablet. For this you connect Ablago to your **home automation** – without anyone having to open Ablago.

The home automation only gets **numbers**: how much new post, how much is under *To do*, how much is **due within 7 days** and how much is overdue. It never sees titles, senders, names or documents.

## What's available {#was-es-gibt}

| System | Status |
| --- | --- |
| **Homey Pro** | App **Ablago** – values on the device and Flow cards such as "New post arrived" and "Deadline becomes due". Guide in the [README of the Homey app](https://github.com/motom001/dms-clients/blob/main/homey/README.md). |
| **Home Assistant** | Integration **Ablago** – the numbers as sensors. Instructions in the [integration's README](https://github.com/motom001/dms-clients-homeassistant/blob/main/README.md). |
| Others (Node-RED, ioBroker, your own scripts) | via the [counter interface](https://help.ablago.app/admin/aktuell/en/api/#zaehler) with the same key |

??? info "More"
    The apps and integrations are in the repository [motom001/dms-clients](https://github.com/motom001/dms-clients). You don't need any of them – Ablago can be used entirely in the browser.

    !!! note "Only on the home network"
        The home automation queries your Ablago directly on the home network. That's why it works with **Homey Pro**, not with Homey Cloud: a service on the internet can't reach Ablago on your home network.

## Create a "counters only" key {#schlussel-nur-zahler-anlegen}

The home automation signs in with an **API key**. Use the level **counters only** for it:

1. Sign in as the person whose numbers should be shown – the numbers always apply to the key's user and within their permissions.
2. Open **My account → [My devices](profil.md#meine-geraete)** (click your name at the top right), then **Connect a new device** and **Home: Homey** or **Home: Home Assistant**. With **Create key** Ablago creates a **numbers only** key right away. For other systems you create it yourself under **My account → Connections → API keys**, e.g. "ioBroker".
3. If you choose it yourself, pick the level **numbers only** under **Permissions**.
4. Copy the key straight away (it begins with `dms_`) – it is only shown in full now – and enter it in the home automation together with the address of your Ablago (e.g. `https://dms.home.arpa`).

??? info "More"
    Why *counters only*: this key **only retrieves the numbers**; Ablago rejects everything else, including the [network drive](laufwerk.md). If it is lost – for instance with a backup of the home automation –, someone learns at most how much post and how many tasks you have.

    ??? tip "For several people"
        If the family should see Lena's and Jonas's numbers separately, each person creates their own *counters only* key. How the individual app handles that is described in its README.

    If you no longer need the key, delete it under **My account → Connections → API keys**; the home automation then reports "key invalid".

## How quickly the home automation notices something new {#wie-schnell-die-hausautomatisierung-neues-bemerkt}

The apps query Ablago at a fixed interval (which one is in the app's README). If nothing has changed, Ablago only answers "nothing new" – that costs practically nothing. So the home automation notices new post at the latest after one query interval.

## Querying and reporting { #abfragen-und-melden }

Ablago keeps the two directions apart:

- **Querying via the interface:** the home automation fetches the numbers itself – with the *counters only* key (see above). This is how the Homey app, Node-RED, ioBroker and your own scripts work.
- **Reporting via automations:** if Ablago should report something to the outside on its own – such as a push message as soon as new post arrives –, whoever administers Ablago sets this up under **Workbench → Automations**, with the Then card **"Call URL"** to an approved destination (for example a Home Assistant webhook on the home network). How this works is described in whoever administers Ablago manual under [Reporting to the outside](https://help.ablago.app/admin/aktuell/en/automatisierungen/#nach-aussen).

Technical details of the interface are in the [Administrator manual](https://help.ablago.app/admin/aktuell/en/api/#zaehler).

## Ablago · System: updates, backup and warnings { #ablago-system }

If you manage Ablago, you can also set up the device **Ablago · System** in Home Assistant. It shows:

- under **Settings → Updates** when there is a new version of Ablago or a package – only as a notice with a link to what's new; installing happens in Ablago;
- whether the **backup** is fine and when it last succeeded;
- how many **warnings** the Workbench overview currently shows, red and yellow separately.

??? info "More"
    With it, Home Assistant can for example notify your phone when the backup has failed.

    You need a separate key of the level **System status** for this. You create it as above under **My account → Connections → API keys**. The level is only available if you manage something in the Workbench, and Ablago asks for your password once more. The key only sees the areas you currently manage: someone who only manages packages sees no backup. If you no longer manage anything, Ablago deletes the key. If it gets lost, someone learns which versions are installed and whether there are warnings – no content, no names, no error texts.

    Home Assistant itself checks GitHub and the package catalogue for a new version, at most once a day. Ablago itself makes no connection to the internet for this. Details are in the [Administrator manual](https://help.ablago.app/admin/aktuell/en/api/#betriebszustand).
