# Racines

Arbre généalogique et journal familial en français. Angular affiche les personnes, les branches, les événements partagés et les pièces jointes. Le stockage actuel fonctionne sans base de données.

## Démarrer

Avec Node 24, lancer les commandes à la racine du dépôt.

```sh
npm ci
npm start
```

Ouvrir l’adresse locale indiquée. Après une mise à jour des chemins ou du serveur local, redémarrer `npm start`. Si une archive existe, elle s’ouvre automatiquement. Sinon, choisir un fichier GEDCOM ou JSON. Les personnages fictifs sont réservés aux tests.

## Importer sans perdre une histoire existante

1. Sauvegarder tout le dossier `private/` hors du dépôt et télécharger un export JSON avant une opération importante.
2. Choisir le GEDCOM original puis vérifier le nombre de personnes et d’événements, les changements de liens et les balises partiellement interprétées.
3. Choisir **Enrichir le journal** pour compléter un ancien import compatible. Les fiches, les liens et les pièces actuelles sont conservés. Une variante peut créer un événement distinct. Comparer les compteurs avant confirmation.
4. **Remplacer l’arbre** remplace les fiches et le journal. Annuler si les personnes ou les identifiants ne correspondent pas.
5. Le filtre **À vérifier** regroupe les fiches signalées. Les avertissements décrivent les valeurs divergentes sans décider laquelle est correcte.

Le bouton **Source GEDCOM** restitue le texte importé en UTF-8. Il ne contient pas les modifications ultérieures. Le JSON portable contient les modifications, les documents et la source si elle existe. Voir [le contrat GEDCOM](docs/gedcom.md).

## Stockage et confidentialité

- Sur le serveur de développement local, les changements validés sont enregistrés dans `private/arbre.json` et les documents dans `private/documents/`. Les fichiers de secours `avant-import.json` et `avant-migration.json` ne constituent pas un historique.
- Sur GitHub Pages et dans `dist/Racines.html`, les données restent en mémoire. Exporter le JSON avant de fermer la page. Deux navigateurs ne partagent pas leurs modifications.
- Garder toutes les données personnelles dans `private/` ou hors du dépôt. Ne jamais copier d’archive familiale dans le frontend, les tests ou les artefacts publiés. Le GEDCOM peut contenir des notes privées et des chemins locaux.
- Le workflow Pages reste manuel et ne publie que `dist/racines/browser`. Configurer GitHub Actions comme source de Pages pour l’utiliser.

## Vérifier

| Commande | Contrôles |
| --- | --- |
| `npm run check` | ESLint, Prettier, tests Node et Vitest, compilation Angular, interface jsdom |
| `npx playwright install chromium --only-shell` | Installation du navigateur pour les tests |
| `npm run test:e2e` | Test Chromium sur la dernière compilation autonome |
| `npm run format` | Mise en forme du code |
| `npm run build` | Site statique et fichier HTML autonome |

Voir [architecture](docs/architecture.md), [conventions](docs/conventions.md) et [modèle Doctrine](backend/README.md).
