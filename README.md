# Racines

**Retrouver une personne, suivre sa branche et raconter sa vie.** Racines rassemble l’arbre généalogique et le journal familial. On peut y ajouter un souvenir, associer plusieurs personnes à un événement et joindre une photo ou un acte.

> **Première visite ?** Si tu as reçu `Racines.html` et une sauvegarde `racines.json`, tu peux [ouvrir l’arbre immédiatement](#ouvrir-sans-installation). Pour retrouver tes changements automatiquement à chaque démarrage, suis le [guide Windows](#installer-racines-sur-windows).

## Choisir comment utiliser Racines

| Ce que tu veux faire | Ce qu’il te faut | Où vont tes modifications ? |
| --- | --- | --- |
| Consulter une copie ou faire quelques ajouts | Un navigateur et le fichier `Racines.html` ou un lien vers le site publié | Dans l’onglet. Clique sur **Exporter JSON** avant de le fermer. |
| Travailler régulièrement sur ton ordinateur | Un navigateur, Node.js 24 et le dossier du projet | Sur ton ordinateur, dès que tu enregistres dans l’application. |
| Modifier le code | L’installation locale, un éditeur et éventuellement Git | Le code et les données familiales sont séparés. |

**Le projet ne contient aucune donnée familiale.** Demande à la personne qui tient l’arbre de t’envoyer la dernière sauvegarde JSON par un canal privé. Un export GEDCOM de MyHeritage convient aussi pour commencer.

[Installation Windows](#installer-racines-sur-windows) · [Ouvrir son arbre](#ouvrir-son-arbre) · [Relancer Racines](#relancer-racines) · [Travailler à deux](#travailler-à-deux) · [Dépannage](#dépannage) · [Développement](#développement)

## Ouvrir sans installation

1. Si tu as reçu `Racines.html`, enregistre-le sur ton ordinateur et double-clique dessus. Si tu as reçu un lien vers le site publié, ouvre-le dans ton navigateur.
2. Clique sur **Choisir un fichier** et sélectionne la sauvegarde familiale. [Vérifie l’aperçu](#ouvrir-son-arbre) avant de continuer.
3. Après tes modifications, clique sur **Exporter JSON** et vérifie que le nouveau fichier apparaît dans tes téléchargements. À la prochaine ouverture, sélectionne ce fichier.

> Fermer ou actualiser la page peut faire perdre les modifications non exportées. Le fichier HTML contient l’application. Le fichier JSON contient l’histoire familiale.

## Installer Racines sur Windows

Ce guide part d’un ordinateur Windows 10 ou 11. Tu auras besoin d’Internet pour télécharger le projet et installer ses composants. Garde le dossier du projet au même endroit après l’installation.

### 1. Installer le seul outil nécessaire en plus du navigateur

Utilise un navigateur à jour, par exemple Edge, Chrome ou Firefox. **Node.js 24** permet de faire fonctionner Racines localement. Son installateur fournit aussi **npm**, l’outil qui installe les composants du projet.

1. Ouvre la [page officielle de téléchargement de Node.js](https://nodejs.org/fr/download). Sélectionne la version **24.x**, Windows et l’installateur **Windows Installer (.msi)**. Si la page propose une autre version, retrouve les [installateurs de la branche 24](https://nodejs.org/dist/latest-v24.x/).
2. Sur un PC Intel ou AMD classique, choisis le fichier qui finit par `-x64.msi`. Pour un PC Windows ARM, choisis `-arm64.msi`. En cas de doute, cherche **Type du système** dans les paramètres Windows.
3. Ouvre le fichier téléchargé et garde les options proposées, notamment npm. Les outils supplémentaires de compilation ne sont pas nécessaires pour ce guide.
4. Ferme les fenêtres de commande déjà ouvertes. Appuie sur **Windows + R**, écris `cmd`, puis appuie sur **Entrée**. Une fenêtre de commande s’ouvre.

Copie chaque ligne séparément et appuie sur **Entrée** après chacune.

```bat
node --version
npm --version
```

La première réponse doit commencer par `v24.`. La seconde doit être un numéro de version. Tu peux ensuite fermer cette fenêtre.

**Tu peux passer à l’étape suivante sans installer Git, Angular, Visual Studio Code, PHP, Symfony, PostgreSQL ou Docker.** Les composants Angular seront installés automatiquement dans le dossier du projet.

### 2. Récupérer le projet sans utiliser Git

Si tu as déjà reçu le dossier extrait, passe directement à l’étape 3.

1. Ouvre le [dépôt Racines sur GitHub](https://github.com/flaviojcq/family_tree). Si le dépôt est privé, connecte-toi au compte invité et accepte l’invitation.
2. Clique sur le bouton vert **Code**, puis **Download ZIP** ou **Télécharger le ZIP**.
3. Dans **Téléchargements**, fais un clic droit sur le fichier ZIP, puis clique sur **Extraire tout**.
4. Ouvre le dossier extrait, puis le sous-dossier `family_tree-main` si nécessaire. Cherche les fichiers `package.json` et `package-lock.json` à côté des dossiers `frontend` et `backend`.
5. Place ce dossier dans un emplacement local où tu peux écrire, par exemple un dossier `Racines` dans ton dossier utilisateur, hors des dossiers partagés.

Ne lance pas les commandes depuis l’archive ZIP. Il faut d’abord l’extraire.

### 3. Installer les composants du projet

1. Dans l’Explorateur de fichiers, ouvre le dossier qui contient **package.json**.
2. Clique dans la **barre d’adresse en haut**, là où s’affiche le chemin du dossier. Tu peux aussi appuyer sur **Alt + D**.
3. Tape `cmd` à la place du chemin et appuie sur **Entrée**. La fenêtre de commande s’ouvre directement dans le bon dossier.
4. Copie cette commande puis appuie sur **Entrée**.

```bat
npm ci
```

Le téléchargement peut prendre quelques minutes. Lorsque le chemin du dossier réapparaît et que tu peux écrire une nouvelle commande, vérifie qu’aucune ligne `npm error` ne signale un échec. Le dossier `node_modules` vient d’être créé. Laisse-le en place.

### 4. Lancer l’application

Dans la même fenêtre, exécute la commande suivante.

```bat
npm start
```

Attends que la ligne **Local** affiche une adresse. Ouvre cette adresse dans ton navigateur, généralement [http://localhost:4200/](http://localhost:4200/). Si un autre numéro est indiqué, utilise celui de la fenêtre.

**Laisse la fenêtre de commande ouverte pendant que tu utilises Racines.** Elle fait fonctionner le site sur ton ordinateur. Le mot `localhost` désigne ton propre ordinateur. Envoyer cette adresse à ton cousin ne lui donnera pas accès à ton arbre.

L’installation est réussie si tu vois **Ton histoire familiale** ou ton arbre déjà enregistré.

## Ouvrir son arbre

Clique sur **Choisir un fichier** au premier démarrage ou sur **Importer** si un arbre est déjà ouvert.

| Fichier | Quand le choisir |
| --- | --- |
| `racines.json` obtenu avec **Exporter JSON** | Pour reprendre le journal, les personnes, les documents et la source GEDCOM si elle existe. |
| `.ged` ou `.gedcom` | Pour partir d’un export généalogique, par exemple depuis MyHeritage. Privilégie l’encodage UTF-8. |

Lis l’aperçu. Vérifie le nombre de personnes et d’événements, les éventuels changements de liens et les fiches à vérifier. En cas de doute, clique sur **Annuler**.

- **Ouvrir l’arbre** permet de démarrer avec le fichier choisi.
- **Enrichir le journal** apparaît pour un GEDCOM compatible lorsque les identifiants et les noms concordent et que la source existante est absente ou identique. Cette option complète les anciens événements et ajoute les déclarations distinctes en conservant les fiches, les liens et les documents. Des variantes peuvent apparaître en double.
- **Remplacer l’arbre** remplace les fiches et le journal actuels. Fais d’abord un export JSON. Si tu voulais enrichir le journal et que cette option est absente, annule et vérifie le fichier choisi.

Le bouton **Source GEDCOM** restitue le texte importé en UTF-8. Les ajouts faits ensuite dans Racines sont dans l’export JSON. Conserve aussi le fichier GEDCOM original. Les images externes référencées par MyHeritage ne sont pas téléchargées automatiquement. Voir [les informations prises en charge](docs/gedcom.md).

## Relancer Racines

Les prochaines fois, seules trois étapes sont nécessaires.

1. Ouvre le même dossier que lors de l’installation, celui qui contient `package.json`. Tape `cmd` dans la barre d’adresse puis appuie sur **Entrée**.
2. Lance `npm start` et garde la fenêtre ouverte.
3. Ouvre l’adresse affichée. Ton dernier arbre local doit réapparaître sans nouvel import.

Pour arrêter Racines, termine tes modifications, vérifie que l’enregistrement est terminé, puis appuie sur **Ctrl + C** dans la fenêtre de commande. Confirme si Windows te le demande. Inutile de relancer `npm ci` à chaque utilisation.

## Explorer et compléter l’histoire familiale

- **Trouver une personne** — saisis un nom, une année ou un lieu dans l’annuaire. Clique sur la personne pour ouvrir sa fiche. Choisis **Voir son arbre** pour changer de point de départ.
- **Essayer sans risque** — sur l’accueil, clique sur **Découvrir un arbre d’exemple** pour parcourir une famille fictive. Clique sur **Quitter l’exemple** pour ouvrir ton fichier. L’aperçu d’import permet de choisir la première fiche à explorer.
- **Retrouver ton chemin** — les flèches près du nom restaurent les vues précédentes et suivantes, y compris les filtres et le zoom. La maison te ramène à ta personne de départ. Clique sur **?** pour consulter la légende, rejoindre une année de la frise, masquer les commandes ou passer en consultation sans modifier les fiches.
- **Rechercher** — sur téléphone, ouvre le répertoire avec la flèche à gauche. Sur ordinateur, tape **F**. Tu peux trier les personnes par date de naissance, nom ou proximité. Les favoris et consultations récentes restent disponibles le temps de la session. Une fiche permet aussi de suivre un chemin familial depuis la personne de départ, unions comprises.
- **Lire l’arbre** — passe de **Proches** à **Ancêtres** ou **Avec cousins**. Ajuste le nombre de générations. Survole une carte pour suivre sa lignée. Utilise **Recentrer** si tu perds ta position.
- **Découvrir une branche** — un bouton vert en forme de petit arbre apparaît en bas à droite si des parents, conjoints ou enfants sont absents de la vue. Survole-le pour connaître leur nombre. Clique dessus pour voir l’arbre de cette personne ou sur la carte pour lire sa fiche.
- **Reconnaître un ancêtre commun** — lorsque plusieurs branches remontent à la même personne, le badge **×2**, **×3** ou plus indique combien de fois elle apparaît dans la vue. Survole le badge pour repérer les autres cartes ou clique dessus pour les parcourir. Toutes ouvrent la même fiche. Le compteur en haut de l’arbre compte chaque personne une seule fois.
- **Choisir la présentation** — dans **Ancêtres** et **Avec cousins**, ouvre **Filtres → Ancêtres communs**. **Déployer les branches** suit chaque chemin séparément. **Regrouper les occurrences** réunit les chemins sur une seule carte. Si l’arbre demande plus de 2 000 cartes supplémentaires, Racines regroupe les occurrences et te propose de limiter les générations.
- **Lire un couple** — quand les deux sexes sont renseignés, l’homme apparaît à gauche et la femme à droite, y compris dans la frise et pour les unions multiples. Cette règle concerne les conjoints et les coparents.
- **Suivre une fratrie** — les enfants sont classés de l’aîné au plus jeune, les dates inconnues en dernier. Quand plusieurs branches se rejoignent, le placement peut privilégier la lisibilité des liens. Survole une carte pour suivre sa lignée en vert foncé.
- **Personnaliser l’arbre** — clique sur le pinceau en bas à gauche. Choisis des courbes ou des angles droits, la taille et le contenu des cartes, le fond et le thème de l’application. Le thème automatique suit ton appareil. Combine les formes, couleurs, liserés et symboles ou choisis **Aucune**. Les couleurs personnalisées s’appliquent aux hommes et aux femmes selon les informations de la fiche. Les personnes sans indication conservent une présentation neutre.
- **Afficher une photo** — choisis **Ajouter un portrait** dans la fiche et sélectionne une image. L’affichage des photos s’active automatiquement. **Changer le portrait** conserve les anciennes photos dans l’événement Portrait. Dans la version portable, exporte le JSON pour conserver tes ajouts.
- **Lire les angles droits** — les enfants des mêmes parents partagent une seule barre horizontale, même dans la frise. Chaque trait descend directement vers un enfant. L’arbre peut s’élargir pour laisser passer les traits.
- **Essayer un style** — le pinceau propose sept présentations. **Annuler** rétablit les réglages au moment de l’ouverture. **Style d’origine** restaure le rendu de Racines en conservant ton choix de mémorisation. Quand tu dézoomes, les détails diminuent pour laisser voir la structure. Désactive **Adapter les détails au zoom** pour afficher les mêmes informations à toutes les échelles.
- **Conserver le style** — coche **Mémoriser sur cet appareil** pour rouvrir l’application avec tes réglages. **Mes styles** permet aussi d’enregistrer plusieurs présentations nommées dans ce navigateur. Pour en partager une, choisis **Exporter le style**. Ton proche pourra charger le fichier `style-racines.json` depuis **Mes styles → Importer un style**. Ce fichier contient uniquement les réglages visuels. Pour transmettre les personnes et documents, utilise **Exporter JSON** dans l’en-tête.
- **Frise** — active ce bouton dans la vue de ton choix pour aligner les naissances par année. Le passé est en haut et l’année actuelle en bas. Survole une personne pour repérer son année à droite. Une carte en pointillés indique une naissance inconnue. La frise l’aligne sur l’année de naissance connue du conjoint. En cas d’unions multiples, elle privilégie le premier conjoint visible dont la date est renseignée. Sans ce repère, elle la place 25 ans avant l’aîné des enfants datés ou, à défaut, 25 ans après le plus jeune parent, sans dépasser l’année en cours. Ces estimations restent visuelles et ne modifient aucune fiche. La mini-carte est repliée au départ. Clique à nouveau sur **Frise** pour revenir aux générations.
- **Se déplacer** - fais glisser l’arbre à la souris ou au doigt. La molette zoome à l’endroit du pointeur. Tu peux aussi utiliser les boutons + et − ou les flèches du clavier après avoir cliqué sur le fond.
- **Se repérer** - la mini-carte en bas à droite montre les branches affichées. Le point orange indique la personne de départ et le cadre vert délimite la zone visible. Clique sur la carte pour rejoindre une branche ou fais glisser le cadre. Le chevron masque la carte. **Tout voir** ajuste le zoom à l’ensemble de la vue et **Recentrer** revient à la personne centrale de la vue à 100 %.
- **Raconter un événement** — ouvre une fiche, clique sur **Ajouter un événement**, puis renseigne les informations connues. Ajoute les autres personnes concernées pour partager le récit entre leurs fiches.
- **Joindre un document** — sélectionne un PDF ou une image JPEG, PNG ou WebP, jusqu’à 10 Mo par fichier. Conserve les originaux séparément.
- **Vérifier une divergence** — sous la recherche, clique sur **À vérifier**. Un compteur à zéro indique qu’aucune divergence suivie par l’application n’a été détectée. Une fiche signalée présente les valeurs à comparer.
- **Parcourir les récits** — ouvre **Journal familial** pour rechercher un événement ou filtrer par catégorie. Choisis **Chronologie** pour parcourir les décennies, **Liste** pour une vue compacte ou **Album** pour consulter les événements avec une image.

## Travailler à deux

**Chaque ordinateur possède sa propre copie.** GitHub distribue le code de Racines. Les changements apportés à l’arbre ne se synchronisent pas entre vous.

Pour éviter de perdre des ajouts, travaillez à tour de rôle sur la dernière sauvegarde.

1. La première personne clique sur **Exporter JSON** et renomme le fichier téléchargé, par exemple `racines-2026-12-22-01.json`.
2. Elle transmet le fichier en privé et attend le retour de l’autre personne avant de reprendre les modifications.
3. La seconde personne sauvegarde sa version actuelle, importe le fichier reçu, vérifie l’aperçu puis ajoute ses informations.
4. Elle exporte le résultat sous un nouveau nom, par exemple `racines-2026-12-22-02.json`, et le renvoie.

Si vous avez tous les deux modifié une copie de votre côté, **gardez les deux exports**. Racines ne fusionne pas automatiquement deux sauvegardes JSON. Comparez les ajouts avant de remplacer quoi que ce soit.

### Sauvegarde et confidentialité

En installation locale, Racines crée un dossier `private` à côté de `package.json`. Il contient `arbre.json` et, s’il y a des pièces jointes, le dossier `documents`. Copier uniquement `arbre.json` ne suffit pas pour transférer les documents.

- Pour partager une sauvegarde complète, utilise **Exporter JSON**. Ce fichier peut contenir des photos, des notes privées et le texte du GEDCOM.
- Avant une mise à jour ou un remplacement, arrête Racines et copie aussi tout le dossier `private` dans un emplacement privé hors du projet. Les copies automatiques `avant-import.json` et `avant-migration.json` ne constituent pas un historique.
- Ne publie jamais de données familiales sur GitHub, dans les fichiers du site ou dans un lien public.

### Mettre à jour une installation téléchargée en ZIP

1. Exporte le JSON, arrête Racines et sauvegarde le dossier `private`.
2. Télécharge et extrais la nouvelle version dans **un autre dossier**. Garde l’ancienne version le temps des vérifications.
3. Copie le dossier `private` sauvegardé à côté du nouveau `package.json`. Si un dossier `private` existe déjà à cet endroit, vérifie que tu es bien dans un dossier neuf avant de continuer.
4. Depuis le nouveau dossier, lance `npm ci`, puis `npm start`. Vérifie les personnes, quelques événements et l’ouverture d’une pièce jointe.

## Dépannage

| Ce que tu vois | Ce que tu peux faire |
| --- | --- |
| « node » ou « npm » n’est pas reconnu | Ferme puis rouvre la fenêtre de commande après l’installation. Vérifie `node --version` et `npm --version`. |
| Windows indique que `npm.ps1` est bloqué | Ouvre l’invite de commandes avec `cmd` dans la barre d’adresse du dossier. Aucune modification des règles Windows n’est nécessaire. |
| `package.json` introuvable ou erreur `ENOENT` | Tape `dir` et cherche `package.json`. Si tu ne le vois pas, vérifie le sous-dossier extrait. Ne lance pas les commandes dans `frontend`. |
| `npm ci` ne trouve pas `package-lock.json` | Vérifie que le ZIP est entièrement extrait et que les deux fichiers `package` sont présents. |
| `ng` n’est pas reconnu | Relance `npm ci` dans le bon dossier et vérifie que la commande se termine sans erreur avant de lancer `npm start`. |
| Le port 4200 est occupé | Vérifie si Racines est déjà ouvert dans une autre fenêtre. Si un autre programme utilise le port, lance `npm start -- --port 4300` puis ouvre [localhost:4300](http://localhost:4300/). |
| Le navigateur refuse la connexion | Vérifie que la fenêtre de commande est ouverte, que le démarrage est terminé et que l’adresse correspond à celle affichée. |
| L’arbre habituel ne s’ouvre plus | Vérifie que tu as lancé Racines depuis le bon dossier et que `private/arbre.json` y est présent. Si tu as ouvert le fichier HTML, relance plutôt l’installation locale. |
| Les accents sont illisibles ou l’import est refusé | Garde l’original et crée un nouvel export GEDCOM en UTF-8. Note le message d’erreur et le numéro de ligne éventuel. |
| Une sauvegarde a changé dans un autre onglet | Préserve tes saisies avant de recharger. Ferme les autres onglets de Racines et vérifie la dernière version enregistrée. |

Si tu demandes de l’aide, indique la commande saisie et le message d’erreur. Masque les noms, dates personnelles et chemins privés sur les captures.

## Développement

Cette partie concerne les personnes qui souhaitent modifier ou publier l’application.

| Technologie | Utilisation |
| --- | --- |
| Node.js 24 et npm | Installation, serveur local, accès aux fichiers privés et tests |
| Angular 21, TypeScript et RxJS | Interface, état de l’application et interactions |
| ESLint, Angular ESLint et Prettier | Analyse et mise en forme du code |
| Node Test Runner, Vitest, jsdom et Playwright | Tests métier, stockage et parcours dans le navigateur |
| PHP et Doctrine | Modèle préparatoire pour une future API Symfony. Aucune base PostgreSQL ni API PHP à lancer actuellement. |

Les commandes npm s’exécutent à la racine du dépôt. Sur macOS ou Linux, utilise le Terminal dans ce dossier avec Node.js 24 et npm. Les commandes npm sont les mêmes que sous Windows.

| Commande | Effet |
| --- | --- |
| `npm ci` | Installe les versions enregistrées dans le fichier de verrouillage |
| `npm start` | Démarre Angular et le service local de stockage |
| `npm run check` | Vérifie le code, lance les tests Node et Vitest, compile l’application et teste l’interface avec jsdom |
| `npm run format` | Applique les règles de mise en forme |
| `npm run build` | Produit le site dans `dist/racines/browser` et le fichier autonome `dist/Racines.html` |
| `npx playwright install chromium --only-shell` | Installe le navigateur utilisé pour les tests de bout en bout |
| `npm run test:e2e` | Teste le dernier fichier HTML compilé dans Chromium. Lancer `npm run check` ou `npm run build` auparavant. |

Pour fournir une version sans installation à un proche, lance `npm run build` puis transmets `dist/Racines.html`. Transmets séparément l’export JSON par un canal privé.

La publication GitHub Pages reste manuelle. Choisir GitHub Actions comme source de Pages et lancer le workflow **Publier Racines**. Seul le dossier `dist/racines/browser` est publié.

### Documentation du projet

- [Architecture et stockage local](docs/architecture.md)
- [Import GEDCOM et limites du lecteur](docs/gedcom.md)
- [Conventions de développement](docs/conventions.md)
- [Modèle Doctrine et préparation de Symfony](backend/README.md)
