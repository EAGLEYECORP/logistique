// Rapprochement bancaire : le relevé exporté de la banque (CSV) est lu, chaque virement reçu rapproché de sa facture (sûr : coché ;
// partiel : à vérifier ; inconnu : pour information), les factures passent payées ou réglées en partie, le solde de trésorerie est repris ;
// un second import du même relevé ne compte rien deux fois.
const RELEVE = [
  "Date opération;Libellé;Débit;Crédit;Solde",
  "24/11/2026;VIR RECU SOUSS EXPORT SARL FAC-2026-0113;;11 400,00;31 400,00",
  "25/11/2026;FRAIS TENUE DE COMPTE;45,00;;31 355,00",
  "26/11/2026;VIR RECU SOUSS EXPORT FAC 2026-0114;;12 000,00;43 355,00",
  "27/11/2026;VIR RECU STE INCONNUE REF 7781;;999,00;44 354,00",
].join("\r\n");
module.exports = {
  titre: "Relevé bancaire : factures encaissées d'après la banque",
  async executer(t) {
    const { O } = t;
    for (const appareil of ["telephone", "bureau"]) {
      t.etape(O.NOMS_APPAREILS[appareil]);
      const etat = O.donnees(Date.parse("2026-11-28T09:00:00Z"));
      etat.clients.push({ id: "xk", nom: "Souss Export SARL", email: "achats@souss.example" });
      const F = (id, numero, ht) => ({ id, numero, clientId: "xk", commandeIds: [], voyageIds: [], date: "2026-11-12", echeance: "2027-01-12", devise: "MAD", tva: 14, statut: "emise", lignes: [{ designation: "Transport", montant: ht }] });
      etat.factures.push(F("xf1", "FAC-2026-0113", 10000), F("xf2", "FAC-2026-0114", 20000));
      const { page } = await t.ouvrir({ appareil, donnees: etat, maintenant: Date.parse("2026-11-28T09:00:00Z"), page: "factures" });
      const importer = async () => {
        await page.locator('[data-act="releve-banque"]:visible').first().click(); await page.waitForTimeout(200);
        await page.setInputFiles('#modale [name="fichier"]', { name: "releve-novembre.csv", mimeType: "text/csv", buffer: Buffer.from(RELEVE, "utf8") });
        await page.selectOption('#modale [name="devise"]', "MAD");
        await O.valider(page); await page.waitForTimeout(300);
      };
      await importer();
      const vue = await page.evaluate(() => {
        const m = document.querySelector("#modale[open]"), sections = [...m.querySelectorAll(".section-title")].map((s) => s.textContent.trim());
        const cases = [...m.querySelectorAll('.rb-check input[type="checkbox"]')].map((c) => ({ coche: c.checked, texte: c.closest("label").innerText.replace(/\s+/g, " ") }));
        return { titre: m.querySelector("h2").textContent, sections, cases, sans: m.querySelector(".rb-sans summary")?.textContent.trim() || "", solde: !!m.querySelector('[name="solde"]'), texte: m.innerText.replace(/[  ]/g, " ") };
      });
      t.verif(vue.titre.includes("releve-novembre.csv"), "le relevé est lu (fenêtre de rapprochement)");
      t.verif(/4 opérations \(3 crédits, 1 débit\)/.test(vue.texte), "4 opérations reconnues : 3 crédits, 1 débit");
      const sur = vue.cases.find((c) => c.texte.includes("FAC-2026-0113")), partiel = vue.cases.find((c) => c.texte.includes("FAC-2026-0114"));
      t.verif(sur?.coche && vue.sections.some((s) => s.startsWith("Rapprochés")), "virement de 11 400 : rapproché de FAC-2026-0113 et coché");
      t.verif(partiel && !partiel.coche && vue.sections.some((s) => s.startsWith("À vérifier")), "virement de 12 000 sur 20 000 : à vérifier, non coché");
      t.verif(/Crédits sans facture · 1/.test(vue.sans), "virement inconnu : listé sans facture, pour information");
      t.verif(vue.solde, "le solde du relevé est proposé pour la trésorerie");
      await page.locator("#modale .rb-check", { hasText: "FAC-2026-0114" }).locator("input").check();
      await page.check('#modale [name="solde"]');
      await O.valider(page);
      const apres = await page.evaluate(() => ({ f1: parId(S.factures, "xf1"), reste2: resteFacture(parId(S.factures, "xf2")), treso: S.entreprise.tresorerie, msg: [...document.querySelectorAll("#toasts .toast")].map((x) => x.textContent).join(" ") }));
      t.verif(apres.f1.statut === "payee" && apres.f1.datePaiement === "2026-11-24", `FAC-2026-0113 payée à la date du virement (${apres.f1.datePaiement})`);
      t.verif(Math.abs(apres.reste2 - 10800) < 0.01, `FAC-2026-0114 réglée en partie : reste 10 800 (${apres.reste2})`);
      t.verif(apres.treso?.solde === 44354 && apres.treso?.date === "2026-11-27", "solde de trésorerie repris du relevé (44 354 au 27/11)");
      t.verif(/2 encaissements enregistrés/.test(apres.msg) && /partiel/.test(apres.msg), "le message résume : 2 encaissements, dont 1 partiel");
      // second import du même fichier : rien n'est compté deux fois
      await importer();
      const deux = await page.evaluate(() => document.querySelector("#modale[open]")?.innerText || "");
      t.verif(/déjà rapproché/.test(deux), "second import du même relevé : les crédits sont reconnus comme déjà rapprochés");
      await O.fermer(page);
      t.verif(await page.evaluate(() => parId(S.factures, "xf1").paiements.length === 1 && parId(S.factures, "xf2").paiements.length === 1), "aucun encaissement en double");
      // un relevé en PDF est refusé avec une explication
      await page.locator('[data-act="releve-banque"]:visible').first().click(); await page.waitForTimeout(200);
      await page.setInputFiles('#modale [name="fichier"]', { name: "releve.pdf", mimeType: "application/pdf", buffer: O.petitPdf("Releve") });
      await O.valider(page); await page.waitForTimeout(300);
      t.verif((await O.messages(page)).some((m) => /exportez les opérations en CSV ou en Excel/.test(m)), "relevé en PDF : refusé, il est expliqué comment exporter en CSV ou Excel");
    }
  },
};
