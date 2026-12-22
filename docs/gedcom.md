# Contrat d’import GEDCOM

Le lecteur conserve le texte décodé dans le champ optionnel `gedcom` de l’archive version 1. La restitution en UTF-8 peut différer des octets initiaux, notamment pour le BOM et les encodages historiques. Conserver le fichier original pour un archivage à l’octet près.

## Informations interprétées

- Personnes et familles avec identifiants, premier nom, prénoms, patronyme, sexe et liens HUSB, WIFE et CHIL des enregistrements FAM.
- Naissances, décès, mariages, divorces, baptêmes, professions, études, résidences, migrations, faits, événements libres et autres catégories listées dans le lecteur.
- Dates textuelles, lieux, notes, continuations CONT et CONC, références NOTE et titres et pages des citations SOUR les plus simples.
- Plusieurs déclarations de naissance ou de décès peuvent coexister. À la création, seuls les champs sans ambiguïté sont renseignés sur la fiche. Toutes les déclarations restent dans le journal. Aucune modification du journal ne remplace ces champs.

## Limites

Ce lecteur ne couvre pas toute la norme. Les sources complexes, les noms alternatifs, les extensions privées, les médias et les détails de filiation restent partiellement ou entièrement dans le texte. Les chemins de fichiers ne déclenchent aucun accès. La liste de balises de l’aperçu est indicative. Une balise reconnue ne garantit pas l’interprétation de tous ses sous-champs.

Le lecteur accepte UTF-8, UTF-16 avec BOM et ANSI déclaré, interprété comme Windows-1252. Il refuse ANSEL, les séquences de caractères illisibles, les sauts de niveau, les identifiants dupliqués et les références de personne manquantes dans une famille. Les dates ne sont pas normalisées pour le stockage.

## Enrichissement

L’option apparaît pour un GEDCOM si tous les identifiants et noms normalisés concordent et si aucune autre source GEDCOM différente n’est attachée. Elle ne modifie pas les liens. Un nom proche ou un patronyme commun ne suffit jamais à fusionner deux personnes.

Le rapprochement compare catégorie, titre, date, lieu, récit et identifiants des participants. Une naissance ou un décès généré par l’ancien lecteur peut recevoir un lieu ou un récit manquant si le titre et la date concordent. Les variantes incompatibles restent distinctes. Les documents déjà attachés restent liés à leur événement.

Une alerte signale les libellés différents et les déclarations vitales multiples. Des variantes d’écriture peuvent donc justifier une vérification sans constituer une erreur. La comparaison porte sur les fiches et le journal, pas sur une nouvelle analyse permanente du texte source.
