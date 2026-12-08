// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
// distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The documentation of Chronoz, in English (app.fr.js is the reference: the same sections under the same ids and parts,
// organised by station). Plain data read by the application's own page (src/ui/appdoc.js) and by Orga's documentation on
// ozimut.com (content/guide.*.js).
export default {
  title: "Chronoz",
  lede: "Timing orienteering races: entries, start draw, card reading, results, refereeing. This guide follows the stations of the screen, from preparing to closing; it is the same in the application (Help › Documentation) and in Orga's documentation on ozimut.com.",
  parts: [
    { id: "start", title: "Getting started" },
    { id: "posts", title: "The stations, one by one" },
    { id: "more", title: "Going further" },
    { id: "app", title: "The application on the computer" },
  ],
  sections: [
    { id: "what", part: "start", title: "What Chronoz is for", html: `
      <p>Chronoz is what clubs call event software: it holds the entries, draws the start times, reads the cards at the finish, prints the
        receipts, works out and publishes the results, and keeps track of everything corrected by hand.</p>
      <p>It comes in two forms, which show the same screens:</p>
      <ul>
        <li><b>the “Chrono” tab</b> of an Orga event, on ozimut.com, to prepare at home and to time wherever there is Internet;</li>
        <li><b>the Chronoz application</b>, installed on a computer: it works <b>without the Internet</b>, <b>links the arena's
          computers</b> together, writes every operation to a <b>log</b> on the disk, prints receipts <b>without a print dialog</b> and
          receives <b>radio punches</b>.</li>
      </ul>
      <p><b>The idea, in three sentences.</b> Each station — a computer or a phone with Chronoz open — writes what it does (an entry, a card
        read, a correction) as an operation in the race's log. The stations keep each other up to date: through the copy on Ozimut when there
        is Internet, through the application on a local network, through a file carried over otherwise. Without a link, each station keeps
        everything and carries on: nothing is lost, and everything comes together when the link is back, in any order.</p>
      <p><b>Free software.</b> Chronoz is published under the Mozilla Public License 2.0 (MPL 2.0); its source code is at
        <a href="https://github.com/kerkia/Chronoz" target="_blank" rel="noopener">github.com/kerkia/Chronoz</a>. It works without
        ozimut.com: its links with Ozimut — the list of your events, the copy of the race, publishing the results, the live results — are
        optional. “Ozimut” and “Chronoz” remain their author's names: a modified version distributed to others must bear another name.</p>
      <p><b>An alpha, still being built.</b> Chronoz has never yet been used with real SPORTident or Emit stations, a receipt printer, a real MeOS or at a
        real competition, and its links have not yet been tried between real computers on an arena's network. Try it at a training, or beside
        your usual software; do not yet trust it alone with a competition.</p>` },
    { id: "install", part: "start", title: "Downloading, installing, uninstalling", html: `
      <p>The files are downloaded from the project's releases page:
        <a href="https://github.com/kerkia/Chronoz/releases/latest" target="_blank" rel="noopener">github.com/kerkia/Chronoz/releases/latest</a>.
        The “Download the application” button of Ozimut's “Chrono” tab (Prepare › Connections) leads to the same files.</p>
      <table>
        <thead><tr><th>System</th><th>File</th><th>What it is</th></tr></thead>
        <tbody>
          <tr><td>Windows</td><td><code>Chronoz-Setup.exe</code></td><td>The installer, recommended (about 100 MB). It installs the
            application for your own account, with no administrator rights, and <b>it then keeps itself up to date</b>.</td></tr>
          <tr><td>Windows</td><td><code>Chronoz-Portable.exe</code></td><td>The portable version: one program, nothing installed. Run it
            from wherever you like, a USB stick for instance. It tells you about new versions but does not update itself, and Ozimut's “Launch Chronoz” button does not open it.</td></tr>
          <tr><td>macOS</td><td><code>Chronoz.dmg</code></td><td>One disk image for every Mac, Apple silicon and Intel alike: open it
            and drag the application into Applications. It tells you about new versions, to be installed by hand.</td></tr>
          <tr><td>Linux</td><td><code>Chronoz.AppImage</code></td><td>A single file (64-bit). Make it executable — Properties ›
            Permissions, or <code>chmod +x Chronoz.AppImage</code> —, then run it. It keeps itself up to date.</td></tr>
        </tbody>
      </table>
      <p><b>While the application is not signed</b>, the system is wary of it at the first launch:</p>
      <ul>
        <li><b>Windows</b> shows “Windows protected your PC”: choose “More info”, then “Run anyway”.</li>
        <li><b>macOS</b> first refuses to open it. On recent versions: System Settings › Privacy &amp; Security, then “Open Anyway”. On
          older versions: right-click the application, “Open”, then confirm.</li>
      </ul>
      <h3>Uninstalling</h3>
      <ul>
        <li><b>Windows</b> (installer): Settings › Apps › Chronoz › Uninstall. <b>Portable version</b>: delete the file.</li>
        <li><b>macOS</b>: move the application to the Bin.</li>
        <li><b>Linux</b>: delete the AppImage file.</li>
      </ul>
      <p>The events stay in their folder (Documents › “Chronoz”, see “Where the data is”), and the settings in the application's
        settings folder, until you delete them by hand.</p>` },
    { id: "first", part: "start", title: "First launch: choosing the event", html: `
      <p>The application opens on the home screen, which offers four ways to an event:</p>
      <ul>
        <li><b>“From Ozimut”</b>: the list of your events on ozimut.com. The first time, “Sign in to Ozimut”: an Ozimut page opens in your
          browser with a code of eight characters; sign in there if needed, check that it is the code the application shows, then “Accept”.
          The application then receives the list — the events from two weeks ago to a year ahead, the nearest one chosen —; pick one, then
          “Open”: it opens with its name, date, place and club, and its race is copied to Ozimut whenever there is Internet, as in the
          “Chrono” tab. The application stays linked to your account from one launch to the next; “Sign out” forgets it. The list needs the
          Internet, the rest does not.</li>
        <li><b>“Events”</b>: those this computer already holds. A click opens one.</li>
        <li><b>“New event”</b>: a name, a date, the country's rules — France, Canada or IOF rules —, then “Create”.</li>
        <li><b>“On the network”</b>: the events of the arena's other computers, to be joined with their code (see “Linking the arena's
          computers”).</li>
      </ul>
      <p>From an event's “Chrono” tab on ozimut.com, the <b>“Launch Chronoz”</b> button is quicker still: it opens the installed application
        directly on that event (see “Ozimut's tab and the application”).</p>
      <h3>An event's screen</h3>
      <ul>
        <li><b>At the top</b>, the event's name, the state of the equipment and the links (readers, printer, copy on Ozimut, linked computers)
          and the time.</li>
        <li><b>On the left</b>, the nine stations: Prepare, Desk, Start, Finish, Monitor, Speaker, Referee, Units, Close
          (<kbd>Alt</kbd>+<kbd>1</kbd> to <kbd>Alt</kbd>+<kbd>9</kbd>). Each has its part in this guide.</li>
        <li><b>Under the bar</b>, the buttons of the station open. <b>At the bottom</b>, the counters: entries, out, cards read, ranked, items to
          deal with.</li>
        <li>A card read at any station is kept, judged, announced by a beep (high: all is well; low: something is missing) and, if you asked for
          it, printed.</li>
      </ul>
      <h3>In the application</h3>
      <ul>
        <li><b>The look</b>: the home screen has a “Theme” choice — ozimut.com's five themes, Day, Clearing, Forest, Undergrowth and Night; Day
          for full sun, Night for night races — and a “Language” choice. By default the theme follows the system's light or dark setting and the
          language the computer's; the window's menus always follow the system's language. Each device keeps its own choice.</li>
        <li><b>A laptop</b>: the screens are made for a laptop's size. Phones and tablets are for the pages the application serves them (start,
          speaker, results, referee; see “Linking the arena's computers”).</li>
        <li><b>The events folder</b> is “Chronoz”, in your Documents; the application creates it. File › “Open the data folder” shows it.</li>
        <li><b>An event file</b> (.chronoz) opens with a double click (with the installed version), or with File › “Open an event file…”: its
          operations join that event, doubling nothing, and the event opens.</li>
        <li><b>One application at a time</b>: launching it a second time brings back the window already open.</li>
        <li><b>The firewall</b>: at the first launch Windows asks whether to let Chronoz communicate on the network. Accept for private networks:
          otherwise the arena's other computers do not find it, and phones cannot open it.</li>
        <li><b>The menu</b>: File (open a file, open the folder, quit), Edit, View (reload, zoom, full screen), Help › “Documentation”
          (<kbd>F1</kbd>), “Check for updates…”, “Keep Chronoz up to date” and “About Chronoz”, which gives the version, the address to open
          from phones and the other computers (with the application's key), the radio punches' port and the data folder.</li>
      </ul>` },
    { id: "prepare", part: "posts", title: "Prepare", html: `
      <p>The “Prepare” station takes the event from nothing to ready, in nine steps. They can be done in any order; a step where something
        prevents starting is marked.</p>
      <table>
        <thead><tr><th>Step</th><th>What it holds</th></tr></thead>
        <tbody>
          <tr><td>Event</td><td>Name, date, place, club; “Type of race” (Individual, Score event, Relay); “Rules” (the country); “Timing system”
            (SPORTident or Emit); “Starts”: at the start list's time, at the start unit (free start) or mass start; “First start”; “Courses
            close”, after which a runner is over time. An event from Ozimut comes with its name, date, place and club.</td></tr>
          <tr><td>Courses</td><td>Import the course setter's file (IOF XML), or “New course”: its name, length, climb and controls in order, the
            units' numbers separated by spaces (31 32 45 100).</td></tr>
          <tr><td>Classes</td><td>“New class”, “One per course” or “Age classes” (those of the rules chosen; they still need a course). Each has
            its course and, if wanted, its first start, its interval, a maximum time, a fee; “Class not ranked” for beginners.</td></tr>
          <tr><td>Entries</td><td>“Import” a file, or “New runner” one by one. The “Federation file” helps to enter people quickly and to find
            card numbers.</td></tr>
          <tr><td>Teams</td><td>Only when a class is run in teams: relay, pairs, patrols (see “The race formats”).</td></tr>
          <tr><td>Starts</td><td>The “Draw” of the start times, checks on the list, printing the start lists, IOF XML export. Not needed with a
            start unit or a mass start.</td></tr>
          <tr><td>Equipment</td><td>The card readers, the receipt printer, and the “Rehearsal” (see “The equipment”).</td></tr>
          <tr><td>Connections</td><td>The operator's name, the copy on Ozimut, the live results, the arena's other computers and the event code,
            the event file (see “Several stations”).</td></tr>
          <tr><td>Check</td><td>What prevents starting and what is only advised, with “Go there” to the step concerned; then “Open the Finish
            station”.</td></tr>
        </tbody>
      </table>
      <ul>
        <li><b>Import</b> takes any file and says what it holds before adding it: IOF XML 3.0 (entries, start list, courses, classes, results),
          a CSV table — the federation's or OE's file, known by its headings in French, English or German —, a MeOS file, a Chronoz file
          (.chronoz). What exists already is completed, never doubled: a runner is recognised by their licence, else by their name and club.</li>
        <li><b>The federation file</b> (step “Entries”, “Load the file”) is the federation's file of licence holders, kept on this computer: in
          a runner's record, type a name or a licence number and the rest fills in. “Fill in the cards” gives the entries without a card the
          number that file knows for them.</li>
        <li><b>The draw</b> is made by course (all the runners of a course mixed) or by class, with the interval, the “Gap between runners of a
          club”, “Vacant places” for late entries, and “Keep the times already given”. The step points out the runners without a time, the
          times given twice on a course and the runners of one club following each other.</li>
        <li><b>The rehearsal</b> (“Equipment”, “Start a rehearsal”) lets you try every station without spoiling anything: it works on a copy of
          the race, with “Read a made-up card”, “Ten cards” and “An unknown card” — some with a missing control or no finish, to practise
          dealing with them. Nothing is saved or sent. With no entries it makes a small invented race. “Leave the rehearsal” goes back to the
          real race.</li>
      </ul>` },
    { id: "desk", part: "posts", title: "Desk", html: `
      <p>The station for entries on the day, cards and cash.</p>
      <ul>
        <li><b>Find a runner</b> by name, club, licence, bib or card number. A card put on the reader opens its holder's record, or a new entry
          with that number.</li>
        <li><b>The record</b> holds the late entry (“New runner”), the kind of entry (licence holder, day licence, member of another federation,
          no licence, by the rules), the “Fee” and “Paid”, the “Hired card”.</li>
        <li><b>Beside it</b>: the entries without a card, “To collect”, the “Hired cards still out”, the entries without a class.</li>
        <li><b>The ribbon</b> prints the list “By club” and opens “Invoices by club” (see “Lists and accounts”).</li>
      </ul>
      <p>On a computer without a reader, or a tablet opening the address of an arena computer, the desk works too: type the card number.</p>` },
    { id: "start", part: "posts", title: "Start", html: `
      <ul>
        <li>The clock, the next start, and the runners <b>minute by minute</b>; for each, “Present” (✓) or did not start (✕).</li>
        <li><b>“Mark as DNS”</b> marks those who were not ticked and whose time passed five minutes ago — only if someone was ticked.</li>
        <li>The ribbon prints the list <b>“Minute by minute”</b>, for the start team.</li>
        <li>For a relay, the <b>“Mass start of the late legs”</b> is started from here too (see “The race formats”).</li>
      </ul>
      <p>The start suits a phone or a tablet well: open the address of an arena computer with <code>&amp;role=start</code> (see “Linking the
        arena's computers”).</p>` },
    { id: "finish", part: "posts", title: "Finish", html: `
      <p>Where the cards are read. Plug the reader in (Prepare › Equipment, or the ribbon), then read.</p>
      <ul>
        <li><b>The last card</b> is shown large — the runner, their status, time, place, time behind, the missing controls — with “Receipt”,
          “Correct the card”, “Runner's record” and “Not this runner”.</li>
        <li>Under it, the list <b>“To deal with”</b> and the <b>“Latest cards read”</b>.</li>
        <li><b>“Automatic receipt”</b> prints the receipt as soon as the card is read.</li>
      </ul>
      <h3>The list “To deal with”</h3>
      <p>Chronoz never decides in your place: what needs someone waits in this list (a red count shows it on the station), each line with its
        button.</p>
      <table>
        <thead><tr><th>The line says</th><th>What it means</th><th>What to do</th></tr></thead>
        <tbody>
          <tr><td>Card n: no runner has it</td><td>A card read that no entry declared.</td><td>“Assign”: look for the runner (Chronoz says which
            course the card fits), “New runner”, or “Set aside”.</td></tr>
          <tr><td>Card n: several runners have it</td><td>The same number is given to several entries.</td><td>“Assign” to the right runner.</td></tr>
          <tr><td>No finish punch, or no start punch</td><td>The runner did not punch the unit, or the unit did not answer.</td><td>“View the
            card”: give the time by hand.</td></tr>
          <tr><td>Missing control (numbers)</td><td>A control of the course is not on the card: the runner is MP.</td><td>“View the card” to add
            the punch if the control's own check confirms it; “Seen” to note that it was checked.</td></tr>
          <tr><td>Still out after the courses closed</td><td>Started, never read.</td><td>“Enter the finish”: a finish or a status by hand.</td></tr>
          <tr><td>Card read n times, the last read counts</td><td>The card was read several times.</td><td>“Open the record” if that was not
            meant.</td></tr>
          <tr><td>Control: inconsistent time for n runners</td><td>The unit may be set to the wrong time.</td><td>See the “Units” station.</td></tr>
          <tr><td>Hired card to get back, fee to collect</td><td>A reminder as the runner comes by.</td><td>“Returned”, “Paid”.</td></tr>
        </tbody>
      </table>
      <h3>Correcting</h3>
      <ul>
        <li><b>Correcting a card</b> (“Card contents”): remove or add a punch, change the start or the finish, change the runner. The card's own
          content is never changed: the correction replaces it, it is noted in the referee's log, and “Back to the card” undoes it.</li>
        <li><b>Entering a finish</b> (ribbon, “By hand”): for a runner whose card is lost or unreadable, their finish time or their race time,
          and their status. It too is noted in the log.</li>
        <li><b>The runner's record</b>, part “Refereeing”: a status chosen by hand overrides what the card says, and a “Time correction” adds
          or removes seconds.</li>
      </ul>` },
    { id: "follow", part: "posts", title: "Monitor", html: `
      <ul>
        <li>The results as they stand <b>“By class”</b> or <b>“By course”</b>, and <b>“In the forest”</b>: the runners who started and are not
          back, from the earliest start to the latest.</li>
        <li>A click on a runner shows their controls, with times and places.</li>
        <li>The ribbon prints the results, with or without split times, and <b>“Screen”</b> opens them in large type for a display. Your own
          lists, under “My lists” (see “Lists and accounts”).</li>
      </ul>` },
    { id: "speaker", part: "posts", title: "Speaker", html: `
      <ul>
        <li>The <b>“Latest finishers”</b>, those <b>“Leading”</b>, and the <b>“Radio punches”</b> when radio controls send their punches (see
          “The equipment”).</li>
        <li><b>“Full screen”</b> for a display; Esc or “Exit full screen”, top right, to come back.</li>
      </ul>
      <p>The speaker's phone or tablet opens the address of an arena computer with <code>&amp;role=speaker</code>.</p>` },
    { id: "referee", part: "posts", title: "Referee", html: `
      <ul>
        <li>The <b>“Log of changes”</b>: everything changed by hand since the cards were read, by whom, at what time, at which station. Each
          station's “Operator's name” (Prepare › Connections) is noted there.</li>
        <li>The <b>“Complaints and decisions”</b>, and <b>“Disqualify”</b> with its reason.</li>
        <li><b>“Export the log”</b> for the referee's report.</li>
      </ul>` },
    { id: "units", part: "posts", title: "Units", html: `
      <ul>
        <li>Each unit as the cards read show it: how many punched it, how many should have and did not, its state (“never punched: out of
          order?”, “inconsistent time”, “often missing”).</li>
        <li><b>“Add a control”</b>, and for each its points (score event), the <b>“Other numbers accepted”</b> (a replacement unit) and
          <b>“Radio control”</b>.</li>
        <li><b>“Punch by hand”</b> notes a runner's passing that a controller reports by phone.</li>
      </ul>` },
    { id: "close", part: "posts", title: "Close", html: `
      <ul>
        <li><b>“Where the race stands”</b>: the runners still out, the entries who did not start (“Mark those who did not start as DNS”), the
          cards read that are assigned to nobody, the hired cards not returned, what is still to collect.</li>
        <li><b>“Before sending to the federation”</b>: what the file would lack — runners without a licence, a club or a class, licence numbers
          of an unexpected form, classes without a course.</li>
        <li><b>The results files</b>: the federation's file — in France “FFCO file”, a CSV in OE 2003's layout, the results by course, the one
          the federation receives for its ranking; “IOF XML” 3.0, with split times (WinSplits, Livelox, other software); “MeOS”, the event to
          reopen in MeOS; “Web page”, the results and split times in one page to put online.</li>
        <li><b>“Publish on Ozimut”</b> sends the results to Arena › Results, as the organiser's file: from the “Chrono” tab (you must be signed
          in), for an event tied to a competition of the calendar. They replace those you uploaded there before.</li>
        <li><b>“Remember the cards”</b> notes on this computer each licence holder's card, for the next races. <b>“Save the file”</b> keeps the
          whole race in a .chronoz file, to archive.</li>
        <li>The <b>“Invoices by club”</b> open here too (see “Lists and accounts”).</li>
        <li><b>A relay</b> cannot yet be published in “Results”, and its files hold the results leg by leg: there is no team results file yet.
          The teams' ranking is on the screen and on the printed lists.</li>
      </ul>` },
    { id: "formats", part: "more", title: "The race formats", html: `
      <ul>
        <li><b>Individual</b>: the simple case, a class, a course. A class may have “Variations” (their names separated by “/”): the variation
          run is recognised when the card is read.</li>
        <li><b>Score event</b>: the type “Score event”, a course ticked “Score course” (the controls are taken in any order), the “Time limit”
          and the “Penalty per minute started” in “Event”, each control's points in “Units” (empty: one point).</li>
        <li><b>Relay</b>: the type “Relay”; in each class, the “Courses of the relay legs” — one leg per “;”, its variations separated by “/”
          (A1/A2; B; C1/C2). The “Teams” step creates the teams (“New team”: its name, club, class, bib, the runner of each leg; type a name,
          the entries that are in no team are offered) or imports them; “Number” gives the bibs, class after class (“First bib”, “Block per
          class”: 100 for 1, 101, 201…). <b>“Mass start of the late legs”</b> (step “Teams” and Start station): at the time chosen, from the leg
          given on, the runners whose team-mate has not come in leave together; their time runs from that time, and their team is ranked after
          those that were not restarted. “Cancel the mass start” goes back.</li>
        <li><b>Pairs and patrols</b>: in the class, “Teams of” (2 for pairs) and “Runners counted” — the team's time is that runner's at the
          finish; empty, all count and the time is the last runner's.</li>
        <li><b>Knockout sprint</b> (step “Starts”, “Knockout heats”): from a qualification's ranking, Chronoz spreads the runners over heats “in
          a snake”, for heats of equal strength; each heat is a class of its own, started together (“Number of heats”, “Runners per heat”,
          “First heat's start”, “Minutes between two heats”). The next round takes those “Through per heat” and, if wanted, “Fastest losers”,
          the fastest of those not through. Everyone keeps their card: its next read goes to their heat. A round where cards were read cannot
          be made again. The “Heats table” prints each round, then the final ranking.</li>
        <li><b>Several days</b> (step “Starts”, and Close station): add the stages already run, from a results file (IOF XML, OE, MeOS or
          Chronoz) or from another event of this computer. The overall ranking adds up the times, or counts points (1000 to each stage's
          winner), over all the stages or the best ones only (“Stages counted”). Runners are recognised by their licence, else by their name
          and club. <b>“Chase start”</b>, for the last day: the leader of the overall ranking by time leaves at the time given, the others behind
          by their deficit; beyond the “Largest deficit”, and for those who lack a stage, a start one after the other at a fixed interval.</li>
      </ul>` },
    { id: "lists", part: "more", title: "Lists and accounts", html: `
      <ul>
        <li><b>The ready-made lists</b>: the start list by class, by course, minute by minute (for the start team) and by club; the results,
          with or without split times; each runner's receipt.</li>
        <li><b>“Compose a list”</b> (step “Starts”, group “Print”): your own lists of results, starts or entries — the grouping (class, course,
          club), the columns and their order, the sorting, the classes and statuses kept, only the first of each group (3 for the podiums),
          split times, one page per group, the text size, the orientation, lines above and below. The preview shows the list as it will print;
          it is printed, exported as a “CSV file” or opened on a “Screen”. Once saved (<kbd>Ctrl</kbd>+<kbd>S</kbd>) it is kept with the event
          and appears under “My lists” at the Monitor and Close stations.</li>
        <li><b>“Invoices by club”</b> (Desk and Close stations): what each club owes, entry fees and hired cards. You set the “Price of a hired
          card”, the title, a “Numbering prefix”, the organiser's heading and the footer (bank details, payment terms); you mark a club paid;
          you print one club, all the invoices, or only the clubs that owe something; two CSV exports, summary and details.</li>
      </ul>` },
    { id: "kit", part: "more", title: "The equipment", html: `
      <h3>Card readers</h3>
      <ul>
        <li><b>SPORTident</b>: plug the master station in by USB, then Prepare › Equipment › “SPORTident” (or the Finish station's ribbon). In a
          browser it needs Chrome or Edge on a computer — not Firefox or Safari, not a phone —; the browser asks you to choose its port and
          remembers it. The application chooses the port itself: with one serial port only, that one; with several, the SPORTident station's;
          if several remain, it asks “Which one is the reader's?”. Cards SI5 to SI11, SIAC and pCard are provided for.</li>
        <li><b>“Set the clock”</b> sets the reader to the computer's time: check the computer's clock first.</li>
        <li><b>Emit</b>: choose Emit as the “Timing system”, then “Emit” for a 250 reader or an MTR4. From an eScan or an eScan2 (“Emit eScan”)
          Chronoz receives only its status and emiTag passings, not the cards' content: Emit does not publish its format. So a race with Emit
          cards cannot be read out with an eScan; it takes a 250 or an MTR4. Emit's other units (ECU, ETS) are not supported.</li>
      </ul>
      <h3>The receipt printer</h3>
      <ul>
        <li>Prepare › Equipment › “Receipt printer”, “Print on”: a receipt printer on a serial port, USB or Bluetooth (the common models, Epson
          and compatibles, receive the receipt directly: choose its port and speed); the system's printer, with its print dialog; and, in the
          application, <b>“The printer chosen, without a dialog (application)”</b>.</li>
        <li>Without a dialog, “Printer” lists the printers installed on the computer; the default one has a star. So the receipt printer must
          first be installed in the system, with its driver.</li>
        <li>“Paper”: 58 mm or 80 mm. “Test receipt” checks it all. “Print the receipt as soon as a card is read” (or “Automatic receipt” at the
          Finish station) prints without asking.</li>
        <li>Lists (results, start lists, invoices) go through the system's print dialog. Exported files ask where to save them: the events
          folder the first time, then the folder used last.</li>
      </ul>
      <h3>Radio punches</h3>
      <ul>
        <li>Tick “Radio control” on the unit, at the “Units” station. The punches come in through the application, which listens to the radio
          relays, or are noted with “Punch by hand”; the Speaker shows them (“Radio punches”).</li>
        <li>The application listens on <b>TCP port 10000</b> for the punches radio relays send with the SIRAP protocol. Set the relay, or its
          software, to send to this computer's address, port 10000.</li>
        <li>The punches go to the <b>event opened last</b> in the application. A punch relayed twice counts once. A whole card sent by a relay is
          taken as a card read.</li>
        <li>If port 10000 is taken by other timing software, the application starts without radio, and “About” says so. Close the other
          software and restart the application.</li>
      </ul>` },
    { id: "links", part: "more", title: "Several stations", html: `
      <p>A station alone, without the Internet, keeps everything itself. As soon as there are several, or so as not to depend on one computer,
        Prepare › Connections offers three means, which can be combined; “Check” warns as long as the race is kept on this computer only.</p>
      <ul>
        <li><b>The copy on Ozimut</b>: whenever there is Internet, every operation is copied to Ozimut; another computer opening the same event
          takes the race over, and nothing is lost if this one breaks down. It is in place for an event opened in the “Chrono” tab, from “From
          Ozimut” or with “Launch Chronoz”. In the tab, “Give the other stations access” makes a key that travels with the race: the stations
          without an account (a phone, an application opened otherwise) then exchange with Ozimut too, with nothing to type.</li>
        <li><b>The arena's other computers</b>: the application links them together without the Internet, with the “Event code” shown here (see
          “Linking the arena's computers”).</li>
        <li><b>The event file</b>: “Save the file” puts the whole race in a .chronoz file, to carry on a USB stick; “Load a file” adds it to the
          race in hand, doubling nothing. In Chrome or Edge, “Keep a log in a folder” also writes every operation into a folder of the computer
          (the application always does).</li>
      </ul>
      <p><b>The live results</b> are set here too: “Show the results live on Ozimut” — the results appear in Arena › Live, updated about every
        twenty seconds. The <b>“Operator's name”</b> is noted with every change, for the referee's log.</p>` },
    { id: "rules", part: "more", title: "The rules by country, and the limits", html: `
      <p>The event's “Rules” set the age classes, the habits of the draw, the kinds of entry (licence holder, day licence, member of another
        federation, no licence) and the federation's file.</p>
      <table>
        <thead><tr><th>Rules</th><th>Age classes</th><th>Draw</th><th>Results and file</th></tr></thead>
        <tbody>
          <tr><td>France (FFCO)</td><td>H and D</td><td>By course, never two runners of a club one after the other</td><td>By course; “FFCO file”</td></tr>
          <tr><td>Canada (Orienteering Canada)</td><td>M and F</td><td>By class, no club rule</td><td>By class</td></tr>
          <tr><td>IOF rules (other countries)</td><td>M and W</td><td>By class, never two runners of a club one after the other</td><td>By class</td></tr>
        </tbody>
      </table>
      <p>These habits are only the values offered: the draw and Monitor let you choose by course or by class.</p>
      <p><b>What Chronoz does not do yet, or has not yet proved</b>:</p>
      <ul>
        <li>no trial on real equipment (SPORTident or Emit stations, a receipt printer) or with a real MeOS;</li>
        <li>the content of Emit cards read by an eScan or an eScan2;</li>
        <li>a team results file for relays, and publishing a relay in “Results”;</li>
        <li>the “Chrono” tab and the “From Ozimut” list for others than Ozimut's administrators.</li>
      </ul>` },
    { id: "hub", part: "app", title: "Linking the arena's computers", html: `
      <p>Every computer the application runs on is equal: no master, no central computer to choose. Each keeps its own full copy of the race
        and its own log. All they need is to be on the same local network — a Wi-Fi access point or a plain router, with no Internet.</p>
      <h3>How they find each other</h3>
      <p>Every few seconds each application announces on the local network who it is, its version and which events it holds (their name and
        day, never their code). Two applications holding the same event link to each other by themselves and keep each other up to date.
        Links go through any of the computers: it is enough for each one to reach at least one other. A computer that leaves or restarts
        catches up by itself, when it is back, with what was done without it.</p>
      <h3>The event code</h3>
      <p>Every event has a six-character code, letters and digits that cannot be mistaken for one another (never O, 0, I, L or 1). It is
        shown large in Prepare › Connections, card “The arena's other computers”, under “Event code”. It is made by itself with the event,
        in the application as in Ozimut's “Chrono” tab. It protects the event: another computer must know it to link, and it is never
        announced on the network — an application proves it knows the code without saying it.</p>
      <h3>Joining the event from another computer</h3>
      <ol>
        <li>Install the application on that computer and open it.</li>
        <li>Its home screen has a card “On the network”: the events of the arena's other computers, each with the computer holding it
          (“on FINISH-PC”). Click the event.</li>
        <li>Type its code, in upper or lower case, then “Join”. The event opens and fills in within moments. A wrong code is refused: “That is
          not this event's code.”</li>
      </ol>
      <p>The code is asked once only: after that this computer links by itself, at every launch, on any network. Nothing has to be done again
        after a restart.</p>
      <p>In Prepare › Connections, the card “The arena's other computers” gives the code, the computers linked (“2 other computers linked:
        FINISH-PC, DESK-PC”, or “No other computer shares this event yet…”) and the other applications seen on the network. The top bar sums
        it up: “1 other computer linked”, “No other computer”.</p>
      <h3>The same version everywhere</h3>
      <p>The computers of one team must run the same version of the application. When computers linked, or seen on the network, run another
        version, Prepare › Connections says so (“Different versions: … (this computer: …). Update every computer before the race.”) and the
        links chip in the top bar turns orange. Do not time a race with mixed versions: update the computers beforehand (see
        “Updating”).</p>
      <h3>A computer does not show up?</h3>
      <p>Some networks (public Wi-Fi, a school's network) stop computers from finding each other. In Prepare › Connections, open “A computer
        does not show up?”, give the address and key of the other computer's application, then “Connect”. Its menu Help › “About Chronoz”
         gives an address of the form <code>http://192.168.1.20:8377/?k=…</code>: the address is <code>192.168.1.20:8377</code>, the
        key what follows <code>?k=</code>. That link too is kept from one launch to the next.</p>
      <h3>Phones and screens</h3>
      <p>A phone, a tablet or a screen (speaker, results, referee, start list) has nothing to install: its browser opens the address of any
        computer the application runs on. Prepare › Connections gives it (“Phones and screens without the application (speaker, results,
        referee): open <code>http://192.168.1.20:8377/?k=…</code>”), and so does Help › “About Chronoz”. What follows <code>?k=</code>
        is that application's <b>key</b>; without it, the page asks for it in a field marked with a key. Choose the event in the list: this
        station sees the race within moments and writes to it like the others. A station that loses the network carries on alone and
        reconnects by itself when it is back; nothing is lost.</p>
      <h3>One station, one role</h3>
      <p>Add <code>&amp;role=</code> to the address so that a station shows only what concerns it, for example
        <code>http://192.168.1.20:8377/?k=…&amp;role=start</code>:</p>
      <table>
        <thead><tr><th>Role</th><th>Stations shown</th></tr></thead>
        <tbody>
          <tr><td><code>desk</code></td><td>Desk</td></tr>
          <tr><td><code>start</code></td><td>Start</td></tr>
          <tr><td><code>finish</code></td><td>Finish and Monitor</td></tr>
          <tr><td><code>speaker</code></td><td>Speaker and Monitor</td></tr>
          <tr><td><code>referee</code></td><td>Referee and Monitor</td></tr>
          <tr><td>(no role)</td><td>Every station</td></tr>
        </tbody>
      </table>
      <p>Once the event is open, the browser's address names it (<code>&amp;ev=…</code>): keep it as a bookmark, it reopens that event
        directly, in that role.</p>
      <h3>Card readers and receipt printers</h3>
      <p>A browser lets a page talk to a card reader, or to a receipt printer on a serial port, only when the page comes from a secure
        site or from the computer itself. So a page opened at another computer's address cannot read cards: it suits the start, monitoring,
        the speaker, the referee, a desk without a reader. <b>Every computer that reads cards or prints receipts has the application</b>,
        linked to the others as above.</p>
      <h3>What we advise</h3>
      <ul>
        <li><b>A day or two before the race</b>, at home with the Internet: open the application on every one of the computers, so that they
          all have the same version, and open the event there with “From Ozimut”.</li>
        <li><b>No Internet at the arena</b>: install the application on every computer that reads cards or prints receipts; create (or
          import) the event on one of them; on each of the others, home screen › “On the network” › the event › its code. Phones and screens
          open the address given in Prepare › Connections.</li>
        <li><b>With the Internet</b>: Ozimut's “Chrono” tab everywhere, or the application, which adds silent receipt printing — straight to
          the printer chosen, without a print dialog — and a copy of the race on the computer's disk.</li>
      </ul>
      <p><b>Not yet tried at a real arena.</b> The links have only been tried between several applications on one computer, never yet between
        real laptops on an arena's network. Some networks block the announcements: “A computer does not show up?” is then the way.</p>` },
    { id: "tab", part: "app", title: "Ozimut's tab and the application", html: `
      <p>An event's “Chrono” tab on ozimut.com is for preparing at home, and for timing at an arena that has the Internet: the stations open in
        the tab keep each other up to date through the copy on Ozimut.</p>
      <h3>“Launch Chronoz”</h3>
      <p>On a computer where the application is installed (with <code>Chronoz-Setup.exe</code> on Windows, on a Mac, or the AppImage on Linux
        once launched a first time), the tab's “Launch Chronoz” button opens the application <b>directly on that event</b>: its name, date,
        place and club, and the key of its copy on Ozimut. The application first catches up with what the tab has prepared, then everything
        stays up to date both ways. The browser may ask whether to open “Chronoz”: accept, and tick to always allow it for ozimut.com. If
        nothing opens, the tab says so: install the application, or update it (version 0.4 or later). The Windows portable version is not
        opened by this button: use “From Ozimut” on its home screen.</p>
      <h3>Linking the tab to the running application</h3>
      <p>On a computer the application runs on, the tab can also link to it: Prepare › Connections › “Look for the app on this computer”
        (Chrome or Edge). The top bar then shows “Application”, then the number of other computers linked. From then on the tab's event is in
        the application too, with its log in the folder, and the arena's other computers can join it with its code.</p>
      <p><b>The tab links only to the application of its own computer</b>, never to another's: a secure page (https) may not talk to a plain
        local page (http). If the tab answers “The Chronoz app was not found on this computer.”: check that it is running and, if the browser
        asks for permission to reach devices on the local network, grant it.</p>` },
    { id: "data", part: "app", title: "Where the data is", html: `
      <ul>
        <li><b>The events</b>: in Documents › “Chronoz”, one log per event, <code>&lt;event&gt;.chronoz.jsonl</code>. Every operation
          is added to it and written to the disk the moment it happens; the file is never rewritten. It is read again when the event is
          reopened (a last line cut by a power failure is skipped). Every computer of the arena has its own, complete.</li>
        <li><b>The file <code>hub.json</code></b>, beside them, keeps this computer's identity on the network, the event opened last, the
          event codes typed to join an event and the addresses added by hand (“A computer does not show up?”).</li>
        <li><b>Backing up</b> is copying that folder. A log opens on another computer through File › “Open an event file…”.</li>
        <li><b>The settings</b>: <code>settings.json</code>, in the application's settings folder — <code>%APPDATA%\\Chronoz</code> on
          Windows, <code>~/Library/Application Support/Chronoz</code> on macOS, <code>~/.config/Chronoz</code> on Linux: the
          application's key (the one phones and links added by hand ask for), the folder last saved to, the choice
          “Keep Chronoz up to date” if you unticked it, and, once the application is linked to Ozimut, this computer's key on your account
          and your name. A <code>"folder"</code> line, added by hand with the application closed, puts the events in
          another folder.</li>
        <li>The log holds names, clubs, licence and card numbers, and the event code: keep that folder as you keep your results files.</li>
      </ul>
      <h3>What leaves the computer</h3>
      <p>Everything stays on the computer, and on the arena's computers you link. On the local network the application announces the
        computer's name, its version, and the name and day of its events; it exchanges a race only with the computers that know its code, or
        its key. On the Internet it does only two things: ask GitHub whether a new version exists (see “Updating”; nothing about the
        computer, you or your events is sent), and what you ask of it with ozimut.com — the list of your events once the application is linked to your
        account, and the copy of an event opened from Ozimut (“From Ozimut”, “Launch Chronoz” or “Give the other stations access”). “Sign
        out”, on the home screen, removes this computer's key from your account.</p>` },
    { id: "update", part: "app", title: "Updating", html: `
      <p>At start, then every six hours, the application asks GitHub whether a newer version exists. Nothing about the computer, you or your
        events is sent; without the Internet nothing happens. What follows depends on how the application was installed:</p>
      <ul>
        <li><b>Windows, installed with <code>Chronoz-Setup.exe</code>, and Linux (AppImage)</b>: the new version is downloaded in the
          background. As soon as it is downloaded, a window offers <b>“Restart now”</b> to install it at once, or “Later”: it is then installed
          <b>when the application is closed</b>, and meanwhile a chip “Update x ready” in an event's top bar and Help › “Restart and install
          version x” offer it again. Restarting at once is never forced; do not do it while cards are being read, as the application closes
          for a minute.</li>
        <li><b>macOS and the Windows portable version</b>: the application only says that a new version exists — once a window offering the download page, then the chip “Version x available”,
          and Help › “Download version x…”, which opens the download page. Download it and install it by hand, as the first time (see
          “Downloading, installing, uninstalling”).</li>
        <li>Help › “Check for updates…” checks at once and gives the answer. Help › “Keep Chronoz up to date” (ticked by default) stops
          or resumes the checks.</li>
        <li><b>The version</b> running is in Help › “About Chronoz”. Events and settings are kept from one version to the next.</li>
        <li>An event file from a newer version is refused with a message: update the application to open it.</li>
      </ul>
      <h3>Before a race</h3>
      <p>A day or two before, open the application at home with the Internet <b>on every one of the computers</b>, and let it update: they
        will all have the same version. At the arena, without the Internet, the computers linked on an event say when their versions differ
        (Prepare › Connections, and the links chip turns orange): a team should not time a race with mixed versions.</p>
      <p>The application is not signed yet: a version downloaded by hand brings the same Windows or macOS warnings as the first time (see
        “Downloading, installing, uninstalling”).</p>` },
    { id: "trouble", part: "app", title: "If something goes wrong", html: `
      <table>
        <thead><tr><th>What happens</th><th>What to do</th></tr></thead>
        <tbody>
          <tr><td>“Launch Chronoz” opens nothing.</td><td>The application is not installed on this computer, or it is older than version 0.4, or
            it is the portable version: install <code>Chronoz-Setup.exe</code> (or update it), launch it once, then try again. Otherwise open
            the event with “From Ozimut”.</td></tr>
          <tr><td>“From Ozimut”: “Ozimut does not answer”.</td><td>The computer has no Internet, or ozimut.com does not answer. The rest of the
            application works without it: create or open the event by hand.</td></tr>
          <tr><td>“From Ozimut”: the sign-in was not accepted in time.</td><td>The code is valid for ten minutes only: “Sign in to Ozimut” again,
            and accept on the page that opens, signed in to the right account.</td></tr>
          <tr><td>“Chronoz cannot start”: ports 8377 to 8387 are all taken.</td><td>The application takes port 8377 or, if it is
            taken, the first free one up to 8387. Close the program that holds them. If the port is not 8377, the address to give phones
            changes: Prepare › Connections and “About” give the right one.</td></tr>
          <tr><td>“The data folder cannot be used”.</td><td>The “Chronoz” folder of Documents cannot be written to (a protected
            folder, or one being synchronised): free it, or name another folder in <code>settings.json</code>.</td></tr>
          <tr><td>Another computer does not show up in “On the network”, the bar says “No other computer”, or “The other computer does not
            answer.”</td><td>Check that it is on, that the application is running on it and that it is on the same network. At the first
            launch Windows asks once to allow Chronoz on private networks: accept (otherwise allow it in the Windows firewall). Some
            Wi-Fi networks isolate devices from each other or block the announcements, as public and school networks do: then use “A computer
            does not show up?”. UDP port 8379 (the announcements) and TCP port 8377 (the links and the pages) must pass between the
            computers.</td></tr>
          <tr><td>“That is not this event's code.”</td><td>Type again the code shown on the other computer, in Prepare › Connections. It never
            contains O, 0, I, L or 1.</td></tr>
          <tr><td>“Different versions: …”, or the links chip is orange.</td><td>The computers linked do not run the same version. Update them
            all with the Internet before the race (see “Updating”); without the Internet at the arena, install on each the same file,
            downloaded beforehand.</td></tr>
          <tr><td>Help › “Check for updates…” answers “The update server could not be reached.”</td><td>The computer has no Internet, or
            GitHub does not answer. No hurry: the application checks again at start and every six hours.</td></tr>
          <tr><td>A phone does not open the address.</td><td>Check that it is on the same network as the computer, that the computer's firewall
            lets “Chronoz” through, that the Wi-Fi does not isolate devices from each other, and that the address is the one in Prepare ›
            Connections or “About”.</td></tr>
          <tr><td>The page asks for a key.</td><td>Type what follows <code>?k=</code> in the address given by Prepare › Connections or
            “About”.</td></tr>
          <tr><td>Windows or the antivirus blocks the application.</td><td>It is not signed yet: see “Downloading, installing,
            uninstalling”.</td></tr>
          <tr><td>The card reader is not seen.</td><td>Check the cable and the reader's USB driver; close any other program holding its port
            (other timing software, the stations' configuration tool, a Chrono tab open in a browser); unplug and plug it again, then
            “Unplug” and plug the reader in again in Chronoz.</td></tr>
          <tr><td>The receipt does not come out.</td><td>Print a “Test receipt”; check the printer chosen, the paper, and that the printer
            prints from another program.</td></tr>
          <tr><td>The radio punches do not arrive.</td><td>“About” says whether port 10000 is taken; check the address and port set on the
            relay, and that the right event was opened last.</td></tr>
          <tr><td>The window stays empty or frozen.</td><td>View › “Reload”. Nothing is lost: the race is in the log.</td></tr>
        </tbody>
      </table>` },
  ],
};
