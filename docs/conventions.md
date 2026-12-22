# Conventions de développement

## Nomenclature

| Élément | Convention | Exemple |
| --- | --- | --- |
| Dossiers et fichiers TypeScript | anglais, kebab-case et rôle explicite | `family.store.ts`, `row-spacing.ts` |
| Composants Angular | PascalCase avec suffixe Component et trois fichiers voisins | `ProfileComponent` |
| Types et entités | nom singulier en PascalCase | `LifeEvent` |
| Fonctions | verbe en camelCase | `readGedcom`, `reviewEvidence` |
| États dérivés | nom qui décrit le résultat | `warnings`, `participants` |
| Tests | scénario et résultat attendu en français | `un changement de date laisse la fiche intacte` |

## Lecture et maintenance

Une fonction porte une intention. Viser 10 à 30 lignes et extraire les phases distinctes si le lecteur doit suivre plusieurs responsabilités. Réserver les noms courts aux coordonnées et indices locaux. Préférer les retours anticipés, le typage strict, les paramètres nommés pour les opérations complexes et les objets non mutés aux frontières du domaine.

Les composants gèrent le rendu et les interactions. Les calculs généalogiques ignorent le DOM. Les adaptateurs isolent le stockage et les API du navigateur. Les commentaires expliquent une contrainte métier ou une décision de calcul. Garder les textes destinés à la famille en français.

## Avant un commit

1. Ajouter un scénario fictif qui reproduit le problème. Pour un import, vérifier aussi la relecture du JSON.
2. Exécuter `npm run check` puis `npm run test:e2e` après toute modification de parcours.
3. Vérifier `git status --short`, puis `git diff --cached --check` et le contenu de l’index. Ne jamais utiliser un export familial comme fixture.
4. Isoler les changements indépendants. Préfixer les messages par `fix`, `feat`, `refactor`, `test`, `docs` ou `ci` avec le domaine concerné.
