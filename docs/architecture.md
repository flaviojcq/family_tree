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
