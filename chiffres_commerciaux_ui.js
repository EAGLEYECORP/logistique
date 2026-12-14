"use strict";
/* ============================================================
   Chiffres commerciaux (interface) : page Commandes → Chiffres.
   Six chiffres clés de la période, demandes restées sans devis (avec « Trier » ou « Chiffrer »), devis en ligne,
   tableau par client, par trajet ou par mois, export pour Excel.
   Seulement pour un profil qui voit les prix (PAGES_FINANCES, profils.js). Calculs dans chiffres_commerciaux.js.
   ============================================================ */

let periodeChiffres = "90j", vueChiffres = "clients";
const PERIODES_CHIFFRES = [["90j", "90 jours"], ["12m", "12 mois"], ["annee", "Cette année"]];
const VUES_CHIFFRES = [["clients", "Par client"], ["corridors", "Par trajet"], ["mois", "Par mois"]];
/** Bornes de la période choisie, jusqu'à aujourd'hui. */
function bornesChiffres(p = periodeChiffres, aujourdhui = today()) {
  if (p === "12m") return { debut: ajouterJours(ajouterMois(aujourdhui, -12), 1), fin: aujourdhui };
  if (p === "annee") return { debut: `${aujourdhui.slice(0, 4)}-01-01`, fin: aujourdhui };
  return { debut: ajouterJours(aujourdhui, -89), fin: aujourdhui };
}
const pluriel = (n, un, plusieurs = `${un}s`) => `${fmt(n)} ${n > 1 ? plusieurs : un}`;
const segmentsChiffres = (liste, actif, act, nom) => `<div class="segmented" role="group" aria-label="${nom}">${liste.map(([k, l]) => `<button type="button" data-act="${act}" data-id="${k}" aria-pressed="${k === actif}" aria-selected="${k === actif}">${l}</button>`).join("")}</div>`;

/** Demandes restées sans devis : la plus ancienne d'abord, avec le geste qui la règle (une liste, lisible aussi sur téléphone). */
function blocSansDevis(l) {
  if (!l.length) return "";
  const lignes = l.slice(0, 8).map((x) => {
    const d = x.demande, c = x.commande, qui = x.clientId ? nomClient(x.clientId) : d.de?.nom || d.de?.email || "Expéditeur inconnu";
    const quoi = c ? `${lieu(c.origine, c.paysOrigine)} → ${lieu(c.destination, c.paysDest)}` : d.sujet || String(d.texte || "").slice(0, 80);
    const age = x.ageH < 48 ? `${x.ageH} h` : `${Math.floor(x.ageH / 24)} j`;
    return `<div class="chf-sd"><div class="qui"><strong>${esc(qui)}</strong><span class="sub">${esc(quoi)}</span></div>
      <div class="age">il y a ${age}<span class="sub">${x.etat === "a_trier" ? "à trier dans la boîte" : `${esc(c?.ref || "")} à chiffrer`}</span></div>
      <div class="geste">${x.etat === "a_trier" ? btn("chf-trier", "Trier", { id: d.id, icone: "mail", cls: "btn ghost sm" }) : btn("chf-chiffrer", "Chiffrer", { id: c.id, icone: "receipt", cls: "btn sm" })}</div></div>`;
  }).join("");
  return `<div class="card chf-sans-devis"><div class="card-head"><h2>Demandes sans devis · ${l.length}</h2>${badge("plus de 24 h", "danger")}</div>
    ${lignes}${l.length > 8 ? `<p class="hint">${l.length - 8} autre(s) dans la boîte des demandes et le filtre « À chiffrer » des commandes.</p>` : ""}</div>`;
}
/** Tableau par client, par trajet ou par mois. */
function tableauChiffres(lignes, vue) {
  if (!lignes.length) return `<div class="card">${vide("gauge", "Rien sur cette période", "Les demandes, devis et commandes de la période s'afficheront ici.")}</div>`;
  const trajet = vue === "corridors", premiere = { clients: "Client", corridors: "Trajet", mois: "Mois" }[vue];
  const sousDevis = (x) => [x.perdus && pluriel(x.perdus, "perdu"), x.expires && pluriel(x.expires, "expiré"), x.enAttente && `${fmt(x.enAttente)} en attente`].filter(Boolean).join(" · ");
  return `<div class="card"><div class="table-wrap"><table class="chf-table">
    <thead><tr><th>${premiere}</th><th class="r">Demandes</th><th class="r">Devis</th><th class="r">Gagnés</th><th class="r">Délai de réponse</th><th class="r">Chiffre d'affaires</th><th class="r">Marge directe</th>${trajet ? `<th class="r">Coût réel / devis</th>` : ""}</tr></thead><tbody>
    ${lignes.map((x) => `<tr><td><strong>${esc(vue === "mois" ? libMois(x.cle) : x.nom)}</strong></td>
      <td class="r num">${fmt(x.demandes)}${x.sansDevis ? `<span class="sub neg">${fmt(x.sansDevis)} sans devis</span>` : ""}</td>
      <td class="r num">${fmt(x.devis)}${sousDevis(x) ? `<span class="sub">${sousDevis(x)}</span>` : ""}</td>
      <td class="r num">${fmt(x.gagnes)}<span class="sub">${x.taux === null ? "—" : `${x.taux} %`}</span></td>
      <td class="r num">${libDelai(x.delaiH)}${x.nbDelais ? `<span class="sub">${pluriel(x.nbDelais, "demande")}</span>` : ""}</td>
      <td class="r num">${x.nb ? madK(x.ca) : "—"}${x.nb ? `<span class="sub">${pluriel(x.nb, "activité")}</span>` : ""}</td>
      <td class="r num ${couleurMarge(x.marge)}">${x.nb ? `<strong>${madK(x.marge)}</strong><span class="sub">${x.margePct === null ? "—" : `${fmt(x.margePct, 1)} %`}</span>` : "—"}</td>
      ${trajet ? `<td class="r num ${x.ecartPct > 5 ? "neg" : ""}">${x.nbEcarts ? `${x.ecartPct > 0 ? "+" : ""}${fmt(x.ecartPct, 1)} %<span class="sub">${pluriel(x.nbEcarts, "voyage")}</span>` : "—"}</td>` : ""}</tr>`).join("")}
    </tbody></table></div></div>`;
}

VUES.chiffres = {
  titre: "Chiffres commerciaux",
  sous: "De la demande reçue à la commande : par client, par trajet et par mois",
  actions: () => btn("chf-export", "Exporter pour Excel", { icone: "download", cls: "btn ghost" }),
  rendu() {
    const b = bornesChiffres(), r = chiffresCommerciaux(b), t = r.total;
    const periodes = segmentsChiffres(PERIODES_CHIFFRES, periodeChiffres, "chf-periode", "Période");
    if (!t.demandes && !t.devis && !t.nb) return `${periodes}<div class="card">${vide("gauge", "Aucun chiffre sur cette période", "Les demandes reçues, les devis envoyés et les commandes chargées pendant la période s'afficheront ici : taux de devis gagnés, délai de réponse, chiffre d'affaires et marge par client et par trajet.")}</div>`;
    const kpi = (icone, l, v, s = "", niv = "") => `<div class="kpi"><div class="l">${ic(icone)}${l}</div><div class="v">${v}</div><div class="s ${niv}">${s}</div></div>`;
    const detailDevis = [`${fmt(t.gagnes)} gagné${t.gagnes > 1 ? "s" : ""}`, `${fmt(t.perdus)} perdu${t.perdus > 1 ? "s" : ""}`, t.enAttente && `${fmt(t.enAttente)} en attente`, t.expires && `${fmt(t.expires)} expiré${t.expires > 1 ? "s" : ""} sans réponse`].filter(Boolean).join(" · ");
    const kpis = [
      kpi("mail", "Demandes reçues", fmt(t.demandes), t.sansDevis ? `${fmt(t.sansDevis)} sans devis depuis plus de 24 h` : t.demandes ? "Toutes ont eu une réponse" : "Aucune demande dans la boîte", t.sansDevis ? "danger" : ""),
      kpi("receipt", "Devis envoyés", fmt(t.devis), t.devis ? detailDevis : "Aucun devis sur la période", t.expires ? "warn" : ""),
      kpi("check", "Devis gagnés", t.taux === null ? "—" : `${t.taux}<small> %</small>`, t.taux === null ? "Aucune réponse encore" : "des devis qui ont eu une réponse", t.taux !== null && t.taux < 30 ? "warn" : ""),
      kpi("clock", "Délai de réponse", libDelai(t.delaiH), t.nbDelais ? `médiane, de la demande reçue au devis (${pluriel(t.nbDelais, "demande")})` : "Aucune demande de la boîte chiffrée"),
      kpi("box", "Chiffre d'affaires", t.nb ? `${fmt(t.ca)}<small> MAD</small>` : "—", t.nb ? `${pluriel(t.nb, "voyage ou commande", "voyages ou commandes")} chargés` : "Aucun chargement sur la période"),
      kpi("gauge", "Marge directe", t.margePct === null ? "—" : `${fmt(t.margePct, 1)}<small> %</small>`, t.nb ? `${fmt(t.marge)} MAD, avant charges fixes` : "", t.marge < 0 ? "danger" : ""),
    ].join("");
    const e = r.enLigne, enLigne = e.avecLien ? `<p class="chf-en-ligne">${ic("arrow")}<span>Devis en ligne : ${pluriel(e.avecLien, "devis envoyé", "devis envoyés")} avec un lien, ${fmt(e.ouverts)} ouvert${e.ouverts > 1 ? "s" : ""} par le client ; ${fmt(e.reponsesEnLigne)} réponse${e.reponsesEnLigne > 1 ? "s" : ""} donnée${e.reponsesEnLigne > 1 ? "s" : ""} en ligne, sur ${pluriel(e.reponses, "réponse")} reçue${e.reponses > 1 ? "s" : ""}.</span></p>` : "";
    return `${periodes}<div class="kpis chf-kpis">${kpis}</div>${blocSansDevis(r.sansDevis)}${enLigne}
      ${segmentsChiffres(VUES_CHIFFRES, vueChiffres, "chf-vue", "Regrouper")}${tableauChiffres(r[vueChiffres], vueChiffres)}
      <p class="hint">Du ${dateFr(b.debut)} au ${dateFr(b.fin)}. Chaque chiffre est compté à sa date : la demande à sa réception, le devis à son envoi, le chiffre d'affaires au chargement (les mêmes montants que la page Rentabilité : marge directe, avant charges fixes et frais généraux). « Gagnés » : part des devis qui ont eu une réponse. « Coût réel / devis » : coût complet de l'aller-retour relevé sur le voyage terminé, comparé à l'estimation faite au devis (devis chiffrés depuis la v5.30). Délai des devis d'avant la v5.30 : compté depuis leur jour, à midi.</p>`;
  },
  async agir(act, id) {
    if (act === "chf-periode") { periodeChiffres = id; return rafraichir(); }
    if (act === "chf-vue") { vueChiffres = id; return rafraichir(); }
    if (act === "chf-export") { const r = chiffresCommerciaux(bornesChiffres()); return exporterCSV("chiffres-commerciaux", lignesCsvChiffres(r)); }
    if (act === "chf-trier") { if (typeof filtreDemandes !== "undefined") filtreDemandes = "a_trier"; return afficher("demandes"); }
    if (act === "chf-chiffrer") { const c = parId(S.commandes, id); if (c && typeof chiffrerCommande === "function") { await chiffrerCommande(c); rafraichir(); } }
  },
};
