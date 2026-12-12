// Chiffrer et répondre : prix conseillé (coût de l'aller-retour, plancher, chance de retour), devis enregistré puis envoyé (impression,
// e-mail, WhatsApp préremplis), « Accepté » confirme la commande, « Perdu » garde le motif et le prix du concurrent, synthèse sur 90 jours.
module.exports = {
  titre: "Devis : prix conseillé, envoi, accepté, perdu",
  async executer(t) {
    const { O } = t;
    for (const appareil of ["telephone", "bureau"]) {
      t.etape(O.NOMS_APPAREILS[appareil]);
      const etat = O.donnees(), j = (n) => new Date(O.MAINTENANT + n * 864e5).toISOString().slice(0, 10);
      etat.commandes.push(
        { id: "d1", ref: "CMD-2026-0095", clientId: "k2", marchandise: "Cartons pliés", origine: "Perpignan", paysOrigine: "France", destination: "Agadir", paysDest: "Maroc", dateChargement: j(4), palettes: 33, poids: 14000, devise: "EUR", statut: "devis", jalons: [] },
        { id: "d2", ref: "CMD-2026-0096", clientId: "k2", marchandise: "Films plastiques", origine: "Perpignan", paysOrigine: "France", destination: "Casablanca", paysDest: "Maroc", dateChargement: j(6), palettes: 20, devise: "EUR", statut: "devis", jalons: [],
          devis: { prix: 1700, devise: "EUR", date: j(-2), validite: j(5) } });
      const { page, contexte } = await t.ouvrir({ appareil, donnees: etat });
      await O.aller(page, "commandes", "filtreCmd = 'chiffrer'");
      const ligneD1 = page.locator("#app tbody tr", { hasText: "CMD-2026-0095" });
      t.verif(/À chiffrer/.test(await ligneD1.innerText()), "la demande sans prix est marquée « À chiffrer »");

      // 1. chiffrer
      await ligneD1.locator('[data-act="devis-chiffrer"]').click(); await page.waitForTimeout(250);
      const fen = await page.evaluate(() => { const m = document.querySelector("#modale[open]"); return { titre: m.querySelector("h2").textContent, conseille: m.querySelector(".devis-case.principal strong")?.textContent.trim(), plancher: [...m.querySelectorAll(".devis-case")][1]?.querySelector("strong")?.textContent.trim(), prix: m.querySelector('[name="prix"]').value }; });
      t.verif(fen.titre.startsWith("Chiffrer CMD-2026-0095"), "« Chiffrer » ouvre le calcul du prix");
      t.verif(/\d/.test(fen.conseille || "") && /€/.test(fen.conseille), `prix conseillé calculé (${fen.conseille}), plancher ${fen.plancher}`);
      t.verif(Number(fen.prix) > 0, `le prix du devis est prérempli avec le prix conseillé (${fen.prix})`);
      await page.fill('#modale [name="prix"]', "1850"); await page.fill('#modale [name="validite"]', "10");
      await O.valider(page);
      const envoi = await page.evaluate(() => { const m = document.querySelector("#modale[open]"); return { titre: m.querySelector("h2").textContent, liens: [...m.querySelectorAll(".liens-envoi a")].map((a) => a.getAttribute("href")), texte: m.querySelector("textarea")?.value || "" }; });
      t.verif(envoi.titre === "Envoyer le devis CMD-2026-0095", "le devis enregistré, l'envoi est proposé");
      t.verif(envoi.liens.some((h) => h.startsWith("mailto:log@roussillon-emb.fr")) && envoi.liens.some((h) => h.startsWith("https://wa.me/33468000001")), "e-mail et WhatsApp préremplis vers le client");
      t.verif(/1[\s  ]?850/.test(envoi.texte), "le texte du devis porte le prix (1 850)");
      const [impression] = await Promise.all([contexte.waitForEvent("page", { timeout: 5000 }).catch(() => null), page.locator('#modale [data-act="devis-imprimer"]').click()]);
      const doc = impression ? await impression.evaluate(() => document.body.innerText) : "";
      t.verif(/Devis/.test(doc) && /CMD-2026-0095/.test(doc) && /Bon pour accord/.test(doc), "« Imprimer le devis » ouvre le devis à imprimer, avec « Bon pour accord »");
      if (impression) await impression.close();
      await O.fermer(page);
      t.verif(await page.evaluate(() => { const c = parId(S.commandes, "d1"); return c.devis?.prix === 1850 && c.devis.validite > c.devis.date; }), "devis gardé sur la commande : prix et validité");

      // 2. accepté : la commande est confirmée
      await O.aller(page, "commandes", "filtreCmd = 'chiffrer'");
      await page.locator("#app tbody tr", { hasText: "CMD-2026-0095" }).locator('[data-act="devis-accepte"]').click(); await page.waitForTimeout(250);
      t.egal(await page.evaluate(() => parId(S.commandes, "d1").statut), "confirme", "« Accepté » : commande confirmée, à planifier");
      t.verif(await page.locator('[data-act="planifier"][data-id="d1"]:visible').count() > 0, "elle se planifie aussitôt (bouton « Planifier »)");

      // 3. perdu, avec le motif et le prix du concurrent
      await O.aller(page, "commandes", "filtreCmd = 'chiffrer'");
      await page.locator("#app tbody tr", { hasText: "CMD-2026-0096" }).locator('[data-act="devis-perdu"]').click(); await page.waitForTimeout(250);
      await page.selectOption('#modale [name="motif"]', "prix"); await page.fill('#modale [name="prixConcurrent"]', "1500");
      await O.valider(page);
      const perdu = await page.evaluate(() => parId(S.commandes, "d2").perdu);
      t.verif(perdu?.motif === "prix" && Number(perdu.prixConcurrent) === 1500, "« Perdu » garde le motif (prix) et le prix du concurrent");
      const synthese = await page.evaluate(() => document.querySelector(".devis-synthese")?.innerText.replace(/\s+/g, " ") || "");
      t.verif(/Devis · 90 jours/.test(synthese) && /50 % gagnés/.test(synthese) && /1 gagné/.test(synthese) && /1 perdu/.test(synthese), `synthèse sur 90 jours : ${synthese.slice(0, 90)}`);
      // 4. rouvrir (le devis perdu se retrouve dans « Toutes »)
      await O.aller(page, "commandes", "filtreCmd = 'toutes'");
      await page.locator("#app tbody tr", { hasText: "CMD-2026-0096" }).locator('[data-act="devis-rouvrir"]').click(); await page.waitForTimeout(250);
      t.verif(await page.evaluate(() => !parId(S.commandes, "d2").perdu), "« Rouvrir » remet le devis en attente");
      t.verif(!(await O.deborde(page)), "commandes : rien ne dépasse l'écran");
    }
  },
};
