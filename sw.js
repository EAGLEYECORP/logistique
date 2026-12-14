"use strict";
/* ============================================================
   Service worker — Logistique Fret
   1. Hors ligne : toute l'application est préchargée ; le cache sert d'abord (ouverture instantanée, même sans réseau).
      Sauf le module IA (vendor/anthropic-sdk.js) : il demande internet de toute façon, il est gardé à sa première utilisation.
   2. Mises à jour : une nouvelle version attend que l'utilisateur accepte (message SKIP_WAITING), jamais de mélange en cours d'usage ;
      seuls les fichiers qui ont changé sont téléchargés (empreintes posées à la publication).
   3. Rappels : sur Android/Chrome (application installée), « periodicsync » relit la copie interne des données
      et affiche les rappels en retard, même application fermée.
   ============================================================ */

const VERSION = "__VERSION__"; // remplacé par l'identifiant du commit à la publication (voir .github/workflows/pages.yml)
const CACHE = `logistique-${VERSION}`;
const FICHIERS = [
  "./", "index.html", "style.css",
  "data.js", "noyau.js", "aller_retour.js", "lecture_commande.js", "boite.js", "pieces_demande.js", "documents_commande.js", "quais.js", "quais_gps.js", "fret_retour.js", "devis.js", "plein.js", "relances.js", "encaissements.js", "pdf.js", "facture_pdf.js", "preuve_pdf.js", "adm.js", "gps.js", "conformite.js", "pilotage.js", "couts.js", "rentabilite.js", "capture.js", "tresorerie.js", "rapprochement.js", "investissement.js", "anomalies.js", "optimisation.js", "journal.js", "prevision.js", "jalons_notifications.js", "comptes.js", "planning.js", "portuaire.js", "passages.js", "ports_gps.js", "fiche.js", "liens.js", "itineraire.js", "coupures.js", "veille_relais.js", "resume_client.js", "mise_en_service.js", "dictee.js", "creneaux.js", "prixjour.js", "ia.js", "stockage.js", "sauvegarde.js", "comptable.js", "chiffres_commerciaux.js", "app.js", "commercial.js", "voyages.js", "marge.js", "traces.js", "gares.js", "direct.js", "partages.js", "photos.js", "impression.js", "onboarding.js", "reglages.js", "notifications.js", "chauffeur.js", "terrain.js", "tachy.js", "depenses.js", "synchro.js", "cockpit.js", "direction.js", "operations.js", "notifier.js", "calendrier.js", "factures_voyages.js", "aller_retour_ui.js", "lecture_commande_ui.js", "documents_commande_ui.js", "quais_ui.js", "fret_retour_ui.js", "devis_ui.js", "plein_ui.js", "envoi_facture_ui.js", "encaissements_ui.js", "rapprochement_ui.js", "comptable_ui.js", "chiffres_commerciaux_ui.js", "relais_ui.js", "annuler_ui.js", "ports_ui.js", "passages_ui.js", "ports_gps_ui.js", "prixjour_ui.js", "fiche_ui.js", "boite_ui.js", "pieces_demande_ui.js", "liens_ui.js", "itineraire_ui.js", "coupures_ui.js", "veille_relais_ui.js", "resume_client_ui.js", "dictee_ui.js", "tickets_ui.js", "creneaux_ui.js", "chauffeur_ui.js", "mise_en_service_ui.js", "dossier.js", "profils.js", "comptes_ui.js", "langue.js", "boot.js",
  "vendor/fonts/general-sans-500.woff2", "vendor/fonts/general-sans-600.woff2", "vendor/fonts/noto-sans-arabic.woff2", "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css", "vendor/leaflet/images/layers.png", "vendor/leaflet/images/layers-2x.png",
  "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "manifest.webmanifest",
];

// Logique métier et accès IndexedDB partagés avec l'application (aucun accès au DOM au chargement).
importScripts("data.js", "noyau.js", "stockage.js");

/* Empreinte de chaque fichier préchargé (posée à la publication par serveur/empreintes.js ; vide en développement). */
const EMPREINTES = /*__EMPREINTES__*/{};
const empreinteDe = async (octets) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", octets))].slice(0, 8).map((o) => o.toString(16).padStart(2, "0")).join("");
/** Préchargement d'une version :
    · un fichier dont l'empreinte n'a pas changé est repris de la copie hors ligne précédente : rien à télécharger ;
    · les autres sont redemandés au serveur en revalidant (« no-cache ») : ce que la page vient de télécharger revient « inchangé »
      sans être renvoyé, et jamais une version périmée n'est gardée ;
    · un fichier reçu dont l'empreinte ne correspond pas (cache intermédiaire en retard) est gardé sans étiquette : il sera redemandé à la version suivante. */
async function precharger() {
  const cache = await caches.open(CACHE), anciennes = [];
  for (const k of await caches.keys()) if (k.startsWith("logistique-") && k !== CACHE) anciennes.push(await caches.open(k));
  await Promise.all(FICHIERS.map(async (f) => {
    const attendue = EMPREINTES[f];
    if (attendue) for (const c of anciennes) { const r = await c.match(f); if (r?.headers.get("x-empreinte") === attendue) return cache.put(f, r); }
    const r = await fetch(new Request(f, { cache: "no-cache" }));
    if (!r.ok) throw new Error(`Préchargement impossible : ${f} (${r.status})`);
    if (!attendue) return cache.put(f, r);
    const corps = await r.arrayBuffer(), h = new Headers(r.headers);
    h.delete("content-encoding"); h.delete("content-length"); // corps déjà décompressé
    if ((await empreinteDe(corps)) === attendue) h.set("x-empreinte", attendue);
    return cache.put(f, new Response(corps, { status: r.status, statusText: r.statusText, headers: h }));
  }));
}
self.addEventListener("install", (e) => e.waitUntil(precharger()));

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("logistique-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (e) => {
  if (e.data?.type === "SKIP_WAITING") self.skipWaiting();
  // Même vérification que « periodicsync » ; répond avec ce qui a été calculé (utile aux tests et au diagnostic).
  if (e.data?.type === "VERIFIER") e.waitUntil(verifierEnArrierePlan().then((r) => e.source?.postMessage({ type: "verifie", ...r })));
});

// Cache d'abord (l'application est versionnée : le cache est cohérent) ; sinon réseau ; hors ligne, la page d'accueil en dernier recours.
/* Tuiles de carte (autre origine) : gardées 7 jours sur l'appareil, 600 au plus. Moins de requêtes vers le fournisseur (usage léger exigé par OpenStreetMap)
   et carte encore lisible hors ligne là où elle a déjà été consultée. Seules les réponses lisibles (CORS) sont gardées : une réponse opaque pèserait sur le quota. */
const CACHE_TUILES = "tuiles-logistique", TUILES_MAX = 600, TUILES_AGE_MS = 7 * 86400000;
const estTuile = (u) => u.origin !== location.origin && /\/\d{1,2}\/\d+\/\d+(@2x)?\.(png|jpe?g|webp)$/.test(u.pathname);
async function repondreTuile(req) {
  const cache = await caches.open(CACHE_TUILES), trouve = await cache.match(req);
  const frais = trouve && Date.now() - Number(trouve.headers.get("x-mis-en-cache") || 0) < TUILES_AGE_MS;
  if (frais) return trouve;
  try {
    const r = await fetch(req);
    if (r.ok && r.type !== "opaque") {
      const corps = await r.clone().blob(), h = new Headers(r.headers); h.set("x-mis-en-cache", String(Date.now()));
      await cache.put(req, new Response(corps, { status: 200, headers: h }));
      cache.keys().then((cles) => { if (cles.length > TUILES_MAX) cles.slice(0, cles.length - TUILES_MAX).forEach((k) => cache.delete(k)); });
    }
    return r;
  } catch { return trouve || Response.error(); } // hors ligne : la tuile déjà vue, même ancienne
}
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method === "GET" && estTuile(new URL(req.url))) return e.respondWith(repondreTuile(req));
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const trouve = await cache.match(req, { ignoreSearch: true });
    if (trouve) return trouve;
    try {
      const r = await fetch(req);
      if (r.ok && req.mode !== "navigate") cache.put(req, r.clone());
      return r;
    } catch {
      return (req.mode === "navigate" && (await cache.match("index.html"))) || Response.error();
    }
  }));
});

/* ---------- rappels ---------- */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const onglet = e.notification.data?.onglet || "tableau";
  e.waitUntil((async () => {
    for (const w of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) {
      await w.focus();
      w.postMessage({ type: "ouvrir", onglet });
      return;
    }
    await self.clients.openWindow(`./#${onglet}`);
  })());
});

self.addEventListener("periodicsync", (e) => {
  if (e.tag === "verifier-alertes") e.waitUntil(verifierEnArrierePlan());
});

/** Relit la copie interne des données, calcule les rappels dus et les affiche. Renvoie { items, affichees }. */
async function verifierEnArrierePlan() {
  const miroir = await etatMiroirLire().catch(() => null);
  if (!miroir?.etat) return { items: [], affichees: [] };
  S = migrer(miroir.etat).etat; // S : état global déclaré par noyau.js
  const notifies = await notifiesLire().catch(() => ({}));
  const jour = dateISO(Date.now());
  const { items, cles } = notificationsAEnvoyer(alertes(), S.meta.notif, notifies, jour);
  const affichees = [];
  for (const it of items) {
    try {
      await self.registration.showNotification(it.titre, { body: it.corps, tag: it.tag, icon: "icon-192.png", badge: "icon-192.png", data: { onglet: it.onglet }, lang: "fr" });
      affichees.push(it.tag);
    } catch { /* autorisation retirée entre-temps : rien n'est marqué comme envoyé */ }
  }
  if (affichees.length) { // on ne mémorise que si au moins une notification est réellement partie
    cles.forEach((k) => { notifies[k] = jour; });
    for (const k of Object.keys(notifies)) if (joursEntre(notifies[k], jour) > 30) delete notifies[k];
    await notifiesEcrire(notifies).catch(() => {});
  }
  return { items: items.map((i) => ({ tag: i.tag, titre: i.titre, corps: i.corps, onglet: i.onglet })), affichees };
}
