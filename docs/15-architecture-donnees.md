# 15 — Architecture des données : dossier fret, coûts, documents, synchronisation, saisie automatique

État à la v5.30. Ce document décrit le contrat de données tel qu'il existe dans le code, et les deux endroits où une base
distante (PostgreSQL / Supabase) et une lecture automatique des documents (IA, OCR) viendraient se brancher **sans réécrire
l'interface**. Il ne décrit pas un projet : rien ici n'est à construire tant qu'un besoin réel ne le demande.

## 1. Le « dossier fret » n'est pas un objet à part

Un dossier de transport, dans l'application, c'est **une commande et le voyage qui la porte** :

| Besoin | Où c'est | Fichier |
|---|---|---|
| Référence | `commande.ref` (`CMD-2026-0087`), `voyage.ref` (`V-2026-0041`) | `noyau.js`, `voyages.js` |
| Origine, destination, pays | `commande.origine`, `paysOrigine`, `destination`, `paysDest` | `commercial.js` |
| Marchandise, poids, palettes, température | `marchandise`, `poids`, `palettes`, `tempMin`, `tempMax` | `commercial.js` |
| Camion, remorque, chauffeur | `voyage.camionId`, `remorque`, `chauffeurId` | `voyages.js` |
| Aller et retour chargé | `voyage.commandeId`, `voyage.commandeRetourId` | `aller_retour.js` |
| Statut de la commande | `devis` → `confirme` → `charge` → `transit` → `douane` → `livre` (`STATUTS_CMD`) | `noyau.js` |
| Statut du devis | `a_chiffrer`, `envoye`, `expire`, `gagne`, `perdu` (`etatDevis`) | `devis.js` |
| Étapes datées (port, douane, ferry, livraison) | `commande.jalons[]`, `voyage.jalons[]`, `voyage.etapesPort` | `noyau.js`, `portuaire.js` |
| Facturé | `commande.factureId`, `voyage.factureId`, facture `statut` | `factures_voyages.js` |
| Dossier complet d'un voyage | papiers, étapes, traversées, preuve de livraison, trace, pièces jointes ; impression ou ZIP | `dossier.js` |

Les états demandés dans un cahier des charges type (« Brouillon, Devis envoyé, En transit, Douane / Port, Livré,
Facturé ») se lisent ainsi : *Brouillon* = commande `devis` sans prix (`a_chiffrer`) ; *Devis envoyé* = `envoye` ;
*En transit* = `transit` ; *Douane / Port* = `douane` et les étapes de port ; *Livré* = `livre` ; *Facturé* = une facture
liée. Un second jeu de statuts n'apporterait que des conversions à maintenir.

## 2. Coûts et marge par trajet

- **Postes de coût** : `TYPES_COUT` (`noyau.js`), 21 postes `[id, libellé, part]` — carburant, péages Maroc / Europe,
  traversée, per diem, parkings, douane aux deux bouts, inspection sanitaire, **sous-traitance / affrètement** (v5.30),
  amendes, dépannage, amortissements, charges fixes…
- **Lignes de coût** d'un voyage : `voyage.lignesCout[] = { id, type, montant, devise, source, date, ref, libelle }` ;
  `source` dit d'où vient le montant (saisie, carte carburant, facture de l'armateur, mesuré par GPS, calculé).
  Les anciens champs (`carburantMad`, `fraisRouteMad`, `sousTraitanceMad`…) sont repris par `coutsHerites(v)`.
- **Marge d'un voyage** : `margeVoyage(v)` (`rentabilite.js`) → revenu, coût direct, coût de structure, marge directe,
  marge nette, taux. **Marge d'une commande** sans voyage : `coutCommande(c)`, `margeCommande(c)` (`noyau.js`).
- **Par client, par trajet, par mois** : `rentabilite({ debut, fin })` (`pilotage.js`), repris par la page Rentabilité
  et par les Chiffres commerciaux (`chiffres_commerciaux.js`).
- **Coût prévu contre coût réel** (v5.30) : au devis, `commande.estimation = { coutMad, source, n, complete, date }`
  garde le coût de l'aller-retour estimé (`estimationDevis`, `devis.js`) ; quand le voyage est terminé,
  `ecartEstimation(c)` le compare au coût relevé. La page Chiffres en fait la moyenne par trajet.

## 3. Documents et douane par dossier

`DOCS_CLIENT` (`documents_commande.js`) : facture commerciale, liste de colisage (packing list), EUR.1 / EUR-MED,
certificat EACCE, phytosanitaire, CHED dans TRACES, déclaration d'export UE (MRN), adresse et créneau de livraison.
La liste dépend du sens (export, import, national) et de la marchandise (fraîche ou non) ; chaque document est
reçu, manquant ou « non requis » (`commande.documents[id]`). Un document bloquant manquant à J-3 du chargement lève une
alerte. Le n° de **CMR** est sur la commande et passe au voyage (`commande.cmr`, `voyage.cmr`) ; le **DUM** est noté à l'étape de
douane du port (`etapesPort.tme_douane.ref`) et dans les dossiers de douane (`dossiers[]`, page Douane). Liste de départ à confirmer avec le transitaire.

## 4. Où vivent les données sur l'appareil

| Couche | Rôle | Fichier |
|---|---|---|
| État `S` en mémoire | une seule source pour toute l'interface : `S.commandes`, `S.voyages`, `S.clients`, `S.factures`, `S.demandes`… | `noyau.js` (`etatVide`, `migrer`) |
| `sauver()` | écrit l'état (localStorage, puis IndexedDB au-delà de 4,5 Mo) | `app.js`, `stockage.js` |
| Copies du jour | une copie par jour, 7 gardées, restaurables | `stockage.js` (`snapshotEcrire`, `snapshotsLister`) |
| Photos et pièces | IndexedDB, compressées, hors de l'état | `stockage.js` (`photoAjouter`, `documentAjouter`) |
| Sauvegarde | ZIP (JSON + CSV + photos), chiffrement AES-256-GCM en option ; import d'un ZIP ou d'un ancien JSON | `sauvegarde.js` |
| Export tableur | CSV par table, export du comptable, chiffres commerciaux | `sauvegarde.js`, `comptable.js`, `chiffres_commerciaux.js` |
| Migration | `migrer(etat)` met tout ancien état au format courant (idempotente, testée) | `noyau.js` |

Règle : **l'interface ne lit et n'écrit que `S`**, puis appelle `sauver()`. Aucune page ne parle directement au stockage
ni au réseau. C'est cette règle qui permet de changer le transport sans toucher aux écrans.

## 5. Synchronisation : deux transports existent, un troisième se branche au même endroit

1. **Synchronisation chiffrée entre appareils** (`synchro.js`) : l'état entier est chiffré sur l'appareil et déposé sur le
   relais (`PUT /api/sync` avec la version de base) ; au retour, `fusionnerEtat(base, local, distant)` (`conformite.js`)
   fusionne enregistrement par enregistrement (par `id`), puis `syncAppliquer` remplace `S` et appelle `sauver()`.
2. **Comptes multi-utilisateurs** (`comptes_ui.js`, relais) : enregistrement par enregistrement
   (`/api/records/{collection}/{id}`, `/api/changes?since=`), version `_v` par enregistrement, fusion à trois branches
   (`fusionner`), verrous d'édition, droits par rôle (`droitsSur`, `comptes.js`). Le relais retire les champs
   financiers (`CHAMPS_FINANCIERS`) pour les rôles qui ne voient pas les prix.

**PostgreSQL / Supabase** serait un troisième transport du type 2, pas une réécriture :

- une table par collection de `COLLECTIONS_SERVEUR` (`comptes.js`), clé `id` (texte), colonne `_v` (entier),
  le reste en `jsonb` au départ ; les colonnes typées viennent ensuite, au besoin (rapports SQL) ;
- un module `transport_supabase.js` qui expose les mêmes gestes que `comptes_ui.js` utilise aujourd'hui :
  lire tout (`/api/donnees`), lire les changements depuis un numéro (`/api/changes`), écrire un enregistrement avec sa
  version attendue (refus si `_v` a bougé → fusion à trois branches existante), supprimer ;
- **les droits ne restent pas côté appareil** : la matrice de `droitsSur` et `CHAMPS_FINANCIERS` devient des règles
  de sécurité par ligne et des vues sans colonnes financières côté base. Un profil qui ne voit pas les prix ne doit
  jamais les recevoir ;
- l'application reste hors ligne d'abord : les écritures vont dans `S` et partent quand le réseau revient, comme
  aujourd'hui avec le relais.

À surveiller avant d'y aller : coût mensuel (le projet tient à zéro euro aujourd'hui), où sont hébergées les données
(loi 09-08 au Maroc, RGPD pour les clients européens, voir `07-rgpd-deploiement.md`), et le fait que le relais actuel
fait déjà la plupart de ce travail.

**Écart connu** (relevé en v5.30, non corrigé) : pour les rôles sans les prix, le relais retire `prix`, `ferry`,
`estimation`… des commandes, mais pas encore `devis` (qui contient le prix proposé), `lienDevis` ni
`perdu.prixConcurrent`. À ajouter à `CHAMPS_FINANCIERS.commandes` avec un essai du relais.

## 6. Saisie automatique : où brancher une lecture IA ou OCR

Le chemin d'une demande reçue est déjà découpé en étapes indépendantes de l'interface :

```
message / e-mail / partage WhatsApp / pièce jointe
  → ajouterDemandes(liste, source)          boite.js        une demande { id, source, de, sujet, date, texte, pieces[] }
  → lireDemande(texte)                      lecture_commande.js   champs reconnus + extrait d'où vient chaque champ
  → reconnaitrePieces(d)                    pieces_demande.js     pièces nommées (facture, colisage, EUR.1…)
  → classerDemande(d, statut, { commandeId })  boite.js     commande, devis, rangée, ignorée
```

- **OCR d'un PDF ou d'une photo** : il produit du texte ; ce texte entre par `ajouterDemandes([{ texte, sujet, de, pieces }], "ocr")`.
  Rien d'autre ne change : la boîte, la lecture, le classement et les Chiffres commerciaux le traitent comme un e-mail.
- **Lecture par un modèle d'IA** : elle remplace ou complète `lireDemande` et doit rendre **le même objet**
  (champs + extrait source de chaque champ + alertes), pour que la fenêtre « Créer la commande » montre d'où vient
  chaque valeur et que la personne valide. `ia.js` montre le cadre déjà en place (clé de l'utilisateur, schéma strict,
  coût affiché, erreurs lisibles) ; aujourd'hui il sert au classement des marchandises en codes SH.
- Règle : **une lecture automatique propose, une personne valide**. Aucune commande, aucun prix, aucun document
  « reçu » n'est enregistré sans un geste.

## 7. Clavier

`⌘K` / `Ctrl+K` ou `/` ouvre la recherche ; sans rien taper, elle commence par les actions rapides
(`ACTIONS_RAPIDES`, `app.js` : nouvelle commande, coller un message, chiffres commerciaux, export pour le comptable),
filtrées selon le profil. `n` ouvre « Nouveau… » sur la page courante. Les tableaux et le planning se parcourent au clavier.
