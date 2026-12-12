// Livraison : le destinataire signe sur l'écran, la preuve garde son nom, ses réserves, l'heure et la position ; le voyage et sa commande
// passent « livré » ; la preuve se télécharge en PDF et s'imprime.
module.exports = {
  titre: "Livraison : preuve signée, PDF",
  async executer(t) {
    const { O } = t;
    for (const appareil of ["telephone", "bureau"]) {
      t.etape(O.NOMS_APPAREILS[appareil]);
      const { page, contexte } = await t.ouvrir({ appareil, position: [42.6887, 2.8948] }); // au quai du client, à Perpignan
      await O.aller(page, "voyages", "voyagesOuverts.clear(); voyagesOuverts.add('v1')");
      await page.locator('details.fiche[open] [data-act="fiche-onglet"][data-id="v1|documents"]').click(); await page.waitForTimeout(200);
      t.verif(await page.locator('details.fiche[open] [data-act="fiche-onglet"][data-id="v1|documents"]').getAttribute("aria-selected") === "true", "onglet « Documents » de la fiche ouvert");
      const bouton = page.locator('details.fiche[open] [data-act="preuve"]:visible').first();
      t.verif(await bouton.count() > 0, "la fiche du voyage en cours propose la preuve de livraison");
      await bouton.click(); await page.waitForTimeout(250);
      t.verif((await O.titreFenetre(page)).startsWith("Preuve de livraison — V-2026-0041"), "la fenêtre de signature s'ouvre");
      await page.fill('#modale [name="signataire"]', "M. Laurent, chef de quai");
      await page.fill('#modale [name="reserves"]', "1 palette filmée abîmée");
      const cv = await page.locator("#sig").boundingBox();
      await page.mouse.move(cv.x + 30, cv.y + cv.height * 0.7); await page.mouse.down();
      for (let i = 1; i <= 12; i++) await page.mouse.move(cv.x + 30 + i * (cv.width - 60) / 12, cv.y + cv.height * (0.7 - 0.4 * Math.sin(i / 2)), { steps: 2 });
      await page.mouse.up();
      t.verif((await page.inputValue('#modale [name="signature"]')).startsWith("data:image/png"), "la signature tracée au doigt est gardée");
      await O.valider(page); await page.waitForTimeout(400);
      const pod = await page.evaluate(() => { const v = parId(S.voyages, "v1"); return { pod: v.pod, livre: (v.jalons || []).some((j) => j.type === "livre"), cmd: parId(S.commandes, "o1").statut }; });
      t.verif(pod.pod?.signataire === "M. Laurent, chef de quai" && pod.pod.reserves === "1 palette filmée abîmée", "nom du destinataire et réserves enregistrés");
      t.verif(Math.abs(pod.pod?.lat - 42.6887) < 0.001 && Math.abs(pod.pod?.lon - 2.8948) < 0.001, "position relevée à la signature");
      t.verif(pod.livre && pod.cmd === "livre", "voyage et commande passés « livré »");
      t.verif((await O.messages(page)).some((m) => /Livraison enregistrée avec réserves/.test(m)), "message : livraison enregistrée avec réserves");
      // PDF et impression
      await O.aller(page, "voyages", "voyagesOuverts.clear(); voyagesOuverts.add('v1')");
      if (!(await page.locator('details.fiche[open] [data-act="preuve-pdf"]:visible').count())) await page.locator('details.fiche[open] [data-act="fiche-onglet"][data-id="v1|documents"]').click();
      const pdf = await O.telecharger(page, () => page.locator('details.fiche[open] [data-act="preuve-pdf"]:visible').first().click());
      const txt = pdf ? pdf.octets.toString("latin1") : "";
      t.verif(pdf && txt.startsWith("%PDF") && /\/Subtype\s*\/Image/.test(txt), `PDF de la preuve téléchargé, avec la signature (${pdf?.nom})`);
      const [imp] = await Promise.all([contexte.waitForEvent("page", { timeout: 5000 }).catch(() => null), page.locator('details.fiche[open] [data-act="preuve-imprimer"]:visible').first().click()]);
      const doc = imp ? await imp.evaluate(() => document.body.innerText) : "";
      t.verif(/M\. Laurent/.test(doc) && /palette filmée abîmée/.test(doc), "la preuve s'imprime avec le destinataire et les réserves");
      if (imp) await imp.close();
    }
  },
};
