# To do and tasks {#zu-erledigen-und-aufgaben}

**To do** is the top view in the Library. It lists everything **you should take care of**: one **task** per folder, the number next to it says how many. Open the folder, do what the yellow notice says and click **Done**. If it fits someone else better, click **Pass on**.

![How things reach you under "To do": post, deadlines, reminders, assigned tasks, mentions and folders that do not fit end up there; from there you finish them or pass them on](grafiken/zu-erledigen.en.svg){ .grafik }

<span id="im-tab"></span>
??? info "The number in the browser tab"
    if there is something to do or new post, the number is shown at the front of the browser tab's title, e.g. "(3) Ablago – Library", and the tab's icon carries a dot. Ablago only shows the number there, never what it is about – and only while the tab is open; in the background Ablago checks once a minute. If that distracts you, switch it off under **My account → Appearance → New items in the tab** ([Profile](profil.md#im-tab)).

    If you like, the browser itself also says "There's something new in Ablago" when something arrives in the background – without a number and without content, because such notifications also appear on the lock screen. You switch that on per device in the same place.

At the top you switch between **List**, **Month** and **Year**: the list shows what needs to be done now; [Month and Year](#monat-und-jahr) show your dates in a calendar. There is no "coming up" preview – reminders of deadlines come into the list via [automations](https://help.ablago.app/admin/aktuell/en/automatisierungen/) exactly when it's time.

![To do with a task](bilder/eingang.png)

In the list, each folder shows what needs to be done. In the folder itself, at the top below the title, there is a yellow notice with the task: in front **Your task:** (or **Post for you:**, **You were mentioned:**, **Your reminder:**), on the right the buttons **Done** and **Pass on** – they belong to the task, not to the folder. What you can do with the whole folder is in the menu **Folder ▾** next to the title. For a mention in a note, the folder opens directly on the tab **Notes**; **To the note** in the notice jumps there.

## Where do tasks come from? {#woher-kommen-aufgaben}

| Kind | When | How is it completed? |
| --- | --- | --- |
| **Doesn't fit** | Whoever administers Ablago has changed the folder type – e.g. a new required field –, and your folder no longer fits it. | Add or correct the marked details and save. Then it completes itself. |
| **Mention** | Someone has mentioned you with **@** in a formatted text or a note – or one of your favourites (*Your favourite was mentioned*, if you chose "right away"). | Click **Done** in the notice. |
| **Assigned** | Someone has given you something to do via **Folder ▾ → Assign task**. | Click **Done** in the notice. |
| **Deadline** | A date in a folder is approaching, e.g. "Notice by 30.09.2027" – when and for whom is set by an automation. Next to it, it says how many days are left. | Click **Done**. If the date changes or is cleared, it completes itself. If the date repeats (e.g. yearly), Ablago suggests the next one: **Set date to …**. |
| **Reminder** | You or someone else has set a reminder for this folder via **Folder ▾ → Remind**, and the day has come. | Click **Done**. |
| **Stand-in** | Someone has entered you as their [Stand-in](profil.md#abwesenheit) for their absence. The task is on their user folder and names the period. | **Done** means "noted". If the absence changes or ends, it completes itself. |
| **Post for you** | Under **To** on new [post](post.md) is your name or a [role](#aufgabe-fuer-eine-rolle) you have. | Assign the post, complete it or pass it on. Then it completes itself. |
| **Access request** | A person has downloaded their access copy under Art. 15 GDPR (a copy of all data stored about them) via the retrieval link – or the link was blocked after too many wrong retrieval codes. You get this if you created the access copy or the person's folder is one of your [favourites](ablage.md#favoriten). | **Done** means "noted". Until then, no second message comes for the same link. |

With "Doesn't fit", Ablago doesn't delete or change anything by itself; the affected fields are marked in the folder, and the check happens on the next save.

<span id="aufgaben-ohne-empfanger"></span>
??? info "Tasks without a recipient"
    If a task has no single recipient – such as post without **To** –, one person chosen in the workbench gets it; in administration mode everyone who administers Ablago sees it. If that is you, such tasks appear under **To do** for you, and you complete them or pass them on like any other.

    You may then also sometimes see the notice at the top **"Something is waiting for the administration."** This concerns technical matters such as the backup. If you may administer Ablago, click **Administer Ablago**. Otherwise let the person who administers Ablago know. The notice disappears as soon as everything is done.

## Assigning a task {#eine-aufgabe-vergeben}

![Steps: open the folder, Folder ▾ → Assign task, enter person and task; the task arrives under "To do" straight away](grafiken/aufgabe-vergeben-ablauf.en.svg){ .grafik }

To the right of a folder's title, next to the star, is the menu **Folder ▾**; in it, **Assign task**. Choose **for whom** it is and write **what needs to be done**. The folder then appears under "To do" for that user.

![Assign task](bilder/aufgabe-vergeben.png)

The task reaches the recipient straight away. It goes to a person or, if you have roles of your own with members, to a [role](#aufgabe-fuer-eine-rolle). If the recipient may not read the folder under the [permissions](mappen.md#was-du-sehen-und-andern-darfst), Ablago asks first: "Jonas may not see this folder. The task reaches Jonas, but the folder doesn't. The admin will be informed." With **Assign anyway** it goes out, with **Cancel** it doesn't. You can't give permissions here – whoever administers Ablago does that.

<span id="nicht-sichtbar"></span>
??? info "Task on a folder you may not see"
    If you see a **Folder you can't see** under "To do", you have a task on a folder you may not read. If someone gave it to you by hand, its text is shown. If it was created automatically, you only see "Task on a folder you may not see – ask Lena" and the due date – the same in the Daily summary. For a deadline the date is left out too, as it comes from the folder. When you open it, you can complete the task or pass it on to someone who may see the folder. If whoever administers Ablago gives you read permission for the duration of the task, you can read the folder until the task is done or passed on.

## Task for a role { #aufgabe-fuer-eine-rolle }

In an office it often doesn't matter **who** does something as long as someone does. Then you assign the task to a [role](benutzer-und-rollen.md) such as "Accounting": in the selection, the roles are listed below the people. Everyone with this role sees the task under "To do", with the name of the role in front.

![Task for a role with Take over, Done and Pass on](bilder/aufgabe-rolle.png)

- **Done** completes it **for everyone**. If someone was faster, Ablago says who it was and when.
- **Take over** means "I'll take care of it": the task is then yours and disappears for the others. On the folder, everyone who may read it sees who is taking care of it. If you can't manage after all, you give it back to the role with **Pass on**.
- **Pass on** hands it over for everyone, to a person or to another role.

If someone in the role is absent, the others still see the task; nobody needs a stand-in. Only when **everyone** is absent do their stand-ins see it too, marked as "standing in". If you are given the role, you also see its open tasks; if you no longer have it, they disappear for you. What you have taken over stays yours.

[Remind](#erinnern) only works for people.

## Remind { #erinnern }

![Steps: open the folder, Folder ▾ → Remind, choose day and text; Ablago waits and shows the folder under "To do" on the day](grafiken/erinnern-ablauf.en.svg){ .grafik }

Via **Folder ▾ → Remind** in a folder you have yourself – or someone else – reminded of the folder on a particular day, e.g. "on 15.11.: compare offers". Until then, the reminder appears at the top of the folder under **Planned** and in the [calendar](#monat-und-jahr); whoever created it and whoever receives it can change or delete it there. On the chosen day, the folder lands under "To do". In offices this is often called a **follow-up**; a ready-made [follow-up](#geplant) in six months comes with the Notifications package.

![Reminder on a folder](bilder/erinnerung.png)

<span id="geplant"></span>
??? info "Planned, follow-up and other templates"
    "Assign task" and "Remind" are **automation templates**: small runs you apply to a folder. Whoever administers Ablago can set up more or get them from a package – the **Notifications** package, for example, brings **Follow-up**: one click, and in six months the folder is back in your "To do". Such templates appear in the **Folder ▾** menu below "Remind"; the small dialog asks exactly what the template needs. If it suggests a date (say "in 14 days"), the date field is already filled in – you can change it.

    Everything still to come on a folder is listed at the top under **Planned** – with date, for whom and which template. Once something has run, it disappears there; the folder history keeps what happened. A run always uses **your** rights as they are on the day itself: if by then you are deactivated or may no longer read the folder, it is shown as **paused**, and the administration decides how to continue.

## Month and year {#monat-und-jahr}

**Month** and **Year** show what's coming your way – like the calendar on your phone:

- your tasks with a date (including overdue ones),
- your reminders,
- the dates of **deadlines** on all folders you may read – e.g. "Notice by" or "MOT due",
- the public holidays of the [region](https://help.ablago.app/admin/aktuell/en/region/).

With **Favourites only** you only see the dates of your [favourites](ablage.md#favoriten). A click on an entry opens the folder; completing works as usual in the folder or in the list. The calendar only displays – moving dates or free dates without a folder deliberately don't exist here. Ablago remembers your choice; **Today** jumps back to today.

<span id="monat"></span>
??? info "Month in detail"
    The month shows the weeks from Monday to Sunday, with today highlighted. Public holidays are shown small on the day. Each entry is a short line with an icon and the folder's title; when you hover over it, you see the full text. If there are more than three entries on a day, **+2 more** shows the whole day's list below; a click on the day's number does the same. With the arrows next to the month or the arrow keys you page through.

    Overdue entries appear in red on their day and additionally at the top as **"1 overdue"** – so they don't get lost if their day is in an earlier month. A click on it shows them as a list.

    **Recurring deadlines** (e.g. contracts that can be cancelled yearly) also appear with their next dates, somewhat lighter and dashed: they are calculated and not yet entered in the folder.

    ![To do as a month](bilder/anstehend-monat.png)

    Month and year use the full width next to the views. When you open an entry, the folder appears on the right and the month moves compactly into the middle: days with entries carry a dot, below them are the entries of the chosen day.

    ![Month with an open folder](bilder/anstehend-monat-mappe.png)

<span id="jahr"></span>
??? info "Year in detail"
    The year shows twelve small months. Days with entries are bold and carry a dot (lighter if only calculated dates of recurring deadlines are there, red for overdue ones); the number appears when you hover over it. A click on a day or a month opens the month view.

    ![To do as a year](bilder/anstehend-jahr.png)

<span id="am-handy"></span>
??? info "On the phone"
    On the phone there are **List** and **Month**. The month is compact like the phone's calendar: one dot per entry, below them the entries of the day tapped. Swiping left or right pages through the month. The year view only exists on a larger screen.

    ![Month on the phone](bilder/anstehend-handy.png)

    A subscription for your calendar (e.g. on your phone) doesn't exist yet.

<span id="anstehend"></span>

## Pass on {#weitergeben}

If a task suits someone else better, click **Pass on** in the notice, choose the person or [role](#aufgabe-fuer-eine-rolle) and confirm with **Pass on** (**Esc** cancels). The folder then appears under "To do" there; the [history](zusammenarbeit.md#historie) records who passed it to whom and when.

<span id="mehrere-weitergeben"></span>Before your holiday, you pass on several tasks at once: in the list **To do**, **Pass on several tasks …** leads to all your open tasks – with a filter and selection, e.g. three to Lena, four to Jonas and the rest to your stand-in.

## When someone is absent {#wenn-jemand-abwesend-ist}

If someone has entered an [absence](profil.md#abwesenheit), it is shown in the selection when assigning and passing on and in the @ suggestions, e.g. "Lena – absent until 15.11., covered by Jonas". New tasks for absent people automatically go to their stand-in; the folder's history says "passed on because of absence of …".

## Daily summary {#tagliche-zusammenfassung}

If you have open tasks, Ablago sends you the **Daily summary**: an email with the list and links to the folders – no email for every single task. The usual time is **on working days at 7 am**; you set the time and weekdays in your [profile under Notifications](profil.md#benachrichtigungen), where you can also unsubscribe. The email contains the titles of your folders and links to them and goes via the mail server whoever administers your Ablago has set up – the documents themselves are not included. Tasks for a [role](#aufgabe-fuer-eine-rolle) are in a section of their own, e.g. "For Accounting"; whoever is absent that day doesn't get them.
