"use strict";
/* ============================================================
   Encaissements et avoirs — logique pure, testée. (Calculs de base dans noyau.js : resteFacture, paiementsDe, avoirsDe,
   majStatutFacture, remiseAvoirs.)
   · encaissement : montant, date, mode, référence ; partiel (acompte, paiement partiel : le reste reste dû) ou soldé avec un
     écart abandonné (frais bancaires, change, petit reliquat) ; retiré en cas d'erreur ;
   · avoir : total (annule la facture ; voyages et commandes redeviennent « à facturer » pour refaire une facture juste, sauf si
     le transport ne doit pas être refacturé) ou partiel (remise, litige, erreur) ; numéroté AV-AAAA-0001, à la TVA de la facture ;
     affecté au voyage (aller), au retour chargé ou à la commande, au prorata de leur prix : il retire son montant HT du chiffre
     d'affaires et de la marge ;
   · numérotation continue (article 145 du CGI) : une facture ne se supprime que si elle n'a été ni envoyée, ni réglée, ni
     créditée, et si c'est la dernière de l'année ; sinon elle s'annule par avoir. Même règle pour un avoir.
   Interface : encaissements_ui.js. Dépend de noyau.js et de relances.js (voyagesFacture).
   ============================================================ */

const MODES_PAIEMENT = [["virement", "Virement"], ["cheque", "Chèque"], ["lcn", "LCN / effet"], ["especes", "Espèces"]];
const MOTIFS_ECART = [["frais", "Frais bancaires"], ["change", "Écart de change"], ["reliquat", "Petit reliquat abandonné"]];
const MOTIFS_AVOIR = [["erreur", "Erreur de facturation"], ["remise", "Remise ou geste commercial"], ["litige", "Litige (retard, dommage, réserves)"], ["annulation", "Transport annulé"], ["double", "Facturé deux fois"], ["autre", "Autre motif"]];
const libModePaiement = (p) => (p.mode === "ecart" ? libDe(MOTIFS_ECART, p.motif) || "Écart abandonné" : libDe(MODES_PAIEMENT, p.mode) || p.mode || "—");

/**
 * Enregistre un encaissement sur une facture. solder : l'écart restant est abandonné (frais bancaires…) et la facture est soldée.
 * Renvoie { ok, paiement, ecart } ou { erreur }.
 */
function enregistrerPaiement(f, { date = today(), montant, mode = "virement", ref = "", source = "manuel", libelle = "", solder = false, motifEcart = "frais", recuMad = 0 } = {}) {
  if (!f) return { erreur: "Facture introuvable." };
  const reste = resteFacture(f), m = arrondiMontant(montant);
  if (!factureOuverte(f)) return { erreur: "Cette facture n'a plus rien à encaisser." };
  if (!(m > 0)) return { erreur: "Montant à saisir." };
  if (m > reste + 0.005) return { erreur: `Plus que le reste dû (${fmtDevise(reste, f.devise)}).` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return { erreur: "Date à saisir." };
  f.paiements = Array.isArray(f.paiements) ? f.paiements : [];
  const p = { id: uid(), date, montant: Math.min(m, reste), mode: MODES_PAIEMENT.some(([k]) => k === mode) ? mode : "virement", source, ...(ref ? { ref: String(ref).slice(0, 60) } : {}), ...(libelle ? { libelle: String(libelle).slice(0, 160) } : {}), ...(f.devise === "EUR" && num(recuMad) > 0 ? { recuMad: arrondiMontant(recuMad) } : {}) }; // dirhams crédités en banque pour une facture en euros
  f.paiements.push(p);
  const apres = arrondiMontant(reste - p.montant);
  let ecart = null;
  if (solder && apres > 0.005) { ecart = { id: uid(), date, montant: apres, mode: "ecart", motif: MOTIFS_ECART.some(([k]) => k === motifEcart) ? motifEcart : "frais", source }; f.paiements.push(ecart); }
  majStatutFacture(f);
  return { ok: true, paiement: p, ecart };
}
/** Retire un encaissement saisi par erreur (y compris le paiement total d'une facture marquée payée avant la v5.24). */
function retirerPaiement(f, id) {
  if (!f) return false;
  if (!Array.isArray(f.paiements)) {
    if (f.statut !== "payee" || id !== `${f.id}:total`) return false;
    f.paiements = []; delete f.paiement; majStatutFacture(f); return true;
  }
  const n = f.paiements.length; f.paiements = f.paiements.filter((p) => p.id !== id);
  if (f.paiements.length === n) return false;
  majStatutFacture(f); return true;
}

/* ---------- avoirs ---------- */
/** Ce que couvre une facture, pour affecter un avoir : [{ type: "voyage" | "commande", id, poids (MAD) }]. */
function ciblesFacture(f) {
  const r = [], vus = new Set(), ajouter = (type, id, poids) => { const k = `${type}:${id}`; if (!vus.has(k)) { vus.add(k); r.push({ type, id, poids: Math.max(0, num(poids)) }); } };
  const cmds = new Set(f.commandeIds || []), voyageIds = new Set(f.voyageIds || []);
  for (const cid of cmds) if (S.voyages.some((v) => v.commandeRetourId === cid)) { const c = parId(S.commandes, cid); ajouter("commande", cid, c ? versMAD(c.prix, c.devise) : 0); } // retour chargé facturé à part
  for (const v of S.voyages) if (v.factureId === f.id || voyageIds.has(v.id) || cmds.has(v.commandeId)) ajouter("voyage", v.id, coutVoyage(v).prixAller);
  for (const cid of cmds) if (!S.voyages.some((v) => v.commandeRetourId === cid || (v.commandeId === cid && vus.has(`voyage:${v.id}`)))) { const c = parId(S.commandes, cid); if (c) ajouter("commande", cid, versMAD(c.prix, c.devise)); }
  return r;
}
/** Répartit le montant HT d'un avoir sur ce que couvre la facture, au prorata des prix (à parts égales sans prix). */
function affecterAvoir(f, ht) {
  const c = ciblesFacture(f), total = arrondiMontant(ht); if (!c.length || !(total > 0)) return [];
  const somme = c.reduce((s, x) => s + x.poids, 0); let reste = total;
  return c.map((x, i) => { const part = i === c.length - 1 ? reste : arrondiMontant(total * (somme > 0 ? x.poids / somme : 1 / c.length)); reste = arrondiMontant(reste - part); return { type: x.type, id: x.id, ht: part }; }).filter((x) => x.ht > 0);
}
/** Montant HT encore créditable sur une facture. */
const creditableHT = (f) => Math.max(0, arrondiMontant(totauxFacture(f).ht - avoirsDe(f).reduce((s, a) => s + totauxFacture(a).ht, 0)));
/**
 * Émet un avoir sur une facture.
 * total : annule ce qui reste de la facture ; liberer (avec total) : ses voyages et commandes redeviennent « à facturer » (rien n'est
 * retiré du chiffre d'affaires, la nouvelle facture le portera) ; sans liberer, l'avoir est retiré du chiffre d'affaires (transport annulé).
 * Renvoie { ok, avoir } ou { erreur }.
 */
function creerAvoir(f, { total = false, montantHT, designation = "", motif = "erreur", date = today(), liberer = true } = {}) {
  if (!f) return { erreur: "Facture introuvable." };
  if (f.statut === "annulee") return { erreur: "Cette facture est déjà annulée par avoir." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return { erreur: "Date à saisir." };
  if (f.date && date < f.date) return { erreur: "Un avoir ne peut pas précéder sa facture." };
  const restant = creditableHT(f); if (restant <= 0.005) return { erreur: "Cette facture est déjà entièrement couverte par des avoirs." };
  const motifOk = MOTIFS_AVOIR.some(([k]) => k === motif) ? motif : "autre", deja = avoirsDe(f).length > 0;
  let lignes;
  if (total) lignes = deja ? [{ designation: `Annulation du solde de la facture ${f.numero}`, montant: restant }] : (f.lignes || []).map((l) => ({ designation: l.designation, montant: arrondiMontant(l.montant) }));
  else {
    const m = arrondiMontant(montantHT);
    if (!(m > 0)) return { erreur: "Montant HT de l'avoir à saisir." };
    if (m > restant + 0.005) return { erreur: `Au plus ${fmtDevise(restant, f.devise)} HT : ce qui n'est pas encore crédité sur la facture.` };
    lignes = [{ designation: String(designation || "").trim().slice(0, 200) || `${libDe(MOTIFS_AVOIR, motifOk)} — facture ${f.numero}`, montant: m }];
  }
  const ht = arrondiMontant(lignes.reduce((s, l) => s + num(l.montant), 0)), libere = !!(total && liberer);
  const a = { id: uid(), numero: prochainNumero("AV", S.avoirs || [], "numero", String(date).slice(0, 4)), factureId: f.id, clientId: f.clientId, date, devise: f.devise || "MAD", tva: num(f.tva), lignes, motif: motifOk, total: !!total, affectations: libere ? [] : affecterAvoir(f, ht) };
  if (libere) { // les voyages et commandes de la facture redeviennent à facturer ; gardé sur l'avoir pour pouvoir revenir en arrière
    a.liberes = { voyages: S.voyages.filter((v) => v.factureId === f.id).map((v) => v.id), commandes: S.commandes.filter((c) => c.factureId === f.id).map((c) => c.id), voyageIds: [...(f.voyageIds || [])] };
    S.voyages.forEach((v) => { if (v.factureId === f.id) delete v.factureId; }); S.commandes.forEach((c) => { if (c.factureId === f.id) c.factureId = null; }); f.voyageIds = [];
  }
  (S.avoirs ||= []).push(a);
  majStatutFacture(f);
  return { ok: true, avoir: a };
}
/** Le document est-il le dernier numéro de son année (préfixe-AAAA-NNNN) ? */
function dernierNumero(doc, liste) {
  const m = /^([A-Z]+)-(\d{4})-(\d+)$/.exec(doc?.numero || ""); if (!m) return true;
  return !(liste || []).some((x) => { const n = /^([A-Z]+)-(\d{4})-(\d+)$/.exec(x?.numero || ""); return x !== doc && n && n[1] === m[1] && n[2] === m[2] && Number(n[3]) > Number(m[3]); });
}
/** Peut-on supprimer cette facture sans casser la numérotation ? { ok, raison }. */
function suppressionFacturePermise(f) {
  if (!f) return { ok: false, raison: "Facture introuvable." };
  if (f.envoi) return { ok: false, raison: `${f.numero} a été envoyée au client` };
  if (paiementsDe(f).length) return { ok: false, raison: `${f.numero} a déjà un encaissement` };
  if (avoirsDe(f).length) return { ok: false, raison: `${f.numero} a déjà un avoir` };
  if (!dernierNumero(f, S.factures)) return { ok: false, raison: `${f.numero} n'est pas la dernière facture de l'année : la supprimer laisserait un trou dans la numérotation` };
  return { ok: true, raison: "" };
}
/** Peut-on supprimer cet avoir (erreur de saisie) ? Seulement s'il n'a pas été envoyé et que c'est le dernier. */
function suppressionAvoirPermise(a) {
  if (!a) return { ok: false, raison: "Avoir introuvable." };
  if (a.envoi) return { ok: false, raison: `${a.numero} a été envoyé au client` };
  if (!dernierNumero(a, S.avoirs)) return { ok: false, raison: `${a.numero} n'est pas le dernier avoir de l'année` };
  return { ok: true, raison: "" };
}
/** Supprime un avoir permis (et rétablit les liens qu'il avait libérés). Renvoie vrai si supprimé. */
function supprimerAvoir(a) {
  if (!suppressionAvoirPermise(a).ok) return false;
  const f = parId(S.factures, a.factureId);
  if (f && a.liberes) {
    for (const id of a.liberes.voyages || []) { const v = parId(S.voyages, id); if (v && !v.factureId) v.factureId = f.id; }
    for (const id of a.liberes.commandes || []) { const c = parId(S.commandes, id); if (c && !c.factureId) c.factureId = f.id; }
    f.voyageIds = [...new Set([...(f.voyageIds || []), ...(a.liberes.voyageIds || [])])];
  }
  S.avoirs = (S.avoirs || []).filter((x) => x.id !== a.id);
  if (f) majStatutFacture(f);
  return true;
}
