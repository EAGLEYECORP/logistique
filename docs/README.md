# Documentation — Transport Maroc ⇄ Europe

Étude réalisée le 10/11/2026 pour un transporteur marocain de fret international (camions équipés de GPS, navigation Mappy en Europe, péages Autoroutes du Maroc).

| Document | Contenu |
|---|---|
| [01 — Audit du voyage Maroc ⇄ Europe](01-audit-voyage-maroc-europe.md) | Toutes les étapes de l'aller et du retour (autorisations, visas, douane, port, traversée, conduite, retour à vide), règles de conduite, poids et dimensions, **péages ADM officiels**, péages européens, **traversées et tarifs**, risques, points non confirmés, sources. |
| [02 — Cahier des charges de l'application de suivi](02-cahier-des-charges-application-suivi.md) | Modèle de données, 13 modules, exigences GPS, Mappy, architecture, moteur de péages, vie privée, feuille de route. |
| [03 — Annexes](03-annexes.md) | Glossaire, check-lists imprimables, péages de référence, catalogue d'alertes, questions au transporteur, sources et confiance. |
| [04 — Mise en service](04-mise-en-service.md) | Checklist de ce qui dépend de vous (relais, comptes, fichiers réels, déclarations) et comment chaque point se vérifie. |
| [05 — Modèle de coûts](05-modele-couts.md) | Lignes de coût, sources, pas de double compte, charges fixes et générales, exemple Casablanca → Perpignan → Lyon → Casablanca chiffré par le moteur. |
| [06 — Acheter un camion](06-decision-capitale.md) | Méthode du simulateur, formule d'équilibre, sensibilité, exemple. |
| [07 — Déploiement RGPD et loi 09-08](07-rgpd-deploiement.md) | Données et durées, chiffrement (application, relais, disque), réglages du relais, textes applicables, notice chauffeur (français, arabe, allemand), liste de contrôle. |
| [08 — Notifications par étape](08-notifications-jalons.md) | Routage, destinataires, canaux, messages en 4 langues, rappels programmés, accord du client. |
| [09 — Arrivée estimée](09-prevision-arrivee.md) | Attentes aux ports mesurées, repli, contrôle sanitaire, fourchette qui se resserre, exemple. |
| [10 — Multi-utilisateur](10-multi-utilisateur.md) | Comptes et rôles, matrice des droits appliqués par le serveur, connexion et double authentification, versions et conflits, temps réel, journal, API, sécurité. |
| [11 — Décisions pour la version 4](11-decisions-v4.md) | Arbitrages (dépendances, chiffrement et comptes, coût zéro) et ordre de construction, d'après l'audit de valeur. |
| [12 — Héberger le relais gratuitement](12-heberger-le-relais.md) | Choisir (PC du bureau, sans IP publique, machine virtuelle), installation en une commande (Linux) ou par un script (Windows), https gratuit, e-mail, sauvegarde, mise à jour, dépannage. |
| [13 — Passation, revue de valeur, design](13-passation-fable.md) | Ce qui existe, ce qui manque à l'exploitant geste par geste (e-mails, Mappy, coupure, attente au port, douane, documents), dette technique, direction de design et ordre de construction pour finir l'application. |
| [15 — Architecture des données](15-architecture-donnees.md) | Le dossier fret (commande + voyage), coûts et marge par trajet, documents, où vivent les données, où brancher une base PostgreSQL / Supabase et une lecture IA ou OCR sans réécrire l'interface |
| [data/adm-grille-2026-11.csv](data/adm-grille-2026-11.csv) | Grille tarifaire officielle d'ADM (584 sections, 3 classes), relevée le 10/11/2026. |

**Légende** : ✅ confirmé (source citée) · 🔶 à vérifier · ❓ inconnu. Les tarifs et règles changent : vérifiez-les avant tout usage commercial.
