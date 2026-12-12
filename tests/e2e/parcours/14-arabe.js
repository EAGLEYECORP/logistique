// Arabe : choisi dans Réglages → Général, l'application passe de droite à gauche après rechargement ; navigation et boutons traduits,
// noms des champs lus par les lecteurs d'écran traduits, aucune page ne déborde ; retour au français par le même réglage.
module.exports = {
  titre: "Arabe, de droite à gauche",
  async executer(t) {
    const { O } = t;
    for (const appareil of ["telephone", "bureau"]) {
      t.etape(O.NOMS_APPAREILS[appareil]);
      const { page } = await t.ouvrir({ appareil, page: "parametres" });
      await page.locator('[data-act="langue"][data-id="ar"]').click();
      await page.waitForLoadState("load"); await O.attendreApp(page); await page.waitForTimeout(300);
      await page.evaluate(() => document.getElementById("assistant")?.open && document.getElementById("assistant").close());
      t.verif(await page.evaluate(() => document.documentElement.dir === "rtl" && document.documentElement.lang === "ar"), "après le choix de l'arabe : page de droite à gauche, langue « ar »");
      await O.aller(page, "tableau");
      const nav = await page.evaluate(() => [...document.querySelectorAll("#nav .nav-item span:first-of-type, #bottombar .nav-item span:first-of-type")].map((s) => s.textContent.trim()).filter(Boolean));
      t.verif(nav.length && nav.every((x) => /[\u0600-\u06FF]/.test(x)), `menu traduit (${nav.slice(0, 3).join(" · ")}…)`);
      const traiter = await page.locator(".alerte-actions button").first().textContent();
      t.verif(/[\u0600-\u06FF]/.test(traiter), `bouton des alertes traduit (${traiter.trim()})`);
      await O.aller(page, "nomenclature");
      t.egal(await page.evaluate(() => document.getElementById("q")?.getAttribute("aria-label")), "البحث في التعريفة الجمركية", "nom du champ de recherche traduit pour les lecteurs d'écran");
      const vues = await page.evaluate(() => Object.keys(VUES).filter((v) => v !== "chauffeur"));
      const debordent = [];
      for (const v of vues) { await page.evaluate((x) => { afficher(x); scrollTo(0, 0); }, v); if (await O.deborde(page)) debordent.push(v); }
      t.verif(!debordent.length, `${vues.length} pages en arabe sans défilement de côté${debordent.length ? ` — débordent : ${debordent.join(", ")}` : ""}`);
      await O.aller(page, "voyages");
      const m = await page.locator(".sous-onglets").first().evaluate((e) => ({ masque: getComputedStyle(e).maskImage, defile: e.scrollWidth > e.clientWidth }));
      if (m.defile) t.verif(/to left/.test(m.masque), "onglets qui défilent : le bord gauche s'estompe (sens de lecture)");
      // retour au français
      await O.aller(page, "parametres");
      await page.locator('[data-act="langue"][data-id="fr"]').click();
      await page.waitForLoadState("load"); await O.attendreApp(page); await page.waitForTimeout(300);
      t.verif(await page.evaluate(() => document.documentElement.dir !== "rtl" && /Réglages|Paramètres/.test(document.getElementById("titre").textContent + document.body.innerText)), "retour au français, de gauche à droite");
    }
  },
};
