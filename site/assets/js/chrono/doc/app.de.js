// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
// distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The documentation of Chronoz, in German (app.fr.js is the reference: the same sections under the same ids and parts,
// organised by station). Plain data read by the application's own page (src/ui/appdoc.js) and by Orga's documentation on
// ozimut.com (content/guide.*.js).
export default {
  title: "Chronoz",
  lede: "Zeitmessung für Orientierungsläufe: Teilnehmer, Auslosung der Startzeiten, Auslesen der Chips, Ergebnisse, Schiedsrichter. Diese Anleitung folgt den Stationen des Bildschirms, von der Vorbereitung bis zum Abschluss; sie ist dieselbe in der Anwendung (Hilfe › Dokumentation) und in der Orga-Dokumentation auf ozimut.com.",
  parts: [
    { id: "start", title: "Erste Schritte" },
    { id: "posts", title: "Die Stationen, eine nach der anderen" },
    { id: "more", title: "Weiterführendes" },
    { id: "app", title: "Die Anwendung auf dem Computer" },
  ],
  sections: [
    { id: "what", part: "start", title: "Wozu Chronoz dient", html: `
      <p>Chronoz ist das, was Vereine eine Wettkampfsoftware nennen: Es verwaltet die Teilnehmer, lost die Startzeiten aus, liest die Chips im
        Ziel aus, druckt die Belege, berechnet und veröffentlicht die Ergebnisse und hält fest, was von Hand korrigiert wurde.</p>
      <p>Es gibt Chronoz in zwei Formen, die dieselben Bildschirme zeigen:</p>
      <ul>
        <li><b>den Reiter „Chrono“</b> einer Orga-Veranstaltung auf ozimut.com, um zu Hause vorzubereiten und dort zeitzumessen, wo es Internet
          gibt;</li>
        <li><b>die Anwendung Chronoz</b>, auf einem Computer installiert: Sie funktioniert <b>ohne Internet</b>, <b>verbindet die Computer im
          Wettkampfzentrum</b> miteinander, schreibt jeden Vorgang in ein <b>Protokoll</b> auf der Festplatte, druckt Belege <b>ohne
          Druckdialog</b> und empfängt <b>Funkstempel</b>.</li>
      </ul>
      <p><b>Die Idee in drei Sätzen.</b> Jede Station — ein Computer oder ein Telefon, auf dem Chronoz geöffnet ist — schreibt, was sie tut (eine
        Anmeldung, ein ausgelesener Chip, eine Korrektur), als Vorgang in das Protokoll des Laufs. Die Stationen halten sich gegenseitig auf dem
        Stand: über die Kopie auf Ozimut, wenn es Internet gibt, über die Anwendung im lokalen Netz, sonst über eine Datei, die man mitnimmt.
        Ohne Verbindung behält jede Station alles und arbeitet weiter: Nichts geht verloren, und alles findet wieder zusammen, sobald die
        Verbindung zurück ist, in beliebiger Reihenfolge.</p>
      <p><b>Freie Software.</b> Chronoz steht unter der Mozilla Public License 2.0 (MPL 2.0); der Quellcode liegt auf
        <a href="https://github.com/kerkia/Chronoz" target="_blank" rel="noopener">github.com/kerkia/Chronoz</a>. Es funktioniert ohne
        ozimut.com: Seine Verbindungen mit Ozimut — die Liste deiner Veranstaltungen, die Kopie des Laufs, das Veröffentlichen der Ergebnisse,
        die Live-Ergebnisse — sind freiwillig. „Ozimut“ und „Chronoz“ bleiben die Namen ihres Autors: Eine veränderte Version, die an andere
        weitergegeben wird, muss einen anderen Namen tragen.</p>
      <p><b>Eine Alpha-Version, noch im Aufbau.</b> Chronoz wurde noch nie mit echten SPORTident- oder Emit-Stationen, einem Belegdrucker, einem echten MeOS oder bei einem
        echten Wettkampf eingesetzt, und seine Verbindungen wurden noch nicht zwischen echten Computern im Netz eines Wettkampfzentrums
        ausprobiert. Probiere es bei einem Training oder neben deiner gewohnten Software aus; vertraue ihm noch keinen Wettkampf allein an.</p>` },
    { id: "install", part: "start", title: "Herunterladen, installieren, deinstallieren", html: `
      <p>Die Dateien lädst du von der Release-Seite des Projekts herunter:
        <a href="https://github.com/kerkia/Chronoz/releases/latest" target="_blank" rel="noopener">github.com/kerkia/Chronoz/releases/latest</a>.
        Die Schaltfläche „Anwendung herunterladen“ im Reiter „Chrono“ von Ozimut (Vorbereiten › Verbindungen) führt zu denselben
        Dateien.</p>
      <table>
        <thead><tr><th>System</th><th>Datei</th><th>Was es ist</th></tr></thead>
        <tbody>
          <tr><td>Windows</td><td><code>Chronoz-Setup.exe</code></td><td>Das Installationsprogramm, empfohlen (etwa 100 MB). Es
            installiert die Anwendung für dein eigenes Konto, ohne Administratorrechte, und <b>sie hält sich danach selbst aktuell</b>.</td></tr>
          <tr><td>Windows</td><td><code>Chronoz-Portable.exe</code></td><td>Die portable Version: ein einziges Programm, nichts wird
            installiert. Starte es, von wo du willst, zum Beispiel von einem USB-Stick. Sie meldet neue Versionen, aktualisiert sich aber
            nicht selbst.</td></tr>
          <tr><td>macOS</td><td><code>Chronoz.dmg</code></td><td>Ein einziges Disk-Image für alle Macs, mit Apple-Chip wie mit
            Intel: Öffne es und ziehe die Anwendung in den Ordner „Programme“. Sie meldet neue Versionen, die du von Hand installierst.</td></tr>
          <tr><td>Linux</td><td><code>Chronoz.AppImage</code></td><td>Eine einzige Datei (64 Bit). Mache sie ausführbar —
            Eigenschaften › Zugriffsrechte oder <code>chmod +x Chronoz.AppImage</code> — und starte sie. Sie hält sich selbst
            aktuell.</td></tr>
        </tbody>
      </table>
      <p>Die portable Version von Windows wird von Ozimuts Schaltfläche „Chronoz starten“ nicht geöffnet: Nutze dort „Von Ozimut“ auf ihrem
        Startbildschirm.</p>
      <p><b>Solange die Anwendung nicht signiert ist</b>, ist das System beim ersten Start misstrauisch:</p>
      <ul>
        <li><b>Windows</b> zeigt „Der Computer wurde durch Windows geschützt“: Wähle „Weitere Informationen“, dann „Trotzdem
          ausführen“.</li>
        <li><b>macOS</b> weigert sich zunächst, sie zu öffnen. In neueren Versionen: Systemeinstellungen › Datenschutz &amp; Sicherheit,
          dann „Dennoch öffnen“. In älteren Versionen: Rechtsklick auf die Anwendung, „Öffnen“, dann bestätigen.</li>
      </ul>
      <h3>Deinstallieren</h3>
      <ul>
        <li><b>Windows</b> (Installationsprogramm): Einstellungen › Apps › Chronoz › Deinstallieren. <b>Portable Version</b>: Lösche
          die Datei.</li>
        <li><b>macOS</b>: Lege die Anwendung in den Papierkorb.</li>
        <li><b>Linux</b>: Lösche die AppImage-Datei.</li>
      </ul>
      <p>Die Veranstaltungen bleiben in ihrem Ordner (Dokumente › „Chronoz“, siehe „Wo die Daten liegen“) und die Einstellungen im
        Einstellungsordner der Anwendung, bis du sie von Hand löschst.</p>` },
    { id: "first", part: "start", title: "Erster Start: die Veranstaltung wählen", html: `
      <p>Die Anwendung öffnet sich auf dem Startbildschirm, der vier Wege zu einer Veranstaltung bietet:</p>
      <ul>
        <li><b>„Von Ozimut“</b>: die Liste deiner Veranstaltungen auf ozimut.com. Beim ersten Mal „Bei Ozimut anmelden“: In deinem Browser öffnet
          sich eine Ozimut-Seite mit einem Code aus acht Zeichen; melde dich dort bei Bedarf an, prüfe, dass es der Code ist, den die Anwendung
          zeigt, und „Bestätigen“. Die Anwendung erhält dann die Liste — die Veranstaltungen von vor zwei Wochen bis in einem Jahr, die nächste
          ausgewählt —; wähle eine und „Öffnen“: Sie öffnet sich mit Name, Datum, Ort und Verein, und ihr Lauf wird auf Ozimut kopiert, sobald
          es Internet gibt, wie im Reiter „Chrono“. Die Anwendung bleibt von einem Start zum nächsten mit deinem Konto verbunden; „Abmelden“
          vergisst es. Die Liste braucht Internet, der Rest nicht.</li>
        <li><b>„Veranstaltungen“</b>: die, die dieser Computer schon hat. Ein Klick öffnet sie.</li>
        <li><b>„Neue Veranstaltung“</b>: ein Name, ein Datum, die Regeln des Landes — Frankreich, Kanada oder IOF-Regeln —, dann „Erstellen“.</li>
        <li><b>„Im Netzwerk“</b>: die Veranstaltungen der anderen Computer im Wettkampfzentrum, denen man mit ihrem Code beitritt (siehe „Die
          Computer im Wettkampfzentrum verbinden“).</li>
      </ul>
      <p>Aus dem Reiter „Chrono“ einer Veranstaltung auf ozimut.com geht es noch schneller mit <b>„Chronoz starten“</b>: Die Schaltfläche öffnet
        die installierte Anwendung direkt mit dieser Veranstaltung (siehe „Der Ozimut-Reiter und die Anwendung“).</p>
      <h3>Der Bildschirm einer Veranstaltung</h3>
      <ul>
        <li><b>Oben</b> der Name der Veranstaltung, der Zustand der Geräte und Verbindungen (Lesegeräte, Drucker, Kopie auf Ozimut, verbundene
          Computer) und die Uhrzeit.</li>
        <li><b>Links</b> die neun Stationen: Vorbereiten, Anmeldung, Start, Ziel, Übersicht, Sprecher, Schiedsrichter, Posten, Abschließen
          (<kbd>Alt</kbd>+<kbd>1</kbd> bis <kbd>Alt</kbd>+<kbd>9</kbd>). Jede hat ihren Teil in dieser Anleitung.</li>
        <li><b>Unter der Leiste</b> die Schaltflächen der geöffneten Station. <b>Unten</b> die Zähler: Teilnehmer, unterwegs, ausgelesene Chips,
          gewertet, zu klärende Punkte.</li>
        <li>Ein Chip, der an irgendeiner Station ausgelesen wird, wird behalten, bewertet, mit einem Ton gemeldet (hoch: alles in Ordnung; tief:
          etwas fehlt) und, wenn du es eingestellt hast, gedruckt.</li>
      </ul>
      <h3>In der Anwendung</h3>
      <ul>
        <li><b>Das Aussehen</b>: Die Startseite hat eine Auswahl „Design“ — die fünf Designs von ozimut.com, Tag, Lichtung, Wald, Unterholz
          und Nacht; Tag für pralle Sonne, Nacht für Nachtläufe — und eine Auswahl „Sprache“. Standardmäßig folgt das Design der hellen oder
          dunklen Einstellung des Systems (Lichtung oder Unterholz) und die Sprache der des Computers; die Menüs des Fensters (Datei, Hilfe…) folgen immer
          der Sprache des Systems. Jedes Gerät behält seine eigene Wahl:
          Ein Telefon oder ein Bildschirm kann ein anderes Design haben als der Computer.</li>
        <li><b>Ein Laptop</b>: Die Bildschirme der Anwendung sind für die Größe eines Laptops gemacht. Telefone und Tablets dienen den
          Seiten, die die Anwendung ihnen liefert (Sprecher, Ergebnisse, Schiedsrichter; siehe „Telefone und Bildschirme“).</li>
        <li><b>Der Ordner der Veranstaltungen</b> heißt „Chronoz“ und liegt in deinen Dokumenten; die Anwendung legt ihn an. Datei ›
          „Datenordner öffnen“ zeigt ihn.</li>
        <li><b>Eine Veranstaltungsdatei</b> (.chronoz) öffnest du mit einem Doppelklick (mit der installierten Version) oder über Datei ›
          „Veranstaltungsdatei öffnen…“: Ihre Vorgänge kommen zu dieser Veranstaltung in der Anwendung hinzu, ohne etwas zu verdoppeln,
          und die Veranstaltung öffnet sich.</li>
        <li><b>Nur eine Anwendung auf einmal</b>: Ein zweiter Start holt das schon offene Fenster nach vorn.</li>
        <li><b>Die Firewall</b>: Beim ersten Start fragt Windows, ob Chronoz im Netzwerk kommunizieren darf. Erlaube es für private
          Netzwerke: Sonst finden die anderen Computer im Wettkampfzentrum sie nicht, und Telefone können sie nicht öffnen.</li>
        <li><b>Das Menü</b>: Datei (eine Datei öffnen, den Ordner öffnen, beenden), Bearbeiten, Ansicht (neu laden, Zoom, Vollbild),
          Hilfe › „Dokumentation“ (<kbd>F1</kbd>), „Nach Updates suchen…“ und „Chronoz aktuell halten“ (siehe „Aktualisieren“) und
          „Über Chronoz“ mit der Version, der Adresse für Telefone und andere Computer (mit dem Schlüssel der Anwendung), dem Port der
          Funkstempel und dem Datenordner.</li>
      </ul>` },
    { id: "prepare", part: "posts", title: "Vorbereiten", html: `
      <p>Die Station „Vorbereiten“ führt die Veranstaltung in neun Schritten von null bis startklar. Die Schritte lassen sich in beliebiger
        Reihenfolge erledigen; ein Schritt, in dem etwas den Beginn verhindert, ist markiert.</p>
      <table>
        <thead><tr><th>Schritt</th><th>Was er enthält</th></tr></thead>
        <tbody>
          <tr><td>Veranstaltung</td><td>Name, Datum, Ort, Verein; „Art des Laufs“ (Einzellauf, Score-OL, Staffel); „Regeln“ (das Land);
            „Zeitmesssystem“ (SPORTident oder Emit); „Starts“: zur Zeit der Startliste, an der Starteinheit (freier Start) oder Massenstart;
            „Erster Start“; „Zielschluss“, nach dem ein Läufer die Zeit überschritten hat. Eine Veranstaltung von Ozimut kommt mit Name, Datum,
            Ort und Verein.</td></tr>
          <tr><td>Bahnen</td><td>Importiere die Datei des Bahnlegers (IOF XML) oder „Neue Bahn“: ihr Name, ihre Länge, ihre Steigung und ihre
            Posten in der Reihenfolge, die Nummern der Einheiten durch Leerzeichen getrennt (31 32 45 100).</td></tr>
          <tr><td>Kategorien</td><td>„Neue Kategorie“, „Eine pro Bahn“ oder „Alterskategorien“ (die der gewählten Regeln; sie brauchen dann noch
            eine Bahn). Jede hat ihre Bahn und, wenn gewünscht, ihren ersten Start, ihr Intervall, eine Maximalzeit, ein Startgeld; „Kategorie
            ohne Wertung“ für Einsteiger.</td></tr>
          <tr><td>Teilnehmer</td><td>Eine Datei „Importieren“ oder einzeln „Neuer Läufer“. Die „Verbandsdatei“ hilft, schnell anzumelden und
            Chipnummern zu finden.</td></tr>
          <tr><td>Teams</td><td>Nur wenn eine Kategorie im Team gelaufen wird: Staffel, Paare, Patrouillen (siehe „Die Laufformate“).</td></tr>
          <tr><td>Starts</td><td>Die „Auslosung“ der Startzeiten, die Kontrolle der Liste, der Druck der Startlisten, der IOF-XML-Export. Entfällt
            beim Start an der Starteinheit oder beim Massenstart.</td></tr>
          <tr><td>Geräte</td><td>Die Chip-Lesegeräte, der Belegdrucker und der „Probelauf“ (siehe „Die Geräte“).</td></tr>
          <tr><td>Verbindungen</td><td>Der Name des Bedieners, die Kopie auf Ozimut, die Live-Ergebnisse, die anderen Computer im
            Wettkampfzentrum und der Code der Veranstaltung, die Veranstaltungsdatei (siehe „Mehrere Stationen“).</td></tr>
          <tr><td>Prüfen</td><td>Was den Beginn verhindert und was nur empfohlen ist, mit „Dorthin“ zum betroffenen Schritt; dann „Station Ziel
            öffnen“.</td></tr>
        </tbody>
      </table>
      <ul>
        <li><b>Importieren</b> nimmt jede Datei und sagt, was sie enthält, bevor sie hinzugefügt wird: IOF XML 3.0 (Teilnehmer, Startliste,
          Bahnen, Kategorien, Ergebnisse), eine CSV-Tabelle — die Datei des Verbands oder von OE, erkannt an ihren Spaltentiteln auf
          Französisch, Englisch oder Deutsch —, eine MeOS-Datei, eine Chronoz-Datei (.chronoz). Was schon da ist, wird ergänzt, nie verdoppelt:
          Ein Läufer wird an seiner Lizenz erkannt, sonst an Name und Verein.</li>
        <li><b>Die Verbandsdatei</b> (Schritt „Teilnehmer“, „Datei laden“) ist die Datei der Lizenzinhaber des Verbands, auf diesem Computer
          aufbewahrt: Tippe im Eintrag eines Läufers einen Namen oder eine Lizenznummer, und der Rest füllt sich aus. „Chips ergänzen“ gibt
          Teilnehmern ohne Chip die Nummer, die diese Datei für sie kennt.</li>
        <li><b>Die Auslosung</b> erfolgt nach Bahn (alle Läufer einer Bahn gemischt) oder nach Kategorie, mit dem Intervall, dem „Abstand zwischen
          Läufern eines Vereins“, „Freien Plätzen“ für Nachmeldungen und „Schon vergebene Zeiten behalten“. Der Schritt meldet Läufer ohne Zeit,
          doppelt vergebene Zeiten auf einer Bahn und Läufer desselben Vereins, die aufeinander folgen.</li>
        <li><b>Der Probelauf</b> („Geräte“, „Probelauf starten“) lässt dich alle Stationen ausprobieren, ohne etwas zu verderben: Er arbeitet auf
          einer Kopie des Laufs, mit „Einen erfundenen Chip auslesen“, „Zehn Chips“ und „Ein unbekannter Chip“ — manche mit einem fehlenden
          Posten oder ohne Ziel, um ihre Klärung zu üben. Nichts wird gespeichert oder gesendet. Ohne Teilnehmer legt er einen kleinen erfundenen
          Lauf an. „Probelauf beenden“ führt zum echten Lauf zurück.</li>
      </ul>` },
    { id: "desk", part: "posts", title: "Anmeldung", html: `
      <p>Die Station für Nachmeldungen, Chips und Kasse.</p>
      <ul>
        <li><b>Einen Läufer finden</b> nach Name, Verein, Lizenz, Startnummer oder Chipnummer. Ein Chip auf dem Lesegerät öffnet den Eintrag
          seines Trägers oder eine neue Anmeldung mit dieser Nummer.</li>
        <li><b>Der Eintrag</b> enthält die Nachmeldung („Neuer Läufer“), die Art der Anmeldung (Lizenzinhaber, Tageslizenz, Mitglied eines
          anderen Verbands, ohne Lizenz, je nach Regeln), „Startgeld“ und „Bezahlt“, den „Leihchip“.</li>
        <li><b>Daneben</b>: Teilnehmer ohne Chip, „Offen“, die „Leihchips draußen“, Teilnehmer ohne Kategorie.</li>
        <li><b>Das Menüband</b> druckt die Liste „Nach Verein“ und öffnet „Rechnungen nach Verein“ (siehe „Listen und Abrechnung“).</li>
      </ul>
      <p>Auf einem Computer ohne Lesegerät oder einem Tablet, das die Adresse eines Computers im Wettkampfzentrum öffnet, funktioniert die
        Anmeldung auch: Dann tippt man die Chipnummer ein.</p>` },
    { id: "start", part: "posts", title: "Start", html: `
      <ul>
        <li>Die Uhrzeit, der nächste Start und die Läufer <b>Minute für Minute</b>; für jeden „Anwesend“ (✓) oder nicht angetreten (✕).</li>
        <li><b>„Fehlende markieren“</b> markiert alle, die nicht abgehakt wurden und deren Zeit seit fünf Minuten vorbei ist — nur wenn
          überhaupt jemand abgehakt wurde.</li>
        <li>Das Menüband druckt die Liste <b>„Minute für Minute“</b>, für das Startteam.</li>
        <li>Bei einer Staffel wird auch der <b>„Massenstart der Wartenden“</b> hier ausgelöst (siehe „Die Laufformate“).</li>
      </ul>
      <p>Der Start eignet sich gut für ein Telefon oder Tablet: Öffne die Adresse eines Computers im Wettkampfzentrum mit
        <code>&amp;role=start</code> (siehe „Die Computer im Wettkampfzentrum verbinden“).</p>` },
    { id: "finish", part: "posts", title: "Ziel", html: `
      <p>Hier werden die Chips ausgelesen. Schließe das Lesegerät an (Vorbereiten › Geräte oder das Menüband), dann auslesen.</p>
      <ul>
        <li><b>Der letzte Chip</b> erscheint groß — der Läufer, sein Status, seine Zeit, sein Rang, sein Rückstand, die fehlenden Posten — mit
          „Beleg“, „Chip korrigieren“, „Eintrag des Läufers“ und „Nicht dieser Läufer“.</li>
        <li>Darunter die Liste <b>„Zu klären“</b> und die <b>„Zuletzt ausgelesenen Chips“</b>.</li>
        <li><b>„Beleg automatisch“</b> druckt den Beleg gleich nach dem Auslesen.</li>
      </ul>
      <h3>Die Liste „Zu klären“</h3>
      <p>Chronoz entscheidet nie an deiner Stelle: Was einen Menschen braucht, wartet in dieser Liste (ein roter Zähler zeigt es an der Station),
        jede Zeile mit ihrer Schaltfläche.</p>
      <table>
        <thead><tr><th>Die Zeile sagt</th><th>Was das bedeutet</th><th>Was zu tun ist</th></tr></thead>
        <tbody>
          <tr><td>Chip n: Niemand trägt ihn</td><td>Ein ausgelesener Chip, den kein Teilnehmer gemeldet hat.</td><td>„Zuteilen“: den Läufer
            suchen (Chronoz sagt, zu welcher Bahn der Chip passt), „Neuer Läufer“ oder „Beiseitelegen“.</td></tr>
          <tr><td>Chip n: Mehrere Läufer tragen ihn</td><td>Dieselbe Nummer ist mehreren Teilnehmern zugeteilt.</td><td>Dem richtigen Läufer
            „Zuteilen“.</td></tr>
          <tr><td>Kein Zielstempel oder kein Startstempel</td><td>Der Läufer hat die Einheit nicht gestempelt, oder sie hat nicht reagiert.</td>
            <td>„Chip ansehen“: die Zeit von Hand eingeben.</td></tr>
          <tr><td>Posten fehlt (Nummern)</td><td>Ein Posten der Bahn ist nicht auf dem Chip: Der Läufer hat einen Fehlstempel.</td><td>„Chip
            ansehen“, um den Stempel hinzuzufügen, wenn die Kontrolle am Posten ihn bestätigt; „Gesehen“, um zu vermerken, dass es geprüft
            ist.</td></tr>
          <tr><td>Nach Zielschluss noch unterwegs</td><td>Gestartet, nie ausgelesen.</td><td>„Zieleinlauf eingeben“: ein Zieleinlauf oder ein
            Status von Hand.</td></tr>
          <tr><td>Chip n-mal ausgelesen, das letzte Auslesen zählt</td><td>Der Chip wurde mehrmals ausgelesen.</td><td>„Eintrag öffnen“, wenn das
            nicht gewollt ist.</td></tr>
          <tr><td>Posten: unstimmige Zeit bei n Läufern</td><td>Die Einheit ist vielleicht falsch gestellt.</td><td>Siehe die Station
            „Posten“.</td></tr>
          <tr><td>Leihchip zurückzuholen, Betrag offen</td><td>Eine Erinnerung, wenn der Läufer vorbeikommt.</td><td>„Zurückgegeben“,
            „Bezahlt“.</td></tr>
        </tbody>
      </table>
      <h3>Korrigieren</h3>
      <ul>
        <li><b>Einen Chip korrigieren</b> („Inhalt des Chips“): einen Stempel entfernen oder hinzufügen, Start oder Ziel ändern, den Läufer
          ändern. Der Inhalt des Chips selbst wird nie verändert: Die Korrektur ersetzt ihn, sie steht im Protokoll des Schiedsrichters, und
          „Zurück zum Chip“ hebt sie auf.</li>
        <li><b>Einen Zieleinlauf eingeben</b> (Menüband, „Von Hand“): für einen Läufer, dessen Chip verloren oder unlesbar ist, seine Zielzeit
          oder seine Laufzeit und sein Status. Auch das steht im Protokoll.</li>
        <li><b>Der Eintrag des Läufers</b>, Teil „Schiedsrichter“: Ein von Hand gewählter Status geht dem vor, was der Chip sagt, und eine
          „Zeitkorrektur“ fügt Sekunden hinzu oder zieht sie ab.</li>
      </ul>` },
    { id: "follow", part: "posts", title: "Übersicht", html: `
      <ul>
        <li>Die laufenden Ergebnisse <b>„Nach Kategorie“</b> oder <b>„Nach Bahn“</b> und <b>„Im Wald“</b>: die gestarteten und noch nicht
          zurückgekehrten Läufer, vom frühesten Start zum spätesten.</li>
        <li>Ein Klick auf einen Läufer zeigt seine Posten mit Zeiten und Rängen.</li>
        <li>Das Menüband druckt die Ergebnisse, mit oder ohne Zwischenzeiten, und <b>„Bildschirm“</b> öffnet sie in großer Schrift für eine
          Anzeige. Eigene Listen unter „Meine Listen“ (siehe „Listen und Abrechnung“).</li>
      </ul>` },
    { id: "speaker", part: "posts", title: "Sprecher", html: `
      <ul>
        <li><b>„Zuletzt im Ziel“</b>, <b>„In Führung“</b> und die <b>„Funk-Durchgänge“</b>, wenn Funkposten ihre Stempel senden (siehe „Die
          Geräte“).</li>
        <li><b>„Vollbild“</b> für eine Anzeige; Esc oder „Vollbild beenden“ oben rechts führt zurück.</li>
      </ul>
      <p>Das Telefon oder Tablet des Sprechers öffnet die Adresse eines Computers im Wettkampfzentrum mit <code>&amp;role=speaker</code>.</p>` },
    { id: "referee", part: "posts", title: "Schiedsrichter", html: `
      <ul>
        <li>Das <b>„Änderungsprotokoll“</b>: alles, was seit dem Auslesen der Chips von Hand geändert wurde, von wem, wann, an welcher Station.
          Der „Name des Bedieners“ jeder Station (Vorbereiten › Verbindungen) steht dort.</li>
        <li>Die <b>„Beschwerden und Entscheidungen“</b> und <b>„Disqualifizieren“</b> mit Begründung.</li>
        <li><b>„Protokoll exportieren“</b> für den Bericht des Schiedsrichters.</li>
      </ul>` },
    { id: "units", part: "posts", title: "Posten", html: `
      <ul>
        <li>Jede Einheit, wie die ausgelesenen Chips sie zeigen: wie viele sie gestempelt haben, wie viele es hätten tun müssen und nicht getan
          haben, ihr Zustand („nie gestempelt: defekt?“, „unstimmige Zeit“, „fehlt oft“).</li>
        <li><b>„Posten hinzufügen“</b>, und für jeden seine Punkte (Score-OL), die <b>„Weiteren akzeptierten Nummern“</b> (eine Ersatzeinheit)
          und <b>„Funkposten“</b>.</li>
        <li><b>„Durchgang von Hand“</b> notiert den Durchgang eines Läufers, den ein Postenkontrolleur am Telefon meldet.</li>
      </ul>` },
    { id: "close", part: "posts", title: "Abschließen", html: `
      <ul>
        <li><b>„Stand des Laufs“</b>: die Läufer, die noch unterwegs sind, die nicht gestarteten Teilnehmer („Nicht Gestartete als nicht
          angetreten markieren“), ausgelesene Chips, die niemandem zugeteilt sind, nicht zurückgegebene Leihchips, offene Beträge.</li>
        <li><b>„Vor dem Versand an den Verband“</b>: was der Datei fehlen würde — Läufer ohne Lizenz, ohne Verein oder ohne Kategorie,
          Lizenznummern in unerwarteter Form, Kategorien ohne Bahn.</li>
        <li><b>Die Ergebnisdateien</b>: die Datei des Verbands — in Frankreich „Datei FFCO“, eine CSV im Format von OE 2003, die Ergebnisse nach
          Bahn, so wie der Verband sie für seine Rangliste erhält; „IOF XML“ 3.0 mit Zwischenzeiten (WinSplits, Livelox, andere Programme);
          „MeOS“, die Veranstaltung zum Wiederöffnen in MeOS; „Webseite“, die Ergebnisse und Zwischenzeiten auf einer Seite zum
          Online-Stellen.</li>
        <li><b>„Auf Ozimut veröffentlichen“</b> schickt die Ergebnisse an Arena › Ergebnisse, als Datei des Veranstalters: aus dem Reiter
          „Chrono“ (du musst angemeldet sein), für eine Veranstaltung, die mit einem Wettkampf des Kalenders verknüpft ist. Sie ersetzen die, die
          du dort schon hochgeladen hattest.</li>
        <li><b>„Chips merken“</b> notiert auf diesem Computer den Chip jedes Lizenzinhabers, für die nächsten Läufe. <b>„Datei speichern“</b>
          bewahrt den ganzen Lauf in einer .chronoz-Datei auf, zum Archivieren.</li>
        <li>Die <b>„Rechnungen nach Verein“</b> öffnen sich auch hier (siehe „Listen und Abrechnung“).</li>
        <li><b>Eine Staffel</b> lässt sich noch nicht in „Ergebnisse“ veröffentlichen, und ihre Dateien enthalten die Ergebnisse Strecke für
          Strecke: Eine Datei mit Teamergebnissen gibt es noch nicht. Die Rangliste der Teams steht auf dem Bildschirm und auf den gedruckten
          Listen.</li>
      </ul>` },
    { id: "formats", part: "more", title: "Die Laufformate", html: `
      <ul>
        <li><b>Einzellauf</b>: der einfache Fall, eine Kategorie, eine Bahn. Eine Kategorie kann „Varianten“ haben (ihre Namen durch „/“
          getrennt): Die gelaufene Variante wird beim Auslesen des Chips erkannt.</li>
        <li><b>Score-OL</b>: die Art „Score-OL“, eine Bahn mit dem Häkchen „Score-Bahn“ (die Posten werden in beliebiger Reihenfolge
          angelaufen), das „Zeitlimit“ und die „Strafe pro angefangener Minute“ in „Veranstaltung“, die Punkte jedes Postens in „Posten“ (leer:
          ein Punkt).</li>
        <li><b>Staffel</b>: die Art „Staffel“; in jeder Kategorie die „Bahnen der Staffelstrecken“ — eine Strecke pro „;“, ihre Varianten durch
          „/“ getrennt (A1/A2; B; C1/C2). Der Schritt „Teams“ legt die Teams an („Neues Team“: Name, Verein, Kategorie, Startnummer, der Läufer
          jeder Strecke; tippe einen Namen, Gemeldete ohne Team werden vorgeschlagen) oder importiert sie; „Nummerieren“ vergibt die
          Startnummern, Kategorie für Kategorie („Erste Startnummer“, „Block pro Kategorie“: 100 für 1, 101, 201…). <b>„Massenstart der
          Wartenden“</b> (Schritt „Teams“ und Station Start): Zur gewählten Zeit starten ab der angegebenen Strecke die Läufer gemeinsam, deren
          Teamkollege noch nicht im Ziel ist; ihre Zeit läuft ab dieser Zeit, und ihr Team wird hinter denen gewertet, die nicht neu gestartet
          wurden. „Massenstart aufheben“ macht es rückgängig.</li>
        <li><b>Paare und Patrouillen</b>: in der Kategorie „Teams zu“ (2 für Paare) und „Gewertete Läufer“ — die Zeit des Teams ist die dieses
          Läufers im Ziel; leer zählen alle, und die Zeit ist die des Letzten.</li>
        <li><b>K.-o.-Sprint</b> (Schritt „Starts“, „K.-o.-Läufe“): Aus der Rangliste einer Qualifikation verteilt Chronoz die Läufer „in
          Schlangenlinie“ auf Läufe, damit sie gleich stark sind; jeder Lauf ist eine eigene Kategorie mit Massenstart („Anzahl Läufe“, „Läufer
          pro Lauf“, „Start des ersten Laufs“, „Minuten zwischen zwei Läufen“). Die nächste Runde nimmt „Weiter pro Lauf“ und, wenn gewünscht,
          „Zeitschnellste dazu“, die Schnellsten der Ausgeschiedenen. Jeder behält seinen Chip: Das nächste Auslesen gehört zu seinem Lauf. Eine
          Runde, in der schon Chips ausgelesen wurden, lässt sich nicht neu anlegen. Das „Tableau der Läufe“ druckt jede Runde und dann die
          Schlussrangliste.</li>
        <li><b>Mehrere Tage</b> (Schritt „Starts“ und Station Abschließen): Füge die schon gelaufenen Etappen hinzu, aus einer Ergebnisdatei (IOF
          XML, OE, MeOS oder Chronoz) oder aus einer anderen Veranstaltung dieses Computers. Die Gesamtwertung addiert die Zeiten oder zählt
          Punkte (1000 für den Sieger jeder Etappe), über alle Etappen oder nur die besten („Gewertete Etappen“). Läufer werden an ihrer Lizenz
          erkannt, sonst an Name und Verein. <b>„Jagdstart“</b> für den letzten Tag: Der Führende der Gesamtwertung nach Zeit startet zur
          angegebenen Zeit, die anderen mit ihrem Rückstand; über dem „Größten Rückstand“ und für alle, denen eine Etappe fehlt, Start
          nacheinander in festem Abstand.</li>
      </ul>` },
    { id: "lists", part: "more", title: "Listen und Abrechnung", html: `
      <ul>
        <li><b>Die fertigen Listen</b>: die Startliste nach Kategorie, nach Bahn, Minute für Minute (für das Startteam) und nach Verein; die
          Ergebnisse, mit oder ohne Zwischenzeiten; der Beleg jedes Läufers.</li>
        <li><b>„Liste gestalten“</b> (Schritt „Starts“, Gruppe „Drucken“): eigene Listen von Ergebnissen, Starts oder Teilnehmern — die
          Gruppierung (Kategorie, Bahn, Verein), die Spalten und ihre Reihenfolge, die Sortierung, die berücksichtigten Kategorien und Status,
          nur die Ersten jeder Gruppe (3 für die Podien), Zwischenzeiten, eine Seite pro Gruppe, die Schriftgröße, die Ausrichtung, Zeilen
          darüber und darunter. Die Vorschau zeigt die Liste, wie sie gedruckt wird; sie wird gedruckt, als „CSV-Datei“ exportiert oder auf
          einem „Bildschirm“ geöffnet. Gespeichert (<kbd>Strg</kbd>+<kbd>S</kbd>) bleibt sie bei der Veranstaltung und erscheint unter „Meine
          Listen“ in den Stationen Übersicht und Abschließen.</li>
        <li><b>„Rechnungen nach Verein“</b> (Stationen Anmeldung und Abschließen): was jeder Verein schuldet, Startgelder und Leihchips. Du
          stellst den „Preis eines Leihchips“, den Titel, ein „Nummernpräfix“, den Briefkopf des Veranstalters und die Fußzeile
          (Bankverbindung, Zahlungsfrist) ein; du markierst einen Verein als bezahlt; du druckst einen Verein, alle Rechnungen oder nur die
          Vereine mit offenem Betrag; zwei CSV-Exporte, Übersicht und Einzelposten.</li>
      </ul>` },
    { id: "kit", part: "more", title: "Die Geräte", html: `
      <h3>Die Chip-Lesegeräte</h3>
      <ul>
        <li><b>SPORTident</b>: Schließe die Hauptstation per USB an, dann Vorbereiten › Geräte › „SPORTident“ (oder das Menüband der Station
          Ziel). Im Browser ist Chrome oder Edge auf einem Computer nötig — nicht Firefox oder Safari, kein Telefon —; der Browser bittet dich,
          ihren Anschluss zu wählen, und merkt ihn sich. Die Anwendung wählt den Anschluss selbst: Gibt es nur einen seriellen Anschluss, diesen;
          gibt es mehrere, den der SPORTident-Station; bleiben mehrere, fragt sie „Welcher ist der des Lesegeräts?“. Die Chips SI5 bis SI11, SIAC
          und pCard sind vorgesehen.</li>
        <li><b>„Uhr stellen“</b> stellt das Lesegerät auf die Zeit des Computers: Prüfe zuerst die Uhr des Computers.</li>
        <li><b>Emit</b>: Wähle Emit als „Zeitmesssystem“, dann „Emit“ für ein Lesegerät 250 oder ein MTR4. Von einem eScan oder eScan2 („Emit
          eScan“) empfängt Chronoz nur seinen Status und emiTag-Durchgänge, nicht den Inhalt der Chips: Emit veröffentlicht das Format nicht.
          Ein Lauf mit Emit-Chips lässt sich also nicht mit einem eScan auslesen; nötig ist ein 250 oder ein MTR4. Die anderen Emit-Einheiten
          (ECU, ETS) werden nicht unterstützt.</li>
      </ul>
      <h3>Der Belegdrucker</h3>
      <p>„Drucken auf“: ein Belegdrucker an seriellem Anschluss, USB oder Bluetooth (die gängigen Modelle, Epson und kompatible, erhalten den
        Beleg direkt: Wähle Anschluss und Geschwindigkeit), der Systemdrucker mit seinem Druckdialog, und in der Anwendung der gewählte Drucker
        ohne Dialog.</p>
      
      <p>In Vorbereiten › Geräte › „Belegdrucker“ fügt die Anwendung bei „Drucken auf“ eine Auswahl hinzu: „Dem gewählten Drucker, ohne
        Dialog (App)“.</p>
      <ul>
        <li>„Drucker“ listet die auf dem Computer installierten Drucker auf; der Standarddrucker trägt einen Stern. Der Belegdrucker muss
          also zuerst im System installiert sein, mit seinem Treiber.</li>
        <li>„Papier“: 58 mm oder 80 mm. „Testbeleg“ prüft das Ganze.</li>
        <li>„Den Beleg drucken, sobald ein Chip ausgelesen ist“ (oder „Beleg automatisch“ an der Station Ziel) druckt ohne Rückfrage.</li>
      </ul>
      <p>Die Listen (Ergebnisse, Startlisten, Rechnungen) laufen über den Druckdialog des Systems. Exportierte Dateien fragen, wohin sie
        gespeichert werden sollen: beim ersten Mal in den Ordner der Veranstaltungen, danach in den zuletzt benutzten Ordner.</p>
      <h3>Funkstempel</h3>
      <p>Setze das Häkchen „Funkposten“ an der Einheit (Station „Posten“). Die Durchgänge kommen über die Anwendung oder werden mit „Durchgang
        von Hand“ notiert; der Sprecher zeigt sie an („Funk-Durchgänge“).</p>
      
      <p>Die Anwendung hört auf <b>TCP-Port 10000</b> auf die Stempel, die Funkrelais über das SIRAP-Protokoll senden. Stelle das Relais
        oder seine Software so ein, dass es an die Adresse dieses Computers sendet, Port 10000.</p>
      <ul>
        <li>Die Stempel gehen an die <b>zuletzt geöffnete Veranstaltung</b> der Anwendung.</li>
        <li>Sie erscheinen an der Station Sprecher („Funk-Durchgänge“). Setze an der Station „Posten“ das Häkchen „Funkposten“ an der
          Einheit.</li>
        <li>Derselbe Stempel, zweimal weitergeleitet, zählt nur einmal. Ein ganzer Chip, den ein Relais sendet, gilt als ausgelesener
          Chip.</li>
        <li>Ist Port 10000 von einer anderen Zeitmess-Software belegt, startet die Anwendung ohne Funk, und „Über“ sagt es. Schließe das
          andere Programm und starte die Anwendung neu.</li>
      </ul>` },
    { id: "links", part: "more", title: "Mehrere Stationen", html: `
      <p>Eine einzelne Station ohne Internet behält alles selbst. Sobald es mehrere gibt, oder um nicht von einem einzigen Computer abzuhängen,
        bietet Vorbereiten › Verbindungen drei Wege, die sich kombinieren lassen; „Prüfen“ warnt, solange der Lauf nur auf diesem Computer
        liegt.</p>
      <ul>
        <li><b>Die Kopie auf Ozimut</b>: Sobald es Internet gibt, wird jeder Vorgang auf Ozimut kopiert; ein anderer Computer, der dieselbe
          Veranstaltung öffnet, übernimmt den Lauf, und nichts geht verloren, wenn dieser ausfällt. Sie ist eingerichtet für eine Veranstaltung,
          die im Reiter „Chrono“, über „Von Ozimut“ oder mit „Chronoz starten“ geöffnet wurde. Im Reiter erzeugt „Den anderen Stationen Zugang
          geben“ einen Schlüssel, der mit dem Lauf mitreist: Stationen ohne Konto (ein Telefon, eine anders geöffnete Anwendung) tauschen dann
          ebenfalls mit Ozimut aus, ohne etwas einzugeben.</li>
        <li><b>Die anderen Computer im Wettkampfzentrum</b>: Die Anwendung verbindet sie ohne Internet, mit dem „Code der Veranstaltung“, der hier
          steht (siehe „Die Computer im Wettkampfzentrum verbinden“).</li>
        <li><b>Die Veranstaltungsdatei</b>: „Datei speichern“ legt den ganzen Lauf in eine .chronoz-Datei, zum Mitnehmen auf einem USB-Stick;
          „Datei laden“ fügt sie dem geöffneten Lauf hinzu, ohne etwas zu verdoppeln. In Chrome oder Edge schreibt „Ein Protokoll in einem
          Ordner führen“ jeden Vorgang zusätzlich in einen Ordner des Computers (die Anwendung tut es immer).</li>
      </ul>
      <p><b>Die Live-Ergebnisse</b> werden ebenfalls hier eingestellt: „Die Ergebnisse live auf Ozimut zeigen“ — die Ergebnisse erscheinen in
        Arena › Live, etwa alle zwanzig Sekunden aktualisiert. Der <b>„Name des Bedieners“</b> wird bei jeder Änderung vermerkt, für das
        Protokoll des Schiedsrichters.</p>` },
    { id: "rules", part: "more", title: "Die Regeln nach Land und die Grenzen", html: `
      <p>Die „Regeln“ der Veranstaltung legen die Alterskategorien, die Gepflogenheiten der Auslosung, die Arten der Anmeldung (Lizenzinhaber,
        Tageslizenz, Mitglied eines anderen Verbands, ohne Lizenz) und die Datei des Verbands fest.</p>
      <table>
        <thead><tr><th>Regeln</th><th>Alterskategorien</th><th>Auslosung</th><th>Ergebnisse und Datei</th></tr></thead>
        <tbody>
          <tr><td>Frankreich (FFCO)</td><td>H und D</td><td>Nach Bahn, nie zwei Läufer eines Vereins hintereinander</td><td>Nach Bahn; „Datei FFCO“</td></tr>
          <tr><td>Kanada (Orienteering Canada)</td><td>M und F</td><td>Nach Kategorie, ohne Vereinsregel</td><td>Nach Kategorie</td></tr>
          <tr><td>IOF-Regeln (andere Länder)</td><td>M und W</td><td>Nach Kategorie, nie zwei Läufer eines Vereins hintereinander</td><td>Nach Kategorie</td></tr>
        </tbody>
      </table>
      <p>Diese Gepflogenheiten sind nur vorgeschlagene Werte: Die Auslosung und die Übersicht lassen nach Bahn oder nach Kategorie wählen.</p>
      <p><b>Was Chronoz noch nicht kann oder noch nicht bewiesen hat</b>:</p>
      <ul>
        <li>kein Versuch mit echten Geräten (SPORTident- oder Emit-Stationen, Belegdrucker) oder mit einem echten MeOS;</li>
        <li>der Inhalt von Emit-Chips, die ein eScan oder eScan2 liest;</li>
        <li>eine Datei mit Teamergebnissen für Staffeln und das Veröffentlichen einer Staffel in „Ergebnisse“;</li>
        <li>der Reiter „Chrono“ und die Liste „Von Ozimut“ für andere als die Administratoren von Ozimut.</li>
      </ul>` },
    { id: "hub", part: "app", title: "Die Computer im Wettkampfzentrum verbinden", html: `
      <p>Alle Computer, auf denen die Anwendung läuft, sind gleichberechtigt: kein Hauptrechner, kein zentraler Computer, den man wählen
        müsste. Jeder behält seine vollständige Kopie des Laufs und sein eigenes Protokoll. Sie müssen nur im selben lokalen Netz sein — ein
        WLAN-Zugangspunkt oder ein einfacher Router genügt, ohne Internet.</p>
      <h3>Wie sie sich finden</h3>
      <p>Alle paar Sekunden meldet jede Anwendung im lokalen Netz, wer sie ist, welche Version sie hat und welche Veranstaltungen sie hat
        (deren Namen und Datum, nie deren Code). Zwei Anwendungen mit derselben Veranstaltung verbinden sich von selbst und halten sich
        gegenseitig auf dem Stand. Die Verbindungen laufen über jeden beliebigen der Computer: Es genügt, dass jeder mindestens einen anderen
        erreicht. Ein Computer, der geht oder neu startet, holt bei seiner Rückkehr von selbst nach, was ohne ihn geschehen ist.</p>
      <h3>Der Code der Veranstaltung</h3>
      <p>Jede Veranstaltung hat einen Code aus sechs Zeichen, Buchstaben und Ziffern, die sich nicht verwechseln lassen (nie O, 0, I, L oder
        1). Er steht groß in Vorbereiten › Verbindungen, Karte „Die anderen Rechner im Wettkampfzentrum“, unter „Code der Veranstaltung“. Er
        entsteht von selbst mit der Veranstaltung, in der Anwendung wie im Reiter „Chrono“ von Ozimut. Er schützt die Veranstaltung: Ein
        anderer Computer muss ihn kennen, um sich zu verbinden, und er wird nie im Netz gemeldet — eine Anwendung beweist, dass sie ihn
        kennt, ohne ihn zu nennen.</p>
      <h3>Der Veranstaltung von einem anderen Computer aus beitreten</h3>
      <ol>
        <li>Installiere die Anwendung auf diesem Computer und öffne sie.</li>
        <li>Ihre Startseite hat eine Karte „Im Netzwerk“: die Veranstaltungen der anderen Computer im Wettkampfzentrum, jeweils mit dem
          Computer, der sie hat („auf PC-Ziel“). Klicke auf die Veranstaltung.</li>
        <li>Gib ihren Code ein, in Groß- oder Kleinbuchstaben, dann „Beitreten“. Die Veranstaltung öffnet sich und füllt sich in wenigen
          Augenblicken. Ein falscher Code wird abgelehnt: „Das ist nicht der Code dieser Veranstaltung.“</li>
      </ol>
      <p>Der Code wird nur einmal gefragt: Danach verbindet sich dieser Computer von selbst, bei jedem Start, in jedem Netz. Nach einem
        Neustart ist nichts zu wiederholen.</p>
      <p>In Vorbereiten › Verbindungen nennt die Karte „Die anderen Rechner im Wettkampfzentrum“ den Code, die verbundenen Computer („2 weitere
        Rechner verbunden: PC-Ziel, PC-Anmeldung“ oder „Noch kein anderer Rechner teilt diese Veranstaltung…“) und die anderen Anwendungen,
        die im Netz zu sehen sind. Die Leiste oben fasst es zusammen: „1 weiterer Rechner verbunden“, „Kein anderer Rechner“.</p>
      <h3>Überall dieselbe Version</h3>
      <p>Die Computer eines Teams müssen dieselbe Version der Anwendung haben. Haben verbundene oder im Netz gesehene Computer eine andere
        Version, sagt es Vorbereiten › Verbindungen („Unterschiedliche Versionen: … (dieser Rechner: …). Aktualisiere alle Rechner vor dem
        Wettkampf.“), und das Verbindungs-Symbol in der Leiste oben wird orange. Miss keinen Wettkampf mit gemischten Versionen: Aktualisiere
        die Computer vorher (siehe „Aktualisieren“).</p>
      <h3>Ein Rechner erscheint nicht?</h3>
      <p>Manche Netze (öffentliches WLAN, Schulnetz) verhindern, dass sich Computer finden. Öffne in Vorbereiten › Verbindungen „Ein Rechner
        erscheint nicht?“, gib die Adresse und den Schlüssel der Anwendung des anderen Computers ein und wähle „Verbinden“. Ihr Menü Hilfe ›
        „Über Chronoz“ nennt eine Adresse der Form <code>http://192.168.1.20:8377/?k=…</code>: Die Adresse ist
        <code>192.168.1.20:8377</code>, der Schlüssel das, was auf <code>?k=</code> folgt. Auch diese Verbindung bleibt von einem Start zum
        nächsten erhalten.</p>
      <h3>Telefone und Bildschirme</h3>
      <p>Ein Telefon, ein Tablet oder ein Bildschirm (Sprecher, Ergebnisse, Schiedsrichter, Startliste) braucht nichts zu installieren: Sein
        Browser öffnet die Adresse eines beliebigen Computers, auf dem die Anwendung läuft. Vorbereiten › Verbindungen nennt sie („Handys und
        Bildschirme ohne die Anwendung (Sprecher, Ergebnisse, Schiedsrichter): öffne <code>http://192.168.1.20:8377/?k=…</code>“), Hilfe ›
        „Über Chronoz“ ebenso. Was auf <code>?k=</code> folgt, ist der <b>Schlüssel</b> dieser Anwendung; ohne ihn fragt die Seite
        danach, in einem Feld mit einem Schlüsselsymbol. Wähle die Veranstaltung in der Liste: Diese Station sieht den Lauf nach wenigen
        Augenblicken und schreibt hinein wie die anderen. Eine Station, die das Netz verliert, arbeitet allein weiter und verbindet sich von
        selbst wieder; nichts geht verloren.</p>
      <h3>Eine Station, eine Rolle</h3>
      <p>Hänge <code>&amp;role=</code> an die Adresse, damit eine Station nur zeigt, was sie betrifft, zum Beispiel
        <code>http://192.168.1.20:8377/?k=…&amp;role=start</code>:</p>
      <table>
        <thead><tr><th>Rolle</th><th>Gezeigte Stationen</th></tr></thead>
        <tbody>
          <tr><td><code>desk</code></td><td>Anmeldung</td></tr>
          <tr><td><code>start</code></td><td>Start</td></tr>
          <tr><td><code>finish</code></td><td>Ziel und Übersicht</td></tr>
          <tr><td><code>speaker</code></td><td>Sprecher und Übersicht</td></tr>
          <tr><td><code>referee</code></td><td>Schiedsrichter und Übersicht</td></tr>
          <tr><td>(ohne Rolle)</td><td>Alle Stationen</td></tr>
        </tbody>
      </table>
      <p>Ist die Veranstaltung geöffnet, nennt die Adresse im Browser sie (<code>&amp;ev=…</code>): Lege sie als Lesezeichen ab, sie
        öffnet diese Veranstaltung direkt wieder, in dieser Rolle.</p>
      <h3>Chip-Lesegeräte und Belegdrucker</h3>
      <p>Ein Browser lässt eine Seite nur dann mit einem Chip-Lesegerät oder mit einem Belegdrucker an seriellem Anschluss sprechen, wenn
        sie von einer sicheren Website oder vom Computer selbst kommt. Eine Seite, die an der Adresse eines anderen Computers geöffnet wird,
        kann also keine Chips auslesen: Sie eignet sich für den Start, die Übersicht, den Sprecher, den Schiedsrichter, die Anmeldung ohne
        Lesegerät. <b>Jeder Computer, der Chips ausliest oder Belege druckt, hat die Anwendung</b>, mit den anderen verbunden wie oben.</p>
      <h3>Was wir empfehlen</h3>
      <ul>
        <li><b>Ein oder zwei Tage vor dem Wettkampf</b>, zu Hause mit Internet: Öffne die Anwendung auf jedem der Computer, damit alle
          dieselbe Version haben, und öffne dort die Veranstaltung über „Von Ozimut“.</li>
        <li><b>Ohne Internet im Wettkampfzentrum</b>: Installiere die Anwendung auf jedem Computer, der Chips ausliest oder Belege druckt;
          erstelle (oder importiere) die Veranstaltung auf einem von ihnen; auf jedem anderen: Startseite › „Im Netzwerk“ › die
          Veranstaltung › ihr Code. Telefone und Bildschirme öffnen die Adresse aus Vorbereiten › Verbindungen.</li>
        <li><b>Mit Internet</b>: überall der Reiter „Chrono“ von Ozimut, oder die Anwendung, die das stille Drucken der Belege hinzufügt —
          direkt auf den gewählten Drucker, ohne Druckdialog — und eine Kopie des Laufs auf der Festplatte des Computers.</li>
      </ul>
      <p><b>Noch nicht in einem echten Wettkampfzentrum erprobt.</b> Die Verbindungen wurden nur zwischen mehreren Anwendungen auf einem
        Computer getestet, noch nie zwischen echten Laptops im Netz eines Wettkampfzentrums. Manche Netze blockieren die Meldungen: Dann
        hilft „Ein Rechner erscheint nicht?“.</p>` },
    { id: "tab", part: "app", title: "Der Ozimut-Reiter und die Anwendung", html: `
      <p>Der Reiter „Chrono“ einer Veranstaltung auf ozimut.com dient zum Vorbereiten zu Hause und zum Zeitmessen in einem Wettkampfzentrum mit
        Internet: Die im Reiter geöffneten Stationen halten sich über die Kopie auf Ozimut auf dem Stand.</p>
      <h3>„Chronoz starten“</h3>
      <p>Auf einem Computer, auf dem die Anwendung installiert ist (mit <code>Chronoz-Setup.exe</code> unter Windows, auf einem Mac oder als
        AppImage unter Linux, nachdem es einmal gestartet wurde), öffnet die Schaltfläche „Chronoz starten“ des Reiters die Anwendung <b>direkt
        mit dieser Veranstaltung</b>: Name, Datum, Ort und Verein und der Schlüssel ihrer Kopie auf Ozimut. Die Anwendung holt zuerst nach, was
        der Reiter schon vorbereitet hat, dann bleibt alles in beide Richtungen aktuell. Der Browser fragt vielleicht, ob er „Chronoz“ öffnen
        soll: Bestätige und erlaube es für ozimut.com dauerhaft. Öffnet sich nichts, sagt es der Reiter: Installiere die Anwendung oder
        aktualisiere sie (Version 0.4 oder neuer). Die portable Version von Windows wird von dieser Schaltfläche nicht geöffnet: Nutze „Von
        Ozimut“ auf ihrem Startbildschirm.</p>
      <h3>Den Reiter mit der laufenden Anwendung verbinden</h3>
      <p>Auf einem Computer, auf dem die Anwendung läuft, kann sich der Reiter auch mit ihr verbinden: Vorbereiten › Verbindungen › „Die App auf
        diesem Computer suchen“ (Chrome oder Edge). Die Leiste oben zeigt dann „Anwendung“, dann die Zahl der anderen verbundenen Computer. Von
        da an ist die Veranstaltung des Reiters auch in der Anwendung, mit ihrem Protokoll im Ordner, und die anderen Computer im
        Wettkampfzentrum können ihr mit ihrem Code beitreten.</p>
      <p><b>Der Reiter verbindet sich nur mit der Anwendung seines eigenen Computers</b>, nie mit der eines anderen: Eine sichere Seite (https)
        darf nicht mit einer unverschlüsselten lokalen Seite (http) sprechen. Antwortet der Reiter „Die Anwendung Chronoz wurde auf diesem
        Computer nicht gefunden.“: Prüfe, ob sie läuft, und erlaube es, falls der Browser um Zugriff auf Geräte im lokalen Netz bittet.</p>` },
    { id: "data", part: "app", title: "Wo die Daten liegen", html: `
      <ul>
        <li><b>Die Veranstaltungen</b>: in Dokumente › „Chronoz“, ein Protokoll pro Veranstaltung,
          <code>&lt;Veranstaltung&gt;.chronoz.jsonl</code>. Jeder Vorgang wird dort angehängt und in dem Moment auf die Platte
          geschrieben, in dem er geschieht; die Datei wird nie neu geschrieben. Sie wird wieder gelesen, wenn die Veranstaltung erneut
          geöffnet wird (eine letzte, durch einen Stromausfall abgeschnittene Zeile wird übergangen). Jeder Computer im Wettkampfzentrum hat
          sein eigenes, vollständiges Protokoll.</li>
        <li><b>Die Datei <code>hub.json</code></b> daneben merkt sich die Identität dieses Computers im Netz, die zuletzt geöffnete
          Veranstaltung, die Codes, die zum Beitreten eingegeben wurden, und die von Hand hinzugefügten Adressen („Ein Rechner erscheint
          nicht?“).</li>
        <li><b>Sichern</b> heißt, diesen Ordner zu kopieren. Ein Protokoll öffnest du auf einem anderen Computer über Datei ›
          „Veranstaltungsdatei öffnen…“.</li>
        <li><b>Die Einstellungen</b>: <code>settings.json</code> im Einstellungsordner der Anwendung — <code>%APPDATA%\\Chronoz</code>
          unter Windows, <code>~/Library/Application Support/Chronoz</code> unter macOS, <code>~/.config/Chronoz</code> unter
          Linux: der Schlüssel der Anwendung (nach dem Telefone und von Hand hinzugefügte Verbindungen fragen), der zuletzt benutzte
          Speicherordner und, falls du es abgewählt hast, die Wahl „Chronoz aktuell halten“ und, sobald die Anwendung mit
          Ozimut verbunden ist, der Schlüssel dieses Computers bei deinem Konto und dein Name. Eine Zeile <code>"folder"</code>, von Hand
          bei geschlossener Anwendung ergänzt, legt die Veranstaltungen in einen anderen Ordner.</li>
        <li>Das Protokoll enthält Namen, Vereine, Lizenz- und Chipnummern und den Code der Veranstaltung: Bewahre diesen Ordner so auf wie
          deine Ergebnisdateien.</li>
      </ul>
      <h3>Was den Computer verlässt</h3>
      <p>Alles bleibt auf dem Computer und auf den Computern im Wettkampfzentrum, die du verbindest. Im lokalen Netz meldet die Anwendung den
        Namen des Computers, ihre Version sowie Namen und Datum ihrer Veranstaltungen; sie tauscht einen Lauf nur mit den Computern aus, die
        seinen Code oder ihren Schlüssel kennen. Im Internet tut sie nur zweierlei: GitHub fragen, ob es eine neue Version gibt (siehe
        „Aktualisieren“; nichts über den Computer, dich oder deine Veranstaltungen wird gesendet), und was du mit ozimut.com von ihr
        verlangst — eine Veranstaltung tauscht nur dann mit Ozimut aus, wenn die Kopie vom Ozimut-Reiter aus eingerichtet wurde („Den
        anderen Stationen Zugang geben“), über „Von Ozimut“ oder mit „Chronoz starten“ —, und die Liste deiner
        Veranstaltungen, sobald die Anwendung mit deinem Konto verbunden ist. „Abmelden“ auf dem Startbildschirm entfernt den Schlüssel dieses
        Computers aus deinem Konto.</p>` },
    { id: "update", part: "app", title: "Aktualisieren", html: `
      <p>Beim Start und danach alle sechs Stunden fragt die Anwendung bei GitHub nach, ob es eine neuere Version gibt. Nichts über den
        Computer, dich oder deine Veranstaltungen wird gesendet; ohne Internet passiert nichts. Wie es weitergeht, hängt davon ab, wie die
        Anwendung installiert wurde:</p>
      <ul>
        <li><b>Windows, mit <code>Chronoz-Setup.exe</code> installiert, und Linux (AppImage)</b>: Die neue Version wird im Hintergrund
          heruntergeladen. Sobald sie da ist, bietet ein Fenster <b>„Jetzt neu starten“</b> an, um sie sofort zu installieren, oder „Später“:
          Dann wird sie <b>beim Schließen der Anwendung</b> installiert, und bis dahin bieten „Update x bereit“ in der Leiste oben einer
          Veranstaltung und Hilfe › „Neu starten und Version x installieren“ sie weiter an. Ein sofortiger Neustart wird nie erzwungen; mach ihn
          nicht, während Chips ausgelesen werden, denn die Anwendung schließt sich für eine Minute.</li>
        <li><b>macOS und die portable Windows-Version</b>: Die Anwendung meldet nur, dass es eine neue Version gibt — einmal mit einem Fenster, das die Download-Seite anbietet, dann mit „Version x verfügbar“
          und Hilfe › „Version x herunterladen…“, das die Download-Seite öffnet. Lade sie herunter und installiere sie von Hand, wie beim
          ersten Mal (siehe „Herunterladen, installieren, deinstallieren“).</li>
        <li>Hilfe › „Nach Updates suchen…“ prüft sofort und gibt die Antwort. Hilfe › „Chronoz aktuell halten“ (standardmäßig
          angehakt) stellt die Prüfungen ab oder wieder an.</li>
        <li><b>Die laufende Version</b> steht in Hilfe › „Über Chronoz“. Veranstaltungen und Einstellungen bleiben von einer Version
          zur nächsten erhalten.</li>
        <li>Eine Veranstaltungsdatei aus einer neueren Version wird mit einer Meldung abgelehnt: Aktualisiere die Anwendung, um sie zu
          öffnen.</li>
      </ul>
      <h3>Vor einem Wettkampf</h3>
      <p>Öffne die Anwendung ein oder zwei Tage vorher zu Hause mit Internet <b>auf jedem der Computer</b> und lass sie sich aktualisieren:
        So haben alle dieselbe Version. Im Wettkampfzentrum ohne Internet melden die auf einer Veranstaltung verbundenen Computer, wenn ihre
        Versionen voneinander abweichen (Vorbereiten › Verbindungen, und das Verbindungs-Symbol wird orange): Ein Team sollte keinen
        Wettkampf mit gemischten Versionen messen.</p>
      <p>Die Anwendung ist noch nicht signiert: Eine von Hand heruntergeladene Version löst dieselben Warnungen von Windows oder macOS aus
        wie beim ersten Mal (siehe „Herunterladen, installieren, deinstallieren“).</p>` },
    { id: "trouble", part: "app", title: "Wenn etwas nicht klappt", html: `
      <table>
        <thead><tr><th>Was passiert</th><th>Was zu tun ist</th></tr></thead>
        <tbody>
          <tr><td>„Chronoz starten“ öffnet nichts.</td><td>Die Anwendung ist auf diesem Computer nicht installiert, älter als Version 0.4 oder
            die portable Version: Installiere <code>Chronoz-Setup.exe</code> (oder aktualisiere sie), starte sie einmal und versuche es erneut.
            Sonst öffne die Veranstaltung über „Von Ozimut“.</td></tr>
          <tr><td>„Von Ozimut“: „Ozimut antwortet nicht“.</td><td>Der Computer hat kein Internet, oder ozimut.com antwortet nicht. Der Rest der
            Anwendung funktioniert ohne: Lege die Veranstaltung von Hand an oder öffne sie.</td></tr>
          <tr><td>„Von Ozimut“: Die Anmeldung wurde nicht rechtzeitig bestätigt.</td><td>Der Code gilt nur zehn Minuten: noch einmal „Bei Ozimut
            anmelden“ und auf der Seite, die sich öffnet, mit dem richtigen Konto bestätigen.</td></tr>
          <tr><td>„Chronoz kann nicht starten“: Die Ports 8377 bis 8387 sind alle belegt.</td><td>Die Anwendung nimmt Port 8377
            oder, wenn er belegt ist, den ersten freien bis 8387. Schließe das Programm, das sie belegt. Ist der Port nicht 8377, ändert
            sich die Adresse für die Telefone: Vorbereiten › Verbindungen und „Über“ nennen die richtige.</td></tr>
          <tr><td>„Der Datenordner kann nicht benutzt werden“.</td><td>In den Ordner „Chronoz“ der Dokumente lässt sich nicht
            schreiben (geschützter Ordner oder laufende Synchronisierung): Gib ihn frei oder nenne in <code>settings.json</code> einen
            anderen Ordner.</td></tr>
          <tr><td>Ein anderer Computer erscheint nicht unter „Im Netzwerk“, die Leiste zeigt „Kein anderer Rechner“, oder „Der andere Rechner
            antwortet nicht.“</td><td>Prüfe, ob er eingeschaltet ist, ob die Anwendung dort läuft und ob er im selben Netz ist. Beim ersten
            Start fragt Windows einmal, ob Chronoz in privaten Netzwerken zugelassen wird: Stimme zu (sonst lass es in der
            Windows-Firewall zu). Manche WLANs isolieren die Geräte voneinander oder blockieren die Meldungen, wie öffentliche Netze und
            Schulnetze: Nimm dann „Ein Rechner erscheint nicht?“. Zwischen den Computern müssen der UDP-Port 8379 (die Meldungen) und der
            TCP-Port 8377 (die Verbindungen und die Seiten) durchgehen.</td></tr>
          <tr><td>„Das ist nicht der Code dieser Veranstaltung.“</td><td>Gib den Code erneut ein, den der andere Computer in Vorbereiten ›
            Verbindungen anzeigt. Er enthält nie O, 0, I, L oder 1.</td></tr>
          <tr><td>„Unterschiedliche Versionen: …“, oder das Verbindungs-Symbol ist orange.</td><td>Die verbundenen Computer haben nicht
            dieselbe Version. Aktualisiere sie alle mit Internet vor dem Wettkampf (siehe „Aktualisieren“); ohne Internet im
            Wettkampfzentrum installiere auf jedem dieselbe, vorher heruntergeladene Datei.</td></tr>
          <tr><td>Hilfe › „Nach Updates suchen…“ antwortet „Der Update-Server ist nicht erreichbar.“</td><td>Der Computer hat kein Internet,
            oder GitHub antwortet nicht. Keine Eile: Die Anwendung prüft beim Start und alle sechs Stunden erneut.</td></tr>
          <tr><td>Ein Telefon öffnet die Adresse nicht.</td><td>Prüfe, ob es im selben Netz ist wie der Computer, ob dessen Firewall „Chronoz“
             durchlässt, ob das WLAN die Geräte nicht voneinander isoliert und ob die Adresse die aus Vorbereiten › Verbindungen oder
            „Über“ ist.</td></tr>
          <tr><td>Die Seite fragt nach einem Schlüssel.</td><td>Tippe ein, was in der Adresse aus Vorbereiten › Verbindungen oder „Über“ auf
            <code>?k=</code> folgt.</td></tr>
          <tr><td>Windows oder der Virenschutz blockiert die Anwendung.</td><td>Sie ist noch nicht signiert: siehe „Herunterladen,
            installieren, deinstallieren“.</td></tr>
          <tr><td>Das Chip-Lesegerät wird nicht erkannt.</td><td>Prüfe das Kabel und den USB-Treiber des Lesegeräts; schließe jedes andere
            Programm, das seinen Anschluss belegt (eine andere Zeitmess-Software, das Konfigurationsprogramm der Stationen, einen in
            einem Browser geöffneten Chrono-Reiter); stecke es aus und wieder ein, wähle dann „Trennen“ und schließe das Lesegerät in
            Chronoz erneut an.</td></tr>
          <tr><td>Der Beleg kommt nicht heraus.</td><td>Drucke einen „Testbeleg“; prüfe den gewählten Drucker, das Papier und ob der
            Drucker aus einem anderen Programm druckt.</td></tr>
          <tr><td>Die Funkstempel kommen nicht an.</td><td>„Über“ sagt, ob Port 10000 belegt ist; prüfe die am Relais eingestellte
            Adresse und den Port und ob die richtige Veranstaltung zuletzt geöffnet wurde.</td></tr>
          <tr><td>Das Fenster bleibt leer oder eingefroren.</td><td>Ansicht › „Neu laden“. Nichts geht verloren: Der Lauf steht im
            Protokoll.</td></tr>
        </tbody>
      </table>` },
  ],
};
