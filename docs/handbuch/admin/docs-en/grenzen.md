# Limits and warnings {#grenzen-und-warnungen}

When does Ablago warn, when does it hold back? You set that under **Workbench → Settings → Limits and warnings** – in one place for:

- the **thresholds for storage space** (warning threshold and limit),
- the **long database accesses** (from when an access counts as long and how long the list keeps it),
- the **prices and budget of the AI**.

What is going on right now – how full the folders are, which accesses were long, what the AI cost this month – is still shown by [System health](speicherplatz.md). There, each value links here.

The page has **one save bar** at the very bottom: **Save Limits and warnings** saves everything you changed on it at once; **Discard changes** resets everything.

**Who may do this?** Whoever may administer *System health* may also change this page. You can also grant the right to *Limits and warnings* on its own (see [Who may administer Ablago?](verwalten.md)).

![Workbench → Limits and warnings](bilder/werkbank-grenzen.png)

## Thresholds for storage space { #schwellen }

You set both in **GB free** or **% free**; percentages refer to the size of the respective disk. They apply to every folder individually.

| Level | Default | What happens |
| --- | --- | --- |
| **Warning threshold** | below 10 % free | Notice in the [overview](uebersicht.md) and in system health, **one email** to everyone who administers system health (once per dropping below – only when enough was free again is there a new one next time). Everyone keeps working normally. |
| **Limit** | below 2 GB free | **Uploading blocked immediately** (new documents, logos); saving values still works. Email to everyone who administers system health, and [maintenance mode](wartungsmodus.md) starts with **5 minutes' notice** and the text **"Storage limit reached"**. |

The warning threshold must require more free space than the limit – otherwise the warning would only come afterwards. After saving, Ablago measures again right away.

## Long database accesses { #lange-zugriffe }

Every database access is timed. Whatever takes longer than the threshold ends up in the list in [System health](speicherplatz.md) and as a warning in the [log](fehlersuche.md#protokoll).

- **Long from** – the threshold in milliseconds (default 500),
- **Keep** – how many days the entries stay (default 30).

More about the list under [Long database accesses](installation.md#lange-datenbankzugriffe).

## Prices and budget of the AI { #ki-kosten }

With these, Ablago estimates what an AI package with a provider on the internet costs. The costs per month, package, person and function are shown in system health under [AI costs and budget](speicherplatz.md#ki-kosten).

- **Price per 1 M tokens:** per installed AI package, the price for input and output tokens as given in the provider's price list. A new price applies to calls from now on. Without a price a package costs nothing (e.g. Ollama on the NAS).
- **Currency:** three letters, e.g. EUR.
- **Monthly budget:** from **80 %** there is a notice in system health and a warning in the log, likewise when it is reached.
- **Hard limit:** if it is on and the budget is reached, the **paid AI functions pause** until the start of the next month. A higher budget lifts the pause at once.
