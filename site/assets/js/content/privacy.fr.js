// The privacy policy and legal notices, in French — the version that prevails (pages/account.js « privacy »; the GDPR's
// information, articles 13 and 14, and the legal notices, LCEN article 6; reviewed 2026-10-15, the directory's contacts added 2026-10-31: keep the date up to date
// when what the site keeps changes, and the English version, privacy.en.js, in step).
// world: registration open to every orienteer (WORLD_OPEN, /api/account/status; owner, 2026-10-20): the texts about who may
// see what follow it, so that the page says what is true on either side of the switch.
export const body = (SITE, { world = false, later = "" } = {}) => `
      <p>${SITE} est un site indépendant, sans lien avec la Fédération française de course d'orientation (FFCO). Il est édité à titre
        personnel et non commercial par <b>Yann Le Helloco</b>, responsable du traitement des données personnelles décrites ci-dessous
        au sens du règlement (UE) 2016/679 (RGPD). Contact : <b>contact@ozimut.com</b>.</p>
      <h2 style="font-size:16px">Conditions d'utilisation</h2>
      <p>${SITE} fonctionne avec des ressources gratuites et limitées, partagées entre tous ses utilisateurs. Il est destiné à être
        consulté personnellement par ${world ? "ses utilisateurs" : "les licenciés"}, au moyen d'un navigateur. Sauf accord préalable de l'éditeur, sont en conséquence
        interdits : la collecte automatisée (robots, scripts, aspiration des pages ou des fichiers de données), l'usage de ses contenus pour entraîner, ajuster ou alimenter des modèles d'intelligence artificielle, les téléchargements
        massifs, la réutilisation des données à d'autres fins et tout usage de nature à surcharger le site au détriment des autres
        utilisateurs. Un compte qui ne respecte pas ces règles peut être suspendu.</p>
      <p>Pour un besoin particulier (étude, besoins d'un club ou d'une ligue, données destinées à un autre outil), il est possible
        d'écrire à l'éditeur, par la page « Nous écrire » ou à contact@ozimut.com : la demande sera examinée.</p>
      <h2 style="font-size:16px">Indépendance et sources</h2>
      <p>${SITE} est indépendant, non officiel et ouvert à tous, sans lien avec aucune fédération ni aucun organisateur. Ses sources : pour la France,
        les résultats, le classement national (CN) et l'agenda publiés par la Fédération française de course d'orientation (FFCO)
        sur cn.ffcorientation.fr et ffcorientation.fr, qui restent la référence ; pour l'Espagne, le calendrier et les inscriptions
        publiés par la Fédération espagnole (FEDO) sur sico.fedo.org, et les résultats publiés sur O-Replay (oreplay.es) ; pour
        toutes les courses, les résultats et les horaires que publient les organisateurs (leur site, liveresultat, WinSplits, Helga,
        Orientation Data, O-Replay) ou qu'ils déposent sur ${SITE}.</p>
      <p>L'agenda des autres pays reprend les calendriers que publient leurs fédérations, chacun nommé sous l'épreuve (« Voir
        sur … »). La région et le département (ou leur équivalent) d'une épreuve sont retrouvés à partir de son lieu grâce aux
        noms de lieux de GeoNames (<a href="https://www.geonames.org/" target="_blank" rel="noopener">geonames.org</a>), sous
        licence <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener">Creative Commons
        Attribution 4.0</a>.</p>
      <p>Pour l'Espagne, ${SITE} reprend les résultats publics des courses (nom, club, catégorie, temps, temps intermédiaires) et le
        nombre d'inscrits par catégorie ; pour reconnaître un même coureur d'une course à l'autre, il lit aussi la liste publique
        des licenciés de la FEDO (nom, club, fédération régionale, numéro de licence et de puce), dont il n'affiche aucun numéro. Ces résultats étant publics, ils
        sont visibles par tous, avec ou sans compte. Toute personne concernée peut demander à ne plus y être identifiée (voir
        « Vos droits »).</p>
      <h2 style="font-size:16px">Accès et images du site</h2>
      ${later ? `<p>${later}</p>` : ""}
      <p>Une partie du site se consulte sans compte ; un compte ouvre les alertes et le partage de
        traces, et l'historique complet du classement est réservé aux licenciés de la fédération : en France, un compte qui a rejoint
        la France, son numéro de licence FFCO vérifié d'après le nom. Les pays dont tous les résultats sont publics (l'Espagne)
        s'ouvrent à tous.</p>
      <p>Les captures d'écran de la page d'accueil sont prises sur une copie brouillée des données : noms, licences, clubs et temps
        y sont inventés ou modifiés, et ne correspondent à personne. Les encadrés marqués « Maquette » sont des illustrations.</p>
      <h2 style="font-size:16px">Données des résultats, y compris celles des licenciés sans compte</h2>
      <p>Les classements, résultats et calculs affichés proviennent des résultats publiés par la FFCO sur cn.ffcorientation.fr : nom,
        club, catégorie, numéro de licence, temps et place de chaque licencié classé, qu'il dispose ou non d'un compte sur ${SITE}, y
        compris les licenciés mineurs. ${SITE} en tire des CN recalculés, des classements, des comparaisons et des statistiques (clubs,
        territoires, pyramide des âges, coureurs rencontrés en course). La page « Résultats » présente en outre, pour les courses des
        60 derniers jours, les résultats publiés par les organisateurs eux-mêmes (sur leur site, liveresultat, WinSplits, Helga, etc.)
        ou déposés sur ${SITE}, rapprochés des licences d'après le nom et le club.</p>
      <p>Ce traitement repose sur l'intérêt légitime de l'éditeur à informer les licenciés et à analyser le classement national à
        partir de résultats déjà publiés. Sur ${SITE}, elles sont ouvertes dans la mesure où la FFCO les publie elle-même : sans
        compte${world ? ", ou avec un compte qui n'a pas rejoint la France," : ""} on voit les courses, les résultats et le classement des
        saisons que la FFCO montre sur son site sans demander de connexion, ainsi que les résultats publiés par les organisateurs (nom,
        club, catégorie, temps), sans CN ni score. Les saisons plus anciennes, que la FFCO réserve à ses licenciés, et les historiques
        et statistiques qui en sont tirés ne sont accessibles qu'aux comptes connectés${world ? " qui ont rejoint la France" : ""}, dont
        le numéro de licence FFCO est vérifié d'après le nom ; un numéro que l'index des coureurs classés ne connaît pas (aucune course classée depuis 2010) peut, à la demande de la personne, être vérifié à la main par l'éditeur, qui garde le numéro et le message joint jusqu'à sa décision, le message étant alors effacé. Seule exception : l'éditeur peut ouvrir,
        pour une durée limitée, un compte de démonstration à un organisme de course d'orientation (fédération, ligue, club) qui
        souhaite découvrir le site ; ce compte n'est rattaché à aucune licence, ne peut rien modifier ni déposer et cesse de
        fonctionner à la date fixée. Toute personne concernée peut en demander la rectification ou demander à ne plus y être identifiée (voir
        « Vos droits ») ; la source demeure le site de la FFCO.</p>
      <h2 style="font-size:16px">Annuaire des clubs, comités et ligues</h2>
      <p>L'onglet « Annuaire » de la page Clubs reprend, pour chaque ligue, comité départemental et club, ce que la FFCO publie sur
        ses pages des structures et son annuaire des clubs : son numéro, son site web et ses coordonnées — les noms et fonctions des
        membres de son bureau (président, secrétaire, trésorier), son téléphone et son adresse e-mail. L'adresse postale n'est pas
        reprise. S'y ajoutent quelques adresses e-mail propres à un club (jamais celles d'une personne) que les clubs
        diffusent eux-mêmes, lorsque la FFCO n'en publie pas ou en publie une autre. Ces coordonnées ne sont montrées qu'aux comptes connectés dont la licence FFCO est vérifiée (pas aux visiteurs sans
        compte, ni aux comptes de démonstration), et sont relues chaque semaine : ce que la FFCO retire disparaît d'${SITE} à la
        relecture suivante. Base légale : l'intérêt légitime de l'éditeur à aider les licenciés à joindre les structures de leur
        sport, à partir d'informations que la FFCO publie elle-même. Toute personne concernée peut s'y opposer ou en demander la
        rectification (voir « Vos droits ») ; la source demeure le site de la FFCO.</p>
      <h2 style="font-size:16px">Dépôts de résultats et d'horaires de départ</h2>
      <p>Lors du dépôt d'un fichier de résultats, sont enregistrés le compte de l'auteur du dépôt, la course, le nom et la taille du
        fichier ainsi que la date du dépôt. Le fichier est conservé 60 jours dans l'espace de stockage du site (Cloudflare), puis
        effacé ; les résultats qu'il contient restent affichés. L'administrateur voit l'auteur de chaque dépôt et peut retirer un
        dépôt. Les horaires de départ qu'un organisateur dépose avant la course (onglet « Départs » d'un événement, dans Orga) suivent les mêmes
        règles ; seuls les noms, clubs, catégories et heures de départ en sont publiés, et les organisateurs de la course peuvent les
        retirer. Une compétition qu'un organisateur crée hors du calendrier de la fédération (voir « Événements des organisateurs ») est publiée
        dans l'Agenda avec son nom, sa date, son lieu, son club, sa spécialité et son site, sans que soit publié qui l'a créée. Un organisateur peut aussi donner le lien du suivi GPS de sa compétition sur un autre
        service (onglet « Direct » de son événement) : seul ce lien est publié, avec le compte qui l'a donné gardé et non publié ; Ozimut ne
        reçoit aucune position.</p>
      <h2 style="font-size:16px">Événements des organisateurs (Orga)</h2>
      <p>Un compte qui crée un événement — une course ou un entraînement — dans Orga en forme l'équipe. Le site garde : la
        description de l'événement (nom, date, lieu, club, spécialité, format, site web) et le compte qui l'a créé ; son éventuel rattachement
        à une compétition du calendrier de la fédération ; son équipe (les comptes membres, la date où chacun y est entré et le membre qui
        l'a accepté) ; les demandes pour la rejoindre (le compte qui demande, un message facultatif de 300 caractères au plus, la date, la
        réponse et le membre qui l'a donnée). Personne n'est ajouté à une équipe par son nom, sa licence ou son adresse e-mail : on demande à
        y entrer, et un membre accepte ou refuse ; les membres sont prévenus d'une demande, et la personne de la réponse, par notification. Les
        membres d'une équipe voient les noms et les clubs les uns des autres et des personnes qui demandent à entrer ; les autres comptes ne
        voient d'une équipe que le prénom et l'initiale du nom de deux de ses membres au plus. Les administrateurs du site voient les
        événements et confirment les rattachements demandés par des comptes qui ne sont pas membres du club organisateur. Base légale :
        l'exécution du service demandé. À la suppression d'un compte, il quitte ses équipes et ses demandes sont effacées ; un événement
        dont il était le dernier membre reste aux mains des administrateurs, et ce que l'événement a publié reste en place. Quand un événement est supprimé, le site garde son nom, sa date, le compte qui l'a supprimé, l'heure, et le nombre d'inscrits et l'analyse partis avec lui, pour que les administrateurs puissent répondre à qui demande ce qu'il est devenu. Un tracé des circuits rattaché à un événement garde sa propre équipe (voir « Tracé des circuits ») :
        l'équipe de l'événement n'en voit que l'existence, le nom de qui l'a commencé et le nombre de personnes de son équipe de traçage.</p>
      <h2 style="font-size:16px">Analyses de traces GPS</h2>
      <p>La page « Analyse solo » lit la carte et la trace GPS dans votre navigateur : aucune donnée n'est transmise au site, et ces
        fichiers ne sont conservés que le temps de la visite.</p>
      <p>Dans l'analyse d'un entraînement ou d'une compétition, l'organisateur dépose les cartes et les parcours, et chaque
        participant peut y ajouter sa propre trace. Celle-ci est alors transmise et conservée dans l'espace de stockage du site
        (Cloudflare), avec le nom et le numéro de licence du participant, réduite aux positions et aux heures situées sur l'emprise de
        la carte (sans fréquence cardiaque, cadence ni trajet hors de la carte). Elle est visible des personnes autorisées à ouvrir
        l'analyse, selon le choix de l'organisateur : tous les licenciés connectés, les membres de son club ou les détenteurs du mot
        de passe. Chaque participant peut retirer sa trace à tout moment ; elle est effacée avec l'analyse et avec son compte. Les
        cartes d'une analyse sont conservées tant que celle-ci existe ; si l'organisateur supprime son compte, l'analyse est maintenue,
        sans son nom. Les fichiers OCAD ou Mapper dont viennent ses circuits ne sont gardés que si l'organisateur le choisit (« Les rendre disponibles pour le tracé de l'événement », coché par défaut) : seuls les organisateurs de l'analyse y ont accès, pour le tracé de l'événement, et ils sont effacés avec elle. Dans l'analyse d'un événement, vos propres courbes (allure, fréquence cardiaque, cadence, etc.) proviennent de votre
        fichier, conservé dans votre navigateur sur cet appareil : il n'est pas transmis, et vous seul y avez accès.</p>
      <p>Le commentaire que vous écrivez sur
        votre course est visible des mêmes personnes que votre trace ; vous le modifiez ou l'effacez à tout moment. Si l'organisateur
        ouvre l'analyse aux visiteurs sans compte, votre trace et votre commentaire ne leur sont montrés que si vous l'acceptez (une case
        décochée par défaut), avec votre nom mais sans votre numéro de licence ; vous retirez cet accord à tout moment. Dans « Mes
        cartes », le commentaire que vous écrivez sur une course est gardé avec elle et suit les mêmes règles qu'elle.</p>
      <p>Pour aider l'organisateur à décider (publier, ouvrir ou fermer une fonction), une analyse compte qui l'ouvre et qui
        rejoue un circuit seul dans « Analyse solo » sur sa carte : le numéro de votre compte, le premier et le dernier jour, et le
        nombre de jours, une fois par jour au plus ; pour les visiteurs sans compte, un nombre par jour seulement. Les organisateurs
        n'en voient que des totaux, jamais qui ; ils ne sont pas comptés eux-mêmes. Ces relevés sont effacés avec l'analyse, avec le
        circuit concerné et avec votre compte.</p>
      <h2 style="font-size:16px">Mes cartes</h2>
      <p>« Mes cartes » garde les cartes que vous y enregistrez (depuis « Analyse solo ») ou importez (fichiers JPEG de QuickRoute ou
        d'Ozimut), et les itinéraires que vous y avez courus, dans l'espace de stockage du site (Cloudflare)  l'image de la carte telle
        que vous l'avez donnée, son titre, sa date, son lieu et vos notes, et pour chaque course les positions sur la carte et les
        heures, jamais le fichier GPS lui-même. La fréquence cardiaque, l'altitude et la cadence ne sont gardées que si vous cochez la
        case prévue (décochée par défaut)  ce sont des données de santé, conservées sur votre consentement, que vous retirez en
        supprimant la course. Ces cartes ne sont visibles que de vous. Si vous créez un lien de partage (vers toutes vos cartes ou
        vers une seule), toute personne qui a ce lien les voit avec votre nom, même sans compte, mais jamais la fréquence cardiaque
        ni les autres données personnelles  supprimer le lien arrête ce partage. Vous pouvez aussi partager toute votre bibliothèque avec les personnes que vous invitez : un lien d'invitation, valable une fois et 7 jours, donne au compte Ozimut qui l'ouvre l'accès à votre bibliothèque dans « Mes cartes », sans vos cartes privées ni vos données personnelles, jusqu'à ce que vous retiriez ce partage ou que cette personne y renonce. Vous voyez alors son nom et son club. Seule une empreinte du lien est conservée, jamais le lien lui-même. Vous supprimez une course ou une carte à tout
        moment  tout est effacé avec votre compte. Une demande d'import depuis DOMA est un message envoyé à l'équipe Ozimut, comme
        ceux de « Nous écrire ».</p>
      <p>Si vous cochez « Enregistrer l'analyse » à côté de « Voir la course » dans « Analyse solo » (coché par défaut), la carte et votre course — positions et heures seulement, rien d'autre de la montre — sont gardées dans votre bibliothèque « Mes cartes » (depuis le 24 novembre 2026 ; les analyses gardées avant y ont été déplacées) : vous seul les voyez, sauf si vous partagez votre bibliothèque, dans « Mes cartes » et dans « Analyse », où vous rejouez, renommez ou supprimez l'analyse. Une carte n'y est gardée qu'une fois. Quand vous ajoutez votre trace à l'analyse de carte d'un organisateur qui le permet, votre course et sa carte y vont aussi d'elles-mêmes, positions et heures seulement ; la case « Garder automatiquement ma course dans Mes cartes » de l'onglet « Export » l'arrête sur cet appareil.</p>
      <p>Une bibliothèque « Mes cartes » garde 1 Go au plus (les cartes d'origine et les courses). Les administrateurs du site peuvent voir les cartes envoyées à Ozimut — dans « Mes cartes », « Analyse solo », les analyses des organisateurs et le tracé — et en garder une copie, sauf celles que vous marquez « Carte privée » en les envoyant dans « Mes cartes », « Analyse solo » ou le tracé ; jamais vos courses, vos commentaires ni les circuits, ni la carte d'un événement chiffré. Ces cartes restent quand le compte est supprimé, sans votre nom.</p>
      <p>Partager avec mon club (1er décembre 2026) : vous pouvez montrer une carte de « Mes cartes », avec ou sans vos itinéraires, dans le bloc « Cartes des membres » du site d'un club dont vous êtes membre — aux membres du club connectés, ou à tous les visiteurs de son site public, selon votre choix, carte par carte. Le site montre alors son titre, sa date, son lieu, sa miniature, le nombre d'itinéraires et votre prénom et votre nom (votre prénom et l'initiale de votre nom si vous le demandez, et toujours pour un mineur) ; un clic ouvre la carte dans Ozimut par un lien propre à ce partage. Jamais vos cartes privées sans que vous les partagiez, ni vos données personnelles (fréquence cardiaque, altitude, cadence). Vous retirez ce partage quand vous voulez : le lien cesse aussitôt de fonctionner et la carte quitte la liste du site en une minute environ ; il cesse aussi si vous supprimez la carte, quittez le club ou supprimez votre compte.</p>
      <p>Mes images (10 décembre 2026) : si vous utilisez Compoz, Orga ou Carto, vous avez une bibliothèque d'images — les logos que vous placez sur vos cartes. Elle est gardée dans l'espace de stockage du site (Cloudflare) et vous seul la voyez ; elle commence avec les logos de l'ONF, de l'ANS, de la FFCO et d'Ozimut, que vous pouvez retirer. Une image placée sur une carte y est copiée : la supprimer de la bibliothèque ne l'enlève pas des cartes. Supprimer votre compte supprime la bibliothèque.</p>
      <h2 style="font-size:16px">Suivi GPS et Mes traces</h2>
      <p>Le suivi GPS (en essai, réservé pour l'instant aux administrateurs du site, à quelques testeurs et aux comptes d'enfants qu'ils créent) enregistre la position d'un compte pendant une course, une position par seconde, avec l'application Ozimut sur un téléphone, une montre Apple Watch ou Garmin, ou l'application Traccar Client. Rien n'est enregistré hors d'une course démarrée par la personne (ou par son parent sur son appareil). Sont gardés : les positions, leur heure et leur précision, l'altitude quand l'appareil la donne, la batterie de l'appareil ; pour chaque appareil, son type, son modèle, la version de l'application, la date où il a été vu, et le jeton de notification de son système (Google ou Apple) pour lui envoyer les alertes. Les positions sont transmises par paquets et gardées dans l'espace de stockage du site (Cloudflare, Union européenne et États-Unis) ; une course est gardée 30 jours dans « Mes traces », plus longtemps seulement si vous l'ouvrez dans une analyse ou la gardez dans « Mes cartes ».</p>
      <p>Ne voient une course en direct et ne reçoivent ses alertes (départ, arrivée, demande d'aide, plus de position, immobilité, batterie faible, sortie de zone) que les comptes que la personne, ou son parent, a explicitement autorisés par une invitation ; elle peut retirer cette autorisation à tout moment. Une course marquée privée n'est vue de personne d'autre. Les traces importées (fichier, Santé d'Apple, Polar) restent privées. Relier Polar donne à Ozimut l'accès à vos séances Polar jusqu'à ce que vous le retiriez ; Ozimut ne garde que le parcours GPS de chacune.</p>
      <h2 style="font-size:16px">Folloz</h2>
      <p>L'application Folloz suit un téléphone en direct sans compte. Le téléphone suivi crée un « canal » sur le relais d'Ozimut, désigné par un numéro tiré au hasard ; chaque téléphone qui le suit le rejoint en scannant un code et reçoit une clé que le relais ne voit jamais. Les positions sont chiffrées pour chacun de ces téléphones : le relais ne peut pas les lire, ni les prénoms échangés. Il garde la course en cours, ses heures d'envoi, le niveau de batterie et le type des alertes (départ, arrivée, demande d'aide, plus de position, batterie faible, immobilité, sortie de zone), effacés 24 heures après la fin de la course ou au départ de la suivante, et, pour envoyer les notifications, le jeton de notification de chaque téléphone qui suit. Un canal inutilisé pendant 180 jours est effacé ; « Effacer mes données » dans l'application l'efface aussitôt. Chaque course est gardée sur le téléphone suivi lui-même. Reliée à un compte Ozimut, l'application envoie aussi ses courses à ce compte : la rubrique ci-dessus s'applique alors.</p>
      <h2 style="font-size:16px">Comptes des enfants</h2>
      <p>Lorsque le suivi est ouvert à tous, personne ne crée de compte seul avant 15 ans : l'inscription demande l'année de naissance, et pour un enfant plus jeune c'est un parent qui crée et gère son compte, sans adresse e-mail ni mot de passe. Le parent associe les appareils de l'enfant, choisit qui peut le suivre et peut supprimer le compte à tout moment ; un second parent peut être ajouté par une invitation. Le compte d'un enfant ne garde que son prénom, son nom, son année de naissance, éventuellement son numéro de licence, et ses traces. Un compte personnel déjà ouvert par un jeune de moins de 15 ans attend qu'un parent y soit rattaché : jusque-là ses traces restent privées et aucune alerte n'est envoyée. À partir de 15 ans, le jeune peut prendre son compte en main (son adresse et son mot de passe), ses traces et son historique restant les siens, et ses parents devenant des personnes qui peuvent le suivre, ce qu'il peut changer. Lorsqu'un parent supprime son compte, le compte de l'enfant dont il était le seul parent est supprimé avec toutes ses traces.</p>
      <h2 style="font-size:16px">Chronométrage (Chronoz)</h2>
      <p>Chronoz, l'outil de chronométrage des organisateurs (en version alpha), travaille d'abord sur l'ordinateur de l'organisateur : les inscrits d'une course (nom, prénom, club, catégorie, numéro de licence, numéro de puce, heure de départ, tarif et paiement), le contenu des puces lues et les corrections faites à la main y sont gardés dans le navigateur ou dans l'application. Quand le poste est relié à Ozimut, ces opérations sont copiées sur Ozimut pour que la course puisse être reprise sur un autre ordinateur ; seuls les organisateurs de l'événement y accèdent, et rien n'en est publié sans leur action (les résultats en direct, la publication des résultats). Le fichier des licenciés de la fédération et les numéros de puce retenus d'une course à l'autre restent sur l'ordinateur de l'organisateur : ils ne sont pas envoyés à Ozimut. L'application Chronoz peut être reliée à votre compte (« Depuis Ozimut », un code accepté sur cette page) pour lister vos événements : Ozimut garde alors une clé propre à cet ordinateur, liée à votre compte, et la date où elle a été créée, jusqu'à ce que l'application s'en déconnecte ou que votre compte soit supprimé.</p>
      <h2 style="font-size:16px">Entraînements des clubs</h2>
      <p>Les organisateurs d'un entraînement de club (un événement d'Orga) peuvent y ouvrir des inscriptions : Ozimut garde alors, avec l'événement, l'heure et le lieu de rendez-vous, une note, le nom de l'organisateur qui les a ouvertes et la liste de ceux qui viennent — pour chacun le nom indiqué, son club, une remarque facultative et l'heure de l'inscription. Cette liste est vue, dans Coach › « Entraînements », par tous ceux qui ont accès à l'entraînement : selon le choix des organisateurs, les membres du club, les personnes à qui ils ont envoyé le lien de l'entraînement (sans compte nécessaire), les deux, ou tout le monde. Un nom ajouté sans compte est rattaché à ce navigateur par une clé gardée dans son stockage local : c'est elle qui permet de le retirer. Vous retirez à tout moment les noms que vous avez ajoutés ; les organisateurs peuvent ajouter ou retirer n'importe quel nom. La liste est effacée avec l'événement. À la suppression de votre compte, les noms que vous avez ajoutés quittent les listes ; celles que vous avez ouvertes restent avec leur événement, sans votre nom. Une personne qui s'inscrit par le lien du club sans avoir accès à l'entraînement ne voit que le nombre d'inscrits et les noms qu'elle a elle-même ajoutés : les autres noms lui sont masqués. Une fois inscrite, elle voit l'heure, le lieu et les autres informations de l'entraînement. Les organisateurs voient, pour chaque nom, le compte qui l'a ajouté, ou qu'il l'a été sans compte.</p>
      <h2 style="font-size:16px">Clubs (Mon club)</h2>
      <p>Un club, un comité ou une ligue existe sur Ozimut dès qu'un compte en a besoin. En France, un compte dont la licence est celle
        d'un club (le club de sa dernière course dans les résultats publiés) en est membre d'office ; ailleurs, on demande à rejoindre
        un club, ou on y est invité par un lien. Les membres d'un club voient les noms des autres membres et leurs rôles (responsable,
        organisateur, cartographe, trésorier, entraîneur) ; ses responsables voient en plus les demandes en attente. Dans les analyses, une
        trace GPS que son coureur a choisi de ne montrer qu'à ses entraîneurs n'est vue que de lui et des comptes qui ont le rôle
        d'entraîneur dans un club dont il est membre, et des administrateurs du site : ni des organisateurs de l'analyse, ni des autres
        coureurs, ni des visiteurs. Une trace que son coureur garde pour lui seul n'est vue que de lui et des administrateurs du site. Une analyse (une analyse solo, votre trace dans l'analyse d'un
        événement, ou toute l'analyse pour ses organisateurs) peut être partagée avec une personne par un lien d'invitation, pour une
        seule personne, utilisable une fois, valable 7 jours : le nom tapé pour s'en souvenir est gardé avec l'invitation, puis le compte
        qui l'accepte voit l'analyse jusqu'à ce qu'on le retire (la fréquence cardiaque seulement si l'invitation le dit). Ozimut garde
        qui voit quoi, jamais le lien lui-même (seulement son empreinte), et l'efface avec l'analyse ou le compte. Devenir responsable d'un club se
        fait d'office pour un membre du bureau que l'annuaire de la fédération nomme (président, secrétaire, trésorier : le nom du compte
        est comparé à celui de l'annuaire), et sinon après accord des administrateurs du site. Les réglages du club (qui prend en charge
        les inscriptions, son compte bancaire, son adresse de contact) ne sont vus que de ses responsables et trésoriers ; le titulaire et
        l'IBAN du compte ne sont montrés qu'à ceux qui se sont inscrits à une course du club ou qui lui doivent quelque chose.</p>
      <h2 style="font-size:16px">Inscriptions aux courses</h2>
      <p>Quand les organisateurs d'un événement ouvrent les inscriptions, un compte inscrit lui-même, les coureurs qu'il ajoute à « Mes
        coureurs » (sa famille, des amis, licenciés ou non : il s'engage à le faire avec leur accord) et les comptes de ses enfants. Une
        inscription garde le prénom, le nom, le club et son pays, le numéro de licence s'il est donné, l'année de naissance, le sexe et la
        catégorie, la catégorie choisie, le numéro de puce ou la location d'une puce, les options, l'horaire de départ, le montant fixé à
        l'inscription, qui le paie (le coureur ou son club), sa référence de paiement et son état (à payer, payé, offert, et comment). Une
        inscription faite sans compte crée un compte comme l'inscription au site ; elle reste en attente jusqu'à la confirmation de
        l'adresse e-mail et est annulée au bout de trois jours sans confirmation. L'équipe de l'événement voit toutes ces informations ;
        la liste publique des inscrits ne montre que le nom, le club, la catégorie et l'horaire de départ, jamais le numéro de licence, la
        puce, l'année de naissance, le montant ou le paiement. Les organisateurs peuvent aussi importer des inscrits d'un fichier ; ils en
        répondent. À la clôture, les horaires deviennent la liste de départ publiée de la compétition. Lorsqu'un compte est supprimé, ses
        inscriptions et celles qu'il a faites pour d'autres aux courses à venir sont annulées ; celles des courses passées gardent le nom
        des coureurs dans les registres des organisateurs, sans plus être liées au compte. « Mes coureurs » est supprimé avec le compte.</p>
      <h2 style="font-size:16px">Comptes des clubs</h2>
      <p>Aucun paiement ne passe par Ozimut : les virements, espèces et chèques se font entre les personnes et les clubs, et Ozimut garde
        seulement ce que l'équipe d'un événement ou le trésorier d'un club marque comme payé. Le montant d'une inscription et son état sont
        vus du coureur et du compte qui l'a inscrit, de l'équipe de l'événement, des trésoriers et responsables du club organisateur et,
        quand le club du coureur la prend en charge, de ses trésoriers et responsables. Pour chaque membre et chaque saison, un club garde
        dans ses comptes ce qu'il a pris en charge, ce que le membre a remboursé et les relevés qu'il lui a envoyés ; ses trésoriers et
        responsables le voient, et chaque membre voit son propre compte. Le relevé de fin d'année et les rappels de paiement sont envoyés
        par e-mail (et en notification pour les rappels) au nom du club, à la demande de son trésorier, les réponses allant à l'adresse de
        contact du club. Le relevé bancaire qu'un trésorier dépose est lu dans son navigateur et n'est jamais envoyé à Ozimut : seules
        les références reconnues et cochées le sont, pour marquer les paiements. La compensation entre deux clubs qui l'ont acceptée
        l'un et l'autre n'est qu'une information. Lorsqu'un compte est supprimé, les lignes des comptes des clubs qui le concernent restent
        dans leurs comptes, sans plus être liées au compte.</p>
      <h2 style="font-size:16px">Sites des clubs</h2>
      <p>Un club, un comité, une ligue ou un événement peut avoir son site web public sur ${SITE}, à l'adresse ozimut.com/&lt;nom&gt;
        (depuis le 1er décembre 2026 ; leur construction est réservée pour l'instant aux administrateurs du site). <b>Le club est
        l'éditeur de son site</b> : il en choisit le contenu, en répond, et ses mentions légales nomment l'association et son directeur de
        la publication ; ${SITE} en est l'hébergeur. Pour chaque site sont gardés, dans l'espace de stockage du site (Cloudflare) : ses
        pages, son apparence et ses réglages, le brouillon en cours et les 30 dernières versions publiées (avec la date, le nom de qui les
        a publiées et une note facultative) ; ses articles, avec le nom d'auteur affiché sous l'article ; les images envoyées, avec leur
        texte alternatif, leur crédit, qui les a envoyées et quand, et une case par laquelle le club atteste que les parents des mineurs
        reconnaissables ont donné leur accord ; un journal des 200 dernières actions (qui a publié ou changé quoi, et quand). Ce que le club
        y écrit et y montre — textes, photos, noms de personnes — relève de sa responsabilité : il ne publie une photo ou un nom qu'avec
        l'accord des personnes concernées. Le journal et les versions ne sont vus que des responsables et des webmasters du club.</p>
      <p>Une partie des blocs d'un site se remplit d'elle-même avec ce qu'${SITE} sait déjà du club : son agenda, ses événements et
        ses entraînements, les inscriptions ouvertes, ses cartes dont les droits permettent de montrer une vignette, les analyses ouvertes
        aux visiteurs, ses palmarès, des chiffres d'ensemble, et les résultats de ses membres tels que les organisateurs et la fédération
        les publient, sur la seule période que la fédération montre sans connexion. Un coureur anonymisé (voir « Vos droits ») n'y
        paraît jamais. Les mineurs y sont nommés par leur prénom et l'initiale de leur nom, sauf si le club choisit le nom complet. Le
        classement des membres n'est montré qu'aux membres du club connectés, sauf si le club le rend public ou ne le montre pas du tout ;
        le club peut aussi ne pas montrer les résultats de ses membres. Un entraînement qui n'est pas ouvert à tous n'y paraît, pour qui
        n'est pas membre du club, que par son nom, sa date et le nombre d'inscrits. Un membre qui ne veut pas y paraître le demande au
        webmaster de son club, qui le retire de tous les blocs ; il peut aussi s'adresser à ${SITE} (voir « Vos droits »).</p>
      <p><b>Mesure des visites :</b> un site compte ses visites par jour et par page, et le nom du site d'où vient le visiteur (par exemple
        un moteur de recherche) ; rien d'autre — ni adresse IP, ni cookie, ni identifiant, ni navigateur. Ces nombres sont gardés avec le
        site et ne sont vus que de ses responsables et webmasters. Un site public ne dépose aucun cookie ; le navigateur peut seulement y
        retenir le choix du thème clair ou sombre.</p>
      <p><b>Formulaire de contact :</b> le message d'un visiteur (son nom, son adresse e-mail, l'objet et le texte) est envoyé par e-mail
        aux membres du bureau du club que le sujet désigne (ses responsables, sinon), et leur réponse part directement à l'adresse du
        visiteur. ${SITE} ne garde pas le message. Le service Turnstile de Cloudflare vérifie que l'envoi vient d'une personne, et le
        nombre de messages est limité par adresse IP, avec un compteur effacé au bout d'un jour environ.</p>
      <p>Un site est gardé jusqu'à ce que le club le supprime, avec tout ce qu'il contient. À la suppression d'un compte, rien du site
        d'un club ne part : le nom et le numéro du compte sont retirés du journal, des versions et des images, et ses articles restent
        sous le nom d'auteur qu'ils affichent, sauf demande de retrait au club. Les sites de démonstration sont entièrement inventés :
        personnes, clubs et lieux n'existent pas.</p>
      <h2 style="font-size:16px">Espace membres des clubs</h2>
      <p>L'espace adhérents d'un site (ozimut.com/&lt;nom&gt;/membres, depuis le 1er décembre 2026) n'est ouvert qu'aux membres du club
        connectés à leur compte ${SITE} ; il n'est pas indexé par les moteurs de recherche. On y trouve :</p>
      <ul>
        <li><b>Mon profil</b> : votre téléphone et une adresse e-mail, que vous montrez ou non aux autres membres (chacun séparément,
          masqués par défaut), votre sexe (pour votre catégorie), vos numéros de puce SportIdent (cinq au plus), une photo, et une
          personne à prévenir en cas d'urgence (nom et téléphone), que seuls les responsables du club voient.</li>
        <li><b>L'annuaire</b> : les membres du club, avec leur nom, leur catégorie, leurs rôles, leurs numéros de puce, leur photo, et leur
          e-mail et leur téléphone seulement s'ils ont choisi de les montrer.</li>
        <li><b>Les inscriptions aux courses</b> : le responsable des inscriptions du club ouvre une course ; chaque membre s'y inscrit, ou
          inscrit un de ses coureurs (« Mes coureurs ») ou un autre membre du club. Une inscription garde le nom, le numéro de licence, la
          catégorie, le circuit, la puce ou sa location, les options (places offertes ou demandées en covoiturage et ville de départ,
          hébergement, repas), une remarque, qui l'a faite et quand, et qui la paie selon les règles du club ; elle est marquée
          « tardive » ou « modifiée » quand c'est le cas. Les membres du club voient la liste des inscrits ; le responsable l'exporte et la
          saisit lui-même sur le site de la fédération, puis la marque comme transmise (avec son nom et l'heure) : ${SITE} n'envoie rien
          à la fédération. Les listes restent dans l'espace jusqu'à ce que le responsable les supprime.</li>
        <li><b>Les documents</b> réservés (comptes rendus, règlements, formulaires) que les responsables et webmasters y déposent, avec le
          nom de qui les a déposés et quand ; ils les retirent à tout moment.</li>
        <li><b>Covoiturage et annonces</b> : les petites annonces des membres (les 120 dernières, signées de leur nom) et les places
          demandées dans les voitures que proposent les inscrits.</li>
        <li><b>Messages</b> : les messages du club, par groupe (tous, jeunes, compétiteurs, bureau), signés de leur auteur ; les 200
          derniers de chaque groupe sont gardés. Chacun retire les siens ; les responsables peuvent retirer n'importe quelle annonce ou
          n'importe quel message.</li>
      </ul>
      <p>Base légale : l'exécution du service que le club rend à ses membres. Ce qu'un membre ne veut pas voir dans l'espace, il le
        demande au club (ses responsables), ou le retire lui-même de son profil. À la suppression d'un compte, sa fiche et sa photo dans
        chaque club, ses inscriptions aux courses à venir, ses annonces et ses demandes de place sont effacées ; les inscriptions qu'il a
        faites pour d'autres restent, sans son nom ; ses messages restent, signés « ancien membre ». L'espace d'un site de démonstration
        fonctionne dans le navigateur, avec des personnes inventées : rien n'y est envoyé.</p>
      <h2 style="font-size:16px">Lettres d'information des clubs</h2>
      <p>Le site d'un club peut proposer de recevoir sa lettre d'information (depuis le 1er décembre 2026). Pour chaque abonné sont
        gardés, dans l'espace de stockage du site (Cloudflare) : son adresse e-mail, les sujets choisis, la langue, la date de
        l'abonnement et de sa confirmation, la façon de s'abonner (le formulaire ou le compte d'un membre connecté), et un code au hasard
        qui sert au lien de désabonnement. L'adresse saisie dans le formulaire n'est gardée qu'après un clic sur le lien du message de
        confirmation (une adresse non confirmée est effacée au bout de 7 jours). Rien d'autre : ni ouverture, ni clic, ni pixel de suivi.
        Les lettres partent par les mêmes services que les autres messages du site (Resend, puis Scaleway au-delà de son quota) ; elles
        portent l'adresse du club et un lien qui désabonne en un clic, ce qui <b>efface l'adresse</b>. Seuls les responsables et
        webmasters du club voient la liste des abonnés ; le club ne s'en sert que pour sa lettre. Les lettres envoyées restent lisibles sur
        le site du club (sans aucune adresse). La suppression du site efface ses abonnés et ses lettres.</p>
      <h2 style="font-size:16px">Albums photo des clubs</h2>
      <p>Un club peut tenir des albums photo (« Mon club › Photos », depuis le 1er décembre 2026) : chaque album a un titre, une date,
        un lieu, l'événement dont il est, un texte, et dit s'il est réservé aux membres du club ou public. Les membres du club y
        ajoutent leurs photos, depuis ${SITE} ou l'espace membres du site du club ; chaque photo est réduite sur leur appareil avant
        l'envoi (3 200 pixels au plus, avec une copie d'affichage et une vignette) et réenregistrée sans ses données de prise de vue,
        lieu GPS compris. Une photo garde qui l'a envoyée et quand, sa légende, son crédit, et si l'on y voit des mineurs ; elle reste
        « en attente » jusqu'à ce que le photographe, le webmaster ou un responsable du club la publie, ou la refuse (elle est alors
        effacée). Avant publication, seuls son auteur et eux la voient ; une fois publiée, les membres du club la voient.</p>
      <p>Sur le site web du club ne paraissent que les photos publiées des albums publics (ceux réservés aux membres, aux seuls membres
        connectés) ; <b>une photo où l'on voit des mineurs n'y paraît jamais tant que le club n'a pas coché « autorisation vérifiée »</b>,
        c'est-à-dire qu'il détient l'autorisation écrite de leurs parents. Le club tient ces autorisations lui-même : ${SITE} ne les
        reçoit pas. Base légale : l'exécution du service que le club rend à ses membres et, pour les photos publiées, le consentement
        recueilli par le club. Toute personne qui se reconnaît sur une photo peut demander au club de la retirer. À la suppression d'un
        compte, ses photos en attente sont effacées ; celles déjà publiées restent dans les albums du club, créditées « ancien membre ».
        Un album supprimé l'est avec toutes ses photos.</p>
      <h2 style="font-size:16px">Boutique des clubs</h2>
      <p>Un club peut vendre ses articles (maillots, puces, autocollants…) par le bloc « Boutique » de son site web (« Mon club ›
        Boutique », depuis le 1er décembre 2026). Une commande garde son numéro, sa date, les articles et leurs prix, la façon de la
        remettre choisie, le message de l'acheteur, et son nom, son adresse e-mail et, s'il le donne, son téléphone — ceux de son compte
        quand il est connecté. Aucun paiement ne passe par ${SITE} : l'acheteur règle le club directement, et le club note sur la
        commande comment elle a été réglée. Seuls les responsables de la boutique du club (la présidence, la trésorerie et les
        responsables boutique) voient les commandes ; chacun reçoit un e-mail à chaque commande, sans voir les adresses des autres.
        L'acheteur reçoit une confirmation, puis un e-mail quand le club le prévient d'un changement ; connecté, il retrouve ses
        commandes sous « Mes commandes ». Une commande sans compte demande une vérification anti-robot (Cloudflare Turnstile) et
        l'adresse IP sert seulement à limiter le nombre de commandes par heure. Base légale : l'exécution de la vente entre l'acheteur
        et le club. Les commandes sont gardées par le club pour sa comptabilité ; à la suppression d'un compte, ses commandes restent au
        club mais ne sont plus liées au compte. Sur un site de démonstration ou un aperçu privé, rien n'est envoyé ni gardé.</p>
      <h2 style="font-size:16px">Depuis votre téléphone</h2>
      <p>« Depuis mon téléphone » fait passer une photo de la carte ou un fichier (une trace) de votre téléphone à votre ordinateur : le fichier attend dans l'espace de stockage du site (Cloudflare) sous un lien à usage unique, valable 15 minutes, et il est effacé dès que l'ordinateur l'a reçu ou que vous fermez la fenêtre du code ; un fichier jamais reçu est effacé au plus tard le lendemain. Ni le lien ni le fichier ne portent votre nom, et aucun compte n'est demandé sur le téléphone.</p>
      <h2 style="font-size:16px">Santé : articles et droits d'auteur</h2>
      <p>La page « Santé », ouverte aux comptes que l'éditeur y autorise, publie des articles écrits par leurs auteurs. Un article est
        conservé dans la base du site (Cloudflare) avec le nom de son auteur, affiché avec lui, et ses images dans l'espace de stockage
        du site ; il est effacé quand son auteur ou l'éditeur le supprime. Si l'auteur supprime son compte, ses articles restent publiés
        sous son nom, sauf s'il en demande le retrait (contact@ozimut.com). Les « j'aime » sont enregistrés par compte ; seul leur nombre
        est affiché. Chaque article est traduit automatiquement en anglais et en français (sauf dans sa langue d'origine) par le modèle de langage d'Ozimut,
        exécuté par Cloudflare (Workers AI), qui ne le conserve pas ; la traduction est conservée avec l'article et signalée comme
        telle.</p>
      <p><b>Droits d'auteur.</b> Chaque auteur reste titulaire de tous les droits d'auteur sur ses articles (les textes et les images
        qu'il a créés), y compris son droit moral, et reste libre de les publier ailleurs, sous la forme et aux conditions qu'il
        choisit. En publiant un article sur ${SITE}, il accorde seulement à l'éditeur une autorisation gratuite et non exclusive, pour
        la durée de sa publication, de le conserver, de l'afficher aux lecteurs de la page « Santé », de le traduire automatiquement
        dans les langues du site, d'en reprendre le titre, le résumé et les premières lignes dans les listes et les alertes, et d'en
        adapter la présentation (mise en page, taille des images) sans en changer le sens. Cette autorisation prend fin quand
        l'article est supprimé ; les alertes déjà envoyées ne peuvent être reprises. L'auteur garantit que les textes et les images
        qu'il publie sont les siens ou qu'il a le droit de les utiliser.</p>
      <p>Toute reproduction, représentation ou diffusion d'un article, en tout ou en partie, par une autre personne demande l'accord
        préalable de son auteur, sous réserve des exceptions prévues par la loi, notamment les courtes citations qui mentionnent
        l'auteur et la source (article L. 122-5 du Code de la propriété intellectuelle). Les traductions automatiques sont des
        adaptations de l'article et suivent les mêmes règles.</p>
      <h2 style="font-size:16px">Carto</h2>
      <p>Une carte de Carto (le document de la carte, le fichier OCAD dont elle vient, ses fonds, ses versions, les commentaires et les photos de l'équipe) est conservée dans l'espace de stockage du site (Cloudflare) et n'est accessible qu'à son équipe : son créateur et les personnes qui la rejoignent par un lien d'invitation (personne n'y est recherché par son nom ou son adresse e-mail) ; leur nom et leur compte sont enregistrés avec leur rôle. Les fonds en ligne (photos aériennes et plans de l'IGN, OpenStreetMap) sont lus à chaque ouverture, sans être gardés ; pour les données ouvertes (altitudes de l'IGN, OpenStreetMap, LiDAR), seule l'emprise de la zone est envoyée à ces services. Le plan de ville (sprint) est calculé par les serveurs d'Ozimut (GitHub), qui ne reçoivent que le centre et la taille de la zone ; la demande, avec le numéro de votre compte, et la carte obtenue sont gardées 30 jours. La position GPS du mode terrain reste dans votre navigateur, sauf la trace que vous choisissez d'enregistrer comme fond. Quand le compte est supprimé, chaque carte qu'il a créée passe au premier cartographe de son équipe, sinon elle est supprimée avec tout ce qu'elle contient.</p>
      <h2 style="font-size:16px">Tracé des circuits</h2>
      <p>Un événement de la page « Tracer » (ses circuits, sa carte, ses versions, les commentaires de l'équipe et les états des
        postes notés en mode terrain) est conservé dans l'espace de stockage du site (Cloudflare) et n'est accessible qu'à son équipe :
        son créateur et les personnes qui la rejoignent par un lien d'invitation que l'équipe leur a transmis (personne n'y est
        recherché par son nom, sa licence ou son adresse e-mail) ; leur nom, leur compte et, pour un licencié FFCO, sa licence sont
        enregistrés avec leur rôle. Les
        versions, les commentaires et les états des postes portent le nom de leur auteur. En mode terrain, l'état noté sur un poste
        enregistre aussi la position du téléphone à cet instant (pour la comparer à la carte), visible de l'équipe, et l'équipe
        peut y joindre des photos des postes (elles peuvent montrer des personnes : évitez-le), effacées avec l'événement ; la position
        n'est lue que pendant ce mode, avec l'autorisation du navigateur. Si l'équipe chiffre l'événement, ces données sont chiffrées
        dans le navigateur et illisibles pour le site. L'événement est conservé jusqu'à sa suppression par son créateur ; si
        celui-ci supprime son compte, il passe au premier traceur (à défaut, contrôleur) de l'équipe qui a un compte, sinon il est
        supprimé. Le calcul du dénivelé envoie au service d'altitude de l'IGN (Géoplateforme, France) les seules coordonnées des
        postes et des coudes des circuits, sans nom ni code.</p>
      <h2 style="font-size:16px">Palmarès des jeux</h2>
      <p>Quand vous êtes connecté, chaque partie terminée d'un jeu (« Jeux ») envoie son résultat : il est
        gardé sous le nom de votre compte si c'est l'un de vos 20 meilleurs pour ce jeu, et montré aux autres comptes s'il est parmi les
        20 meilleurs de tous. Le résultat, ses réglages et la date seulement ; rien n'est gardé des parties d'un visiteur sans compte.
        Ces résultats sont supprimés avec votre compte. Le site web d'un club dont vous êtes membre peut montrer vos meilleurs
        scores aux jeux et les brevets réussis dans la saison, sous votre prénom et l'initiale de votre nom seulement, à ses
        membres connectés, ou à tous si le club le choisit (depuis le 1er décembre 2026).</p>
      <h2 style="font-size:16px">Virtuoz</h2>
      <p>L'avatar que vous composez et les touches que vous choisissez dans Avatar › Commandes sont gardés avec votre compte, pour que vous les retrouviez sur vos autres appareils ; ils sont supprimés avec lui.</p>
      <p>Chaque course terminée dans Virtuoz est gardée sous le nom de votre compte : son temps, ses temps intermédiaires, la
        distance courue et son tracé dans la forêt virtuelle, montrés aux autres comptes dans les résultats, le classement et l'analyse
        de ce circuit ; vous êtes reconnu d'une course à l'autre par une empreinte de votre compte, jamais par son numéro. Rien n'est
        gardé des courses d'un visiteur sans compte. Un organisateur qui crée un événement y envoie sa carte OCAD (et, s'il le veut,
        ses circuits) : elle est gardée dans l'espace de stockage du site, n'est montrée qu'aux coureurs de l'événement, dans le jeu,
        une fois qu'il l'a publié, et sert à fabriquer la course sur GitHub, où elle n'est pas conservée. Ces courses, et les événements
        avec leurs cartes et leurs résultats, sont supprimés avec votre compte. Quand vous vous inscrivez à une compétition, elle garde sous
        votre compte le circuit choisi, l'heure de votre départ et si la course a été terminée ou abandonnée ; ils sont montrés avec
        votre nom dans ses résultats et supprimés avec votre compte.</p>
      <h2 style="font-size:16px">Questions à l'IA</h2>
      <p>Sur la page « IA », votre question est envoyée au modèle de langage qui écrit la requête, avec la description des tables du
        site, la date du jour, votre numéro de licence et la méthode et la discipline choisies : par défaut le modèle d'Ozimut, exécuté
        par Cloudflare (Workers AI) ; ni le site ni Cloudflare ne conservent les questions. La requête s'exécute ensuite dans votre
        navigateur, sur les données que le site publie : elles ne sont transmises à aucun modèle. Si vous utilisez votre propre clé
        d'API (Anthropic, OpenAI, Google ou OpenRouter), votre navigateur envoie ces mêmes éléments directement à ce fournisseur, sous
        votre compte et selon ses conditions (avec une clé gratuite, Google peut se servir des questions pour améliorer ses
        produits) ; la clé reste dans votre navigateur et n'est jamais transmise à Ozimut.</p>
      <h2 style="font-size:16px">Données de votre compte</h2>
      <ul>
        <li><b>Données conservées :</b> l'adresse e-mail ; les prénom et nom saisis ; les pays rejoints, avec pour chacun le club et le
          numéro de membre indiqués, et pour la France le numéro de licence, vérifié d'après les résultats publiés par la FFCO ; le mot de passe, sous une forme chiffrée irréversible ; les dates d'inscription et
          de dernière connexion ; la langue choisie pour le site et les e-mails ; les réglages d'alertes (régions choisies) et la liste des
          courses déjà annoncées par e-mail ; pour le
          simulateur de relais, les coureurs ajoutés (nom, catégorie, CN estimé) et ceux marqués indisponibles, visibles de vous seul.
          N'y ajoutez que des personnes qui y consentent.</li>
        <li><b>Finalités et bases légales :</b> l'exécution du service demandé lors de la création du compte (réserver ${world
          ? "les données de la FFCO à ses licenciés" : "l'accès aux licenciés de la FFCO"}, confirmer l'adresse e-mail, réinitialiser le mot de passe) ; l'intérêt légitime de l'éditeur à détecter
          les comptes multiples pour une même licence ; votre consentement pour les alertes par e-mail ou par notification, que vous pouvez retirer à tout
          moment dans Réglages.</li>
        <li><b>Durée de conservation :</b> jusqu'à la suppression du compte, que vous pouvez effectuer à tout moment dans Réglages. Un
          e-mail en attente d'envoi est effacé dès son envoi.</li>
        <li><b>Destinataires :</b> l'administrateur du site et les prestataires techniques mentionnés ci-dessous. Aucune donnée n'est
          vendue ni utilisée à des fins publicitaires.</li>
      </ul>
      <p>Un message envoyé par la page « Nous écrire » parvient à l'éditeur par e-mail, accompagné de votre adresse, de votre nom et du
        navigateur utilisé ; il est conservé dans sa messagerie le temps nécessaire au traitement de la demande.</p>
      <h2 style="font-size:16px">L'application Ozimut</h2>
      <p>L'application Ozimut pour téléphone montre ce site et ne suit pas votre position. Si vous y activez les notifications, le site conserve, pour ce téléphone, l'identifiant d'envoi que lui attribue le service de notification du téléphone (Google sur Android, Apple sur iPhone) et le type d'appareil ; il est effacé quand vous les désactivez, vous déconnectez de l'application ou supprimez votre compte. La carte que vous scannez, les fichiers que vous lui partagez et les parcours lus dans Santé (iPhone, avec votre accord, en lecture seule) restent sur le téléphone, comme sur le site, tant que vous n'enregistrez ni ne partagez l'analyse. Aucun compte n'est créé ni supprimé dans l'application : cela se fait sur le site.</p>
      <h2 style="font-size:16px">Notifications</h2>
      <p>Si vous autorisez les notifications d'Ozimut sur un appareil, le site conserve, pour cet appareil, l'adresse d'envoi que lui
        attribue le service de notification de votre navigateur (Google pour Chrome et Android, Apple pour Safari, Mozilla pour
        Firefox, Microsoft pour Edge), les clés qui servent à chiffrer les messages et le type d'appareil (par exemple
        « Chrome · Android »). Les messages (votre heure de départ, la mise en ligne de vos résultats, les courses de l'agenda,
        selon vos réglages) sont chiffrés de bout en bout : le service de notification les achemine sans pouvoir les lire. Le site
        conserve aussi la dernière heure de départ notifiée pour chaque course, afin de ne la renvoyer que si elle change, et les
        notifications en attente d'envoi, quelques jours au plus. Base légale : votre consentement, donné en autorisant les
        notifications et retirable à tout moment dans Réglages ou dans les réglages de votre navigateur. Ces données sont effacées
        lorsque vous désactivez les notifications sur l'appareil, lorsque vous vous déconnectez de cet appareil et avec le compte.</p>
      <h2 style="font-size:16px">Statistiques d'utilisation</h2>
      <p>Afin de connaître l'usage du site et de l'améliorer (intérêt légitime), le site enregistre, pour chaque compte, le nombre de
        pages vues par jour et par rubrique (Classement, Coureur, Réseau, etc.) et le nombre de visites. Aucune autre donnée n'est
        enregistrée à ce titre : ni les recherches effectuées, ni l'adresse IP. Ces statistiques ne sont accessibles qu'à
        l'administrateur ; elles sont conservées 13 mois et supprimées avec le compte. Avec chaque page vue, le site
        note aussi le temps que la page a mis à s'afficher et à réagir, pour suivre sa rapidité. Ces durées sont comptées par jour,
        par page et par version du site, sans lien avec le compte.</p>
      <h2 style="font-size:16px">Sécurité</h2>
      <p>Afin de limiter les tentatives répétées (connexion, inscription, mot de passe oublié), le site comptabilise les essais par
        adresse IP et par adresse e-mail (intérêt légitime) ; ces compteurs sont effacés au bout d'un jour environ. L'hébergeur peut en
        outre traiter l'adresse IP pour acheminer les pages et protéger le site contre les attaques.</p>
      <h2 style="font-size:16px">Prestataires et transferts hors de l'Union européenne</h2>
      <p>Les prestataires suivants traitent des données pour le compte de l'éditeur :</p>
      <ul>
        <li><b>Cloudflare, Inc.</b> (États-Unis) héberge le site, sa base de comptes et son espace de stockage de fichiers, et exécute
          le modèle de langage de la page « IA » et celui qui traduit les articles de la page « Santé » ; à l'inscription et à l'entrée sans compte, son service Turnstile vérifie que le site est utilisé par une
          personne et non par un robot, en examinant le navigateur sans cookie publicitaire ni suivi d'un site à l'autre. Les
          transferts vers les États-Unis reposent sur le cadre de protection des données UE-États-Unis (Data Privacy Framework),
          auquel Cloudflare a adhéré.</li>
        <li><b>Resend</b> (Plus Five Five, Inc., États-Unis) assure l'envoi des e-mails du site, ce qui implique l'adresse du
          destinataire et le contenu du message. Les transferts sont encadrés par les clauses contractuelles types de la Commission
          européenne.</li>
        <li><b>Scaleway</b> (Scaleway SAS, France) envoie les e-mails que l'offre gratuite de Resend ne peut pas prendre, ce qui implique
          les mêmes données ; elles restent dans l'Union européenne (Paris).</li>
        <li><b>GitHub, Inc.</b> (États-Unis) exécute les mises à jour automatiques du site ; les résultats et les fichiers déposés y sont
          traités, à l'exclusion des données de compte. Les transferts sont encadrés par les clauses contractuelles types.</li>
      </ul>
      <h2 style="font-size:16px">Cookies et stockage local</h2>
      <p>Le site dépose un cookie strictement nécessaire à son fonctionnement : il maintient votre connexion, pendant 30 jours
        au plus ; une visite sans compte en reçoit un autre, qui atteste pendant 12 heures le passage de la vérification anti-robot et
        ne contient rien d'autre. Le navigateur conserve également, sur votre appareil, vos préférences d'affichage (langue, thème, discipline et
        méthode choisies), vos saisies dans le calculateur VMA ou le simulateur de relais et, pour le tracé des circuits, ses réglages d'affichage, la clé
        d'un événement chiffré, tirée de sa phrase de passe (le temps de l'onglet), les états du mode terrain en attente de réseau et, si vous
        gardez un événement pour travailler hors ligne, sa copie (circuits et carte, chiffrés s'il l'est) et les fichiers du site, effacés à la déconnexion ;
        si vous utilisez votre propre clé d'API sur la page « IA », cette clé (le temps de l'onglet, ou sur l'appareil si vous le demandez ;
        effacée à la déconnexion). Le site n'utilise aucun traceur publicitaire ni
        aucun outil tiers de mesure d'audience ; aucun consentement n'est donc requis.</p>
      <h2 style="font-size:16px">Vos droits</h2>
      <p>Conformément au RGPD, vous disposez d'un droit d'accès, de rectification, d'effacement et de portabilité de vos données, d'un
        droit à la limitation de leur traitement et d'un droit d'opposition aux traitements fondés sur l'intérêt légitime de
        l'éditeur.</p>
      <p>Vous pouvez en particulier demander à ne plus être identifié sur ${SITE}, sauf motif légitime et impérieux : votre nom et
        votre numéro de licence y sont alors remplacés, sur l'ensemble du site, par une mention anonyme (« Coureur anonyme »). Vos
        temps et vos places restent pris en compte, sans votre nom ni votre numéro de licence, afin que les classements des autres
        licenciés ne soient pas modifiés ; la mesure est réversible à votre demande. Une demande d'effacement des données de résultats
        est satisfaite de la même manière ; un compte, en revanche, est supprimé intégralement. Les données d'un licencié mineur sont
        anonymisées, et son compte supprimé s'il en a un, sur simple demande de son représentant légal, qui exerce ces droits en son
        nom.</p>
      <p>Vous pouvez supprimer vous-même votre compte, dans Réglages. Les autres demandes sont à adresser à contact@ozimut.com ; il y est
        répondu dans un délai d'un mois. En cas de doute raisonnable sur l'identité du demandeur, un justificatif peut être demandé.
        Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une réclamation auprès de la CNIL
        (<a href="https://www.cnil.fr/fr/plaintes" target="_blank" rel="noopener">cnil.fr/fr/plaintes</a>).</p>
      <h2 style="font-size:16px">Mentions légales</h2>
      <p><b>Éditeur et directeur de la publication :</b> Yann Le Helloco, particulier, publication à titre non professionnel ;
        contact : contact@ozimut.com.<br>
        <b>Hébergeur :</b> Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, États-Unis ; téléphone : +1 888 993 5273.</p>
      <p><b>Propriété intellectuelle :</b> les textes, les illustrations, la présentation et le code du site sont protégés par le droit
        d'auteur ; sauf mention contraire, ils appartiennent à l'éditeur, et leur reproduction demande son accord. Les articles de la
        page « Santé » appartiennent à leurs auteurs (voir « Santé : articles et droits d'auteur »). Les résultats, classements
        officiels et calendriers repris par le site restent ceux de leurs sources (voir « Indépendance et sources ») ; les éléments
        venus de tiers sont cités ci-dessous.</p>
      <p><b>Crédits :</b> les symboles et les textes des définitions de postes (Coach › Définitions de postes, le tracé des circuits)
        viennent de Purple Pen, de Peter Golde (<a href="https://github.com/petergolde/PurplePen" target="_blank" rel="noopener">github.com/petergolde/PurplePen</a>),
        sous <a href="assets/tracer/LICENSE-PurplePen.txt" target="_blank" rel="noopener">licence BSD</a>.</p>
      <p class="muted">Dernière mise à jour : 10 décembre 2026.</p>
`;
