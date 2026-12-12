// De la commande au voyage : commande saisie à la main, planifiée en voyage (reprise des villes, dates, prix), étape marquée puis annulée,
// étape de port notée avec « Annuler » dans le message (lisible en clair et en sombre) qui remet tout comme avant.
module.exports = {
  titre: "Commande → voyage → étapes, annulation",
  async executer(t) {
    const { O } = t;
    for (const [appareil, theme] of [["telephone", "sombre"], ["bureau", "clair"]]) {
      t.etape(`${O.NOMS_APPAREILS[appareil]}, ${theme}`);
      const { page } = await t.ouvrir({ appareil, theme, page: "commandes" });

      // 1. nouvelle commande
      await O.ajouter(page);
      t.egal(await O.titreFenetre(page), "Nouvelle commande", appareil === "telephone" ? "le bouton « + » ouvre la nouvelle commande" : "« Nouvelle commande » ouvre le formulaire");
      await page.selectOption('#modale [name="clientId"]', "k2");
      await page.fill('#modale [name="marchandise"]', "Bobines de carton");
      await page.fill('#modale [name="origine"]', "Perpignan"); await page.selectOption('#modale [name="paysOrigine"]', "France");
      await page.fill('#modale [name="destination"]', "Casablanca"); await page.selectOption('#modale [name="paysDest"]', "Maroc");
      await page.fill('#modale [name="dateChargement"]', "2026-11-19"); await page.fill('#modale [name="dateLivraison"]', "2026-11-22");
      await page.fill('#modale [name="palettes"]', "26"); await page.fill('#modale [name="poids"]', "18000");
      await page.fill('#modale [name="prix"]', "1650"); await page.selectOption('#modale [name="devise"]', "EUR");
      await O.valider(page);
      const cmd = await page.evaluate(() => S.commandes.find((c) => c.marchandise === "Bobines de carton"));
      t.verif(cmd && /^CMD-2026-\d{4}$/.test(cmd.ref) && cmd.statut === "confirme", `commande ${cmd?.ref} créée, confirmée`);
      t.verif((await O.ligne(page, cmd.ref)).includes("Roussillon"), "elle apparaît dans la liste avec son client");

      // 2. planifier : le voyage reprend la commande
      await page.locator(`[data-act="planifier"][data-id="${cmd.id}"]:visible`).first().click(); await page.waitForTimeout(200);
      t.verif((await O.titreFenetre(page)).startsWith(`Planifier ${cmd.ref}`), "« Planifier » ouvre le voyage prérempli");
      t.egal([await page.inputValue('#modale [name="origine"]'), await page.inputValue('#modale [name="destination"]')], ["Perpignan", "Casablanca"], "villes reprises de la commande");
      await page.selectOption('#modale [name="chauffeurId"]', "h2").catch(() => {});
      await O.valider(page); await page.waitForTimeout(200);
      const voy = await page.evaluate((id) => { const v = S.voyages.find((x) => x.commandeId === id); return v && { id: v.id, ref: v.ref, prix: v.prix, devise: v.devise, trav: (v.traversees || []).length }; }, cmd.id);
      t.verif(voy && voy.prix === 1650 && voy.devise === "EUR", `voyage ${voy?.ref} créé au prix de la commande (1 650 €)`);
      t.verif(voy?.trav === 2, "traversées aller et retour préparées");
      t.verif(await page.evaluate((id) => ongletActif === "voyages" && !!document.querySelector(`details.fiche[open]`), voy.id), "la fiche du nouveau voyage est ouverte");

      // 3. étape suivante puis annulation
      const etapes = () => page.evaluate((id) => (parId(S.voyages, id).jalons || []).map((j) => j.type), voy.id);
      const bouton = page.locator(`details.fiche[open] [data-act="jalon"][data-id^="${voy.id}"]:visible`).first();
      t.verif(await bouton.count() > 0, "la fiche propose l'étape suivante");
      await bouton.click(); await page.waitForTimeout(200);
      if (await O.fenetreOuverte(page)) await O.valider(page);
      t.verif((await etapes()).includes("depart"), "« parti » noté sur le voyage");
      const equipe = await page.evaluate(([c, v]) => [S.commandes.find((x) => x.id === c).chauffeurId, parId(S.voyages, v).chauffeurId], [cmd.id, voy.id]);
      t.verif(equipe[0] && equipe[0] === equipe[1], "la commande suit son voyage (même chauffeur)");
      await page.locator(`details.fiche[open] [data-act="annuler-jalon"]:visible`).first().click(); await page.waitForTimeout(200);
      if (await O.fenetreOuverte(page)) await O.valider(page);
      t.egal(await etapes(), [], "« Annuler la dernière étape » retire le départ");

      // 4. étape de port sur le voyage en cours, « Annuler » dans le message
      await O.aller(page, "voyages", "voyagesOuverts.clear(); voyagesOuverts.add('v1')");
      const avant = await page.evaluate(() => JSON.stringify(parId(S.voyages, "v1")));
      const fait = page.locator('details.fiche[open] button[data-act="port-etape"]:visible').first();
      t.verif(await fait.count() > 0, "étapes du port proposées sur le voyage en cours");
      await fait.click(); await page.waitForTimeout(200);
      if (await O.fenetreOuverte(page)) await O.valider(page);
      t.verif(await page.evaluate((a) => JSON.stringify(parId(S.voyages, "v1")) !== a, avant), "étape du port enregistrée");
      const annulerBtn = page.locator("#toasts .toast-annuler").first();
      t.verif(await annulerBtn.count() > 0, "le message propose « Annuler »");
      const c = await annulerBtn.evaluate((b) => ({ fg: getComputedStyle(b).color, bg: getComputedStyle(b.closest(".toast")).backgroundColor }));
      const r = O.contraste(c.fg, c.bg);
      t.verif(r >= 4.5, `« Annuler » lisible en ${theme} (${r.toFixed(2)}:1)`);
      await annulerBtn.click(); await page.waitForTimeout(300);
      t.verif(await page.evaluate((a) => JSON.stringify(parId(S.voyages, "v1")) === a, avant), "« Annuler » remet le voyage exactement comme avant");
      t.verif(!(await O.deborde(page)), "voyages : rien ne dépasse l'écran");
    }
  },
};
