# Revue de l'interface — 6 décembre 2026 (v5.25.0)

Revue faite selon la méthode publiée d'Impeccable (impeccable.style, licence Apache 2.0) : un **audit technique** (accessibilité, performance, thèmes, adaptation au téléphone, cohérence) et une **critique de conception** (les dix heuristiques de Nielsen). Le détecteur automatique d'Impeccable n'a pas été installé ; à la place, un script maison a passé **toutes les pages** (28), sur **téléphone (390 px) et bureau (1 280 px)**, en **clair et en sombre**, avec les données des captures de référence : contraste de chaque texte, taille de chaque cible cliquable, débordement horizontal, boutons sans nom, champs sans étiquette, ordre des titres, focus clavier (30 tabulations sur trois pages). Puis lecture des captures des écrans principaux (Aujourd'hui, Factures, fiche du voyage, Commandes, Direction, mode chauffeur).

Revue en un seul passage (sans les deux relecteurs indépendants que prévoit la méthode).

## Audit technique

| # | Dimension | Avant | Après | Constat principal |
|---|-----------|:-----:|:-----:|-------------------|
| 1 | Accessibilité | 2 | 3 | Six textes sous 4,5:1, deux champs de recherche sans étiquette, « Annuler » des messages à 2:1 en sombre → corrigés. Restent : titres qui sautent un niveau (H1 → H3) sur trois pages, boutons de zoom de la carte à 30 px. |
| 2 | Performance | 3 | 3 | Pas de compilation, tout en cache hors ligne, carte chargée à la demande. Une centaine de scripts (108) chargés au démarrage : sans effet une fois en cache, à regrouper un jour si le premier chargement devient lent. |
| 3 | Thèmes | 3 | 3 | Jetons complets, sombre automatique ou forcé. Quelques couleurs écrites en dur (étiquettes de la carte, pastilles blanches). |
| 4 | Téléphone et écrans | 2 | 3 | **Page d'accueil qui défilait sur le côté** (téléphone et bureau) ; carte Direction qui dépassait de 15 px ; taille des chiffres sur téléphone jamais appliquée ; cibles de 32 px → corrigés. |
| 5 | Cohérence | 3 | 3 | Système sobre et cohérent. Écarts : un dégradé bleu-violet (retiré), bordures épaisses d'un seul côté sur quatre composants, chevrons en caractères (›). |
| | **Total** | **13/20** | **15/20** | Acceptable → Bon |

## Critique de conception (après corrections)

| # | Heuristique | Note | Constat |
|---|-------------|:----:|---------|
| 1 | État du système visible | 3 | Sauvegarde, hors ligne, « À faire maintenant », frise des étapes. La pastille rouge « Jamais sauvegardé » reste affichée en permanence tant qu'aucun export n'est fait. |
| 2 | Langage du métier | 4 | DUM, EACCE, TIR, Tanger Med, Algeciras, MAD et euro : le vocabulaire du transporteur, en français et en arabe. |
| 3 | Contrôle et liberté | 3 | « Annuler » après une action, « Plus tard », suppressions protégées. |
| 4 | Cohérence et standards | 3 | Mêmes boutons, cartes et pastilles partout. Verbes d'action variables pour une même chose (Ouvrir, Voir, Traiter). |
| 5 | Prévention des erreurs | 3 | Glisser pour confirmer (chauffeur), numérotation des factures protégée, avoir proposé au lieu d'une suppression. |
| 6 | Reconnaître plutôt que se souvenir | 3 | Icônes avec libellés. Ligne de facture à sept actions de même poids. |
| 7 | Souplesse et rapidité | 3 | Recherche ⌘K, bouton « + », « Tout facturer ». |
| 8 | Sobriété | 2 | Page d'accueil très longue : sur téléphone, environ quatre écrans d'indicateurs avant la carte « À traiter ». |
| 9 | Récupération après erreur | 3 | Messages d'erreur en tête de formulaire, en français clair. |
| 10 | Aide | 3 | Mise en service pas à pas, assistant de démarrage, notes sous les champs. |
| | **Total** | **30/40** | |

**Spécificité** : l'interface est faite pour ce métier (frise des passages au port, « À faire maintenant », glisser pour confirmer, montants en deux devises) ; rien ne ressemble à un gabarit générique. Le style reprend celui des réglages d'un téléphone, choix assumé pour un outil qui doit paraître familier.

**Ce qui marche** : la fiche du voyage (une seule chose à faire, en grand, avec qui la fait) ; le mode chauffeur (gros boutons, un geste pour confirmer, rien d'autre) ; le thème sombre, soigné jusque dans les champs.

## Constats et suite donnée

| Réf. | Gravité | Constat | Suite |
|------|---------|---------|-------|
| A1 | P1 | Aujourd'hui : dans « À traiter », le texte de l'alerte urgente était écrasé (un mot par ligne) et ses boutons (« Traiter ») sortaient de l'écran ; toute la page défilait sur le côté, au téléphone comme au bureau. | **Corrigé** : les boutons passent sous le texte quand la place manque. |
| A2 | P1 | Direction : l'alerte « La trésorerie passe sous zéro le… » était découpée en colonnes étroites. | **Corrigé** : un seul paragraphe. |
| A3 | P1 | Direction (téléphone) : une case dépassait de l'écran ; le bouton « Saisir le solde en banque » sortait de sa case. | **Corrigé**. |
| A4 | P1 | Contraste sous 4,5:1 : jours du week-end du planning, compteurs des filtres, sous-lignes sur fond bleu ou orange doux, voyages « à vide » (texte grisé par opacité), « Annuler » des messages en sombre (2:1). | **Corrigé** : gris discret un peu plus foncé (`#636368`), plus d'opacité sur du texte, couleur dédiée pour « Annuler ». Le script ne trouve plus aucun texte sous le seuil. |
| A5 | P1 | Recherche de la nomenclature et des gares de péage : pas d'étiquette pour les lecteurs d'écran. | **Corrigé** (et traduit en arabe). |
| A6 | P2 | Téléphone : petits boutons, filtres et onglets à 32-35 px de haut. | **Corrigé** : 40 px au moins sur les écrans tactiles, pour toutes les cibles de l'application sauf les boutons de la carte (Leaflet), les jours du graphique de trésorerie et trois lignes « Réglages… » repliables. |
| A7 | P2 | Téléphone : la taille réduite des chiffres des indicateurs n'était jamais appliquée (écrasée par une règle plus loin). | **Corrigé**. |
| A8 | P2 | Téléphone : les onglets qui ne tiennent pas (Voyages en a neuf) disparaissaient au bord sans indice. | **Corrigé** : le bord s'estompe tant qu'il en reste (navigateurs récents). |
| A9 | P2 | Notifications : chaque nouveau message était un paragraphe entier en gras bleu. | **Corrigé** : point bleu, texte normal. |
| A10 | P3 | Numéros coupés au tiret (FAC-2026-␤0112, CMD-…, plaques), « livre dans 2 ␤j ». | **Corrigé** dans les tableaux et la carte « Retours à trouver ». Restent quelques numéros dans du texte courant. |
| A11 | P3 | Icône de l'assistant en dégradé bleu-violet (le seul de l'application). | **Corrigé** : fond bleu doux comme les autres icônes. |
| C1 | P1 | Accueil : la carte « À traiter » (l'urgent) est sous deux blocs d'indicateurs (14 cases, dont le chiffre d'affaires deux fois) ; sur téléphone, environ quatre écrans à faire défiler. | **Réglé en v5.27** : « À traiter » et « Aujourd'hui et demain » en tête ; dessous, les passages au port et les retours à trouver, puis six chiffres clés (« Voir tous les chiffres » pour les autres ; aucun chiffre d'argent pour les profils sans les prix), les notifications, les prévisions, les conseils et le graphique. Le bloc « L'entreprise ce mois-ci » ne garde que les anomalies. Mesuré avec les données d'exemple : « À traiter » à 457 px au téléphone au lieu de 3 984 ; 5,7 écrans au lieu de 7,4. |
| C2 | P2 | Ligne de facture : sept actions de même poids ; « Encaisser » ne ressort pas. | **Réglé en v5.27** : « Encaisser » vient en premier et seul en bleu sur toute facture à encaisser ; « Relance » ensuite si elle est en retard, puis « Envoyer » en secondaire (en bleu, il le serait resté pour toujours sur une facture remise autrement). |
| C3 | P2 | Notifications longues (jusqu'à huit lignes : étape, explication, étape suivante). | **Réglé en v5.27** : deux lignes au plus ; « Lire la suite » (seulement si le texte est coupé) déplie sur place, « Réduire » replie. |
| C4 | P3 | Bordures épaisses d'un seul côté (cartes des opérations, traversées, bateau réservé, « Ensuite »). | Dette notée dans `DESIGN.md` ; pas de nouvelle. |
| C5 | P3 | Titres qui sautent un niveau (H1 → H3) dans les états vides et la fiche du voyage. | À reprendre (l'accueil n'a plus l'état vide « Rien de prévu », remplacé par une ligne en v5.27). |

## Ce qui a été laissé de côté

- Boutons de zoom de la carte (Leaflet, 30 px) et petites lignes « Réglages… » repliables : seules sur leur ligne, elles respectent le minimum de 24 px.
- Les zones de survol des jours du graphique de trésorerie (4 px) : aide au survol, la même information est dans la liste dessous.

## Système de conception

Le système existant est décrit dans [`DESIGN.md`](../DESIGN.md) (jetons, typographie, composants, règles à suivre) pour que les prochains écrans restent cohérents.
