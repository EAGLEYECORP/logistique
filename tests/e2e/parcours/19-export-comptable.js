// Export pour le comptable : Réglages → Données, choix du mois, contrôles avant l'envoi corrigés sur place (ICE du client,
// taux de change d'une facture en euros), puis le ZIP téléchargé et relu (ventes avec l'avoir en négatif, encaissements, récapitulatif),
// lisible par Excel en français (BOM, point-virgule, virgule décimale, dates jj/mm/aaaa). Sur téléphone : rien ne dépasse ;
// profil sans les finances : pas de carte. Depuis la page Factures, un lien mène à l'export.

/** Fichiers d'un ZIP « stocké » (sans compression), comme ceux de l'application : [{ nom, texte }]. */
function lireZip(b) {
  const r = []; let i = 0;
  while (i + 30 <= b.length && b.readUInt32LE(i) === 0x04034b50) {
    const taille = b.readUInt32LE(i + 18), lNom = b.readUInt16LE(i + 26), lExtra = b.readUInt16LE(i + 28), debut = i + 30 + lNom + lExtra;
    r.push({ nom: b.slice(i + 30, i + 30 + lNom).toString("utf8"), octets: b.slice(debut, debut + taille) });
    i = debut + taille;
  }
  return r.map((f) => ({ nom: f.nom, bom: f.octets[0] === 0xef && f.octets[1] === 0xbb && f.octets[2] === 0xbf, texte: f.octets.toString("utf8").replace(/^﻿/, "") }));
}
const lignesCsv = (t) => t.split(/\r?\n/).filter(Boolean);

module.exports = {
  titre: "Export pour le comptable (ventes, encaissements, TVA)",
  async executer(t) {
    const { O } = t;
    const carte = (page) => page.locator("#carte-comptable");
    const texteCarte = async (page) => (await carte(page).innerText()).replace(/[  ]/g, " ");
    const ouvrirDonnees = async (page) => { await page.locator('[data-act="onglet-reglages"][data-id="donnees"]').click(); await page.waitForTimeout(250); };
    const choisirMois = async (page, m) => { await page.selectOption("#compta-mois", m); await page.waitForTimeout(250); };
    const ligneTotaux = (page, lib) => page.evaluate((x) => { const tr = [...document.querySelectorAll("#carte-comptable .compta-totaux tbody tr")].find((r) => r.cells[0].textContent.trim() === x); return tr ? [...tr.cells].map((c) => c.textContent.trim().replace(/[  ]/g, " ")) : null; }, lib);

    t.etape("bureau : contrôles et corrections sur place");
    const { page, erreurs } = await t.ouvrir({ appareil: "bureau", page: "parametres" });
    await ouvrirDonnees(page);
    t.verif(await carte(page).isVisible(), "la carte « Export pour le comptable » est dans Réglages → Données");
    t.egal(await page.inputValue("#compta-mois"), "2026-10", "le mois proposé est le mois dernier (octobre 2026)");
    await choisirMois(page, "2026-11");
    let txt = await texteCarte(page);
    t.verif(/Avant d'envoyer · 3/i.test(txt), "novembre : 3 points avant d'envoyer");
    t.verif(/Votre ICE/.test(txt) && /ICE de Primeurs du Souss/.test(txt) && /Taux de FAC-2026-0112/.test(txt), "ICE de l'entreprise, ICE du client et taux de la facture en euros signalés");
    t.verif(/Proposé : 10,9000, taux figé du voyage V-2026-0038/.test(txt), "le taux figé du voyage est proposé");
    t.egal((await ligneTotaux(page, "Factures"))?.[1], "1", "la facture sans taux compte dans les pièces");
    t.verif(/sans taux de change/.test(txt), "…mais pas dans les montants en MAD, et c'est dit");

    // ICE du client : refusé s'il n'a pas 15 chiffres, puis enregistré (espaces retirés)
    const formIce = page.locator('form[id^="f-compta-ice-"]');
    await formIce.locator("input").fill("12345"); await formIce.locator("button").click(); await page.waitForTimeout(250);
    t.verif((await O.messages(page)).some((m) => /15 chiffres/.test(m)), "ICE de 5 chiffres : refusé (« 15 chiffres »)");
    await formIce.locator("input").fill("001 234 567 000 089"); await formIce.locator("button").click(); await page.waitForTimeout(300);
    t.egal(await page.evaluate(() => parId(S.clients, "k1").ice), "001234567000089", "ICE du client enregistré sur sa fiche, sans les espaces");

    // taux de la facture : la valeur proposée est déjà dans le champ
    const formTaux = page.locator('form[id^="f-compta-taux-f-"]');
    t.egal(await formTaux.locator("input").inputValue(), "10,9", "champ du taux prérempli avec la proposition");
    await formTaux.locator("button").click(); await page.waitForTimeout(300);
    const f1 = await page.evaluate(() => { const f = parId(S.factures, "f1"); return { taux: f.tauxEUR, saisi: !!f.tauxEURInfo?.saisi }; });
    t.verif(f1.taux === 10.9 && f1.saisi, "taux de FAC-2026-0112 enregistré sur la facture (10,9, saisi à la main)");
    txt = await texteCarte(page);
    t.verif(/Avant d'envoyer · 1/i.test(txt) && !/sans taux de change/.test(txt), "il ne reste que l'ICE de l'entreprise");
    t.egal((await ligneTotaux(page, "Factures"))?.slice(1).join(" | "), "1 | 37 060,00 | 0,00 | 37 060,00", "facture comptée en MAD : 3 400 € × 10,9");
    await page.reload(); await O.attendreApp(page); await ouvrirDonnees(page);
    t.verif(await page.evaluate(() => parId(S.factures, "f1").tauxEUR === 10.9 && parId(S.clients, "k1").ice === "001234567000089"), "corrections gardées après rechargement");

    t.etape("bureau : avoir, encaissement et fichiers");
    await page.evaluate(() => {
      const f = parId(S.factures, "f1");
      creerAvoir(f, { montantHT: 400, designation: "Remise retard", motif: "geste", date: "2026-11-14" });
      enregistrerPaiement(f, { date: "2026-11-15", montant: 1000, mode: "virement", ref: "VIR 77" });
      sauver(); rafraichir();
    });
    await page.waitForTimeout(250);
    if (await page.inputValue("#compta-mois") !== "2026-11") await choisirMois(page, "2026-11");
    t.egal((await ligneTotaux(page, "Avoirs"))?.slice(1).join(" | "), "1 | -4 360,00 | 0,00 | -4 360,00", "l'avoir apparaît en négatif, au taux de sa facture");
    t.egal((await ligneTotaux(page, "Ventes nettes"))?.[4], "32 700,00", "ventes nettes : 37 060 − 4 360");
    t.egal((await ligneTotaux(page, "Encaissements"))?.slice(-1)[0], "10 900,00", "encaissement de 1 000 € compté 10 900 MAD");

    const zip = await O.telecharger(page, () => page.locator('[data-act="compta-telecharger"]').click());
    t.egal(zip?.nom, "export-comptable-2026-11.zip", "un ZIP au nom du mois est téléchargé");
    const fichiers = zip ? lireZip(zip.octets) : [];
    t.egal(fichiers.map((f) => f.nom).join(", "), "ventes-2026-11.csv, encaissements-2026-11.csv, recapitulatif-2026-11.csv", "trois fichiers : ventes, encaissements, récapitulatif");
    t.verif(fichiers.length === 3 && fichiers.every((f) => f.bom), "chacun commence par le BOM UTF-8 (accents lus correctement par Excel)");
    const [ventes, enc, recap] = fichiers.map((f) => lignesCsv(f.texte));
    t.verif(ventes?.[0].startsWith('"Type";"N° de pièce";"Date"') && ventes[0].includes('"Taux de change (MAD pour 1 €)"') && ventes[0].includes('"TTC en MAD"'), "ventes : en-têtes en français, séparés par des points-virgules");
    const lf = ventes?.find((l) => l.includes("FAC-2026-0112") && l.startsWith('"Facture"')) || "", la = ventes?.find((l) => l.startsWith('"Avoir"')) || "";
    t.verif(lf.includes('"11/11/2026"') && lf.includes('"10,9000"') && lf.includes('"37060,00"') && lf.includes('"001234567000089"'), "facture : date jj/mm/aaaa, taux à 4 décimales, contre-valeur en MAD, ICE du client");
    t.verif(/^"Avoir";"AV-2026-\d{4}";"14\/11\/2026";"FAC-2026-0112"/.test(la) && la.includes('"-400,00"') && la.includes('"-4360,00"'), "avoir : sur la même feuille, en négatif, avec sa facture d'origine");
    t.verif(enc?.[0].startsWith('"Date";"Facture";"Client"') && enc.some((l) => l.includes('"15/11/2026";"FAC-2026-0112"') && l.includes('"VIR 77"') && l.includes('"1000,00"') && l.includes('"10900,00"')), "encaissements : date, facture, référence, montant en euros et en MAD");
    t.verif(recap?.some((l) => l.startsWith('"Total des ventes (net)"') && l.includes('"32700,00"')) && recap.some((l) => /ICE/.test(l)), "récapitulatif : total net en MAD et le point qui reste à corriger");
    await page.waitForTimeout(250);
    t.verif(/Exporté le/.test(await texteCarte(page)), "la carte garde la date de l'export du mois");

    // « Compléter » mène à la fiche de l'entreprise ; la page Factures mène à l'export
    await page.locator('[data-act="compta-entreprise"]').click(); await page.waitForTimeout(300);
    t.verif(await page.evaluate(() => ongletActif === "parametres" && ongletReglages === "general" && !!document.getElementById("carte-entreprise")), "« Compléter » ouvre Réglages → Général, fiche de l'entreprise");
    await O.aller(page, "factures");
    await page.locator('[data-act="compta-ouvrir"]').click(); await page.waitForTimeout(300);
    t.verif(await page.evaluate(() => ongletActif === "parametres" && ongletReglages === "donnees") && await carte(page).isVisible(), "page Factures : le lien « Export pour le comptable » ouvre la carte");
    t.verif(!await O.deborde(page), "rien ne dépasse sur le bureau");
    t.egal(erreurs.join(" | "), "", "aucune erreur dans la page");

    t.etape("téléphone");
    const tel = await t.ouvrir({ appareil: "telephone", page: "parametres" });
    await ouvrirDonnees(tel.page); await choisirMois(tel.page, "2026-11");
    t.verif(await carte(tel.page).isVisible() && /Avant d'envoyer · 3/i.test(await texteCarte(tel.page)), "la carte et ses contrôles sur téléphone");
    t.verif(!await O.deborde(tel.page), "rien ne dépasse la largeur de l'écran (412 px)");
    const vides = await tel.page.evaluate(() => [...document.querySelectorAll("#carte-comptable .compta-totaux td")].filter((td) => !td.textContent.trim() && td.offsetHeight > 0).length);
    t.egal(vides, 0, "pas de ligne vide dans les totaux (encaissements sans HT ni TVA)");
    const hauteur = await tel.page.evaluate(() => Math.min(...[...document.querySelectorAll("#carte-comptable .compta-fix input, #carte-comptable .compta-fix button")].map((e) => e.getBoundingClientRect().height)));
    t.verif(hauteur >= 36, `champs et boutons de correction assez grands pour le doigt (${Math.round(hauteur)} px)`);
    t.egal(tel.erreurs.join(" | "), "", "aucune erreur dans la page");

    t.etape("profil sans les finances");
    const ex = await t.ouvrir({ appareil: "telephone", stockage: { "logistique-role": JSON.stringify({ role: "exploitation" }) } });
    await O.aller(ex.page, "parametres", "ongletReglages = 'donnees'");
    t.egal(await carte(ex.page).count(), 0, "profil Exploitation : pas d'export comptable");
    await O.aller(ex.page, "factures");
    t.egal(await ex.page.locator('[data-act="compta-ouvrir"]').count(), 0, "ni de lien vers l'export");
  },
};
