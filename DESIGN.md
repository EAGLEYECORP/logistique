---
name: Logistique Fret
description: Gestion du transport routier Maroc ⇄ Europe, hors ligne d'abord, en français et en arabe.
colors:
  primary: "#0060c0"
  primary-dark: "#5cadff"
  primary-fill-dark: "#0a6ed1"
  on-primary: "#ffffff"
  bg: "#f5f5f7"
  surface: "#ffffff"
  surface-2: "#f2f2f5"
  text: "#1d1d1f"
  text-2: "#424245"
  muted: "#636368"
  bg-dark: "#000000"
  surface-dark: "#1c1c1e"
  surface-2-dark: "#2c2c2e"
  text-dark: "#f5f5f7"
  text-2-dark: "#d1d1d6"
  muted-dark: "#98989d"
  ok: "#15702f"
  ok-dark: "#30d158"
  warn: "#9a5000"
  warn-dark: "#ff9f0a"
  danger: "#c20012"
  danger-dark: "#ff7b73"
  danger-fill: "#c20012"
  info: "#5451d6"
  info-dark: "#a09eff"
typography:
  title:
    fontFamily: "General Sans, Noto Sans Arabic, -apple-system, Segoe UI, Roboto, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  card-title:
    fontFamily: "General Sans, Noto Sans Arabic, system-ui, sans-serif"
    fontSize: "1.06rem"
    fontWeight: 600
    letterSpacing: "-0.01em"
  figure:
    fontFamily: "Noto Sans Arabic, -apple-system, SF Pro Text, Inter, Segoe UI, Roboto, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  body:
    fontFamily: "Noto Sans Arabic, -apple-system, SF Pro Text, Inter, Segoe UI, Roboto, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.005em"
  label:
    fontFamily: "Noto Sans Arabic, -apple-system, Segoe UI, Roboto, system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 600
  section:
    fontFamily: "Noto Sans Arabic, -apple-system, Segoe UI, Roboto, system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 700
    letterSpacing: "0.06em"
rounded:
  sm: "12px"
  md: "18px"
  pill: "999px"
spacing:
  esp-1: "4px"
  esp-2: "8px"
  esp-3: "12px"
  esp-4: "16px"
  esp-5: "24px"
  esp-6: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    padding: "9px 16px"
    height: "40px"
  button-ghost:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "9px 16px"
    height: "40px"
  button-small:
    rounded: "{rounded.pill}"
    padding: "5px 10px"
    height: "32px"
  button-driver:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "16px"
    padding: "14px 22px"
    height: "56px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "20px"
  tile:
    backgroundColor: "{colors.surface-2}"
    rounded: "14px"
    padding: "12px 14px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
    height: "42px"
  badge:
    rounded: "{rounded.pill}"
    padding: "3px 10px"
---

# Design System: Logistique Fret

Les valeurs ci-dessus sont celles de `style.css` (jetons `--…` de `:root` et des deux blocs sombres). Si les deux divergent, `style.css` fait foi et ce fichier est à corriger.

## Overview

**Creative North Star : « Le carnet de bord »**

L'application est le carnet de bord d'une petite entreprise de transport entre le Maroc et l'Europe : on l'ouvre au bureau à Agadir ou en Allemagne, au port de Tanger Med, dans la cabine. Elle doit se lire d'un coup d'œil, sur un téléphone, avec une main, en plein soleil ou la nuit, en français ou en arabe. Le décor ne sert à rien ici : chaque couleur dit un état, chaque carte une chose à savoir ou à faire, chaque bouton nomme son action.

Le style est sobre et familier, proche des réglages d'un téléphone : fond gris très clair, cartes blanches arrondies, un seul bleu pour agir, des pastilles de couleur pour les états. La densité est celle d'un outil de travail : beaucoup d'informations par écran sur le bureau, une colonne et de grosses cibles sur le téléphone, et un **mode chauffeur** à part, réduit à quelques gros boutons et à un geste « glisser pour confirmer ».

**Key Characteristics:**
- Un seul accent (le bleu `#0060c0`), réservé aux actions principales, à la sélection et à l'étape en cours.
- États toujours en couleur douce + texte coloré (vert, orange, rouge, violet), jamais en aplat criard.
- Chiffres alignés (`tabular-nums`), montants en MAD avec l'euro en dessous.
- Thème clair et sombre complets (préférence du système, ou forcé dans les Réglages).
- Français de gauche à droite, arabe de droite à gauche (propriétés logiques `inset-inline-*`, `margin-inline-*`).
- Hors ligne d'abord : aucune police ni image chargée d'internet (polices dans `vendor/fonts/`).

## Colors

Une palette de neutres d'Apple, un bleu d'action, quatre couleurs d'état ; chaque couleur existe en version « texte » et en version « fond doux » (`-soft`), et en clair comme en sombre.

### Primary
- **Bleu d'action** (`#0060c0` ; `#5cadff` en texte sombre, `#0a6ed1` en aplat sombre) : bouton principal, onglet actif de la barre du bas, étape en cours de la frise, liens. Son fond doux `--primary-soft` porte « À faire maintenant », les encadrés d'information et la sélection.

### Neutral
- **Fond** (`#f5f5f7` / `#000000`) : le fond de page, sous les cartes.
- **Surface** (`#ffffff` / `#1c1c1e`) : cartes, fenêtres, champs.
- **Surface 2** (`#f2f2f5` / `#2c2c2e`) : tuiles à l'intérieur d'une carte (`.trav`), contrôles segmentés, survol ; en sombre, fond des champs.
- **Texte** (`#1d1d1f` / `#f5f5f7`), **texte secondaire** (`#424245` / `#d1d1d6`) : titres et contenu.
- **Discret** (`#636368` / `#98989d`) : dates, légendes, sous-lignes (`.sub`). Réglé pour garder au moins 4,8:1 sur toutes les surfaces teintées claires.
- **Bordure** (`rgba(0,0,0,.08)` / `rgba(255,255,255,.1)`) : un trait d'un pixel autour des cartes et entre les lignes.

### États
- **Vert** (`#15702f` / `#30d158`) : fait, payé, à jour, marge positive.
- **Orange** (`#9a5000` / `#ff9f0a`) : à surveiller, bientôt dû, en attente.
- **Rouge** (`#c20012` / `#ff7b73`) : urgent, en retard, négatif, suppression.
- **Violet** (`#5451d6` / `#a09eff`) : information neutre (conseils, attentes).

### Named Rules
**La règle de la couleur qui parle.** Une couleur d'état ne s'emploie que pour un état. Le bleu ne décore pas : s'il est sur l'écran, il désigne ce sur quoi on agit ou ce qui est en cours.

**La règle du texte lisible.** Le texte secondaire passe par `--muted` ou `--text-2`, jamais par une opacité réduite : une opacité fait tomber le contraste sous 4,5:1 sur les fonds teintés.

## Typography

**Police des titres :** General Sans 500/600 (servie depuis `vendor/fonts/`), repli sur la police du système.
**Police du texte :** celle du système (SF Pro, Segoe UI, Roboto), l'arabe en Noto Sans Arabic.

**Character :** des titres un peu plus dessinés que le texte, sans effet ; tout le reste dans la police du téléphone, pour que l'outil paraisse natif.

### Hierarchy
- **Titre de page** (600, 2rem, 1.15 ; 1,35rem sur téléphone) : `.topbar h1`, une fois par page.
- **Titre de carte** (600, 1,06rem) : `.card-head h2`, titres de fenêtre.
- **Chiffre** (700, 1,75rem ; 1,35rem sur téléphone, chiffres alignés) : valeurs des indicateurs (`.kpi .v`), unité en petit à côté.
- **Texte** (400, 15px, 1.5) : contenu ; les champs sont en 16px pour éviter le zoom d'iOS.
- **Étiquette** (600, 0,82rem) : libellés de champ.
- **Section** (700, 0,8rem, capitales, espacement 0,06em, couleur discrète) : `.section-title`, groupes de la navigation, en-têtes de tableau.

### Named Rules
**La règle du numéro entier.** Un numéro (FAC-2026-0112, CMD-…, plaque 111-A-1) et un nombre avec son unité (« 2 j », « 120 990 MAD ») ne se coupent pas en fin de ligne : espace insécable ou `white-space: nowrap`.

## Layout

- **Bureau (> 860 px)** : barre latérale fixe de 256 px (marque, recherche ⌘K, navigation par section), contenu de 1 240 px au plus avec 28-32 px de marge. Les sections ont leurs onglets en haut de page (`.sous-onglets`). Grilles : `.grid-2` (1,4fr / 1fr, une colonne sous 1 000 px), indicateurs en `auto-fit` de 170 px. Fiche du voyage en deux colonnes au-dessus de 1 100 px (frise et « à faire » collants à gauche).
- **Téléphone (≤ 860 px)** : barre du bas (cinq entrées, « Plus » pour le reste), bouton flottant « + » pour l'action principale, 16 px de marge. Sous 720 px, les tableaux deviennent des cartes (une ligne = une carte, libellé à gauche, valeur à droite). Sous 560 px, les fenêtres deviennent des feuilles qui montent du bas, et les indicateurs passent sur deux colonnes.
- **Mode chauffeur** : une colonne de 640 px au plus, sans navigation.
- **Rythme** : jetons `--esp-1` à `--esp-6` (4 à 32 px). Cartes espacées de 16 px, contenu des cartes à 20 px du bord.
- **Écrans tactiles** (`pointer: coarse`) : petits boutons, filtres, onglets et pastilles cliquables à 40 px de haut au moins.

## Elevation & Depth

Presque plat : la profondeur vient du contraste entre le fond gris et les cartes blanches, plus un trait d'un pixel. En sombre, aucune ombre (`--shadow: none`) : les surfaces s'éclaircissent avec le niveau.

### Shadow Vocabulary
- **Carte** (`0 1px 1px rgba(0,0,0,.02), 0 2px 12px rgba(0,0,0,.04)`) : à peine visible, ne fait que détacher la carte.
- **Flottant** (`0 30px 80px rgba(0,0,0,.25)`) : fenêtres, messages en bas d'écran, bandeau de mise à jour.
- **Menu** (`0 10px 30px rgba(0,0,0,.18)`) : menu « Plus » de la fiche du voyage.

### Named Rules
**La règle du verre utile.** Flou et transparence seulement là où du contenu passe dessous (barre du bas sur téléphone, fond des fenêtres) ; ailleurs, une surface pleine.

## Shapes

Des coins arrondis partout, de trois tailles : 18 px pour les cartes et fenêtres, 12-14 px pour ce qui est à l'intérieur d'une carte (champs, tuiles, encadrés), et la pilule (999 px) pour tout ce qui se clique ou se lit comme une étiquette (boutons, pastilles, onglets actifs, compteurs). Les icônes sont des traits de 2 px, bouts arrondis, 18 px (`svg.i`), dessinées en SVG dans `app.js`.

## Components

### Buttons
- **Forme :** pilule, 40 px de haut (`.btn`), 32 px en petit (`.btn.sm`, 40 px sur écran tactile), 56 px en mode chauffeur (`.btn.lg`).
- **Principal :** aplat bleu, texte blanc, graisse 600. Un seul principal par zone ; dans une ligne de tableau, c'est le geste suivant le plus fréquent, placé en premier (« Encaisser » sur une facture à encaisser).
- **Discret (`.ghost`) :** surface + bordure, texte normal ; c'est le bouton par défaut des listes et des lignes de tableau.
- **Danger :** aplat rouge (confirmer une suppression) ou texte rouge (`.text-danger`) dans un menu.
- **Icône (`.icon-btn`) :** 34 px (40 sur téléphone), gris, avec `aria-label` obligatoire.
- **Survol / appui :** légère hausse de luminosité, enfoncement d'un pixel ; focus clavier visible (contour du navigateur ou anneau bleu doux sur les champs).

### Pastilles et puces
- **Badge (`.badge`)** : fond doux de l'état + texte coloré + point de 6 px ; lecture seule.
- **Puce cliquable (`.chip`, `.puce-docs`)** : même langage, c'est un bouton.
- **Contrôle segmenté (`.segmented`)** : filtres d'une liste, compteur discret à côté du libellé ; onglet actif blanc sur gris.

### Cards / Containers
- **Carte (`.card`)** : surface, bordure d'un pixel, 18 px, 20 px de marge intérieure, ombre « carte ». En-tête : titre à gauche, une action discrète à droite.
- **Tuile (`.trav`)** : surface 2, 14 px, pour une ligne riche dans une carte (voyage, traversée, notification).
- **Indicateur (`.kpi`)** : libellé discret avec icône, chiffre, sous-ligne ; cliquable quand il mène quelque part.

### Inputs / Fields
- **Style :** bordure d'un pixel, 12 px, 42 px de haut, 16 px de texte ; en sombre, fond surface 2.
- **Focus :** bordure bleue + anneau `--primary-soft` de 3 px.
- **Erreur :** message en tête du formulaire (`.erreur-form`, fond rouge doux).
- **Recherche :** loupe à gauche (à droite en arabe), `aria-label` quand il n'y a pas d'étiquette visible.

### Navigation
- **Barre latérale** (bureau) : entrées d'environ 38 px, active en fond bleu doux et texte bleu, compteur rouge en pilule.
- **Barre du bas** (téléphone) : icône 22 px au-dessus du libellé, active avec une pilule bleu doux derrière l'icône.
- **Onglets de section (`.sous-onglets`)** : pilule grise, onglet actif blanc ; sur téléphone ils défilent et le bord s'estompe tant qu'il en reste à droite.

### Listes d'alertes (`.alerts`)
Icône d'état dans un carré doux de 34 px, texte, puis les actions. Les actions restent à côté du texte s'il y a la place, sinon elles passent dessous (alignées à droite sur bureau, sous le texte sur téléphone) : **le texte n'est jamais écrasé**.

### Fiche du voyage (composant phare)
En-tête (référence, trajet en grand, marge en pastille), frise des étapes (point plein = fait, anneau épais = en cours, orange = alerte), encadré « À faire maintenant » (étiquette en capitales, titre, détail, deux boutons de 44 px), points d'attention (`.attention` : bandeau doux cliquable avec « Demander › »), puis quatre onglets Suivi · Documents · Argent · Équipe.

### Glisser pour confirmer (mode chauffeur)
`.glissiere` : pilule de 60 px, poignée blanche de 52 px à pousser jusqu'au bout ; version discrète (gris) pour une étape intermédiaire, verte pour « Livrée ». Clavier : Entrée ou Espace confirme.

## Do's and Don'ts

### Do:
- **Do** passer par les jetons (`var(--primary)`, `var(--muted)`, `--esp-*`, `--radius*`) ; une nouvelle couleur s'ajoute dans `:root` **et** dans les deux blocs sombres.
- **Do** donner à chaque état son fond doux et son texte coloré (`.badge.ok`, `.warn`, `.danger`, `--info-soft`).
- **Do** écrire les numéros et montants en chiffres alignés et sans coupure (« La règle du numéro entier »).
- **Do** laisser les groupes de boutons passer à la ligne (`flex-wrap`) plutôt que de rétrécir le texte voisin ; donner `min-width: 0` aux colonnes de grille et de flex qui contiennent du texte.
- **Do** traduire chaque texte visible et chaque `aria-label` dans `langue.js` (arabe), et utiliser les propriétés logiques pour tout ce qui a un côté.
- **Do** vérifier une page avec `tests/captures.js` (téléphone et bureau, clair et sombre) avant de livrer.

### Don't:
- **Don't** baisser l'opacité d'un texte pour le rendre secondaire (« La règle du texte lisible »).
- **Don't** utiliser de dégradé décoratif, de halo lumineux ni de texte en dégradé : le seul dégradé de l'application (icône de l'assistant, bleu vers violet) a été retiré.
- **Don't** ajouter de nouvelle bordure épaisse d'un seul côté d'une boîte arrondie ; préférer une bordure complète teintée, un fond doux ou une icône d'état. Celles qui existent (`.ops-carte`, `.trav.detroit`, `.bateau-port`, `.passage-suite`) sont une dette connue.
- **Don't** mettre un paragraphe entier en gras ou en bleu pour signaler du nouveau : un point bleu suffit (notifications).
- **Don't** descendre sous 40 px de haut pour une cible tactile, ni sous 56 px dans le mode chauffeur.
- **Don't** charger de police, d'icône ou d'image depuis internet : l'application doit marcher hors ligne.
