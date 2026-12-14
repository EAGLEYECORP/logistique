"use strict";
/* ============================================================
   Prix conseillé et devis — logique pure, testée.
   · coût complet de l'aller-retour d'une commande, avant tout voyage : d'abord vos voyages passés sur le même corridor (médiane),
     sinon un voyage simulé (kilomètres par Tanger Med ⇄ Algeciras, gasoil au prix du jour, traversées, per diem, charges de structure),
     avec la liste de ce qui manque à l'estimation ;
   · chance de charger un retour près de la livraison et prix moyen de ces retours, d'après votre historique ;
   · prix conseillé = coût complet ÷ (1 − marge visée) − retour attendu ; prix plancher ; prix sans retour ;
   · historique des prix du client et du corridor ; suivi des devis (envoyé, accepté, perdu et pourquoi) et taux de devis gagnés ;
   · devis en ligne : contenu du lien sans compte (dans la langue du client), réponse du client appliquée à la commande,
     relance du devis resté sans réponse (fil de l'équipe ; e-mail au client si activé, que le relais n'envoie pas si le client a répondu).
   Dépend de noyau.js, gps.js, rentabilite.js, aller_retour.js, fret_retour.js (coordsVille), quais.js (conditions d'attente).
   ============================================================ */

const PORT_TMED = [35.889, -5.5], PORT_ALG = [36.1408, -5.4562], DETOUR_ROUTE = 1.25;
const memeLieu = (a, b, km = 100) => { const x = coordsVille(a), y = coordsVille(b); if (x && y) return kmEntre(x, y) <= km; return !!a && !!b && sansAcc(a) === sansAcc(b); };
const mediane2 = (l) => { const t = l.filter(Number.isFinite).sort((a, b) => a - b); if (!t.length) return null; const m = Math.floor(t.length / 2); return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
/** Kilomètres routiers estimés d'un aller (par le détroit quand on passe du Maroc à l'Europe) ; null si une ville est inconnue. */
function kmEstimes(c) {
  const o = coordsVille(c.origine), d = coordsVille(c.destination); if (!o || !d) return null;
  const maroc = (p) => p === "Maroc", traverse = maroc(c.paysOrigine || "Maroc") !== maroc(c.paysDest || "");
  if (num(c.itineraire?.km) > 0) return { km: c.itineraire.km, traverse, source: "itineraire" }; // itinéraire poids lourd calculé par le relais
  const km = traverse ? (maroc(c.paysOrigine || "Maroc") ? kmEntre(o, PORT_TMED) + kmEntre(PORT_ALG, d) : kmEntre(o, PORT_ALG) + kmEntre(PORT_TMED, d)) : kmEntre(o, d);
  return { km: Math.round(km * DETOUR_ROUTE), traverse };
}
/** Voyages passés comparables (même départ et même destination à 100 km près, 12 derniers mois, non annulés). */
function voyagesComparables(c, aujourdhui = today()) {
  const depuis = dateISO(Date.parse(aujourdhui + "T00:00:00Z") - 365 * 86400000);
  return S.voyages.filter((v) => v.statut !== "annule" && (v.dateDepart || "") >= depuis && v.commandeId !== c.id && memeLieu(v.origine, c.origine) && memeLieu(v.destination, c.destination));
}
/** Fret du détroit d'après vos traversées passées (médiane, €), sinon le réglage, sinon null. */
function fretDetroitConnu(ligne) {
  const l = S.voyages.flatMap((v) => v.traversees || []).filter((t) => t.ligne === ligne && num(t.fret) > 0).map((t) => num(t.fret));
  return mediane2(l) ?? (num(S.params?.fretDetroitEur) > 0 ? num(S.params.fretDetroitEur) : null);
}
/**
 * Coût complet estimé de l'aller-retour (MAD) : { mad, source: "historique" | "estimation", n, km, jours, manques: [], detail }.
 * Historique : médiane du coût complet (direct + structure) de vos voyages comparables (2 au moins). Sinon : voyage simulé.
 */
function coutAllerRetour(c, aujourdhui = today()) {
  const comp = voyagesComparables(c, aujourdhui).map((v) => { const m = margeVoyage(v); return m.total_direct + m.total_structure; }).filter((x) => x > 0);
  if (comp.length >= 2) return { mad: Math.round(mediane2(comp)), source: "historique", n: comp.length, km: null, manques: [], detail: `médiane de vos ${comp.length} voyages ${c.origine} → ${c.destination} des 12 derniers mois` };
  const k = kmEstimes(c), manques = [];
  if (!k) return { mad: 0, source: "estimation", n: 0, km: null, manques: ["distance : ville inconnue, saisissez le prix vous-même"], detail: "" };
  const cam = parId(S.camions, c.camionId) || S.camions[0] || null, jours = Math.max(2, Math.ceil((2 * k.km) / 650) + (k.traverse ? 2 : 0));
  const v = { id: "__devis", ref: "estimation", statut: "prevu", clientId: c.clientId, origine: c.origine, destination: c.destination, dateDepart: c.dateChargement || aujourdhui, dateRetourPrevue: dateISO(Date.parse((c.dateChargement || aujourdhui) + "T00:00:00Z") + (jours - 1) * 86400000),
    camionId: cam?.id || "", chauffeurId: c.chauffeurId || "", prix: 0, devise: "EUR", kmAller: k.km, kmRetourVide: k.km, jalons: [], traversees: [], tempMin: c.tempMin, tempMax: c.tempMax };
  if (k.traverse) for (const [sens, ligne] of [["aller", "tmed-alg"], ["retour", "alg-tmed"]]) { const t = nouvelleTraverseeDevis(sens, ligne), f = fretDetroitConnu(ligne); if (f) t.fret = f; else manques.push(`fret du détroit (${LIGNES_TRAVERSEE[ligne].lib}) : tarif de votre armateur à saisir dans Réglages`); v.traversees.push(t); }
  const ch = parId(S.chauffeurs, c.chauffeurId); if (ch && num(ch.perDiemJournalier)) v.fraisRouteMad = num(ch.perDiemJournalier) * (ch.perDiemDevise === "EUR" ? num(S.params.tauxEUR, 10.9) : 1) * jours; else manques.push("per diem du chauffeur");
  manques.push("péages (Maroc et Europe) non estimés sans trajet type");
  const m = margeVoyage(v), carbCompte = m.couts_directs.filter((l) => l.type === "carburant").reduce((s, l) => s + l.montant, 0);
  let carbAjout = 0; // sans pleins ni prix du jour, le modèle ne compte pas le gasoil : kilomètres × consommation × votre prix du gasoil
  if (!(carbCompte > 0)) { const conso = (cam && typeof consoMoyenne === "function" && consoMoyenne(cam.id)) || num(S.params.consoDefaut, 33); carbAjout = ((2 * k.km * conso) / 100) * num(S.params.prixGasoil, 12); manques.push("gasoil estimé au prix marocain de vos réglages (prix européens du jour non chargés)"); }
  return { mad: Math.round(m.total_direct + m.total_structure + carbAjout), source: "estimation", n: 0, km: k.km, jours, manques, detail: `${fmt(2 * k.km)} km aller-retour${k.source === "itineraire" ? " (itinéraire poids lourd calculé)" : " (à vol d'oiseau × 1,25 : estimation)"}${k.traverse ? " par Tanger Med ⇄ Algeciras" : ""}, ${jours} jours` };
}
const nouvelleTraverseeDevis = (sens, ligne) => ({ sens, ligne, ml: 16.5, statut: "a_reserver", ...LIGNES_TRAVERSEE[ligne].defauts });
/** Chance de charger un retour près de la livraison, et prix médian de ces retours (€) : { proba, n, defaut, prixRetourEur, nPrix }. */
function chanceRetour(c, aujourdhui = today()) {
  const depuis = dateISO(Date.parse(aujourdhui + "T00:00:00Z") - 365 * 86400000);
  const l = S.voyages.filter((v) => v.statut !== "annule" && (v.dateDepart || "") >= depuis && v.dateDepart <= aujourdhui && memeLieu(v.destination, c.destination, 300));
  const avec = l.filter((v) => v.commandeRetourId || num(v.kmRetourCharge) > 0).length;
  const prix = S.commandes.filter((x) => x.paysDest === "Maroc" && x.paysOrigine && x.paysOrigine !== "Maroc" && num(x.prix) > 0 && !x.perdu && memeLieu(x.origine, c.destination, 300)).map((x) => (x.devise === "EUR" ? num(x.prix) : num(x.prix) / num(S.params.tauxEUR, 10.9)));
  const defaut = l.length < 3;
  return { proba: defaut ? 0.5 : avec / l.length, n: l.length, defaut, prixRetourEur: Math.round(mediane2(prix) || 0), nPrix: prix.length };
}
const arrondi10 = (x) => Math.round(x / 10) * 10;
/**
 * Prix conseillé d'une commande (dans sa devise) : { devise, cout, plancher, conseille, sansRetour, marge, retour, variantes: [{ marge, prix }], fiable }.
 * conseille = coût ÷ (1 − marge) − chance de retour × prix du retour ; plancher = coût − retour attendu ; sansRetour = coût ÷ (1 − marge).
 */
function prixConseille(c, { marge = num(S.params?.margeVisee, 15) / 100, aujourdhui = today() } = {}) {
  const cout = coutAllerRetour(c, aujourdhui), r = chanceRetour(c, aujourdhui), taux = num(S.params.tauxEUR, 10.9), devise = c.devise || "EUR", conv = (mad) => (devise === "EUR" ? mad / taux : mad);
  const retourAttendu = r.proba * (devise === "EUR" ? r.prixRetourEur : r.prixRetourEur * taux), coutDev = conv(cout.mad);
  const p = (m) => arrondi10(Math.max(0, coutDev / (1 - m) - retourAttendu));
  return { devise, cout: { ...cout, montant: Math.round(coutDev) }, retour: { ...r, attendu: Math.round(retourAttendu) }, marge, conseille: p(marge), plancher: arrondi10(Math.max(0, coutDev - retourAttendu)), sansRetour: arrondi10(coutDev / (1 - marge)),
    variantes: [0.1, 0.2].filter((x) => Math.abs(x - marge) > 0.001).map((x) => ({ marge: x, prix: p(x) })), fiable: cout.mad > 0 && (cout.source === "historique" || cout.manques.length <= 1) };
}
/** Prix passés : { client: [commandes du même client sur ce corridor], corridor: { mediane, n, devise } }. */
function historiquePrix(c) {
  const memeCorridor = (x) => x.id !== c.id && num(x.prix) > 0 && memeLieu(x.origine, c.origine) && memeLieu(x.destination, c.destination);
  const client = S.commandes.filter((x) => memeCorridor(x) && x.clientId === c.clientId).sort((a, b) => String(b.dateChargement).localeCompare(String(a.dateChargement))).slice(0, 5)
    .map((x) => ({ ref: x.ref, date: x.dateChargement, prix: num(x.prix), devise: x.devise || "EUR", gagne: x.statut !== "devis" && !x.perdu, perdu: !!x.perdu }));
  const devise = c.devise || "EUR", taux = num(S.params.tauxEUR, 10.9);
  const gagnes = S.commandes.filter((x) => memeCorridor(x) && x.statut !== "devis" && !x.perdu).map((x) => ((x.devise || "EUR") === devise ? num(x.prix) : devise === "EUR" ? num(x.prix) / taux : num(x.prix) * taux));
  return { client, corridor: { mediane: gagnes.length ? arrondi10(mediane2(gagnes)) : null, n: gagnes.length, devise } };
}

/* ---------- devis : envoi, réponse, taux de réussite ---------- */
/** Note un devis envoyé : prix, date, validité (jours) ; avec l'estimation du coût faite à ce moment (comparée plus tard au coût réel). */
function noterDevis(c, { prix, validiteJours = 7, date = today(), estimation = null, maintenant = new Date().toISOString() }) {
  // premier envoi : heure du tout premier devis de la commande (un nouveau prix ne le change pas) — sert au délai entre la demande et le devis
  const premier = c.devis?.premier || (c.devis?.date ? `${c.devis.date}T12:00:00.000Z` : date === String(maintenant).slice(0, 10) ? maintenant : `${date}T12:00:00.000Z`);
  c.prix = num(prix); c.devis = { prix: num(prix), devise: c.devise || "EUR", date, validite: dateISO(Date.parse(date + "T00:00:00Z") + validiteJours * 86400000), premier };
  if (estimation) c.estimation = estimation;
  delete c.perdu; return c.devis;
}
/** Ce qu'on garde du prix conseillé avec le devis : coût de l'aller-retour estimé (MAD), d'où il vient, complet ou non. */
const estimationDevis = (p, date = today()) => (num(p?.cout?.mad) > 0 ? { coutMad: Math.round(p.cout.mad), source: p.cout.source, n: p.cout.n || 0, complete: !!p.fiable, date } : null);
/**
 * Coût prévu au devis comparé au coût réel du voyage, une fois le voyage terminé (aller de la commande) :
 * { estime, reel, ecart, pct, voyage, source } en MAD, coût complet (direct + structure) des deux côtés ; null sans estimation ou avant la fin du voyage.
 */
function ecartEstimation(c) {
  const e = c?.estimation; if (!(num(e?.coutMad) > 0)) return null;
  const v = S.voyages.find((x) => x.commandeId === c.id && x.statut === "termine"); if (!v) return null;
  const m = margeVoyage(v), reel = Math.round(num(m?.total_direct) + num(m?.total_structure)); if (!(reel > 0)) return null;
  return { estime: e.coutMad, reel, ecart: reel - e.coutMad, pct: Math.round(((reel - e.coutMad) / e.coutMad) * 1000) / 10, voyage: v, source: e.source };
}
const MOTIFS_PERTE = [["prix", "Trop cher"], ["delai", "Délai ou date"], ["capacite", "Pas de camion disponible"], ["autre", "Autre"]];
function devisPerdu(c, { motif = "prix", prixConcurrent = 0, note = "" } = {}) { c.perdu = { date: today(), motif, ...(num(prixConcurrent) ? { prixConcurrent: num(prixConcurrent) } : {}), ...(note ? { note } : {}) }; return c.perdu; }
function devisAccepte(c) { delete c.perdu; if (c.statut === "devis") appliquerEtape(c, "confirme"); if (c.devis) c.devis.accepte = today(); return c; }
/** État d'un devis : "a_chiffrer" | "envoye" | "expire" | "gagne" | "perdu" | null (pas un devis). */
function etatDevis(c, aujourdhui = today()) {
  if (c.perdu) return "perdu";
  if (c.devis && c.statut !== "devis") return "gagne";
  if (c.statut !== "devis") return null;
  if (!c.devis) return "a_chiffrer";
  return c.devis.validite && c.devis.validite < aujourdhui ? "expire" : "envoye";
}
/** Taux de devis gagnés depuis une date : { envoyes, gagnes, perdus, enAttente, taux, motifs: { motif: n }, prixMoyenGagne, prixMoyenPerdu }. */
function tauxDevis(depuis = "", aujourdhui = today()) {
  const l = S.commandes.filter((c) => c.devis && (!depuis || c.devis.date >= depuis)), r = { envoyes: l.length, gagnes: 0, perdus: 0, enAttente: 0, motifs: {}, prixMoyenGagne: 0, prixMoyenPerdu: 0 };
  const g = [], p = [];
  for (const c of l) { const e = etatDevis(c, aujourdhui); if (e === "gagne") { r.gagnes++; g.push(versMAD(c.devis.prix, c.devis.devise)); } else if (e === "perdu") { r.perdus++; p.push(versMAD(c.devis.prix, c.devis.devise)); r.motifs[c.perdu.motif] = (r.motifs[c.perdu.motif] || 0) + 1; } else r.enAttente++; }
  r.taux = r.gagnes + r.perdus ? Math.round((r.gagnes / (r.gagnes + r.perdus)) * 100) : null;
  r.prixMoyenGagne = g.length ? Math.round(g.reduce((a, b) => a + b, 0) / g.length) : 0; r.prixMoyenPerdu = p.length ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : 0;
  return r;
}
/** Texte du devis à envoyer (français, anglais, espagnol selon le client) ; avec l'adresse du devis en ligne quand il y en a une. */
function texteDevis(c, url = "") {
  const cl = parId(S.clients, c.clientId) || {}, L = ["en", "es"].includes(cl.langueNotif) ? cl.langueNotif : "fr", d = c.devis || {}, k = typeof conditionsAttente === "function" ? conditionsAttente(c) : null;
  const prix = `${fmt(d.prix ?? c.prix, 0)} ${(d.devise || c.devise) === "EUR" ? "€" : "MAD"} HT`, date = (x) => (x ? x.split("-").reverse().join("/") : "—"), m = [c.palettes && `${c.palettes} pal.`, c.poids && `${fmt(c.poids)} kg`, Number.isFinite(c.tempMin) ? `${c.tempMin}${c.tempMax !== c.tempMin ? "/" + c.tempMax : ""} °C` : ""].filter(Boolean).join(", ");
  const lien = url ? { fr: `\nPour accepter le devis ou nous répondre en un clic : ${url}`, en: `\nTo accept the quotation or reply in one click: ${url}`, es: `\nPara aceptar el presupuesto o respondernos con un clic: ${url}` }[L] : "";
  const att = k?.tarif ? { fr: ` Attente au-delà de ${k.franchiseH} h par quai : ${k.tarif} ${k.devise === "EUR" ? "€" : "MAD"}/h.`, en: ` Waiting time beyond ${k.franchiseH} h per dock: ${k.tarif} ${k.devise === "EUR" ? "€" : "MAD"}/h.`, es: ` Espera más allá de ${k.franchiseH} h por muelle: ${k.tarif} ${k.devise === "EUR" ? "€" : "MAD"}/h.` }[L] : "";
  const T = {
    fr: `Bonjour${cl.contact ? " " + cl.contact : ""},\n\nPour votre transport ${c.origine} → ${c.destination}${m ? ` (${m})` : ""}, chargement le ${date(c.dateChargement)} : ${prix}, traversée et péages inclus.${att}\nPrix valable jusqu'au ${date(d.validite)}.${lien}\n\nCordialement,\n${S.entreprise?.nom || ""}`,
    en: `Hello${cl.contact ? " " + cl.contact : ""},\n\nFor your shipment ${c.origine} → ${c.destination}${m ? ` (${m})` : ""}, loading on ${date(c.dateChargement)}: ${prix}, ferry and tolls included.${att}\nPrice valid until ${date(d.validite)}.${lien}\n\nBest regards,\n${S.entreprise?.nom || ""}`,
    es: `Buenos días${cl.contact ? " " + cl.contact : ""},\n\nPara su transporte ${c.origine} → ${c.destination}${m ? ` (${m})` : ""}, carga el ${date(c.dateChargement)}: ${prix}, travesía y peajes incluidos.${att}\nPrecio válido hasta el ${date(d.validite)}.${lien}\n\nSaludos cordiales,\n${S.entreprise?.nom || ""}`,
  };
  return { langue: L, texte: T[L].trim(), sujet: { fr: "Devis", en: "Quotation", es: "Presupuesto" }[L] + ` ${c.ref} — ${c.origine} → ${c.destination}` };
}

/* ---------- devis en ligne : lien sans compte servi par le relais (serveur/liens.js, serveur/page-devis.js) ---------- */
const langueDevis = (c) => { const L = parId(S.clients, c?.clientId)?.langueNotif; return ["en", "es"].includes(L) ? L : "fr"; };
/** Conditions du devis dans la langue du client (les mêmes que sur le devis imprimé). */
function conditionsDevis(c, L = langueDevis(c)) {
  const k = typeof conditionsAttente === "function" ? conditionsAttente(c) : null, dev = k?.devise === "EUR" ? "€" : "MAD", r = [];
  if (k) r.push({ fr: `Attente : ${k.franchiseH} h gratuites par quai (chargement, livraison)${k.tarif ? `, puis ${k.tarif} ${dev} HT de l'heure, par demi-heure entamée` : ""}.`,
    en: `Waiting time: ${k.franchiseH} h free per dock (loading, delivery)${k.tarif ? `, then ${k.tarif} ${dev} per hour excl. VAT, per half hour started` : ""}.`,
    es: `Espera: ${k.franchiseH} h gratis por muelle (carga, entrega)${k.tarif ? `, después ${k.tarif} ${dev} por hora sin IVA, por media hora iniciada` : ""}.` }[L]);
  r.push({ fr: "Documents d'export, d'origine et sanitaires fournis par l'expéditeur avant le chargement.", en: "Export, origin and sanitary documents provided by the shipper before loading.", es: "Documentos de exportación, de origen y sanitarios aportados por el expedidor antes de la carga." }[L]);
  r.push({ fr: "Transport soumis à la convention CMR.", en: "Carriage subject to the CMR convention.", es: "Transporte sujeto al convenio CMR." }[L]);
  r.push({ fr: "Prix valable sous réserve de disponibilité d'un camion à la date de chargement.", en: "Price subject to truck availability on the loading date.", es: "Precio sujeto a la disponibilidad de un camión en la fecha de carga." }[L]);
  return r;
}
/** Ce que l'application envoie au relais pour le devis en ligne d'une commande (jours : durée du lien, au-delà de la validité pour que le client revoie sa réponse). */
function corpsLienDevis(c) {
  const cl = parId(S.clients, c.clientId) || {}, E = S.entreprise || {}, d = c.devis || {}, L = langueDevis(c), delai = cl.delai ?? S.params?.delaiPaiement ?? 30;
  const jours = Math.max(7, Math.min(120, (d.validite ? Math.round((Date.parse(d.validite + "T00:00:00Z") - Date.parse(today() + "T00:00:00Z")) / 86400000) : 7) + 30));
  const details = [c.palettes && `${c.palettes} pal.`, c.poids && `${fmt(c.poids)} kg`, Number.isFinite(c.tempMin) ? `${c.tempMin}${c.tempMax !== c.tempMin && Number.isFinite(c.tempMax) ? " / " + c.tempMax : ""} °C` : ""].filter(Boolean).join(" · ");
  return { type: "devis", titre: `${c.ref} · ${cl.nom || ""}`.replace(/ · $/, ""), entreprise: E.nom || "", langue: L, jours, contact: { tel: E.tel || "", email: E.email || "" },
    devis: { ref: c.ref, client: cl.nom || "", contact: cl.contact || "", refClient: c.refClient || "", origine: c.origine || "", paysOrigine: c.paysOrigine || "", destination: c.destination || "", paysDest: c.paysDest || "",
      chargement: c.dateChargement || "", livraison: c.dateLivraison || "", marchandise: c.marchandise || "", details, prix: num(d.prix ?? c.prix), devise: d.devise || c.devise || "EUR", emis: d.date || "", validite: d.validite || "",
      inclus: { fr: "Transport, traversée et péages inclus", en: "Transport, ferry crossing and tolls included", es: "Transporte, travesía y peajes incluidos" }[L],
      paiement: { fr: `À ${delai} jours`, en: `${delai} days`, es: `A ${delai} días` }[L], conditions: conditionsDevis(c, L) } };
}
/** Le lien en ligne correspond-il encore au devis (même date, même prix) ? Sinon, un nouveau lien pour le nouveau prix. */
const lienDevisAJour = (c) => !!c.lienDevis?.id && !!c.devis && c.lienDevis.date === c.devis.date && num(c.lienDevis.prix) === num(c.devis.prix) && c.lienDevis.validite === c.devis.validite;
const MOTIF_REFUS_EN_PERTE = { prix: "prix", delai: "delai", autre: "autre" };
/**
 * Réponse du client lue sur le relais → appliquée à la commande. Renvoie { decision, texte, niveau } ou null si elle l'était déjà.
 * Accepté : la commande est confirmée (même si elle avait été marquée perdue), sa référence reprise. Refusé : devis perdu, avec la raison et son mot ;
 * mais une commande déjà confirmée entre-temps n'est pas défaite : c'est signalé, à vérifier avec le client.
 */
function appliquerReponseDevis(c, r) {
  if (!c?.devis || !r?.decision || c.devis.reponse?.date === r.date) return null;
  const cl = nomClient(c.clientId), jour = String(r.date || "").slice(0, 10) || today();
  c.devis.reponse = { decision: r.decision, nom: r.nom || "", date: r.date || new Date().toISOString(), refClient: r.refClient || "", mot: r.mot || "", motif: r.motif || "" };
  if (r.decision === "accepte") {
    const etaitPerdu = !!c.perdu; devisAccepte(c); c.devis.accepte = jour;
    if (r.refClient && !c.refClient) c.refClient = r.refClient;
    return { decision: "accepte", niveau: "ok", texte: `${cl} a accepté le devis ${c.ref} en ligne${r.nom ? ` (${r.nom})` : ""} : commande confirmée, à planifier${etaitPerdu ? " (elle était marquée perdue)" : ""}.` };
  }
  if (c.statut !== "devis") return { decision: "refuse", niveau: "warn", texte: `${cl} a refusé le devis ${c.ref} en ligne, mais la commande est déjà confirmée : à vérifier avec le client.` };
  devisPerdu(c, { motif: MOTIF_REFUS_EN_PERTE[r.motif] || "autre", note: r.mot ? `Réponse en ligne : ${r.mot}` : "Refusé en ligne par le client" }); c.perdu.date = jour; c.perdu.enLigne = true;
  return { decision: "refuse", niveau: "warn", texte: `${cl} a refusé le devis ${c.ref} en ligne${r.motif ? ` (${libDe(MOTIFS_PERTE, MOTIF_REFUS_EN_PERTE[r.motif] || "autre").toLowerCase()})` : ""}${r.mot ? ` : « ${r.mot} »` : ""}.` };
}
/** Relance d'un devis resté sans réponse, dans la langue du client : { langue, sujet, texte }. */
function texteRelanceDevis(c, url = "") {
  const cl = parId(S.clients, c.clientId) || {}, L = langueDevis(c), d = c.devis || {}, E = S.entreprise || {}, sal = { fr: "Bonjour", en: "Hello", es: "Buenos días" }[L] + (cl.contact ? " " + cl.contact : "");
  const prix = `${fmt(d.prix ?? c.prix, 0)} ${(d.devise || c.devise) === "EUR" ? "€" : "MAD"} HT`, v = d.validite ? d.validite.split("-").reverse().join("/") : "—", tr = `${c.origine || "?"} → ${c.destination || "?"}`;
  const T = {
    fr: { s: `Devis ${c.ref} — ${tr}`, t: `avez-vous pu regarder notre devis ${c.ref} pour votre transport ${tr} (${prix}, valable jusqu'au ${v}) ?${url ? `\nVous pouvez l'accepter ou nous répondre en un clic : ${url}` : ""}`, f: "Cordialement" },
    en: { s: `Quotation ${c.ref} — ${tr}`, t: `have you had a chance to look at our quotation ${c.ref} for your shipment ${tr} (${prix}, valid until ${v})?${url ? `\nYou can accept it or reply in one click: ${url}` : ""}`, f: "Best regards" },
    es: { s: `Presupuesto ${c.ref} — ${tr}`, t: `¿ha podido revisar nuestro presupuesto ${c.ref} para su transporte ${tr} (${prix}, válido hasta el ${v})?${url ? `\nPuede aceptarlo o respondernos con un clic: ${url}` : ""}`, f: "Saludos cordiales" },
  };
  return { langue: L, sujet: T[L].s, texte: `${sal},\n\n${T[L].t}\n\n${T[L].f},\n${E.nom || ""}`.trim() };
}
const joursRelanceDevis = () => Math.max(0, Math.round(num(S.params?.relanceDevisJours, 2)));
/** Jour et heure (ms) de la relance d'un devis : N jours après son envoi, 9 h 30 heure du Maroc, tant qu'il est valable ; null sinon. */
function quandRelanceDevis(c) {
  const n = joursRelanceDevis(); if (!n || !c?.devis?.date) return null;
  const jour = dateISO(Date.parse(c.devis.date + "T00:00:00Z") + n * 86400000);
  if (c.devis.validite && jour > c.devis.validite) return null;
  return dateHeureMaroc(jour, "09:30");
}
/**
 * Relances des devis sans réponse entre deux instants (même forme que planNotifications) : une ligne au fil de l'équipe (commercial) ;
 * un e-mail au client si S.params.relanceDevisAuto et une adresse, avec le lien du devis : le relais ne l'envoie pas si le client a répondu entre-temps.
 */
function planRelancesDevis({ depuis = Date.now(), jusqua = Date.now() + 7 * 86400000, urlLien = () => "" } = {}) {
  const r = [];
  for (const c of S.commandes || []) {
    if (c.statut !== "devis" || !c.devis || c.perdu || c.devis.reponse) continue; // la validité est vérifiée par quandRelanceDevis
    const quand = quandRelanceDevis(c); if (quand === null || quand < depuis || quand > jusqua) continue;
    const cl = parId(S.clients, c.clientId) || {}, lien = lienDevisAJour(c) && c.lienDevis.expire * 1000 > quand ? c.lienDevis : null, url = lien ? urlLien(lien) || "" : "";
    const auto = !!S.params?.relanceDevisAuto && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(cl.email || "").trim()), cle = `devis:${c.id}:${c.devis.date}:relance`;
    r.push({ id: `${cle}:equipe`, cle: `${cle}:equipe`, quand, canal: "in_app", audience: "commercial", destination: "", sujet: `Devis ${c.ref}`, commandeId: c.id,
      texte: `Devis ${c.ref} sans réponse depuis ${joursRelanceDevis()} j — ${cl.nom || "client"}, ${fmt(c.devis.prix, 0)} ${c.devis.devise === "EUR" ? "€" : "MAD"} HT, valable jusqu'au ${dateFr(c.devis.validite)} : ${auto ? "relance envoyée par e-mail au client." : "relancer le client."}` });
    if (auto) { const t = texteRelanceDevis(c, url); r.push({ id: `${cle}:client`, cle: `${cle}:client`, quand, canal: "email", audience: "client_externe", destination: cl.email.trim(), nom: cl.nom, langue: t.langue, sujet: t.sujet, texte: t.texte, commandeId: c.id, ...(lien ? { devis: { lien: lien.id } } : {}) }); }
  }
  return r.sort((a, b) => a.quand - b.quand);
}
