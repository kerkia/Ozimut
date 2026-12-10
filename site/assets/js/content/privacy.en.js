// The privacy policy and legal notices, in English — a translation for information; the French version (privacy.fr.js)
// prevails. Keep the two in step.
// world: registration open to every orienteer (privacy.fr.js, which prevails).
export const body = (SITE, { world = false, later = "" } = {}) => `
      <p class="muted"><i>This English version is provided for information; the French version prevails.</i></p>
      <p>${SITE} is an independent site, not affiliated with the French orienteering federation (FFCO). It is published on a
        personal, non-commercial basis by <b>Yann Le Helloco</b>, controller of the personal data described below within the
        meaning of Regulation (EU) 2016/679 (GDPR). Contact: <b>contact@ozimut.com</b>.</p>
      <h2 style="font-size:16px">Terms of use</h2>
      <p>${SITE} runs on free, limited resources shared by all its users. It is meant to be consulted personally by ${world ? "its users" : "licence holders"}, with a web browser. Unless the publisher has agreed beforehand, the following are therefore forbidden: automated
        collection (robots, scripts, scraping of pages or data files), the use of its content to train, fine-tune or feed artificial intelligence models, mass downloads, reuse of the data for other purposes, and any
        use likely to overload the site at the expense of other users. An account that breaks these rules may be suspended.</p>
      <p>For a particular need (a study, the needs of a club or a region, data meant for another tool), you can write to the
        publisher, through the “Contact us” page or at contact@ozimut.com: the request will be considered.</p>
      <h2 style="font-size:16px">Independence and sources</h2>
      <p>${SITE} is independent, unofficial and open to all, not affiliated with any federation or organiser. Its sources: for France, the results,
        the national ranking (CN) and the calendar published by the French orienteering federation (FFCO) on cn.ffcorientation.fr
        and ffcorientation.fr, which remain the reference; for Spain, the calendar and entries published by the Spanish federation
        (FEDO) on sico.fedo.org, and the results published on O-Replay (oreplay.es); for every race, the results and start times
        the organisers publish (their website, liveresultat, WinSplits, Helga, Orientation Data, O-Replay) or upload to ${SITE}.</p>
      <p>The other countries' calendars come from those their federations publish, each named under the event (“View on …”). An
        event's region and county (or their equivalent) are found from its venue with GeoNames' place names
        (<a href="https://www.geonames.org/" target="_blank" rel="noopener">geonames.org</a>), licensed under
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">Creative Commons Attribution
        4.0</a>.</p>
      <p>For Spain, ${SITE} takes the races' public results (name, club, category, time, split times) and the number of entries per
        category; to recognise the same runner from one race to the next, it also reads the FEDO's public list of licence holders
        (name, club, regional federation, licence and card numbers), of which it shows no number. These results being public, everyone can see them, with or without an account.
        Anyone concerned may ask no longer to be identified in them (see “Your rights”).</p>
      <h2 style="font-size:16px">Access and pictures of the site</h2>
      ${later ? `<p>${later}</p>` : ""}
      <p>Part of the site can be read without an account; an account opens alerts and track sharing,
        and the ranking's whole history is kept to the federation's licence holders: in France, an account that joined France, its
        FFCO licence number checked against the name. Countries whose results are all public (Spain) are open to everyone.</p>
      <p>The screenshots on the home page are taken on a scrambled copy of the data: names, licences, clubs and times are invented
        or altered and match nobody. The panels marked “Mockup” are illustrations.</p>
      <h2 style="font-size:16px">Results data, including that of licence holders without an account</h2>
      <p>The rankings, results and calculations shown come from the results published by the FFCO on cn.ffcorientation.fr: the
        name, club, class, licence number, time and place of each ranked licence holder, whether or not they have an account on
        ${SITE}, minors included. ${SITE} derives from them recomputed CNs, rankings, comparisons and statistics (clubs, territories,
        age pyramid, runners met in races). The “Results” page also shows, for the races of the last 60 days, the results published
        by the organisers themselves (on their website, liveresultat, WinSplits, Helga, etc.) or uploaded to ${SITE}, matched to
        licences by name and club.</p>
      <p>This processing is based on the publisher's legitimate interest in informing licence holders and analysing the national
        ranking from results already published. On ${SITE} it is open as far as the FFCO publishes it itself: without an
        account${world ? ", or with an account that has not joined France," : ""} one sees the races, results and ranking of the seasons
        the FFCO shows on its website without asking for a login, and the results published by the organisers (name, club, class,
        time), with no CN or score. The older seasons, which the FFCO keeps to its licence holders, and the histories and statistics
        drawn from them are only accessible to logged-in accounts${world ? " that have joined France" : ""}, whose FFCO licence number is
        checked against their name; a number the index of ranked runners does not know (no ranked race since 2010) may, at the person's request, be checked by hand by the publisher, who keeps the number and the message attached until the decision, the message then being deleted. The one exception: the publisher
        may open, for a limited time, a demo account for an orienteering body (federation, league, club) that wants to see the
        site; it is tied to no licence, can't change or upload anything and stops working on the date set. Anyone concerned may ask for it to be corrected or ask no longer to be identified (see “Your rights”);
        the source remains the FFCO's website.</p>
      <h2 style="font-size:16px">Directory of clubs, committees and regions</h2>
      <p>The “Directory” tab of the Clubs page shows, for each FFCO region (ligue), departmental committee and club, what the FFCO
        publishes on its structure pages and club directory: its number, its website and its contact details — the names and roles
        of its board members (president, secretary, treasurer), its phone number and e-mail address. The postal address is not
        kept. A few e-mail addresses of a club's own (never a person's) that the clubs give out themselves are added when the
        FFCO publishes none or another one. These contact details are shown only to logged-in accounts whose FFCO licence is checked (not to visitors without an
        account, nor to demo accounts), and are read again every week: what the FFCO removes disappears from ${SITE} at the next
        reading. Legal basis: the publisher's legitimate interest in helping licence holders reach the bodies of their sport, from
        information the FFCO publishes itself. Anyone concerned may object or ask for a correction (see “Your rights”); the source
        remains the FFCO's website.</p>
      <h2 style="font-size:16px">Results and start-list uploads</h2>
      <p>When a results file is uploaded, the uploader's account, the race, the file's name and size and the date of the upload are
        recorded. The file is kept for 60 days in the site's storage (Cloudflare), then erased; the results it contains remain on
        display. The administrator sees who made each upload and can remove an upload. The start lists an organiser uploads before
        the race (an event's “Starts” tab, in Orga) follow the same rules; only the names, clubs, classes and start times are published,
        and the race's organisers can remove them. A competition an organiser creates off the federation's calendar (see “Organisers' events”) is
        published in the Calendar with its name, date, place, club, discipline and website, without who created it being published. An organiser can also give the link to their
        competition's GPS tracking on another service (their event's “Live” tab): only that link is published, the account that gave it
        is kept and not published; Ozimut receives no position.</p>
      <h2 style="font-size:16px">Organisers' events (Orga)</h2>
      <p>An account that creates an event — a race or a training session — in Orga forms its team. The site keeps: the event's
        description (name, date, place, club, discipline, format, website) and the account that created it; its link, if any, to a
        competition of the federation's calendar; its team (the member accounts, the date each joined and the member who accepted them);
        the requests to join it (the account asking, an optional message of up to 300 characters, the date, the answer and the member who
        gave it). Nobody is added to a team by their name, licence or e-mail address: people ask to join, and a member accepts or declines;
        the members are told of a request, and the person of the answer, by notification. A team's members see each other's names and
        clubs, and those of the people asking to join; other accounts see of a team only the first name and initial of up to two of its
        members. The site's administrators see the events and confirm the links asked for by accounts that are not members of the
        organising club. Legal basis: the performance of the service requested. When an account is deleted, it leaves its teams and its
        requests are erased; an event whose last member it was stays in the administrators' hands, and what the event published stays. When an event is deleted, the site keeps its name, its date, the account that deleted it, the time, and how many sign-ups and which analysis went with it, so that the administrators can answer anyone who asks what became of it. A course setting tied to an event keeps its own team (see “Course setting”): the
        event's team sees only that it exists, the name of whoever started it and how many people are in its setting team.</p>
      <h2 style="font-size:16px">GPS track analyses</h2>
      <p>The “Solo analysis” page reads the map and the GPS track in your browser: no data is sent to the site, and these files are
        kept only for the duration of the visit.</p>
      <p>In the analysis of a training session or a competition, the organiser uploads the maps and the courses, and each participant can
        add their own track. It is then sent to and kept in the site's storage (Cloudflare), with the participant's name and licence
        number, reduced to the positions and times within the map's area (without heart rate, cadence or any route off the map). It
        is visible to the people allowed to open the analysis, as the organiser chooses: all logged-in licence holders, the members
        of their club, or those who hold the password. Each participant can remove their track at any time; it is erased with the
        analysis and with their account. An analysis's maps are kept as long as it exists; if the organiser deletes their account,
        the analysis remains, without their name. The OCAD or Mapper files its circuits come from are kept only if the organiser chooses so (“Make them available to the event's course setting”, ticked by default): only the analysis's organisers have access to them, for the event's course setting, and they are deleted with it. In an event's analysis, your own graphs (pace, heart rate, cadence, etc.) come from
        your file, kept in your browser on this device: it is not sent, and only you have access to it.</p>
      <p>The comment you write on your race is seen by
        the same people as your trace; you change or delete it at any time. If the organiser opens the analysis to visitors without an
        account, your trace and your comment are shown to them only if you agree (a box unticked by default), with your name but
        without your licence number; you withdraw that agreement at any time. In « My maps », the comment you write on a run is kept
        with it and follows the same rules.</p>
      <p>To help the organiser decide (publish, open or close a feature), an analysis counts who opens it and who replays a course
        alone in “Solo analysis” on its map: your account's number, the first and the last day, and the number of days, once a day at
        most; for visitors without an account, a number per day only. The organisers see totals only, never who; they are not counted
        themselves. These records are erased with the analysis, with the course concerned and with your account.</p>
      <h2 style="font-size:16px">My maps</h2>
      <p>“My maps” keeps the maps you save there (from “Solo analysis”) or import (QuickRoute or Ozimut JPEG files), and the routes
        you ran on them, in the site's storage (Cloudflare): the map's image as you gave it, its title, date, place and your notes, and
        for each race the positions on the map and the times, never the GPS file itself. Heart rate, altitude and cadence are kept only
        if you tick the box for it (unticked by default): these are health data, kept with your consent, which you withdraw by deleting
        the race. These maps are visible to you alone. If you create a sharing link (to all your maps or to one), anyone holding the
        link sees them with your name, even without an account, but never your heart rate or other personal data; deleting the link
        ends the sharing. You can also share your whole library with the people you invite: an invitation link, valid once and for 7 days, gives the Ozimut account that opens it access to your library in “My maps”, without your private maps or your personal data, until you remove that sharing or that person gives it up. You then see their name and club. Only a fingerprint of the link is kept, never the link itself. You can delete a race or a map at any time; everything is erased with your account. A request to import from
        DOMA is a message sent to the Ozimut team, like those of “Contact us”.</p>
      <p>If you tick “Save the analysis” beside “View the race” in “Solo analysis” (ticked by default), the map and your race — positions and times only, nothing else from the watch — are kept in your “My maps” library (since 24 November 2026; the analyses kept before were moved there): you alone see them, unless you share your library, in “My maps” and in “Analysis”, where you replay, rename or delete the analysis. A map is kept there once. When you add your track to an organiser's map analysis that allows it, your race and its map go there by themselves too, positions and times only; the box “Keep my race in My maps automatically” in the “Export” tab stops it on that device.</p>
      <p>A “My maps” library holds 1 GB at most (the original maps and the runs). The site's administrators may see the maps sent to Ozimut — in “My maps”, “Solo analysis”, the organisers' analyses and course setting — and keep a copy of them, except those you mark “Private map” when sending them in “My maps”, “Solo analysis” or course setting; never your runs, your comments or the courses, nor an encrypted event's map. These maps stay when the account is deleted, without your name.</p>
      <p>Share with my club (1 December 2026): you can show a map of “My maps”, with or without your routes, in the « Members' maps » block of the website of a club you are a member of — to the club's signed-in members, or to every visitor of its public site, as you choose, map by map. The site then shows its title, date, place, thumbnail, the number of routes and your first and last name (your first name and the initial of your last name if you ask, and always for a minor); a click opens the map in Ozimut through a link of that share's own. Never your private maps unless you share them, nor your personal data (heart rate, altitude, cadence). You withdraw that share whenever you like: the link stops working at once and the map leaves the site's list within a minute or so; it also stops if you delete the map, leave the club or delete your account.</p>
      <p>My images (10 December 2026): if you use Compoz, Orga or Carto, you have an image library — the logos you place on your maps. It is kept in the site's storage (Cloudflare) and only you see it; it starts with the logos of the ONF, the ANS, the FFCO and Ozimut, which you may remove. An image placed on a map is copied into it: deleting it from the library does not remove it from the maps. Deleting your account deletes the library.</p>
      <h2 style="font-size:16px">GPS tracking and My tracks</h2>
      <p>GPS tracking (on trial, for now open only to the site's administrators, a few testers and the children's accounts they create) records an account's position during a run, one position a second, with the Ozimut app on a phone, an Apple Watch or Garmin watch, or the Traccar Client app. Nothing is recorded outside a run started by the person (or by their parent on their device). Kept: the positions, their time and accuracy, the altitude when the device gives it, the device's battery; for each device, its kind, model, app version, the date it was last seen, and its system's notification token (Google or Apple) to send it the alerts. Positions are sent in batches and kept in the site's storage (Cloudflare, European Union and United States); a run is kept 30 days in « My tracks », longer only if you open it in an analysis or keep it in « My maps ».</p>
      <p>Only the accounts the person, or their parent, has explicitly allowed by an invitation see a run live and receive its alerts (start, finish, call for help, no position, not moving, low battery, leaving the area); that permission can be withdrawn at any time. A run marked private is seen by nobody else. Imported tracks (a file, Apple Health, Polar) stay private. Linking Polar gives Ozimut access to your Polar workouts until you withdraw it; Ozimut keeps only each one's GPS route.</p>
      <h2 style="font-size:16px">Folloz</h2>
      <p>The Folloz app tracks a phone live without an account. The followed phone creates a « channel » on Ozimut's relay, named by a random number; each phone that follows it joins by scanning a code and gets a key the relay never sees. The positions are encrypted for each of those phones: the relay cannot read them, nor the first names exchanged. It keeps the run under way, its sending times, the battery level and the kind of the alerts (start, finish, call for help, no position, low battery, not moving, out of the zone), deleted 24 hours after the run's end or when the next one starts, and, to send the notifications, the notification token of each following phone. A channel unused for 180 days is deleted; « Erase my data » in the app deletes it at once. Each run is kept on the followed phone itself. Linked to an Ozimut account, the app also sends its runs to that account: the section above then applies.</p>
      <h2 style="font-size:16px">Children's accounts</h2>
      <p>Once tracking is open to everyone, nobody under 15 creates an account alone: registration asks for the year of birth, and for a younger child a parent creates and manages the account, with no email address or password. The parent pairs the child's devices, chooses who may follow them and may delete the account at any time; a second parent can be added by an invitation. A child's account keeps only the first name, last name, year of birth, possibly the licence number, and the tracks. A personal account already opened by someone under 15 waits for a parent to be attached: until then its tracks stay private and no alert is sent. From 15 the young person may take the account in hand (their own address and password), their tracks and history remaining theirs, and their parents becoming people who may follow them, which they can change. When a parent deletes their account, the account of a child they were the only parent of is deleted with all its tracks.</p>
      <h2 style="font-size:16px">Race timing (Chronoz)</h2>
      <p>Chronoz, the organisers' race-timing tool (an alpha version), works first on the organiser's computer: a race's entries (family and given name, club, class, licence number, card number, start time, fee and payment), the content of the cards read and the corrections made by hand are kept there, in the browser or in the app. When the station is linked to Ozimut, these operations are copied to Ozimut so that the race can be taken over on another computer; only the event's organisers reach them, and nothing is published without their action (live results, the publication of the results). The federation's file of licensees and the card numbers remembered from one race to the next stay on the organiser's computer: they are not sent to Ozimut. The Chronoz app may be linked to your account (“From Ozimut”, a code accepted on this site) to list your events: Ozimut then keeps a key of that computer's own, tied to your account, and the day it was made, until the app signs out or your account is deleted.</p>
      <h2 style="font-size:16px">Club trainings</h2>
      <p>The organisers of a club training (an Orga event) can open sign-up for it: Ozimut then keeps, with the event, the meeting time and place, a note, the name of the organiser who opened it and the list of who is coming — for each person the name given, their club, an optional note and the time they signed up. This list is seen, in Coach › “Club trainings”, by everyone who has access to the training: as the organisers chose, the club's members, the people they sent the training's link to (no account needed), both, or everyone. A name added without an account is tied to that browser by a key kept in its local storage: that key is what lets you take it back. You can take back the names you added at any time; the organisers can add or remove any name. The list is erased with the event. When you delete your account, the names you added leave the lists; those you opened stay with their event, without your name. Someone who signs up through the club's link without access to the training sees only the number signed up and the names they added themselves: the other names are hidden from them. Once signed up, they see the time, the place and the training's other details. The organisers see, for each name, the account that added it, or that it was added without an account.</p>
      <h2 style="font-size:16px">Clubs (My club)</h2>
      <p>A club, a committee or a league exists on Ozimut as soon as an account needs it. In France, an account whose licence is a
        club's (the club of its latest race in the published results) is a member of it automatically; elsewhere, one asks to join a
        club, or is invited by a link. A club's members see the names of the other members and their roles (manager, organiser, mapper,
        treasurer, coach); its managers also see the requests waiting. In the analyses, a GPS track its runner chose to show to their
        coaches only is seen by the runner, by the accounts holding the coach role in a club the runner is a member of and by the site's
        administrators: not by the analysis's organisers, nor the other runners, nor visitors. A track its runner keeps to themself is seen only by them and by the site's administrators. An analysis (a solo analysis, your track in an event's analysis, or the whole
        analysis for its organisers) may be shared with a person through an invitation link, for one person, usable once, valid 7 days:
        the name typed to remember it is kept with the invitation, then the account that accepts it sees the analysis until it is removed
        (heart rate only when the invitation says so). Ozimut keeps who sees what, never the link itself (only its fingerprint), and
        erases it with the analysis or the account. A member of the board the federation's directory names (president,
        secretary, treasurer: the account's name is compared with the directory's) becomes a club's manager at once; anyone else after
        the site's administrators agree. The club's settings (which entries it pays for, its bank account, its contact address) are seen
        only by its managers and treasurers; the account holder and IBAN are shown only to those who entered one of the club's races or
        owe it something.</p>
      <h2 style="font-size:16px">Race entries</h2>
      <p>When an event's organisers open entries, an account enters itself, the runners it adds to “My runners” (family, friends,
        licensed or not: it undertakes to do so with their consent) and its children's accounts. An entry keeps the first name, last
        name, club and its country, the licence number if given, the year of birth, sex and age category, the class chosen, the card
        number or a rented card, the options, the start time, the amount fixed when entering, who pays it (the runner or their club),
        its payment reference and its state (due, paid, waived, and how). An entry made without an account creates an account as
        registering on the site does; it waits until the e-mail address is confirmed and is cancelled after three days without
        confirmation. The event's team sees all of this; the public list of entrants shows only the name, club, class and start time,
        never the licence number, card, year of birth, amount or payment. Organisers may also import entrants from a file; they answer
        for it. At the closing, the start times become the competition's published start list. When an account is deleted, its entries
        and those it made for others to coming races are cancelled; those of past races keep the runners' names in the organisers'
        records, no longer tied to the account. “My runners” is deleted with the account.</p>
      <h2 style="font-size:16px">Club accounts</h2>
      <p>No payment goes through Ozimut: transfers, cash and cheques are made between people and clubs, and Ozimut only keeps what
        an event's team or a club's treasurer marks as paid. An entry's amount and state are seen by the runner and the account that
        entered them, the event's team, the organising club's treasurers and managers and, when the runner's club pays for it, that
        club's treasurers and managers. For each member and season, a club keeps in its accounts what it paid for, what the member
        repaid and the statements it sent them; its treasurers and managers see it, and each member sees their own account. The
        year-end statement and payment reminders are sent by e-mail (and as a notification for reminders) in the club's name, at its
        treasurer's request, replies going to the club's contact address. The bank statement a treasurer drops is read in their browser
        and never sent to Ozimut: only the references recognised and ticked are, to mark the payments. Netting between two clubs that
        have both accepted it is information only. When an account is deleted, the lines of the clubs' accounts about it stay in their
        accounts, no longer tied to the account.</p>
      <h2 style="font-size:16px">Club websites</h2>
      <p>A club, a committee, a league or an event can have its public website on ${SITE}, at the address ozimut.com/&lt;name&gt;
        (since 1 December 2026; building them is reserved to the site's administrators for now). <b>The club is the publisher of its
        site</b>: it chooses the content, answers for it, and its legal notice names the association and its director of publication;
        ${SITE} is its host. For each site, the site's storage space (Cloudflare) keeps: its pages, appearance and settings, the draft
        being edited and the last 30 published versions (with the date, the name of who published them and an optional note); its
        articles, with the author's name shown under the article; the images uploaded, with their alternative text, their credit, who
        uploaded them and when, and a box by which the club states that the parents of recognisable minors have agreed; a log of the last
        200 actions (who published or changed what, and when). What the club writes and shows there — texts, photos, people's names — is
        its responsibility: it publishes a photo or a name only with the consent of the people concerned. The log and the versions are
        seen only by the club's managers and webmasters.</p>
      <p>Some of a site's blocks fill themselves with what ${SITE} already knows of the club: its agenda, its events and trainings, the
        entries open, its maps whose rights allow a thumbnail to be shown, the analyses open to visitors, its honours, overall figures,
        and its members' results as the organisers and the federation publish them, over the period alone that the federation shows
        without signing in. An anonymised runner (see “Your rights”) never appears in them. Minors are named by their first name and the
        initial of their last name, unless the club chooses the full name. The members' ranking is shown only to the club's signed-in
        members, unless the club makes it public or does not show it at all; the club may also not show its members' results. A training
        that is not open to everyone appears there, to someone who is not a member of the club, only by its name, date and number signed
        up. A member who does not want to appear there asks their club's webmaster, who removes them from every block; they may also
        write to ${SITE} (see “Your rights”).</p>
      <p><b>Counting visits:</b> a site counts its visits by day and by page, and the name of the site the visitor comes from (a search
        engine, for instance); nothing else — no IP address, cookie, identifier or browser. These numbers are kept with the site and seen
        only by its managers and webmasters. A public site sets no cookie; the browser may only remember there the choice of the light or
        dark theme.</p>
      <p><b>Contact form:</b> a visitor's message (their name, e-mail address, subject and text) is sent by e-mail to the members of the
        club's board the subject names (its managers otherwise), and their reply goes straight to the visitor's address. ${SITE} does not
        keep the message. Cloudflare's Turnstile service checks that it is sent by a person, and the number of messages is limited by IP
        address, with a counter erased after about a day.</p>
      <p>A site is kept until the club deletes it, with everything it holds. When an account is deleted, nothing of a club's site goes:
        the account's name and number are taken out of the log, the versions and the images, and its articles stay under the author's
        name they show, unless the club is asked to remove them. The demonstration sites are entirely invented: their people, clubs and
        places do not exist.</p>
      <h2 style="font-size:16px">Clubs' members' areas</h2>
      <p>A site's members' area (ozimut.com/&lt;name&gt;/membres, since 1 December 2026) is open only to the club's members signed in to
        their ${SITE} account; search engines do not index it. It holds:</p>
      <ul>
        <li><b>My profile</b>: your phone and an e-mail address, which you show or not to the other members (each separately, hidden by
          default), your sex (for your age category), your SportIdent card numbers (five at most), a photo, and a person to call in an
          emergency (name and phone), whom only the club's managers see.</li>
        <li><b>The directory</b>: the club's members, with their name, age category, roles, card numbers, photo, and their e-mail and
          phone only if they chose to show them.</li>
        <li><b>Race entries</b>: the club's entries officer opens a race; each member enters it, or enters one of their runners (“My
          runners”) or another member of the club. An entry keeps the name, licence number, age category, course, the card or its hire,
          the options (seats offered or asked for in car-sharing and the town leaving from, lodging, meal), a remark, who made it and
          when, and who pays it under the club's rules; it is marked “late” or “changed” when it is. The club's members see the list of
          entrants; the officer exports it and types it themselves on the federation's site, then marks it as sent (with their name and
          the time): ${SITE} sends nothing to the federation. The lists stay in the area until the officer deletes them.</li>
        <li><b>Documents</b> reserved to members (minutes, rules, forms) that the managers and webmasters upload there, with the name of
          who uploaded them and when; they remove them at any time.</li>
        <li><b>Car-sharing and small ads</b>: the members' small ads (the last 120, signed with their name) and the seats asked for in
          the cars entrants offer.</li>
        <li><b>Messages</b>: the club's messages, by group (everyone, juniors, competitors, board), signed by their author; the last 200
          of each group are kept. Everyone removes their own; the managers may remove any ad or message.</li>
      </ul>
      <p>Legal basis: the performance of the service the club gives its members. What a member does not want to show in the area, they
        ask the club (its managers) to remove, or remove from their profile themselves. When an account is deleted, its card and photo
        in every club, its entries to coming races, its ads and its seat requests are erased; the entries it made for others stay,
        without its name; its messages stay, signed “former member”. The members' area of a demonstration site runs in the browser,
        with invented people: nothing is sent.</p>
      <h2 style="font-size:16px">Clubs' newsletters</h2>
      <p>A club's website may offer its newsletter (since 1 December 2026). For each subscriber the site's storage (Cloudflare) keeps:
        the e-mail address, the topics chosen, the language, when they subscribed and confirmed, how (the form, or a signed-in member's
        account), and a random code used by the unsubscribe link. An address typed into the form is kept only once the link of the
        confirmation message is clicked (an unconfirmed address is erased after 7 days). Nothing else: no opens, no clicks, no tracking
        pixel. The newsletters go through the same services as the site's other messages (Resend, then Scaleway beyond its quota); they
        carry the club's address and a link that unsubscribes in one click, which <b>erases the address</b>. Only the club's managers and
        webmasters see the list of subscribers, and the club uses it for its newsletter only. The issues sent stay readable on the club's
        site (without any address). Deleting the site erases its subscribers and its issues.</p>
      <h2 style="font-size:16px">Clubs' photo albums</h2>
      <p>A club may keep photo albums (« My club › Photos », since 1 December 2026): each album has a title, a date, a place, the event it
        is of, a text, and says whether it is for the club's members only or public. The club's members add their photos to it, from
        ${SITE} or the members' area of the club's website; each photo is made smaller on their device before it is sent (3,200 pixels
        at most, with a viewing copy and a thumbnail) and saved again without its shooting data, GPS location included. A photo keeps
        who sent it and when, its caption, its credit, and whether it shows minors; it stays « waiting » until the club's
        photographer, webmaster or a manager publishes it, or rejects it (it is then deleted). Before it is published only its sender
        and they see it; once published, the club's members see it.</p>
      <p>The club's website shows only the published photos of the public albums (members-only albums to signed-in members alone);
        <b>a photo showing minors never appears there until the club has ticked « permission checked »</b>, meaning it holds their
        parents' written permission. The club keeps those permissions itself: ${SITE} does not receive them. Legal basis: the service
        the club gives its members and, for the published photos, the consent the club collected. Anyone who recognises themselves on a
        photo may ask the club to remove it. When an account is deleted, its photos still waiting are deleted; those already published
        stay in the club's albums, credited « former member ». An album deleted goes with all its photos.</p>
      <h2 style="font-size:16px">Clubs' shops</h2>
      <p>A club may sell its goods (jerseys, cards, stickers…) through the « Shop » block of its website (« My club › Shop », since
        1 December 2026). An order keeps its number, its date, the items and their prices, the way of handing it over chosen, the
        buyer's message, and their name, e-mail address and, if they give it, phone number — their account's when signed in. No payment
        goes through ${SITE}: the buyer pays the club directly, and the club writes on the order how it was paid. Only the club's shop
        officers (its managers, treasurers and shopkeepers) see the orders; each gets an e-mail for every order, without seeing the
        others' addresses. The buyer gets a confirmation, then an e-mail when the club tells them of a change; signed in, they find
        their orders under « My orders ». An order without an account asks for an anti-robot check (Cloudflare Turnstile), and the IP
        address only serves to limit the number of orders an hour. Legal basis: the performance of the sale between the buyer and the
        club. The orders are kept by the club for its accounts; when an account is deleted, its orders stay with the club but are no
        longer tied to the account. On a demonstration site or a private preview, nothing is sent or kept.</p>
      <h2 style="font-size:16px">From your phone</h2>
      <p>“From my phone” takes a photo of the map or a file (a trace) from your phone to your computer: the file waits in the site's storage (Cloudflare) under a one-time link, valid for 15 minutes, and is deleted as soon as the computer has received it or you close the code's window; a file never received is deleted the next day at the latest. Neither the link nor the file carries your name, and no account is needed on the phone.</p>
      <h2 style="font-size:16px">Health: articles and copyright</h2>
      <p>The “Health” page, open to the accounts the publisher allows, publishes articles written by their authors. An article is
        kept in the site's database (Cloudflare) with its author's name, shown with it, and its images in the site's file storage; it
        is erased when its author or the publisher deletes it. If the author deletes their account, their articles stay published
        under their name, unless they ask for them to be withdrawn (contact@ozimut.com). Likes are recorded per account; only their
        number is shown. Each article is translated automatically into English and French (except its own language) by Ozimut's language model, run
        by Cloudflare (Workers AI), which does not keep it; the translation is kept with the article and marked as such.</p>
      <p><b>Copyright.</b> Each author keeps all the copyright in their articles (the texts and images they created), moral rights
        included, and remains free to publish them elsewhere, in the form and on the terms they choose. By publishing an article on
        ${SITE}, they only grant the publisher a free, non-exclusive permission, for as long as it is published, to store it, to show it
        to the readers of the “Health” page, to translate it automatically into the site's languages, to use its title, summary and
        opening lines in lists and alerts, and to adapt its presentation (layout, image sizes) without changing its meaning. This
        permission ends when the article is deleted; alerts already sent cannot be recalled. The author warrants that the texts and
        images they publish are their own or that they have the right to use them.</p>
      <p>Any reproduction, performance or distribution of an article, in whole or in part, by anyone else requires its author's prior
        permission, subject to the exceptions the law provides, in particular short quotations naming the author and the source
        (article L. 122-5 of the French Intellectual Property Code). The automatic translations are adaptations of the article and
        follow the same rules.</p>
      <h2 style="font-size:16px">Carto</h2>
      <p>A map in Carto (the map's document, the OCAD file it came from, its backgrounds, its versions, the team's comments and photos) is kept in the site's storage (Cloudflare) and only its team can open it: its creator and the people who join through an invitation link (nobody is looked up by name or e-mail address); their name and account are recorded with their role. Online backgrounds (IGN's aerial photos and maps, OpenStreetMap) are read at each opening and not kept; for open data (IGN's heights, OpenStreetMap, LiDAR), only the extent of the area is sent to those services. The town plan (sprint) is computed by Ozimut's servers (GitHub), which receive only the area's centre and size; the request, with your account's number, and the map made are kept 30 days. The field mode's GPS position stays in your browser, except a track you choose to save as a background. When the account is deleted, each map it created goes to the first mapper of its team, otherwise it is deleted with everything it holds.</p>
      <h2 style="font-size:16px">Course setting</h2>
      <p>An event of the “Course setting” page (its courses, its map, its versions, the team's comments and the states of the
        controls noted in field mode) is kept in the site's storage (Cloudflare) and is only accessible to its team: its creator and
        the people who join it by an invitation link the team gave them (nobody is looked up by name, licence or email address);
        their name, their account and, for an FFCO licence holder, the licence are recorded with their role.
        Versions, comments and control
        states carry their author's name. In field mode, the state noted on a control also records the phone's position at that
        moment (to compare it with the map), visible to the team, and the team can attach photos of the controls (they may show
        people: avoid it), erased with the event; the position is only read during that mode, with the browser's permission. If the
        team encrypts the event, this data is encrypted in the browser and unreadable by the site. The event is kept until its
        creator deletes it; if the creator deletes their account, it passes to the team's first course setter (failing that,
        controller) who has an account, otherwise it is deleted. The climb calculation sends to IGN's elevation service
        (Géoplateforme, France) only the coordinates of the controls and of the courses' bends, with no name or code.</p>
      <h2 style="font-size:16px">Games leaderboard</h2>
      <p>When you are signed in, each finished game (« Games ») sends its result: it is kept under your
        account's name if it is one of your 20 best for that game, and shown to the other accounts if it is among everyone's 20 best.
        The result, its settings and the date only; nothing is kept of a visitor's games without an account. These results are
        deleted with your account. The website of a club you are a member of may show your best game scores and the certificates
        passed in the season, under your first name and the initial of your last name only, to its signed-in members, or to all if
        the club chooses so (since 1 December 2026).</p>
      <h2 style="font-size:16px">Virtuoz</h2>
      <p>The avatar you put together and the keys you choose in Avatar › Controls are kept with your account, so that you find them again on your other devices; they are deleted with it.</p>
      <p>Each race you finish in Virtuoz is kept under your account's name: its time, its split times, the distance run and its
        route in the virtual forest, shown to the other accounts in that course's results, ranking and analysis; you are told apart
        from one race to the next by a fingerprint of your account, never by its number. Nothing is kept of a visitor's races. An
        organiser who makes an event sends their OCAD map (and, if they wish, their courses): it is kept in the site's storage, shown
        only to the event's runners, in the game, once they have published it, and used to build the race on GitHub, where it is not
        kept. These races, and the events with their maps and results, are deleted with your account. When you register for a
        competition, it keeps under your account the course chosen, your start time and whether the run was finished or abandoned;
        they are shown with your name in its results and deleted with your account.</p>
      <h2 style="font-size:16px">Questions to the AI</h2>
      <p>On the “AI” page, your question is sent to the language model that writes the query, with the description of the site's
        tables, today's date, your licence number and the chosen method and discipline: by default Ozimut's model, run by Cloudflare
        (Workers AI); neither the site nor Cloudflare keeps the questions. The query then runs in your browser, on the data the site
        publishes: that data is sent to no model. If you use your own API key (Anthropic, OpenAI, Google or OpenRouter), your browser
        sends these same elements directly to that provider, under your account and its terms (with a free key, Google may use the
        questions to improve its products); the key stays in your browser and is never sent to Ozimut.</p>
      <h2 style="font-size:16px">Your account's data</h2>
      <ul>
        <li><b>Data kept:</b> the email address; the first name and surname entered; the countries joined, each with the club and
          member number given, and for France the licence number, checked against the results published by the FFCO; the password, in an irreversibly encrypted form; the dates of registration and last
          login; the language chosen for the site and the emails; the alert settings (regions chosen) and the list of races already announced by email; for the relay simulator, the
          runners added (name, class, estimated CN) and those marked unavailable, visible to you alone. Only add people who agree to
          it.</li>
        <li><b>Purposes and legal bases:</b> performing the service requested when the account is created (reserving ${world ? "the FFCO's data to its licence holders" : "access to FFCO licence holders"}, confirming the email address, resetting the password); the publisher's legitimate interest in detecting
          several accounts for the same licence; your consent for alerts by email or notification, which you can withdraw at any time in Settings.</li>
        <li><b>Retention period:</b> until the account is deleted, which you can do at any time in Settings. An email waiting to be
          sent is erased as soon as it is sent.</li>
        <li><b>Recipients:</b> the site's administrator and the technical providers listed below. No data is sold or used for
          advertising.</li>
      </ul>
      <p>A message sent through the “Contact us” page reaches the publisher by email, with your address, your name and the browser
        used; it is kept in their mailbox for as long as needed to handle the request.</p>
      <h2 style="font-size:16px">The Ozimut app</h2>
      <p>The Ozimut app for phones shows this site and does not track your position. If you turn notifications on there, the site keeps, for that phone, the sending identifier given by the phone's notification service (Google on Android, Apple on iPhone) and the kind of device; it is erased when you turn them off, sign out of the app or delete your account. The map you scan, the files you share to it and the routes read from Health (iPhone, with your consent, read only) stay on the phone, as on the site, as long as you neither save nor share the analysis. No account is created or deleted in the app: that is done on the site.</p>
      <h2 style="font-size:16px">Notifications</h2>
      <p>If you allow Ozimut's notifications on a device, the site keeps, for that device, the sending address given to it by your
        browser's notification service (Google for Chrome and Android, Apple for Safari, Mozilla for Firefox, Microsoft for Edge), the
        keys used to encrypt the messages and the kind of device (for example “Chrome · Android”). The messages (your start time,
        your results going online, the calendar's races, as you chose) are encrypted end to end: the notification service carries
        them without being able to read them. The site also keeps the last start time notified for each race, so that it is sent
        again only if it changes, and the notifications waiting to be sent, for a few days at most. Legal basis: your consent, given
        by allowing notifications and withdrawn at any time in Settings or in your browser's settings. These data are erased when you
        turn notifications off on the device, when you sign out on that device, and with the account.</p>
      <h2 style="font-size:16px">Usage statistics</h2>
      <p>To know how the site is used and to improve it (legitimate interest), the site records, for each account, the number of
        pages viewed per day and per section (Ranking, Runner, Network, etc.) and the number of visits. No other data is recorded for
        this purpose: neither the searches made nor the IP address. These statistics are only accessible to the administrator; they
        are kept for 13 months and deleted with the account. With each page view the site also notes how long the page took
        to show and to react, to follow its speed. These times are counted by day, page and version of the site, with no link
        to the account.</p>
      <h2 style="font-size:16px">Security</h2>
      <p>To limit repeated attempts (login, registration, forgotten password), the site counts the attempts per IP address and per
        email address (legitimate interest); these counters are erased after about a day. The host may also process the IP address to
        deliver the pages and protect the site against attacks.</p>
      <h2 style="font-size:16px">Providers and transfers outside the European Union</h2>
      <p>The following providers process data on the publisher's behalf:</p>
      <ul>
        <li><b>Cloudflare, Inc.</b> (United States) hosts the site, its account database and its file storage, and runs the language
          model of the “AI” page and the one that translates the articles of the “Health” page; at registration and when entering without an account, its Turnstile service checks that the site is used by a person rather
          than a robot, by examining the browser, with no advertising cookie and no tracking from one site to another. Transfers to the United States rely on the EU-US Data Privacy Framework, to which Cloudflare has
          signed up.</li>
        <li><b>Resend</b> (Plus Five Five, Inc., United States) sends the site's emails, which involves the recipient's address and
          the content of the message. Transfers are covered by the European Commission's standard contractual clauses.</li>
        <li><b>Scaleway</b> (Scaleway SAS, France) sends the emails that Resend's free plan cannot take, which involves the same
          data; it stays in the European Union (Paris).</li>
        <li><b>GitHub, Inc.</b> (United States) runs the site's automatic updates; the results and uploaded files are processed there,
          but not the account data. Transfers are covered by the standard contractual clauses.</li>
      </ul>
      <h2 style="font-size:16px">Cookies and local storage</h2>
      <p>The site sets a cookie strictly necessary for it to work: it keeps you logged in, for 30 days at most; a visit without an
        account gets another one, which for 12 hours attests that the anti-robot check was passed and holds nothing else. The browser
        also keeps, on your device, your display preferences (language, theme, chosen discipline and method), what you enter in the MAS
        calculator or the relay simulator and, for course setting, its display settings, the key of an encrypted event, derived from
        its passphrase (for the duration of the tab), the field-mode states waiting for the network and, if you keep an event to work
        offline, its copy (courses and map, encrypted if it is) and the site's files, erased when you log out; if you use your own API
        key on the “AI” page, that key (for the duration of the tab, or on the device if you ask; erased when you log out). The site
        uses no advertising tracker and no third-party audience measurement tool; no consent is therefore required.</p>
      <h2 style="font-size:16px">Your rights</h2>
      <p>Under the GDPR, you have a right of access, rectification, erasure and portability of your data, a right to restrict its
        processing and a right to object to processing based on the publisher's legitimate interest.</p>
      <p>In particular, you can ask no longer to be identified on ${SITE}, unless there are compelling legitimate grounds: your name
        and licence number are then replaced, throughout the site, by an anonymous mention (“Anonymous runner”). Your times and places
        are still taken into account, without your name or licence number, so that the other licence holders' rankings are not
        changed; the measure can be reversed at your request. A request to erase results data is handled in the same way; an
        account, on the other hand, is deleted entirely. The data of a minor licence holder is anonymised, and their account deleted
        if they have one, on simple request by their legal representative, who exercises these rights on their behalf.</p>
      <p>You can delete your account yourself, in Settings. Other requests should be sent to contact@ozimut.com; they are answered within
        one month. If there is reasonable doubt about the requester's identity, proof may be requested. If you consider that your
        rights are not respected, you can lodge a complaint with the CNIL
        (<a href="https://www.cnil.fr/fr/plaintes" target="_blank" rel="noopener">cnil.fr/fr/plaintes</a>), the French data
        protection authority.</p>
      <h2 style="font-size:16px">Legal notices</h2>
      <p><b>Publisher and publication director:</b> Yann Le Helloco, private individual, non-professional publication;
        contact: contact@ozimut.com.<br>
        <b>Host:</b> Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, United States; telephone: +1 888 993 5273.</p>
      <p><b>Intellectual property:</b> the site's texts, illustrations, design and code are protected by copyright; unless stated
        otherwise they belong to the publisher, and reproducing them requires the publisher's permission. The articles of the “Health” page belong
        to their authors (see “Health: articles and copyright”). The results, official rankings and calendars the site takes up remain
        those of their sources (see “Independence and sources”); elements from third parties are credited below.</p>
      <p><b>Credits:</b> the control description symbols and texts (Coach › Control descriptions, the course setting) come from Purple
        Pen, by Peter Golde (<a href="https://github.com/petergolde/PurplePen" target="_blank" rel="noopener">github.com/petergolde/PurplePen</a>),
        under the <a href="assets/tracer/LICENSE-PurplePen.txt" target="_blank" rel="noopener">BSD licence</a>.</p>
      <p class="muted">Last updated: 10 December 2026.</p>
`;
