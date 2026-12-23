# Settings for users

**Workbench → Settings → Users** sets in one place what applies to **all** users. You manage individual people and their roles under **Users and security → [Users](benutzer.md)**.

The page has four sections: [What users may do themselves](#benutzer-duerfen), [Profile](#profil), [Tasks without a recipient](#aufgaben-ohne-empfanger) and [How you sign in](#schutzart). Whoever only manages individual areas sees the sections their [management permission](verwalten.md) already covered: *User profiles* the section "Profile", *Users* the others.

## What users may do themselves { #benutzer-duerfen }

The switch **Users may export their own data** switches *Export my data* under **My account → Account** on or off for all users. It is off by default. What the own export contains and what users see while it is off is described under [Export my data](export.md#meine-daten-exportieren). The setting applies to everyone, also in a purely private household.

## Profile { #profil }

This sets what users show on their account and may change themselves. For now this is the **profile picture**.

### Profile pictures { #profilbilder }

The profile picture is a small circle at the top right in the user menu. Without a picture the circle shows the person's **initials** on a colour that follows from their account. While acting for someone, you see the picture of the person you act for.

- **Use profile pictures** – on by default. Off: initials everywhere; stored pictures are not shown and not taken from the sign-in service. When you switch it off, the Workbench asks whether the stored pictures should be **deleted**. If you keep them, they come back when you switch it on again.
- **Users may change their picture themselves** – on by default. Off: only the administration or the sign-in service sets the picture; under *My account* users only see where it comes from.

A picture is not a document: it has no versions and goes neither into the bin nor into the library. Replacing it replaces the old one, removing it deletes it for good. Users crop their picture in the browser under **My account → Account → Profile picture**; Ablago stores it as a small PNG (256 × 256 pixels). JPEG, PNG and WebP up to 512 KB are allowed; Ablago refuses SVG and other formats. Ablago removes metadata such as EXIF and location before storing.

### Remove a person's picture { #bild-entfernen }

Under **Workbench → [Users](benutzer.md)** a person with a picture shows it at the top together with its origin (set by the user, from the sign-in service, by the administration) and **Remove profile picture**. A picture from the sign-in service comes back at the next sign-in; it is only gone for good if you switch profile pictures off or it is removed at the provider.

### Picture from the sign-in service { #anbieter }

When users sign in via a [provider (OpenID Connect)](anmeldeschutz.md#anmeldung-uber-einen-anbieter-openid-connect), Ablago takes a picture from there at every sign-in: the `picture` field (an `https` address), with **Microsoft Entra ID** the photo from Microsoft Graph (the application at the provider needs the usual *User.Read* permission for this). Ablago downloads the picture and stores it itself; the browser never loads anything from the provider. Ablago does not take pictures over 1024 × 1024 pixels or 512 KB. The provider does not overwrite a picture set by the administration – a picture set by the user only while users may not change their picture themselves. At the provider settings you can also choose that Ablago fetches no pictures at all, or that its users always keep the picture from there. In your own network, Ablago only fetches pictures from the provider itself.

### Data protection { #datenschutz }

The [information for a user](datenschutz.md#auskunft-an-einen-benutzer) contains the profile picture as a file. When a user is deleted, their picture is gone too. The [full export](export.md) contains no profile pictures; the [backup](sicherung.md) does.

## Tasks without a recipient {#aufgaben-ohne-empfanger}

Some tasks have no single recipient: tasks without a recipient, post without **To** and deadlines without anyone responsible. In [Administration mode](verwalten.md#der-verwaltungsmodus) everyone who manages sees them. Because you don't work in administration mode in everyday life, **one person** gets them in addition – it may well be you.

- Open **Workbench → Settings → Users**, section **Tasks without a recipient**.
- Choose a person as in a link field: type the name and choose it. All active users can be chosen. **Remove** and **Save** means: they are only seen in administration mode.
- The default is the **first person** – in a new installation the one who sets up Ablago ("Your account" in the setup assistant). Nobody gets management permissions through this. Once you have saved – even "nobody" –, Ablago no longer changes anything by itself.
- The chosen person sees the tasks under **To do** and in the numbers (also in the [counter endpoint](api.md)), can complete and pass them on. In administration mode they are still seen.
- If the person is absent or deactivated, their [Stand-in](benutzer.md#andern-deaktivieren-loschen) takes over as with every task. If they are deactivated, best choose someone else – the workbench points this out.

**Technical matters stay in the workbench:** backup failed, a package needs settings, an automation is paused, a mailbox needs a new sign-in, a task is with someone [without read permission](aufgaben.md#aufgaben-bei-personen-ohne-leserecht) and the like are in the [overview](uebersicht.md). So that nobody overlooks it:

- Ablago writes to the people who manage the matching area (with "Full administration": everything) an email **at most once a day** (from 7 a.m.) when something new has come up. What sends its own email immediately anyway – backup failed or too old, storage space, emergency access – doesn't come again as new in it. Without set-up [Email sending](installation.md#e-mail-und-adresse) there is no e-mail.
- Whoever manages the area sees, outside administration mode, the notice **"Something needs attention for administration."** at the top with the button **Administer Ablago**. The notice never says what it is and disappears as soon as nothing is open any more.

## How you sign in { #schutzart }

In the section **How you sign in**, whoever has "Full administration" decides how strictly Ablago asks when signing in. Under **My account → Account → Sign-in** everyone only sees what applies, with a link here. It applies to all accounts and in every variant (Docker, NAS, Linux, Windows). During setup you choose it in the step [Your account](installation.md#dein-konto).

| Protection | Sign-in page | Before administering |
|---|---|---|
| **With email address and password** | email address and password | sign in again, fresh sign-in before sensitive actions ([administration mode](verwalten.md#der-verwaltungsmodus)) |
| **Password only** | one account: just the password field; several: tiles with names, then the password | no second sign-in |
| **Password turned off** | none – Ablago opens directly | no second sign-in |

- **Password only** needs no email address. Accounts without one get an undeliverable address (`…@konto.invalid`) that the interface never shows; Ablago then shows invitation links to pass on. An optional **password hint** appears only after a wrong password; Ablago does not accept a hint that contains the password. The tiles show the account names to anyone on the network.
- **With email address and password** only works if every account has an email address. For installations reachable from the internet it is the better choice. Existing installations keep it after the update.
- **Turning off the password** only works while there is exactly one account, and only after a warning: anyone on the network who opens Ablago sees the documents without a password – including TVs, cameras or guests' phones. The password stays stored. While it is off, a notice stays in the workbench overview and at the top of the system status. A second account (also via emergency access or a provider) turns the password back on by itself. Setup never offers "without password".
- In every mode the [blocks](anmeldeschutz.md#zwei-sperren) after failed attempts, passkeys, two-factor sign-in and the confirmations before big steps stay. Coming from **With email address and password**, loosening it requires a fresh sign-in: switching to "Password only" asks for your password once, after that Ablago no longer asks before administering. Every change is in the [log](verwalten.md#protokoll).
- In the [setup file](einrichtungsdatei.md) the field is `konto.schutzart` (`passwort` or `voll`), the hint `konto.hinweis`.
