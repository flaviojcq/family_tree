# Modèle Doctrine préparatoire

Aucune API PHP ne tourne pendant le démarrage Angular. Les entités préparent la future intégration Symfony. Installer PHP 8.3 avec PDO SQLite et Composer, puis exécuter `composer install` et `php tests/mapping.php` dans ce répertoire. Ce contrôle valide les associations et crée un schéma SQLite en mémoire.

- FamilyTree délimite les données. Un identifiant interne de personne est distinct de la référence GEDCOM unique dans cet arbre.
- Person conserve les déclarations de la fiche dans cardFacts indépendamment du journal.
- GedcomSource conserve le contenu décodé et la date d’import.
- LifeEvent appartient à un arbre, peut référencer une source et peut concerner plusieurs personnes du même arbre. Un événement vital ne peut avoir qu’un participant. Plusieurs déclarations concurrentes peuvent exister.
- EventDocument référence une pièce privée rattachée à un événement.

## Étapes avant la mise en service

Prévoir des relations de filiation qualifiées, les unions et rôles de participation, les citations par événement et les documents réutilisables. Définir les comptes, les rôles par arbre et les autorisations de lecture des pièces avant toute exposition réseau. Tester les migrations PostgreSQL et la reprise des identifiants, déclarations, relations et fichiers sur une copie. Conserver un export portable de secours. L’application pourra ensuite sélectionner un autre adaptateur ArchiveRepository.
