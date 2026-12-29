# Sign-in protection {#anmeldeschutz}

After too many wrong passwords, Ablago blocks sign-in. Under **Workbench → Settings → Sign-in protection** you set when and for how long. The key for passwords and backups is under **Users and security → [Encryption](verschluesselung.md)**.

--8<-- "ausgeblendet-organisation.md"

<span id="schutzart"></span>How strictly Ablago asks when signing in – with email address and password, password only or without – is set under **Workbench → Settings → Users** (see [How you sign in](benutzerprofile.md#schutzart)).

## Two blocks {#zwei-sperren}

| Block | Default | What for |
| --- | --- | --- |
| **Per email address and IP** | 5 failed attempts → 1 minute | someone mistypes or tries out passwords for one account |
| **Per IP address**, across all email addresses | 30 failed attempts → 60 minutes | someone tries out many accounts from one address |
| **Per account**, across all IP addresses (fixed) | 30 failed attempts in 60 minutes → until the end of the hour | someone tries out passwords for one account from many addresses |

For **IPv6**, Ablago counts per /64 network, not per single address: a connection usually gets a whole /64 and could otherwise use a new address for every attempt. The list of locked sign-ins then shows the network, e.g. `2001:db8:1:2::/64`.

The **per-account block** is a brake: once reached, Ablago accepts no password for this account until the end of the hour, from any address (except the [exceptions](#ausnahmen)). Other accounts, API keys and the [drive](webdav.md) with an API key are not affected. It applies to every email address, including ones that do not exist – so the answer reveals nothing. Since this also lets a stranger slow down an account for an hour, it is worth entering your own home network as an exception.

The block duration per IP may also be **0**: then the address stays blocked until someone who manages sign-in protection releases it. Failed attempts per IP count within the block duration (with "permanent", within one hour).

Failed attempts and blocks are stored in the database: they survive a restart and apply to all Ablago processes on the same database. A restore from a backup brings no blocks with it. Every block and every unblocking is in the [log](fehlersuche.md#protokoll).

## Email to everyone who administers Ablago { #mail-an-die-administratoren }

If Ablago can be reached from the internet, strangers constantly try out passwords. That is normal, and the blocks happen automatically. So by default Ablago sends **no email** when it blocks. What is blocked you can see at any time under **Workbench → Sign-in protection → [Locked sign-ins](#gesperrte-adressen)** and in the log.

If you want to know anyway, switch on one or both automations under **Workbench → Build the Library → [Automations](automatisierungen.md#benachrichtigungen)** (the package **Notifications** brings them switched off; after the update they are set as the earlier ticks here were):

| Automation | What comes |
| --- | --- |
| **Sign-in protection summary** (schedule daily 0:00 → *Report sign-in protection: summary*) | At most one email a day, shortly after midnight, about the previous day's blocks: how many IP addresses and user accounts were blocked, plus the five addresses with the most failed attempts. If Ablago was off, the report comes at the next start and combines the missed days. On days without a block nothing comes. |
| **Report account block immediately** (*User account blocked* → *Report sign-in protection: account block*) | An email as soon as too many wrong passwords or codes came for an existing account. That is rarer and more important than a blocked IP: perhaps someone has the password of this account in their sights. At most one email a day per account; failed attempts with unknown addresses trigger no e-mail. |

The emails go to all active people with the management permission for *Sign-in protection* (or "Full administration") and an email address, and need a set-up [Email sending](installation.md#e-mail-und-adresse).

## Locked sign-ins {#gesperrte-adressen}

At the very bottom of the page, the section **Locked sign-ins** shows every block that applies right now – from all three [blocks](#zwei-sperren), with many in a list of fixed height that you scroll. Each entry shows:

| Detail | Meaning |
| --- | --- |
| **Kind** | *Account* (per account across all addresses), *Email address and IP* or *IP address* |
| **Who** | the email address, the address or /64 network, or both; if the email address belongs to a person, their name leads to them under **Workbench → Users** |
| **Reason** | the number of failed attempts |
| **Since, until** | start and end of the block, for a permanent IP block "until unlocked" |

**Unlock** lifts the block immediately. For an account, its blocks per email address and IP go as well. Only when none of the three blocks applies does it say "No sign-in is locked right now." At the top of the page is your own address as Ablago sees it.

Ablago reads the list from the database: it is the same whichever process serves the page. It reloads every 30 seconds.

You also see a block of the account at the person under **Workbench → Users → person → Sign-in and security** in the block **Locked sign-in**, also with **Unlock**. Only people with the management permission for *Sign-in protection* (or "Full administration") see this block – the list names email addresses and addresses.

Showing and unlocking need the management permission for *Sign-in protection* in [management mode](verwalten.md#der-verwaltungsmodus). Every unlock is in the [log](fehlersuche.md#protokoll) with the person who unlocked, and in the *Access* evidence (`zugang.entsperrt`: kind, account, shortened address and who unlocked; an email address without an account does not appear there).

!!! warning "Behind a reverse proxy"
    For the block per IP to hit the right address, Ablago must believe the proxy's information. If the proxy sits on the same computer or in a private network, Ablago recognises this by itself (`ABLAGO_TRUST_PROXY` not set or `auto`). Check at the top of the page: if your address shows the proxy's address instead of your device's, Ablago sees the same address for all sign-ins and, in the worst case, locks everyone out. See [Behind a reverse proxy](#reverse-proxy).

## Exceptions {#ausnahmen}

Under **Never lock** are addresses or networks that are never blocked, e.g. your home network `192.168.0.0/16` or the company network, IPv6 such as `2001:db8:1::/48` too. Several separated by commas, at most 50. If Ablago runs behind a reverse proxy, the exceptions only apply to the devices behind it once you have [confirmed the proxy](#reverse-proxy).

## Locked out? {#ausgesperrt}

If you yourself are blocked and nobody else who manages can release you, the [command `dms`](konsole.md) in the container helps:

- `dms gesperrt` shows the blocked IP addresses,
- `dms entsperren <ip>` releases an address immediately.

Without access to the container, wait out the block duration or sign in from another device or network. If nobody with management permission can get in any more, the [emergency code from the emergency sheet](was-ist-passiert.md#notfallcode) or the [RESCUE file](notfall.md) helps.

If you can't get further because of [two-factor sign-in](#zwei-faktor-anmeldung) – phone and recovery codes gone –, `dms zweifaktor-zuruecksetzen <email>` removes it for your user; afterwards the password is enough again. If it is required and you haven't set it up yet, you can still switch off the requirement at any time under **Workbench → Sign-in protection** – also on the setup page after signing in.

## Emergency access {#notfallzugang}

Whoever has locked themselves out gets back in with the **emergency code** from the [emergency sheet](verschluesselung.md#notfallblatt) via Ablago's address with `/notfall` at the end and sets a new password for a person with management permission – step by step under [Back in with the emergency code](was-ist-passiert.md#notfallcode). Here it says on which emergency sheet the valid code is; **Go to emergency sheet** leads to [Encryption](verschluesselung.md#notfallblatt), where you download a new one. Every new emergency sheet brings a new code; the previous one then no longer applies.

- The page `/notfall` works wherever you can reach Ablago.
- Every wrong entry blocks input for 30 seconds – per address range (IPv4 individually, IPv6 per /64). Failed attempts also count towards sign-in protection above; many failed attempts are reported to everyone who administers Ablago bundled by email, at most once an hour.

## Behind a reverse proxy { #reverse-proxy }

If Ablago runs behind a reverse proxy, every request comes from the proxy. It reports the device behind it in `X-Forwarded-For`. Ablago should only believe that from a proxy you know. If your request comes through an address Ablago doesn't know yet, it asks under **Workbench → Sign-in protection** whether that is your reverse proxy:

- **This is my proxy** confirms it. From then on Ablago knows the devices behind it, and **Never lock** applies to them too. This needs a [fresh sign-in](verwalten.md#frische-anmeldung). **Remove** takes the confirmation back.
- If you don't know the address, don't confirm it. Everything keeps working; only the exceptions don't apply to these requests.
- With `ABLAGO_TRUST_PROXY` in the compose file you set the proxy in advance. Then Ablago doesn't ask. See [What the proxy tells Ablago](installation.md#was-der-proxy-dem-dms-mitteilt).

To confirm, open Ablago through the proxy, i.e. at the address the others use too. Only then does Ablago see it.

### The gateway of the Docker network { #gateway }

In some Docker setups Ablago doesn't see the device's address but that of the Docker gateway, e.g. `172.17.0.1`. This happens with the NAS's reverse proxy, with Docker's userland proxy (often with IPv6), with Docker Desktop and with rootless Docker. The [overview](uebersicht.md#meldungen) then asks "Is this your reverse proxy?" as long as such requests arrived in the last 24 hours. Until that is settled, Ablago counts the failed attempts of all devices behind it together: the [block per IP](#zwei-sperren) can then hit everyone. Signing in still works.

- **Your reverse proxy runs on the same computer** (e.g. the NAS's): confirm it with **This is my proxy**. Make sure that only the proxy uses port 8080 then, otherwise someone could go around the proxy and report another address.
- **You have no reverse proxy:** don't confirm anything. Switch off the userland proxy instead (`"userland-proxy": false` in `daemon.json`; for IPv6 also `"ipv6": true` and `"ip6tables": true`), or give the container an address of its own (Docker network of type `macvlan`). Ablago then sees the devices directly.

If `ABLAGO_TRUST_PROXY` holds a whole network that also covers the gateway (e.g. `172.16.0.0/12`), the Workbench points it out. It is better to enter only your proxy's address.

## Limit access to certain networks { #zugriff-begrenzen }

Ablago doesn't distinguish whether a request comes from your network or from the internet. Behind proxies and Docker networks this can't be recognised reliably. Whoever wants to limit access does so in front of Ablago:

- **Only in your own network:** don't set up port forwarding in the router. Ablago can't be reached from the internet then.
- **On the road too, but only for you:** use a VPN, e.g. WireGuard in the router or Tailscale. The devices are then as if in your own network.
- **From the internet, but only for certain addresses:** limit the addresses in the firewall or in the reverse proxy (`allow` and `deny` in nginx, an *Access List* in Nginx Proxy Manager).

A single page can be limited the same way. If emergency access should not be reachable from the internet, block the paths `/notfall` and `/api/notfall` at the proxy.

## Sign out after inactivity { #ruhezeit }

Anyone who does not use Ablago for 30 days has to sign in again. Under *Sign out after inactivity* you set this number, from 1 to 365 days.

- **One value for everyone:** it is the same for every account and every device, wherever they are.
- **It counts from the last use.** If you use Ablago regularly, you stay signed in, but for one year at most. An open tab alone doesn't count.
- **Works right away:** if you shorten the time, the sign-in ends on devices that have been unused for longer. To extend it, Ablago asks for your password again.
- **Not affected:** access with its own key, such as apps, the drive and automations.

If several people use the same computer, each of them signs out when they are done. Sign out a lost device right away instead of waiting ([Where you're signed in](https://help.ablago.app/benutzer/aktuell/en/profil/)).

## Two-factor sign-in {#zwei-faktor-anmeldung}

Every user can set up two-factor sign-in with an authenticator app under **My account → Security → Two-factor sign-in** (click your name at the top right) (TOTP, 6 digits, 30 seconds) and gets ten recovery codes with it. What this looks like for users is described in the [User manual](https://help.ablago.app/benutzer/aktuell/en/profil/#zwei-faktor-anmeldung).

Under **Workbench → Sign-in protection** in the block **Two-factor sign-in** you **require it per system role**: with the ticks **Require for everyone who may manage** and **Require for members**. The requirement takes effect **at the next sign-in**: whoever doesn't have it yet only sees the setup after signing in and only gets further afterwards. They can no longer switch it off themselves. Whoever is signed in right now keeps working and sees a notice at the top with the way to the setup.

If you require it for everyone who may manage and don't have it yourself yet, Ablago asks beforehand: **Set up now** takes you to **My account → Security → Two-factor sign-in**, **Require anyway** switches on the requirement – you then set it up at your next sign-in. The setting itself always stays reachable for people who administer Ablago: switching it off also works while the setup is still ahead of you; the setup page after signing in offers **Turn off the requirement for administrators** for this.

**A passkey fulfils the requirement as well** – but only a passkey for the maintained HTTPS address (see [Requiring them](#vorschreiben)); without it only the code app counts. Anyone required can add a [passkey](#passkeys) instead of the code app – it is then needed as a second step when signing in with a password, and the person cannot remove the last one themselves. With a passkey they may switch off the code app. The passkey requirement further down stays separate: it demands a passkey; the code app is not enough there.

Setting up and replacing the app require a [fresh sign-in](verwalten.md#frische-anmeldung); the person then gets an email. Wrong codes count like wrong passwords for [sign-in protection](#zwei-sperren). A link for resetting the password only replaces the password; Ablago still asks for the code.

**Lost your phone?** Under **Workbench → Users** it says for the user whether two-factor sign-in is set up; **Reset** removes it. Afterwards the password is enough again – if it is required, the user sets it up anew at the next sign-in. Every setup, reset and every sign-in with a recovery code is in the [log](fehlersuche.md#protokoll).

The secret is stored in the database encrypted with [Ablago's key](verschluesselung.md) and is thus part of the backup; a key change re-encrypts it too. Ablago only stores recovery codes as a checksum.

!!! warning "Time"
    The codes depend on the time. If the server's clock is off by more than about 30 seconds, they don't fit. Let the server set the time via NTP.

!!! tip "Locked yourself out?"
    If you have lost your phone and codes, `dms zweifaktor-zuruecksetzen <email>` in the container removes your two-factor sign-in (see [command `dms`](konsole.md)). If you can't get to the container, [emergency access](notfall.md) helps.

## Passkeys {#passkeys}

With a **passkey** (WebAuthn) someone signs in without a password: phone, computer or security key ask for fingerprint, face or PIN. **Windows Hello** on a Windows PC is such a passkey; the interface therefore calls passkeys "Windows Hello, Face ID or fingerprint". Each passkey only works for the address of Ablago it was created under – a fake sign-in page cannot use it (protection against phishing). Everyone creates, names and removes their own passkeys under **My account → Security → Passkeys**; several per person are possible. What this looks like is described in the [User manual](https://help.ablago.app/benutzer/aktuell/en/profil/#passkeys).

A passkey is good for three ways:

- **A way of its own:** **Sign in with a passkey** on the sign-in page, without email address and password. A passkey always requires confirmation on the device (PIN or biometrics) and therefore counts as a sign-in with all factors.
- **Second factor:** anyone who has set up two-factor sign-in can use the passkey instead of the code after the password. Code and recovery codes keep working.
- **Signing in again:** in [administration mode](verwalten.md) and before sensitive actions, instead of password and code – also for people who otherwise only sign in via a [provider](#anmeldung-uber-einen-anbieter-openid-connect). Likewise for **passwords for documents** in My account (with its own challenge, which is not valid for administration mode).
- **Two-factor requirement:** a passkey fulfils it as well (see [above](#zwei-faktor-anmeldung)).

### Only over HTTPS {#nur-uber-https}

Passkeys only work when Ablago can be reached over **HTTPS** with a name (e.g. `https://ablago.example.org`, not via an IP address); for trying out also on `http://localhost`. Ablago uses [Ablago's address](installation.md#e-mail-und-adresse) from **Workbench → Email and address** for this; if none is maintained there, the address the page was just called under. Without HTTPS, the button is replaced by the notice "Passkeys work as soon as Ablago can be reached over HTTPS", and the setup assistant offers no passkey at the end. How to run Ablago behind a proxy with a certificate is described under [HTTPS and certificates](installation.md#https-und-zertifikate).

**Address changed?** If Ablago gets a different name, existing passkeys no longer fit – that is intended, because exactly this protects against fake sites. The Workbench points this out when you change the address. Everyone then signs in with their password; in **My account → Security → Passkeys** each old passkey shows which address it was for, and they add a new one.

### Requiring them {#vorschreiben}

In the block **Passkeys** you require them per system role, like two-factor sign-in: **Require for everyone who may administer** and **Require for everyone else**. The requirement takes effect **at the next sign-in**: whoever has no passkey then first adds one and only continues afterwards; whoever is signed in right now keeps working and sees a notice at the top. With the requirement, the passkey is needed as a **second step** when signing in with a password (with a code app the code works too), and nobody can remove their last passkey themselves. The code app alone does not fulfil this requirement. **Only with a maintained HTTPS address:** switching it on only works once an address starting with `https://` is entered under **Workbench → Email and address**. Ablago always decides about the requirement by this address, never by the one someone happens to use to open the page – otherwise one could get in without a passkey via the IP address or a second name (such as the NAS's proxy). Via such addresses Ablago still asks for the passkey for the maintained address after the password (which does not work there) or reports "Please sign in via https://…". If you remove the address while the requirement is on, it **keeps** applying: those affected can only reach My account; the Workbench warns. People who administer Ablago can always switch it off, also on the page after signing in. If nobody can get in any more: `dms api PUT /api/werkbank/passkeys '{"admin":false,"mitglied":false}'` in the container (see [command `dms`](konsole.md)).

!!! warning "Without a code app there is no fallback"
    Without the requirement, the password alone stays a fallback when the device is missing. With the requirement and without a code app, someone who loses their only passkey needs your help. So recommend a second passkey (e.g. a security key) or additionally two-factor sign-in with recovery codes.

### Lost device, log, backup {#gerat-verloren-protokoll-sicherung}

- **Reset:** under **Workbench → Users** the person shows how many passkeys they have; **Reset** in the block **Passkeys** removes all of them – like resetting two-factor sign-in, a [sensitive action](verwalten.md#frische-anmeldung). In the container, `dms passkeys-zuruecksetzen <email>` does the same (see [command `dms`](konsole.md)), and [emergency access](notfall.md) removes them together with two-factor sign-in.
- **Sign-in protection:** failed attempts with a passkey count like wrong passwords for the [blocks](#zwei-sperren) per account and per IP address. Every challenge is valid for five minutes and only once. For signing in without an email address Ablago issues at most 20 per IP address (for IPv6 per /64 network) in five minutes; whoever floods only gets "too many requests" themselves.
- **Copied passkeys:** if a passkey reports a counter that does not increase, Ablago refuses and writes *Passkey abgelehnt: Zähler nicht gestiegen – womöglich kopiert* to the [log](fehlersuche.md#protokoll). Adding, renaming, removing and every sign-in are logged there with account and passkey name – never keys or identifiers.
- **Storage:** for each passkey Ablago only stores the **public key**, name, counter and times. That is nothing secret: whoever reads the database cannot sign in with it. Passkeys are part of the [backup](sicherung.md) and come back when restoring – at the same address they keep working. The [full export](export.md) only contains name and times per person, the setup file nothing of it.

## Sign-in via a provider (OpenID Connect) {#anmeldung-uber-einen-anbieter-openid-connect}

Instead of with a password, users sign in with the account of an identity provider – such as **Microsoft Entra ID** (Microsoft 365), **Google Workspace**, **Keycloak**, **Authentik** or **Authelia**. A button such as **Sign in with company account** then appears on the sign-in page. The provider sees every sign-in (who, when) – it doesn't see your documents.

### At the provider {#beim-anbieter}

Create an application (client) of type *Web* at the provider:

- **Redirect URI**: it is shown in the workbench, e.g. `https://dms.example.org/api/konto/anbieter/rueckkehr`. It follows from [Ablago's address](installation.md); enter that first.
- **Post-logout redirect URI**: Ablago's address with `/` at the end.
- **Scopes:** `openid`, `email`, `profile`.
- Note down **client ID** and **client secret**.

| Provider | Provider address (issuer) |
| --- | --- |
| Microsoft Entra ID | `https://login.microsoftonline.com/<Tenant-ID>/v2.0` |
| Google | `https://accounts.google.com` |
| Keycloak | `https://<server>/realms/<realm>` |
| Authentik | `https://<server>/application/o/<application>/` |
| Authelia | `https://<server>` |

### In Ablago {#im-dms}

Under **Workbench → Sign-in protection → Sign-in via a provider** you enter:

- **Provider address** (issuer),
- **Client ID**,
- **Client secret** – leave empty for public clients that have no secret. If one is already saved, an empty field leaves it unchanged; **Delete secret** removes it,
- **Button label** on the sign-in page.

Then click **Check connection**. Afterwards turn on the switch **Sign-in with this provider** and save. The client secret is stored in the database encrypted with [Ablago's key](verschluesselung.md).

- **Matching:** via the fixed ID the provider gives each person – not via the email address. If the address changes at the provider, it stays the same user. How Ablago recognises a person the first time is explained under [Origin and linking](#herkunft).
- **Create unknown addresses as new users:** if the address doesn't exist in Ablago, a user is created – with "Full administration" or without management permission, depending on **Manage new users**. If the switch is off, Ablago refuses.
- **Use profile pictures from the provider** – on by default: Ablago takes the provider's picture at every sign-in (`picture`, with Entra ID from Microsoft Graph) and stores it itself, as long as "Use profile pictures" is on under [Settings → Users](benutzerprofile.md#anbieter). Off: Ablago doesn't fetch pictures, and pictures already taken over are removed at the next sign-in.
- **Users may still change their profile picture themselves** – on by default. Off: anyone who signs in with the provider always keeps the picture from there. Local users are not affected.
- **Group for "Full administration":** if it is set, "Full administration" follows the group at every sign-in: whoever is in the group gets it, whoever no longer belongs loses it. The last person with "Full administration" keeps it. A selection of individual areas stays untouched (see [Who may manage Ablago?](verwalten.md)).
- **Password sign-in only for people who may manage:** everyone else only signs in via the provider. Whoever may manage keeps their password as emergency access in case the provider can't be reached.
- **On signing out, also sign out at the provider:** whoever signed in via the provider is also signed out there on signing out (if the provider offers this).
- A set-up [two-factor sign-in](#zwei-faktor-anmeldung) in Ablago also applies here. If the provider already requires a second factor, don't additionally require it in Ablago for these roles.

Every sign-in, refusal and created user is in the [log](fehlersuche.md#protokoll). If a sign-in fails, the sign-in page shows the reason as a fixed sentence from Ablago (e.g. “The sign-in provider cannot be reached right now” or “There is no account in Ablago for this provider account”); the details, such as the provider’s message, are only in the log. The address only carries a short code, never text – so nobody can build a link that shows a foreign sentence on the real sign-in page.

### Origin and linking { #herkunft }

Local users and users from a provider exist side by side. Under **Workbench → Users**, the *Basic details* show the **origin**: *Local* or the name of the provider; the list names the provider too. When someone signs in with the provider for the first time:

| For this address, Ablago has … | What happens |
| --- | --- |
| no user | Ablago creates one if that is switched on – otherwise it refuses |
| a user **with a password** | Ablago asks once for this user's password (and the second factor, if set up). If it is correct, the user is linked |
| a user **without a password**, such as an open invitation | Ablago links it if the provider sends the email address. If only a sign-in name arrives (common with Entra ID), the administration allows it |

The password in Ablago stays valid after linking.

- **Allow linking without a password** (at the user under *Sign-in and security*) – if someone no longer knows their password or the provider doesn't supply an email address. It applies for 24 hours and to one sign-in only.
- **Remove link** – afterwards it is a local user, and all their sessions end. Needed, for example, if the account was created anew at the provider: it then has a different ID.

!!! warning "After the update"
    Until now, Ablago recognised people by their email address. Anyone with a password in Ablago therefore enters it once at the first sign-in with the provider. With Entra ID, Microsoft assigns different IDs per application: if you enter a different **client ID**, everyone has to link again.

!!! tip "In your own network"
    If the provider runs in the home network (e.g. Keycloak on the NAS), `http://` also works – but only for addresses in your own network. Ablago must be able to reach the provider itself.

    These count as your own network:

    - `localhost` and names without a dot (e.g. `http://keycloak:8080`),
    - private IP addresses: `10.x.x.x`, `172.16–31.x.x`, `192.168.x.x`, `127.x.x.x` as well as private and local IPv6 addresses (`::1`, `fc…`/`fd…`, `fe80…`),
    - names with the endings `.local`, `.lan`, `.internal` and `.home.arpa` – the official ending for home networks (e.g. `http://auth.home.arpa`).

    Only the real ending counts: `auth.home.arpa.example.org` is an address on the internet and needs `https://`. Other names such as `.fritz.box` or `.home` also need `https://` – or you give the provider a name under `.home.arpa` or take its IP address. The same applies to the endpoints for [mailboxes](postfaecher.md#anderer-anbieter) with "other provider".
