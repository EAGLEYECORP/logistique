// Mode chauffeur, sur le téléphone laissé dans le camion : activé depuis Réglages → Appareil avec un PIN, l'appareil reste sur l'écran du chauffeur
// (même après rechargement) et cache clients, factures et marges ; les étapes se confirment en glissant (doigt ou clavier) ; plein saisi ;
// boutons larges ; sortie protégée par le PIN (code faux refusé).
module.exports = {
  titre: "Mode chauffeur : PIN, glisser pour confirmer, plein",
  async executer(t) {
    const { O } = t;
    const { page } = await t.ouvrir({ appareil: "telephone" });
    // 1. activation
    await O.aller(page, "parametres");
    await page.locator('[data-act="onglet-reglages"][data-id="appareil"]').click(); await page.waitForTimeout(200);
    const form = page.locator("#f-chauffeur-mode");
    t.verif(await form.count() > 0, "Réglages → Appareil propose le mode chauffeur");
    await form.locator('[name="chauffeurId"]').selectOption("h1");
    await form.locator('[name="pin"]').fill("2468"); await form.locator('[name="pin2"]').fill("2468");
    await form.locator("button.btn").click(); await page.waitForTimeout(250);
    t.egal(await O.titreFenetre(page), "Activer le mode chauffeur ?", "l'activation demande confirmation");
    await O.valider(page); await page.waitForTimeout(400);
    const secours = await page.evaluate(() => document.querySelector("#modale[open] .code-secours")?.textContent.trim() || "");
    t.verif(secours.length >= 6, "un code de secours est remis une seule fois au gestionnaire");
    if (await O.fenetreOuverte(page)) await O.valider(page);
    t.egal(await page.evaluate(() => ongletActif), "chauffeur", "l'appareil passe sur l'écran du chauffeur");

    // 2. verrouillé, même après rechargement ; rien de sensible à l'écran
    await page.reload(); await t.O.attendreApp(page); await page.waitForTimeout(300);
    t.egal(await page.evaluate(() => ongletActif), "chauffeur", "après rechargement : toujours l'écran du chauffeur");
    await page.evaluate(() => afficher("factures")); await page.waitForTimeout(150);
    t.egal(await page.evaluate(() => ongletActif), "chauffeur", "les factures restent inaccessibles");
    const visible = await page.evaluate(() => document.body.innerText);
    t.verif(!/Marge|marge|FAC-2026|3[\s\u00a0\u202f]200/.test(visible), "ni marge, ni facture, ni prix à l'écran (seulement le client à livrer)");
    t.verif(/Youssef/.test(visible), "le chauffeur voit son nom et sa mission");

    // 3. glisser pour confirmer : au doigt, puis au clavier
    const statuts = () => page.evaluate(() => JSON.stringify([S.commandes, S.voyages]));
    let avant = await statuts();
    const g = page.locator('.glissiere[data-glisser="chf-quai"]:not(.faite)').first();
    t.verif(await g.count() > 0 && await page.locator('.glissiere[data-glisser="chf-etape"]').count() > 0, "arrivée au quai et livraison proposées à confirmer en glissant");
    await g.scrollIntoViewIfNeeded();
    const poignee = await g.locator(".glissiere-poignee").boundingBox(), zone = await g.boundingBox();
    await page.mouse.move(poignee.x + poignee.width / 2, poignee.y + poignee.height / 2); await page.mouse.down();
    await page.mouse.move(poignee.x + zone.width * 0.3, poignee.y + poignee.height / 2, { steps: 4 });
    await page.mouse.up(); await page.waitForTimeout(250);
    t.egal(await statuts(), avant, "glissé à moitié : rien n'est enregistré");
    await page.mouse.move(poignee.x + poignee.width / 2, poignee.y + poignee.height / 2); await page.mouse.down();
    await page.mouse.move(zone.x + zone.width - 4, poignee.y + poignee.height / 2, { steps: 8 });
    await page.mouse.up(); await page.waitForTimeout(400);
    if (await O.fenetreOuverte(page)) await O.fermer(page); // photos de la livraison proposées après « livré »
    t.verif((await statuts()) !== avant, "glissé jusqu'au bout : l'arrivée au quai est enregistrée");
    const g2 = page.locator('.glissiere[data-glisser="chf-etape"]:not(.faite)').first();
    await g2.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(400);
    t.verif(await O.fenetreOuverte(page), "livraison confirmée : les photos de la livraison (CMR signé) sont proposées");
    if (await O.fenetreOuverte(page)) await O.fermer(page);
    t.egal(await page.evaluate(() => parId(S.commandes, "o1").statut), "livre", "au clavier (Entrée), la glissière confirme la livraison");

    // 4. plein
    await page.locator('[data-act="chf-plein"]:visible').first().click(); await page.waitForTimeout(250);
    t.verif((await O.titreFenetre(page)).startsWith("Plein — 111-A-1"), "« Saisir un plein » ouvre le plein du camion du chauffeur");
    await page.fill('#modale [name="km"]', "302150"); await page.fill('#modale [name="litres"]', "410"); await page.fill('#modale [name="prix"]', "12.6"); await page.fill('#modale [name="station"]', "Afriquia Tanger Med");
    await O.valider(page); await page.waitForTimeout(250);
    const plein = await page.evaluate(() => S.pleins.find((p) => p.station === "Afriquia Tanger Med"));
    t.verif(plein && Number(plein.litres) === 410 && plein.camionId === "c1", "plein enregistré sur le camion (410 L)");

    // 5. boutons larges
    await O.aller(page, "chauffeur");
    const hauteurs = await page.evaluate(() => [...document.querySelectorAll("#app .btn, #app .glissiere")].filter((b) => b.offsetParent).map((b) => Math.round(b.getBoundingClientRect().height)));
    t.verif(Math.min(...hauteurs) >= 40, `boutons du chauffeur assez grands pour le doigt (le plus petit : ${Math.min(...hauteurs)} px)`);
    t.verif(!(await O.deborde(page)), "écran du chauffeur : rien ne dépasse");

    // 6. sortie protégée par le PIN
    await page.locator('[data-act="chf-quitter"]:visible').first().click(); await page.waitForTimeout(250);
    await page.fill('#modale [name="code"]', "1111"); await O.valider(page); await page.waitForTimeout(300);
    t.verif(/Code incorrect/.test(await page.evaluate(() => document.querySelector("#modale[open]")?.innerText || "")), "code faux : refusé, la fenêtre reste ouverte");
    await page.fill('#modale [name="code"]', "2468"); await O.valider(page); await page.waitForTimeout(400);
    if (await O.fenetreOuverte(page)) await O.valider(page);
    await page.evaluate(() => afficher("factures")); await page.waitForTimeout(150);
    t.egal(await page.evaluate(() => ongletActif), "factures", "bon PIN : l'application complète revient");
  },
};
