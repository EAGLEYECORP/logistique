// Accueil (Aujourd'hui) et Direction : l'alerte urgente se lit et ses boutons mènent là où elle se règle ; la page Direction tient dans l'écran.
// Accueil du matin : « À traiter » d'abord, six chiffres clés au plus (le reste sur demande), notifications sur deux lignes, « Encaisser » en bouton principal.
module.exports = {
  titre: "Accueil du matin : « À traiter » en tête, chiffres clés, notifications, « Encaisser », Direction",
  async executer(t) {
    const { O } = t;
    for (const appareil of ["telephone", "bureau"]) {
      t.etape(O.NOMS_APPAREILS[appareil]);
      const { page } = await t.ouvrir({ appareil });
      const largeur = await page.evaluate(() => document.documentElement.clientWidth);
      t.verif(!(await O.deborde(page)), "Aujourd'hui : rien ne dépasse l'écran");
      const ordre = await page.evaluate(() => { const y = (sel) => { const e = document.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; };
        return { aTraiter: y(".accueil-haut h2"), titre: document.querySelector(".accueil-haut h2")?.textContent || "", chiffres: y("#accueil-chiffres"), notifs: y("#bloc-notifications"), ecran: innerHeight }; });
      t.verif(/^À traiter/.test(ordre.titre) && ordre.aTraiter < ordre.chiffres && ordre.aTraiter < ordre.notifs, "« À traiter » vient avant les chiffres et les notifications");
      t.verif(ordre.aTraiter < ordre.ecran * 0.6, `« À traiter » se voit en ouvrant l'application, sans faire défiler (à ${ordre.aTraiter} px, écran de ${ordre.ecran} px)`);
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
      const libs = () => page.evaluate(() => [...document.querySelectorAll("#accueil-chiffres .kpi .l")].map((x) => x.textContent.trim()));
      const l0 = await libs();
      t.verif(l0.length >= 4 && l0.length <= 6, `${l0.length} chiffres clés au plus six : ${l0.join(", ")}`);
      t.verif(["À encaisser", "Trésorerie", "Marge du mois", "Voyages en cours"].every((x) => l0.includes(x)), "à encaisser, trésorerie, marge du mois et voyages en cours parmi eux");
      await page.locator("#accueil-chiffres [data-act=chiffres-tous]").click(); await page.waitForTimeout(200);
      const l1 = await libs();
      t.verif(l1.length > l0.length && l1.includes("Dossiers douane"), `« Voir tous les chiffres » montre les ${l1.length} chiffres`);
      await page.reload(); await O.attendreApp(page); await O.aller(page, "tableau");
      t.egal((await libs()).length, l1.length, "l'appareil s'en souvient au rechargement");
      await page.locator("#accueil-chiffres [data-act=chiffres-tous]", { hasText: "Moins de chiffres" }).click(); await page.waitForTimeout(200);
      t.egal((await libs()).length, l0.length, "« Moins de chiffres » revient aux chiffres clés");
      // notifications : deux lignes, « Lire la suite » seulement si le texte est coupé
      const notifs = await page.evaluate(() => [...document.querySelectorAll("#bloc-notifications .notif-texte")].map((e) => ({ lignes: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), coupe: e.scrollHeight > e.clientHeight + 1, suite: !e.closest(".trav").querySelector("[data-notif-suite]").hidden })));
      t.verif(notifs.length > 0 && notifs.every((n) => n.lignes <= 2), `notifications sur deux lignes au plus (${notifs.map((n) => n.lignes).join(", ")})`);
      t.verif(notifs.some((n) => n.suite) && notifs.every((n) => n.suite === n.coupe), "« Lire la suite » sur les textes coupés, et seulement sur eux");
      const suite = page.locator("#bloc-notifications [data-notif-suite]:visible").first(), long = suite.locator("xpath=ancestor::div[contains(@class,'trav')][1]").locator(".notif-texte");
      const h0 = (await long.boundingBox()).height; await suite.click(); await page.waitForTimeout(100);
      t.verif((await long.boundingBox()).height > h0 && (await suite.getAttribute("aria-expanded")) === "true" && (await suite.textContent()) === "Réduire", "« Lire la suite » déplie le texte sur place ; le bouton devient « Réduire »");
      await suite.click(); await page.waitForTimeout(100);
      t.verif(Math.abs((await long.boundingBox()).height - h0) < 1 && (await suite.getAttribute("aria-expanded")) === "false", "« Réduire » le replie");
      // factures : « Encaisser » est le bouton principal d'une facture à encaisser
      await O.aller(page, "factures");
      const lignes = await page.evaluate(() => [...document.querySelectorAll("#app tbody tr")].filter((tr) => tr.querySelector('[data-act="payer"]')).map((tr) => { const b = [...tr.querySelectorAll(".actions .btn")]; return { premier: b[0]?.dataset.act, principaux: b.filter((x) => !x.classList.contains("ghost") && !x.classList.contains("icon-btn")).map((x) => x.dataset.act) }; }));
      t.verif(lignes.length > 0 && lignes.every((l) => l.premier === "payer" && l.principaux.join() === "payer"), `« Encaisser » vient en premier et seul en bouton principal (${lignes.length} facture(s) à encaisser)`);
      if (appareil === "telephone") {
        const enc = await page.locator('#app tbody tr [data-act="payer"]').first().boundingBox();
        t.verif(enc.height >= 40, `« Encaisser » assez grand pour le doigt (${Math.round(enc.height)} px)`);
      }
      // Direction
      await O.aller(page, "direction");
      t.verif(!(await O.deborde(page)), "Direction : rien ne dépasse l'écran");
      const alerte = await page.evaluate(() => { const e = document.querySelector(".alerte-treso"); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.height / parseFloat(getComputedStyle(e).lineHeight)); });
      t.verif(alerte === null || alerte <= (appareil === "telephone" ? 5 : 2), `alerte de trésorerie en un paragraphe court (${alerte ?? "aucune"} ligne(s))`);
      const dansCase = await page.evaluate(() => [...document.querySelectorAll("#app .kpi .btn")].every((b) => { const k = b.closest(".kpi").getBoundingClientRect(), r = b.getBoundingClientRect(); return r.right <= k.right + 0.5 && r.left >= k.left - 0.5; }));
      t.verif(dansCase, "les boutons des chiffres restent dans leur case (« Saisir le solde en banque »)");
    }
    t.etape("profil sans les prix (exploitation)");
    const { page } = await t.ouvrir({ appareil: "telephone" });
    await page.evaluate(() => { roleEcrire({ role: "exploitation" }); }); await page.reload(); await O.attendreApp(page); await O.aller(page, "tableau");
    const l = await page.evaluate(() => [...document.querySelectorAll("#accueil-chiffres .kpi .l")].map((x) => x.textContent.trim()));
    t.verif(l.length >= 4 && l.length <= 6 && l.includes("Commandes en cours") && !l.some((x) => /encaisser|Trésorerie|Marge/.test(x)), `chiffres clés sans argent : ${l.join(", ")}`);
    t.verif(!(await page.evaluate(() => document.querySelector("#accueil-anomalies"))), "pas d'anomalies de coût sur l'accueil");
  },
};
