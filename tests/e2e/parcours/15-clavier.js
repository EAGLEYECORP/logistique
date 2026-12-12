// Clavier et lecteurs d'écran : on se déplace au clavier (Tab), le focus se voit, Entrée ouvre une page du menu ; une fenêtre ouverte au clavier
// garde le focus, Échap la ferme et rend le focus au bouton d'origine ; chaque champ et chaque bouton de chaque page porte un nom.
module.exports = {
  titre: "Clavier et lecteurs d'écran",
  async executer(t) {
    const { O } = t;
    const { page } = await t.ouvrir({ appareil: "bureau" });
    t.etape("se déplacer au clavier");
    const focus = () => page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, texte: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40), dansNav: !!e.closest("#nav"), visible: (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none") }; });
    let f = null;
    for (let i = 0; i < 40; i++) { await page.keyboard.press("Tab"); f = await focus(); if (f.dansNav) break; }
    t.verif(f?.dansNav, `le menu est atteint au clavier (${f?.texte})`);
    t.verif(f?.visible, "l'élément qui a le focus se voit (contour)");
    let cible = null;
    for (let i = 0; i < 12; i++) { const x = await focus(); if (x.dansNav && /Voyages/.test(x.texte)) { cible = x; break; } await page.keyboard.press("Tab"); }
    t.verif(!!cible, "« Voyages » atteint dans le menu");
    await page.keyboard.press("Enter"); await page.waitForTimeout(200);
    t.egal(await page.evaluate(() => ongletActif), "voyages", "Entrée ouvre la page Voyages");

    t.etape("fenêtres");
    await O.aller(page, "commandes");
    await page.locator('#actions [data-act="ajouter"]').focus();
    await page.keyboard.press("Enter"); await page.waitForTimeout(250);
    t.verif(await O.fenetreOuverte(page), "Entrée sur « Nouvelle commande » ouvre la fenêtre");
    t.verif(await page.evaluate(() => document.querySelector("#modale").contains(document.activeElement)), "le focus est dans la fenêtre");
    let sorti = false;
    for (let i = 0; i < 40; i++) { await page.keyboard.press("Tab"); if (!(await page.evaluate(() => document.querySelector("#modale").contains(document.activeElement) || document.activeElement === document.body))) { sorti = true; break; } }
    t.verif(!sorti, "Tab reste dans la fenêtre (le reste de la page n'est pas atteint)");
    await page.keyboard.press("Escape"); await page.waitForTimeout(250);
    t.verif(!(await O.fenetreOuverte(page)), "Échap ferme la fenêtre");
    t.egal(await page.evaluate(() => document.activeElement?.dataset?.act || document.activeElement?.id || document.activeElement?.tagName), "ajouter", "le focus revient sur « Nouvelle commande »");

    t.etape("noms lus par les lecteurs d'écran");
    const vues = await page.evaluate(() => Object.keys(VUES).filter((v) => v !== "chauffeur"));
    const sansNom = [], sansTitre = [];
    for (const v of vues) {
      const r = await page.evaluate((x) => {
        afficher(x);
        const nom = (e) => { if (e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.getAttribute("title")) return true; if (e.labels && e.labels.length && [...e.labels].some((l) => l.textContent.trim())) return true; if (["BUTTON", "A"].includes(e.tagName)) return !!(e.textContent.trim() || e.querySelector("img[alt]")); return !!e.getAttribute("placeholder") && false; };
        const l = [...document.querySelectorAll("#app input:not([type=hidden]), #app select, #app textarea, #app button, #app a[href], #actions button, #nav button")].filter((e) => e.offsetParent && !nom(e)).map((e) => `${e.tagName.toLowerCase()}${e.name ? `[name=${e.name}]` : ""}${e.dataset.act ? `[${e.dataset.act}]` : ""}`);
        return { l, h1: [...document.querySelectorAll("h1")].filter((h) => h.checkVisibility()).length };
      }, v);
      if (r.l.length) sansNom.push(`${v} : ${r.l.slice(0, 3).join(", ")}`);
      if (r.h1 !== 1) sansTitre.push(`${v} (${r.h1})`);
    }
    t.verif(!sansNom.length, `${vues.length} pages : chaque champ et chaque bouton a un nom${sansNom.length ? ` — sans nom : ${sansNom.join(" ; ")}` : ""}`);
    t.verif(!sansTitre.length, `chaque page a un seul titre principal (h1)${sansTitre.length ? ` — ${sansTitre.join(", ")}` : ""}`);
    t.verif(await page.evaluate(() => document.documentElement.lang === "fr"), "langue de la page déclarée (fr)");
  },
};
