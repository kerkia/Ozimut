// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
// distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The documentation of Chronoz, in French — the reference: app.en.js, .de.js and .es.js in step, the same sections under
// the same ids and parts. Organised by station (owner, 2026-12-05): getting started, then a section per station of the
// window (Préparer … Clôturer, the posts of src/ui/app.js), then what goes further, then the application itself. Plain data,
// so that both readers render it without helpers of their own: the application's own page (src/ui/appdoc.js, app/www/
// doc.html) and Orga's documentation on ozimut.com (content/guide.*.js: chapter « Chronoz » the parts start… more apart from
// « install », chapter « L'application Chronoz » the parts start and app). `parts` names the groups, in order; each section
// says its `part`. `html` is static markup: h3, p, ul, ol, table, code, kbd, b, and plain https links opening apart
// (target="_blank" rel="noopener") — no script, no link to another page of the site. The application's statements were
// checked against app/main.mjs, hub.mjs, peers.mjs, ozimut.mjs, update.mjs and strings.mjs, the stations' against src/ui and
// the catalogues: when the application changes (a port, a menu, a button's name), change the four files.
export default {
  title: "Chronoz",
  lede: "Le chronométrage des courses d'orientation : inscrits, tirage des départs, lecture des puces, résultats, arbitrage. Ce mode d'emploi suit les postes de l'écran, de la préparation à la clôture ; il est le même dans l'application (Aide › Documentation) et dans la documentation d'Orga sur ozimut.com.",
  parts: [
    { id: "start", title: "Prise en main" },
    { id: "posts", title: "Les postes, un par un" },
    { id: "more", title: "Pour aller plus loin" },
    { id: "app", title: "L'application sur l'ordinateur" },
  ],
  sections: [
    { id: "what", part: "start", title: "À quoi sert Chronoz", html: `
      <p>Chronoz est ce que les clubs appellent une « GEC » : il tient les inscrits, tire les heures de départ, lit les puces à l'arrivée,
        imprime les tickets, calcule et publie les résultats, et garde la trace de tout ce qui a été corrigé à la main.</p>
      <p>Il existe sous deux formes, qui montrent les mêmes écrans :</p>
      <ul>
        <li><b>l'onglet « Chrono »</b> d'un événement d'Orga, sur ozimut.com, pour préparer chez soi et chronométrer là où il y a Internet ;</li>
        <li><b>l'application Chronoz</b>, à installer sur un ordinateur : elle marche <b>sans Internet</b>, <b>relie les ordinateurs de
          l'arène</b> entre eux, écrit chaque opération dans un <b>journal</b> sur le disque, imprime les tickets <b>sans fenêtre
          d'impression</b> et reçoit les <b>poinçons radio</b>.</li>
      </ul>
      <p><b>L'idée, en trois phrases.</b> Chaque poste — un ordinateur ou un téléphone où Chronoz est ouvert — écrit ce qu'il fait (une
        inscription, une puce lue, une correction) comme une opération dans le journal de la course. Les postes se tiennent à jour entre eux :
        par la copie sur Ozimut quand il y a Internet, par l'application sur un réseau local, par un fichier que l'on transporte sinon. Sans
        liaison, chaque poste garde tout et continue : rien n'est perdu, et tout se rejoint au retour de la liaison, dans n'importe quel ordre.</p>
      <p><b>Un logiciel libre.</b> Chronoz est publié sous la licence publique Mozilla 2.0 (MPL 2.0) ; son code source est sur
        <a href="https://github.com/kerkia/Chronoz" target="_blank" rel="noopener">github.com/kerkia/Chronoz</a>. Il fonctionne sans
        ozimut.com : ses liens avec Ozimut — la liste de vos événements, la copie de la course, la publication des résultats, le direct — sont
        facultatifs. « Ozimut » et « Chronoz » restent les noms de leur auteur : une version modifiée distribuée à d'autres doit porter un
        autre nom.</p>
      <p><b>Version alpha, encore en construction.</b> Chronoz n'a encore jamais servi avec de vraies stations SPORTident ou Emit, ni avec une imprimante à tickets, ni avec
        un vrai MeOS, ni sur une vraie compétition, et ses liaisons n'ont pas encore été essayées entre de vrais ordinateurs sur le réseau d'une
        arène. Essayez-le sur un entraînement, ou à côté de votre logiciel habituel ; ne lui confiez pas encore seul une compétition.</p>` },
    { id: "install", part: "start", title: "Télécharger, installer, désinstaller", html: `
      <p>Les fichiers se téléchargent sur la page des versions du projet :
        <a href="https://github.com/kerkia/Chronoz/releases/latest" target="_blank" rel="noopener">github.com/kerkia/Chronoz/releases/latest</a>.
        Le bouton « Télécharger l'application » de l'onglet « Chrono » d'Ozimut mène aux mêmes fichiers.</p>
      <table>
        <thead><tr><th>Système</th><th>Fichier</th><th>Ce que c'est</th></tr></thead>
        <tbody>
          <tr><td>Windows</td><td><code>Chronoz-Setup.exe</code></td><td>L'installateur, recommandé (environ 100 Mo). Il installe l'application pour votre
            compte, sans droits d'administrateur, et <b>elle se tient ensuite à jour toute seule</b>.</td></tr>
          <tr><td>Windows</td><td><code>Chronoz-Portable.exe</code></td><td>La version portable : un seul programme, rien n'est installé. À
            lancer d'où l'on veut, d'une clé USB par exemple. Elle signale les nouvelles versions, mais ne se met pas à jour toute seule, et
            le bouton « Lancer Chronoz » d'Ozimut ne l'ouvre pas.</td></tr>
          <tr><td>macOS</td><td><code>Chronoz.dmg</code></td><td>Une seule image disque pour tous les Mac, à puce Apple comme Intel : ouvrez-la et
            glissez l'application dans Applications. Elle signale les nouvelles versions, à installer à la main.</td></tr>
          <tr><td>Linux</td><td><code>Chronoz.AppImage</code></td><td>Un seul fichier (64 bits). Rendez-le exécutable — Propriétés ›
            Permissions, ou <code>chmod +x Chronoz.AppImage</code> —, puis lancez-le. Il se tient à jour tout seul.</td></tr>
        </tbody>
      </table>
      <p><b>Tant que l'application n'est pas signée</b>, le système s'en méfie au premier lancement :</p>
      <ul>
        <li><b>Windows</b> affiche « Windows a protégé votre ordinateur » : choisissez « Informations complémentaires », puis « Exécuter quand
          même ».</li>
        <li><b>macOS</b> refuse d'abord de l'ouvrir. Sur les versions récentes : Réglages Système › Confidentialité et sécurité, puis « Ouvrir
          quand même ». Sur les versions plus anciennes : clic droit sur l'application, « Ouvrir », puis confirmez.</li>
      </ul>
      <h3>Désinstaller</h3>
      <ul>
        <li><b>Windows</b> (installateur) : Paramètres › Applications › Chronoz › Désinstaller. <b>Version portable</b> : supprimez le
          fichier.</li>
        <li><b>macOS</b> : mettez l'application à la corbeille.</li>
        <li><b>Linux</b> : supprimez le fichier AppImage.</li>
      </ul>
      <p>Les événements restent dans leur dossier (Documents › « Chronoz », voir « Où sont les données »), et les réglages dans le
        dossier de réglages de l'application, jusqu'à ce que vous les supprimiez à la main.</p>` },
    { id: "first", part: "start", title: "Premier lancement : choisir l'événement", html: `
      <p>L'application s'ouvre sur l'accueil, qui offre quatre façons d'arriver à un événement :</p>
      <ul>
        <li><b>« Depuis Ozimut »</b> : la liste de vos événements sur ozimut.com. La première fois, « Se connecter à Ozimut » : une page
          d'Ozimut s'ouvre dans votre navigateur avec un code de huit caractères ; connectez-vous-y si besoin, vérifiez que c'est le code que
          montre l'application, puis « Accepter ». L'application reçoit alors la liste — les événements d'il y a deux semaines à dans un an,
          le plus proche choisi —, choisissez-en un puis « Ouvrir » : il s'ouvre avec son nom, sa date, son lieu et son club, et sa course
          se copie sur Ozimut dès qu'il y a Internet, comme dans l'onglet « Chrono ». L'application reste reliée à votre compte d'un lancement
          à l'autre ; « Se déconnecter » l'oublie. Il faut Internet pour cette liste, pas pour la suite.</li>
        <li><b>« Événements »</b> : ceux que cet ordinateur tient déjà. Un clic l'ouvre.</li>
        <li><b>« Nouvel événement »</b> : un nom, une date, les règles du pays — France, Canada ou règles de l'IOF —, puis « Créer ».</li>
        <li><b>« Sur le réseau »</b> : les événements des autres ordinateurs de l'arène, à rejoindre avec leur code (voir « Relier les
          ordinateurs de l'arène »).</li>
      </ul>
      <p>Depuis l'onglet « Chrono » d'un événement sur ozimut.com, le bouton <b>« Lancer Chronoz »</b> fait plus court : il ouvre
        l'application installée directement sur cet événement (voir « L'onglet d'Ozimut et l'application »).</p>
      <h3>L'écran d'un événement</h3>
      <ul>
        <li><b>En haut</b>, le nom de l'événement, l'état du matériel et des liaisons (lecteurs, imprimante, copie sur Ozimut, ordinateurs
          reliés) et l'heure.</li>
        <li><b>À gauche</b>, les neuf postes : Préparer, Accueil, Départ, Arrivée, Suivi, Speaker, Arbitre, Postes, Clôturer
          (<kbd>Alt</kbd>+<kbd>1</kbd> à <kbd>Alt</kbd>+<kbd>9</kbd>). Chacun a sa partie dans ce mode d'emploi.</li>
        <li><b>Sous la barre</b>, les boutons du poste ouvert. <b>En bas</b>, les compteurs : inscrits, en course, puces lues, classés, points
          à traiter.</li>
        <li>Une puce lue sur n'importe quel poste est gardée, jugée, annoncée par un bip (aigu : tout va bien ; grave : quelque chose manque)
          et, si vous l'avez demandé, imprimée.</li>
      </ul>
      <h3>Dans l'application</h3>
      <ul>
        <li><b>L'apparence</b> : l'accueil a un choix « Thème » — les cinq thèmes d'ozimut.com, Jour, Clairière, Forêt, Sous-bois et Nuit ;
          Jour pour le plein soleil, Nuit pour les courses de nuit — et un choix « Langue ». Par défaut, le thème suit le réglage clair ou
          sombre du système, et la langue celle de l'ordinateur ; les menus de la fenêtre suivent toujours la langue du système. Chaque
          appareil garde son propre choix.</li>
        <li><b>Un ordinateur portable</b> : les écrans sont faits pour la taille d'un portable. Les téléphones et les tablettes servent aux pages
          que l'application leur sert (départ, speaker, résultats, arbitre ; voir « Relier les ordinateurs de l'arène »).</li>
        <li><b>Le dossier des événements</b> est « Chronoz », dans vos Documents ; l'application le crée. Fichier › « Ouvrir le dossier
          des données » le montre.</li>
        <li><b>Un fichier d'événement</b> (.chronoz) s'ouvre par un double-clic (avec la version installée), ou par Fichier › « Ouvrir un
          fichier d'événement… » : ses opérations rejoignent cet événement, sans rien doubler, et l'événement s'ouvre.</li>
        <li><b>Une seule application à la fois</b> : la lancer une seconde fois ramène la fenêtre déjà ouverte.</li>
        <li><b>Le pare-feu</b> : au premier lancement, Windows demande s'il laisse Chronoz communiquer sur le réseau. Acceptez pour les
          réseaux privés : sinon les autres ordinateurs de l'arène ne le trouvent pas, et les téléphones ne l'ouvrent pas.</li>
        <li><b>Le menu</b> : Fichier (ouvrir un fichier, ouvrir le dossier, quitter), Édition, Affichage (recharger, zoom, plein écran), Aide ›
          « Documentation » (<kbd>F1</kbd>), « Rechercher les mises à jour… », « Garder Chronoz à jour » et « À propos de Chronoz », qui donne
          la version, l'adresse à ouvrir depuis les téléphones et les autres ordinateurs (avec la clé de l'application), le port des poinçons
          radio et le dossier des données.</li>
      </ul>` },
    { id: "prepare", part: "posts", title: "Préparer", html: `
      <p>Le poste « Préparer » mène l'événement de rien à prêt, en neuf étapes. Elles se font dans l'ordre que l'on veut ; une étape où quelque
        chose empêche de commencer est marquée.</p>
      <table>
        <thead><tr><th>Étape</th><th>Ce qu'on y fait</th></tr></thead>
        <tbody>
          <tr><td>Événement</td><td>Nom, date, lieu, club ; « Type de course » (Individuelle, Course au score, Relais) ; « Règles » (le pays) ;
            « Système de chronométrage » (SPORTident ou Emit) ; « Départs » : à l'heure de la liste de départ, au boîtier départ (départ libre)
            ou en masse ; « Premier départ » ; « Fermeture des circuits », après laquelle un coureur est hors délais. Un événement venu d'Ozimut
            arrive avec son nom, sa date, son lieu et son club.</td></tr>
          <tr><td>Circuits</td><td>Importez le fichier du traceur (IOF XML), ou « Nouveau circuit » : son nom, sa longueur, son dénivelé et ses
            postes dans l'ordre, les numéros des boîtiers séparés par des espaces (31 32 45 100).</td></tr>
          <tr><td>Catégories</td><td>« Nouvelle catégorie », « Une par circuit » ou « Catégories d'âge » (celles des règles choisies ; il reste à
            leur donner un circuit). Chacune a son circuit, et si l'on veut son premier départ, son intervalle, un temps maximal, un tarif ;
            « Catégorie non classée » pour une découverte.</td></tr>
          <tr><td>Inscrits</td><td>« Importer » un fichier, ou « Nouveau coureur » un par un. Le « Fichier fédéral » aide à inscrire vite et à
            retrouver les numéros de puce.</td></tr>
          <tr><td>Équipes</td><td>Seulement quand une catégorie se court en équipe : relais, binômes, patrouilles (voir « Les formats de
            course »).</td></tr>
          <tr><td>Départs</td><td>« Tirage » des heures, contrôle de la liste, impression des listes de départ, export IOF XML. Sans objet pour un
            départ au boîtier ou en masse.</td></tr>
          <tr><td>Matériel</td><td>Les lecteurs de puces, l'imprimante des tickets, et la « Répétition » (voir « Le matériel »).</td></tr>
          <tr><td>Liaisons</td><td>Le nom de l'opérateur, la copie sur Ozimut, le direct, les autres ordinateurs de l'arène et le code de
            l'événement, le fichier de l'événement (voir « Plusieurs postes »).</td></tr>
          <tr><td>Vérifier</td><td>Ce qui empêche de commencer, ce qui est seulement conseillé, avec « Y aller » vers l'étape en cause ; puis
            « Ouvrir le poste Arrivée ».</td></tr>
        </tbody>
      </table>
      <ul>
        <li><b>Importer</b> prend n'importe quel fichier et dit ce qu'il contient avant de l'ajouter : IOF XML 3.0 (inscrits, liste de départ,
          circuits, catégories, résultats), tableau CSV — le fichier de la fédération ou d'OE, reconnu à ses en-têtes en français, en anglais
          ou en allemand —, fichier de MeOS, fichier Chronoz (.chronoz). Ce qui existe déjà est complété, jamais doublé : un coureur est
          reconnu à sa licence, sinon à son nom et son club.</li>
        <li><b>Le fichier fédéral</b> (étape « Inscrits », « Charger le fichier ») est le fichier des licenciés de la fédération, gardé sur cet
          ordinateur : dans la fiche d'un coureur, tapez un nom ou un numéro de licence et le reste se remplit. « Compléter les puces » donne
          aux inscrits sans puce le numéro que ce fichier leur connaît.</li>
        <li><b>Le tirage</b> se fait par circuit (tous les coureurs d'un circuit mêlés) ou par catégorie, avec l'intervalle, l'« Écart entre
          coureurs d'un club », des « Places libres » pour les inscriptions tardives, et « Garder les heures déjà données ». L'étape signale
          les coureurs sans heure, les heures données deux fois sur un circuit et les coureurs d'un même club qui se suivent.</li>
        <li><b>La répétition</b> (« Matériel », « Lancer une répétition ») fait essayer tous les postes sans rien salir : elle travaille sur une
          copie de la course, avec « Lire une puce fictive », « Dix puces » et « Une puce inconnue » — certaines avec un poste manquant ou sans
          arrivée, pour s'exercer à les traiter. Rien n'est enregistré ni envoyé. Sans inscrits, elle crée une petite course inventée.
          « Quitter la répétition » revient à la vraie course.</li>
      </ul>` },
    { id: "desk", part: "posts", title: "Accueil", html: `
      <p>Le poste des inscriptions sur place, des puces et de la caisse.</p>
      <ul>
        <li><b>Trouver un coureur</b> par son nom, son club, sa licence, son dossard ou son numéro de puce. Une puce posée sur le lecteur ouvre
          la fiche de son porteur, ou une nouvelle inscription avec ce numéro.</li>
        <li><b>La fiche</b> tient l'inscription tardive (« Nouveau coureur »), le type d'inscription (licencié, titre de participation, licencié
          d'une autre fédération, sans licence, selon les règles), le « Tarif » et « Payé », la « Puce louée ».</li>
        <li><b>À côté</b> : les inscrits sans puce, « À encaisser », les « Puces louées dehors », les inscrits sans catégorie.</li>
        <li><b>Le ruban</b> imprime la liste « Par club » et ouvre les « Factures par club » (voir « Listes et comptes »).</li>
      </ul>
      <p>Sur un ordinateur sans lecteur, ou sur une tablette qui ouvre l'adresse d'un ordinateur de l'arène, l'accueil marche aussi : on tape
        alors le numéro de puce.</p>` },
    { id: "start", part: "posts", title: "Départ", html: `
      <ul>
        <li>L'heure, le prochain départ, et les coureurs <b>minute par minute</b> ; pour chacun, « Présent » (✓) ou absent (✕).</li>
        <li><b>« Marquer les absents »</b> marque ceux qui n'ont pas été pointés et dont l'heure est passée depuis cinq minutes — seulement si
          quelqu'un a été pointé.</li>
        <li>Le ruban imprime la liste <b>« Minute par minute »</b>, pour l'équipe du départ.</li>
        <li>Pour un relais, le <b>« Départ en masse des attardés »</b> se lance d'ici aussi (voir « Les formats de course »).</li>
      </ul>
      <p>Le départ convient bien à un téléphone ou une tablette : ouvrez l'adresse d'un ordinateur de l'arène avec <code>&amp;role=start</code>
        (voir « Relier les ordinateurs de l'arène »).</p>` },
    { id: "finish", part: "posts", title: "Arrivée", html: `
      <p>Là où se lisent les puces. Branchez le lecteur (Préparer › Matériel, ou le ruban), puis lisez.</p>
      <ul>
        <li><b>La dernière puce</b> s'affiche en grand — le coureur, son statut, son temps, sa place, son écart, les postes manquants — avec
          « Ticket », « Corriger la puce », « Fiche du coureur » et « Ce n'est pas lui ».</li>
        <li>Dessous, la liste <b>« À traiter »</b> et les <b>« Dernières puces lues »</b>.</li>
        <li><b>« Ticket automatique »</b> imprime le ticket dès la lecture.</li>
      </ul>
      <h3>La liste « À traiter »</h3>
      <p>Chronoz ne décide jamais à votre place : ce qui demande quelqu'un attend dans cette liste (un compteur rouge le signale sur le poste),
        chaque ligne avec son bouton.</p>
      <table>
        <thead><tr><th>La ligne dit</th><th>Ce que cela veut dire</th><th>Que faire</th></tr></thead>
        <tbody>
          <tr><td>Puce n : personne ne la porte</td><td>Une puce lue qu'aucun inscrit n'a déclarée.</td><td>« Attribuer » : chercher le coureur
            (Chronoz dit à quel circuit la puce correspond), « Nouveau coureur », ou « Mettre de côté ».</td></tr>
          <tr><td>Puce n : plusieurs coureurs la portent</td><td>Le même numéro est donné à plusieurs inscrits.</td><td>« Attribuer » au bon
            coureur.</td></tr>
          <tr><td>Pas de poinçon d'arrivée, ou de départ</td><td>Le coureur n'a pas poinçonné le boîtier, ou le boîtier n'a pas répondu.</td>
            <td>« Voir la puce » : donner l'heure à la main.</td></tr>
          <tr><td>Poste manquant (numéros)</td><td>Un poste du circuit n'est pas sur la puce : le coureur est PM.</td><td>« Voir la puce » pour
            ajouter le poinçon si le contrôle du poste le confirme ; « Vu » pour noter que c'est vérifié.</td></tr>
          <tr><td>Encore en course après la fermeture</td><td>Parti, jamais lu.</td><td>« Saisir l'arrivée » : une arrivée ou un statut à la
            main.</td></tr>
          <tr><td>n lectures de puce, la dernière compte</td><td>La puce a été lue plusieurs fois.</td><td>« Ouvrir la fiche » si ce n'est pas
            voulu.</td></tr>
          <tr><td>Poste : heure incohérente pour n coureurs</td><td>Le boîtier est peut-être mal réglé.</td><td>Voir le poste « Postes ».</td></tr>
          <tr><td>Puce louée à récupérer, somme à encaisser</td><td>Un rappel au passage du coureur.</td><td>« Rendue », « Payé ».</td></tr>
        </tbody>
      </table>
      <h3>Corriger</h3>
      <ul>
        <li><b>Corriger une puce</b> (« Contenu de la puce ») : retirer ou ajouter un poinçon, changer le départ ou l'arrivée, changer le
          coureur. Le contenu de la puce elle-même n'est jamais modifié : la correction le remplace, elle est notée au journal de l'arbitre, et
          « Revenir à la puce » l'annule.</li>
        <li><b>Saisir une arrivée</b> (ruban, « À la main ») : pour un coureur dont la puce est perdue ou illisible, son heure d'arrivée ou son
          temps de course, et son statut. Elle aussi est notée au journal.</li>
        <li><b>La fiche du coureur</b>, partie « Arbitrage » : un statut choisi à la main l'emporte sur ce que dit la puce, et une « Correction
          du temps » ajoute ou retire des secondes.</li>
      </ul>` },
    { id: "follow", part: "posts", title: "Suivi", html: `
      <ul>
        <li>Les résultats en cours <b>« Par catégorie »</b> ou <b>« Par circuit »</b>, et <b>« En forêt »</b> : les coureurs partis et pas
          encore revenus, du plus ancien départ au plus récent.</li>
        <li>Un clic sur un coureur montre ses postes, avec temps et places.</li>
        <li>Le ruban imprime les résultats, avec ou sans les temps intermédiaires, et <b>« Écran »</b> les ouvre en grands caractères pour un
          affichage. Vos propres listes, sous « Mes listes » (voir « Listes et comptes »).</li>
      </ul>` },
    { id: "speaker", part: "posts", title: "Speaker", html: `
      <ul>
        <li>Les <b>« Derniers arrivés »</b>, ceux qui sont <b>« En tête »</b>, et les <b>« Passages radio »</b> quand des postes radio
          envoient leurs poinçons (voir « Le matériel »).</li>
        <li><b>« Plein écran »</b> pour un écran d'affichage ; Échap ou « Quitter le plein écran », en haut à droite, pour revenir.</li>
      </ul>
      <p>Un téléphone ou une tablette du speaker ouvre l'adresse d'un ordinateur de l'arène avec <code>&amp;role=speaker</code>.</p>` },
    { id: "referee", part: "posts", title: "Arbitre", html: `
      <ul>
        <li>Le <b>« Journal des modifications »</b> : tout ce qui a été changé à la main depuis la lecture des puces, par qui, à quelle heure,
          sur quel poste. Le « Nom de l'opérateur » de chaque poste (Préparer › Liaisons) y est noté.</li>
        <li>Les <b>« Réclamations et décisions »</b>, et <b>« Disqualifier »</b> avec son motif.</li>
        <li><b>« Exporter le journal »</b> pour le rapport de l'arbitre.</li>
      </ul>` },
    { id: "units", part: "posts", title: "Postes", html: `
      <ul>
        <li>Chaque boîtier d'après les puces lues : combien l'ont poinçonné, combien auraient dû et ne l'ont pas, son état (« jamais poinçonné :
          en panne ? », « heure incohérente », « souvent manquant »).</li>
        <li><b>« Ajouter un poste »</b>, et pour chacun ses points (course au score), les <b>« Autres numéros acceptés »</b> (un boîtier de
          remplacement) et <b>« Poste radio »</b>.</li>
        <li><b>« Passage à la main »</b> note le passage d'un coureur qu'un contrôleur annonce au téléphone.</li>
      </ul>` },
    { id: "close", part: "posts", title: "Clôturer", html: `
      <ul>
        <li><b>« Où en est la course »</b> : les coureurs encore en course, les inscrits pas partis (« Marquer absents ceux qui ne sont pas
          partis »), les puces lues attribuées à personne, les puces louées pas rendues, ce qui reste à encaisser.</li>
        <li><b>« Avant l'envoi à la fédération »</b> : ce qui manquerait au fichier — coureurs sans licence, sans club ou sans catégorie,
          numéros de licence d'une forme inattendue, catégories sans circuit.</li>
        <li><b>Les fichiers de résultats</b> : le fichier de la fédération — en France « Fichier FFCO », un CSV au format d'OE 2003, les
          résultats par circuit, celui que la fédération reçoit pour son classement ; « IOF XML » 3.0, avec les temps intermédiaires (WinSplits,
          Livelox, autres logiciels) ; « MeOS », l'événement à rouvrir dans MeOS ; « Page web », les résultats et les temps intermédiaires en
          une page à mettre en ligne.</li>
        <li><b>« Publier sur Ozimut »</b> envoie les résultats à Arena › Résultats, comme fichier de l'organisateur : depuis l'onglet « Chrono »
          (il faut être connecté), pour un événement rattaché à une compétition du calendrier. Ils remplacent ceux que vous y aviez déposés.</li>
        <li><b>« Retenir les puces »</b> note sur cet ordinateur la puce de chaque licencié, pour les prochaines courses.
          <b>« Enregistrer le fichier »</b> garde toute la course dans un fichier .chronoz, à archiver.</li>
        <li>Les <b>« Factures par club »</b> s'ouvrent ici aussi (voir « Listes et comptes »).</li>
        <li><b>Un relais</b> ne se publie pas encore dans « Résultats », et ses fichiers contiennent les résultats relais par relais : il n'y a
          pas encore de fichier de résultats par équipe. Le classement des équipes est à l'écran et sur les listes imprimées.</li>
      </ul>` },
    { id: "formats", part: "more", title: "Les formats de course", html: `
      <ul>
        <li><b>Individuelle</b> : le cas simple, une catégorie, un circuit. Une catégorie peut avoir des « Variantes » (leurs noms séparés par
          « / ») : la variante courue est reconnue à la lecture de la puce.</li>
        <li><b>Course au score</b> : le type « Course au score », un circuit coché « Circuit au score » (les postes se prennent dans n'importe
          quel ordre), le « Temps limite » et la « Pénalité par minute entamée » dans « Événement », les points de chaque poste dans « Postes »
          (vide : un point).</li>
        <li><b>Relais</b> : le type « Relais » ; dans chaque catégorie, les « Circuits des relayeurs » — un relayeur par « ; », ses variantes
          séparées par « / » (A1/A2; B; C1/C2). L'étape « Équipes » crée les équipes (« Nouvelle équipe » : son nom, son club, sa catégorie,
          son dossard, le coureur de chaque relais ; tapez un nom, les inscrits sans équipe sont proposés) ou les importe ; « Numéroter » donne
          les dossards, catégorie après catégorie (« Premier dossard », « Bloc par catégorie » : 100 pour 1, 101, 201…). <b>« Départ en masse
          des attardés »</b> (étape « Équipes » et poste Départ) : à l'heure choisie, à partir du relais indiqué, les relayeurs dont le
          coéquipier n'est pas arrivé partent ensemble ; leur temps court depuis cette heure, et leur équipe est classée après celles qui n'ont
          pas été relancées. « Annuler le départ en masse » y revient.</li>
        <li><b>Binômes et patrouilles</b> : dans la catégorie, « Équipes de » (2 pour des binômes) et « Coureurs comptés » — le temps de
          l'équipe est celui de ce coureur-là à l'arrivée ; vide, tous comptent et le temps est celui du dernier.</li>
        <li><b>Sprint à élimination</b> (étape « Départs », « Manches à élimination ») : à partir du classement d'une qualification, Chronoz
          répartit les coureurs en manches « en serpentin », pour des manches de force égale ; chaque manche est une catégorie à part, partie en
          masse (« Nombre de manches », « Coureurs par manche », « Départ de la première manche », « Minutes entre deux manches »). Le tour
          suivant prend les « Qualifiés par manche » et, si l'on veut, des « Repêchés au temps », les plus rapides des non-qualifiés. Chacun
          garde sa puce : sa prochaine lecture va à sa manche. Un tour où des puces ont été lues ne se refait plus. Le « Tableau des manches »
          imprime chaque tour puis le classement final.</li>
        <li><b>Plusieurs jours</b> (étape « Départs », et poste Clôturer) : ajoutez les étapes déjà courues, depuis un fichier de résultats (IOF
          XML, OE, MeOS ou Chronoz) ou depuis un autre événement de cet ordinateur. Le classement général additionne les temps, ou compte des
          points (1000 au vainqueur de chaque étape), sur toutes les étapes ou les meilleures seulement (« Étapes comptées »). Les coureurs sont
          reconnus par leur licence, sinon par leur nom et leur club. <b>« Départ en chasse »</b>, pour le dernier jour : le premier du général
          au temps part à l'heure donnée, les autres avec leur retard ; au-delà du « Retard maximal », et pour ceux à qui il manque une étape,
          départ à la suite à intervalle fixe.</li>
      </ul>` },
    { id: "lists", part: "more", title: "Listes et comptes", html: `
      <ul>
        <li><b>Les listes prêtes</b> : la liste de départ par catégorie, par circuit, minute par minute (pour l'équipe du départ) et par club ;
          les résultats, avec ou sans temps intermédiaires ; le ticket de chaque coureur.</li>
        <li><b>« Composer une liste »</b> (étape « Départs », groupe « Imprimer ») : vos propres listes de résultats, de départ ou d'inscrits —
          le regroupement (catégorie, circuit, club), les colonnes et leur ordre, le tri, les catégories et les statuts retenus, seulement les
          premiers de chaque groupe (3 pour les podiums), les temps intermédiaires, une page par groupe, la taille du texte, l'orientation, des
          lignes au-dessus et au-dessous. L'aperçu montre la liste telle qu'elle s'imprimera ; elle s'imprime, s'exporte en « Fichier CSV » ou
          s'ouvre sur un « Écran ». Enregistrée (<kbd>Ctrl</kbd>+<kbd>S</kbd>), elle est gardée avec l'événement et paraît sous « Mes listes »
          dans les postes Suivi et Clôturer.</li>
        <li><b>« Factures par club »</b> (postes Accueil et Clôturer) : ce que chaque club doit, droits d'inscription et puces louées. On règle
          le « Prix d'une puce louée », le titre, un « Préfixe de numérotation », l'en-tête de l'organisateur et le pied de page (coordonnées
          bancaires, délai) ; on marque un club payé ; on imprime un club, toutes les factures, ou seulement les clubs qui doivent quelque
          chose ; deux exports CSV, récapitulatif et détail.</li>
      </ul>` },
    { id: "kit", part: "more", title: "Le matériel", html: `
      <h3>Les lecteurs de puces</h3>
      <ul>
        <li><b>SPORTident</b> : branchez la station maîtresse en USB, puis Préparer › Matériel › « SPORTident » (ou le ruban du poste Arrivée).
          Dans un navigateur, il faut Chrome ou Edge sur un ordinateur — pas Firefox ni Safari, pas un téléphone — ; le navigateur demande de
          choisir son port et s'en souvient. L'application choisit le port elle-même : s'il n'y a qu'un port série, c'est lui ; s'il y en a
          plusieurs, celui de la station SPORTident ; s'il en reste plusieurs, elle demande « Lequel est celui du lecteur ? ». Les puces SI5 à
          SI11, SIAC et pCard sont prévues.</li>
        <li><b>« Mettre à l'heure »</b> règle le lecteur sur l'heure de l'ordinateur : vérifiez d'abord l'heure de l'ordinateur.</li>
        <li><b>Emit</b> : choisissez Emit comme « Système de chronométrage », puis « Emit » pour un lecteur 250 ou un MTR4. D'un eScan ou d'un
          eScan2 (« Emit eScan »), Chronoz ne reçoit que son état et les passages d'emiTag, pas le contenu des puces : Emit n'en publie pas le
          format. Une course aux puces Emit ne se lit donc pas avec un eScan ; il faut un 250 ou un MTR4. Les autres boîtiers d'Emit (ECU, ETS)
          ne sont pas pris en charge.</li>
      </ul>
      <h3>L'imprimante des tickets</h3>
      <ul>
        <li>Préparer › Matériel › « Imprimante des tickets », « Imprimer sur » : une imprimante à tickets sur port série, USB ou Bluetooth (les
          modèles courants, Epson et compatibles, reçoivent le ticket directement : choisissez son port et sa vitesse) ; l'imprimante du système,
          avec sa fenêtre d'impression ; et, dans l'application, <b>« L'imprimante choisie, sans fenêtre (application) »</b>.</li>
        <li>Sans fenêtre, « Imprimante » liste les imprimantes installées sur l'ordinateur ; celle par défaut porte une étoile. L'imprimante à
          tickets doit donc d'abord être installée dans le système, avec son pilote.</li>
        <li>« Papier » : 58 mm ou 80 mm. « Ticket d'essai » vérifie le tout. « Imprimer le ticket dès qu'une puce est lue » (ou « Ticket
          automatique », au poste Arrivée) imprime sans rien demander.</li>
        <li>Les listes (résultats, listes de départ, factures) passent par la fenêtre d'impression du système. Les fichiers exportés demandent où
          les enregistrer : le dossier des événements la première fois, ensuite le dernier dossier utilisé.</li>
      </ul>
      <h3>Les poinçons radio</h3>
      <ul>
        <li>Cochez « Poste radio » sur le boîtier, au poste « Postes ». Les passages arrivent par l'application, qui écoute les relais radio, ou
          se notent par « Passage à la main » ; le Speaker les affiche (« Passages radio »).</li>
        <li>L'application écoute sur le <b>port TCP 10000</b> les poinçons que des relais radio envoient par le protocole SIRAP. Réglez le relais,
          ou son logiciel, pour qu'il envoie à l'adresse de cet ordinateur, port 10000.</li>
        <li>Les poinçons vont à l'<b>événement ouvert en dernier</b> dans l'application. Un même poinçon relayé deux fois ne compte qu'une fois.
          Une puce entière envoyée par un relais est prise comme une puce lue.</li>
        <li>Si le port 10000 est pris par un autre logiciel de chronométrage, l'application démarre sans la radio, et « À propos » le dit. Fermez
          l'autre logiciel et relancez l'application.</li>
      </ul>` },
    { id: "links", part: "more", title: "Plusieurs postes", html: `
      <p>Un poste seul, sans Internet, garde tout lui-même. Dès qu'il y en a plusieurs, ou pour ne pas dépendre d'un seul ordinateur, l'étape
        Préparer › Liaisons offre trois moyens, que l'on peut cumuler ; « Vérifier » prévient tant que la course n'est gardée que sur cet
        ordinateur.</p>
      <ul>
        <li><b>La copie sur Ozimut</b> : dès qu'il y a Internet, chaque opération est copiée sur Ozimut ; un autre ordinateur ouvrant le même
          événement reprend la course, et rien n'est perdu si celui-ci tombe en panne. Elle est en place pour un événement ouvert dans l'onglet
          « Chrono », depuis « Depuis Ozimut » ou par « Lancer Chronoz ». Dans l'onglet, « Donner l'accès aux autres postes » crée une clé qui
          voyage avec la course : les postes sans compte (un téléphone, une application ouverte autrement) échangent alors eux aussi avec
          Ozimut, sans rien saisir.</li>
        <li><b>Les autres ordinateurs de l'arène</b> : l'application les relie entre eux sans Internet, avec le « Code de l'événement » affiché
          ici (voir « Relier les ordinateurs de l'arène »).</li>
        <li><b>Le fichier de l'événement</b> : « Enregistrer le fichier » met toute la course dans un fichier .chronoz, à porter sur une clé ;
          « Reprendre un fichier » l'ajoute à la course ouverte, sans rien doubler. Dans Chrome ou Edge, « Tenir un journal dans un dossier »
          écrit aussi chaque opération dans un dossier de l'ordinateur (l'application le fait toujours).</li>
      </ul>
      <p><b>Le direct</b> se règle ici aussi : « Diffuser les résultats en direct sur Ozimut » — les résultats paraissent dans Arena › En direct,
        mis à jour toutes les vingt secondes environ. Le <b>« Nom de l'opérateur »</b> est noté avec chaque modification, pour le journal de
        l'arbitre.</p>` },
    { id: "rules", part: "more", title: "Les règles par pays, et les limites", html: `
      <p>Les « Règles » de l'événement fixent les catégories d'âge, les usages du tirage, les types d'inscription (licencié, titre de
        participation, licencié d'une autre fédération, sans licence) et le fichier de la fédération.</p>
      <table>
        <thead><tr><th>Règles</th><th>Catégories d'âge</th><th>Tirage</th><th>Résultats et fichier</th></tr></thead>
        <tbody>
          <tr><td>France (FFCO)</td><td>H et D</td><td>Par circuit, jamais deux coureurs d'un club à la suite</td><td>Par circuit ; « Fichier FFCO »</td></tr>
          <tr><td>Canada (Orienteering Canada)</td><td>M et F</td><td>Par catégorie, sans règle de club</td><td>Par catégorie</td></tr>
          <tr><td>Règles de l'IOF (autres pays)</td><td>M et W</td><td>Par catégorie, jamais deux coureurs d'un club à la suite</td><td>Par catégorie</td></tr>
        </tbody>
      </table>
      <p>Ces usages ne sont que des valeurs proposées : le tirage et le Suivi laissent choisir par circuit ou par catégorie.</p>
      <p><b>Ce que Chronoz ne fait pas encore, ou n'a pas encore prouvé</b> :</p>
      <ul>
        <li>aucun essai sur du vrai matériel (stations SPORTident ou Emit, imprimante à tickets) ni avec un vrai MeOS ;</li>
        <li>le contenu des puces Emit lues par un eScan ou un eScan2 ;</li>
        <li>un fichier de résultats par équipe pour les relais, et la publication d'un relais dans « Résultats » ;</li>
        <li>l'onglet « Chrono » et la liste « Depuis Ozimut » pour d'autres que les administrateurs d'Ozimut.</li>
      </ul>` },
    { id: "hub", part: "app", title: "Relier les ordinateurs de l'arène", html: `
      <p>Tous les ordinateurs où l'application tourne sont égaux : pas de maître, pas d'ordinateur central à choisir. Chacun garde sa copie
        complète de la course et son propre journal. Il leur suffit d'être sur le même réseau local — une borne Wi-Fi ou un simple routeur,
        sans Internet.</p>
      <h3>Comment ils se trouvent</h3>
      <p>Toutes les quelques secondes, chaque application annonce sur le réseau local qui elle est, sa version et quels événements elle tient
        (leur nom et leur date, jamais leur code). Deux applications qui tiennent le même événement se relient d'elles-mêmes et se tiennent à
        jour l'une l'autre. Les liaisons passent par n'importe lequel des ordinateurs : il suffit que chacun en joigne au moins un autre. Un
        ordinateur qui s'en va ou redémarre rattrape de lui-même, à son retour, ce qui s'est fait sans lui.</p>
      <h3>Le code de l'événement</h3>
      <p>Chaque événement a un code de six caractères, des lettres et des chiffres qui ne se confondent pas (jamais de O, de 0, de I, de L ni
        de 1). Il s'affiche en grand dans Préparer › Liaisons, carte « Les autres ordinateurs de l'arène », sous « Code de l'événement ». Il est
        créé tout seul avec l'événement. Il protège l'événement : un autre ordinateur doit le connaître pour s'y relier, et il n'est jamais
        annoncé sur le réseau — une application prouve qu'elle le connaît sans le dire.</p>
      <h3>Rejoindre l'événement depuis un autre ordinateur</h3>
      <ol>
        <li>Installez l'application sur cet ordinateur et ouvrez-la.</li>
        <li>Son accueil a une carte « Sur le réseau » : les événements des autres ordinateurs de l'arène, chacun avec l'ordinateur qui le tient
          (« sur PC-Arrivée »). Cliquez sur l'événement.</li>
        <li>Tapez son code, en majuscules ou en minuscules, puis « Rejoindre ». L'événement s'ouvre et se remplit en quelques instants. Un code
          faux est refusé : « Ce n'est pas le code de cet événement. »</li>
      </ol>
      <p>Le code n'est demandé qu'une fois : ensuite, cet ordinateur se relie tout seul, à chaque lancement, sur n'importe quel réseau. Avec
        Internet, chaque ordinateur peut aussi ouvrir l'événement par « Depuis Ozimut » : il le rejoint alors par la copie sur Ozimut.</p>
      <p>Dans Préparer › Liaisons, la carte « Les autres ordinateurs de l'arène » donne le code, les ordinateurs reliés (« 2 autres ordinateurs
        reliés : PC-Arrivée, PC-Accueil », ou « Aucun autre ordinateur ne partage encore cet événement… ») et les autres applications vues sur
        le réseau. La barre du haut le résume : « 1 autre ordinateur relié », « Aucun autre ordinateur ».</p>
      <h3>La même version partout</h3>
      <p>Les ordinateurs d'une même équipe doivent faire tourner la même version de l'application. Quand des ordinateurs reliés, ou vus sur le
        réseau, ont une autre version, Préparer › Liaisons le dit (« Versions différentes : … (cet ordinateur : …). Mettez tous les
        ordinateurs à jour avant la course. ») et la pastille des liaisons, dans la barre du haut, passe à l'orange. Ne chronométrez pas une
        course avec des versions mélangées : mettez les ordinateurs à jour avant (voir « Mettre à jour »).</p>
      <h3>Un ordinateur n'apparaît pas ?</h3>
      <p>Certains réseaux (Wi-Fi public, réseau d'école) empêchent les ordinateurs de se trouver. Dans Préparer › Liaisons, ouvrez « Un
        ordinateur n'apparaît pas ? », donnez l'adresse et la clé de l'application de l'autre ordinateur, puis « Se relier ». Son menu Aide ›
        « À propos de Chronoz » donne une adresse de la forme <code>http://192.168.1.20:8377/?k=…</code> : l'adresse est
        <code>192.168.1.20:8377</code>, la clé ce qui suit <code>?k=</code>. Cette liaison est gardée elle aussi d'un lancement à l'autre.</p>
      <h3>Téléphones et écrans : un poste, un rôle</h3>
      <p>Un téléphone, une tablette ou un écran n'a rien à installer : son navigateur ouvre l'adresse de n'importe quel ordinateur où
        l'application tourne. Préparer › Liaisons la donne (« Téléphones et écrans sans l'application (speaker, résultats, arbitre) : ouvrez
        <code>http://192.168.1.20:8377/?k=…</code> »), Aide › « À propos de Chronoz » aussi. Ce qui suit <code>?k=</code> est la <b>clé</b> de
        cette application ; sans elle, la page la demande. Choisissez l'événement dans la liste : ce poste voit la course en quelques instants et
        y écrit comme les autres. Un poste qui perd le réseau continue seul et se relie de lui-même au retour ; rien n'est perdu.</p>
      <p>Ajoutez <code>&amp;role=</code> à l'adresse pour qu'un poste ne montre que ce qui le concerne, par exemple
        <code>http://192.168.1.20:8377/?k=…&amp;role=start</code> :</p>
      <table>
        <thead><tr><th>Rôle</th><th>Postes montrés</th></tr></thead>
        <tbody>
          <tr><td><code>desk</code></td><td>Accueil</td></tr>
          <tr><td><code>start</code></td><td>Départ</td></tr>
          <tr><td><code>finish</code></td><td>Arrivée et Suivi</td></tr>
          <tr><td><code>speaker</code></td><td>Speaker et Suivi</td></tr>
          <tr><td><code>referee</code></td><td>Arbitre et Suivi</td></tr>
          <tr><td>(sans rôle)</td><td>Tous les postes</td></tr>
        </tbody>
      </table>
      <p>Une fois l'événement ouvert, l'adresse du navigateur le nomme (<code>&amp;ev=…</code>) : gardez-la en favori, elle rouvre directement
        cet événement, dans ce rôle.</p>
      <p><b>Les lecteurs de puces et les imprimantes à tickets.</b> Un navigateur ne laisse une page parler à un lecteur de puces, ou à une
        imprimante à tickets sur port série, que si elle vient d'un site sécurisé ou de l'ordinateur lui-même. Une page ouverte à l'adresse d'un
        autre ordinateur ne lit donc pas de puces : elle convient au départ, au suivi, au speaker, à l'arbitre, à l'accueil sans lecteur.
        <b>Chaque ordinateur qui lit des puces ou imprime des tickets a l'application</b>, reliée aux autres comme plus haut.</p>
      <h3>Ce que nous conseillons</h3>
      <ul>
        <li><b>Un jour ou deux avant la course</b>, chez vous, avec Internet : ouvrez l'application sur chacun des ordinateurs, pour qu'ils
          aient tous la même version, et ouvrez-y l'événement par « Depuis Ozimut ».</li>
        <li><b>Sans Internet à l'arène</b> : installez l'application sur chaque ordinateur qui lit des puces ou imprime des tickets ; créez (ou
          importez) l'événement sur l'un d'eux ; sur chacun des autres, accueil › « Sur le réseau » › l'événement › son code. Les téléphones et
          les écrans ouvrent l'adresse donnée dans Préparer › Liaisons.</li>
        <li><b>Avec Internet</b> : l'onglet « Chrono » d'Ozimut partout, ou l'application, qui ajoute l'impression silencieuse des tickets —
          tout droit sur l'imprimante choisie, sans fenêtre d'impression — et une copie de la course sur le disque de l'ordinateur.</li>
      </ul>
      <p><b>Pas encore essayé sur une vraie arène.</b> Les liaisons n'ont été essayées qu'entre plusieurs applications d'un même ordinateur,
        jamais encore entre de vrais ordinateurs portables sur le réseau d'une arène. Certains réseaux bloquent les annonces : c'est alors à
        « Un ordinateur n'apparaît pas ? » de servir.</p>` },
    { id: "tab", part: "app", title: "L'onglet d'Ozimut et l'application", html: `
      <p>L'onglet « Chrono » d'un événement sur ozimut.com sert à préparer chez soi, et à chronométrer dans une arène qui a Internet : les
        postes ouverts dans l'onglet se tiennent à jour par la copie sur Ozimut.</p>
      <h3>« Lancer Chronoz »</h3>
      <p>Sur un ordinateur où l'application est installée (avec <code>Chronoz-Setup.exe</code> sous Windows, sur un Mac, ou l'AppImage sous
        Linux une fois lancée une première fois), le bouton « Lancer Chronoz » de l'onglet ouvre l'application <b>directement sur cet
        événement</b> : son nom, sa date, son lieu et son club, et la clé de sa copie sur Ozimut. L'application rattrape d'abord ce que l'onglet
        a déjà préparé, puis tout reste à jour dans les deux sens. Le navigateur peut demander s'il ouvre « Chronoz » : acceptez, et cochez
        de toujours le permettre pour ozimut.com. Si rien ne s'ouvre, l'onglet le dit : installez l'application, ou mettez-la à jour (version
        0.4 ou plus récente). La version portable de Windows n'est pas ouverte par ce bouton : utilisez « Depuis Ozimut » sur son accueil.</p>
      <h3>Relier l'onglet à l'application qui tourne</h3>
      <p>Sur un ordinateur où l'application tourne, l'onglet peut aussi se relier à elle : Préparer › Liaisons › « Chercher l'application sur
        cet ordinateur » (Chrome ou Edge). La barre du haut affiche alors « Application », puis le nombre d'autres ordinateurs reliés. Dès lors,
        l'événement de l'onglet est aussi dans l'application, avec son journal dans le dossier, et les autres ordinateurs de l'arène peuvent le
        rejoindre avec son code.</p>
      <p><b>L'onglet ne se relie qu'à l'application de son propre ordinateur</b>, jamais à celle d'un autre : une page sécurisée (https) n'a
        pas le droit de parler à une page locale non sécurisée (http). Si l'onglet répond « L'application Chronoz n'a pas été trouvée sur cet
        ordinateur. » : vérifiez qu'elle est lancée, et, si le navigateur demande l'autorisation d'accéder aux appareils du réseau local,
        accordez-la.</p>` },
    { id: "data", part: "app", title: "Où sont les données", html: `
      <ul>
        <li><b>Les événements</b> : dans Documents › « Chronoz », un journal par événement, <code>&lt;événement&gt;.chronoz.jsonl</code>. Chaque
          opération y est ajoutée et écrite sur le disque à l'instant où elle a lieu ; le fichier n'est jamais réécrit. Il est relu à la
          réouverture de l'événement (une dernière ligne coupée par une panne de courant est ignorée). Chaque ordinateur de l'arène a le sien,
          complet.</li>
        <li><b>Le fichier <code>hub.json</code></b>, à côté, retient l'identité de cet ordinateur sur le réseau, le dernier événement ouvert, les
          codes d'événement tapés pour rejoindre un événement et les adresses ajoutées à la main (« Un ordinateur n'apparaît pas ? »).</li>
        <li><b>Sauvegarder</b>, c'est copier ce dossier. Un journal s'ouvre sur un autre ordinateur par Fichier › « Ouvrir un fichier
          d'événement… ».</li>
        <li><b>Les réglages</b> : <code>settings.json</code>, dans le dossier de réglages de l'application — <code>%APPDATA%\\Chronoz</code> sous
          Windows, <code>~/Library/Application Support/Chronoz</code> sous macOS, <code>~/.config/Chronoz</code> sous Linux : la clé de
          l'application (celle que demandent les téléphones et les liaisons ajoutées à la main), le dernier dossier d'enregistrement, le choix
          « Garder Chronoz à jour » si vous l'avez décoché, et, une fois l'application reliée à Ozimut, la clé de cet ordinateur sur votre
          compte et votre nom. Une ligne <code>"folder"</code>, ajoutée à la main, application fermée, place les événements dans un autre
          dossier.</li>
        <li>Le journal contient des noms, des clubs, des numéros de licence et de puce, et le code de l'événement : gardez ce dossier comme vous
          gardez vos fichiers de résultats.</li>
      </ul>
      <h3>Ce qui sort de l'ordinateur</h3>
      <p>Tout reste sur l'ordinateur, et sur les ordinateurs de l'arène que vous reliez. Sur le réseau local, l'application annonce le nom de
        l'ordinateur, sa version, et le nom et la date de ses événements ; elle n'échange une course qu'avec les ordinateurs qui en connaissent
        le code, ou sa clé. Sur Internet, elle ne fait que deux choses : demander à GitHub s'il existe une nouvelle version (voir « Mettre à
        jour » ; rien n'est envoyé sur l'ordinateur, sur vous ni sur vos événements), et ce que vous lui demandez avec ozimut.com — la liste de
        vos événements une fois l'application reliée à votre compte, et la copie d'un événement ouvert depuis Ozimut (« Depuis Ozimut »,
        « Lancer Chronoz » ou « Donner l'accès aux autres postes »). « Se déconnecter », sur l'accueil, retire la clé de cet ordinateur de
        votre compte.</p>` },
    { id: "update", part: "app", title: "Mettre à jour", html: `
      <p>Au lancement, puis toutes les six heures, l'application demande à GitHub s'il existe une version plus récente. Rien n'est envoyé sur
        l'ordinateur, sur vous ni sur vos événements ; sans Internet, il ne se passe rien. La suite dépend de la façon dont l'application a été
        installée :</p>
      <ul>
        <li><b>Windows, installée avec <code>Chronoz-Setup.exe</code>, et Linux (AppImage)</b> : la nouvelle version se télécharge en
          arrière-plan. Dès qu'elle est téléchargée, une fenêtre propose <b>« Redémarrer maintenant »</b> pour l'installer tout de suite, ou
          « Plus tard » : elle s'installe alors <b>à la fermeture de l'application</b>, et d'ici là la pastille « Mise à jour x prête » de la barre
          du haut d'un événement et Aide › « Redémarrer et installer la version x » la proposent encore. Redémarrer tout de suite n'est jamais
          imposé ; ne le faites pas pendant la lecture des puces, car l'application se ferme une minute.</li>
        <li><b>macOS et la version portable de Windows</b> : l'application dit seulement qu'une nouvelle version existe — une fois par une fenêtre qui propose la page de téléchargement, puis la pastille « Version x
          disponible », et Aide › « Télécharger la version x… », qui ouvre la page de téléchargement. Téléchargez-la et installez-la à la main,
          comme la première fois (voir « Télécharger, installer, désinstaller »).</li>
        <li>Aide › « Rechercher les mises à jour… » vérifie tout de suite et donne la réponse. Aide › « Garder Chronoz à jour » (coché par défaut)
          arrête ou reprend les vérifications.</li>
        <li><b>La version</b> en cours est dans Aide › « À propos de Chronoz ». Les événements et les réglages sont conservés d'une version à
          l'autre.</li>
        <li>Un fichier d'événement venu d'une version plus récente est refusé avec un message : mettez l'application à jour pour l'ouvrir.</li>
      </ul>
      <h3>Avant une course</h3>
      <p>Un jour ou deux avant, ouvrez l'application chez vous, avec Internet, <b>sur chacun des ordinateurs</b>, et laissez-la se mettre à jour :
        ils auront tous la même version. À l'arène, sans Internet, les ordinateurs reliés sur un événement disent quand leurs versions diffèrent
        (Préparer › Liaisons, et la pastille des liaisons passe à l'orange) : une équipe ne doit pas chronométrer une course avec des versions
        mélangées.</p>
      <p>L'application n'est pas encore signée : une version téléchargée à la main déclenche les mêmes avertissements de Windows ou de macOS que
        la première fois (voir « Télécharger, installer, désinstaller »).</p>` },
    { id: "trouble", part: "app", title: "En cas de problème", html: `
      <table>
        <thead><tr><th>Ce qui se passe</th><th>Que faire</th></tr></thead>
        <tbody>
          <tr><td>« Lancer Chronoz » n'ouvre rien.</td><td>L'application n'est pas installée sur cet ordinateur, ou elle est plus ancienne que la
            version 0.4, ou c'est la version portable : installez <code>Chronoz-Setup.exe</code> (ou mettez-la à jour), lancez-la une fois, puis
            recommencez. Sinon, ouvrez l'événement par « Depuis Ozimut ».</td></tr>
          <tr><td>« Depuis Ozimut » : « Ozimut ne répond pas ».</td><td>L'ordinateur n'a pas Internet, ou ozimut.com ne répond pas. Le reste de
            l'application marche sans : créez ou ouvrez l'événement à la main.</td></tr>
          <tr><td>« Depuis Ozimut » : la connexion n'a pas été acceptée à temps.</td><td>Le code ne vaut que dix minutes : « Se connecter à
            Ozimut » à nouveau, et acceptez sur la page qui s'ouvre, connecté au bon compte.</td></tr>
          <tr><td>« Chronoz ne peut pas démarrer » : les ports 8377 à 8387 sont tous pris.</td><td>L'application prend le port 8377 ou, s'il est
            pris, le premier libre jusqu'à 8387. Fermez le logiciel qui les occupe. Si le port n'est pas 8377, l'adresse à donner aux téléphones
            change : Préparer › Liaisons et « À propos » donnent la bonne.</td></tr>
          <tr><td>« Le dossier des données ne peut pas être utilisé ».</td><td>Le dossier « Chronoz » des Documents n'est pas accessible en
            écriture (dossier protégé ou en cours de synchronisation) : libérez-le, ou indiquez un autre dossier dans
            <code>settings.json</code>.</td></tr>
          <tr><td>Un autre ordinateur n'apparaît pas dans « Sur le réseau », la barre dit « Aucun autre ordinateur », ou « L'autre ordinateur ne
            répond pas. »</td><td>Vérifiez qu'il est allumé, que l'application y est lancée et qu'il est sur le même réseau. Au premier lancement,
            Windows demande une fois d'autoriser Chronoz sur les réseaux privés : acceptez (sinon, autorisez-le dans le pare-feu de Windows).
            Certains Wi-Fi isolent les appareils les uns des autres ou bloquent les annonces : passez alors par « Un ordinateur n'apparaît
            pas ? ». Entre les ordinateurs doivent passer le port UDP 8379 (les annonces) et le port TCP 8377 (les liaisons et les pages).</td></tr>
          <tr><td>« Ce n'est pas le code de cet événement. »</td><td>Retapez le code affiché sur l'autre ordinateur, dans Préparer › Liaisons. Il ne
            contient jamais de O, de 0, de I, de L ni de 1.</td></tr>
          <tr><td>« Versions différentes : … », ou la pastille des liaisons est orange.</td><td>Les ordinateurs reliés n'ont pas la même version.
            Mettez-les tous à jour avec Internet avant la course (voir « Mettre à jour ») ; sans Internet à l'arène, installez sur chacun le même
            fichier, téléchargé à l'avance.</td></tr>
          <tr><td>Aide › « Rechercher les mises à jour… » répond « Le serveur des mises à jour ne répond pas. »</td><td>L'ordinateur n'a pas
            Internet, ou GitHub ne répond pas. Rien ne presse : l'application vérifie à nouveau au lancement et toutes les six heures.</td></tr>
          <tr><td>Un téléphone n'ouvre pas l'adresse.</td><td>Vérifiez qu'il est sur le même réseau que l'ordinateur, que le pare-feu de celui-ci
            laisse passer « Chronoz », que le Wi-Fi n'isole pas les appareils entre eux, et que l'adresse est celle de Préparer › Liaisons ou
            d'« À propos ».</td></tr>
          <tr><td>La page demande une clé.</td><td>Tapez ce qui suit <code>?k=</code> dans l'adresse donnée par Préparer › Liaisons ou « À
            propos ».</td></tr>
          <tr><td>Windows ou l'antivirus bloque l'application.</td><td>Elle n'est pas encore signée : voir « Télécharger, installer,
            désinstaller ».</td></tr>
          <tr><td>Le lecteur de puces n'est pas vu.</td><td>Vérifiez le câble et le pilote USB du lecteur ; fermez tout autre logiciel qui tient
            son port (un autre logiciel de chronométrage, l'outil de réglage des stations, un onglet Chrono ouvert dans un navigateur) ;
            débranchez et rebranchez, puis « Débrancher » et rebranchez le lecteur dans Chronoz.</td></tr>
          <tr><td>Le ticket ne sort pas.</td><td>Faites un « Ticket d'essai » ; vérifiez l'imprimante choisie, le papier, et que l'imprimante
            imprime depuis un autre programme.</td></tr>
          <tr><td>Les poinçons radio n'arrivent pas.</td><td>« À propos » dit si le port 10000 est pris ; vérifiez l'adresse et le port réglés sur
            le relais, et que le bon événement a été ouvert en dernier.</td></tr>
          <tr><td>La fenêtre reste vide ou figée.</td><td>Affichage › « Recharger ». Rien n'est perdu : la course est dans le journal.</td></tr>
        </tbody>
      </table>` },
  ],
};
