# Logistique Fret

Application **gratuite, hors ligne et sans serveur** pour les entreprises de transport routier de marchandises (national et international, Maroc) :
commandes, clients, facturation, flotte, chauffeurs, trajets, douane, codes SH.

- 🆓 **Gratuite** : aucun abonnement, aucun compte, aucun serveur obligatoire.
- 📴 **100 % hors ligne** : sur la route, au port, en zone blanche. Seul l'assistant IA (facultatif) a besoin d'internet.
- 🔒 **Vos données restent sur l'appareil**, avec sauvegarde ZIP (photos comprises), chiffrement par mot de passe et copies automatiques.
- 👥 **Option équipe (gratuite)** : un petit relais sur un PC du bureau ou un serveur loué sert l'application à toute l'équipe (Maroc et Allemagne), avec comptes, droits appliqués par le serveur, temps réel et données chiffrées au repos — [docs/10](docs/10-multi-utilisateur.md).
- 📱 **Installable** sur téléphone, tablette et ordinateur comme une vraie application.

## Fonctionnalités

| Module | Ce qu'il fait |
|---|---|
| **Accueil** | **« À traiter »** en tête, classé par urgence (papiers, repos, factures en retard, commandes sans équipe), et « Aujourd'hui et demain » ; puis passages au port et retours à trouver ; **six chiffres clés** (à encaisser, trésorerie, marge du mois, voyages en cours, chauffeurs disponibles, flotte ; sans les prix pour les profils qui ne les voient pas), les autres sur « Voir tous les chiffres » ; notifications sur deux lignes ; graphique des dépenses en bas |
| **Commandes** | Ordres de transport MAD/€, étapes Devis → Confirmée → Chargée → En transit → En douane → Livrée horodatées, marge par commande, facturation en un clic, **ordre de transport imprimable** (signatures expéditeur, transporteur, destinataire), **photos** (CMR, livraison, dommages) |
| **Chiffres commerciaux** | Demandes reçues, devis envoyés, gagnés et perdus, **délai de réponse** (de la demande au devis), **demandes restées sans devis** avec « Chiffrer » ou « Trier », chiffre d'affaires et marge directe, par client, par trajet (**coût réel contre coût prévu au devis**) et par mois ; 90 jours, 12 mois ou l'année ; export pour Excel ; caché aux profils sans les prix |
| **Clients / Factures** | ICE, délais de paiement, encours ; facture numérotée avec TVA, **montant en lettres**, logo, RIB et mentions, encaissement, relance e-mail préremplie, impression/PDF |
| **Camions** | Jauges d'usure vidange et pneus, papiers (assurance, visite, carte verte, tachygraphe, autorisation internationale), historique d'entretien avec coûts et photos |
| **Gasoil** | Pleins, consommation plein à plein, détection d'anomalie (fuite, vol), **photo du ticket** |
| **Chauffeurs** | Un responsable par camion, service/repos, permis, visa, passeport, carte conducteur |
| **Voyages** | Maroc ⇄ Europe : aller, **traversée Tanger Med ⇄ Algeciras (aller et retour)**, étapes, contrôles avant départ (visa, passeport, papiers, autorisation, Schengen, poids), coût complet, marge, retour à vide, listes de contrôle |
| **Autorisations & visas** | Autorisations bilatérales « E » / « MA », comptes-rendus de voyage, **compteur Schengen 90/180** par chauffeur |
| **Suivi en direct** | **Carte interactive de la flotte** (Leaflet + OpenStreetMap, gratuite), **camion cliquable avec fiche complète** (position, voyage, chauffeur, camion, température), état de chaque camion (traversée, port, signal perdu…), conduite sans pause, alertes, étapes automatiques, heure d'arrivée estimée ; nécessite le relais ou Traccar (`serveur/`) |
| **Direction** | Résultat de l'entreprise en direct (MAD et EUR), tableau croisé client × corridor × camion × chauffeur × mois jusqu'au voyage, tendance 12 mois, **trésorerie à 90 jours** (zone rouge, détail du jour), **simulateur d'achat de camion**, **anomalies par camion** |
| **Planning** | **Calendrier des disponibilités** des chauffeurs et des camions jour par jour (voyages, congés, maladie, formation, entretien, panne, papiers expirés), libres par jour, jours Schengen restants ; une case libre crée un voyage ou une absence ; « qui est libre du … au … » ; programme du chauffeur par WhatsApp ; impression de la semaine. Chevauchements signalés, disponibilité affichée dans le formulaire de voyage, bouton **Dupliquer** un voyage |
| **Passages douane** | **Centre de notifications** de chaque étape à Tanger Med et Algeciras (aller et retour) : ce que l'étape faite veut dire, ce qui suit (qui agit, documents, délai habituel), camions au port maintenant, alertes (attente anormale, inspection au scanner, référence DUM/TIR/MRN/CHED non notée), à préparer (CHED, ENS, export UE, DUM import) ; envoi automatique au fil, à l'exploitation, au transitaire, au chauffeur |
| **Opérations** | Une carte par camion (état, voyage, prochaine étape, arrivée estimée, alertes, marge), **conseils du moment** (prix plancher du retour, camion à l'arrêt, traversée à réserver, chauffeur hors règles, repos hebdomadaire) |
| **Marge du voyage** | Pastille verte ou rouge et sa courbe, **dépenses par ligne** (21 types, dont sous-traitance / affrètement ; source, reçu en photo), marge nette ; **carte carburant** importée et rattachée seule, per diem et froid calculés, rappels de facture aux étapes, amendes ; historique de chaque changement |
| **Notifications par étape** | Qui est prévenu à chaque étape (équipe, client avec son accord, chauffeur), messages en français, anglais, espagnol, arabe, bouton « Notifier », **rappels programmés envoyés par le relais même application fermée** |
| **Arrivée estimée** | Calée sur **vos attentes réelles aux ports** (Tanger Med, Algeciras avec contrôle sanitaire à part), fourchette qui se resserre à chaque port, même calcul sur le lien client |
| **Multi-utilisateur** | Comptes (chef d'entreprise, exploitant, répartiteur, commercial, comptable, chauffeur, transitaire), double authentification, modifications simultanées avec fusion, temps réel, journal 24 mois |
| **Rentabilité** | Coût complet au kilomètre par camion (charges fixes comprises), marge par corridor et par client, prix de revient au km chargé, retours à combler, export CSV |
| **Dossier de voyage** | Tout le voyage en un document (papiers, étapes GPS, traversées, preuve de livraison, trace, températures, photos) : PDF ou archive ZIP |
| **Profils** | Sans relais : chaque poste ne montre que ses pages (tri de l'affichage protégé par un code). La direction choisit les pages et l'affichage des prix de chaque profil. Avec le relais multi-utilisateur : le profil suit le rôle du compte, les droits sont appliqués par le serveur et le chef règle les **accès par service** (aucun, lecture, modification, avec ou sans prix), appliqués aussitôt |
| **Synchronisation** | Mêmes données **et mêmes photos** sur le bureau et les téléphones des chauffeurs par votre relais : chiffrées sur l'appareil, fusion par enregistrement, copies de sécurité (Réglages → Données) |
| **Tachygraphe** | Import de la **carte conducteur (.ddd)** ou d'un CSV d'activités, dépassements des temps de conduite et de repos (CE 561/2006, version simplifiée), alertes |
| **Chaîne du froid** | Température des balises, consigne par voyage, excursions, alerte et rapport (fiche voyage) |
| **CMR** | Lettre de voiture CMR (24 rubriques, français / anglais) préremplie et imprimable ; relevés de télépéage européen importés |
| **Preuve de livraison** | Signature du destinataire, réserves, position et heure, imprimable (ce n'est pas un e-CMR) |
| **Lien client** | Page publique de suivi (état, ETA, position approximative, étapes) en 4 langues, révocable, fonctionne application fermée ; nécessite le relais |
| **Traces GPS** | Import CSV/GPX de vos balises, tracé hors ligne, traversées et étapes détectées, conduite estimée, zones modifiables |
| **Péages Maroc** | Grille officielle Autoroutes du Maroc (584 sections), classe déduite du camion, trajets types ; **gares localisées** (relevées sur vos traces ou importées d'OpenStreetMap), **péage mesuré par GPS** et **rapprochement avec le relevé Jawaz Pro** |
| **Trajets** | Coût, durée, pauses et repos calculés pendant la saisie |
| **Douane** | Dossiers import/export/transit, documents à réunir, scans photo, impression |
| **Codes SH** | Recherche des 97 chapitres, vos codes habituels, **assistant IA** de classement (facultatif) |
| **Mode chauffeur** | Écran unique verrouillé par PIN : mission, étapes, service, photos, plein |
| **Rappels** | Notifications pour papiers, repos, factures, commandes ; même application fermée sur Android (Chrome, installée) |
| **Données** | Sauvegarde ZIP/JSON/chiffrée, export Excel (CSV), **export pour le comptable** (ventes et avoirs, encaissements, TVA par taux, contre-valeur en MAD, contrôles ICE/numéros/taux, par mois), copies automatiques quotidiennes, récupération en cas de perte |

Ergonomie : recherche globale **⌘K / Ctrl+K** ou **/**, qui commence par les **actions rapides** (nouvelle commande, coller un message, chiffres commerciaux, export pour le comptable), touche **N** (nouvel élément), liens directs (`#commandes`, `#factures`…), mode clair/sombre, bouton « + » flottant et menu « Plus » sur mobile, assistant de démarrage.

## Lancer l'application

Aucune installation de dépendances : ce sont des fichiers statiques.

```bash
git clone https://github.com/EAGLEYECORP/logistique && cd logistique
python3 -m http.server 8080          # ou : npx serve -l 8080
```

Ouvrez **http://localhost:8080**. (Un double-clic sur `index.html` fonctionne aussi, mais sans installation ni mode hors ligne.)

> ⚠️ **Gardez toujours la même adresse** (ici `localhost:8080`) : le navigateur range les données par adresse. Une autre adresse ou un autre port affichera une application vide.

## Installer comme application (PWA)

| Appareil | Comment |
|---|---|
| **Android (Chrome)** | Un bandeau propose l'installation à la 2ᵉ visite, ou menu ⋮ → « Installer l'application ». Les rappels fonctionnent alors application fermée |
| **iPhone / iPad (Safari)** | Partager → « Sur l'écran d'accueil » (iOS 16.4 ou plus pour les notifications) |
| **Ordinateur (Chrome, Edge)** | Icône d'installation dans la barre d'adresse |

Après installation, l'application démarre instantanément, sans réseau. Une nouvelle version est proposée par un bandeau « Mettre à jour ».

## Utiliser sur Android avec Termux (sans ordinateur, sans hébergement)

Idéal pour tester ou pour une petite structure : le téléphone sert lui-même de « serveur » le temps de l'installation.

1. Installez **Termux** (depuis F-Droid) et **Chrome**.
2. Dans Termux :
   ```bash
   pkg update && pkg install -y python git
   git clone https://github.com/EAGLEYECORP/logistique
   cd logistique
   python -m http.server 8080 --bind 127.0.0.1
   ```
3. Dans Chrome, ouvrez `http://localhost:8080` puis **Installer l'application** (menu ⋮).
4. C'est terminé : l'application installée fonctionne sans Termux. Relancez le serveur seulement pour récupérer une mise à jour (`git pull`, puis le même port **8080**).

`localhost` est considéré comme une adresse sécurisée : installation, hors ligne et notifications fonctionnent. Pour transférer des données d'un appareil à l'autre, utilisez Réglages → Données → Exporter, puis Importer.

## Hébergement gratuit (GitHub Pages)

Le dépôt contient `.github/workflows/pages.yml` : à chaque envoi, il lance les tests puis publie le site.
Réglage unique : **Settings → Pages → Source : GitHub Actions** (le dépôt doit être public, ou votre compte GitHub Pro).
Adresse : `https://<compte>.github.io/logistique/`. La version du cache hors ligne suit l'identifiant du commit : chaque publication déclenche la mise à jour chez les utilisateurs.

## Sauvegardes et sécurité des données

- **Où sont mes données ?** Dans le navigateur de l'appareil : petit état en `localStorage`, photos et copies en `IndexedDB`. Rien n'est envoyé nulle part.
- **Exporter** (Réglages → Données, ou la pastille « Sauvegardé il y a N j ») :
  - **ZIP complet** : `donnees.json` + `photos/` (ouvrable avec n'importe quel outil ZIP) ;
  - **JSON** : données seules ;
  - **Chiffré** (`.lfs`) : AES-256-GCM, clé dérivée de votre mot de passe (PBKDF2, 200 000 itérations). **Sans le mot de passe, le fichier est irrécupérable.** Format propre à l'application : seul « Importer » sait le rouvrir.
- **Copies automatiques** : une copie par jour (7 jours) et une avant chaque import/restauration, restaurables depuis Réglages → Données.
- **Récupération** : si le navigateur efface ou corrompt les données, l'application retrouve une copie interne (miroir IndexedDB) et propose de la restaurer.
- **Excel** : « Exporter tout en CSV » fournit un ZIP d'un CSV par table (séparateur `;`, virgule décimale, UTF-8).
- La clé de l'assistant IA et le code PIN du mode chauffeur ne sont **jamais** inclus dans une sauvegarde.

## Rappels (notifications)

Réglages → Rappels → « Activer les rappels ». Tout est calculé sur l'appareil.
Un point urgent est rappelé chaque jour, un point « à surveiller » tous les 3 jours ; un toucher ouvre la page concernée.

| Situation | Rappels |
|---|---|
| Application ouverte (tous navigateurs) | ✅ à l'ouverture, chaque minute, au retour sur l'onglet |
| Android + Chrome + application installée | ✅ aussi application fermée (synchronisation périodique, quelques fois par jour, à la discrétion du système) |
| iPhone | ✅ application installée sur l'écran d'accueil, iOS 16.4+ (pas d'arrière-plan) |

## Mode chauffeur

Pour un téléphone ou une tablette laissé dans le camion : Réglages → Appareil → Mode chauffeur → choisir le chauffeur, définir un PIN.
L'appareil n'affiche plus que la mission du chauffeur (service, étapes, photos, itinéraire, plein) ; clients, factures, marges et réglages sont masqués. La sortie demande le PIN ; un **code de secours** est remis une seule fois au gestionnaire.

> **Limites à connaître** — le PIN verrouille l'interface, il ne chiffre pas les données (utilisez l'export chiffré pour cela). Les données sont propres à chaque appareil : pour que le chauffeur voie ses missions, activez la synchronisation par le relais (ou importez une sauvegarde à jour). La **synchronisation par le relais** (Réglages → Données) évite cet import manuel.

## Migration depuis l'ancienne version

Automatique et sans action de votre part.

1. Au premier lancement, vos données sont **mises à niveau** (schéma v1/v2 → v3). **Une copie d'avant la mise à niveau est conservée** (Réglages → Données → Copies automatiques, « Avant import »).
2. La clé de stockage `logistique-v1` est inchangée : vos données sont retrouvées telles quelles. L'assistant de démarrage ne s'affiche pas si vous avez déjà des données.
3. Vos anciens fichiers d'export `.json` s'importent toujours (Réglages → Données → Importer).
4. Des données plus récentes que l'application ne sont jamais « rétrogradées » : l'application avertit au lieu de les modifier.

## Architecture

**Pourquoi du JavaScript pur, sans compilation ?** L'application doit s'ouvrir partout (poste de bureau, téléphone, Termux), se servir avec un simple `python -m http.server` et rester modifiable par n'importe qui sans chaîne d'outils. Un framework et un bundler ajouteraient Node, des dépendances et une étape de build sans bénéfice ici. La logique est séparée de l'interface et testée.

**Ajouter une fonction sans toucher aux autres** : chaque fichier s'inscrit dans le registre de `app.js` au lieu d'envelopper une fonction existante — `surAction(page, actes, fn)` pour ses boutons, `autourAction(page, actes, fn, { ordre })` pour agir avant ou après un geste, `blocPage(page, { position, ordre, rendu })` pour un bloc de page, `enregistrerBlocVoyage({ onglet, ordre, rendu })` pour la fiche du voyage, `avantSauver` / `apresSauver` pour l'enregistrement, `enregistrerCarteReglages` pour les réglages. Un test refuse deux noms globaux identiques dans les scripts de la page.

| Fichier | Rôle |
|---|---|
| `noyau.js` | **Logique métier pure** : état, migrations, calculs, alertes, rappels, étapes de commande, montants en lettres (testée) |
| `stockage.js` | IndexedDB : miroir, copies quotidiennes, photos et PDF, compression d'image ; état dans la base de l'appareil quand il dépasse le stockage rapide |
| `sauvegarde.js` | ZIP, chiffrement AES-GCM, import/export, CSV, verrou PIN (testé) |
| `app.js` | Interface : vues, fenêtres, navigation, recherche globale |
| `commercial.js` | Commandes, clients, factures |
| `voyages.js` | Voyages internationaux, traversées, autorisations, Schengen, péages |
| `gps.js` | Lecture CSV/GPX, nettoyage, analyse, zones, jalons, passages aux gares, péage mesuré, rapprochement Jawaz (testé) |
| `pilotage.js` | Rentabilité, prévisions, conformité du voyage (logique pure, testée) |
| `cockpit.js`, `dossier.js`, `profils.js` | Page Rentabilité (charges fixes, charges générales, échéances) ; dossier de voyage (PDF, ZIP) ; profils par rôle |
| `couts.js`, `rentabilite.js`, `capture.js` | Charges fixes, amortissement, répartition, échéances ; marge du voyage en direct ; carte carburant, per diem, froid, amendes, rappels de facture (logique pure, testée) |
| `tresorerie.js`, `investissement.js`, `anomalies.js` | Résultat de l'entreprise et tableau croisé, trésorerie à 90 jours ; simulateur d'achat ; anomalies par camion (testés) |
| `optimisation.js`, `journal.js`, `prevision.js` | Conseils et tableau des opérations ; historique des voyages ; attentes aux ports et arrivée estimée (testés) |
| `planning.js`, `calendrier.js` | Disponibilités, conflits d'affectation, ressources libres, duplication, programme du chauffeur (testé) ; page Planning |
| `passages.js`, `passages_ui.js` | Événements de passage, suite de chaque étape, alertes, routage des messages (testé) ; page Passages douane |
| `pdf.js`, `facture_pdf.js` | PDF sans dépendance (texte Helvetica en WinAnsi, traits, rectangles, logo JPEG, plusieurs pages) et facture en PDF pour le téléchargement et l'e-mail (testé, relu par `pdftotext` quand il est installé) |
| `preuve_pdf.js` | Preuve de livraison en PDF (signature, réserves, position) : téléchargement, partage depuis le téléphone, pièce jointe de la facture |
| `creneaux.js`, `creneaux_ui.js` | Bateau réservé : heure limite d'entrée au port, comparée à l'arrivée estimée. Meilleur créneau au port d'après vos attentes mesurées : grille jour × tranche de 3 heures, conseil par voyage avec l'arrivée estimée, planning et devis (testé) |
| `chauffeur_ui.js` | Mode chauffeur (phase C) : glisser pour confirmer (étape, quai, fin de service), « Ma route » en tête (pause, plein), bandeau de connexion, vibration |
| `coupures.js`, `coupures_ui.js` | Coupures planifiées : prochaine pause et fin de journée d'après le GPS, compteurs jour, semaine, deux semaines (journal par chauffeur), aires poids lourds (OpenStreetMap), alerte au chauffeur, mode chauffeur (testé) |
| `itineraire.js`, `itineraire_ui.js`, `serveur/itineraire.js` | Itinéraire poids lourd : tronçons routiers (détroit à part), liens Google Maps, km et heures réels par pays et à péage par le relais (openrouteservice), repris dans les péages d'Europe, le plein et le devis sans écraser une saisie (testé) |
| `veille_relais.js`, `veille_relais_ui.js`, `serveur/veille.js` | Veille du relais jour et nuit : messages de pause au chauffeur, alerte au bureau si la pause est dépassée, arrivée et départ des quais, même application fermée |
| `resume_client.js`, `resume_client_ui.js` | Résumé de la semaine par client (ponctualité, attente aux quais, documents, à préparer) : bouton « Résumé » de la page Clients, envoi chaque lundi par le relais |
| `dictee.js`, `dictee_ui.js` | Dictée dans les zones de texte (réserves de livraison, notes) : reconnaissance vocale du téléphone, ponctuation dite en arabe, français, espagnol, anglais |
| `mise_en_service.js`, `mise_en_service_ui.js` | Mise en service : ce qui est branché et ce qui manque (relais et sa version, e-mail, boîte, itinéraire, alertes du bureau, balises, chauffeurs joignables, charges fixes, clients, voyages, entreprise, copie, protection de l'appareil), ce que chaque point débloque, bouton vers la fiche à compléter ; carte en tête de Réglages → Général, bandeau du tableau de bord |
| `pieces_demande.js`, `pieces_demande_ui.js`, `serveur/pieces.js` | Pièces jointes des demandes (relais 2.3, gardées chiffrées jusqu'au rangement) : document reconnu au nom (facture, colisage, phyto, EUR.1…), commande citée par l'e-mail et expéditeur vérifié, rangement sur la commande (automatique ou en un geste), documents cochés reçus |
| `rapprochement.js`, `rapprochement_ui.js` | Rapprochement bancaire : relevé CSV, Excel (.xlsx) ou page web, en-tête et colonnes reconnus, nombres et dates des banques ; crédits rapprochés des factures à encaisser (numéro cité, client du libellé, paiement groupé, frais, change), validation, date de paiement de l'opération, solde de trésorerie, sans doublon au réimport |
| `encaissements.js`, `encaissements_ui.js` | Encaissements et avoirs : acompte et paiement partiel (reste dû relancé, en trésorerie et en encours), facture soldée avec un écart abandonné (frais bancaires, change), retrait d'un encaissement ; avoir total (annule la facture, voyages à refacturer) ou partiel (retiré du chiffre d'affaires et de la marge), numéroté AV-AAAA-0001, PDF, impression, envoi ; numérotation continue : une facture envoyée, réglée ou créditée ne se supprime plus |
| `tickets_ui.js` (logique dans `capture.js`) | Ticket photographié par le chauffeur, rangé seul sur son voyage avec la photo (ou en attente) ; pleins du voyage avec leurs tickets dans la fiche |
| `liens.js`, `liens_ui.js`, `serveur/liens.js`, `serveur/page-lien.js`, `serveur/page-devis.js` | Liens sans compte servis par le relais : dépôt des documents par le client (photo ou PDF, rangés dans les photos du voyage, documents marqués reçus), étapes de douane notées par le transitaire, appliquées au voyage, et devis en ligne accepté (avec son nom) ou refusé (avec la raison) par le client, qui confirme la commande ou la marque perdue (testé) |
| `boite.js`, `boite_ui.js`, `serveur/imap.js`, `serveur/mime.js` | Boîte des demandes : e-mails relevés par le relais (IMAP en lecture seule, lecture MIME sans dépendance) et messages partagés depuis WhatsApp, lus, triés en commande, devis ou ignorés (testé) |
| `fiche.js`, `fiche_ui.js` | Fiche du voyage : frise, prochaine action, points d'attention (logique pure, testée) ; en-tête, quatre onglets (Suivi, Documents, Argent, Équipe) et registre des blocs (`enregistrerBlocVoyage`, dans `voyages.js`) |
| `ports_gps.js`, `ports_gps_ui.js` | Étapes de port posées par le GPS : passages dans les zones, et emplacements des contrôles appris de vos propres arrêts (testé) |
| `aller_retour.js`, `aller_retour_ui.js` | Un dossier par voyage : commande → voyage, retour chargé (seconde commande), suivi unique, recette et rentabilité réparties, facturation sans doublon (testé) |
| `lecture_commande.js`, `lecture_commande_ui.js` | « Coller un message » : demande reçue par e-mail ou WhatsApp lue sur l'appareil (villes, dates, palettes, poids, température, prix, référence, client), commande pré-remplie (testé) |
| `documents_commande.js`, `documents_commande_ui.js` | Documents attendus du client par commande (selon le sens et la marchandise), reçus ou manquants, alerte avant chargement, demande au client dans sa langue (testé) |
| `quais_gps.js` | Arrivée et départ des quais par le GPS : site du client appris d'une arrivée notée sur place, passage dans un rayon de 300 m, rien d'écrasé (testé) |
| `quais.js`, `quais_ui.js` | Attente aux quais de chargement et de livraison : arrivée notée par le chauffeur, franchise et tarif du client, lignes de facture par demi-heure entamée (testé) |
| `fret_retour.js`, `fret_retour_ui.js` | Recherche du fret de retour : voyages sans retour, prix plancher, chargeurs proches classés (distance, historique, dernier contact), message de disponibilité dans leur langue, alerte à J-3 (testé) |
| `devis.js`, `devis_ui.js` | Prix conseillé (coût de l'aller-retour d'après vos voyages passés ou estimé, chance de retour, marge visée), historique des prix, devis imprimable et envoyé avec son lien en ligne (relais 2.4.0), « vu le … », accepté ou perdu (à la main ou en ligne par le client), relance des devis sans réponse (fil de l'équipe, e-mail au client en option), taux de devis gagnés (testé) |
| `plein.js`, `plein_ui.js` | Consigne de plein par pays : trajet découpé (Maroc, Espagne, France), arrêts au prix du jour, économie, écart d'après la carte carburant (testé) |
| `relances.js`, `envoi_facture_ui.js` | Facture envoyée avec CMR signé et preuve de livraison (relais, partage du téléphone ou messagerie), relances programmées dans la langue du client (testé) |
| `relais_ui.js`, `serveur/installer.sh`, `serveur/demarrer-windows.cmd`, `serveur/Dockerfile` | Brancher et tester le relais depuis les Réglages, préparer une installation ; installation Linux en une commande, lancement Windows, image Docker complète ; guide `docs/12-heberger-le-relais.md` |
| `app.js` (SECTIONS), `annuler_ui.js`, `vendor/fonts/` | Six sections au lieu de 26 pages (onglets de section, droits conservés), « Annuler » dans les messages de confirmation, polices embarquées (General Sans, Noto Sans Arabic) |
| `jalons_notifications.js`, `comptes.js` | Routage et rédaction des notifications par étape ; rôles et droits partagés avec le relais (testés) |
| `marge.js`, `depenses.js`, `direction.js`, `operations.js`, `notifier.js`, `comptes_ui.js` | Interfaces : marge et dépenses, capture, page Direction et simulateur, Opérations et accueils, notifications, mode multi-utilisateur (connexion, Utilisateurs, Accès par service, Journal) |
| `synchro.js` | Synchronisation entre appareils (relais, chiffrement, fusion à trois voies) |
| `conformite.js` | WhatsApp / SMS, analyse du tachygraphe, chaîne du froid, balise du téléphone (testé) |
| `terrain.js` | Balise de secours du téléphone et preuve de livraison |
| `tachy.js` | Page Tachygraphe et tarifs des péages d'Europe |
| `partages.js` | Lien de suivi client : création, partage WhatsApp / e-mail, révocation, synchronisation |
| `direct.js` | Suivi en direct : sources (relais, Traccar, démo), carte, états, alertes |
| `serveur/relais.js` | Relais (Node, sans dépendance) : positions, lien client, alertes et historique, synchronisation, photos, notifications programmées, chiffrement au repos, journal d'accès, purge des photos |
| `serveur/multi.js`, `serveur/auth.js` | Mode multi-utilisateur : comptes, sessions, double authentification, droits, versions, temps réel, journal, application servie |
| `serveur/courriel.js`, `serveur/coffre.js`, `serveur/purge-photos.js`, `serveur/moteur.js` | E-mail SMTP ; chiffrement AES-256-GCM des fichiers ; purge des photos ; calculs partagés avec l'application |
| `gares.js` | Gares de péage : relevé sur trace, import OpenStreetMap, relevés Jawaz Pro |
| `traces.js` | Page Traces GPS : import, zones, application au voyage |
| `adm.js` | Grille tarifaire officielle des Autoroutes du Maroc |
| `langue.js` | Interface en arabe (RTL) : navigation, voyages, direction, opérations, rentabilité, notifications (testé) |
| `photos.js` | Galerie et visionneuse de photos |
| `impression.js` | Factures, ordres de transport, dossiers de douane (A4/PDF) |
| `chiffres_commerciaux.js`, `chiffres_commerciaux_ui.js` | Chiffres commerciaux : demandes, devis, délai de réponse, demandes sans devis, CA et marge par client, trajet et mois, coût prévu contre réel ; page Commandes → Chiffres, export CSV |
| `comptable.js`, `comptable_ui.js` | Export pour le comptable : journaux des ventes et des encaissements du mois, récapitulatif par taux de TVA, contrôles (ICE, numéros, taux de change), ZIP de CSV pour Excel ; carte de Réglages → Données |
| `reglages.js` | Réglages en onglets, sauvegarde et restauration |
| `notifications.js` | Rappels : autorisation, vérification, carte de réglage |
| `chauffeur.js` | Mode chauffeur |
| `onboarding.js` | Assistant de démarrage, bandeau d'installation |
| `boot.js` | Démarrage, récupération, thème, hors ligne, mises à jour |
| `ia.js`, `vendor/anthropic-sdk.js` | Assistant IA de classement SH (facultatif, clé API de l'utilisateur) |
| `data.js` | Référentiels modifiables (chapitres SH, listes de documents douaniers) |
| `vendor/leaflet/` | Bibliothèque de carte Leaflet 1.9.4 (BSD-2-Clause), embarquée |
| `sw.js`, `manifest.webmanifest`, `icon*.png/svg` | Application installable, hors ligne, rappels en arrière-plan |
| `serveur/empreintes.js` | Empreinte de chaque fichier préchargé, posée à la publication : une mise à jour ne télécharge que les fichiers qui ont changé |
| `tests/noyau.test.js`, `tests/relais.test.js` | 293 tests (249 application, 44 relais) |
| `tests/e2e/` | Essais de bout en bout : 21 parcours dans un vrai navigateur (téléphone et bureau), avec le vrai relais et de faux services d'e-mail (IMAP, SMTP) et d'itinéraire (openrouteservice) — `tests/faux-services.js` ; ils passent avant chaque publication |
| `tests/captures.js`, `tests/donnees-captures.js` | Captures de référence de chaque page (téléphone, bureau, clair, sombre) comparées à chaque livraison — outil de développement, demande Playwright |
| `docs/15-architecture-donnees.md` | Contrat de données (dossier fret, coûts, documents), stockage sur l'appareil, où brancher une base distante et une lecture IA ou OCR |
| `DESIGN.md`, `docs/14-revue-interface.md` | Système de conception (couleurs, typographie, composants, règles) et dernière revue de l'interface |

```bash
npm test      # logique métier, coûts, trésorerie, notifications, droits, relais (comptes, chiffrement, temps réel) — moins de 20 s
npm run e2e   # 21 parcours de bout en bout (≈ 2 min) — demande Playwright : npm i --no-save playwright && npx playwright install chromium
              #   --parcours boite,liens (quelques parcours) · --visible · --lent 300 · --liste · --url <adresse publiée> (sans les parcours du relais)
node tests/captures.js --url http://localhost:8080/   # captures de chaque page comparées aux références (--accepter, --contre <adresse publiée>)
```

## Assistant IA de classement SH (facultatif)

Réglages → Général → Assistant IA : collez une clé API créée sur [console.anthropic.com](https://console.anthropic.com) (paiement à l'usage, le coût de chaque demande s'affiche). Décrivez une marchandise (Codes SH ou depuis un dossier douane) : l'assistant propose le code SH, son raisonnement, les points à vérifier et les contrôles probables au Maroc. La clé reste sur l'appareil. **Vérifiez toujours le code sur le tarif officiel de l'ADII.**

## Transport international (Maroc ⇄ Europe)

Étude complète dans [`docs/`](docs/README.md) (audit du voyage, cahier des charges, annexes). Ce que l'application fait aujourd'hui, **sans serveur et hors ligne** : voyages avec traversée du détroit, autorisations, Schengen, péages ADM, coûts et retour à vide. L'**import de traces GPS** exportées de vos balises fonctionne aussi hors ligne ; le **suivi en direct** des camions demande un petit serveur : voir `serveur/README.md`.

## Mise en service

Le suivi en direct, les alertes, le lien client et la synchronisation demandent un petit serveur (relais) ; la liste de ce qui dépend de vous (comptes, fichiers réels, déclarations) et les tests en un clic sont dans [`docs/04-mise-en-service.md`](docs/04-mise-en-service.md).

## Avertissements

- **Péages ADM** : grille relevée le 10/11/2026 sans date d'effet publiée ; recontrôlez sur adm.co.ma. **Tarifs de traversée** : le fret du détroit est sur devis, saisissez celui de votre armateur. **Interdictions de circuler** et **autorisations** : valeurs indicatives à vérifier auprès des autorités.

- Listes de documents douaniers, règles de temps de conduite et TVA par défaut sont des **valeurs de départ** : vérifiez-les avec la réglementation en vigueur (ADII, ministère du Transport, votre comptable).
- Les codes tarifaires à 10 chiffres et les droits changent avec la loi de finances : consultez le tarif officiel avant toute déclaration.
- Les notifications en arrière-plan dépendent du navigateur et du système ; ne vous y fiez pas pour une échéance critique sans la vérifier dans l'application.
