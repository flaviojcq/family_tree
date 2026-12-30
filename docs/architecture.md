# Architecture de Racines

Le dépôt regroupe un frontend Angular et un modèle PHP préparatoire. Les commandes npm, le fichier de verrouillage et la configuration Angular restent à la racine pour conserver le démarrage existant.

## Frontend

Les chemins suivants partent de `frontend/src/app`.

| Répertoire | Responsabilité |
| --- | --- |
| `domain` | Contrats, validation de l’archive, personnes, événements, chronologie et comparaison des déclarations |
| `domain/gedcom` | Décodage structurel du texte et interprétation des enregistrements |
| `domain/genealogy` | Traversée, ordre des familles, réservation des branches, espacement des cartes et tracé |
| `application` | Coordination de la session, import, enrichissement et commandes du journal |
| `infrastructure` | Adaptateur local, documents, préférences et lecture des fichiers |
| `features` | Arbre, annuaire, profils, journal et éditeur |

Le domaine TypeScript est utilisable par Node et Angular. ESLint interdit les imports Angular et les dépendances vers les couches externes dans ce répertoire. Les fichiers exécutés directement par Node précisent l’extension TypeScript des imports de valeurs.

## Flux

1. Le fichier est décodé puis validé. L’aperçu conserve un candidat en mémoire sans toucher à l’archive courante.
2. La commande choisie prépare la nouvelle archive. En local, les documents sont écrits avant les métadonnées. Le nouvel état devient visible après confirmation du serveur.
3. Les cartes et les alertes sont calculées à partir des déclarations. Une modification du journal ne modifie ni le texte GEDCOM ni les champs historiques.
4. Le moteur généalogique reçoit les cartes et une personne de départ. Le placement réserve les deux côtés de la famille avant de réduire les croisements. Le tracé emploie les dimensions de `geometry.ts`.
5. L’export portable ajoute une table de fichiers encodés en Base64. À la réouverture, les fichiers reçoivent de nouveaux identifiants.

## Placement et ancêtres communs (0.3.0)

Une `TreeOccurrence` référence la fiche `Person` d’origine. Sa clé graphique et les clés de ses parents sont locales à la vue. Elles servent au placement, aux liens et au survol. Seul l’identifiant de la personne sert à ouvrir sa fiche et à compter les personnes distinctes. Les occurrences ne sont jamais exportées.

En mode déployé, chaque chemin ascendant est parcouru jusqu’à la profondeur choisie. Les branches latérales restent attachées à la première occurrence disponible. Une boucle de filiation provoque un avertissement et conserve le mode groupé. Au-delà de 2 000 occurrences supplémentaires, le moteur revient également au mode groupé pour borner la consommation mémoire.

Le placement commence par l’ordre des naissances. Le module `branch-spacing.ts` espace les couples et les fratries sans déplacer un conjoint isolément. Si des segments horizontaux se recouvrent, le moteur compare deux variantes supplémentaires. Il conserve l’ordre chronologique à score égal. Le score de `placement-quality.ts` estime les conflits de raccordements horizontaux, sans garantir l’absence de tout croisement. Chaque intervalle entre générations utilise une seule hauteur de raccordement. Dans toutes les vues, les liens vers les enfants utilisent au choix des courbes de Bézier cubiques ou des segments à angles droits avec un liseré pour distinguer les croisements. Hors frise, les liens longs empruntent un passage vertical libre à chaque génération intermédiaire.

En mode angles droits, `square-links.ts` calcule le point commun des parents et une seule barre par groupe d’enfants ayant les mêmes parents visibles. Chaque enfant reçoit uniquement une descente verticale depuis cette barre. Le survol limite la barre au trajet sélectionné. Dans la frise, la barre est placée avant le bord supérieur de la première carte enfant en évitant autant que possible les autres cartes et les barres voisines. Si la chronologie est incohérente, les dates sont conservées et la barre peut passer au-dessus des parents.

Le module `square-spacing.ts` réserve une colonne pour chaque descente en décalant les cartes vers la droite. La largeur et le point de centrage suivent ces décalages. La mini-carte utilise les mêmes positions et les mêmes chemins que la vue principale.

## Apparence

Le panneau `appearance.component` modifie les options de `AppearanceStore` indépendamment des filtres généalogiques. Le thème s’applique à la racine de l’application. La taille des cartes est appliquée aux coordonnées, aux dimensions des cartes et à l’échelle de la frise. Les liaisons et la mini-carte utilisent cette même géométrie.

Les options restent en mémoire ou, sur demande, dans la clé locale `racines.appearance`. Le fichier familial ne contient aucun réglage visuel. Le module `portraits.ts` charge à la demande la première image d’un événement individuel intitulé « Portrait » et libère les URL temporaires en quittant la vue.

## Contrat local

Seul le serveur de développement charge `local-proxy.mjs`, qui redirige les requêtes vers un service Node sur l’interface de bouclage.

| Opération | Rôle |
| --- | --- |
| GET /api/racines | Archive avec ETag ou 204 en l’absence de fichier |
| PUT /api/racines | Métadonnées limitées à 32 Mio, remplacement par renommage |
| PUT /api/racines/documents/{id} | Fichier limité à 10 Mio |
| GET /api/racines/documents/{id} | Pièce référencée dans l’archive courante |

Le client envoie If-Match avec la révision lue ou If-None-Match avec * pour la création. Le service refuse une écriture sans condition avec 428 et une condition non satisfaite avec 412. La coordination ne couvre qu’une instance du serveur. Un échec après le transfert peut laisser une pièce non référencée. Les sauvegardes peuvent en avoir besoin.

La version 1 accepte toujours les anciens tableaux de personnes. Les événements vitaux sont alors reconstruits à la lecture. La première écriture sauvegarde le tableau initial avant migration. Une archive structurée contient `version`, `people`, `events` et éventuellement `gedcom`. Ne pas réouvrir une archive enrichie dans un ancien client qui ne connaît pas la source.
