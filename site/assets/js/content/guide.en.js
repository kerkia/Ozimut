// The Documentation's guide to the site, in English (guide.fr.js is the reference: the same structure, the same chapters).
// build(X) receives the page's helpers and returns « The site » (the documentation's home) and the guides of Arena, Coach and
// Orga and Carto. A page is named as the English menu names it, with a link.
import APP from "../chrono/doc/app.en.js";
import { SETTER_NAME } from "../i18n.js";

export function build(X) {
  const { html, raw, subTabs, fr = true, admin = false, owner = false, track = false } = X;
  // a page of the site, as the menus name it
  const P = (href, label) => html`<a href="${href}">${label}</a>`;
  // a module's documentation
  const M = (mod, label) => html`<a href="#/documentation?module=${mod}">${label}</a>`;
  // a tab of the module's documentation shown (Orga: « Course setting »)
  const D = (tab, label, goto) => html`<a href="#/documentation?onglet=${tab}${goto ? `&voir=${goto}` : ""}" data-tab-link="${tab}"${raw(goto ? ` data-goto="${goto}"` : "")}>${label}</a>`;
  const chapters = (list, CH) => raw(subTabs(list, list[0][0]).s.replace(/<div data-subpanel="([a-z-]+)"( hidden)?><\/div>/g, (m0, k, hid) =>
    `<div data-subpanel="${k}"${hid || ""}>${CH[k]().s}</div>`));
  const slide = (kicker, title, body, id) => html`<section class="mx-slide"${raw(id ? ` id="${id}"` : "")}><p class="mx-kicker">${kicker}</p><h2>${title}</h2>${body}</section>`;
  const list = (items) => html`<ul class="mx-list">${items.filter(Boolean).map((i) => html`<li><span>${i}</span></li>`)}</ul>`;
  // a chapter of Orga's documentation
  const CHAP = (chapter, label) => html`<a href="#/documentation?module=orga&voir=${chapter}" data-tab-link="orga" data-goto="${chapter}">${label}</a>`;
  // Chronoz's own documentation (site/assets/js/chrono/doc/app.*.js, which the application shows too): a slide a section, the parts asked
  // for — « Chronoz » the stations and what goes further, « L'application Chronoz » getting started and the application
  const appDoc = (kicker, parts) => html`${parts.includes("start") ? html`<p class="muted" style="margin:0 0 14px">${APP.lede}</p>` : ""}${APP.sections.filter((sec) => parts.includes(sec.part)).map((sec) => slide(kicker, sec.title,
    raw(sec.html.replace(/<table>/g, '<div class="table-wrap"><table class="data compact">').replace(/<\/table>/g, "</table></div>")), `chrono-app-${sec.id}`))}`;

  // what each documentation says under its title
  const LEDE = {
    home: html`Ozimut in a few words, then each module's documentation: choose the one you want.`,
    arena: html`The competitions: the calendar, the organisers' results, live results and the split-time analysis.`,
    coach: owner ? html`Training: GPS track analyses, control descriptions, map symbols, games and the MAS.`
      : html`Training: GPS track analyses, games and the MAS.`,
    orga: html`The organiser's events, one race or one training session each: starts, timing with Chronoz, live results, results, analysis and team.`,
    tracer: html`Course setting, in a module of its own, ${SETTER_NAME}: it often starts before the event, and its courses stay confidential, kept to its setting team.`,
    carto: html`Drawing and updating orienteering maps in the browser: OCAD and Mapper files, open data and LiDAR, field work with your phone, printing, teamwork.`,
  };

  // ======================================================================================================
  // The site: the documentation's home, short
  // ======================================================================================================
  function site() {
    return html`
      ${slide("The site", "Modules and account", html`
        <p>Ozimut has several modules, Arena, Stats, Coach, Orga and Carto: the modules page, where you land, offers to pick one, and the top bar
          then shows its pages only. The Ozimut logo brings you back there at any time. Orga and Carto, the organisers' and mappers' modules, show
          only to those who use them: tick them when registering, in Settings › Modules or at the bottom of the modules page, or let them come by
          themselves — they appear as soon as you join the team of an event, a course setting or a map, or start one. Arena, Stats and Coach can be
          hidden in Settings › Modules. A hidden module still opens from a link; Orga is used on a computer, Carto on a phone too.</p>
        ${list([
          html`<b>Without an account</b>, Ozimut shows what is public: Arena, Coach except comparing with the other runners, and in Stats the runner, the ranking and the
            races over the period the federation publishes openly.`,
          html`<b>An account</b> opens with an e-mail address and a password, then the countries where you race (${P("#/reglages?onglet=pays", "Settings › My countries")}).
            For France, your name and licence number are checked against the list of licensees: this is what opens ${fr ? "the rankings and your runner page" : "the French rankings"}.
            The account keeps only what it needs; ${P("#/compte/confidentialite", "Site rules and privacy")} says what, where and for how long.`,
          html`Under your name: the modules page, this documentation, the ${P("#/reglages", "Settings")}, “Write to us” and signing out. The pages still
            in trial carry a “beta” mark, those still being built an “alpha” one.`,
        ])}`, "menus")}
      ${slide("The site", "My club", html`
        <p>${P("#/monclub", "My club")}, under your name, gathers your club: in France you are a member of it through your licence; elsewhere, you
          ask to join it. It shows its members and their roles (manager, organiser, mapper, treasurer, coach), its events, its maps and its accounts. A
          board member becomes a manager by asking (“Manage my club”), then gives the roles.</p>
        <p id="roles"><b>The roles and what they open</b></p>
        ${list([
          html`<b>Member</b>: sees the other members and their roles, the club's events, the list of its maps (as thumbnails) and their own account.`,
          html`<b>Manager</b>: sets the club up, gives and takes back roles, invites, accepts or removes members, chooses the clubs to net with; also has everything the organiser, mapper and treasurer have — not the coach.`,
          html`<b>Organiser</b>: creates the club's events, links them to the calendar at once and is on their teams (when the club says so); sees the club's maps and uses them for an event, without downloading them.`,
          html`<b>Mapper</b>: keeps the map library: adds maps and their new versions, downloads them, sets who may use them and their embargo; edits without an invitation the Carto maps open to the club's mappers.`,
          html`<b>Treasurer</b>: follows the amounts due and the payments, reads the bank statement, keeps each member's account and sends the year-end statements; also sets who pays the entries, the bank account and netting.`,
          html`<b>Coach</b>: sees, in the map analyses, the GPS tracks the club's members show to their coaches only.`,
          html`<b>Guest</b>: through a manager's link: a member until the day given, with the roles the link gives.`,
        ])}
        ${list([
          html`<b>What the club pays for</b>: each club chooses who pays its members' entries — each their own, the club for championships, for all,
            or for those the treasurer ticks. The entry form tells the runner.`,
          html`<b>The accounts</b>: each member sees what the club paid for them and what is left to repay. The treasurer sees what other clubs owe
            for their runners at the club's races, what the club owes organisers, each member's account and year-end statement (a PDF, e-mailed
            in the club's name), netting with the clubs that accepted it, and a journal to download. The bank statement is read in the browser,
            without being sent: transfers carrying a reference are marked paid.`,
          html`No payment goes through Ozimut: transfers are made between people and clubs; Ozimut only says who owes what to whom.`,
        ])}`, "club")}
      ${slide("The site", "Country, language and theme", html`
        ${list([
          html`<b>The country</b>, at the top, chooses the competitions you see: the calendar of some thirty countries, read every morning at their
            federation, their results and live races, open to all. Rankings exist only where Ozimut has the federation's results: France
            (${fr ? "the official CN and " : ""}the Ozimut index) and Spain (the Ozimut index).`,
          html`<b>The language</b>, French, English, German or Spanish, changes on this device and, signed in, for the account (the e-mails follow).`,
          html`<b>The theme</b>, under the moon: Day, Clearing, Forest, Undergrowth or Night; light on a computer, dark on a phone by default.`,
        ])}`, "pays")}
      ${slide("The site", "Alerts", html`
        <p>In the ${P("#/reglages", "Settings")}, each alert goes by e-mail, by notification, or both: <b>one of my races is online</b>${fr ? "" : " (with a French licence)"},
          <b>my start time is published</b>, <b>a new race in my regions</b> and <b>entries close soon</b>. Notifications are set device by device; alert
          e-mails are opened account by account, as the site can only send a limited number.</p>`, "compte")}
      ${slide("The site", "On your phone", html`
        ${list([
          html`<b>The app</b>: “Install the app” in the menu under your name (Chrome, Edge, Android); on an iPhone, Share › “Add to Home Screen” — also
            the only way to receive notifications there.`,
          html`<b>Sharing a track</b> from your watch or phone to Ozimut opens the ${P("#/analyse-solo", "Solo analysis")} with the file; nothing is
            sent.`,
        ])}`, "telephone")}`;
  }

  // ======================================================================================================
  // Arena
  // ======================================================================================================
  const ARENA = [["competitions", "The competitions"], ["resultats", "Results"], ["direct", "Live"], ["analyse", "Analysis"]];
  function arena() {
    return chapters(ARENA, {
      competitions: () => html`
        ${slide("Arena", "One page, every competition", html`
          <p>Arena is a single page, the chosen country's ${P("#/agenda", "Competitions")}: three boxes choose today's, the coming ones and those of the
            last 60 days. The calendar comes every morning from the federation's — races, and also training sessions, camps and courses. Filter by date,
            discipline, region${fr ? ", département, and the races that count for the CN" : ""}; on a computer, a map shows where they take place.${fr ? " The championships and nationales of the coming seasons also come from the national calendar, often provisional, before their organiser puts them on the agenda: they are marked “provisional”, and their date and organiser may still change." : ""}</p>
          ${list([
            html`<b>A coming competition</b> opens beside the list: the place and the way there, the announcement, ${fr ? "the number of entries per course, " : ""}the
              entry deadline, and buttons when they exist — the start list${fr ? " (with each runner's CN and the place it predicts)" : ""}, “Follow live”,
              GPS tracking.`,
            html`<b>Entering</b>: when its organisers have opened entries on Ozimut, the competition offers “Enter”. With your account you enter
              yourself, “My runners” (family, friends, licensed or not) and your children; without an account, the form creates it at the same time.
              The amount shows before you confirm — or “paid by your club” when your club pays for this race —, then the reference to give on the
              transfer and the organiser's account. ${P("#/mes-inscriptions", "My entries")} gathers them; the list of entrants is public, without
              amounts or licence numbers.`,
            html`<b>A past competition</b> opens its page: the results as the first tab, then, when split times are published, each view of their analysis.
              “‹ Competitions” brings you back to the list where you left it.`,
          ])}`)}`,
      resultats: () => html`
        ${slide("Arena", "The organisers' results", html`
          <p>The results of the last 60 days appear as their organisers publish them, often the same evening, days before the federation. Ozimut looks for
            them itself several times a day, and every 20 minutes on Saturday and Sunday evenings:</p>
          ${list([
            html`on results <b>platforms</b>: liveresultat, WinSplits, Helga, O'Live, SPORTident Center, OResults, OrientLive, MeOSDjango sites (Orientation Data among them);`,
            html`on the organising <b>club's website</b>: its pages and files (OE or MeOS HTML, IOF XML, PDF);`,
            html`in the organisers' <b>uploads</b> and their <b>live broadcasts</b> (see ${M("orga", "Orga")}'s documentation).`,
          ])}
          <p>A race under way says so (“under way”) while runners are out. When there are several documents, Ozimut shows the best: the organiser's before
            the platforms', live results last (they are not corrected afterwards). Runners are recognised by their name and club.</p>`)}
        ${!fr ? "" : html`
        <section class="mx-slide">
          <p class="mx-kicker">Results</p>
          <h2>Provisional scores and CNs</h2>
          <p>The site calculates provisional scores with each method's rules, for the runners it recognises.</p>
          ${list([
            html`<b>Official</b>: each recognised runner's official CN 15 days before the race, and FFCO's rule (an ordinary mean over the fastest
              two thirds).`,
            html`<b>Ozimut</b>: each recognised runner's usual level 15 days before the race, the course's Ozimut value (the
              mean of level × time over the fastest: 90% of the field in forest, two thirds in sprint), and the day's rescaling factor. The provisional
              Ozimut index after the race follows the rule of places.`,
            html`Only lists <b>by course</b> are scored. A list by class is scored course by course once it is known which classes
              ran on which course (from the same race's lists by course, FFCO's entry list or the race announcement). Runners
              who are not recognised stay without a CN.`,
            html`These values are provisional until FFCO publishes the results: the final values may differ if results are corrected
              or runners added.`,
          ])}
        </section>`}`,
      direct: () => html`
        ${slide("Arena", "Live", html`
          <p>On race day, “Follow live” relays the results published during the race on liveresultat, O'Live, SPORTident Center, OResults, OrientLive, a MeOSDjango site, or sent
            by the organiser from their timing software. A competition where a control or the finish recorded a punch in the last half hour is marked
            “live”.</p>
          ${list([
            html`<b>By course or by class</b>: place, time, gap, start time${fr ? ", each runner's CN and the place it predicts, and the score of their time" : ""}.
              A runner still out has an estimated finish time from their radio controls and the finishers' times.`,
            html`<b>Follow</b>: “My club” (your club's runners, every class), “Still on course”, “All punches” of the last 15 minutes, and your club's,
              which can make the phone vibrate and ring at each punch.`,
            html`<b>Recent punches</b> are green (under 3 minutes), then yellow (under 9); a search finds a runner or a club.`,
            html`As soon as a split time comes in, “Analysis” analyses the race live.`,
          ])}`)}`,
      analyse: () => html`
        ${slide("Arena", "Analysis", html`
          <p>When split times are published, a race's page analyses them course by course, in several views: Table, Gaps, Passings, Legs, Profile,
            Head-to-head, Groups, Autonomy, Regularity and Summary.</p>`)}
        <section class="mx-slide">
          <p class="mx-kicker">Splits</p>
          <h2>Time lost and mistakes</h2>
          ${list([
            html`On each leg between two controls, the <b>time lost</b> is the gap between the runner's time and the time their usual pace
              on this race would have predicted. It is negative when the runner goes faster than usual. A leg's reference time is the mean of the
              fastest times (the fastest sixth, the winner left out), and the usual pace the runner's time on the legs run without a mistake over their
              reference times: a long leg counts more than a short one, as in MeOS.`,
            html`A <b>mistake</b> is a leg on which the runner lost at least 20% of the leg's time <b>and</b> at least 10 seconds; both thresholds
              can be adjusted. The “Lost” and “Without time lost” columns count only the mistakes.`,
            html`The <b>gaps</b> are measured against the “superman”, an imaginary runner with the best time on every leg, among all the
              runners or among those being compared.`,
            html`The <b>groups</b> spot the runners who pass the same controls a few seconds apart, control after control.`,
          ])}
        </section>
        <section class="mx-slide">
          <p class="mx-kicker">Splits</p>
          <h2>Passings, autonomy, regularity, timing check</h2>
          ${list([
            html`The <b>passing times chart</b> places each runner at the time of day they punched each control (their start time plus their
              cumulative time): lines that meet are runners together, a steeper line is a runner catching others up.`,
            html`<b>Autonomy</b>, who followed whom: on each leg, two runners of the course who left the same control less than 20 seconds apart are compared
              all along it, each assumed to move at a steady speed between the two controls. Less than 7 seconds apart, they run together; from 7 to 20
              seconds, less and less. The one who passes second follows the other. The follower index is the time run behind minus the time run in front,
              as a share of the race time: positive for a follower, negative for a leader. Following saves time (the other reads the map and opens the
              way), hence the interest in spotting it; both thresholds can be adjusted.`,
            html`<b>Regularity</b>: on each leg, the performance index is the reference time (the mean of the best quarter of times) divided by the
              runner's time, 100% for going as fast as the best. Irregularity is the standard deviation of these indices, each leg weighing its reference
              time, relative to the runner's mean index: a steady runner keeps the same pace from one leg to the next, an irregular one alternates good
              legs and hesitations. A leg's spread, with each runner's level set aside, shows the legs where everyone varied: the tricky legs. Only the
              runners who finished with all their times count.`,
            html`The <b>timing check</b> reads the split times themselves. A leg run in negative time at the same control for at least two runners
              betrays a unit set to the wrong time (this control's or the previous one's): it shifts everyone who punches it. An isolated negative leg
              betrays a card not cleared, which keeps the punches of an earlier race. A runner ranked without a control the others punched probably
              punched it before their start, and the software discarded that punch. The organiser sees it when depositing their results, before
              publishing them; readers see it above the analyses, and the cells concerned are framed in the table.`,
          ])}
        </section>`,
    });
  }

  // ======================================================================================================
  // Coach
  // ======================================================================================================
  const COACH = [["carte", "Analyses"], ["solo", "Solo analysis"], ["multi", "Compare with the other runners"], ["cartes", "My maps"], ["entrainements", "Club trainings"], ...(owner ? [["definitions", "Control descriptions"], ["symboles", "Map symbols"]] : []),     // (the accounts named Le Helloco only, auth.owner)
    ["jeux", "Games"], ["vma", "MAS"], ["routes", "Computed routes"], ...(track ? [["suivi", "GPS tracking"]] : [])];     // (every account's since 2026-11-04)
  function coach() {
    return chapters(COACH, {
      carte: () => html`
        ${slide("Coach", "Analysis", html`
          <p>${P("#/analyses", "Analysis")} opens on the list of the competitions and training sessions whose organiser has published the map and courses.</p>
          ${list([
            html`<b>The list</b> is filtered by period, by country (above the list), by type (competitions or training sessions), by organising club and by name;
              on a computer, the country's map is beside it, and the event's map shows as a thumbnail under the mouse.`,
            html`<b>An event chosen</b> offers two actions: <b>View the analysis</b> (the shared tracks, replayed together; the map opens full screen on your course, framed on the course
              and the tracks, its panels folded) and <b>Add my track</b>, with the choice of who will see it ("Visible to"): <b>Everyone</b> (your track joins the others', with your consent), <b>Me and my club's coaches</b> (you see it among the others', and only
              the coaches your club named in "My club" see it too: neither the organiser nor the other runners) or <b>Me only</b> (nobody else sees it, and you see it among the others' tracks). Solo analysis is for your own maps. The send window asks again, and "My track is visible to"
              lets you change your mind afterwards. Adding a track needs an account, and the organiser can close either way.`,
            html`<b>Add my own event</b> opens Solo analysis on your map and your track, for a training session or any outing. If the track is from a race whose
              results are published, or from an event whose organiser has published the map, the page offers it.`,
          ])}`)}`,
      solo: () => html`
        ${slide("Coach", "Solo analysis", html`
          <p>${P("#/analyse-solo", "Solo analysis")} replays your race on your map with your GPS track. You reach it from ${P("#/analyses", "Analysis")}:
            “Add my own event” (a training session, any outing, or a competition whose map you have: the page offers its published split times when the track is
            from it), or the map the organiser has published, with no map to provide and no calibration to do.</p>
          <p><b>Share</b> an analysis with a person (a coach, a friend): the "Share" button of a saved analysis, "Share my track with a person" in an event's analysis, "Invite a person" for its organisers. You type who it is for, Ozimut makes a link for that one person, usable once for 7 days; they open it with their account and find the analysis among theirs, marked "shared with you". You remove them whenever you like.</p>
          ${list([
            html`<b>The files</b>: the map (image, PDF, KMZ, or the OCAD or Mapper file itself), the track (GPX, FIT or TCX) and, if you have them, the
              map's georeferencing (KMZ, world file) and the courses in IOF XML. On a phone, “Photograph the map”.`,
            html`<b>The fit</b> is automatic: the course is read on the map, the track laid on it; if the reading goes wrong, a few clicks correct it.`,
            html`<b>The race</b> then plays back, full screen if you wish, leg by leg, with the time lost, the pace and the watch's curves (heart rate,
              cadence, altitude…).`,
            html`<b>The track</b> can be coloured by pace, heart rate, altitude, slope, cadence or power (what the watch recorded), with its legend;
              its start and end can be cut off (the warm-up, the way back), and <b>a picture</b> of the map with the track, a title and the legend
              exported, saved on your device.`,
            html`<b>No GPS track?</b> « Draw my route »: click your route on the map, control after control; the published split times (or those you type,
              the finish's at least) make it run like a watch's track; « Snap to the paths » then lays each leg on the nearest way the map reads. A drawn
              route cannot be used to compare yourself with the other runners. <b>📏</b> measures a distance on the map, and « Map orientation » can turn the
              current leg up.`,
          ])}
          <p>The map and the track are read in your browser and never leave it; only the controls' placing is kept, to find the analysis as you left
            it.</p>`)}`,
      multi: () => html`
        ${slide("Coach", "Compare with the other runners", html`
          <p>“${P("#/analyses", "Compare with the other runners")}” shows side by side the tracks of everyone who ran a competition or a training session, on the
            map its organiser prepared (see ${M("orga", "Orga")}'s documentation). Choose the race, add your track — it keeps only positions and times —,
            and compare. It needs an account.</p>
          ${list([
            html`<b>The replay</b>, as on Livelox: real time, mass start, waiting at controls, one leg at a time.`,
            html`<b>Left of the map</b>, the “Legs” tab (open from the start) details one runner's legs, and the “Analyses” tab the split times (those published for a competition), the gaps, the route variants, and for a training
              session the organiser's exercises (corridor, compass leg).`,
            html`<b>Access</b>: every account, a club's members (and its invitees, with the code the organiser gives them), or a password. Your own file also shows your curves beside the map, for you alone.`,
            html`Everyone can <b>comment</b> on their race (« My comment »), read by all who see the
              traces. The organiser can open the analysis <b>to visitors without an account</b>: they see only the traces of the runners who agreed. A
              <b>score</b> course (controls in any order) shows everyone's order.`,
          ])}`)}`,
      entrainements: () => html`
        ${slide("Coach", "The club's training sessions", html`
          <p>${P("#/entrainements", "Club trainings")} replaces the poll clubs pass round before each training.</p>
          ${list([
            html`<b>The trainings you can sign up for</b>: your club's, those whose link you were sent and those open to all. Each with its date, time, meeting point (GPS coordinates, a directions link), until when to sign up and the list of who is coming, with their club.`,
            html`<b>Signing up</b>: “Add my name”. You can also sign up someone else (a child, a friend) and take back the names you added at any time.`,
            html`<b>The club's link</b>, sent by its organisers and always the same, shows the club's trainings to those who receive it, without an account; with the training's code they see who signed up, add their name and club and open the analyses (signed-in members need neither). The page lists the trainings on the left, the next one shown first, then the last two months' with their analysis once online; what others change shows there by itself.`,
            html`<b>The organisers</b> create the training in Orga (a “club training” event) and open sign-up in its “Sign-up” tab: the time, the place, who sees the training (the club and the link, the club only, the link only, or everyone), the link to send and the list, where they add or remove anyone.`,
            html`The sign-up deadline is written in words (“before Tuesday evening”): Ozimut does not close sign-up.`,
          ])}`)}`,
      cartes: () => html`
        ${slide("Coach", "My maps", html`
          <p>${P("#/mes-cartes", "My maps")} keeps your maps and the routes you ran on them, like a DOMA of your own: a table of all your maps (date, place,
            department, region, country, tracks), sorted by any column and filtered by each column's list. A cell chosen shows beside it the maps with the same
            value (a map's name: that map alone), and the world map places them; a dot on the map chooses its row. Each map opens with its races drawn on it,
            one colour each or by pace. You need an account.</p>
          ${list([
            html`<b>Adding a race</b>: Solo analysis keeps each analysis there when “Save the analysis” is ticked (by default); in an organiser's map
              analysis that allows it, your race goes there by itself (the “Export” tab stops it on a device). An analysis saved again replaces the earlier one. What is kept is the map as you gave it and the route as
              it is drawn (positions on the map and times, controls), never the GPS file. The same map is kept once: another race on it is added to it.`,
            html`<b>Importing</b>: the JPEGs QuickRoute exports (the ones DOMA keeps), Ozimut's files, one by one or in a zip, or dropped on the page. Importing
              straight from a DOMA is not open yet: its button sends the Ozimut team a ready-made request to turn it on.`,
            html`<b>Exporting</b>: each map becomes a JPEG anyone can open (the map with your routes), which also holds the original map and the races; Ozimut
              reads it back as it was. Several maps ticked are exported together in a zip, shared by one link or deleted at once.`,
            html`<b>Personal data</b>: heart rate, altitude and cadence are kept only if you tick the box (unticked by default).`,
            html`<b>Sharing</b>: your maps are private. A link to all your maps, or to one, shows them to whoever gets it, even without an account, without the
              personal data; deleting the link ends the sharing. The whole library can also be shared with the people you invite: an invitation link,
              valid once and for 7 days, gives it a tab with your name in their “My maps”.`,
          ])}`)}`,
      definitions: () => html`
        ${slide("Coach", "Control descriptions", html`
          <p>The ${P("#/definitions", "Control descriptions")} present the IOF symbols column by column, each with its equivalent on the map, their names in
            23 languages and a search. “Reading a line of descriptions” goes through an example column by column. To revise, hide the names, guess the
            description from the map, or the map from the symbol.</p>`)}`,
      symboles: () => html`
        ${slide("Coach", "Map symbols", html`
          <p>The ${P("#/symboles", "Map symbols")} are the full legend of a forest map (ISOM 2017-2), colour by colour: each symbol with its number, name and
            meaning, those that must not be crossed marked. “What the colours say” explains how runnable the forest is by its green. To revise, hide the
            names or the drawings.</p>
          <p>These two pages are two tabs of ${P("#/apprendre", "Learning")}, with a third, “Training”: a photo of the terrain and four control circles on
            the map, which one is on the feature? Twenty questions of ten seconds by default; their number, their time and what the question shows
            (photo, name, description) can be set; each question's four extracts are grouped as in the quiz.</p>`)}`,
      jeux: () => html`
        ${slide("Coach", "Sixteen map-reading games", html`
          <p>The ${P("#/jeux", "Games")} are played on maps the site draws for each game — a forest with its relief and vegetation, a town, a maze — and
            “photos” of the terrain drawn the same way. Nothing is sent; when you are signed in, your games go into each game's “Leaderboard” (your 20 best, everyone's 20 best).</p>
          ${list([
            html`<b>Route choice</b>: Rapid route (draw the shortest), Course choice (20 seconds of map, 5 to choose), Fastest fork, Route choice
              between three or four routes.`,
            html`<b>Reading relief and terrain</b>: Contours, Uphill or downhill?, Matching maps, Spot the difference, Trail'O.`,
            html`<b>Memory</b>: Map memory, Photo memory, and the Maze, seen in the first person.`,
            html`<b>Theory and measuring</b>: Colour levels (quiz, certificate and true or false on the rules, from green to violet), Map puzzle, Scale and distance.`,
            html`<b>Descriptions</b>: Which control?, the training of “Learning” at two levels — Beginner, the quiz's groups, Advanced, extracts drawn at random — (a photo of the terrain, the right control circle on the map).`,
          ])}`)}`,
      vma: () => html`
        ${slide("Coach", "Maximal aerobic speed", html`
          <p>The ${P("#/vma", "MAS")} page presents the tests (in a laboratory, VAMEVAL, Léger-Boucher, half-Cooper, Cooper, shuttle, 45-15), calculates
            the maximal aerobic speed from a half-Cooper (6 minutes) or a Cooper (12 minutes) — the track's lane counts, as does the last incomplete lap —,
            gives the training paces it implies, and suggests free apps to run the tests.</p>`)}`,
      routes: () => html`
        ${slide("Coach · trial", "Computed routes", html`
          <p>In both GPS analyses, Ozimut suggests, for each leg, the fastest routes on the map, with their length, climb and
            an estimated time — and measures each runner's own route on the same model. In ${P("#/analyse-solo", "Solo analysis")}, every leg is
            computed and the "Routes" tab, left of the map, lists them leg by leg (the settings are in the "Route computing" tab, on the right); in “${P("#/analyse-club", "Compare with the other runners")}”, likewise, with the list of runners.
            It is a prototype: the routes follow the map as Ozimut reads it, and that reading can be wrong. The computing starts by itself, in the background, as soon as
            the analysis opens (during the calibration in Solo analysis), the leg shown first, so it is usually ready when the tab is opened; it is stopped in
            the "Route computing" tab, and the organiser of an analysis can switch it off for their event.</p>`)}
        ${slide("Coach · trial", "1. Reading the map by its colours", html`
          <p>The map is an image: Ozimut knows only its colours. Each pixel is classed: white (runnable forest), yellow (open land, lighter or
            darker), the three greens by their depth, olive (out of bounds), and the "inks" printed over them — black, grey, brown, blue and the
            course's purple.</p>
          ${list([
            html`<b>The paper first</b>: on a photo it is grey, warmer or colder, darker in a corner. Ozimut finds its colour (the light, nearly grey
              pixels), measures it in squares of some fifty metres and brings it back to white everywhere; an exported map, white already, is left as
              it is. A shade lighter than bare rock's grey is not rock.`,
            html`<b>The north lines</b> — long, straight, parallel and evenly spaced — are taken out (cyan in "Show the terrain as read"): otherwise they
              made strips of water or marsh across the map.`,
            html`An ink is a <b>line</b> or an <b>area</b> by its thickness, measured in metres: what remains once lines narrower than 7 to 10 m are
              erased (4 to 5 m in sprint) is an area. Thick black is a building or a large cliff (impassable), dark grey a building in sprint or bare
              rock in forest, thick brown a paved area, thick blue water.`,
            html`<b>Paths</b>: the thin black lines (or dark grey ones, as on a scan) make a network. Ozimut follows each line, its two ends and its
              direction, and joins the dashes of a dashed path end to end when they face each other across their gap. A chain at least 30 m long is a
              path, of one of three kinds from its dashes against the map's other paths: road or track (solid and thicker, or long thick dashes),
              footpath, small path (short dashes). Dots, triangles and a short isolated line are not.`,
            html`<b>The organisers' overprint</b>: purple printed over yellow, orange or green comes out red on paper. Its hatched areas are out of
              bounds; its bands of crosses along a road are forbidden routes — crossed, not followed; near the course's controls (their circles and
              numbers) it is ignored. Impassable walls and fences cannot be told from a path on a photo: their tick marks are too fine.`,
            html`<b>Thin blue lines</b> are streams and, close together, marshes. Contours, the course, text and dots are erased: each pixel takes the
              colour of the nearest terrain underneath.`,
            html`The map is then cut into cells of about 1.5 m, each with its most frequent terrain. "Show the terrain as read" draws these cells over
              the map, with their legend: the first thing to check. Ozimut warns when the reading looks wrong (much bare rock or buildings in forest,
              one terrain nearly everywhere, no path at all).`,
          ])}
          <p>Known limits: out-of-bounds hatching in purple is erased with the course; thin impassable cliffs, walls and fences are black lines like
            paths (the "Thin black lines" setting says what they are).</p>`)}
        ${slide("Coach · trial", "1b. Better: the OCAD or Mapper map", html`
          <p>The map's own file — OCAD (.ocd) or OpenOrienteering Mapper (.omap, .xmap) — tells the terrain without guessing: Ozimut reads it in
            your browser with the course setter's engine and draws each symbol exactly where it is.</p>
          ${list([
            html`<b>Areas</b> by their fill colour (or hatching: blue for a marsh, olive or purple for out of bounds), layer by layer as on the map
              — a green over a yellow wins. The colour rather than the number, except where the number says more: vegetation, walk, good
              visibility (409), uncrossable marsh (307; 309 in ISOM 2000), impassable vegetation (411 in ISSprOM).`,
            html`<b>Lines</b> by their number, in the map's standard, recognised from its symbols (ISOM 2017 and ISSprOM, ISOM 2000 and ISSOM 2007):
              roads and vehicle tracks (501 to 504), footpaths (505), small paths and rides (506 to 508) are the three kinds of path, solid even where
              the map dashes them; impassable cliffs, walls and fences (201, 515, 518; 201, 521 and 524 in ISOM 2000) stop the runner, except at a
              crossing point (519; 525 in ISOM 2000); passable walls and fences and vegetation boundaries are handrails; blue lines are streams.`,
            html`<b>Lines to cross</b>: earth banks, earth walls and erosion gullies (104 to 108), passable cliffs (202), passable walls and fences
              (513, 514, 516, 517 — in ISOM 2000: 106 to 110, 203, 519, 520, 522, 523) each cost a crossing time, 10 s by default for a runner at
              6:00 min/km (in proportion to the pace), calibrated on the runners' times when their routes cross at least 5 of them over 3 legs;
              where a path crosses them, nothing. So the routes go round them when the detour costs less.`,
            html`<b>Slow ground</b>: areas of dense boulder field (209), stony ground (210 slow running, 211 walk, 212 fight) and sandy ground (213)
              slow the runner on top of the vegetation (70, 40 and 15% of runnable forest by default); a boulder field (208) does not, as ISOM says.
              Stony ground drawn as single dots, far below the standard's density, does not count. Map analyses published before 10 November
              2026 have these lines and this ground only once published again.`,
            html`Contours, point symbols, text and the course are left out.`,
          ])}
          <p>In Solo analysis, an OCAD or Mapper file dropped alone <b>is</b> the map: drawn here, the track placed by its georeferencing. Dropped
            with an image of the map — or chosen in the "Computed routes" box, in both analyses — it serves the routes, placed on the image by its
            georeferencing: it must have one, and cover the map shown.</p>
          <p>An analysis published from the course setting, or whose courses come from an OCAD project (an event's “Analysis” tab, in Orga), keeps what
            the organiser's OCAD map says of the terrain: its routes read its symbols with no file to drop, and the out-of-bounds areas and the
            boundaries not to be crossed that the setter drew on the course are part of it. Only that drawing of the terrain is sent with the
            course, never the OCAD file.</p>`)}
        ${slide("Coach · trial", "2. The time of a step", html`
          <p>The time from one cell to the next is the distance, multiplied by the terrain's slowness and the slope's:</p>
          ${list([
            html`<b>Terrain</b>: its speed as a share of runnable forest's — road or track 130%, footpath 125%, small path 110%, open land 110%, rough open land 100%, the three greens 75, 45
              and 20%, marsh 65%, paved area 120%. Water, buildings, out of bounds (and grey in sprint) are impassable. All set under "Speed by
              terrain".`,
            html`<b>Slope</b>, read on the map's contour lines — surveyed on the ground by its mapper —, each set at its height from IGN's model (RGE ALTI, in France) or the "Terrain Tiles" elsewhere, which also fills between them ("Relief: model only" does without them; a contour misread makes a step): uphill, each metre climbed costs as
              much as 8 m on the flat (the "1 m of climb is worth" setting); gently downhill one goes a little faster (up to 9% at a 15% slope),
              steeper one brakes (at 30%, 29% slower than on the flat).`,
            html`Steps go in 16 directions (the eight neighbours and the knight's moves), which follows a straight line within 3%.`,
          ])}
          <p>That time is for a reference pace in flat runnable forest: 6:00 min/km by default, or the one typed, or — when none is typed — the
            runner's own: in Solo analysis, the median over their legs of their actual time divided by the model's time on their own route; in “Compare with the other
            runners”, the runners' median on the leg.</p>`)}
        ${slide("Coach · trial", "3. Navigation caution", html`
          <p>The shortest is not always the safest: far from any feature, deep in the forest, one reads the map more often, slows down, makes
            mistakes. Ozimut calls <b>handrails</b> paths, streams, edges between different terrains and the banks of what stops (water,
            buildings). Caution adds to a step's cost a share of its time that grows with the distance to the nearest handrail, full at 50 m:</p>
          <p class="mx-eq">cost = time × (1 + caution × visibility × min(1, distance / 50 m))</p>
          <p>Visibility weighs 1 in runnable forest, 1.2 to 1.4 in the greens, 0.3 in open land, 0 on a path. At 20% (the default), crossing a
            forest with no feature costs up to a fifth more; at 0%, one runs straight like a runner who never makes a mistake. Caution chooses the
            route; the times shown remain running times, without it.</p>`)}
        ${slide("Coach · trial", "4. The variants and the decision map", html`
          <p>Ozimut grows two shortest-path trees over an ellipse around the leg (wide enough to go round a lake or to fetch a track some way off):
            one from the start, one from the control. Their sum at a point is the cost of the best route through that point; the lowest gives A, the
            fastest, exact on the grid. The choices are read on that sum:</p>
          ${list([
            html`the <b>plateaus</b>: the stretches both trees agree on — a path followed for long is one;`,
            html`the <b>valleys</b>: along lines across the leg, at every tenth of it, each dip of the sum parted from the others by a ridge (1.5% of
              A's time at least) is a way through of its own — where do the good routes cross the leg?`,
          ])}
          <p>A proposal is kept if it costs no more than A plus the margin chosen (25% by default), departs from the routes kept for at least a fifth
            of it, and either crosses the leg in a valley none of them takes (no stretch of 30% of its length can be shortened by over 1%) or departs
            from them for 30% and stays <b>locally optimal</b> over half of its length. An arc through uniform forest is not a choice; the straight
            way beside a track, a detour by a path or round a green area are. Each route is then pulled tight in straight lines, off the grid's 16
            directions, and measured as a runner's track is.</p>
          <p>The <b>decision map</b> colours each point by the time lost going through it: dark green on a best route, then light green, yellow and
            orange up to the variants' margin; nothing beyond. It shows at a glance the corridors of the good choices and what leaving them costs.</p>
          <p>Each variant says whether it goes left, right or straight against the line between the controls.</p>`)}
        ${slide("Coach · trial", "5. Your route", html`
          <p>A GPS track runs a few metres beside the path it follows (the GPS's error and the calibration's): measured as it is, it would go
            through the forest and cost more than the path. Ozimut therefore lays it on the map: the model's fastest way that keeps within its margin
            of error (12 to 25 m, from the calibration), on the path when the track runs along it. Then it measures the share of that route following
            each computed route. When it follows one for at least 80% of its length, that is the <b>route taken</b> and its time counts; otherwise
            the list shows the share of each ("A 60% · B 35%") and the laid track's own time counts.</p>
          ${list([
            html`<b>Choice</b>: the route taken's time minus route A's — zero when you took A;`,
            html`<b>Execution</b>: your actual time minus the route taken's time — what the running itself cost (hesitations, mistakes,
              terrain slower than the map says).`,
          ])}
          <p>With the automatic pace, execution is zero at the median: it shows which legs were slower or faster than usual.</p>`)}
        ${slide("Coach · trial", "6. The calibration on the legs run", html`
          <p>The default speeds are an average runner's. The legs whose route is known say what they are worth for this runner: we know how many
            metres they ran on a path, off it, uphill, and in how much time. Ozimut draws three numbers from them (the box "Calibrate the speeds on the
            legs run", ticked by default):</p>
          ${list([
            html`their <b>pace</b> in flat runnable forest;`,
            html`their <b>speed on paths</b> against the forest — only when at least two legs run mostly on paths and two mostly off them;`,
            html`the <b>climb's cost</b> — only when climbing is 4% of the time over at least six legs.`,
          ])}
          <p>With few legs these values move little: they leave the defaults only when the legs say so clearly. Legs over 25% off the model (a
            mistake, a stop, a misread map) are set aside before a second fit: the calibration must not absorb the mistakes the execution is there
            to show. The routes are then computed again with these speeds: A is the best route <i>for this runner</i>, the choice is measured against
            it, the execution against their usual speeds. In “Compare with the other runners”, the speed on paths and the climb are calibrated on the whole group
            (every leg of every runner), and each runner keeps their own pace.</p>`)}`,
      suivi: () => html`
        <div class="mx-callout"><b>On trial.</b> GPS tracking is shown for now only to Ozimut's administrators and a few testers.
          The Android, Wear OS, iPhone and Apple Watch apps have never yet been tried on a real device.</div>
        ${slide("Coach", "1. What GPS tracking is for", html`
          <p>${P("#/suivi", "GPS tracking")} does two things: <b>recording your run</b> without a GPS watch, with your phone, and
            <b>following a runner live</b> — first of all a child in the forest, whose parents want to see them progress and find them if they
            get lost. The same track, one position a second, then serves the analyses.</p>
          ${list([
            html`<b>Follow</b>: the accounts you may follow — yourself, your children, those who allowed you — and their run under way.`,
            html`<b>My tracks</b>: your recorded runs, and your children's, to view, download or open in the Solo analysis.`,
            html`<b>Family and devices</b>: your children's accounts, the paired devices, the people who may follow, the settings.`,
          ])}`)}
        ${slide("Coach", "2. What records", html`
          <p>A web page cannot record a position with the screen locked. Recording is therefore done with:</p>
          ${list([
            html`<b>the Folloz app</b> on Android or iPhone: live tracking, no account, every run kept as GPX; linked to Ozimut, it also sends its runs to the account. Start, put the phone in a pocket or an armband,
              stop by holding the button for two seconds. An « I need help » button warns the followers at once;`,
            html`<b>a Wear OS watch with 4G</b> (Samsung Galaxy Watch LTE, Google Pixel Watch LTE…) with the Folloz app: it records and sends
              on its own, without a phone, if it has a mobile plan;`,
            html`<b>an Apple Watch</b> with the Folloz app: it records on its own, and sends on its own if it has mobile data;`,
            html`other watches (Garmin, Polar, Suunto, Coros…) give apps no access to the mobile network: they can only send their position
              through a phone, which can then record on its own. Their track is added after the run;`,
            html`<b>Traccar Client</b>, a free app, to try without Folloz.`,
          ])}
          <p>Folloz also works on its own, without an Ozimut account: the followed phone shows a code that the following phones scan in Folloz; its position, encrypted for them alone, goes through Ozimut without being readable there. An Ozimut account keeps the history of runs and analyses them.</p>
          <p>Before the first run, do the app's <b>two-minute test</b>: with the screen locked, it checks that the phone records properly. On
            some Android phones the app must be allowed to run in the background in the battery settings; the test says so and opens the
            right screen.</p>`)}
        ${slide("Coach", "3. Pairing a device", html`
          <p>A device always belongs to an account: nothing is recorded without one. In « Family and devices », first choose the person under « For whom? » — yourself or one of your children: each has their own devices, their own followers and their own settings. Then:</p>
          ${list([
            html`<b>a phone</b>: « Pair a phone » shows a QR code; scan it in the phone's Folloz app, « Link to Ozimut » (or type its 8 characters). The code works
              once and lasts 15 minutes. The phone then sends every run to this account until the account removes it;`,
            html`<b>a watch</b>: the watch shows a 6-character code; type it in « Pair a watch ». An Apple Watch can also be paired by the
              iPhone it goes with;`,
            html`<b>Traccar Client</b>: « Traccar Client » gives a QR code to scan from Traccar Client's settings (the icon at the top of the screen), not with the phone's camera, or an address to paste into « Server URL ».`,
          ])}
          <p>« Remove » stops a device at once: it can no longer send positions.</p>`)}
        ${slide("Coach", "4. Children's accounts", html`
          <p>A child has an account of their own, managed by their parents: no email address or password. « Create a child's account » asks for
            their first name, last name and year of birth. Then, on the child's phone, pair the phone with their account; the app can open
            straight on tracking (« Tracking-only mode »).</p>
          ${list([
            html`<b>A second parent</b>: « Invite the other parent » gives a link; opened with their own account, they manage the child equally.`,
            html`<b>Who may follow</b>: each person has their own list. Under the child's name, « Invite someone to follow… » gives an invitation link, valid 7 days and once; the person opens it with
              their Ozimut account. Nobody follows without being invited, and a follower can be removed at any time.`,
            html`<b>The settings</b>: how often positions are sent while someone watches (30 s by default), the longest tracking, the number the
              help screen offers to call, and an area: an alert goes if the child leaves it.`,
          ])}
          <p>Once tracking is open to everyone, nobody under 15 will be able to create an account alone: a parent creates it. From 15 the young
            person can take the account in hand (« Manage my account myself »); their tracks stay theirs and their parents become people who
            may follow them.</p>`)}
        ${slide("Coach", "5. Following live", html`
          <p>A click on an account in « Follow » opens its run on a base map (OpenStreetMap, never the orienteering map): the track, the runner's
            dot and the accuracy of their position, the duration, the distance, the battery.</p>
          ${list([
            html`<b>The delay</b>: the phone sends its positions in batches (every 30 s while someone watches, every 2 minutes otherwise: the
              battery lasts longer). The page therefore replays the run about 40 s behind, smoothly, without jumps.`,
            html`<b>The alerts</b> reach the followers as notifications: start, finish, call for help, no position for 3 minutes, not moving
              for 5 minutes, low battery, back at the start, leaving the area.`,
            html`<b>End this tracking</b>: a parent can stop the recording remotely; the device stops at its next send.`,
          ])}`)}
        ${slide("Coach", "6. My tracks", html`
          <p>Each recorded run is kept 30 days; those opened in an analysis are kept as long as you keep them. For each: view it, download it
            as GPX, open it in the ${P("#/analyse-solo", "Solo analysis")}, rename it, delete it.</p>
          ${list([
            html`<b>Import</b>: a GPX, FIT or TCX file;`,
            html`<b>Import from Health</b> (in the iPhone app): the workouts of an Apple Watch or another watch that writes its route to Health;`,
            html`<b>Link Polar</b>: every workout of a Polar watch arrives by itself in « My tracks ».`,
          ])}
          <p>An imported track stays private. A recorded run is seen only by the people you invited, or by nobody if it is marked private.</p>`)}`,
    });
  }

  // ======================================================================================================
  // Orga (« Course setting », its other tab, is content/methods.*.js' tracerDoc)
  // ======================================================================================================
  const ORGA = [["qui", "My events"], ["evenement", "Creating an event"], ["trace", "Course setting"], ["horaires", "Entries and starts"], ["direct", "Live"],
    ["resultats", "Results"], ["analyses", "Analysis"],
    // Chronoz, the race timing: every team's since 2026-12-09 (an alpha), as its tab
    ["chrono", "Chronoz"], ["chrono-app", "The Chronoz application"], ["equipe", "The team"],
    // the clubs' websites: their builder (« Mon club › Site web ») is the administrators' only for now (SITES_OPEN), and so is this chapter
    ...(admin ? [["siteweb", "The club's website"]] : [])];
  function orga() {
    return chapters(ORGA, {
      qui: () => html`
        ${slide("Orga", "Your events", html`
          <p>Orga serves the clubs that organise; it shows as soon as you join an event's team or create an event, or when you tick it, and is used on a computer.
            It is one page, ${P("#/orga", "My events")}: your events, past, today's and coming — one race or one training session each —, each with
            the organiser's tools, in tabs by its type:</p>
          ${list([
            html`<b>Competition</b> (individual or score) and <b>Public training</b> — open to all, often paid and timed, outside the
              rankings: Course setting, Entries and starts, Live, Results, Analysis, Team.`,
            html`<b>Relay competition</b>: Course setting, Live, Analysis, Team (a relay's results and start list cannot be uploaded yet).`,
            html`<b>Club training</b>: Course setting, Analysis, Team.`,
          ])}
          <p>An event opens on the tab that fits its day: Entries and starts before the race, Live on the day, Results afterwards; a training session on its
            course setting before its date, on its analysis afterwards.</p>
          <p>The map itself is drawn in ${M("carto", "Carto")}, a module of its own, open to every account: a map serves many events, and you also
            work on it in the field, with your phone.</p>
          <p>Only an event's team — and Ozimut's administrators — act as the organiser of the competition it holds: start list, entries
            and start times, live results, GPS tracking link, results, courses sent from course setting, map analysis. A competition no event holds has no
            organiser on Ozimut: to become one, create its event, or ask to join the team of the event that holds it.</p>`)}`,
      evenement: () => html`
        ${slide("Orga", "Creating an event", html`
          <p>“Create an event”, at the top of the page, takes three steps:</p>
          <div class="mx-steps">
            <div class="mx-step"><b>Type, country and date</b>Competition, Public training or Club training, then its variant: Individual, Score /
              rogaine (the controls in any order) or, for a competition, Relay — “✎ Edit” changes them later; a country you have joined; a date within the last 60 days or the next 400.</div>
            <div class="mx-step"><b>On the federation's calendar?</b>In France, a competition is linked to its entry in the federation's calendar:
              the page offers the competitions of the day chosen, your club's first, or “It is not on the calendar”.</div>
            <div class="mx-step"><b>The event</b>Its name, place, club, discipline, format and website, taken from the calendar when the competition
              is on it.</div>
          </div>
          ${list([
            html`<b>The link</b>: if you are a member of the competition's organising club — the club of your latest known race —, it is made at once.
              Otherwise an Ozimut administrator confirms it; meanwhile the team can form, but the competition's tools stay closed.`,
            html`<b>One competition, one event</b>: a calendar competition is held by one event at most. If a team already manages it, the page says
              so and offers to ask to join it. Once an event holds it, runners can no longer upload results files for it: its results are its team's.`,
            html`<b>Off the calendar</b>: a competition that is not on it, or not yet, is created without a link; it then appears in Arena among its
              country's competitions (a relay, not yet), without who created it being published. It can be linked later, as long as nothing has been
              published under its own name.`,
            html`“✎ Edit”, at the head of the event, changes its description, links it to the calendar or unlinks it, or deletes it.`,
          ])}`)}`,
      equipe: () => html`
        ${slide("Orga", "The team", html`
          <p>Each event has its team, and all its members have the same rights: they manage the whole event, accept or remove members, link it to the
            calendar or unlink it, and can delete it. Whoever creates the event is its first member. Course setting has a team of its own (see “Course setting”).</p>
          ${list([
            html`<b>Nobody is added by others</b>, neither by name, nor by licence, nor by e-mail address: a person asks to join, in “Join a team” (at the top of the page) or by opening the event's address, which the “Team” tab gives you to pass on. They can add a word for the team.`,
            html`<b>A member answers</b>: any member accepts or declines the request, in the “Team” tab. The members are told of a request by
              notification, and the person of the answer.`,
            html`<b>Who sees what</b>: the members see each other's names and clubs, and those of the people asking to join; outside the team, only
              the first name and initial of up to two members show.`,
            html`<b>Leaving</b>: a member leaves the team whenever they wish; the last member deletes the event instead. For a calendar competition,
              what was published stays; a competition created on Ozimut disappears from Arena with what it published there.`,
          ])}`)}`,
      trace: () => html`
        ${slide("Orga", "Course setting: the event's courses", html`
          <p>The “Course setting” tab ties the event to its course setting. Everything done there is explained in the documentation
            of ${D("tracer", SETTER_NAME)}, the course-setting module: setting often starts before the event, and its courses stay confidential.</p>
          ${list([
            html`<b>Start setting the courses</b> opens the “Course setting” page on a new course setting prepared for the event — its competition,
              or the training session's name and date — and tied to it: all that is left is to give the map. <b>Open the course setting</b> takes it
              up again afterwards.`,
            html`<b>A team of its own</b>: the course setting keeps its own team and roles — setters, controller, viewers, invited by a link — and,
              if you wish, its encryption. The courses thus stay confidential until the race.`,
            html`<b>The event's other members</b> see only that a course setting exists, who started it and how many people are in its setting
              team; to work on it, they ask to be invited.`,
            html`After the race, the course setting publishes its courses, map included, to the event's analysis (the “Analysis” tab).`,
          ])}`)}`,
      horaires: () => html`
        ${slide("Orga", "Entries and starts", html`
          <p>The “Entries and starts” tab of a competition or a public training leads, in three steps, from entries to the start list; it stays
            readable after the race.</p>
          <div class="mx-steps">
            <div class="mx-step"><b>Entries</b>The form: the classes and their courses, the places, the opening and the closing (and late entries),
              the prices — by age, licensed or not, by class, a rented card, options, a family cap —, what is asked (card, year of birth, note) and
              how to pay (a transfer to the club's account, on the day). Runners enter in Arena; you follow the list, enter people by hand or import
              a file (CSV, OE's, IOF XML, Google Sheets).</div>
            <div class="mx-step"><b>Start times</b>None, a grid the runners book (first and last start, interval, gap between two runners of one
              club), a draw made in your browser, or a start list uploaded.</div>
            <div class="mx-step"><b>Start list</b>At the closing, the start times become the published start list, published again after each
              change; exports in IOF XML, OE's CSV and a file for O Checklist.</div>
          </div>
          ${list([
            html`<b>Payments</b>: each payer has one reference per event (“OZ-7K3F”); you mark them paid one by one, by reference, in bulk, or from
              your bank's statement (CSV, OFX, CAMT.053), read in your browser without being sent. Clubs paying for their runners pay in one
              transfer: their statement is in “My club › Accounts”.`,
            html`A start list made elsewhere can still be uploaded: IOF XML “StartList”, CSV, a sheet, HTML, OE or MeOS PDF, a Google Sheets link,
              first read and checked in your browser.`,
            html`Once published, the list appears in Arena, and every runner who asked for it gets their start time by notification or by e-mail.`,
          ])}`)}`,
      direct: () => html`
        ${slide("Orga", "Broadcasting live", html`
          <p>The “Live” tab shows your results live in Arena without going through liveresultat. A broadcast opens there, tied to the event's
            competition from the start. Then, either:</p>
          <div class="mx-grid">
            <div class="mx-box" style="--c:var(--s1)"><h3>From MeOS</h3><p>MeOS's “Online Results” service sends its results itself to the address, number
              and password the page gives; the radio controls' split times follow.</p></div>
            <div class="mx-box" style="--c:var(--s3)"><h3>From a file</h3><p>Your software exports the results list every few seconds (IOF XML, OE or
              MeOS HTML); the page, open on the arena computer in Chrome or Edge, reads that file again and sends what changes.</p></div>
          </div>
          <p>The broadcast is kept after the race: its results, split times and start list stay in Arena. It is still a trial version: try it first
            at a training session, or beside the usual live results.</p>
          <p><b>GPS tracking</b>: Ozimut tracks nobody by GPS. If your competition uses a tracking service (Loggator, GPSSeuranta, TracTrac, Livelox,
            Routechoices…), give its link in the same tab: it appears on the competition in Arena, with its results and live page. Only the link is
            published.</p>`)}`,
      resultats: () => html`
        ${slide("Orga", "Uploading the results", html`
          <p>The “Results” tab opens on race day; “Upload the results” adds your file there, in three steps:</p>
          <div class="mx-steps">
            <div class="mx-step"><b>The file</b>An IOF XML export from your software (the best: it carries the courses and the split times), or OE or MeOS
              HTML, or a PDF; zipped or not, 30 MB at most.</div>
            <div class="mx-step"><b>The check</b>The file is read in your browser, nothing is sent: summary, results course by course, the timing check
              (units set wrong, cards not cleared), and every view of the analysis.</div>
            <div class="mx-step"><b>Publishing</b>“Publish” sends it: the race appears in Arena within minutes, marked as uploaded by the organiser, and
              is no longer looked for elsewhere. A new upload replaces the previous one.</div>
          </div>`)}`,
      analyses: () => html`
        ${slide("Orga", "Preparing the analysis", html`
          <p>The “Analysis” tab opens the event's map analysis by itself, then is where you manage it. It is prepared course by
            course:</p>
          ${list([
            html`<b>The map</b>: an image, a PDF or a KMZ, kept as it is, with no loss of quality.`,
            html`<b>Its placing</b>: from a KMZ, a world file, an IOF XML with coordinates, or your own track.`,
            html`<b>The course</b>: read on the map, the controls' order from the courses' IOF XML, your track, or your clicks.`,
            html`<b>Access</b>: every account, the club's members — and, if you wish, your invitees from other clubs or from none, with a code; the other accounts see the analysis in the list, with an invitation to ask you for that code —, or a password. “View as runners see it” shows the page as they will.`,
          ])}
          <p>The analysis's page is for managing it, not for analysing: the list of courses, the map of the one chosen with its course drawn to check
            it, the publication (a new analysis stays a draft only the organisers see; “Save without publishing” keeps it so, “Save and publish” opens
            it to the runners, “Save and publish later” opens it by itself on the day and at the time chosen; the courses of an OCAD file dropped
            are added by the same buttons), what the runners can do (add their track,
            requiring every track to be visible to all, “My maps”, comments, route choices, 3D view, video, computed routes), and the attendance: the accounts that
            opened it, the tracks per course — counts only, never who.</p>
          <p>Runners find it in Coach (“Analysis › Compare with the other runners”). Course setting can also publish its courses, map included, to an analysis (after the race for
            a competition).</p>`)}`,
      chrono: () => html`
        ${slide("Chronoz", "Timing a race with Ozimut", html`
          <p>Chronoz is Ozimut's race-timing tool: the entries, the start draw, reading the cards at the finish, the receipts, the results, the
            referee's work. It is in ${P("#/orga", "My events")}: open an event, then its “Chrono” tab, just before “Team”. The “Live” and
            “Results” tabs stay there for those who time with other software. Chronoz also exists as an application to install, to work without
            the Internet and link several computers: see ${CHAP("chrono-app", "The Chronoz application")}.</p>
          <div class="mx-callout"><b>Alpha version.</b> Chronoz is still being built. Chronoz has never yet been tried with real SPORTident or Emit stations, a receipt printer or a real MeOS, and none of its files has
            yet been sent to a federation. Try it at a training session, or alongside your usual software; do not yet trust it alone with a
            competition.</div>
          <p><b>The idea, in three sentences.</b> Every station — a computer or a phone with Chronoz open — writes what it does (an entry, a card
            read, a correction) as an operation in one log, the race's. The stations keep each other up to date: through the copy on Ozimut
            when there is Internet, through the Chronoz application on a local network — every computer that has it links to the others by itself —, through a file carried across otherwise. Without any
            link a station keeps everything itself and carries on: nothing is lost, and everything comes together when the link is back, in
            whatever order.</p>
          <p><b>The screen.</b> At the top, the event's name, the state of the equipment and the connections (readers, printer, copy on Ozimut,
            computers linked) and the clock. On the left, the nine stations: Prepare, Desk, Start, Finish, Monitor, Speaker, Referee, Units, Close
            (<kbd>Alt</kbd>+<kbd>1</kbd> to <kbd>Alt</kbd>+<kbd>9</kbd>). Under the bar, the buttons of the station in hand. At the bottom, the
            counts: entries, running, cards read, ranked, points to deal with. A card read at any station is kept, judged, announced by a beep
            (high: all is well; low: something is missing) and, if you asked for it, printed.</p>`)}
        ${appDoc("Chronoz", ["posts", "more"])}`,
      "chrono-app": () => appDoc("The Chronoz application", ["start", "app"]),
      siteweb: () => html`
        ${slide("The club's website", "A public website, kept up to date by Ozimut", html`
          <p>A club, a committee, a league or an event can have its public website at the address <b>ozimut.com/club-name</b>. It is
            built in ${P("#/monclub?onglet=site", "My club › Website")}: <b>pages</b> made of <b>blocks</b>, and a <b>theme</b> for the
            look. Half the blocks are <b>fed by Ozimut</b>: the agenda, the trainings, the results and the honours update themselves, so
            the site stays alive without anyone writing. The site also has a <b>members' area</b> (ozimut.com/club-name/membres) that
            replaces what clubs keep behind a password: race entries, directory, documents, car-sharing, messages.</p>
          <div class="mx-callout"><b>On trial, administrators only.</b> For now the “Website” tab of My club is shown only to Ozimut's
            administrators, who build the first sites with the clubs. The published sites themselves are open to everyone, without an
            account.</div>
          <p>The tool has eight sections: Dashboard (the address and its QR code, the site's health, the visits, the latest actions),
            Pages, Appearance, News, Media, Site team, Settings and Publishing. <b>The club is the publisher of its site</b>: its legal
            notice (Settings) names the association and its director of publication; Ozimut hosts it.</p>`, "siteweb-intro")}
        ${slide("The club's website", "Who does what", html`
          ${list([
            html`<b>Webmaster</b>: builds and publishes the site — pages, appearance, settings, articles, media.`,
            html`<b>Editor</b>: writes the articles. If “Review the editors' articles before they are published” is ticked (Site team), they
              submit them and a webmaster publishes them; otherwise they publish them themselves.`,
            html`<b>Manager</b>: every right on the club, its site included.`,
            html`Roles are given in My club's “Members and roles”, by an invitation link like the others. The site's log (Site team) keeps
              who published or changed what, and when.`,
          ])}`, "siteweb-roles")}
        ${slide("The club's website", "Pages and blocks", html`
          <p>“Add a page” starts from a model — a club's pages, a committee's or league's, an event's — whose ⚡ blocks fill at once with
            what Ozimut knows of the club. Each block is added, moved, hidden or kept for members; the preview shows the page as it will
            be.</p>
          <div class="mx-grid">
            <div class="mx-box" style="--c:var(--s1)"><h3>Written by the club</h3><p>You write the content: text, photos, gallery, team,
              partners, frequent questions, contact form… The form's messages go by e-mail to the recipient chosen for each subject (the
              managers otherwise), and the reply goes straight to the visitor.</p></div>
            <div class="mx-box" style="--c:var(--s2)"><h3>Fed by Ozimut ⚡</h3><p>They keep themselves up to date: coming races and
              trainings, open entries, the weekend's results, honours, the club's figures, maps, open analyses, a race live now. A
              committee or a league has its own, at the scale of its territory.</p></div>
          </div>
          ${list([
            html`<b>What the ⚡ blocks show of the members</b> (Settings › Published data): the results as the organisers and the federation
              publish them, over the public period alone; never an anonymised runner; minors by their first name and the initial of their
              last name (or the full name, if the club chooses it); the ranking to signed-in members only, to everyone, or to no one.
              “Runners never to show” removes a runner from every block: that is what the webmaster does when a member asks.`,
            html`<b>Languages</b>: a site can be read in several languages; each block is translated in its form.`,
          ])}`, "siteweb-blocs")}
        ${slide("The club's website", "Appearance, news and media", html`
          ${list([
            html`<b>Appearance</b>: six ready themes (Undergrowth, Sprint, Institution, Magazine, Map, Night), then the colours — taken from
              the logo if you like —, the fonts, the rounding, the spacing, the header, the motif. Contrasts are checked in light and dark,
              and “Fix” makes them readable. The visitor chooses light or dark.`,
            html`<b>News</b>: the site's articles, which appear in the “News” blocks and in the site's feed — title, summary, text, cover
              image, categories, author shown; an article can be pinned at the top.`,
            html`<b>Media</b>: the images, reduced to 2,400 pixels before upload. Give each an alternative text (what it shows, for screen
              readers) and its credit. A photo where minors can be recognised is published only with their parents' consent: then tick
              “Minors: permission checked”. The club answers for the photos and names it publishes. A site has 500 MB for its images and
              articles.`,
          ])}`, "siteweb-apparence")}
        ${slide("The club's website", "Publishing", html`
          <p>The draft saves itself and changes the site online only when you publish. “Publishing” shows the changes since the last
            publication, “See the draft as a visitor”, then “Publish now” with a note for the log.</p>
          ${list([
            html`<b>Versions</b>: the last 30 publications are kept; “Restore as draft” takes one back, without publishing it.`,
            html`<b>Taking the site offline</b>: the address shows “site not found”; the draft and the versions stay.`,
            html`<b>Changing the address</b> (Settings): the old address still leads to the site.`,
            html`<b>Visits</b> (Dashboard): counted by day and by page, with the site the visitors come from, without cookies or personal
              data.`,
          ])}`, "siteweb-publier")}
        ${slide("The club's website", "Event sites", html`
          <p>A race or a weekend can have its own site, at the club's address followed by its name (ozimut.com/club-name/name): Settings ›
            Event sites › “Create the event's site”. Its dates and place (Settings › The event) set what it shows <b>before</b> (the
            announcement, the entries), <b>during</b> (live results, the starts) and <b>after</b> the race (the results, the photos), and
            its ⚡ blocks are fed by the entries and the live results of the Orga event.</p>`, "siteweb-evenements")}
        ${slide("The club's website", "The members' area", html`
          <p>The members' area opens to the club's members signed in to their Ozimut account (Settings › Members' area turns it on). It
            holds the Dashboard, Race entries, Trainings, the Directory, My profile (phone and e-mail shown or not, SportIdent cards,
            photo, a person to call in an emergency — seen by the managers only), reserved Documents, Car-sharing and ads, and Messages by
            group (everyone, juniors, competitors, board).</p>
          <p><b>Race entries, for the entries officer</b> (a manager or an organiser of the club):</p>
          <div class="mx-steps">
            <div class="mx-step"><b>Open the collection</b>“Open a race to the club's entries” looks the race up in Ozimut's agenda (name,
              date, place and the federation's closing taken over); otherwise “Free collection”. You give the courses, the club's deadline
              (proposed three days before the federation's), the options (car-sharing, lodging, meal), the prices and a word to the members.
              A “Relay” collection asks only for availability.</div>
            <div class="mx-step"><b>Members enter</b>Each enters themselves, or one of their “My runners” (their family) or another member
              of the club: the course is picked from the list, the card is already filled in (or “hire”), with the options and a remark.
              One entry a person; everyone takes back or corrects their own.</div>
            <div class="mx-step"><b>Check and export</b>At the club's deadline, “Checks before sending” flags what is missing — card,
              licence, category, course — and the late requests, to accept or not. “Export for typing in” gives the list in the order of
              the federation's form: licence, last name, first name, category, course, card (to copy into a spreadsheet, or as CSV).</div>
            <div class="mx-step"><b>Type in, then mark</b>You type it on the federation's site, then “Mark as sent”: your name and the time
              are noted. Ozimut sends nothing to the federation.</div>
          </div>
          ${list([
            html`<b>After sending</b>: an entry added or changed is flagged “Added after sending” or “Changed after sending”; an entry
              withdrawn stays, marked “to cancel on the federation's site”, until you erase it. After the club's deadline, an entry comes
              in as a “Late request”.`,
            html`If the organiser takes entries on Ozimut (a box of the collection), nothing needs typing in again: the club's list can be
              sent to them as it is.`,
          ])}`, "siteweb-membres")}
        ${slide("The club's website", "Taking over an existing site's content", html`
          <p>For the first clubs, Ozimut's administrators take over the content of their current site: “Import a site” (Settings) takes a
            site.json file — the site's document —, its images and, if any, a posts.json (the articles); in the document, an image is
            written “file:” followed by its file's name. The images go to Media, the articles become drafts, the site's draft is replaced
            — <b>nothing is published</b>: the club's webmaster reads everything over before publishing. The club keeps its rights on its
            texts and photos; they are taken over only with its consent.</p>`, "siteweb-import")}`,
    });
  }

  // ======================================================================================================
  // Carto (« Cartographier », the map editor: a module of its own since 2026-11-12)
  // ======================================================================================================
  const CARTO = [["carte", "The map"], ["donnees", "The data"], ["terrain", "In the field"], ["imprimer", "Printing and sharing"],
    ["equipe", "As a team"]];
  function carto() {
    return chapters(CARTO, {
      carte: () => html`
        ${slide("Carto", "A map in the browser", html`
          <p>${P("#/carto", "Carto")} draws and updates orienteering maps in the browser, as OCAD or OpenOrienteering Mapper do: nothing to install.
            An account is all it takes, without turning Orga on, on a computer and on a phone alike. It is still an alpha version, being built: keep a copy of your
            files.</p>
          <p>Carto opens on the list of your maps — yours, and those whose team counts you in —, each with its preview, its scale, its team, the date of its last change and its buttons: Open, Rename, Team (its members and the links to invite someone), “To My maps” (an image of the map, its print area at 300 dpi, in your “My maps” library) and Delete, or Leave the team for someone else's map. A map opens in full window; the ✕ at the top right saves it, closes it and comes back to the list. A course setter takes the map from ${SETTER_NAME} (“One of my maps (Carto)”): it is not sent from here. At the top of the list:</p>
          ${list([
            html`<b>New map</b>: sprint or forest, with the right IOF symbol set (ISSprOM 2019-2 or ISOM 2017-2), placed where you choose —
              coordinates or your position — in the country's grid. Its area: a width and a height in metres, the place being its middle or one of its corners, or an area drawn (a rectangle or a polygon) on OpenStreetMap after searching an address. The smaller it is, the faster the LiDAR and the town plan.`,
            html`<b>Import a map</b>: an OCAD file (versions 6 to 2018), OpenOrienteering Mapper (.omap, .xmap) or Ozimut (.ozmap). Saved back to
              OCAD, the file keeps unchanged everything you did not modify; what a format cannot keep is said at import and export.`,
          ])}
          <p>The ribbon follows the work: Draw, Edit, Backgrounds, Data, Field, Check, Layout, Print, Team. The symbols are on the left, drawn as on
            the map. You draw in straight lines, curves or freehand, snapping to nearby points and lines; you fill an area with one click between the
            lines around it, cut, unite, smooth. Symbols and colours, spot inks included, are edited under “Layout”. “Check” flags what is below the
            IOF's minimum sizes, and “Generalise” guides you, step by step, to another scale.</p>
          <p>At the top, the quick access bar: at first the map's PDF, the check and the map's properties; its ▾, or a right-click on a ribbon button, adds or removes commands. On the right, the ribbon's display (full, one line or the tabs alone, Ctrl+F1), the keyboard shortcuts and this guide (F1).</p>`)}`,
      donnees: () => html`
        ${slide("Carto", "Starting from open data", html`
          <p>A new map need not start from nothing. Under “Data”, Carto fetches for the map's area:</p>
          ${list([
            html`<b>Contours</b>, from the country's terrain model (IGN in France, swisstopo in Switzerland, USGS in the United States, NRCan in
              Canada, LINZ in New Zealand), elsewhere from a worldwide model.`,
            html`<b>OpenStreetMap</b>: roads, paths, buildings, water, walls and fences, sorted into the map's symbols.`,
            html`<b>National data</b>: IGN's BD TOPO in France, swissTLM3D in Switzerland, The National Map's roads, water and buildings in the
              United States.`,
            html`<b>The town plan (sprint)</b>, for a sprint map in France: the map the generator Virtuoz's races use makes from IGN's LiDAR, its BD
              TOPO, the aerial photograph and its infrared, the cadastre and OpenStreetMap, by a mapper's rules — the public road space paved up to
              the property lines, the edge of paved areas and the kerbs, footways and cycle paths as lines at their width, stairways at their width,
              the path network joined, adjoining buildings drawn as one, vegetation and lone trees read from the LiDAR, walls and fences passable or
              not by their height, private gardens in olive with a « boundary to confirm » (995, purple, never printed) where no wall, fence or hedge
              is known, the sports grounds, and contours cut at the buildings only. It is made on Ozimut's servers, in several minutes: you may keep
              working or close the page, it comes in as a draft the next time you open the map. OpenStreetMap's objects are kept on hidden symbols
              (990, 991). A sprint « New map » uses it in France; elsewhere, OpenStreetMap.`,
            html`<b>LiDAR</b>, where a national LiDAR is open (France, Switzerland, the United States, Canada, New Zealand): the relief, cliffs and
              vegetation karttapullautin draws from it, at the map's contour interval, with dense helper contours if you wish (see below). The
              tiles are computed on request, in a few minutes; a bar shows how far along it is.`,
          ])}
          <p>Everything arrives <b>as a draft</b>, in a part of its own: you accept what is right and reject the rest, object by object or all at
            once. Open data is a starting point; the terrain itself is surveyed on the spot. Where a country does not have its data yet, Carto says
            so and offers to ask for it.</p>
          <p><b>Backgrounds</b> go under the map: an aerial photo or an online map depending on the country, a placed image or PDF, a GPS
            track.</p>`)}
        ${slide("Carto", "LiDAR and karttapullautin", html`
          <p>The LiDAR's relief, cliffs and vegetation are computed by <b>karttapullautin</b>, Jarkko Ryyppö's free software (GPL-3 licence),
            MapAnt's tool. Ozimut downloads it from its own release and runs it as it is on computing servers, one 1 km tile at a time; each tile
            is computed once, then serves every mapper
            (<a href="https://github.com/karttapullautin/karttapullautin" target="_blank" rel="noopener">github.com/karttapullautin</a>).</p>
          ${list([
            html`<b>The contour interval</b> follows the map's standard: 2 or 2.5 m for a sprint map (ISSprOM), 2.5 or 5 m for a forest map
              (ISOM). At 5 m, karttapullautin adds form lines at half the interval where the relief calls for them.`,
            html`<b>The helper contours</b>: karttapullautin's “basemap” contours, every 0.5 m (every metre under 5 m contours), come in light
              violet in a part of their own, “Helper contours (LiDAR)”, which you hide at will, and are never printed (symbol 996, a helper). They
              show the shapes between two contours: you draw form lines, small knolls and small depressions on them by hand.`,
            html`<b>The points read</b>: karttapullautin keeps a share of the cloud's points (<code>thinfactor</code>), set from its density to
              keep about 6 per m², 15 to 20 % of IGN's points. Measured on two IGN tiles (the town and woods of Gif-sur-Yvette, the forest of
              Fontainebleau): the same vegetation, the same contours, a few small cliffs fewer, and a tile computed in 20 to 45 s instead of 40 to
              70 s (reading the LiDAR file remains).`,
            html`<b>The other settings</b> are karttapullautin 2.15.4's own; the “LiDAR” window lists them with what they do: smoothing and
              curviness of the contours, knoll selection, the slope of a passable cliff (1.15 m per metre) and of an impassable one (2 m per
              metre), the heights of open land and vegetation, the undergrowth stripes' threshold. They cannot be changed in Carto, since a tile
              serves everyone; karttapullautin can also be run on your own computer, with your own settings.`,
          ])}`)}`,
      terrain: () => html`
        ${slide("Carto", "In the field, with your phone", html`
          <p>On a phone or a tablet, Carto opens on the “Field” tab, with finger-sized buttons:</p>
          ${list([
            html`<b>“My position”</b>, above the zoom buttons: your GPS position on the map and its accuracy (at the bottom, “GPS ± 6 m”). The map
              follows it until you move the map, and comes back to it at a tap on the button; the screen stays on while it is shown. The compass
              turns the map like the ground in front of you;`,
            html`<b>the track</b> of where you went (“Record track”), its length shown while it records, kept as a GPX background;`,
            html`<b>photos and notes</b> pinned on the map, where you stand; a tap on a pin opens the note again, to mark it “Done” or delete it;`,
            html`<b>drawing with a finger</b>: a tap selects an object, one finger moves the map, two fingers zoom. While you draw, a bar at the
              bottom of the map offers “Undo point”, “Discard” and “Finish” — what Backspace, Escape and Enter do on a keyboard; with the
              “Points” tool, a point tapped is removed or turned from a corner to a smooth point the same way. The symbol in hand shows on the
              button of the symbol list, which closes as soon as a symbol is chosen;`,
            html`<b>an offline copy</b> of the map: without a network you keep drawing, and the saves go as soon as the network is back.`,
          ])}`)}`,
      imprimer: () => html`
        ${slide("Carto", "Printing and sharing", html`
          ${list([
            html`<b>Layout</b>: the print area, the magnetic north lines, the scale bar, the legend, the logos, the credits, a QR code.`,
            html`<b>Printing</b>: a vector PDF in CMYK; for an offset printer, the map's spot inks and the separations, one page per plate with its
              registration marks — the same engine as for course setting.`,
            html`<b>Exporting</b>: OCAD, OpenOrienteering Mapper, .ozmap (Ozimut's format, which keeps everything needed to go back to OCAD), a PNG
              image with its world file, a KMZ.`,
            html`<b>To the other tools</b>: the map goes in one click to course setting, or to ${P("#/mes-cartes", "My maps")}.`,
          ])}`)}`,
      equipe: () => html`
        ${slide("Carto", "Mapping as a team", html`
          <p>A map has its team: people are invited by a link, as a mapper (who draws) or as a viewer; nobody is looked up by name or e-mail
            address. Several mappers work at the same time: each sees where the others are and reserves a <b>sector</b>, a rectangle the others do
            not change; changes made at the same time are merged object by object.</p>
          <p>A version is kept every 30 minutes of work, or when you name one, and can be restored; comments are pinned on the map. A deleted
            account hands its maps to the first mapper of their team. ${P("#/compte/confidentialite", "Site rules and privacy")} says what is
            kept.</p>`)}`,
    });
  }

  const LABELS = { site: "The site", arena: "The competitions", coach: "Coach", orga: "The tools", carto: "Carto" };
  return { LABELS, LEDE, ARENA, COACH, ORGA, CARTO, site, arena, coach, orga, carto };
}
