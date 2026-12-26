# Assistant {#assistent}

At the bottom right of every page there is a round button with a small **folder with a face**: the **assistant**. It opens a small window with the tabs **Ask · Tips · Manual**; if you may administer Ablago, there is also [Jobs](#auftraege). That way help is where you are working, and the home page stays calm.

![Assistant with the “Tips” tab](bilder/assistent.png)

- The assistant doesn't jump and doesn't wave.
- <span id="vorstellen"></span>**It opens by itself only to introduce a feature:** something new after an update, or something that has something to show you for the first time, for example [To review](nachsehen.md). It then stays small, showing the tip, and does not interrupt your typing. **Show me** takes you there, **✕** closes it. This happens at most once a day, and only once for each tip.
- When you move the mouse over the button (or the keyboard focus is on it), the folder's flap folds back briefly and it winks – only then, without sound. If **reduce motion** is switched on on your device, nothing moves.
- **×** at the top right or **Esc** closes the window. With the keyboard you reach the button like any other; when it opens, the focus moves into the window, and when it closes, back to the button.
- On a phone the window opens as a **sheet from the bottom** across the full width. The button has its own strip at the bottom there and covers neither content nor the bar with **Save**. On a large screen it stays fixed at the bottom right and floats above the columns, which reach to the bottom; at the end of each column there is free space so you can scroll everything past it, and a bar with **Save** leaves room for it on the right. Menus open upwards when there is no room below (counting the assistant's space). In the Workbench on a phone the button is at the top, in the header.

## Ask: Ask your Library {#frag-deine-ablage}

If whoever administers your Ablago has set up a package such as **AI assistant**, there is the **Ask** tab. Here you ask a question in your own words – for example "When does the car insurance run out?" – and get an answer with links to the matching folders. Without such a package there are only **Tips · Manual**.

The conversation is at the top of the window, the box below it. It stays when you change pages – it is only gone when you reload. Below it, a small line says which service on the network writes the answer.

### Asking a question {#eine-frage-stellen}

- **Ask:** type your question, then **Ask** or Enter (new line with Shift + Enter). The answer appears as it is written; **Cancel** stops it.
- **Sources:** below the answer are the folders it comes from, as links. The numbers in square brackets, e.g. "[2]", point to the passages below.
- **"Sent to the AI: n excerpts from m folders":** expanded, you see exactly the passages that went to the service on the network – never more than that, never your whole Library. Only folders that **you** may read are searched; passwords are never included.
- **"… 6 of 9 excerpts (shortened)":** the service on the network can only read a certain amount of text at once. If it was too much, the package shortened it – expanded, you then only see the passages that really went there. In long chats it may also leave out older questions and answers; that is then noted below the answer. If something is missing from the answer, a **New chat** often helps.
- <span id="nur-hier"></span>**Only here or in the whole Library:** when a view, a folder or an expanded document is open, the assistant asks **only there** by default – like the search at the top in a view. Above the field you then see e.g. **Only in this folder · Whole library**; tapping **Whole library** asks everywhere again. In **New post** it says **Only in this post**: the assistant looks at all documents of the letter that is open, even before you file it. When you move on to the next letter, it applies to that one. The most specific one counts: an expanded document before its folder, the folder before the view. That way you can ask precisely: "What does this contract say about cancellation?" For a single document more passages from it go to the AI than usual, and the line **"Sent to the AI …"** names the scope too. When you open something else, "only here" applies again. If the folder type may not go to services on the network, nothing is asked there, and the assistant tells you so.
- **Follow-up questions:** you can keep asking in the same chat ("And when is the notice period?"). For every question, Ablago looks for new passages. **New chat** starts from the beginning.
- **Nothing is saved.** The chat only stays in this browser window and is gone on reloading. Ablago's log only records *that* a question was asked – not what. For the cost overview Ablago only keeps, per question, who asked when, how long it took and how many tokens the service on the network reported – again without question and answer.
- **"AI features paused until …":** whoever administers your Ablago has set a monthly budget for the service on the network, and it has been used up. From the date shown it works again – or as soon as whoever administers your Ablago raises the budget.

The answer is written by an service on the network. It can be wrong or fail to find something – check important things in the sources. The answer is only text: it doesn't change anything in your Library. The excerpts go to the service on the network whoever administers your Ablago has set up – either a computer on your home network, then everything stays with you, or a provider. Which one it is whoever administers your Ablago sees under Workbench → Packages at the package's service address.

## Tips {#tipps}

The **Tips** tab shows the **tip of the day** as a card – at most one new one a day:

- **Show me** closes the window, opens the right page and briefly highlights the place (or starts a tour).
- **Got it** ticks the tip off: it will not come back. Under “All tips and tours” you bring it back with **Show again**.
- **Next tip** moves on to the next tip.
- **All tips and tours ›** leads to [Discover Ablago](entdecken.md#seite) – the only way there: everything about help is in the assistant, the menu under your name is for your account.

You switch the tip of the day on and off under [My account](profil.md#startseite) → **Appearance** with **Tip of the day**.

## Manual {#handbuch}

Under **Manual** you search the manual without leaving Ablago: type a word, and below it the hits appear with title, place in the manual and the words around the match. A click opens the place in a new tab; **Open the whole manual** at the bottom opens all of it.

- **In the Library** the assistant searches the **user manual**, **in the Workbench** the **admin manual**. The line above the hits says which one it is.
- It searches the manual that comes with your Ablago installation – **without the internet**, in the edition that matches your version.
- You can use the words you know from work or everyday life: **follow-up** finds “Remind”, **file** finds folders. Which words Ablago understands this way is listed on the [Terms](begriffe.md) page under “Elsewhere also called”.

## Jobs {#auftraege}

Some things take longer: a backup, a package update, reading the text of all documents again. Ablago does them in the background while you keep working. If you may administer Ablago, the tab **Jobs** shows how they are doing:

- **Running now:** every job with its progress, including one started in another tab or on a schedule. If one is waiting for your confirmation, it says so.
- **Finished recently:** what ended, when and with which result. If something did not succeed, the reason is next to it.
- **A click on the name** takes you to where you continue, for example to the page of the package you started it from.

While something you started in this tab is running, the round button carries a **dot**. Backups and other jobs are only shown while you are administering Ablago; otherwise the tab shows the way there. Package updates run in the tab you started them in and are only listed there.
