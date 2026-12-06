"use strict";
/* ============================================================
   Encaissements et avoirs (interface) — logique dans encaissements.js et noyau.js.
   · « Encaisser » : montant (le reste dû par défaut), date, mode, référence ; moins que le reste : acompte (le reste reste dû et
     relancé) ou facture soldée avec l'écart abandonné (frais bancaires, change, reliquat) ;
   · « Avoir » : total (annule la facture ; ses voyages et commandes redeviennent à facturer) ou partiel (remise, litige, erreur) ;
     PDF, impression, envoi au client comme une facture ;
   · « Détail » : encaissements et avoirs d'une facture, retrait d'un encaissement saisi par erreur ;
   · onglet « Avoirs » de la page Factures ;
   · une facture envoyée, réglée, créditée ou qui n'est pas la dernière de l'année ne se supprime plus : elle s'annule par avoir.
   ============================================================ */

const symboleDevise = (d) => (d === "EUR" ? "€" : "MAD");
/** Sous le montant d'une facture : réglé, avoirs, reste, trop-perçu. */
function resumeEncaissements(f) {
  const regle = paiementsDe(f).filter((p) => p.mode !== "ecart").reduce((s, p) => s + num(p.montant), 0), ecarts = paiementsDe(f).filter((p) => p.mode === "ecart").reduce((s, p) => s + num(p.montant), 0), av = totalAvoirs(f), tp = tropPercu(f);
  if (!(paiementsDe(f).length && (av > 0.005 || resteFacture(f) > 0.005 || ecarts > 0.005)) && !(av > 0.005)) return "";
  const parts = [regle > 0.005 && `réglé ${fmtDevise(regle, f.devise)}`, ecarts > 0.005 && `écart ${fmtDevise(ecarts, f.devise)}`, av > 0.005 && `avoir ${fmtDevise(av, f.devise)}`, f.statut !== "annulee" && resteFacture(f) > 0.005 && `reste ${fmtDevise(resteFacture(f), f.devise)}`, tp > 0.005 && `trop-perçu ${fmtDevise(tp, f.devise)}`].filter(Boolean);
  return parts.length ? `<span class="sub enc-resume">${esc(parts.join(" · "))}</span>` : "";
}
/** Boutons « Avoir » et « Détail » d'une facture. */
function actionsEncaissements(f) {
  return `${f.statut !== "annulee" && creditableHT(f) > 0.005 ? btn("avoir", "Avoir", { id: f.id, icone: "receipt", cls: "btn ghost sm" }) : ""}${paiementsDe(f).length || avoirsDe(f).length ? btn("paiements", "Détail", { id: f.id, cls: "btn ghost sm" }) : ""}`;
}

/* ---------- encaisser ---------- */
async function ouvrirEncaissement(f, erreur = "", init = {}) {
  if (!factureOuverte(f)) return toast(`${f.numero} n'a plus rien à encaisser.`, "warn");
  const reste = resteFacture(f), t = totauxFacture(f), regle = totalRegle(f), av = totalAvoirs(f), d = symboleDevise(f.devise);
  const v = await modale({ titre: `Encaisser ${f.numero}`, valider: "Enregistrer", corps: `
    ${erreur ? `<p class="erreur-form">${esc(erreur)}</p>` : ""}
    <p class="hint" style="margin:0 0 12px">${esc(nomClient(f.clientId))} · TTC ${esc(fmtDevise(t.ttc, f.devise))}${regle > 0.005 ? ` · déjà réglé ${esc(fmtDevise(regle, f.devise))}` : ""}${av > 0.005 ? ` · avoirs ${esc(fmtDevise(av, f.devise))}` : ""} · <strong>reste dû ${esc(fmtDevise(reste, f.devise))}</strong></p>
    <div class="form-grid">
      <label class="f">Montant reçu (${d})<input name="montant" type="number" step="0.01" min="0.01" max="${reste}" value="${esc(init.montant ?? reste)}" required></label>
      <label class="f">Date<input name="date" type="date" value="${esc(init.date || today())}" required></label>
      <label class="f">Mode<select name="mode">${MODES_PAIEMENT.map(([k, l]) => `<option value="${k}" ${k === (init.mode || "virement") ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="f">Référence (n° de chèque, de virement)<input name="ref" value="${esc(init.ref || "")}" maxlength="60"></label>
    </div>
    <div class="section-title">Si le montant reçu est inférieur au reste dû</div>
    <label class="check"><input type="radio" name="suite" value="du" ${init.suite !== "solder" ? "checked" : ""}><span>Le reste reste dû (acompte, paiement partiel) : la facture reste à encaisser et ses relances continuent</span></label>
    <label class="check"><input type="radio" name="suite" value="solder" ${init.suite === "solder" ? "checked" : ""}><span>Solder la facture : l'écart est abandonné</span></label>
    <label class="f" style="margin-top:6px">Motif de l'écart abandonné<select name="motifEcart">${MOTIFS_ECART.map(([k, l]) => `<option value="${k}" ${k === init.motifEcart ? "selected" : ""}>${l}</option>`).join("")}</select></label>` });
  if (!v) return;
  const r = enregistrerPaiement(f, { date: v.date, montant: num(v.montant), mode: v.mode, ref: v.ref, solder: v.suite === "solder", motifEcart: v.motifEcart });
  if (r.erreur) return ouvrirEncaissement(f, r.erreur, v);
  sauver();
  toast(factureOuverte(f) ? `${f.numero} : ${fmtDevise(r.paiement.montant, f.devise)} encaissés, reste ${fmtDevise(resteFacture(f), f.devise)}` : `${f.numero} soldée${r.ecart ? ` (écart de ${fmtDevise(r.ecart.montant, f.devise)} : ${libModePaiement(r.ecart).toLowerCase()})` : ""}`, "ok");
  rafraichir();
}

/* ---------- avoir ---------- */
async function ouvrirAvoir(f, erreur = "", init = {}) {
  if (f.statut === "annulee") return toast(`${f.numero} est déjà annulée par avoir.`, "warn");
  const restant = creditableHT(f), t = totauxFacture(f), regle = totalRegle(f), d = symboleDevise(f.devise), ttcRestant = arrondiMontant(restant * (1 + num(f.tva) / 100));
  const v = await modale({ titre: `Avoir sur ${f.numero}`, valider: "Émettre l'avoir", corps: `
    ${erreur ? `<p class="erreur-form">${esc(erreur)}</p>` : ""}
    <p class="hint" style="margin-top:0">${esc(nomClient(f.clientId))} · facture du ${esc(dateFr(f.date))} · TTC ${esc(fmtDevise(t.ttc, f.devise))}${avoirsDe(f).length ? ` · déjà crédité ${esc(fmtDevise(totalAvoirs(f), f.devise))}` : ""}${regle > 0.005 ? ` · déjà réglé ${esc(fmtDevise(regle, f.devise))}` : ""}. Un avoir corrige une facture émise sans la supprimer : la numérotation reste continue.</p>
    <label class="check"><input type="radio" name="genre" value="total" ${init.genre === "total" ? "checked" : ""}><span><strong>Annuler la facture</strong> : avoir de ${esc(fmtDevise(restant, f.devise))} HT (${esc(fmtDevise(ttcRestant, f.devise))} TTC)</span></label>
    <label class="check" style="padding-left:28px"><input type="checkbox" name="liberer" ${init.liberer === false ? "" : "checked"}><span>Ses voyages et commandes redeviennent « à facturer », pour refaire une facture juste (décochez si le transport ne doit pas être refacturé)</span></label>
    <label class="check"><input type="radio" name="genre" value="partiel" ${init.genre !== "total" ? "checked" : ""}><span><strong>Avoir partiel</strong> : remise, litige, erreur sur une partie</span></label>
    <div class="form-grid">
      <label class="f">Montant HT de l'avoir partiel (${d})<input name="montantHT" type="number" step="0.01" min="0.01" max="${restant}" value="${esc(init.montantHT || "")}" placeholder="au plus ${esc(fmt(restant, 2))}"></label>
      <label class="f">Motif<select name="motif">${MOTIFS_AVOIR.map(([k, l]) => `<option value="${k}" ${k === (init.motif || "erreur") ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="f full">Libellé sur l'avoir (facultatif)<input name="designation" value="${esc(init.designation || "")}" maxlength="200" placeholder="par exemple : remise pour retard de livraison du 12/11"></label>
      <label class="f">Date de l'avoir<input name="date" type="date" value="${esc(init.date || today())}" min="${esc(f.date || "")}" required></label>
    </div>
    <p class="hint">TVA de la facture (${esc(fmt(f.tva))} %). L'avoir partiel est retiré du chiffre d'affaires et de la marge des voyages de la facture.${regle > 0.005 ? " La facture est déjà réglée en partie : ce qui dépasse le reste dû devient un trop-perçu, à rembourser ou à déduire d'une prochaine facture." : ""}</p>` });
  if (!v) return;
  const r = creerAvoir(f, { total: v.genre === "total", montantHT: num(v.montantHT), motif: v.motif, designation: v.designation, date: v.date, liberer: !!v.liberer });
  if (r.erreur) return ouvrirAvoir(f, r.erreur, { ...v, liberer: !!v.liberer });
  sauver(); rafraichir();
  const a = r.avoir, ttc = totauxFacture(a).ttc;
  toast(`${a.numero} émis · ${fmtDevise(ttc, a.devise)} TTC${f.statut === "annulee" ? ` · ${f.numero} annulée` : factureOuverte(f) ? ` · reste dû ${fmtDevise(resteFacture(f), f.devise)}` : ""}`, "ok");
  if (typeof envoyerAvoir === "function" && (await confirmer(`Envoyer ${a.numero} maintenant ?`, "Le client reçoit l'avoir en PDF, avec le reste à régler sur la facture.", "Envoyer"))) await envoyerAvoir(a);
}

/* ---------- détail : encaissements et avoirs d'une facture ---------- */
let actionDetailFacture = null;
async function ouvrirDetailFacture(f) {
  for (;;) {
    const t = totauxFacture(f), p = [...paiementsDe(f)].sort((a, b) => String(a.date).localeCompare(String(b.date))), av = avoirsDe(f);
    const corps = `<p class="hint" style="margin-top:0">${esc(nomClient(f.clientId))} · TTC ${esc(fmtDevise(t.ttc, f.devise))} · ${esc(etatFacture(f).texte)}</p>
      <div class="section-title">Encaissements</div>
      ${p.length ? `<ul class="enc-liste">${p.map((x) => `<li><div><strong class="num">${esc(fmtDevise(x.montant, f.devise))}</strong><span class="sub">${esc(dateFr(x.date))} · ${esc(libModePaiement(x))}${x.ref ? ` · réf. ${esc(x.ref)}` : ""}${x.source === "releve" ? " · relevé bancaire" : ""}${x.libelle ? ` · ${esc(x.libelle)}` : ""}</span></div><button type="button" class="btn ghost sm" data-enc="retirer|${esc(x.id)}">Retirer</button></li>`).join("")}</ul>` : `<p class="hint">Aucun encaissement.</p>`}
      <div class="section-title">Avoirs</div>
      ${av.length ? `<ul class="enc-liste">${av.map((a) => `<li><div><strong>${esc(a.numero)}</strong> <span class="num">${esc(fmtDevise(totauxFacture(a).ttc, a.devise))} TTC</span><span class="sub">${esc(dateFr(a.date))} · ${esc(libDe(MOTIFS_AVOIR, a.motif))}${a.envoi ? ` · envoyé le ${esc(dateFr(a.envoi.date.slice(0, 10)))}` : " · pas encore envoyé"}</span></div><div class="row"><button type="button" class="btn ghost sm" data-enc="avoir-pdf|${esc(a.id)}">PDF</button><button type="button" class="btn ghost sm" data-enc="avoir-envoyer|${esc(a.id)}">${a.envoi ? "Renvoyer" : "Envoyer"}</button></div></li>`).join("")}</ul>` : `<p class="hint">Aucun avoir.</p>`}
      <p class="hint">« Retirer » efface un encaissement saisi par erreur : la facture redevient due d'autant.</p>`;
    actionDetailFacture = null;
    await modale({ titre: `${f.numero} — encaissements et avoirs`, valider: "Fermer", annuler: "", corps });
    if (!actionDetailFacture) return;
    const [act, id] = actionDetailFacture;
    if (act === "retirer") {
      const x = p.find((y) => y.id === id);
      if (x && (await confirmer(`Retirer cet encaissement ?`, `${fmtDevise(x.montant, f.devise)} du ${dateFr(x.date)} (${libModePaiement(x)}). La facture redevient due d'autant.`, "Retirer"))) { retirerPaiement(f, id); sauver(); rafraichir(); toast("Encaissement retiré"); }
    }
    const a = parId(S.avoirs || [], id);
    if (act === "avoir-pdf" && a) { try { await telechargerAvoirPdf(a); } catch (e) { toast(`PDF impossible : ${e.message}`, "danger"); } }
    if (act === "avoir-envoyer" && a) await envoyerAvoir(a);
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("#modale [data-enc]"); if (!b) return;
  e.preventDefault(); actionDetailFacture = b.dataset.enc.split("|"); $("#modale").close();
});

/* ---------- onglet « Avoirs » de la page Factures ---------- */
function listeAvoirs() {
  const l = [...(S.avoirs || [])].sort((a, b) => String(b.numero).localeCompare(String(a.numero)));
  if (!l.length) return `<div class="card">${vide("receipt", "Aucun avoir", "Un avoir s'émet depuis une facture (bouton « Avoir ») : il la corrige ou l'annule sans la supprimer.")}</div>`;
  return `<div class="card"><div class="table-wrap"><table>
    <thead><tr><th>Avoir</th><th>Facture</th><th>Client</th><th>Date</th><th class="r">Montant TTC</th><th></th></tr></thead><tbody>
    ${l.map((a) => { const f = parId(S.factures, a.factureId), t = totauxFacture(a);
      return `<tr><td><strong>${esc(a.numero)}</strong><span class="sub">${esc(libDe(MOTIFS_AVOIR, a.motif))}${a.total ? " · annulation" : ""}</span></td>
        <td>${f ? esc(f.numero) : "—"}<span class="sub">${f ? esc(etatFacture(f).lib) : ""}</span></td><td>${esc(nomClient(a.clientId))}</td>
        <td>${esc(dateFr(a.date))}<span class="sub">${a.envoi ? `envoyé le ${esc(dateFr(a.envoi.date.slice(0, 10)))}` : "pas encore envoyé"}</span></td>
        <td class="r num">${esc(fmtDevise(t.ttc, a.devise))}<span class="sub">HT ${esc(fmt(t.ht, 2))} · TVA ${esc(fmt(a.tva))} %</span></td>
        <td><div class="actions">${btn("avoir-pdf", "PDF", { id: a.id, icone: "download", cls: "btn ghost sm" })}${btn("avoir-envoyer", a.envoi ? "Renvoyer" : "Envoyer", { id: a.id, icone: "upload", cls: `btn ${a.envoi ? "ghost " : ""}sm` })}${iconBtn("avoir-imprimer", "print", "Imprimer", a.id)}${iconBtn("avoir-suppr", "trash", "Supprimer", a.id, true)}</div></td></tr>`; }).join("")}
    </tbody></table></div></div>`;
}

/* ---------- branchements (page Factures, fiche du voyage) ---------- */
surAction("factures", ["payer", "avoir", "paiements", "suppr", "avoir-pdf", "avoir-envoyer", "avoir-imprimer", "avoir-suppr"], async (act, id) => {
  if (act.startsWith("avoir-")) {
    const a = parId(S.avoirs || [], id); if (!a) return;
    if (act === "avoir-pdf") { try { await telechargerAvoirPdf(a); toast(`${a.numero}.pdf téléchargé`); } catch (e) { toast(`PDF impossible : ${e.message}`, "danger"); } return; }
    if (act === "avoir-envoyer") return envoyerAvoir(a);
    if (act === "avoir-imprimer") return imprimerAvoir(a);
    const p = suppressionAvoirPermise(a);
    if (!p.ok) return modale({ titre: `${a.numero} ne peut pas être supprimé`, valider: "Fermer", annuler: "", corps: `<p style="margin-top:0">${esc(p.raison)} : le supprimer laisserait un trou dans la numérotation des avoirs. Pour le corriger, faites une nouvelle facture du montant à refacturer.</p>` });
    if (await confirmer(`Supprimer ${a.numero} ?`, "Seulement pour une erreur de saisie : la facture retrouve son reste dû (et ses voyages, si l'avoir les avait libérés).", "Supprimer")) { supprimerAvoir(a); sauver(); toast(`${a.numero} supprimé`); rafraichir(); }
    return;
  }
  const f = parId(S.factures, id); if (!f) return PASSER;
  if (act === "payer") return ouvrirEncaissement(f);
  if (act === "avoir") return ouvrirAvoir(f);
  if (act === "paiements") return ouvrirDetailFacture(f);
  if (act === "suppr") { // numérotation continue : sinon, avoir
    const p = suppressionFacturePermise(f); if (p.ok) return PASSER;
    if (f.statut === "annulee") return modale({ titre: `${f.numero} est annulée par avoir`, valider: "Fermer", annuler: "", corps: `<p style="margin-top:0">Une facture annulée reste dans la liste (numérotation continue, article 145 du CGI) : rien d'autre à faire.</p>` });
    if (await confirmer(`${f.numero} ne peut pas être supprimée`, `${p.raison}. Pour l'annuler sans casser la numérotation des factures (article 145 du CGI), émettez un avoir.`, "Faire un avoir")) return ouvrirAvoir(f, "", { genre: "total" });
    return;
  }
  return PASSER;
});
