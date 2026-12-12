// Sauvegarde et transfert : sur le bureau, export chiffré par mot de passe (ZIP complet) et export Excel (CSV par table) ;
// sur un téléphone vierge, import du fichier : mot de passe faux refusé, puis données retrouvées à l'identique.
module.exports = {
  titre: "Sauvegarde chiffrée, export Excel, transfert vers un autre appareil",
  async executer(t) {
    const { O } = t;
    const MDP = "Atlas-Fret-2026";
    t.etape("bureau : export");
    const { page } = await t.ouvrir({ appareil: "bureau", page: "parametres" });
    await page.locator('[data-act="onglet-reglages"][data-id="donnees"]').click(); await page.waitForTimeout(200);
    t.verif(/Jamais sauvegardé/.test(await page.locator(".card", { hasText: "Sauvegarde" }).first().innerText()), "avant : « Jamais sauvegardé »");
    await page.locator('[data-act="export-options"]').click(); await page.waitForTimeout(200);
    await page.selectOption('#modale [name="format"]', "zip"); await page.check('#modale [name="chiffre"]');
    await page.fill('#modale [name="mdp"]', "court"); await page.fill('#modale [name="mdp2"]', "court");
    await O.valider(page); await page.waitForTimeout(200);
    t.verif(/trop court/.test(await page.evaluate(() => document.querySelector("#modale[open]")?.innerText || "")), "mot de passe de moins de 8 caractères : refusé");
    await page.check('#modale [name="chiffre"]'); await page.fill('#modale [name="mdp"]', MDP); await page.fill('#modale [name="mdp2"]', MDP);
    await O.valider(page);
    t.verif(/chiffré par mot de passe/.test(await page.locator(".card", { hasText: "Sauvegarde" }).first().innerText()), "options : ZIP complet, chiffré par mot de passe");
    await page.locator('[data-act="export-maintenant"]').click(); await page.waitForTimeout(200);
    await page.fill('#modale [name="mdp"]', MDP);
    const fichier = await O.telecharger(page, () => O.valider(page));
    t.verif(fichier && fichier.octets.length > 1000, `sauvegarde téléchargée (${fichier?.nom}, ${Math.round((fichier?.octets.length || 0) / 1024)} Ko)`);
    t.verif(fichier && !fichier.octets.toString("latin1").includes("Primeurs du Souss"), "le fichier est chiffré : aucun nom de client lisible dedans");
    await page.waitForTimeout(200);
    t.verif(/Aujourd'hui/.test(await page.locator(".card", { hasText: "Sauvegarde" }).first().innerText()), "après : sauvegarde du jour");
    const csv = await O.telecharger(page, () => page.locator('[data-act="export-csv"]').click());
    const z = csv ? csv.octets.toString("latin1") : "";
    t.verif(csv && z.startsWith("PK") && ["commandes.csv", "factures.csv", "voyages.csv", "clients.csv"].every((n) => z.includes(n)), "export Excel : un ZIP avec un CSV par table (commandes, factures, voyages, clients…)");
    const reference = await page.evaluate(() => JSON.stringify({ c: S.commandes, f: S.factures, v: S.voyages, k: S.clients, h: S.chauffeurs, t: S.camions }));

    t.etape("téléphone vierge : import");
    const tel = await t.ouvrir({ appareil: "telephone", donnees: null, page: "parametres" });
    const p2 = tel.page;
    await p2.locator('[data-act="onglet-reglages"][data-id="donnees"]').click(); await p2.waitForTimeout(200);
    await p2.setInputFiles("#import", { name: fichier.nom, mimeType: "application/octet-stream", buffer: fichier.octets }); await p2.waitForTimeout(400);
    t.egal(await O.titreFenetre(p2), "Fichier chiffré", "le fichier chiffré demande son mot de passe");
    await p2.fill('#modale [name="mdp"]', "mauvais mot de passe"); await O.valider(p2); await p2.waitForTimeout(400);
    t.verif(/Mot de passe incorrect/.test(await p2.evaluate(() => document.querySelector("#modale[open]")?.innerText || "")), "mauvais mot de passe : refusé");
    await p2.fill('#modale [name="mdp"]', MDP); await O.valider(p2); await p2.waitForTimeout(400);
    const resume = await p2.evaluate(() => document.querySelector("#modale[open]")?.innerText || "");
    t.verif(/Importer la sauvegarde/.test(await O.titreFenetre(p2)) && /voyage/.test(resume), "le contenu du fichier est résumé avant de remplacer");
    await O.valider(p2); await p2.waitForTimeout(500);
    const importe = await p2.evaluate(() => JSON.stringify({ c: S.commandes, f: S.factures, v: S.voyages, k: S.clients, h: S.chauffeurs, t: S.camions }));
    t.verif(importe === reference, "données retrouvées à l'identique sur le téléphone (commandes, factures, voyages, clients, flotte)");
    await p2.reload(); await O.attendreApp(p2); await p2.waitForTimeout(300);
    t.verif(await p2.evaluate(() => S.voyages.some((v) => v.ref === "V-2026-0041")), "elles restent après rechargement");
  },
};
