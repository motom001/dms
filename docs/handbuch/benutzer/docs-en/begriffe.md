# Terms

<!-- Erzeugt aus docs/glossar.yml und docs/glossar.en.yml mit docs/handbuch/werkzeuge/glossar.py – bitte dort ändern. -->

This page explains what the words in Ablago mean. Each term is followed by the German word in *italics* – that is how it appears in the German interface and on the screenshots in this manual.

Each term also says how well someone understands it who is working with a DMS for the first time:

- **✓ everyday word**: understood straight away.
- **~ with explanation**: the interface explains it briefly, for example with **?**.
- **✗ technical term**: there is no better word, or it only concerns advanced users.

It also says who comes across the term: everyone, only whoever administers Ablago (administration) or only advanced users (expert mode, technology).

## Basic terms {#grundbegriffe}

<a id="ablago"></a>**Ablago** · ✓ everyday word · everyone  
The name of the program – document filing for home and small businesses. One word, only the A in capitals. When the kind of program is meant, it is still called a "DMS" (document management system).  
See also: [Library](#ablage), [Workbench](#werkbank).

<a id="app-kennwort"></a>**App password** (*App-Kennwort*) · ~ with explanation · everyone  
A password of its own that you create at the calendar or cloud provider just for one program such as Ablago – not your main password. You can revoke it there at any time without changing your main password.  
See also: [Connect calendar](#kalender-verbinden).

<a id="darstellung"></a>**Appearance** (*Darstellung*) · ✓ everyday word · everyone  
The area under My account in which everyone sets how Ablago looks for them – the design (for their account), the font size and the width of the areas (per device).  
See also: [Design](#design), [My account](#mein-konto).

<a id="archivnummer"></a>**Archive number** (*Archivnummer*) · ✓ everyday word · everyone  
The number on a sticker on the paper original (e.g. A-000123); the same number is on the document in Ablago. Unique per Library; comes from the number sequence "Archive number". Connects paper and document in both directions.  
See also: [Storage location](#ablageort), [Number sequence](#nummernkreis), [Document](#dokument).

<a id="assistent"></a>**Assistant** (*Assistent*) · ✓ everyday word · everyone  
The round button at the bottom right of every page (a folder with a face) with the window “Ask · Tips · Manual”. It opens by itself only to introduce a new feature, at most once a day.  
See also: [Tip](#tipp), [Discover Ablago](#ablago-entdecken).

<a id="papierkorb"></a>**Bin** (*Papierkorb*) · ✓ everyday word · everyone  
Deleted folders. They can be restored until the set number of days has passed. Elsewhere also called: trash, recycle bin.

<a id="leerseite"></a>**Blank page** (*Leerseite*) · ✓ everyday word · everyone  
A page in new post that a package such as "Leerseiten" has detected as blank, e.g. the back of a double-sided scan. It is faded in the page strip ("Blank page – left out when filing"); with "Keep after all" it stays. It is only left out when the post is taken over into a folder; the original stays as an earlier version.  
See also: [Post](#post), [Package](#paket), [Version](#version).

<a id="niederlassung"></a>**Branch** (*Niederlassung*) · ✓ everyday word · everyone  
A branch, office, practice or outpost of an organisation – with its own address and phone. Folder type from the package Basis; belongs to exactly one organisation.  
See also: [Organisation](#organisation), [Person](#person).

<a id="berechnetes-feld"></a>**Calculated field** (*Berechnetes Feld*) · ~ with explanation · everyone  
A field whose value a package works out, e.g. "Cancel by" or the status of a contract. In the folder it is read-only, with "calculated by …" and the name of the package underneath. If the package no longer calculates it, the last value stays ("no longer calculated") until the administrator releases the field again.  
See also: [Field](#feld), [Package](#paket), [Note from a package](#hinweis-von-paketen).

<a id="zusammengesetztes-feld"></a>**Combined field** (*Zusammengesetztes Feld*) · ~ with explanation · everyone  
A field that Ablago puts together from other fields of the folder when saving, e.g. "Sender · Invoice number". In the folder it is read-only, with "combined from …" underneath. If it is unique, the combination may exist only once; links count by the folder itself, not by its name.  
See also: [Field](#feld), [Calculated field](#berechnetes-feld).

<a id="bedingung"></a>**Condition** (*Bedingung*) · ~ with explanation · administration  
A view's filter on field values, counts, deadlines, personal things or the Library attribute, e.g. a field equal to "current user", "is my favourite" or "Library is also used for work".

<a id="kalender-verbinden"></a>**Connect calendar** (*Kalender verbinden*) · ✓ everyday word · everyone  
Each person enters the address, user name and app password of their own calendar under My account → Connections → Calendar (for instance Nextcloud or iCloud). Ablago then writes the deadlines, reminders and tasks they may see into it as all-day events; titles only if they switch it on. Disconnecting removes the entries again. Only with the package “Calendar (CalDAV)”.  
See also: [App password](#app-kennwort), [Sync](#abgleich).

<a id="standardwert"></a>**Default value** (*Standardwert*) · ~ with explanation · administration  
The prefilled value of a field when creating a folder, also with placeholders such as a number sequence.

<a id="je-nach-mappe-anders"></a>**Different per folder** (*Je nach Mappe anders*) · ~ with explanation · administration  
Setting on a field of a folder type – under a condition the field has another name or help text in the form, stands at the very top or is required, e.g. "Landlord" instead of "Provider" for contract type Rent. Lists, search, export and API use its general name everywhere.  
See also: [Show if …](#anzeigen-wenn), [Condition](#bedingung), [Folder type](#mappentyp).

<a id="ablago-entdecken"></a>**Discover Ablago** (*Ablago entdecken*) · ✓ everyday word · everyone  
Large window with everything else Ablago can do – topics on the left, tips in the middle, the card of the chosen tip or tour on the right. Opens from the assistant under “Tips”; tips you already know stay visible there.  
See also: [Tour](#rundgang), [Tip](#tipp).

<a id="dms"></a>**DMS** · ~ with explanation · everyone  
Short for document management system – the kind of program Ablago is. A digital filing cabinet for letters, contracts and invoices that keeps documents, links them to the right things and reminds you of deadlines. Spell it out the first time it appears on a page.  
See also: [Ablago](#ablago).

<a id="dokument"></a>**Document** (*Dokument*) · ✓ everyday word · everyone  
A file that lies in a document tab of a folder in Ablago. A file is uploaded; in Ablago it is a document. On an email it is called an attachment. Elsewhere also called: file, scan.  
See also: [Version](#version).

<a id="anlage"></a>**Enclosure** (*Anlage*) · ✓ everyday word · everyone  
A document of its own (PDF or image) that belongs to a main document – e.g. the MOT report, the list of work done and the parts order behind the garage invoice as enclosure 1, 2, 3. It is shown collapsed below the main document, goes with it (taking over, bin) and has the same rights. Recognition and AI only read the main document; search finds enclosures with "in enclosure 2".  
See also: [Document](#dokument), [Post](#post), [Version](#version).

<a id="favoriten"></a>**Favourites** (*Favoriten*) · ✓ everyday word · everyone  
Folders a user has marked with the star – "this interests me". The view "Favourites" shows them. A favourite is also a subscription – if others change the folder, there is a bundled notification "Changed" (can be switched off per favourite); if it is mentioned with @, you hear about it right away, in the daily summary or never, depending on your setting.

<a id="feld"></a>**Field** (*Feld*) · ~ with explanation · everyone  
A detail in a folder, e.g. the contract number. Every field has a field kind – text, long text, formatted text, number, amount, date, yes/no, choice list, link or password.  
See also: [Field kind](#feldart), [Required field](#pflichtfeld), [Default value](#standardwert).

<a id="feldart"></a>**Field kind** (*Feldart*) · ~ with explanation · administration  
What kind of detail a field takes, e.g. date or amount.

<a id="filter-titel"></a>**Filter (title)** (*Filter (Titel)*) · ~ with explanation · administration  
Formats a placeholder in the title template, e.g. only the year of a date or shortened text. Comes after a vertical bar, e.g. {datum|jahr}.  
See also: [Title](#titel).

<a id="mappe"></a>**Folder** (*Mappe*) · ✓ everyday word · everyone  
The basic unit of Ablago, like a cardboard folder on the shelf. It brings together details, documents and links about one thing, e.g. a contract, an invoice or a contract partner. A folder in Ablago is not a directory on a disk – it has fields and tabs, and other folders can link to it. Elsewhere also called: file, record, case.  
See also: [Folder type](#mappentyp), [Tab](#register), [Document](#dokument).

<a id="mappentyp"></a>**Folder type** (*Mappentyp*) · ~ with explanation · administration  
The blueprint of a folder – which fields and tabs it has, how its title is formed and who may do what. Elsewhere also called: record type.  
See also: [Folder](#mappe), [Field](#feld), [System folder type](#systemmappentyp).

<a id="format"></a>**Format** · ✓ everyday word · administration  
What may be in a text field – email, phone, website, IBAN or postcode. New and changed details must match; on the phone the matching keyboard appears; email and phone can be tapped. Saved details remain valid. Date fields have limits instead (earliest, latest, also "today").  
See also: [Field](#feld), [Field kind](#feldart).

<a id="kennung"></a>**Identifier** (*Kennung*) · ✗ technical term · administration  
The fixed, technical name of a field, tab, folder type or number sequence, e.g. vertragsnummer (up to 60 characters). After saving it stays the same, so that saved values, links and packages fit. Folder types from packages have the identifier package:identifier, e.g. basis:person; your own folder types one without a colon.

<a id="ablage"></a>**Library** (*Ablage*) · ✓ everyday word · everyone  
The work area for all users – with views, lists and folders. At the same time the word for the whole installation, at home as at work ("name of your Library", "Library id"); one installation is one Library.  
See also: [Workbench](#werkbank), [View](#ansicht).

<a id="verweis"></a>**Link (field)** (*Verweis*) · ~ with explanation · everyone  
A field that points to other folders, e.g. from an invoice to the contract. It can point to folders of one or several folder types (e.g. "concerns" to vehicle, flat or contract). Elsewhere also called: relation, link.  
See also: [Links (tab)](#verknupfungen), [Link kind](#verweisart), [Target type](#zieltyp).

<a id="verweisart"></a>**Link kind** (*Verweisart*) · ~ with explanation · administration  
Whether a link is a belonging ("belongs to", e.g. an invoice to the contract) or only a reference (e.g. the issuer). The folder shows the kind on the link and in the links tab.  
See also: [Link (field)](#verweis).

<a id="verknupfungen"></a>**Links (tab)** (*Verknüpfungen*) · ~ with explanation · everyone  
The tab that shows all folders linking to this folder – the opposite direction of the link.  
See also: [Link (field)](#verweis).

<a id="pflichtangaben"></a>**Mandatory invoice details** (*Pflichtangaben*) · ~ with explanation · everyone  
What an invoice must contain so that the VAT on it can be deducted as input tax (§ 14 of the German VAT Act), e.g. invoice number, supply date and tax number of the issuer. With professional use, a note on the invoice names what may be missing. Ablago only checks whether the details are there; this is not tax advice.  
See also: [Note from a package](#hinweis-von-paketen), [Used for work](#beruflich-genutzt).

<a id="mein-konto"></a>**My account** (*Mein Konto*) · ✓ everyday word · everyone  
The personal settings of the signed-in user – one click on your own name at the top right, then "My account". We describe paths the way you click, e.g. "My account → Security → Passkeys".

<a id="meine-gerate"></a>**My devices** (*Meine Geräte*) · ✓ everyday word · everyone  
Section in My account with all programs and devices connected to your own Ablago – such as the iPhone app, Thunderbird, Homey, Home Assistant or CustosHome, including those with an API key you created yourself. Each entry shows when it was last used; "Disconnect" takes effect immediately. Ablago decides what a device from the wizard may do. Where you are signed in with a browser is under Security → Where you're signed in.  
See also: [API](#api), [Deliver post](#post-einliefern), [Where you're signed in](#wo-du-angemeldet-bist).

<a id="hinweis-von-paketen"></a>**Note from a package** (*Hinweis von Paketen*) · ✓ everyday word · everyone  
A short sentence that a package sets on a folder, e.g. "The items add up to €118.40, the invoice says €120.80". It appears in yellow in the notes line above the tabs, always with the name of the package, and never stops you saving.  
See also: [Calculated field](#berechnetes-feld), [Package](#paket).

<a id="nummern-an-diesem-ort"></a>**Numbers at this location** (*Nummern an diesem Ort*) · ✓ everyday word · everyone  
A field on the storage location – which archive numbers are kept there, a whole number sequence or a range such as A-000100 to A-000180. If a document has one of these numbers, Ablago suggests the storage location.  
See also: [Storage location](#ablageort), [Archive number](#archivnummer), [Number sequence](#nummernkreis).

<a id="organisation"></a>**Organisation** · ✓ everyday word · everyone  
A company, authority, bank, practice, club or other body you deal with. Folder type from the package Basis; other packages link to it (contract partner, insurer, bank …).  
See also: [Branch](#niederlassung), [Person](#person).

<a id="original-e-mail"></a>**Original email** (*Original-E-Mail*) · ✓ everyday word · everyone  
The email itself (.eml) fetched from a mailbox, at the very end of its post – as the last enclosure on the last attachment or, if the email had no attachments, as the post's document. It goes along when assigning; recognition, classifying and AI never read it, because its text is on the post already.  
See also: [Enclosure](#anlage), [Post](#post), [Mailbox](#postfach).

<a id="eigene-organisation"></a>**Own organisation** (*Eigene Organisation*) · ✓ everyday word · administration  
The organisation in the Library that is "us" – your own business, company or trade. Marked by the field "Own organisation" (package Basis); only someone managing the own organisation may set it. Name, address, contact, controller and data protection officer are kept there once and used by requests and the deletion concept; recognition never takes it as sender ("from"); if it is the issuer, recognition only suggests "outgoing" with a note. Several are possible.  
See also: [Used for work](#beruflich-genutzt).

<a id="prozent"></a>**Percentage** (*Prozent*) · ✓ everyday word · everyone  
Field kind for a percentage, e.g. the tax rate "19%" – with decimals, freely chosen (foreign rates too). "19", "19%" and "19.0" mean the same.  
See also: [Field kind](#feldart).

<a id="zeitraum"></a>**Period** (*Zeitraum*) · ✓ everyday word · everyone  
Field kind for a length of time made of a whole number and a unit – days, weeks, months or years, e.g. the notice period "3 months" or the term "1 year". Sorted and compared by length. Not to be confused with "in period" in date conditions (year, month).  
See also: [Field kind](#feldart), [Deadline](#frist).

<a id="person"></a>**Person** · ✓ everyday word · everyone  
A human you deal with – contact person, doctor, landlord, relatives. Folder type from the package Basis. A person is **not a user** and can't sign in.  
See also: [User](#benutzer), [Organisation](#organisation), [Branch](#niederlassung).

<a id="pflichtfeld"></a>**Required field** (*Pflichtfeld*) · ✓ everyday word · everyone  
A field that must be filled in before the folder can be saved.  
See also: [Unique](#eindeutig).

<a id="trefferliste"></a>**Result list** (*Trefferliste*) · ✗ technical term · administration  
Sets which columns a list shows. A folder type has one or more result lists; one of them is the default. A view or a links tab chooses one of them, otherwise the default applies. If a view shows several folder types, only result lists with the same identifier in all of them can be chosen, with the common columns.

<a id="anzeigen-wenn"></a>**Show if …** (*Anzeigen, wenn …*) · ~ with explanation · administration  
Setting on a field or section of a folder type – the folder only shows it when the conditions apply, e.g. section "Rent" only for contract type rent. A hidden section hides all fields up to the next section. Hiding is for tidiness, not protection – values stay saved and appear in the API, exports and data access requests; a field is only required while it is shown.  
See also: [Condition](#bedingung), [Used for work](#beruflich-genutzt), [Folder type](#mappentyp).

<a id="ablageort"></a>**Storage location** (*Ablageort*) · ✓ everyday word · everyone  
A place where paper is kept – e.g. a binder, a box, a safe deposit box or "destroyed". Storage locations lie inside each other ("at home › study cupboard › red binder"). The folder type comes with the Basis package.  
See also: [Whereabouts of original documents](#verbleib-originaldokumente), [Folder type](#mappentyp).

<a id="unteransicht"></a>**Sub-view** (*Unteransicht*) · ~ with explanation · administration  
A view below another one. It inherits its permissions.

<a id="abgleich"></a>**Sync** (*Abgleich*) · ✓ everyday word · everyone  
Ablago brings the connected calendar up to date with the Library – a few minutes after a change and every night. New dates are added, moved ones replaced, dropped ones removed; other entries stay untouched. How the last sync went is shown in My account.  
See also: [Connect calendar](#kalender-verbinden).

<a id="systemmappentyp"></a>**System folder type** (*Systemmappentyp*) · ~ with explanation · administration  
A folder type that Ablago brings itself – User, Role and Post.  
See also: [Folder type](#mappentyp).

<a id="register"></a>**Tab** (*Register*) · ~ with explanation · everyone  
A divider in a folder, e.g. General (with fields), Documents, Links or History. Notes and History are fixed tabs of every folder. Elsewhere also called: tab.

<a id="tabelle"></a>**Table** (*Tabelle*) · ✓ everyday word · everyone  
Field kind without a value of its own – shows, between the fields of a folder, the folders of another type that link to it, with the columns of a results list, e.g. the items of an invoice; below it "+ New" (such as "+ Item"). Only folders you may read; no totals.  
See also: [Field kind](#feldart), [Tab](#register), [Result list](#trefferliste), [Link (field)](#verweis).

<a id="schlagwort"></a>**Tag** (*Schlagwort*) · ✓ everyday word · everyone  
Small word on a tip under “Discover Ablago” that says what kind it is – New, Works on a phone, In the manual, With a tour, For administering or the name of the package. A click above the list shows only the matching tips.  
See also: [Tip](#tipp), [Discover Ablago](#ablago-entdecken).

<a id="zieltyp"></a>**Target type** (*Zieltyp*) · ~ with explanation · administration  
A folder type whose folders a link may point to; a link has one or several. With "all of the same type", several chosen folders stay with the type of the first one. Packages can also bring optional target types – types of another package that Ablago adds as soon as it is installed.  
See also: [Link (field)](#verweis), [Folder type](#mappentyp).

<a id="tipp"></a>**Tip** (*Tipp*) · ✓ everyday word · everyone  
One sentence showing what else you can do in Ablago – at most one new one a day as the “tip of the day” in the assistant (if it presents something new, the assistant opens for it once); “Show me” leads to the place, starts a tour or opens a page in the manual. Switch it off in My account.  
See also: [Tour](#rundgang), [Discover Ablago](#ablago-entdecken), [Assistant](#assistent).

<a id="titel"></a>**Title** (*Titel*) · ✓ everyday word · everyone  
The display name of a folder. It is formed from a template with field values.

<a id="rundgang"></a>**Tour** (*Rundgang*) · ✓ everyday word · everyone  
A short guided walk on the real interface in a few steps; each step highlights one place. Ablago's own tours start on the first visit to a page (Library, folder, Workbench; My account only with a quiet note); everyone finds them under "Discover Ablago".  
See also: [Tip](#tipp), [Discover Ablago](#ablago-entdecken).

<a id="eindeutig"></a>**Unique** (*Eindeutig*) · ~ with explanation · administration  
A field value that may occur only once in this folder type, e.g. an invoice number.

<a id="beruflich-genutzt"></a>**Used for work** (*Beruflich genutzt*) · ✓ everyday word · administration  
The one attribute of the Library – the Library is also used for work (self-employed, club, business). Default no. Folder types then show their work-related fields and sections; permissions, views and automations can look at it. Applies to the whole Library, not per person; set it in Workbench → Own organisation.  
See also: [Show if …](#anzeigen-wenn), [Condition](#bedingung).

<a id="version"></a>**Version** · ✓ everyday word · everyone  
A document can have several versions. Replacing creates a new version; the older ones stay underneath and can be restored. Only in tabs with versioning. Not to be confused with the version of Ablago.  
See also: [Document](#dokument), [Archive mode](#archivmodus), [Version of Ablago](#version-von-ablago).

<a id="ansicht"></a>**View** (*Ansicht*) · ~ with explanation · everyone  
A saved selection of folders – which folder types, with which conditions. Views are in the tree on the left of the Library. How something looks, on the other hand, is called "appearance". Elsewhere also called: saved search, filter.  
See also: [Sub-view](#unteransicht), [Condition](#bedingung), [Result list](#trefferliste).

<a id="wo-du-angemeldet-bist"></a>**Where you're signed in** (*Wo du angemeldet bist*) · ✓ everyday word · everyone  
Item under My account → Security with every running sign-in of the person – browser, device and last activity; "this device" is marked. Single sign-ins or all others can be ended. Programs with a key are not listed here but under My devices.  
See also: [My devices](#meine-gerate).

<a id="verbleib-originaldokumente"></a>**Whereabouts of original documents** (*Verbleib Originaldokumente*) · ✓ everyday word · everyone  
The field on a folder that points to the paper's storage location. In all folder types with the same identifier, so that common lists and views work.  
See also: [Storage location](#ablageort).

<a id="werkbank"></a>**Workbench** (*Werkbank*) · ~ with explanation · administration  
The work area for administering Ablago, reachable in administration mode. Folder types, views, users and settings are maintained and Ablago is operated here.  
See also: [Library](#ablage), [Administration mode](#verwaltungsmodus), [Customise the workbench](#werkbank-anpassen).

## Working in the Library {#arbeiten-in-der-ablage}

<a id="abwesenheit"></a>**Absence** (*Abwesenheit*) · ✓ everyday word · everyone  
A period in which a user is not there – with a stand-in who takes over their tasks. Elsewhere also called: vacation, holiday, leave.

<a id="aktionen"></a>**Actions** (*Aktionen*) · ✓ everyday word · everyone  
The menu "Folder ▾" next to a folder's title – assign task, remind, send, export and more.

<a id="erweiterte-suche"></a>**Advanced search** (*Erweiterte Suche*) · ✓ everyday word · everyone  
A search form across the fields of several folder types and the text in documents. Enter in the search box at the top leads here with the term.

<a id="archivfassung"></a>**Archive version** (*Archivfassung*) · ~ with explanation · everyone  
A searchable PDF/A that a package such as PDF/A stores in addition to a document – a format that can still be opened in many years and without Ablago. The original stays unchanged. If there is one, Ablago shows it ("View: archive version (PDF/A)"). PDFs, scans, photos and emails (.eml, .msg) can get one; you read an email in it like a letter.  
See also: [Document](#dokument), [Version](#version).

<a id="zuordnen"></a>**Assign** (*Zuordnen*) · ✓ everyday word · everyone  
Assigning post to an existing or new folder. The documents move into the folder's tab in the process.

<a id="felder-andern"></a>**Change fields** (*Felder ändern*) · ✓ everyday word · everyone  
Filling, overwriting or clearing one field in many selected folders in one step. Each folder is changed as if by hand, with rights, history and automations; the run continues in the background. Only full administration and roles with the right "Change several folders at once" may do this.  
See also: [Administration right](#verwaltungsrecht), [Role](#rolle).

<a id="kanal"></a>**Channel** (*Kanal*) · ✗ technical term · everyone  
How post came into Ablago or went out. Ablago sets Uploaded, email, Folder (intake folder) and API itself; Scan, Import and WebDAV can be chosen by hand in the list.

<a id="gutschrift"></a>**Credit note** (*Gutschrift*) · ✓ everyday word · everyone  
An amount you get back (also a refund) – in Ablago an amount with a minus, e.g. "−£25.00". This only works for amount fields where the administration has ticked "Allow negative amounts"; the field then says "Enter it with a minus".  
See also: [Field](#feld).

<a id="startseite-anpassen"></a>**Customise home page** (*Startseite anpassen*) · ✓ everyday word · everyone  
Everyone puts together their own home page – which tiles it shows, in which order and size (small, medium, large). Any view can be added as a number or a list, and folders can be pinned. Applies only to yourself; "Back to default" restores the home page as shipped.  
See also: [Tile](#kachel), [View](#ansicht), [Pin](#anheften).

<a id="frist"></a>**Deadline** (*Frist*) · ✓ everyday word · everyone  
A task that arises from a date field with a lead time, e.g. "Cancel by …".  
See also: [Reminder](#erinnerung), [To do](#zu-erledigen).

<a id="standardkonto"></a>**Default account** (*Standardkonto*) · ✓ everyday word · everyone  
An account with "Default for transfers" ticked. Ablago suggests it in the field "Account" of an invoice to be paid by bank transfer when it recognises no other – uncertain, for you to check. There is one per person (the account whose only holder they are) and one for the household (joint account or account without holder); ticking it at another account for the same people turns it off at the previous one.  
See also: [Fill from document](#aus-dokument-fullen).

<a id="richtung-post"></a>**Direction (post)** (*Richtung (Post)*) · ✓ everyday word · everyone  
Whether post is incoming or outgoing. "Send by email" creates outgoing post.  
See also: [Post](#post).

<a id="e-rechnung"></a>**E-invoice** (*E-Rechnung*) · ~ with explanation · everyone  
An invoice as structured data (XML) according to EN 16931 – XRechnung (UBL or CII, as a separate XML file) or ZUGFeRD/Factur-X (the XML is inside the PDF). "Fill in from document" takes over details and items directly from the data; the original stays unchanged. With the e-invoice add-on service, Ablago checks them ("Valid e-invoice", "E-invoice with 2 errors") and shows them readable.  
See also: [Archive version](#archivfassung), [Add-on service](#zusatzdienst).

<a id="beiblatt"></a>**Enclosure** (*Beiblatt*) · ✓ everyday word · everyone  
A page attached to many letters that does not belong to this one – terms and conditions, cancellation policy, privacy notice, explanations, price list, back of a bank statement. Recognition only looks there if the rest of the document yields nothing, and then says so at the suggestion. Elsewhere also called: small print, terms and conditions.  
See also: [New post](#neue-post).

<a id="export"></a>**Export** · ~ with explanation · everyone  
Downloading selected folders of a view as Excel, CSV, ZIP or PDF.  
See also: [Full export](#vollexport), [Export my data](#meine-daten-exportieren), [Backup](#sicherung).

<a id="formatierter-text"></a>**Formatted text** (*Formatierter Text*) · ~ with explanation · everyone  
Text with headings, lists and emphasis (Markdown) – as a field kind and in notes.

<a id="von-post"></a>**From (post)** (*Von (Post)*) · ✓ everyday word · everyone  
Who sent the post – for incoming post the sender, for a sent email Ablago with “Reply to”. The same key `von` as on contract and invoice, so that a list across several types can show the same column. Formerly the field was called “Sender”.  
See also: [Post](#post), [To (post)](#an-post).

<a id="volltext"></a>**Full text** (*Volltext*) · ✗ technical term · everyone  
The searchable text in the documents – from the file's text layer or from text recognition.  
See also: [Text recognition](#texterkennung), [Advanced search](#erweiterte-suche).

<a id="allgemeine-suche"></a>**General search** (*Allgemeine Suche*) · ~ with explanation · everyone  
The search across all folder types – the search box at the top and the advanced search without a chosen folder type – and the sources of “Ask your library”. A folder type can be left out of it (“Show in the general search” off, e.g. pure choice lists like “Contract type”); if you choose it in the advanced search, it is found.  
See also: [Search box at the top](#suchfeld-oben), [Advanced search](#erweiterte-suche), [Folder type](#mappentyp).

<a id="historie"></a>**History** (*Historie*) · ✓ everyday word · everyone  
The story of a folder – changes before and after, documents, bin, notes, tasks. The technical operating log, on the other hand, is called "log".

<a id="im-notfall"></a>**In an emergency** (*Im Notfall*) · ✓ everyday word · everyone  
A page on a person's folder (menu "Folder") that gathers what relatives need in an emergency – directives, powers of attorney and cards from packages that point to the person and still apply, with where the original is, who knows the place and who holds power of attorney, and below that whom to call. Prints on one page. Not the emergency sheet of the Workbench, which is about the key and the backup. Elsewhere also called: emergency folder, emergency binder.  
See also: [Emergency sheet](#notfallblatt).

<a id="brief-aus-vorlage"></a>**Letter from template** (*Brief aus Vorlage*) · ✓ everyday word · everyone  
A template and the details of a folder become a letter as a PDF (Folder ▾ → Letter from template …) – with letterhead, address, date and subject, e.g. a cancellation for a contract. Only what the person may see is filled in, never passwords; if something is missing, the letter shows a visible gap such as [Contract number]. File as a document or download.  
See also: [Template](#vorlage), [Own organisation](#eigene-organisation).

<a id="link"></a>**Link (address)** (*Link*) · ✓ everyday word · everyone  
An address of a view or folder, e.g. via "Copy link" – also readable via folder type and field values. In the German interface, "Link" only stands for addresses; fields that point to folders are called Verweis.

<a id="erwahnung"></a>**Mention** (*Erwähnung*) · ✓ everyday word · everyone  
Naming a folder with @ in formatted text or a note – a user is the special case with an account. A mentioned user gets a task; for other folders, those who have it as a favourite hear about it. The current title is shown.

<a id="zusammenfuhren"></a>**Merge** (*Zusammenführen*) · ✗ technical term · everyone  
Turning two folders of the same type that were created twice into one. Documents, notes, tasks and references move to the folder that stays; the other goes to the bin.  
See also: [Bin](#papierkorb), [Link (field)](#verweis).

<a id="neue-post"></a>**New post** (*Neue Post*) · ✓ everyday word · everyone  
The view with post that has not yet been assigned or completed. Whoever is given post additionally has the task "Post for you".

<a id="notiz"></a>**Note** (*Notiz*) · ✓ everyday word · everyone  
A comment on a folder.

<a id="gegenseite"></a>**Other party** (*Gegenseite*) · ~ with explanation · administration  
The other side on a paper, that is, the one that does not belong to us. If the issuer is the own organisation or a person with an account, it is the recipient, otherwise the issuer. Titles and result lists can name it (placeholder and column "Other party"); the folder type sets which fields hold issuer and recipient.  
See also: [Own organisation](#eigene-organisation), [Title](#titel), [Result list](#trefferliste).

<a id="ubergeordnete-mappe"></a>**Parent folder** (*Übergeordnete Mappe*) · ✓ everyday word · everyone  
The folder a part belongs to – such as the invoice of its items. The parts are shown at it (usually as a table), new ones are created there, and they go with it when it is deleted and restored.  
See also: [Part](#teil).

<a id="teil"></a>**Part** (*Teil*) · ✓ everyday word · everyone  
A folder that always belongs to another one and only appears there – such as an invoice item at its invoice. Parts are not shown in views, search and "Recently opened"; what is in a part finds the parent folder ("found in …") if you may read both. If you open a part directly, "Part of …" is shown at the top. Deleted and restored with the parent folder. No protection – it remains reachable through the API, export and links.  
See also: [Parent folder](#ubergeordnete-mappe), [Is part of another folder](#ist-teil-einer-anderen-mappe), [Table](#tabelle).

<a id="weitergeben"></a>**Pass on** (*Weitergeben*) · ✓ everyday word · everyone  
Transferring a task to another user or to a role.

<a id="anheften"></a>**Pin** (*Anheften*) · ✓ everyday word · everyone  
Put a folder on your own home page as a tile ("Pin to home page" in the "Folder ▾" menu). The tile shows the folder and the folders linked to it – only as long as you may read it. Views are pinned in the tree on the left.  
See also: [Customise home page](#startseite-anpassen), [Favourites](#favoriten).

<a id="geplant"></a>**Planned** (*Geplant*) · ✓ everyday word · everyone  
Area at the top of a folder with everything still to come there – reminders, follow-ups and other runs from automation templates. What has run disappears and is in the history. “paused” means the person who set it up may no longer carry it out; the administrators see this.  
See also: [Reminder](#erinnerung), [Automation template](#automatisierungsvorlage).

<a id="post"></a>**Post** · ✓ everyday word · everyone  
Everything that comes into Ablago or goes out – scan, upload, email. Post is a system folder type with channel, direction and status. Elsewhere also called: inbox, letters.  
See also: [New post](#neue-post), [Assign](#zuordnen), [Channel](#kanal), [Direction (post)](#richtung-post), [Status (post)](#stand-post).

<a id="vorschaubild"></a>**Preview** (*Vorschaubild*) · ✓ everyday word · everyone  
A small image of the first page next to a PDF or image in the document list; created in the background and not backed up.  
See also: [Document](#dokument).

<a id="beleg"></a>**Receipt** (*Beleg*) · ✓ everyday word · everyone  
A folder listed under "Receipts" of another folder because it refers to it – e.g. wage tax certificate, donation receipt or invoice on the tax year (Finances package). "Download for your taxes" (Folder ▾) gives all receipts of a tax year as a ZIP file – one directory per type, the archive version if there is one, plus an overview as CSV and PDF with date, issuer, type and amount. Needs the export right. Elsewhere also called: tax documents, documents for the tax adviser, proof.  
See also: [Links (tab)](#verknupfungen), [Export](#export), [Archive version](#archivfassung).

<a id="erinnerung"></a>**Reminder** (*Erinnerung*) · ✓ everyday word · everyone  
A to do set by hand for a particular day (folder ▾ → Remind). Until that day it is listed on the folder under “Planned”; technically a run of the automation template “Remind”. Elsewhere also called: follow-up, resubmission.  
See also: [Planned](#geplant), [Automation template](#automatisierungsvorlage).

<a id="dokumente-anfordern"></a>**Request documents** (*Dokumente anfordern*) · ✓ everyday word · everyone  
Under New post, create an upload link through which others send files without an account. They arrive as new post for the chosen person.  
See also: [Upload link](#hochlade-link), [New post](#neue-post).

<a id="suchfeld-oben"></a>**Search box at the top** (*Suchfeld oben*) · ✓ everyday word · everyone  
The one search box in the header, on every page of the Library. Enter shows all hits in the advanced search; in a view it filters the list and shows the scope as a chip “in: …”.  
See also: [Advanced search](#erweiterte-suche), [View](#ansicht).

<a id="vertretung"></a>**Stand-in** (*Vertretung*) · ✓ everyday word · everyone  
A user takes over another's tasks during an absence. The stand-in gets a task of the kind "Stand-in" for this.

<a id="stand-post"></a>**Status (post)** (*Stand (Post)*) · ✓ everyday word · everyone  
How far post has been handled – New (not yet handled), Assigned (is with a matching folder) or Done (nothing more to do).  
See also: [Post](#post), [New post](#neue-post).

<a id="ubernehmen-aufgabe"></a>**Take over (task)** (*Übernehmen (Aufgabe)*) · ✓ everyday word · everyone  
Making a task for a role your own. It disappears for the others, and the folder says who is taking care of it.  
See also: [Task for a role](#aufgabe-fur-eine-rolle), [Pass on](#weitergeben).

<a id="aufgabe"></a>**Task** (*Aufgabe*) · ✓ everyday word · everyone  
Something a person should do on a folder. Kinds are Doesn't fit, Mention, Assigned (given by hand), Post for you, Deadline, Reminder, stand-in and Access request.  
See also: [To do](#zu-erledigen), [Deadline](#frist), [Reminder](#erinnerung), [Job](#auftrag).

<a id="aufgabe-fur-eine-rolle"></a>**Task for a role** (*Aufgabe für eine Rolle*) · ✓ everyday word · everyone  
A task that goes to a role instead of a person, e.g. to “Accounting”. All members see it under “To do”; whoever completes it completes it for everyone.  
See also: [Task](#aufgabe), [Role](#rolle), [Take over (task)](#ubernehmen-aufgabe).

<a id="kachel"></a>**Tile** (*Kachel*) · ✓ everyday word · everyone  
A field on the home page (and the workbench overview) with a number or a short list and one click behind it, e.g. "To do" or a view.  
See also: [Customise home page](#startseite-anpassen).

<a id="an-post"></a>**To (post)** (*An (Post)*) · ✓ everyday word · everyone  
Who incoming post is for – a person (user) or a role. While the post is new, it is listed there under “To do” with the task “Post for you”; for a role all members see it, and one of them completes it for everyone. The addresses of a sent email are in “To (address)”. Formerly the field was called “For”.  
See also: [Post](#post), [From (post)](#von-post), [Task for a role](#aufgabe-fur-eine-rolle).

<a id="zu-erledigen"></a>**To do** (*Zu erledigen*) · ✓ everyday word · everyone  
The top view – as a list, the folders where I should do something (my open tasks); as month and year, my dates in a calendar. Elsewhere also called: to-do list, task list.  
See also: [Task](#aufgabe), [Deadline](#frist).

<a id="zum-nachsehen"></a>**To review** (*Zum Nachsehen*) · ~ with explanation · everyone  
List in the Library with everything Ablago applied on its own with “Do everything, I check afterwards” – post assigned, empty fields filled, folder created –, newest first, with the reason and source. Each entry has “Correct” and “Undo”, plus “All correct” for the whole list; confirming is optional, an entry disappears by itself after 30 days. From, Date and Subject of a letter only appear with “Show everything”. On the left among the views while something is open, and as a notice on the home page.  
See also: [What Ablago may do](#was-ablago-darf), [New post](#neue-post), [History](#historie).

<a id="hochlade-link"></a>**Upload link** (*Hochlade-Link*) · ~ with explanation · everyone  
A link with an expiry date, a maximum number of files and optionally a password. Whoever has it only sees the name of the Library and the text of the requesting person and can upload files – nothing from the Library itself. Can be revoked at any time; every upload is recorded in the post's history and in the log.  
See also: [Request documents](#dokumente-anfordern), [New post](#neue-post).

## Administration (workbench) {#verwaltung-werkbank}

<a id="verlauf"></a>**Activity** (*Verlauf*) · ~ with explanation · administration  
Tab on the page of a package with code (Workbench → Packages → package → Activity), kept by Ablago itself – what Ablago delivered to the package, how it went (ok, error, time or memory limit reached), duration, memory, network calls, the package's log lines as well as installing, updating, changed settings and trying out. At the top the load of the last 7 or 30 days with a traffic light (“running smoothly”, “often reaches its limits”, “fails often”). Never content from documents; entries are kept for 30 days. A folder's story, on the other hand, is called history.  
See also: [Package runner](#paket-laufer), [History](#historie), [Log](#protokoll).

<a id="verwaltungsmodus"></a>**Administration mode** (*Verwaltungsmodus*) · ~ with explanation · administration  
A mode you switch on deliberately to administer Ablago, via "Administer Ablago" in the menu under your own name. You see all folders, and whatever you open that you otherwise couldn't see is recorded in its history. It ends at midnight at the latest.  
See also: [Administration right](#verwaltungsrecht), [Workbench](#werkbank).

<a id="verwaltungsrecht"></a>**Administration right** (*Verwaltungsrecht*) · ✓ everyday word · everyone  
Allows setting up Ablago in administration mode – entirely ("Full administration") or for individual areas. In everyday use the folder type rules apply to this person too. At least one person always has "Full administration".  
See also: [Administration mode](#verwaltungsmodus), [Workbench](#werkbank).

<a id="administrator"></a>**Administrator** · ✓ everyday word · everyone  
There is no separate account or role "Administrator" any more. What is usually meant is a person with administration rights; they only see all folders in administration mode.  
See also: [Administration right](#verwaltungsrecht), [Administration mode](#verwaltungsmodus).

<a id="archivmodus"></a>**Archive mode** (*Archivmodus*) · ~ with explanation · administration  
A setting per folder type for retention obligations – with versions and a deletion lock until the end of the period. The period stays with the folder even if you change the setting later.

<a id="automatisierungsvorlage"></a>**Automation template** (*Automatisierungsvorlage*) · ~ with explanation · administration  
An automation with gaps that you apply to one folder – “Assign task”, “Remind”, “Follow-up”. It runs straight away, on the chosen date or in a number of days, weeks or months (fixed or as a suggestion that can be changed when applying), asks for recipient, text or date when applied and only knows the “Task / notification” card. An applied template (folder run) runs with the rights of the person who set it up – checked when it runs. Workbench → Build the library → Automation templates.  
See also: [Planned](#geplant), [Reminder](#erinnerung), [Package](#paket).

<a id="plakette"></a>**Badge** (*Plakette*) · ~ with explanation · administration  
A mark on a package in the line "Checks" under Workbench → Packages, e.g. "maintained by the Ablago project", "works with Ablago …" or "Orphaned". The catalogue adds the badges itself every day; nobody rates a package with them.  
See also: [Package](#paket), [Package catalogue](#paketkatalog).

<a id="betrieb"></a>**Business** (*Betrieb*) · ✓ everyday word · administration  
The level under "Customise the workbench" for businesses with several people – everything from "Self-employed" plus themes.  
See also: [Customise the workbench](#werkbank-anpassen), [Level](#stufe).

<a id="aufruf-von-auen"></a>**Call from outside** (*Aufruf von außen*) · ~ with explanation · administration  
When card of an automation with its own address and secret – another system (monitoring, home automation) triggers it by POST with a signature. The administration creates the address explicitly; the response only says "accepted". Parameters sent along are available as placeholders, only as text. The Workbench overview and the emergency sheet list all addresses that accept calls.  
See also: [Workbench card](#werkbank-karte), [Emergency sheet](#notfallblatt).

<a id="kann-aus-post-angelegt-werden"></a>**Can be created from post** (*Kann aus Post angelegt werden*) · ~ with explanation · administration  
Tick in the basics of a folder type. Only folder types with it can be chosen under "Where does this belong?" when a document is taken over from the post – for everyone who may create folders there. On by default for folder types with a documents tab; never for system folder types.  
See also: [Folder type](#mappentyp), [Post](#post), [How to recognise it](#woran-man-ihn-erkennt).

<a id="umbau"></a>**Conversion** (*Umbau*) · ~ with explanation · administration  
A package update that moves existing folder types into another package – with all folders and values. A type is taken over (same ID) or merged into another; whatever fits no field is kept in a note. With preview and questions, only "Full administration", all or nothing. Permissions never become broader.  
See also: [Package](#paket), [Publisher](#herausgeber).

<a id="beim-auswahlen-ubernehmen"></a>**Copy when selected** (*Beim Auswählen übernehmen*) · ~ with explanation · administration  
Setting on a link field – pairs "field of the referenced folder → field of this folder". When a folder is chosen, Ablago suggests its values in empty fields, marked "suggested from …" (e.g. the notice period from the contract type). Never overwrites, never passwords, only values you may read.  
See also: [Fill from document](#aus-dokument-fullen).

<a id="werkbank-anpassen"></a>**Customise the workbench** (*Werkbank anpassen*) · ~ with explanation · administration  
Sets which areas are on the left of the workbench – following a level ("Beginner", "Household", "Self-employed", "Business" or "Everything") and with exceptions. Groups and areas can be sorted by dragging. The setting applies to everyone who administers; each person only sees their own areas. Hiding doesn't switch anything off. New installations start with the level from the setup wizard; installations from before this setting show everything.  
See also: [Workbench](#werkbank), [Overview](#ubersicht), [Level](#stufe).

<a id="tagliche-zusammenfassung"></a>**Daily summary** (*Tägliche Zusammenfassung*) · ✓ everyday word · everyone  
An email that lists a user's open tasks once a day – only if they have some and aren't absent. Whoever administers Ablago switches it on under Workbench → Settings → Notifications and tasks; everyone chooses the time and weekdays under My account.  
See also: [Task](#aufgabe), [To do](#zu-erledigen).

<a id="demo-daten"></a>**Demo data** (*Demo-Daten*) · ✓ everyday word · administration  
Consistent, invented documents to try out, from the public demo set (dms-grundlagen, CC BY 4.0) – folders and post of a persona or life story, the packages needed come along. In "New post" the right folder is suggested. Gone again in one click; your own data and what you changed stay. Replaces the former example Library.  
See also: [Persona](#persona), [Life story](#lebenslauf), [Sample folder](#beispiel-mappe), [Load test data](#lasttest-daten).

<a id="design"></a>**Design** · ✓ everyday word · administration  
What the interface looks like – logo, lettering, colours (light, dark, high contrast or following the device) and your own CSS. Whoever administers Ablago creates designs under Workbench → Designs and set the default; every user chooses theirs under My account in "Appearance".  
See also: [Appearance](#darstellung).

<a id="ziel-nach-auen"></a>**Destination outside** (*Ziel nach außen*) · ~ with explanation · administration  
Approved beginning of an address (host and path) to which the Then card "Call URL" of an automation may report – under Workbench → Automations → Destinations outside. Only https; "On the home network" explicitly also allows http and devices on your own network. Ablago does not call other addresses and never follows redirects. The emergency sheet lists the hosts.  
See also: [Call from outside](#aufruf-von-auen), [Emergency sheet](#notfallblatt).

<a id="ausfuhrliche-suche"></a>**Detailed search** (*Ausführliche Suche*) · ✓ everyday word · administration  
The search box at the top, in the header of the Workbench. It searches the path, explanation and value of the settings and the manual, shows a preview and jumps to the setting. In an area it searches there first (“in: Packages”). In the Library the search form is called Advanced search.  
See also: [Quick search](#schnellsuche), [Search box at the top](#suchfeld-oben).

<a id="expertenmodus"></a>**Expert mode** (*Expertenmodus*) · ✗ technical term · advanced users  
An expandable section under Workbench → Packages, directly below the buttons. Expanded, it shows "Further sources" and "Upload package" – for package developers and Ablago without the internet. Collapsed at first; the browser remembers per user whether it is open.  
See also: [Package](#paket), [Package catalogue](#paketkatalog).

<a id="aus-dokument-fullen"></a>**Fill from document** (*Aus Dokument füllen*) · ~ with explanation · administration  
Tick on a field – the button "Fill in from document" may fill this field from a photo or document as a suggestion. With kind ("What is in the field?") and recognition hint.  
See also: [Use to find existing folders](#zum-wiederfinden-nutzen).

<a id="kennenlernen"></a>**Getting to know you** (*Kennenlernen*) · ✓ everyday word · administration  
A short conversation at the start. Ablago asks a few questions and then prepares things to match. A package brings the questions, one per country and kind of use. Countries without questions of their own get general ones. Single questions can be passed on to someone who knows more.  
See also: [Package](#paket).

<a id="trefferquote"></a>**Hit rate** (*Trefferquote*) · ~ with explanation · administration  
How often Ablago's suggestions fitted when mail was assigned – folder type, folder and fields, the last 30 days. It is based on the correction log, which stores only names of folder types and fields, no values (#1676).  
See also: [Self-test](#selbsttest).

<a id="woran-man-ihn-erkennt"></a>**How to recognise it** (*Woran man ihn erkennt*) · ~ with explanation · administration  
Short sentence in the basics of a folder type (at most 300 characters), e.g. "Contains invoice number, amount and payment deadline". Helps recognition assign a document to the right folder type. The description is for people, this sentence for recognition.  
See also: [Can be created from post](#kann-aus-post-angelegt-werden).

<a id="wenn-karte-eines-pakets"></a>**If card of a package** (*Wenn-Karte eines Pakets*) · ~ with explanation · administration  
If card that a package with code declares in its manifest (e.g. "New invoice recognised") and only triggers itself through its service account. In the editor it is listed under "Package: name"; values sent along are available as placeholders, only as declared. With declared folder types, each trigger names a folder the package may read. If the package no longer offers the card, automations on it are switched off.  
See also: [Call from outside](#aufruf-von-auen), [Run package on schedule](#paket-nach-zeitplan-ausfuhren), [Service account](#dienstkonto).

<a id="von-ablago-mitgeliefert"></a>**Included with Ablago** (*Von Ablago mitgeliefert*) · ~ with explanation · administration  
Section under Workbench → Packages for what Ablago itself does with documents – text from PDF and text recognition, archive version (PDF/A), convert, edit PDF, letter layout, read e-invoice. Each is shown like a package, with a switch on/off and its settings; it cannot be removed. If a package can do a task too, you choose under "Who does this?" who does it.  
See also: [Package](#paket).

<a id="auskunft"></a>**Information request** (*Auskunft*) · ~ with explanation · everyone  
The answer to a person's question which data Ablago holds about them (Art. 15 GDPR). The administrator creates it in the Workbench and delivers it; the deadline is one month. When "Export my data" is off, a person asks for it themselves in My account with "Request information".  
See also: [My account](#mein-konto).

<a id="eingangsordner"></a>**Intake folder** (*Eingangsordner*) · ~ with explanation · administration  
A folder that Ablago watches, e.g. for "Scan to Folder". Every file in it becomes post.

<a id="ist-teil-einer-anderen-mappe"></a>**Is part of another folder** (*Ist Teil einer anderen Mappe*) · ~ with explanation · administration  
Tick in the basics of a folder type with the link field through which the folder belongs ("Belongs to it through"). Its folders are then parts, e.g. invoice items of an invoice – only at the parent folder, without a view of their own, not in search and "+ New". The field becomes required; no chains. The type takes over the read permissions of the parent once as a default when it is switched on; later changes there do not apply. In the package format gehoertZu.  
See also: [Part](#teil), [Parent folder](#ubergeordnete-mappe), [Table](#tabelle), [Folder type](#mappentyp).

<a id="stufe"></a>**Level** (*Stufe*) · ✓ everyday word · administration  
How much the Workbench bar shows – five levels, each includes the previous one - Beginner (only the essentials), Household, Self-employed, Business and Everything. Only order in the bar, not a permission. Replaces the former expert mode of the Workbench.  
See also: [Customise the workbench](#werkbank-anpassen), [Household](#haushalt), [Business](#betrieb).

<a id="lebenslauf"></a>**Life story** (*Lebenslauf*) · ~ with explanation · administration  
A piece of a persona's story in the demo data, e.g. "Mobile contract" – with the letters, invoices and emails that belong to it, and the folders they belong in.  
See also: [Demo data](#demo-daten), [Persona](#persona).

<a id="postfach"></a>**Mailbox** (*Postfach*) · ~ with explanation · administration  
A connected email account (IMAP) from which Ablago fetches post.

<a id="darf-an-dienste-im-netz-gehen"></a>**May go to services on the network** (*Darf an Dienste im Netz gehen*) · ~ with explanation · administration  
Tick on the folder type, in the Permissions section right below “Default” – content of this folder type may leave Ablago through a package with network access, for example for “Ask your library” or a translation. Without the tick the folder type stays in Ablago. Applies to every package with network access that receives content, not only AI. Short form in lists “allowed on the network” or “stays in Ablago”. Not a permission rule – those decide who sees a folder, the tick decides where content flows.  
See also: [What Ablago may do](#was-ablago-darf), [Permissions](#berechtigungen), [Package](#paket).

<a id="namensregel"></a>**Naming rule** (*Namensregel*) · ~ with explanation · administration  
A template on a documents tab that names new documents there – such as {datum} {von} {betreff}. Placeholders as in the title template, plus the folder title, the date the document arrived and the previous file name. Applies when uploading in the folder and when filing from the post; the extension stays and the original name is kept. "Name by rule" in a document's menu renames existing documents. Elsewhere also called: naming scheme, file naming pattern.  
See also: [Placeholder](#platzhalter), [Tab](#register).

<a id="nummernkreis"></a>**Number sequence** (*Nummernkreis*) · ✗ technical term · administration  
Sequential numbers following a pattern such as {jjjj}-R{zaehler:4} (giving e.g. 2026-R0001), for instance for invoice numbers.

<a id="herkunft-eines-benutzers"></a>**Origin (of a user)** (*Herkunft (eines Benutzers)*) · ~ with explanation · administration  
Where a user comes from – "Local", meaning created in Ablago, or the name of the provider they sign in with.

<a id="sonst"></a>**Otherwise** (*Sonst*) · ~ with explanation · administration  
Fourth area of an automation – cards that run if the And conditions are not met (the same cards as under Then). Per run either Then or Otherwise runs.  
See also: [Workbench card](#werkbank-karte), [Automation template](#automatisierungsvorlage).

<a id="ubersicht"></a>**Overview** (*Übersicht*) · ✓ everyday word · administration  
The first page of the workbench – what needs doing in Ablago right now, with notices, status and inventory.  
See also: [Workbench](#werkbank).

<a id="paket"></a>**Package** (*Paket*) · ~ with explanation · administration  
An installable bundle of folder types, views and examples from a package catalogue, e.g. "Basis". An update brings what is new or different in the package; whatever the administration changed itself stays. What is dropped or converted, the preview shows beforehand.  
See also: [Package catalogue](#paketkatalog), [Expert mode](#expertenmodus), [Package runner](#paket-laufer), [Publisher](#herausgeber).

<a id="paketkatalog"></a>**Package catalogue** (*Paketkatalog*) · ~ with explanation · administration  
The list of packages a DMS can install (a file katalog.json on the internet). Ablago queries the official catalogue at the push of a button ("Fetch catalogue", with installed packages "Look for new versions"), by itself only with "Do everything, I check afterwards" if a letter needs a missing package. Further catalogues are entered in expert mode under "Further sources".  
See also: [Package](#paket), [Expert mode](#expertenmodus), [What comes with it](#was-mitkommt).

<a id="paket-laufer"></a>**Package runner** (*Paket-Läufer*) · ✗ technical term · advanced users  
The part of Ablago that runs the code of packages – isolated in its own process, with limits for memory and time and only with the permissions the administration confirmed during installation. The code only reaches the network and the internet at the addresses the package names – the preview shows this as "no access to network and internet" or "access to network/internet only to …". Its status is shown under Workbench → Packages → package in the section "Package runner".  
See also: [Package](#paket), [Service account](#dienstkonto).

<a id="passkey"></a>**Passkey** · ~ with explanation · everyone  
Signing in without a password, with the fingerprint, face or PIN of a phone or computer. Only works for the address of Ablago it was created under, and only over HTTPS. Several per person; also as a second factor and for signing in again.  
See also: [Two-factor sign-in](#zwei-faktor-anmeldung).

<a id="kennworthinweis"></a>**Password hint** (*Kennworthinweis*) · ✓ everyday word · everyone  
An optional reminder for your own password. Appears only after a wrong password when signing in, at most 120 characters, and must not contain the password.  
See also: [Sign-in protection](#schutzart).

<a id="berechtigungen"></a>**Permissions** (*Berechtigungen*) · ✓ everyday word · administration  
Who may do what. On the folder type – create, read, edit, delete, see passwords – with a default plus rules; on the view – see, create, export – inherited by the sub-views. They don't apply to administrators.

<a id="persona"></a>**Persona** · ~ with explanation · administration  
An invented person or business in the demo data, e.g. Lena with her family or the Brandt joinery, with all their life stories.  
See also: [Demo data](#demo-daten), [Life story](#lebenslauf).

<a id="platzhalter"></a>**Placeholder** (*Platzhalter*) · ~ with explanation · administration  
A field or value in curly brackets that Ablago fills in when applying – such as {titel} or {kuendigung} in the title template, a combined field, an automation or an automation template. Below the text they are listed with understandable names to click, grouped by “General” and folder type; a click inserts them at the cursor.  
See also: [Automation template](#automatisierungsvorlage).

<a id="vorgabe"></a>**Preset** (*Vorgabe*) · ~ with explanation · administration  
A folder a package brings to keep – such as the contract types "Electricity" or "Rent" from the Contracts package, often with templates. Always comes along, carries the marking "Preset from the package …" and is otherwise an ordinary folder. Updates only bring new versions as long as nobody has changed it; whatever was deleted stays deleted. Unlike an example (invented data to try out, on request, removable).  
See also: [Package](#paket), [Sample folder](#beispiel-mappe), [Template](#vorlage).

<a id="storung"></a>**Problem** (*Störung*) · ✓ everyday word · administration  
Fetching a mailbox is currently failing – shown in red in the area "Status" with "Failing since …" and the way to fix it. Once fetching works again, it becomes an earlier problem with "resolved on …", quiet and collapsed.  
See also: [Mailbox](#postfach).

<a id="herausgeber"></a>**Publisher** (*Herausgeber*) · ~ with explanation · administration  
Who publishes a package, as a reversed domain, e.g. app.ablago for the official packages. It is shown next to the name, e.g. "Contracts · app.ablago". Ablago never replaces an installed package with one of the same ID from a different publisher.  
See also: [Package](#paket), [Package catalogue](#paketkatalog).

<a id="schnellsuche"></a>**Quick search** (*Schnellsuche*) · ✓ everyday word · administration  
The small search box on the left in the Workbench's bar. A few letters lead to an area or a setting.  
See also: [Detailed search](#ausfuhrliche-suche).

<a id="stichtag"></a>**Reference date** (*Stichtag*) · ~ with explanation · administration  
The date field from which the period runs in archive mode – until 31.12. of its year plus the years. If it is empty, the folder's creation date counts or, with "doesn't expire yet", the period only starts once it is filled in.  
See also: [Archive mode](#archivmodus).

<a id="region"></a>**Region** · ~ with explanation · administration  
Where the Library is at home – country, state and time zone (Workbench → Settings → Language and region). Public holidays, "today" for deadlines and all times of reminders, schedules and the Daily summary follow it.  
See also: [Daily summary](#tagliche-zusammenfassung).

<a id="fehler-nachstellen"></a>**Reproduce a problem** (*Fehler nachstellen*) · ~ with explanation · administration  
Whoever administers Ablago temporarily works under another user's account to see a problem. "Back to your own account" returns.

<a id="aufbewahrung-abgelaufen"></a>**Retention expired** (*Aufbewahrung abgelaufen*) · ✓ everyday word · administration  
The list of folders whose retention period has expired (Workbench → Users and security).

<a id="rolle"></a>**Role** (*Rolle*) · ~ with explanation · administration  
A group of users, e.g. "Parents". The basis for permission rules. Not to be confused with the system role.  
See also: [System role](#systemrolle).

<a id="regel"></a>**Rule** (*Regel*) · ~ with explanation · administration  
An if-then building block of the permissions – a condition, then grant or withdraw a permission, optionally with stop.

<a id="paket-nach-zeitplan-ausfuhren"></a>**Run package on schedule** (*Paket nach Zeitplan ausführen*) · ~ with explanation · administration  
Then card of an automation with the trigger "Schedule" – it tells a package that its time has been reached (e.g. "Check contracts daily" at 5 a.m.) so that it recalculates something that depends only on the date. The package works with its own rights; an automation supplied with a package only calls its own package.  
See also: [Package](#paket), [Calculated field](#berechnetes-feld), [Switched on straight away](#gleich-eingeschaltet).

<a id="beispiel-mappe"></a>**Sample folder** (*Beispiel-Mappe*) · ✓ everyday word · administration  
A folder with invented data that a package creates on request when installing (tick "Create sample folders"), so you can see what belongs in a folder – to try out, not to keep. Unchanged examples can be removed again together with their documents. Unlike a preset.  
See also: [Package](#paket), [Preset](#vorgabe), [Demo data](#demo-daten), [Load test data](#lasttest-daten).

<a id="suche-und-volltext"></a>**Search and full text** (*Suche und Volltext*) · ~ with explanation · administration  
Former workbench area under Post and incoming for text recognition, archive version, typos and the way to the synonyms. Today the page is called "Text from PDF and text recognition" and is under Packages → Included with Ablago; archive version and other file types have their own pages there. Combined the former areas "Text recognition" and "Search".  
See also: [Included with Ablago](#von-ablago-mitgeliefert).

<a id="selbsttest"></a>**Self-test** (*Selbsttest*) · ✗ technical term · advanced users  
Measures in expert mode of the page "Text from PDF and text recognition" how well Ablago recognises your own Library. For each filed folder Ablago pretends its documents are new mail and compares folder type and fields with what is filed. Read-only, numbers only, nothing leaves the device (#1675).  
See also: [Hit rate](#trefferquote), [Expert mode](#expertenmodus).

<a id="dienstkonto"></a>**Service account** (*Dienstkonto*) · ~ with explanation · administration  
The account with which a package with code works in Ablago, e.g. "Package Text recognition". It never signs in, isn't listed under Users, never deletes and only has the permissions from the package. In the history it appears where the package changed something.  
See also: [Package runner](#paket-laufer), [User](#benutzer).

<a id="dienste-im-netz"></a>**Services on the network** (*Dienste im Netz*) · ~ with explanation · administration  
What a package asks for outside Ablago – on the internet or in your home, such as an AI assistant, a language model on the NAS, a mail sending service or the lookup at the German Federal Motor Transport Authority. Singular “service on the network”. A specific service is named after its package (“KBA lookup”, “AI assistant”). Packages that use services on the network only get content from folder types that may go out according to the fine-tuning under “What Ablago may do”; it says “All”, “None” or, for example, “All except 3”.  
See also: [May go to services on the network](#darf-an-dienste-im-netz-gehen), [What Ablago may do](#was-ablago-darf), [Package](#paket).

<a id="anmeldeschutz"></a>**Sign-in protection** (*Anmeldeschutz*) · ~ with explanation · administration  
Lock after failed attempts, blocked IP addresses, requirements for two-factor sign-in and for passkeys, and sign-in via a provider.

<a id="schutzart"></a>**Sign-in protection** (*Schutzart*) · ~ with explanation · everyone  
How an account is protected when signing in – with email address and password, with a password only, or deliberately without a password (only while there is exactly one account). On screen as the question "How do you sign in?" during setup and in the workbench under Sign-in protection.  
See also: [Password hint](#kennworthinweis), [Passkey](#passkey).

<a id="anmeldung-uber-einen-anbieter"></a>**Sign-in via a provider** (*Anmeldung über einen Anbieter*) · ~ with explanation · everyone  
Signing in with someone else's account, e.g. Microsoft 365 (OpenID Connect).

<a id="gleich-eingeschaltet"></a>**Switched on straight away** (*Gleich eingeschaltet*) · ~ with explanation · administration  
An automation supplied with a package whose switch the package sets to “on” when installing. All supplied automations are always created; the administration chooses with the switches which run straight away. An update never changes on or off afterwards.  
See also: [Package](#paket), [Run package on schedule](#paket-nach-zeitplan-ausfuhren).

<a id="systemrolle"></a>**System role** (*Systemrolle*) · ~ with explanation · administration  
The fixed role "Member" that every person has. Administering is a right of the person.  
See also: [Role](#rolle), [Administration right](#verwaltungsrecht).

<a id="vorlage"></a>**Template** (*Vorlage*) · ✓ everyday word · administration  
Plain text (Markdown) with placeholders such as {vertragsnummer}, e.g. a cancellation letter on a contract type. Packages bring templates with their presets; they are stored as a document in the folder's tab. No HTML, no images, links only https://. "Letter from template" (Folder ▾) turns it into a PDF letter with the folder's details.  
See also: [Preset](#vorgabe), [Package](#paket), [Letter from template](#brief-aus-vorlage).

<a id="testlauf"></a>**Test run** (*Testlauf*) · ~ with explanation · administration  
Checks which permissions a particular user ends up with.

<a id="texterkennung"></a>**Text recognition** (*Texterkennung*) · ~ with explanation · administration  
Recognises text in images and scanned PDFs so that it becomes searchable.

<a id="probelauf"></a>**Trial run** (*Probelauf*) · ~ with explanation · administration  
Trying out an automation with a chosen folder without anything being changed or anyone being notified – Ablago only shows what would happen. For an automation template, “Try it out” opens the same dialog as on the folder, marked “Trial – nothing is created”, and then shows what the recipients would see. For packages that offer it, the tab is also called “Try out” – upload a document and see what the package would do with it (in trial mode the package may not write anything, the file is discarded afterwards).  
See also: [Test run](#testlauf).

<a id="zwei-faktor-anmeldung"></a>**Two-factor sign-in** (*Zwei-Faktor-Anmeldung*) · ~ with explanation · everyone  
An additional code from an app when signing in.

<a id="zum-wiederfinden-nutzen"></a>**Use to find existing folders** (*Zum Wiederfinden nutzen*) · ~ with explanation · administration  
Tick on a field – Ablago uses this value to find existing folders again in a document, e.g. customer number, contract number, invoice number or registration number. This results in suggestions with evidence ("How Ablago recognises it") and the warning if a folder already exists. Independent of "Unique".  
See also: [Fill from document](#aus-dokument-fullen).

<a id="benutzer"></a>**User** (*Benutzer*) · ✓ everyday word · everyone  
An account with which someone signs in. Stored as a system folder in Ablago. People and companies you deal with (contacts) are not users, but ordinary folders of the folder type "Person" or "Organisation" from the package Basis.

<a id="benutzer-aufgaben"></a>**User tasks** (*Benutzer-Aufgaben*) · ~ with explanation · administration  
The overview of all users' open tasks for passing them on (Workbench → Maintenance and troubleshooting → User tasks) – not your own; those are in the Library under "To do".  
See also: [Task](#aufgabe), [To do](#zu-erledigen).

<a id="fassung"></a>**Version (of a setting)** (*Fassung*) · ~ with explanation · administration  
A saved state of an entry in the Workbench – folder type (with its permission rules), view, number sequence, stamp template, mailbox, package settings or automation – with the time, who saved it (a person, a package with its version, an automation, an update of Ablago) and a readable list of changes. Every save creates a version; the same person within 10 minutes stays one. Two versions can be compared and an earlier one restored – which is itself a new version. When an entry is deleted, its last version stays with a deletion note as a record.  
See also: [Version](#version), [Version of Ablago](#version-von-ablago).

<a id="was-ablago-darf"></a>**What Ablago may do** (*Was Ablago darf*) · ~ with explanation · administration  
Two answers for the whole installation – which packages Ablago may use (none, templates only, also helpers that only work here, also helpers that use services on the network) and how much it does on its own (nothing, recognise and propose, do everything). Ablago keeps to this in the server and no longer asks each time within this limit. What comes with Ablago, such as text recognition, works with every answer. Shown as a card at the top of the workbench overview; raising it needs a fresh sign-in.  
See also: [Package](#paket), [Overview](#ubersicht).

<a id="was-mitkommt"></a>**What comes with it** (*Was mitkommt*) · ✓ everyday word · administration  
Everything a package brings – folder types, views, included folders, examples, word lists, automations, automation templates, actions in the "Folder" menu, settings, permissions and network – in the same order as in the catalogue. Shown on the package page and in the preview; on an update, new things are marked "new in this version". Plus the quick guide "How to use it", which Ablago shows once right after the installation.  
See also: [Package](#paket), [Package catalogue](#paketkatalog).

<a id="windows-hello"></a>**Windows Hello** · ✓ everyday word · everyone  
The Windows sign-in with face, fingerprint or PIN. In the browser it serves as a passkey for Ablago.  
See also: [Passkey](#passkey).

<a id="werkbank-karte"></a>**Workbench card** (*Werkbank-Karte*) · ~ with explanation · administration  
Card of an automation that concerns the operation of Ablago instead of a folder – When "Error reported", "Log message", "New version available" and Then "Start a backup". The system account "Automation" has precisely defined Workbench permissions for them; only someone who manages the area themselves may set them up.  
See also: [Otherwise](#sonst), [Backup](#sicherung).

## Operation and security {#betrieb-und-sicherheit}

<a id="zugriffsstufe"></a>**Access level** (*Zugriffsstufe*) · ~ with explanation · administration  
For Ablago as a program on the PC – who may reach Ablago, in three levels – only your own Windows user, all users of this PC, or also other devices on the network. Can only be changed when Ablago was started via the Ablago icon.

<a id="zusatzdienst"></a>**Add-on service** (*Zusatzdienst*) · ✗ technical term · administration  
A separate container next to Ablago in the home network for something that does not belong in Ablago's image – such as the e-invoice add-on service with KoSIT's tools (Java) for checking e-invoices and showing them readable. Optional; without it everything stays as before. Ablago reaches it through an internal Docker network and an address in the Workbench.  
See also: [E-invoice](#e-rechnung), [Built-in tool](#eingebautes-werkzeug).

<a id="api"></a>**API** · ✗ technical term · advanced users  
The interface through which programs work with Ablago. Access with a personal API key.

<a id="sicherung"></a>**Backup** (*Sicherung*) · ✓ everyday word · administration  
An encrypted complete backup that can be restored in Ablago. Not an export – not readable without Ablago. With an off-site destination it exists locally, at the destination or in both places; Ablago first fetches an "off-site only" backup back before downloading, checking or restoring it.  
See also: [Restore](#wiederherstellen), [Test restore](#probe-wiederherstellung), [Full export](#vollexport).

<a id="eingebautes-werkzeug"></a>**Built-in tool** (*Eingebautes Werkzeug*) · ~ with explanation · administration  
A program that the Ablago image includes and that Ablago calls itself – for reading PDFs (Poppler) and for editing PDFs (qpdf). The workbench only mentions it if one is missing, then with what follows and what helps (Text from PDF and text recognition, System health).  
See also: [System health](#systemzustand).

<a id="konsole"></a>**Console** (*Konsole*) · ✗ technical term · advanced users  
The command "dms" in the container for emergencies and operation.

<a id="debug-modus"></a>**Debug mode** (*Debug-Modus*) · ✗ technical term · advanced users  
A more detailed technical log for troubleshooting.

<a id="post-einliefern"></a>**Deliver post** (*Post einliefern*) · ~ with explanation · everyone  
Level of a key that an email program gets when it is connected. It may only put emails into New post and read their state, nothing else – no folders, no search, no drive.  
See also: [My devices](#meine-gerate), [API](#api).

<a id="gerat-auf-dem-ablago-lauft"></a>**device Ablago runs on** (*Gerät, auf dem Ablago läuft*) · ✓ everyday word · administration  
The computer Ablago is installed on – a NAS, a mini PC or Raspberry Pi, a rented server or a container at a cloud provider. Texts that hold for every setup call it this; "NAS" is only written where only a NAS is meant (such as its Docker interface), and then next to the way at a cloud provider (its log, its volume).  
See also: [Emergency sheet](#notfallblatt), [Backup](#sicherung), [Log](#protokoll).

<a id="notfallkontakt"></a>**Emergency contact** (*Notfallkontakt*) · ✓ everyday word · administration  
A person you trust who should be asked in an emergency. They appear on the emergency sheet and get a short info email, but no access.  
See also: [Emergency sheet](#notfallblatt).

<a id="notfallblatt"></a>**Emergency sheet** (*Notfallblatt*) · ✓ everyday word · administration  
A PDF with the key and instructions for restoring.

<a id="meine-daten-exportieren"></a>**Export my data** (*Meine Daten exportieren*) · ✓ everyday word · everyone  
A user downloads their own data under My account.

<a id="fingerabdruck"></a>**Fingerprint** (*Fingerabdruck*) · ~ with explanation · administration  
A short check code by which you recognise a key.

<a id="vollexport"></a>**Full export** (*Vollexport*) · ~ with explanation · administration  
All data in open formats, readable even without Ablago – so that nobody is tied to Ablago.

<a id="haushalt"></a>**Household** (*Haushalt*) · ✓ everyday word · administration  
The level under "Customise the workbench" for a household that sets up more itself – folder types, automations, post and search. The whole installation is neutrally called "Library" (Ablage); "Mandant" only appears in the code.  
See also: [Business](#betrieb), [Customise the workbench](#werkbank-anpassen), [Library](#ablage).

<a id="auftrag"></a>**Job** (*Auftrag*) · ✗ technical term · administration  
Work that Ablago does in the background and whose progress you can see, e.g. full export, assigning numbers retrospectively. What is running and what finished recently is listed at the assistant under "Jobs". Only one of these runs at a time; backups and package updates run alongside. Work for people is called a task.

<a id="schlussel"></a>**Key** (*Schlüssel*) · ~ with explanation · administration  
The secret key with which password fields and backups are encrypted. It is never in the database. The fixed name of a field, on the other hand, is called identifier.  
See also: [Fingerprint](#fingerabdruck), [Emergency sheet](#notfallblatt).

<a id="grenzen-und-warnungen"></a>**Limits and warnings** (*Grenzen und Warnungen*) · ✓ everyday word · administration  
The page where you set when Ablago warns or holds back – thresholds for storage space, from when a database access counts as long, prices and budget of the AI (Workbench → Settings → Limits and warnings). System health shows the values in operation.  
See also: [System health](#systemzustand), [Storage space](#speicherplatz).

<a id="lasttest-daten"></a>**Load test data** (*Lasttest-Daten*) · ✓ everyday word · administration  
Many generated folders with random values that the load test creates for its measurements; only in load test mode, not in the workbench. To try Ablago with consistent documents, use the demo data.

<a id="protokoll"></a>**Log** (*Protokoll*) · ~ with explanation · advanced users  
The server's running operating log with modules and levels (Workbench → Log). A folder's story, on the other hand, is called history.  
See also: [History](#historie).

<a id="wartungsmodus"></a>**Maintenance mode** (*Wartungsmodus*) · ~ with explanation · administration  
A temporary lock for users with an announcement, e.g. during a restore.

<a id="wartungsoperationen"></a>**Maintenance operations** (*Wartungsoperationen*) · ✗ technical term · administration  
One-off upkeep work, e.g. assigning numbers retrospectively.

<a id="handbuch-mit-bildern"></a>**Manual with images** (*Handbuch mit Bildern*) · ~ with explanation · administration  
The built-in manual under /hilfe/ including screenshots. Ablago ships it without images to stay small; an admin adds the version with images in the Workbench under “Email and address” → Help (download or upload the file). After that every workstation shows the images without going to the internet.  
See also: [Workbench](#werkbank).

<a id="liesmich"></a>**README** (*LIESMICH*) · ✓ everyday word · administration  
The text file in the ZIP that Ablago delivers when a backup is downloaded (README.txt; LIESMICH.txt in German). For people, it gives the date, occasion, version, scope, the fingerprint of the key, the space needed to restore and the checksum – and what to do next. Without personal details, because the ZIP is not encrypted.  
See also: [Backup](#sicherung), [Fingerprint](#fingerabdruck), [Emergency sheet](#notfallblatt).

<a id="meldungen"></a>**Reports** (*Meldungen*) · ✓ everyday word · administration  
What users send via "Report" – errors, package requests and wishes (Workbench → Reports).

<a id="wiederherstellen"></a>**Restore** (*Wiederherstellen*) · ✓ everyday word · administration  
Restoring a backup in Ablago.

<a id="einrichtungscode"></a>**Setup code** (*Einrichtungscode*) · ~ with explanation · administration  
The code from the container's log that unlocks the setup.

<a id="einrichtungsassistent"></a>**Setup wizard** (*Einrichtungsassistent*) · ✓ everyday word · administration  
The steps when Ablago is started for the first time.  
See also: [Setup code](#einrichtungscode).

<a id="abmelden-nach-ruhezeit"></a>**Sign out after inactivity** (*Abmelden nach Ruhezeit*) · ~ with explanation · administration  
Setting under Sign-in protection for how many days without use until Ablago signs out. One value for all accounts and devices, 30 days by default. Access with a key is not affected.  
See also: [Where you're signed in](#wo-du-angemeldet-bist).

<a id="speicherplatz"></a>**Storage space** (*Speicherplatz*) · ✓ everyday word · administration  
How full the data folders are, with thresholds for warnings (under system health).  
See also: [System health](#systemzustand).

<a id="systemzustand"></a>**System health** (*Systemzustand*) · ~ with explanation · administration  
How the server is doing right now – storage space with warning thresholds, shrinking large PDFs and the load of CPU, memory and network (Workbench → Maintenance and troubleshooting → system health). It means the state in operation, not the configuration.  
See also: [Storage space](#speicherplatz), [Limits and warnings](#grenzen-und-warnungen).

<a id="probe-wiederherstellung"></a>**Test restore** (*Probe-Wiederherstellung*) · ~ with explanation · administration  
Checks a backup without touching the real data.

<a id="verlauf-der-updates"></a>**Update history** (*Verlauf der Updates*) · ✓ everyday word · administration  
When Ablago and the packages changed from which version to which (Workbench → System health). The same is in the file “aktualisierungen.log” in the backup folder.  
See also: [What’s new](#was-ist-neu), [System health](#systemzustand).

<a id="version-von-ablago"></a>**Version of Ablago** (*Version von Ablago*) · ✓ everyday word · everyone  
The state of the program, e.g. 0.73. An update brings a new version of Ablago; it changes nothing about documents and their versions. What's new is listed under "New in this version".  
See also: [Version](#version).

<a id="was-ist-neu"></a>**What’s new** (*Was ist neu*) · ✓ everyday word · administration  
Everything added since the previous version of Ablago, even across several versions (Workbench → System health). After an update, the notice “New since version …” in the overview leads there.  
See also: [Update history](#verlauf-der-updates), [System health](#systemzustand).

## Open questions and words to avoid {#noch-offen}

Which German words are still being discussed, which questions have been decided and which words the German texts avoid is listed on the [German page](../../begriffe/). It concerns the German wording.

*As of: 2026-12-19*
