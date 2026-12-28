# Set up in five steps {#einrichten-in-funf-schritten}

You've just installed Ablago and gone through the setup wizard? Then only a few things are missing so that your paperwork is safe and everyone can get going. Everything else you look up when you need it. In a business, continue with [Introducing it in a business](betrieb.md).

## 1. Switch on backup {#1-sicherung-einschalten}

The most important thing first: the backup. Under **Workbench → [Encryption](verschluesselung.md#notfallblatt)**, download the **emergency sheet** and keep it separately from the NAS, printed or in a password safe – a backup can only be opened with the key on it. Then switch on the **schedule** under **Workbench → Backup**; from then on Ablago backs itself up and checks every week whether the backup can be restored.

*You already downloaded the emergency sheet at the end of the wizard* – without it, "Finish setup" doesn't work. It also contains the **emergency code**, in case you ever lock yourself out. After a new setup the schedule is already on too (every night at 02:00), and Ablago has right away created the first backup and restored it as a test (see [First backup after setup](sicherung.md#erste-sicherung)). The next step is an **off-site copy** – the first backup is on the same device as Ablago.

![Backup in the workbench](bilder/werkbank-sicherung.png)

More: [Backup](sicherung.md)

## 2. Choose packages {#2-pakete-wahlen}

Packages bring ready-made **folder types** – for contracts, insurance policies, vehicles, letting or the business. Under **Workbench → Packages** you see the catalogue; install what suits you. Many packages also bring **reminders**, for instance of a notice period or the next vehicle inspection. They work as automations; which are switched on you see under **Workbench → Building your Library → Automations**.

*Already done if you went through the [introduction](https://help.ablago.app/benutzer/aktuell/en/kennenlernen/): Ablago fetches the packages that match your answers there. The technical side, such as text recognition, already came with setup.*

![Packages in the workbench](bilder/werkbank-pakete.png)

More: [Packages](pakete.md)

## 3. Who may see what? {#wer-darf-was}

Take a moment to think about who in your Ablago may get at which documents, ideally **before** you invite others. At first everyone sees everything. That often fits, but rarely for every folder:

| | For everyone | Only for some |
| --- | --- | --- |
| **At home** | contracts for the flat, warranties, manuals | bank statements, salary, whatever else is private to you |
| **In a business** | orders, delivery notes, manuals | staff documents, bank statements, contracts of the management |

You decide what is confidential. Ablago doesn't prescribe anything. This is how you set it:

1. Open **Workbench → Folder types** and there the folder type, for example *Bank statement*.
2. In the section **Permissions**, set all permissions in the **Default** row to **✗**. Now nobody sees these folders for the time being.
3. Add a rule that opens them up again: at home usually **User is** with your name, in a business **User has role**, such as *Office*. Set all permissions there to **✓**.
4. Save the folder type. Once the others are invited, **What does this user see?** under **Workbench → Users** shows whether it is right.

**Think of new post too.** Until a letter is in a folder, the permissions of the folder type *Post* apply to it, and at first these are open to everyone. What you then assign to a protected folder is seen there only by those who may. If others shouldn't see anything before that either, restrict *Post* in the same way. How to do it is under [New post only for some](berechtigungen.md#neue-post).

*If you use Ablago on your own, skip this step. It won't run away: you can change permissions at any time.*

More: [Permissions](berechtigungen.md), in a business [Decide who sees what](betrieb.md#4-decide-who-sees-what)

## 4. Invite users {#4-benutzer-einladen}

Under **Workbench → Users** you invite your family or your team; everyone gets an email with a link and sets their own password. Everyone is a **member** at first: they work in the Library and see everything you did not restrict in [step 3](#wer-darf-was).

In the wizard you only created **your own account**. You work in the Library with it; you administer deliberately via **Administer Ablago** in the user menu. Now invite the others. **Ideally, a second person gets the permission to administer Ablago** – in case you're not around. The workbench overview reminds you of this too ("Good if someone else can administer …"); the person gets an invitation link, and then you tick **May administer Ablago** for them under *Users*.

![Users in the workbench](bilder/werkbank-benutzer.png)

More: [Users and roles](benutzer.md)

## 5. Bring in post {#5-post-hereinholen}

For a start, **one** way is enough: on your phone you photograph a letter directly into Ablago (**+ File**), an **Intake folder** takes scans from the scanner, a **mailbox** fetches invoices from your e-mails. Everything lands as [post](https://help.ablago.app/benutzer/aktuell/en/post/) and is assigned to a folder from there.

![Assigning post](bilder/post-zuordnen.png)

More: [Intake folder](eingangsordner.md), [Mailboxes](postfaecher.md)

## Done – and what you can leave for later {#fertig-und-was-du-liegen-lassen-kannst}

That's it. All other areas of the workbench have good defaults, and the **overview** speaks up when something needs doing – for instance when the backup is too old or space is running low. You don't have to set anything else. If you want more, you'll find everything in the table [What do you want to do?](index.md) in the overview.

**What Ablago sends out in the process:** only what you trigger or switch on – such as the invitations by e-mail. The full list is under [What leaves your Library](datenschutz.md#was-deine-ablage-verlasst).

More: [Workbench and overview](uebersicht.md)
