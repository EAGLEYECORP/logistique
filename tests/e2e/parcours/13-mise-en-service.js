// Mise en service, par l'écran Réglages → Général : sans relais, ce qui manque et ce que cela débloque ; brancher le relais par le formulaire
// (adresse, jeton) ; l'écran relit ce que le relais sait faire (e-mail, boîte des demandes, itinéraire poids lourd, alertes au bureau) ;
// jeton refusé et relais éteint sont dits clairement ; le bandeau du tableau de bord mène à la prochaine étape et se range « Plus tard ».
module.exports = {
  titre: "Mise en service : sans relais, puis relais branché",
  relais: true,
  async executer(t) {
    const { O } = t;
    const r = await t.relais({ imap: [], smtp: true, ors: true });
    const { page } = await t.ouvrir({ appareil: "bureau", maintenant: "reel", donnees: O.donnees(Date.now()), origines: [r.base] });   // relais joignable, pas encore branché
    const ligne = (titre) => page.evaluate((x) => { const li = [...document.querySelectorAll("#carte-mise-en-service .mes-item")].find((l) => l.querySelector("strong")?.textContent === x); return li ? { etat: li.className.replace("mes-item", "").trim(), detail: li.querySelector(".sub")?.textContent || "", bouton: li.querySelector("[data-mes]")?.textContent || "" } : null; }, titre);
    const compte = () => page.evaluate(() => (document.querySelector("#carte-mise-en-service .badge")?.textContent || "").match(/(\d+) sur (\d+)/)?.slice(1).map(Number));
    const reglages = async () => { await O.aller(page, "parametres"); await page.locator('[data-act="onglet-reglages"][data-id="general"]').click(); };

    t.etape("sans relais");
    await O.aller(page, "tableau");
    const bandeau = await page.locator("#bandeau-mes").innerText().catch(() => "");
    t.verif(/Mise en service : \d+ sur \d+ prêts/.test(bandeau) && /Prochaine étape/.test(bandeau), "tableau de bord : bandeau « x sur y prêts » et la prochaine étape");
    await reglages();
    let rel = await ligne("Relais branché");
    t.verif(rel?.etat === "a_faire" && /Pas encore branché/.test(rel.detail) && rel.bouton === "Brancher", "« Relais branché » à faire, avec un bouton « Brancher »");
    const dep = await ligne("E-mail d'envoi");
    t.verif(dep?.etat === "a_faire" && /Demande d'abord le relais/.test(dep.detail) && !dep.bouton, "ce qui dépend du relais le dit, sans bouton en double");
    const sans = await compte();
    await page.locator('#carte-mise-en-service .mes-item [data-mes]', { hasText: "Brancher" }).click(); await page.waitForTimeout(300);
    t.verif(await page.evaluate(() => { const b = document.getElementById("carte-relais").getBoundingClientRect(); return b.top >= -2 && b.top < innerHeight / 2; }), "« Brancher » amène à la carte du relais");

    t.etape("brancher le relais");
    await page.fill('#f-relais [name="url"]', r.base); await page.fill('#f-relais [name="jeton"]', r.jetonLecture);
    await page.locator('#f-relais button:not([data-act])').click();
    t.verif(await O.attendre(page, () => /Joignable · version/.test(document.querySelector("#carte-mise-en-service")?.textContent || ""), null, 12000), "« Relais branché » : joignable, version lue");
    rel = await ligne("Relais branché");
    t.egal(rel?.etat, "ok", "relais prêt (version à jour)");
    const [email, boite, iti, equipe] = await Promise.all(["E-mail d'envoi", "Boîte des demandes", "Itinéraire poids lourd", "Alertes au bureau"].map(ligne));
    t.verif(email?.etat === "ok" && /factures et relances partent du relais/.test(email.detail), "e-mail d'envoi : prêt");
    t.verif(boite?.etat === "ok" && /Relevée : c…@atlas-fret\.ma/.test(boite.detail), `boîte des demandes relevée, adresse masquée par le relais : ${boite?.detail}`);
    t.verif(iti?.etat === "ok" && /openrouteservice/.test(iti.detail), `itinéraire poids lourd : ${iti?.detail}`);
    t.verif(equipe?.etat === "a_faire" && /NTFY_URL/.test(equipe.detail), "alertes au bureau : à faire, avec la ligne à ajouter au relais");
    const avec = await compte();
    t.verif(avec[0] >= sans[0] + 4 && avec[1] === sans[1], `${sans[0]} → ${avec[0]} points prêts sur ${avec[1]}`);

    t.etape("jeton refusé, relais éteint");
    await page.fill('#f-relais [name="jeton"]', "mauvais-jeton"); await page.locator('#f-relais button:not([data-act])').click();
    t.verif(await O.attendre(page, () => /Jeton de lecture refusé/.test(document.querySelector("#carte-mise-en-service")?.textContent || ""), null, 12000), "mauvais jeton : « Jeton de lecture refusé : recopiez-le depuis la machine du relais »");
    await page.fill('#f-relais [name="jeton"]', r.jetonLecture); await page.locator('#f-relais button:not([data-act])').click();
    await O.attendre(page, () => /Joignable · version/.test(document.querySelector("#carte-mise-en-service")?.textContent || ""), null, 12000);
    await r.fermer();
    await page.locator('#carte-mise-en-service [data-act="mes-verifier"]').click();
    t.verif(await O.attendre(page, () => /Injoignable/.test(document.querySelector("#carte-mise-en-service")?.textContent || ""), null, 15000), "relais éteint : « Injoignable : machine éteinte, adresse ou https à revoir »");

    t.etape("bandeau « Plus tard »");
    await O.aller(page, "tableau");
    await page.locator("#bandeau-mes [data-mes-plus-tard]").click();
    t.verif(await page.locator("#bandeau-mes").count() === 0 && (await O.messages(page)).some((x) => /reste dans Réglages → Général/.test(x)), "« Plus tard » range le bandeau et dit où retrouver la mise en service");
    await page.reload(); await O.attendreApp(page);
    t.egal(await page.locator("#bandeau-mes").count(), 0, "le bandeau reste rangé au rechargement");
    t.verif(!(await O.deborde(page)), "rien ne dépasse l'écran");
  },
};
