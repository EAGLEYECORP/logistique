"use strict";
/* ============================================================
   Chiffres commerciaux — logique pure, testée.
   De la demande reçue à la commande, par client, par trajet et par mois :
   · demandes de transport reçues (boîte des demandes), devis envoyés, gagnés, perdus, en attente, expirés sans réponse, taux de devis gagnés ;
   · chiffre d'affaires et marge directe : les mêmes chiffres que la page Rentabilité (rentabilite, pilotage.js) ;
   · délai entre la demande reçue et le premier devis envoyé ; demandes restées sans devis ;
   · devis en ligne : liens ouverts, réponses données en ligne ;
   · coût prévu au devis contre coût réel du voyage terminé (ecartEstimation, devis.js).
   Chaque chiffre est compté à sa propre date : la demande à sa réception, le devis à son envoi, la commande à son chargement,
   l'écart de coût au départ du voyage.
   Dépend de noyau.js, pilotage.js (rentabilite, corridorDe), devis.js (etatDevis, ecartEstimation), boite.js (lectureDemande).
   ============================================================ */

/** Adresses de messageries publiques : le domaine ne dit rien du client. */
const DOMAINES_PUBLICS = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|aol|gmx|proton|protonmail|orange|wanadoo|free|laposte|sfr|menara|iam)\./;
const SANS_DEVIS_APRES_H = 24; // une demande sans devis depuis plus de 24 heures est « restée sans devis »

/** Client d'une demande : celui de la commande créée, sinon reconnu à son adresse e-mail, sinon au domaine d'une adresse d'entreprise. */
function clientDemande(d) {
  const c = d?.commandeId ? parId(S.commandes, d.commandeId) : null; if (c?.clientId) return c.clientId;
  const e = String(d?.de?.email || "").trim().toLowerCase(); if (!e.includes("@")) return "";
  const dom = e.split("@")[1], mail = (x) => String(x.email || "").trim().toLowerCase();
  const k = S.clients.find((x) => mail(x) === e) || (!DOMAINES_PUBLICS.test(dom) ? S.clients.find((x) => mail(x).endsWith("@" + dom)) : null);
  return k?.id || "";
}
/** Demande de transport : ni lettre d'information, ni documents rangés, ni message ignoré. */
const estDemandeTransport = (d) => !!d && !d.masse && ["a_trier", "commande", "devis"].includes(d.statut);
/** Heure du premier devis envoyé (ISO) ; pour un devis d'avant la v5.30, son jour à midi. */
const premierEnvoiDevis = (c) => c?.devis?.premier || (c?.devis?.date ? `${c.devis.date}T12:00:00.000Z` : "");
/** Heures entre la demande reçue et le premier devis envoyé ; null si la demande n'a pas (encore) de devis. */
function delaiDevisHeures(d) {
  const c = d?.commandeId ? parId(S.commandes, d.commandeId) : null, envoi = premierEnvoiDevis(c);
  if (!envoi || !d.date) return null;
  return Math.max(0, (Date.parse(envoi) - Date.parse(d.date)) / 3600000);
}
/**
 * Demande restée sans devis : reçue depuis plus de 24 heures, et encore à trier, ou devenue une commande « à chiffrer » sans prix envoyé.
 * Une demande devenue commande directe (prix déjà connu) n'attend pas de devis.
 */
function etatSansDevis(d, maintenant = Date.now()) {
  if (!estDemandeTransport(d) || maintenant - Date.parse(d.date) < SANS_DEVIS_APRES_H * 3600000) return null;
  if (d.statut === "a_trier") return "a_trier";
  if (d.statut !== "devis") return null;
  const c = parId(S.commandes, d.commandeId);
  return c && c.statut === "devis" && !c.devis && !c.perdu ? "a_chiffrer" : null;
}
const medianeListe = (l) => { if (!l.length) return null; const s = [...l].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/**
 * Chiffres commerciaux d'une période : { periode, total, clients, corridors, mois, sansDevis, enLigne }.
 * Chaque ligne : { cle, nom, demandes, devis, gagnes, perdus, enAttente, expires, sansDevis, taux, delaiH, nbDelais, nb, ca, marge, margePct, estime, reel, ecartPct, nbEcarts }.
 * taux = gagnés ÷ (gagnés + perdus) ; ca et marge directe en MAD (page Rentabilité) ; delaiH : médiane des heures entre la demande et le premier devis.
 */
function chiffresCommerciaux({ debut = "", fin = "", aujourdhui = today(), maintenant = Date.now() } = {}) {
  const dans = (d) => !!d && (!debut || d >= debut) && (!fin || d <= fin);
  const ligne = (cle, nom) => ({ cle, nom, demandes: 0, devis: 0, gagnes: 0, perdus: 0, enAttente: 0, expires: 0, sansDevis: 0, delais: [], nb: 0, ca: 0, marge: 0, estime: 0, reel: 0, nbEcarts: 0, motifs: {} });
  const clients = new Map(), corridors = new Map(), mois = new Map(), total = ligne("", "Total");
  const de = (map, cle, nom) => { if (!map.has(cle)) map.set(cle, ligne(cle, nom)); return map.get(cle); };
  const cibles = ({ clientId = "", corridor = "", date = "" }) => [total, de(clients, clientId, clientId ? nomClient(clientId) : "Client non reconnu"), ...(corridor ? [de(corridors, corridor, corridor)] : []), ...(date ? [de(mois, date.slice(0, 7), date.slice(0, 7))] : [])];
  const corridorCommande = (c) => (c?.origine && c?.destination ? corridorDe(c.origine, c.destination) : "");

  // demandes reçues, délai jusqu'au devis, demandes restées sans devis
  const sansDevis = [];
  for (const d of S.demandes || []) {
    if (!estDemandeTransport(d) || !dans(String(d.date).slice(0, 10))) continue;
    const c = d.commandeId ? parId(S.commandes, d.commandeId) : null, h = delaiDevisHeures(d), etat = etatSansDevis(d, maintenant);
    for (const x of cibles({ clientId: clientDemande(d), corridor: corridorCommande(c), date: d.date })) { x.demandes++; if (h !== null) x.delais.push(h); if (etat) x.sansDevis++; }
    if (etat) sansDevis.push({ demande: d, etat, commande: c, clientId: clientDemande(d), ageH: Math.floor((maintenant - Date.parse(d.date)) / 3600000) });
  }
  // devis envoyés pendant la période, et ce qu'ils sont devenus
  const enLigne = { devis: 0, avecLien: 0, ouverts: 0, reponses: 0, reponsesEnLigne: 0 };
  for (const c of S.commandes) {
    if (!c.devis || !dans(c.devis.date)) continue;
    const e = etatDevis(c, aujourdhui);
    for (const x of cibles({ clientId: c.clientId, corridor: corridorCommande(c), date: c.devis.date })) {
      x.devis++;
      if (e === "gagne") x.gagnes++; else if (e === "perdu") { x.perdus++; x.motifs[c.perdu.motif] = (x.motifs[c.perdu.motif] || 0) + 1; } else if (e === "expire") x.expires++; else x.enAttente++;
    }
    enLigne.devis++; if (c.lienDevis || c.devis.reponse) enLigne.avecLien++; if (c.lienDevis?.vu || c.devis.reponse) enLigne.ouverts++;
    if (e === "gagne" || e === "perdu") { enLigne.reponses++; if (c.devis.reponse) enLigne.reponsesEnLigne++; }
  }
  // chiffre d'affaires et marge directe : ceux de la page Rentabilité, pour la même période
  const r = rentabilite({ debut, fin }), ajout = (x, y) => { x.nb += y.nb; x.ca += y.ca; x.marge += y.marge; };
  for (const y of r.clients) ajout(de(clients, y.id || "", y.id ? nomClient(y.id) : "Client non reconnu"), y);
  for (const y of r.corridors) ajout(de(corridors, y.nom, y.nom), y);
  for (const y of r.mois) ajout(de(mois, y.nom, y.nom), y);
  for (const y of r.clients) ajout(total, y);
  // coût prévu au devis contre coût réel, au départ du voyage
  for (const c of S.commandes) {
    const x = typeof ecartEstimation === "function" ? ecartEstimation(c) : null; if (!x || !dans(x.voyage.dateDepart)) continue;
    for (const l of cibles({ clientId: c.clientId, corridor: corridorCommande(c), date: x.voyage.dateDepart })) { l.estime += x.estime; l.reel += x.reel; l.nbEcarts++; }
  }
  const finir = (x) => {
    const { delais, ...reste } = x, decides = x.gagnes + x.perdus;
    return { ...reste, taux: decides ? Math.round((x.gagnes / decides) * 100) : null, delaiH: medianeListe(delais), nbDelais: delais.length,
      margePct: x.ca ? Math.round((x.marge / x.ca) * 1000) / 10 : null, ecartPct: x.estime ? Math.round(((x.reel - x.estime) / x.estime) * 1000) / 10 : null };
  };
  const vivant = (x) => x.demandes || x.devis || x.nb || x.nbEcarts;
  const parCa = (a, b) => b.ca - a.ca || b.devis - a.devis || b.demandes - a.demandes || a.nom.localeCompare(b.nom);
  return {
    periode: { debut, fin }, total: finir(total),
    clients: [...clients.values()].filter(vivant).map(finir).sort(parCa),
    corridors: [...corridors.values()].filter(vivant).map(finir).sort(parCa),
    mois: [...mois.values()].filter(vivant).map(finir).sort((a, b) => a.cle.localeCompare(b.cle)),
    sansDevis: sansDevis.sort((a, b) => b.ageH - a.ageH),
    enLigne,
  };
}
/** Délai lisible : « 3 h », « 2 j », « moins d'une heure ». */
function libDelai(h) {
  if (h === null || h === undefined) return "—";
  if (h < 1) return "moins d'1 h";
  return h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} j`;
}
/** Lignes pour un export CSV : une par client, trajet et mois. */
function lignesCsvChiffres(r) {
  const l = (type, x) => ({ type, nom: x.nom, demandes: x.demandes, devis: x.devis, gagnes: x.gagnes, perdus: x.perdus, en_attente: x.enAttente, expires_sans_reponse: x.expires, taux_gagnes_pct: x.taux ?? "",
    delai_demande_devis_h: x.delaiH === null ? "" : Math.round(x.delaiH * 10) / 10, demandes_sans_devis: x.sansDevis, voyages_commandes: x.nb, ca_mad: Math.round(x.ca), marge_directe_mad: Math.round(x.marge), marge_directe_pct: x.margePct ?? "",
    cout_prevu_mad: x.nbEcarts ? Math.round(x.estime) : "", cout_reel_mad: x.nbEcarts ? Math.round(x.reel) : "", ecart_cout_pct: x.ecartPct ?? "" });
  return [l("Total", r.total), ...r.clients.map((x) => l("Client", x)), ...r.corridors.map((x) => l("Trajet", x)), ...r.mois.map((x) => l("Mois", x))];
}
