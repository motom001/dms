# Introducing Ablago in a business

You want to use Ablago in the office, the workshop or the practice, with a few people? Then this order helps. The basics – backup, a second person who can manage Ablago – are under [Set up in five steps](fuenf-schritte.md); this page is about what a business needs on top.

Start small, **with one process**. You get a first look within minutes and a good impression within hours, and often you work with it after a few days. Incoming invoices work best. Once that runs, add the next one.

## 1. Enter your business

Under **Workbench → Settings → [Own organisation](organisation.md)** set the use to business and enter name and address. Ablago then knows who “we” are: it tells incoming from outgoing invoices and shows fields only a business needs, such as cost centre and VAT.

*If you chose “For work” or “Both” during setup, the use is already set. Then only the name and address are missing.*

## 2. Choose packages

| Package | What for |
| --- | --- |
| Invoices and orders | incoming and outgoing invoices, orders, delivery notes |
| Contracts | rent, leasing, maintenance, insurance, with a reminder before the notice period ends |
| Finance | accounts, bank statements, tax |
| Account assignment | cost centres, cost units and accounts to hand over to bookkeeping |
| Compliance | procedure documentation, data protection and evidence of the setup |

Add vehicles or house if you have a fleet or premises of your own. Better to start with three packages than with ten: you can install more at any time under **Workbench → [Packages](pakete.md)**.

## 3. Create roles, then invite

New users are **members** and see everything at first. In a business you usually do not want that. So **before** inviting anyone, create roles under **Workbench → [Users](benutzer.md#rollen)** that match your tasks, for example *Office*, *Workshop* and *Management*, and give each person their role with the invitation.

Whoever stands in for the office gets the same role. Then there is nothing to change during holidays.

## 4. Decide who sees what

Permissions apply per folder type, under **Workbench → Folder types → [Permissions](berechtigungen.md)**. Start with the sensitive ones: contracts with employees, bank statements, tax. There, take away all rights in the **default** and give them back with rules to the roles that need them. This is often enough to begin with:

| Role | Invoices and orders | Contracts | Finance |
| --- | --- | --- | --- |
| Management | everything | everything | everything |
| Office | create, read, edit | read | read |
| Workshop | read | – | – |

Right below the permissions, the [test run](berechtigungen.md#testlauf) shows what a person really sees. Do this before the first invitation goes out.

## 5. Bring in the post

- **E-mail:** a mailbox just for invoices that Ablago collects from ([Mailboxes](postfaecher.md)). Ask your suppliers to send them there.
- **Paper:** the office scanner saves to the [inbox folder](eingangsordner.md). With a [folder per role](eingangsordner.md#ordner-je-rolle) the post goes straight to the right people.
- **E-invoices** (XRechnung, ZUGFeRD) are read by Ablago itself. Checking and displaying them works with an [additional service](e-rechnung.md).

Agree on who goes through the new post every day. Without that it piles up, with any software.

## 6. Keep and delete

- **Archive mode** for invoices and other records: Ablago keeps them unchangeable until the retention period ends ([Archive mode and retention](archiv.md)).
- **Procedure documentation:** describes how records get into the system and how they are protected ([template](verfahrensdokumentation.md)).
- **Deletion concept** and **access requests** for data of customers and employees ([deletion concept](loeschkonzept.md), [data protection](datenschutz.md)).
- **Copies nobody can delete:** Ablago locks what goes through Ablago. Whoever manages the server can get around the lock. So keep a copy of the backups on locked storage ([how to](sicherung.md#schreibgeschuetzt)).
- **Two pairs of eyes:** Ablago asks for a reason when a retention period is lifted, but not for a second person. If someone should always have a say, make it a rule in the procedure documentation.

The templates are not legal or tax advice. Show them to your tax adviser once.

## 7. Secure the sign-in

Turn on [two-factor sign-in](anmeldeschutz.md#zwei-faktor-anmeldung), first for everyone who manages Ablago. If you already have a central sign-in, connect it as a [provider](anmeldeschutz.md#anmeldung-uber-einen-anbieter-openid-connect).

## What Ablago does not do

- **No bookkeeping:** Ablago keeps the records and the account assignment ready; entries are posted in your software or by your tax adviser.
- **No payroll and no leave planning.**
- **It does not write invoices:** you file your outgoing invoices; you write them in the software you know.

How much Ablago can handle is under [What Ablago can handle](verkraftet.md).
