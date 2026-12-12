// Premier lancement (assistant de démarrage), puis chaque page de l'application sur téléphone et bureau, en clair et en sombre :
// la page s'affiche sans erreur, avec son titre, sans défilement de côté.
module.exports = {
  titre: "Démarrage et toutes les pages (téléphone, bureau, clair, sombre)",
  async executer(t) {
    t.etape("premier lancement, application vierge");
    {
      const { page } = await t.ouvrir({ appareil: "telephone", donnees: null });
      await page.reload(); await t.O.attendreApp(page); await page.waitForTimeout(400);
      t.verif(await page.evaluate(() => !!document.querySelector("#assistant[open]")), "l'assistant de démarrage s'ouvre au premier lancement");
      await page.evaluate(() => document.getElementById("assistant")?.open && document.getElementById("assistant").close());
      await t.O.aller(page, "tableau");
      t.verif(!(await t.O.deborde(page)), "accueil vierge : rien ne dépasse l'écran");
    }
    for (const [appareil, theme] of [["telephone", "clair"], ["telephone", "sombre"], ["bureau", "clair"], ["bureau", "sombre"]]) {
      t.etape(`${t.O.NOMS_APPAREILS[appareil]}, ${theme}`);
      const { page, erreurs } = await t.ouvrir({ appareil, theme });
      const vues = await page.evaluate(() => Object.keys(VUES).filter((v) => v !== "chauffeur"));
      const sansTitre = [], debordent = [], plantent = [];
      for (const v of vues) {
        const avant = erreurs.length;
        try { await page.evaluate((x) => { afficher(x); scrollTo(0, 0); }, v); } catch (e) { plantent.push(`${v} (${e.message.split("\n")[0]})`); continue; }
        if (erreurs.length > avant) plantent.push(v);
        const r = await page.evaluate(() => ({ titre: document.getElementById("titre").textContent.trim(), contenu: document.getElementById("app").children.length, deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }));
        if (!r.titre || !r.contenu) sansTitre.push(v);
        if (r.deborde) debordent.push(v);
      }
      t.verif(!plantent.length, `${vues.length} pages affichées sans erreur${plantent.length ? ` — en erreur : ${plantent.join(", ")}` : ""}`);
      t.verif(!sansTitre.length, `chaque page a un titre et un contenu${sansTitre.length ? ` — vides : ${sansTitre.join(", ")}` : ""}`);
      t.verif(!debordent.length, `aucune page ne défile de côté${debordent.length ? ` — débordent : ${debordent.join(", ")}` : ""}`);
      if (theme === "sombre") t.verif(await page.evaluate(() => { const c = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number); return c[0] + c[1] + c[2] < 150; }), "le thème sombre suit le réglage de l'appareil");
    }
  },
};
