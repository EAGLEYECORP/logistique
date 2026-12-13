"use strict";
/* ============================================================
   Export pour le comptable — interface (Réglages → Données, et un lien depuis la page Factures).
   Choix du mois, totaux en MAD, contrôles avant l'envoi (ICE et taux se corrigent sur place), téléchargement du ZIP
   ou partage des trois CSV (le partage du téléphone n'accepte pas les ZIP). Logique : comptable.js.
   ============================================================ */

let moisCompta = ""; // mois choisi (AAAA-MM) ; par défaut, le mois dernier
const moisDernier = () => ajouterMois(`${today().slice(0, 7)}-01`, -1).slice(0, 7);
function moisChoisi(liste) { return liste.includes(moisCompta) ? moisCompta : liste.includes(moisDernier()) ? moisDernier() : liste[0]; }
const peutPartagerCsv = () => { try { return !!navigator.canShare?.({ files: [new File(["x"], "x.csv", { type: "text/csv" })] }); } catch { return false; } };

/** Une ligne de contrôle, avec de quoi corriger sur place quand c'est possible. */
function ligneControle(c) {
  const champ = (id, nom, lib, valeur, o = "") => `<form id="${id}" class="compta-fix"><input name="${nom}" value="${esc(valeur ?? "")}" aria-label="${esc(lib)}" ${o}><button class="btn sm">Enregistrer</button></form>`;
  let fix = "";
  if (c.code === "ice-client") fix = champ(`f-compta-ice-${c.clientId}`, "ice", `ICE de ${parId(S.clients, c.clientId)?.nom || ""}`, c.valeur, 'inputmode="numeric" placeholder="15 chiffres" autocomplete="off"');
  if (c.code === "tva-client") fix = champ(`f-compta-ice-${c.clientId}`, "ice", `N° de TVA de ${parId(S.clients, c.clientId)?.nom || ""}`, "", 'placeholder="ES B12345678, FR…" autocomplete="off"');
  if (c.code === "taux-manquant") fix = `${c.propose ? `<span class="sub">Proposé : ${esc(fmt(c.propose.taux, 4))}, ${esc(c.propose.source)}.</span>` : ""}${champ(`f-compta-taux-${c.genre === "avoir" ? "a" : "f"}-${c.pieceId}`, "taux", `Taux de ${c.titre.replace(/^Taux de /, "")} (MAD pour 1 €)`, c.propose ? String(c.propose.taux).replace(".", ",") : "", 'inputmode="decimal" placeholder="MAD pour 1 €" autocomplete="off"')}`;
  if (c.code === "ice-entreprise") fix = `<span class="row">${btn("compta-entreprise", "Compléter", { cls: "btn ghost sm" })}</span>`;
  return `<li class="${c.niveau === "corriger" ? "warn" : ""}">${ic(c.niveau === "corriger" ? "alert" : "flag")}<span><strong>${esc(c.titre)}</strong><span class="sub">${esc(c.texte)}</span>${fix}</span></li>`;
}

function carteComptable() {
  if ((typeof roleCourant === "function" && roleCourant().finances === false) || !S.factures.length) return "";
  const liste = moisComptables(), m = moisChoisi(liste), r = recapComptable(m), c = controlesComptables(m), fait = S.meta?.exportsComptables?.[m];
  const a = arrondiMontant, mad = (x) => `<td class="r num">${fmt(x, 2)}</td>`, net = { ht: a(r.factures.ht + r.avoirs.ht), tva: a(r.factures.tva + r.avoirs.tva), ttc: a(r.factures.ttc + r.avoirs.ttc) };
  const ligne = (lib, x, n, fort = false) => `<tr${fort ? ' class="total"' : ""}><td>${lib}</td><td class="r num">${n}</td>${mad(x.ht)}${mad(x.tva)}${mad(x.ttc)}</tr>`;
  const corriger = c.filter((x) => x.niveau === "corriger").length;
  return `<div class="card" id="carte-comptable">
    <div class="card-head"><h2>Export pour le comptable</h2>${fait ? badge(`Exporté le ${dateFr(String(fait).slice(0, 10))}`, "ok") : ""}</div>
    <label class="f compta-mois">Mois<select id="compta-mois">${liste.map((x) => `<option value="${x}"${x === m ? " selected" : ""}>${libMois(x)}</option>`).join("")}</select></label>
    <div class="table-wrap"><table class="compta-totaux">
      <thead><tr><th>${esc(libMois(m))}</th><th class="r">Pièces</th><th class="r">HT en MAD</th><th class="r">TVA en MAD</th><th class="r">TTC en MAD</th></tr></thead>
      <tbody>${ligne("Factures", r.factures, r.pieces.factures)}${r.pieces.avoirs ? ligne("Avoirs", r.avoirs, r.pieces.avoirs) + ligne("Ventes nettes", net, r.pieces.factures + r.pieces.avoirs, true) : ""}
        <tr><td>Encaissements</td><td class="r num">${r.pieces.encaissements}</td><td class="vide"></td><td class="vide"></td>${mad(r.encaissements.total)}</tr></tbody></table></div>
    ${r.sansTaux || r.encaissements.sansTaux ? `<p class="hint">${r.sansTaux + r.encaissements.sansTaux} ligne(s) en euros sans taux de change : comptées dans les pièces, pas dans les montants en MAD tant que le taux manque.</p>` : ""}
    ${c.length ? `<div class="groupe">Avant d'envoyer · ${c.length}</div><ul class="ctl compta-controles">${c.map(ligneControle).join("")}</ul>`
      : `<p class="compta-ok">${ic("check")}Rien à corriger : ICE, numéros et taux sont en ordre.</p>`}
    <div class="row">${btn("compta-telecharger", "Télécharger l'export", { icone: "download" })}${peutPartagerCsv() ? btn("compta-partager", "Partager les fichiers", { icone: "upload", cls: "btn ghost" }) : ""}</div>
    <p class="hint">Trois fichiers pour Excel : les ventes (factures et avoirs, les avoirs en négatif, avec la contre-valeur en MAD), les encaissements, et le récapitulatif par taux de TVA${corriger ? ", qui reprend aussi les points à corriger" : ""}. L'export reprend ce qui est sur les factures : le traitement de la TVA du transport international (taux, exonération) se voit avec votre comptable.</p>
  </div>`;
}

function noterExportComptable(m) { S.meta.exportsComptables = { ...(S.meta.exportsComptables || {}), [m]: new Date().toISOString() }; sauver(); }

async function agirComptable(act) {
  const m = moisChoisi(moisComptables());
  if (act === "compta-telecharger") {
    const z = exportComptableConstruire(m);
    telecharger(z.nom, z.octets, z.type); noterExportComptable(m);
    toast(`Export de ${libMois(m)} téléchargé : ${z.nom}`, "ok"); rafraichir(); return true;
  }
  if (act === "compta-partager") {
    const z = exportComptableConstruire(m), lus = await zipLire(z.octets), E = S.entreprise || {};
    const files = lus.map((f) => new File([f.donnees], f.nom, { type: "text/csv" }));
    try { await navigator.share({ title: `Export comptable — ${libMois(m)}`, text: `Ventes, encaissements et récapitulatif de ${libMois(m)}${E.nom ? ` — ${E.nom}` : ""}.`, files }); }
    catch (e) { if (e?.name !== "AbortError") toast("Partage impossible : téléchargez l'export.", "warn"); return true; }
    noterExportComptable(m); toast(`Export de ${libMois(m)} partagé`, "ok"); rafraichir(); return true;
  }
  if (act === "compta-entreprise") {
    ongletReglages = "general"; afficher("parametres");
    document.getElementById("carte-entreprise")?.scrollIntoView({ block: "start" }); return true;
  }
  return false;
}

function soumettreComptable(fid, v) {
  let x = /^f-compta-ice-(.+)$/.exec(fid);
  if (x) {
    const c = parId(S.clients, x[1]), ice = String(v.ice || "").trim(); if (!c) return true;
    if (!ice) { toast("Saisissez l'identifiant.", "warn"); return true; }
    if (clientMarocain(c) && !iceValide(ice)) { toast("L'ICE compte 15 chiffres.", "warn"); return true; }
    c.ice = clientMarocain(c) ? iceNormalise(ice) : ice; sauver(); toast(`${c.nom} : identifiant enregistré`, "ok"); rafraichir(); return true;
  }
  x = /^f-compta-taux-([fa])-(.+)$/.exec(fid);
  if (x) {
    const p = parId(x[1] === "a" ? S.avoirs || [] : S.factures, x[2]); if (!p) return true;
    const propose = x[1] === "f" ? tauxPropose(p) : null, t = num(v.taux), note = propose && Math.abs(propose.taux - t) < 0.00005 ? propose.source : "";
    const err = saisirTauxPiece(p, v.taux, note); if (err) { toast(err, "warn"); return true; }
    sauver(); toast(`${p.numero} : 1 € = ${fmt(p.tauxEUR, 4)} MAD`, "ok"); rafraichir(); return true;
  }
  return false;
}

enregistrerCarteReglages({
  onglet: "donnees", ordre: 5,
  rendu: carteComptable,
  soumettre: soumettreComptable,
  agir: agirComptable,
  apres() { document.getElementById("compta-mois")?.addEventListener("change", (e) => { moisCompta = e.target.value; rafraichir(); }); },
});

// Page Factures : en fin de mois, le chemin vers l'export.
if (VUES.factures) {
  blocPage("factures", { position: "apres", ordre: 90, rendu: () => (S.factures.length && (typeof roleCourant !== "function" || roleCourant().finances !== false)
    ? `<p class="hint compta-lien">${ic("download")}Fin de mois : ${btn("compta-ouvrir", "Export pour le comptable", { cls: "lien" })} (ventes, encaissements, TVA par taux).</p>` : "") });
  surAction("factures", ["compta-ouvrir"], () => { ongletReglages = "donnees"; afficher("parametres"); document.getElementById("carte-comptable")?.scrollIntoView({ block: "start" }); });
}
