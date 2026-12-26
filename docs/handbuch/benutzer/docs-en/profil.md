# My account and settings {#mein-konto-und-einstellungen}

## The menu under your name {#das-menu-unter-deinem-namen}

A click on your name at the top right opens a menu:

![User menu](bilder/benutzermenue.png)

- At the top are your name, your email address and – if you may administer Ablago – "may administer Ablago" or "in administration mode".
- **My account** – your [profile](#profil) with all areas: account, security, appearance (design, font size, home page, highlighting changed folders, new items in the tab, column widths), notifications, [absence](#abwesenheit).
- **Administer Ablago** – only if you may administer: switches into [administration mode](#ablago-verwalten). In the mode, it says **End administration** here.
- While an absence is in effect, "You are absent" appears at the top of the menu – a click on it leads straight there –, and there is a dot next to your name.
- **Report** – error, missing package or wish, see [Report](#fehler-melden).
- **About Ablago** – see [About Ablago](#uber-das-dms).
- **Sign out**.

Every entry has a small icon in front, so you find it faster. Every path appears only once: the **manual**, the tips and **Discover Ablago** are in the [assistant](assistent.md) at the bottom right, the **network drive** is under *My account → Connections*.

*My account* opens as a large window over the library, which stays blurred underneath. On the left are the sections with their icons, in the middle the items of the chosen section, on the right the form. The **✕** at the top right and the Esc key close the window – you are back where you were in the library, for example after enlarging the font. The browser's back button goes one step back within the account and closes the window at the end. On a phone the window fills the whole screen. A link to a page of *My account* opens the window right at that place.

### About Ablago { #uber-das-dms }

The window **About Ablago** shows what Ablago is, which **version** is currently running and under which **licence** it is published: the Apache License 2.0 – Ablago is free software; you may use, change and pass it on free of charge. The link **Source code** leads to the source code of exactly this version on GitHub. There are also links to this manual, to "New in this version" and the release notes and – voluntarily – to the page "Who uses Ablago?", where you can tell how you use Ablago.

??? info "More"
    You can close the window with **Close**, with the Esc key or with a click next to it.

    ![About Ablago](bilder/ueber-dms.png){ loading=lazy }

## My account { #profil }

My account is laid out like the library and the workbench: you work from left to right. On the left you choose a section – Account, Security, Appearance, Notifications, Absence, My devices, Connections, My data and Report. In the middle you see its items, for example under *Security* password, passkeys and two-factor sign-in. On the right you make your settings. Absence, My devices, My data and Report have just one page, shown straight away on the right. On a smartphone this comes one step at a time: first the section, then the item. At the top you can always go back one step.

![My account](bilder/profil.png){ loading=lazy }

### Account {#konto}

- **Name** – this is how you appear under "created by" and "last changed by" – and as the title of your user folder.
- <span id="profilbild"></span>**Profile picture** – available when the administration has switched profile pictures on. Your picture appears as a small circle at the top right in front of your name; without a picture your initials appear there. With **Choose picture** you take a photo (JPEG, PNG or WebP), move it into place in the circle, enlarge it with **Size** (or with the arrow keys, + and −) and save. Ablago stores only the cut-out, small and without metadata such as the location. **Remove picture** deletes it for good. If you sign in via a sign-in service (e.g. Microsoft 365), the picture can come from there; it then says so. If the administration does not allow changes, you only see where your picture comes from.
- **Email address** – you sign in with it when you all sign in with email address and password. With "Password only" it is optional and only used for messages from Ablago. To change it you need your current password. If Ablago sends emails, the previous address gets a notice – so if someone else changed the address, you'll notice.
- <span id="anmeldung"></span>**Sign-in** – shows how you all sign in to Ablago. It applies to all accounts. Anyone with "Full administration" can change it in the workbench under **Settings → [Users](https://help.ablago.app/admin/aktuell/en/benutzerprofile/#schutzart)**; a link here leads there.
    - **Password only:** no user name. If there is only one account, the sign-in page shows just the password field; with several, each person taps the tile with their name and enters their password. Ablago does not ask for the password again before [administering](#ablago-verwalten). Confirmations before big steps such as deleting stay, and after several wrong passwords Ablago blocks signing in as usual.
    - **With email address and password:** like online services; you sign in again before administering. Every account needs an email address for this.
    - **Password hint:** With "Password only" you can store a hint under **Security → Password**. It appears only after someone has entered a wrong password – so write nothing that gives the password away. Ablago does not accept a hint that contains the password. If you change your password so that the hint contains it, Ablago deletes the hint.
    - **Turn off the password:** As long as there is only your account, the password can be turned off completely in the workbench under **Settings → Users**. Ablago warns you first: anyone on the network who opens Ablago can then see your documents without a password – including devices such as TVs, cameras or guests' phones. While the password is off, a notice stays in the workbench. **Turn the password back on** makes it apply again, optionally with a new one; Ablago then signs out your other devices. A password that already applies can only be changed under **Change password**, with the current one. If someone adds a second account, the password applies again by itself.
- <span id="sprache"></span>**Language** – in which language Ablago talks to you: interface, messages and emails to you. **Like the library** follows the language whoever administers Ablago has set for everyone. You can choose from the languages they have allowed. The page reloads after the change. For machine-translated languages there is a notice with a link to how you can contribute improvements. Dates and numbers follow the language.
- <span id="ubersetzung-anzeigen"></span>**Offer "Show translation"** – only exists if your library has a translation package. When the switch is on, you see the button [Show translation](mappen.md#inhalte-ubersetzen) on long texts, notes and full texts; when it is off, you don't. Below it you can read what translates and whether the text leaves your library's device for this.

### My permissions { #meine-rechte }

Under **Account → My permissions** it says what you may do per folder type: **create, read, edit, delete** and **see passwords** – each with "yes", "no" or "depends on the folder". "Depends on the folder" means: it depends on the individual folder, for example on whether you are responsible there or have a task on it. The permissions are set by whoever administers Ablago; more under [What you may see and change](mappen.md#was-du-sehen-und-andern-darfst).

![My permissions](bilder/meine-rechte.png){ loading=lazy }

### Security {#sicherheit}

- **Password** – enter your current password and the new one twice (at least 10 characters). After changing it, all other sign-ins are ended. If you have [API keys](#api-schluessel), Ablago then shows them and offers to delete them – otherwise programs with a key still get in. Keys that may read passwords are preselected.
- **Passkeys** – sign in without a password, with Windows Hello, Face ID, your fingerprint or device PIN; see [below](#passkeys).
- **Two-factor sign-in** – see [below](#zwei-faktor-anmeldung).
- <span id="wo-du-angemeldet-bist"></span>**Where you're signed in** – everywhere you are currently signed in, with browser, device and last activity; *this device* is marked. **Sign out** ends a single sign-in, **Sign out all others** all except this one – for instance if you have lost a phone. Both ask once more first. After **Sign out all others**, Ablago shows your API keys as after a new password and offers to delete them. Then it's best to change your password too.
- <span id="passwoerter-fuer-dokumente"></span>**Passwords for documents** – the passwords of protected PDFs that you stored with **Remember for further documents** when [unlocking](dokumente.md#passwortgeschuetzte-pdfs). For each password you see the name, the password hidden and when Ablago last used it. The eye shows it, **Change** lets you enter a new name or a new password, and **Delete** deletes it after a confirmation. Documents already unlocked stay unlocked.
    - **Showing and changing** the password only works after you have confirmed yourself again: with your Ablago password, with two-factor sign-in also with a code from the app, or with a [passkey](#passkeys) (**Confirm with a passkey**). The confirmation applies for five minutes to this area.
    - The passwords belong **only to you**: Ablago stores them in your account, encrypted with Ablago's key. Nobody else sees them in Ablago, not even whoever administers Ablago (not even in administration mode), and not in a stand-in arrangement either. They never come out via API keys or packages; they are missing from the full export and are only stored encrypted in the backup. To be honest: whoever has the server itself and Ablago's key in their hands could technically decrypt them – like any password field in a folder.
    - You can remember at most 20 passwords.
    - This is **not a password manager**: Ablago only uses these passwords to open protected documents that you file. For your accounts on websites and apps, please use a password manager.
- <span id="papierkorb"></span>**Bin** – **Empty when signing out** deletes your deleted folders permanently as soon as you sign out. When the switch is off, they stay in the [Bin](ablage.md#papierkorb) for as long as whoever administers Ablago has set.

!!! note "Signing in with your company account"
    If the sign-in page has a button like **Sign in with company account**, you sign in through it with the account of your company or your sign-in service. You then don't need your Ablago password; the provider manages password and sign-out. It sees when you sign in – it doesn't see your paperwork.

#### Passkeys {#passkeys}

With a **passkey** you sign in without a password: your phone or computer asks for Windows Hello, Face ID, your fingerprint or its PIN, and you are in. Windows Hello on a Windows PC is exactly such a passkey. A passkey belongs to exactly this address of Ablago – a fake site that merely looks like it cannot use it. That makes it better protection than any password.

??? info "More"
    **Add a passkey**

    1. Under **My account → Security → Passkeys**, tap **Add a passkey**.
    2. Give it a name you will recognise later – Ablago suggests the kind of device, e.g. "My iPhone".
    3. Tap **Continue** and confirm on the device (fingerprint, face or PIN). With a security key, plug it in and touch it.

    If you signed in more than ten minutes ago, Ablago first asks again for your password (and code) or an existing passkey. You get an email for every new passkey.

    You can have **several** passkeys, for example one on your phone, one on your laptop and a security key as a spare. Many phones and password managers also copy a passkey to your other devices; the list then says *on several devices*.

    **Sign in**

    On the sign-in page, tap **Sign in with a passkey** and confirm on the device – without email address and password. Password (and the code from the app, if set up) still work; they are your fallback when the device is not at hand.

    If you have set up [two-factor sign-in](#zwei-faktor-anmeldung), you can also **Confirm with a passkey** after the password instead of entering the code. If a passkey is required for your role, it is always needed after the password. Anyone who administers Ablago can also use the passkey instead of password and code to sign in again when [administering](#ablago-verwalten) and before sensitive actions.

    **Rename and remove**

    The list shows each passkey's name, when you added it and when you last used it. **Rename** changes the name. **Remove** takes effect immediately; if you signed in more than ten minutes ago, Ablago first asks again for your password (and code) or a passkey. The passkey stays stored on the device itself – delete it there in the settings.

    **Lost a device?** Sign in with your password and remove that device's passkey. If you cannot get in at all, someone who administers Ablago resets your passkeys.

    !!! note "Only over HTTPS"
        Passkeys only work when Ablago can be reached over **HTTPS** with a name (for example `https://ablago.example.org`) or you open Ablago directly on the computer via `http://localhost`. They do not work over `http://` with an IP address (such as `http://192.168.178.20`); the button is then replaced by a notice. If Ablago gets a new address (a different name), existing passkeys no longer fit: Ablago shows this in the list, you sign in with your password and add a new one.

#### Two-factor sign-in {#zwei-faktor-anmeldung}

With two-factor sign-in, Ablago asks after the password additionally for a six-digit code that an app on your phone generates anew every 30 seconds. Anyone who only knows your password can't get in then.

??? info "More"
    1. Under **My account → Security → Two-factor sign-in** (click your name at the top right), click **Set up**.
    2. Scan the QR code in an authenticator app (e.g. Google Authenticator, Microsoft Authenticator, Aegis, 2FAS, Bitwarden or the Passwords app on the iPhone). If that doesn't work, type in the key below it.
    3. Enter the code from the app and **Confirm**.
    4. You receive **ten recovery codes**. Save or print them and keep them separate from your phone – they are only shown this one time.

    If you signed in more than ten minutes ago, Ablago asks once more for your password (and code) or a [passkey](#passkeys) before setting up. Afterwards you get an email. You connect a new phone with **Connect a new app** in the same way: as soon as you confirm the new app's code, the previous app is no longer valid and you get new recovery codes.

    From now on you sign in with password **and** code – or, if you have a [passkey](#passkeys), with the passkey alone. If your phone isn't at hand, click **Use recovery code** when signing in; each code only works once. When they run low, **New recovery codes** creates fresh ones (the old ones then no longer work). **Switch off** switches two-factor sign-in off again; you confirm both with your password, and before switching off Ablago also asks once more.

    A link to reset the password also asks for the code afterwards. Lost your phone and no codes left? Then whoever administers Ablago resets two-factor sign-in for your user.

    !!! note "Required"
        Whoever administers Ablago can require it – separately for everyone who may administer Ablago and for everyone else. Then you set it up after signing in before you can continue, and you can't switch it off yourself. A [passkey](#passkeys) fulfils the requirement as well: instead of the app you can add a passkey; it is then needed as a second step when signing in with a password. With a passkey you may switch off the code app again – but you can only remove the last passkey once there is a new one or the code app is set up.

### Appearance { #darstellung }

- **Design** – how Ablago looks for you. **Default** follows the design whoever administers Ablago has set. Applies to your account on all devices.
- **Font size** – small, normal or large. Only applies to the device you are sitting at; on your smartphone you can choose a different size than on your PC. Before the first [tour](entdecken.md#rundgang) on a device, Ablago asks about it once.
- <span id="startseite"></span>**Start page and tips** – **Start with the home page** switches the [home page](startseite.md) on or off; without it you go directly to *To do* after signing in. Which tiles appear you set on the home page itself ([Customise home page](startseite.md#anpassen)). **Tip of the day** switches the [tip of the day](entdecken.md#tipps) in the [assistant](assistent.md#tipps) on or off. Off: it no longer opens for new features either.
- <span id="geaenderte"></span>**Highlight new items → Changed folders** – **Highlight changed favourites and own folders in lists** (default: on) puts a dot in front of the title until you open the folder. What's behind it is described under [Favourites as a subscription](ablage.md#favoriten-als-abo).
- <span id="im-tab"></span>**Highlight new items → New items in the tab** – **Show open tasks and new post in the tab** (default: on): when Ablago is in a background tab, the number appears at the start of the tab's title and the icon carries a dot ([more](eingang.md#im-tab)). Off: no number, no dot, and Ablago doesn't check for it in the background either. Applies to your account on all devices. You set up a browser notification under [Notifications → In the browser](#browser-meldung).
- **Columns** – every device remembers the width of the columns and collapsed areas. If something can no longer be found, **Restore default appearance** restores the original layout.
- **Developer mode** – shows at the bottom right how long a page request took.

![My account → Appearance](bilder/profil-darstellung.png){ loading=lazy }

### Notifications { #benachrichtigungen }

<span id="benachrichtigungen-und-ablage"></span>

??? info "More"
    - **Daily summary** – folders with open [tasks](eingang.md) for you appear under "To do". In addition, Ablago sends you the **Daily summary** by email as long as you have some. **Daily summary of my tasks by email** unsubscribes or subscribes again. It contains folder titles and links, no documents, and goes via your Library's mail server. Below that you choose:
        - **Time** – in 15-minute steps; *Default* is the time whoever administers Ablago has set.
        - **Weekdays** – default Monday to Friday. Without a weekday, no summary comes.
        - **Not on public holidays** – on public holidays of the region whoever administers Ablago has chosen, none comes (default: on). Without a region, the tick is greyed out.

    - **Favourites** – **Notify me of changes to my favourites** (default: on); highlighting changed folders is under [Appearance](#geaenderte). What's behind it is described under [Favourites as a subscription](ablage.md#favoriten-als-abo). If whoever administers Ablago has switched off the notification for your role, a notice appears here instead of the first switch. Below it, **When a favourite is mentioned**: *right away* (a task), *in the daily summary* (default) or *never* – see [Mentioning folders](zusammenarbeit.md#mappen-erwahnen).

    - <span id="browser-meldung"></span>**In the browser – on this device** – **Also as a browser notification, on this device** (default: off): when something arrives in the background, the browser says "There's something new in Ablago" – no number, title or sender, because the notification also appears on the lock screen and on paired devices. When you switch it on, the browser asks for permission; if you refused earlier, allow it in the site settings (padlock next to the address). It only notifies while a tab with Ablago is open, without any third-party push service, not in admin mode and not while acting as someone else. One exception: when a job you started in the Workbench is done, the browser also notifies in admin mode – but says only that, e.g. “The backup is done” ([admin manual](https://help.ablago.app/admin/aktuell/en/uebersicht/#auftrag-fertig)). The switch needs [New items in the tab](#im-tab); while that is off, a note shows the way there.

    ![My account → Notifications](bilder/profil-benachrichtigungen.png){ loading=lazy }

### Absence { #abwesenheit }

So that nothing is left lying during your holiday, you enter a **Stand-in** under **Absence**:

- Switch **Absent** on, choose a **Stand-in** (required), optionally **from** and **until** (each inclusive). Without a date, the absence applies until you switch it off; with "until" it ends by itself afterwards.
- While it is in effect, **new** tasks for you – assigned by hand, mentions and "doesn't fit" – go to your stand-in. The folder's history says "passed on because of absence". If your stand-in is absent too, it goes on to their stand-in.
- **Give all open tasks to ‹stand-in›** also hands over the existing ones. After your return they stay with the stand-in.
- If you switch the absence on and still have open tasks, a notice reminds you: new tasks go to the stand-in, the existing ones stay with you until you pass them on.
- Your stand-in gets a notice under "To do" ("You have been entered as stand-in for …"). Absent people don't get a daily summary.
- Whoever administers Ablago can also enter your absence for you, for instance in case of illness. Entering, changing and ending are recorded in the history of your user folder.

#### My open tasks { #meine-offenen-aufgaben }

You pass on all tasks currently with you under **To do → Pass on several tasks …** – individually, in groups or all at once:

- **Filter** by **kind**, **Folder type**, **due date** and a search in the title.
- **Individually:** below the task, choose a person under *pass on to*.
- **Several:** tick the boxes on the left or **Select all shown** (applies to those currently filtered). In the bar **Pass selected on to**, choose a person – your entered stand-in is already preselected.

??? info "More"
    Passing on only works to people who may read the respective folder; what doesn't work is then listed with a reason and stays selected. Every passing-on is recorded in the folder's history.

    ![Pass on several tasks](bilder/profil-abwesenheit-aufgaben.png){ loading=lazy }

### My devices { #meine-geraete }

This lists all programs and devices connected to your Ablago – including those for which you created an API key yourself under [Connections](#schnittstellen), say for an MCP program or a script. Those carry the note *API key you created yourself*; you still change them under Connections. Ablago gives each device from the wizard exactly as much as it needs: Thunderbird, for example, may only put emails into your *New post* and cannot read anything else.

**Connect a new device** asks: *What would you like to connect?*

- **iPhone and iPad** – the Ablago app for scanning, searching, showing and ticking off. It is new and still a trial version; the [instructions for the app](https://github.com/motom001/dms-clients/blob/main/ios/README.en.md) say where to get it. The app may read and change what you may yourself; only password fields stay closed. Because that is a lot, **Show QR code** first asks for your password (or a passkey) if you signed in more than ten minutes ago. Then tap **Scan QR code** in the app. Ablago asks: *Is this your iPhone?* If the iPhone shows the same number, give it a name and choose **Yes, connect**; otherwise **No**. You get an email. If the app shows a code instead, choose **Connect with a code** and only allow one that your own iPhone shows right now ([more on this](#fremder-code)). If the iPhone is gone, **Disconnect** takes effect at once.
- **Email program** – Thunderbird for now. You install the extension “To Ablago”, enter the address of your Ablago in Thunderbird, and Thunderbird shows you a code like `K7PX-3MNA`. You enter it in Ablago. Ablago then asks **“Thunderbird would like to deliver post. Allow?”** After **Allow**, Thunderbird shows the button **To Ablago**: the email arrives with its attachments in *New post*, like an [email you drag in](post.md#neue-post-anlegen-von-uberall). A code is valid for 10 minutes.
- **Home: Homey** and **Home: Home Assistant** – show the numbers on post and tasks, say for a lamp in the hallway ([home automation](hausautomatisierung.md)). Ablago says what the key may do (**numbers only**, no titles or documents) and creates it with **Create key**. Then address and key are shown, each with **Copy**; enter both in Homey or Home Assistant. You see the whole key only this once. A link leads to the app's instructions.
- **Assistant: CustosHome** – CustosHome answers questions about your post, tasks and folders. It gets a key **read only**: reading as you see it, but changing nothing, and no password fields. Because that is a lot, Ablago first asks for your password (or a passkey) again if you signed in more than ten minutes ago, and you get an email.
- **Something else / for experts** leads to the [API keys](#schnittstellen), where you choose the level yourself.

Outlook, the drive and the phone will be added later; until then they are under [Connections](#schnittstellen).

For each device the list shows when it was **last used**, in words (“3 minutes ago”). **Disconnect** takes effect immediately: the program can no longer get into your Ablago. To use it again, connect it anew.

!!! warning "Did you just start this yourself?"
    <span id="fremder-code"></span>Ablago asks this before every **Allow**. If someone sent you a code or told you one on the phone, that person wants to connect their own device to your account. Then click **That wasn't me – report**: Ablago declines and informs the administration. **Decline** alone reports nothing – for example if you changed your mind.

??? info "Not used for a long time or unknown"
    A device nobody has used for more than 90 days carries the suggestion to disconnect it. If you don't recognise a device, disconnect it and tell the person who administers Ablago. Ablago doesn't remember where a device comes from. You get an email for every new device.

    Where you are signed in **with a browser** is under *Security → Where you're signed in*.

### Connections { #schnittstellen }

<span id="api-schluessel"></span>**API keys** – with them, other programs can access Ablago in your name, for example a scanner. If you don't need this, you can skip this section. A key only delivers password fields if you tick **Read passwords** when creating it. Under **Permissions** you choose a level:

- **read only** – the program reads everything you may read and changes nothing.
- **read and write** – the program reads and changes everything you may, e.g. a scanner that files post.
- **counters only** – for home automation and displays, e.g. a lamp for new post or the number on the wall tablet. The key only retrieves your numbers: new post, To do and overdue deadlines. If it is lost, someone learns at most how much post and how many tasks you have – no titles, senders or contents. Ablago rejects everything else.
- **System status** – only if you manage something in the Workbench: for Home Assistant or monitoring. The key only retrieves which version of Ablago and which packages are installed, how the backup is doing and which warnings the Workbench overview shows – as codes, without text. It sees only the areas you currently manage and changes nothing. How this looks in Home Assistant is described under [Ablago · System](hausautomatisierung.md#ablago-system).

??? info "More"
    You create a key **read only** or **read and write** only with confirmation: if you signed in more than ten minutes ago, Ablago asks once more for your password (and code) or a [passkey](#passkeys). The same applies when a key gets **more** – a higher permission, the tick **Read passwords**, or a later expiry or none at all. **System status** also needs confirmation. **Counters only** needs none. For every new key except **counters only** you get an email.

    How to connect, for example, a Homey Pro with it is described under [Connecting Ablago to home automation](hausautomatisierung.md); the [Administrator manual](https://help.ablago.app/admin/aktuell/en/api/#zaehler) describes the technology.

    **Drive** – only exists if it is switched on in the workbench. You then connect your library in Explorer, in Finder or in the Files app; how is described under [Connect as a drive](laufwerk.md).

<span id="kalender"></span>**Calendar** – only exists if the package “Kalender (CalDAV)” is installed and you may use it. Then your deadlines, reminders and tasks also show up in the calendar on your phone, as all-day events. You enter:

- **Address of the calendar or server** – only `https://`. Best a calendar of its own called “Ablago”; if you only enter the server address, the package looks for it and creates it where the provider allows it.
- **User name** and **App password** – a password of its own just for Ablago, not your main password ([App password](begriffe.md#app-kennwort)).
- **Send titles and folder names** – off: the calendar only shows “Deadline”, “Reminder” or “Task” with a link to the folder. On: also the title and the folder name; they then sit with your calendar provider.

**Check connection** logs in, looks for the calendar and tells how many entries from Ablago are in it. From then on Ablago syncs a few minutes after every change and every night ([Sync](begriffe.md#abgleich)). How the last sync went is shown at the calendar, for example “Last …: Synced: 14 entries”.

??? info "More on this"
    **Where do I find the address and the app password?**

    | Provider | Address | App password |
    | --- | --- | --- |
    | Nextcloud | the address of your Nextcloud, or at the calendar **⋯ → Copy link** (internal link) | *Settings → Security → Create new app password* |
    | iCloud | `https://caldav.icloud.com`, the user name is the e-mail address of the Apple Account | *account.apple.com → Sign-In and Security → App-Specific Passwords*; create the calendar “Ablago” in the Calendar app beforehand |
    | mailbox.org | `https://dav.mailbox.org`, the user name is the e-mail address | an app password from the settings |
    | Posteo | `https://posteo.de:8443`, the user name is the e-mail address | – |

    **What goes into the calendar:** only what you may see in Ablago, from 30 days back to one year ahead. Ablago only writes its own entries and leaves all others in your calendar alone. Only you see your details; the administration only sees that you are connected.

    **If the login stops working** (for example because you revoked the app password), Ablago pauses syncing and tells you once. Check your details and save them; then it continues.

    **Disconnect** takes Ablago's entries out of your calendar again and then deletes your credentials. It leaves the calendar “Ablago” itself in place. If the clean-up fails, you get a note to delete the entries yourself.

### My data { #meine-daten }

Your Ablago runs at your home or in your business, not at a cloud provider, and it sends no usage data – not even anonymous data. What it stores about you is your account, the folders and documents you and others create, and who changed what when.

- **A copy of your data** you get yourself under [Export my data](#meine-daten-exportieren) – if whoever administers Ablago has switched it on. Otherwise you ask there for information about your data with **Request information**.
- **If something should be deleted** – or you want to know what else is stored about you –, ask whoever administers your Ablago. They can delete folders that you yourself may not delete. Some things must be kept for a while (e.g. invoices); they then stay locked until the period has expired. Your account is not deleted but deactivated once you have used it – your name stays with what you created.

#### Export my data { #meine-daten-exportieren }

Under **My data** you get a copy of everything you may see – in open formats (CSV, JSON, Excel, PDF, the documents in the original) and readable without Ablago:

- all folders you may read, with their documents and older versions,
- your own tasks, reminders, favourites and what you put in the bin,
- your own user account (without password).

??? info "More"
    What belongs to the whole household – deletion log, synonyms for the search, automations – is only in the administration's full export. If a folder links to one you may not read, it says "Folder not visible" instead of the title.

    **The export is unencrypted** – keep the file safe. Password fields are only included if you may see them and explicitly confirm it; they are then in plain text in the file `passwoerter.csv`. With passwords, Ablago asks once more for your password (and code) or a [passkey](#passkeys) before starting and before downloading if you signed in more than ten minutes ago. The export runs in the background; when it's ready, you download it as a ZIP. There is only ever your latest export – a new one replaces the old one. **After downloading it is deleted**, at the latest after 7 days; until when it is available is shown next to the button. If you need it longer, keep the ZIP file. While someone is [working in your name](#in-deinem-namen), no export can be started and none with passwords downloaded. **The personal export is off by default**; whoever administers Ablago switches it on in the Workbench. While it is off, the page says so, and instead of the button there is **Request information**: with it you ask for information about your data (Art. 15 GDPR). The administrator gets a task with the one-month deadline, and here you see when you asked and by when they answer. If you may manage users yourself, the page shows the way to switch it on instead: *Workbench › Users › What users may do themselves*.

## Report { #fehler-melden }

Something doesn't work, you need a package, or you have a wish? Choose **Report** in the menu – it is also an area in the sidebar of *My account*. First say what it is about:

- **Something doesn’t work:** Describe what happened. Images and technical details help to reproduce it.
- **I need a package:** Write in your own words what for, such as “I'd like to file the papers for the car”. If Ablago knows a matching package, it asks: “Do you mean the package Vehicles?” If you already know it, type **@** and choose it. If it is already there, it says so right away.
- **I have a wish:** Write what you are missing.

Your report goes to everyone who administers Ablago. For packages and wishes, no technical details are sent.

![Report](bilder/fehler-melden.png)

??? info "More"
    This is how you report an error:

    1. Briefly describe what happened and what you would have expected.
    2. If needed, add up to two **screenshots** (PNG, JPEG or WebP, each at most 10 MB) – also directly with Ctrl+V into the text field.
    3. Under **View technical details** it says what is sent along: Ablago's version, browser and device, screen and window size, language and time zone, the pages visited last (up to 25) and the last errors in the browser (up to 10). Passwords, contents of folders and documents are not sent.
    4. **Send report** (goes to everyone who administers Ablago) – or **Copy to clipboard**, to send it e.g. by e-mail.

    Whoever administers Ablago sees your report in the workbench and gets in touch if there are questions.

    Below the form are **My reports** – only your own, newest first: date, the beginning of the text and **open** or **done on …**. *Done* means the administration has taken care of it. For a package request it says **Package is there since …** or **not now**, sometimes with a sentence. If they delete a report, you still see it as *done*, but only with its date – text, images and technical details are then really deleted. There is deliberately nothing more: no back and forth, no “read”, no notifications.

## Administering Ablago { #ablago-verwalten }

If you may administer Ablago, you still work like everyone else day to day – with your normal permissions. For the workbench you deliberately switch into **administration mode**:

1. Menu under your name → **Administer Ablago**.
2. **Sign in again** (password, plus the code if you have set up two-factor sign-in). If you have only just signed in, this is skipped – and always when you all sign in [with a password only](#anmeldung).
3. In the workbench there is a quiet line "Administration · … min left" at the top, in the Library a **red bar**: "You are administering Ablago." As long as the mode runs, you see all folders in the Library, including locked ones – if you open one you would otherwise not be allowed to see, that is recorded in its history.

With **End administration** (in the bar or in the menu) you are back to everyday work. After 15 minutes without input, the mode ends by itself; what you are editing is kept – Ablago only asks for the sign-in again. On the same day, you can then continue with one click (**Administer again**). For particularly sensitive actions – such as downloading the emergency sheet – Ablago always asks for the password once more.

## Notice "… has worked in your name" { #in-deinem-namen }

To reproduce a problem, someone who administers Ablago can sign in as you. They then see exactly what you see – with your permissions, not in administration mode. They cannot change or use your sign-in (password, email address, passkeys, two-factor sign-in), your API keys or your export with passwords while doing so. Afterwards, Ablago shows you a notice at the top next time saying who did this and when. **Understood** hides it. While someone is working as you, the notice **someone is working in your name** appears for that sign-in under *Where you're signed in*.
