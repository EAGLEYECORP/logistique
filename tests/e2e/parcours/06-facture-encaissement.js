// Facturer et encaisser : facture d'un voyage livré, acompte par chèque, solde avec un écart de frais bancaires abandonné, retrait d'un encaissement,
// avoir partiel (retiré de la marge du voyage), avoir total (facture annulée, voyage à refacturer), suppression refusée (numérotation continue), PDF.
const pdfTexte = (b) => b.toString("latin1");
module.exports = {
  titre: "Facturer, encaisser, avoirs",
  async executer(t) {
    const { O } = t;
    for (const appareil of ["telephone", "bureau"]) {
      t.etape(O.NOMS_APPAREILS[appareil]);
      const etat = O.donnees();
      etat.params.tvaDefaut = 14;
      etat.clients.push({ id: "xk", nom: "Souss Export SARL", email: "achats@souss.example", ice: "001234567000089", delai: 60 });
      etat.voyages.push(
        { id: "xv0", ref: "V-2026-0050", clientId: "xk", statut: "termine", prix: 12000, devise: "MAD", origine: "Agadir", destination: "Casablanca", dateDepart: "2026-11-10", lignesCout: [], jalons: [{ type: "livre", date: "2026-11-11T15:00:00Z" }], traversees: [] },
        { id: "xv1", ref: "V-X1", clientId: "xk", statut: "termine", prix: 20000, devise: "MAD", dateDepart: "2026-11-01", lignesCout: [], factureId: "xf2", jalons: [], traversees: [] },
        { id: "xv2", ref: "V-X2", clientId: "xk", statut: "termine", prix: 8000, devise: "MAD", dateDepart: "2026-11-03", lignesCout: [], factureId: "xf3", jalons: [], traversees: [] });
      const F = (id, numero, ht, o = {}) => ({ id, numero, clientId: "xk", commandeIds: [], voyageIds: [], date: "2026-11-12", echeance: "2027-01-12", devise: "MAD", tva: 14, statut: "emise", lignes: [{ designation: "Transport", montant: ht }], ...o });
      etat.factures.push(F("xf1", "FAC-2026-0113", 10000), F("xf2", "FAC-2026-0114", 20000, { tva: 0, voyageIds: ["xv1"], envoi: { date: "2026-11-13T09:00:00Z", a: "achats@souss.example" } }), F("xf3", "FAC-2026-0115", 8000, { tva: 0, voyageIds: ["xv2"] }));
      const { page } = await t.ouvrir({ appareil, donnees: etat });
      const cliquer = async (num, act) => { await page.locator("#app tbody tr", { hasText: num }).locator(`[data-act="${act}"]`).first().click(); await page.waitForTimeout(250); };
      const facture = (id) => page.evaluate((x) => { const f = parId(S.factures, x); return { statut: f.statut, reste: resteFacture(f), paiements: (f.paiements || []).length }; }, id);

      // 1. facturer un voyage livré, depuis sa fiche
      await O.aller(page, "voyages", "voyagesOuverts.add('xv0'); filtreVoyages = 'termine'");
      await page.locator('[data-act="facturer-voyage"][data-id="xv0"]:visible').first().click(); await page.waitForTimeout(250);
      t.verif((await O.titreFenetre(page)).includes("V-2026-0050"), "« Facturer ce voyage » ouvre la facture préremplie");
      t.egal(await page.inputValue('#modale [name="montant"]'), "12000", "montant HT repris du prix du voyage");
      await O.valider(page);
      const nouvelle = await page.evaluate(() => { const f = S.factures.find((x) => (x.voyageIds || []).includes("xv0")); return f && { numero: f.numero, ttc: totauxFacture(f).ttc }; });
      t.verif(nouvelle && /^FAC-2026-\d{4}$/.test(nouvelle.numero) && nouvelle.ttc === 13680, `facture créée à la suite : ${nouvelle?.numero}, ${nouvelle?.ttc} MAD TTC (TVA 14 %)`);
      t.verif((await O.titreFenetre(page)).startsWith(`Envoyer ${nouvelle?.numero}`), "l'envoi de la facture est proposé aussitôt");
      await O.annuler(page);

      // 2. acompte par chèque puis solde avec écart de frais
      await O.aller(page, "factures", "filtreFac = 'attente'");
      await cliquer("FAC-2026-0113", "payer");
      t.egal(await page.inputValue('#modale [name="montant"]'), "11400", "encaisser : le reste à payer est proposé (11 400 TTC)");
      await page.fill('#modale [name="montant"]', "5000"); await page.selectOption('#modale [name="mode"]', "cheque"); await page.fill('#modale [name="ref"]', "CHQ 4512");
      await O.valider(page);
      let f1 = await facture("xf1");
      t.verif(f1.statut !== "payee" && f1.reste === 6400, `acompte de 5 000 : reste 6 400 (${f1.reste})`);
      const l1 = await O.ligne(page, "FAC-2026-0113"); t.verif(/6 400/.test(l1), `la ligne de la facture montre le reste dû (${(l1.match(/[^/]*6 400[^/]*/) || [""])[0].trim()})`);
      await cliquer("FAC-2026-0113", "payer");
      await page.fill('#modale [name="montant"]', "6385"); await page.check('#modale [name="suite"][value="solder"]');
      await O.valider(page);
      f1 = await facture("xf1");
      t.verif(f1.statut === "payee" && f1.reste === 0, "6 385 reçus, écart de 15 abandonné (frais bancaires) : facture réglée");

      // 3. détail, puis retrait de l'écart : la facture redevient due
      await O.aller(page, "factures", "filtreFac = 'toutes'");
      await cliquer("FAC-2026-0113", "paiements");
      const lignesDetail = await page.locator("#modale .enc-liste li").count();
      t.verif(lignesDetail >= 3, `détail : acompte, solde et écart listés (${lignesDetail} lignes)`);
      await page.locator('#modale [data-enc^="retirer|"]').last().click(); await page.waitForTimeout(250);
      await O.valider(page); await O.fermer(page);
      f1 = await facture("xf1");
      t.verif(f1.statut !== "payee" && f1.reste === 15, `écart retiré : reste 15 (${f1.reste})`);

      // 4. avoir partiel sur une facture envoyée : retiré du chiffre d'affaires du voyage
      await O.aller(page, "factures", "filtreFac = 'attente'");
      await cliquer("FAC-2026-0114", "avoir");
      await page.check('#modale [name="genre"][value="partiel"]'); await page.fill('#modale [name="montantHT"]', "2000");
      await page.selectOption('#modale [name="motif"]', "litige"); await page.fill('#modale [name="designation"]', "Remise retard de livraison");
      await O.valider(page); await O.fermer(page);
      const marge = await page.evaluate(() => { const v = parId(S.voyages, "xv1"); return { avoirs: coutVoyage(v).avoirs, revenu: margeVoyage(v).revenu, reste: resteFacture(parId(S.factures, "xf2")), numero: (S.avoirs || [])[0]?.numero }; });
      t.verif(marge.numero === "AV-2026-0001", `avoir numéroté ${marge.numero}`);
      t.verif(marge.reste === 18000 && marge.avoirs > 0, `avoir partiel de 2 000 : reste dû 18 000, retiré du voyage (${marge.avoirs})`);

      // 5. une facture envoyée ne se supprime pas : l'avoir est proposé
      await cliquer("FAC-2026-0114", "suppr");
      const refus = await page.evaluate(() => document.querySelector("#modale[open]")?.innerText || "");
      t.verif(/avoir/i.test(refus), "supprimer une facture envoyée : refusé, l'avoir est proposé");
      await O.fermer(page);
      t.verif(await page.evaluate(() => !!parId(S.factures, "xf2")), "la facture est toujours là");

      // 6. avoir total : facture annulée, voyage à refacturer
      await cliquer("FAC-2026-0115", "avoir"); await page.check('#modale [name="genre"][value="total"]');
      await O.valider(page); await O.fermer(page);
      const annulee = await page.evaluate(() => ({ statut: parId(S.factures, "xf3").statut, aRefacturer: !factureDuVoyage(parId(S.voyages, "xv2")) }));
      t.verif(annulee.statut === "annulee" && annulee.aRefacturer, "avoir total : facture annulée, voyage de nouveau à facturer");

      // 7. onglet Avoirs, PDF de l'avoir, PDF d'une facture réglée en partie
      await page.locator('#app [data-act="filtre"][data-id="avoirs"]').click(); await page.waitForTimeout(250);
      t.verif((await O.ligne(page, "AV-2026-0001")).includes("FAC-2026-0114"), "onglet Avoirs : l'avoir cite sa facture d'origine");
      const pdfAv = await O.telecharger(page, () => page.locator("#app tbody tr", { hasText: "AV-2026-0001" }).locator('[data-act="avoir-pdf"]').click());
      t.verif(pdfAv && pdfTexte(pdfAv.octets).startsWith("%PDF") && /AVOIR/.test(pdfTexte(pdfAv.octets)), `PDF de l'avoir téléchargé (${pdfAv?.nom})`);
      await O.aller(page, "factures", "filtreFac = 'attente'");
      const pdfFac = await O.telecharger(page, () => page.locator("#app tbody tr", { hasText: "FAC-2026-0114" }).locator('[data-act="facture-pdf"]').click());
      t.verif(pdfFac && pdfTexte(pdfFac.octets).startsWith("%PDF"), `PDF de la facture téléchargé (${pdfFac?.nom})`);
      t.verif(!(await O.deborde(page)), "factures : rien ne dépasse l'écran");
    }
  },
};
