// Accueil (Aujourd'hui) et Direction : l'alerte urgente se lit et ses boutons mènent là où elle se règle ; la page Direction tient dans l'écran.
module.exports = {
  titre: "Accueil : alertes, « Traiter », « Ouvrir le voyage », Direction",
  async executer(t) {
    const { O } = t;
    for (const appareil of ["telephone", "bureau"]) {
      t.etape(O.NOMS_APPAREILS[appareil]);
      const { page } = await t.ouvrir({ appareil });
      const largeur = await page.evaluate(() => document.documentElement.clientWidth);
      t.verif(!(await O.deborde(page)), "Aujourd'hui : rien ne dépasse l'écran");
      const urgente = page.locator(".groupe.urgent + ul.alerts li").first();
      t.verif(await urgente.count() > 0, "une alerte urgente est montrée (permis du chauffeur qui expire)");
      const texte = await urgente.locator(".t").boundingBox();
      t.verif(texte && texte.width > 200, `texte de l'alerte lisible (${Math.round(texte?.width)} px de large)`);
      const traiter = urgente.locator(".alerte-actions button", { hasText: "Traiter" });
      const bt = await traiter.boundingBox();
      t.verif(bt && bt.x >= 0 && bt.x + bt.width <= largeur, "bouton « Traiter » entièrement à l'écran");
      if (appareil === "telephone") t.verif(bt.height >= 40, `« Traiter » assez grand pour le doigt (${Math.round(bt.height)} px)`);
      await traiter.click(); await page.waitForTimeout(250);
      t.egal(await page.evaluate(() => ongletActif), "voyages", "« Traiter » ouvre la page où se règle l'alerte");
      await O.aller(page, "tableau");
      await page.locator(".groupe.urgent + ul.alerts li .alerte-actions button", { hasText: "Ouvrir le voyage" }).first().click(); await page.waitForTimeout(250);
      t.verif(await page.evaluate(() => ongletActif === "voyages" && !!document.querySelector("details.fiche[open]")), "« Ouvrir le voyage » ouvre la fiche du voyage");
      // les chiffres de l'accueil
      await O.aller(page, "tableau");
      const kpis = await page.evaluate(() => [...document.querySelectorAll("#app .kpi")].map((k) => { const r = k.getBoundingClientRect(); return { l: r.left, r: r.right, v: k.querySelector(".v")?.textContent.trim() || "" }; }));
      t.verif(kpis.length >= 4 && kpis.every((k) => k.l >= 0 && k.r <= largeur + 0.5), `${kpis.length} chiffres à l'accueil, tous dans l'écran`);
      t.verif(kpis.every((k) => k.v && !/NaN|undefined|Infinity/.test(k.v)), "aucun chiffre illisible (NaN, undefined)");
      // Direction
      await O.aller(page, "direction");
      t.verif(!(await O.deborde(page)), "Direction : rien ne dépasse l'écran");
      const alerte = await page.evaluate(() => { const e = document.querySelector(".alerte-treso"); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.height / parseFloat(getComputedStyle(e).lineHeight)); });
      t.verif(alerte === null || alerte <= (appareil === "telephone" ? 5 : 2), `alerte de trésorerie en un paragraphe court (${alerte ?? "aucune"} ligne(s))`);
      const dansCase = await page.evaluate(() => [...document.querySelectorAll("#app .kpi .btn")].every((b) => { const k = b.closest(".kpi").getBoundingClientRect(), r = b.getBoundingClientRect(); return r.right <= k.right + 0.5 && r.left >= k.left - 0.5; }));
      t.verif(dansCase, "les boutons des chiffres restent dans leur case (« Saisir le solde en banque »)");
    }
  },
};
