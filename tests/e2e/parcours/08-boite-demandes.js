// Boîte des demandes, par le relais : la boîte e-mail de l'entreprise (faux serveur IMAP) est relevée en lecture seule ; la demande arrive
// déjà lue (trajet, date, palettes, température, prix, client reconnu) avec ses pièces jointes reconnues ; « Créer la commande » range les pièces
// sur la commande et coche les documents reçus ; la réponse du client qui cite sa commande est rangée toute seule.
module.exports = {
  titre: "Boîte des demandes : e-mail → commande, pièces jointes rangées",
  relais: true,
  async executer(t) {
    const { O } = t;
    const now = Date.now(), jj = (n) => { const d = new Date(now + n * 864e5); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
    const demande = O.courriel({ de: "Service achats <achats@primeurs-souss.ma>", sujet: "Demande de transport Agadir - Rungis", date: new Date(now - 3600e3), id: "dem-1@primeurs-souss.ma",
      texte: `Bonjour,\n\nMerci de nous réserver un camion frigorifique pour un chargement à Agadir le ${jj(3)}, livraison à Rungis (France) le ${jj(6)}.\n33 palettes de tomates, température entre 2 et 4 °C.\nPrix convenu : 3 300 €.\n\nCordialement,\nService achats — Primeurs du Souss`,
      pieces: [{ nom: "Facture FC-2211.pdf", type: "application/pdf", contenu: O.petitPdf("Facture FC-2211") }, { nom: "Packing list 0087.pdf", type: "application/pdf", contenu: O.petitPdf("Packing list") }] });
    const r = await t.relais({ imap: [{ uid: 101, brut: demande }] });
    const { page } = await t.ouvrir({ appareil: "bureau", maintenant: "reel", relais: r, page: "demandes" });

    t.etape("relève de la boîte");
    await page.locator('[data-act="relever"]:visible').first().click();
    t.verif(await O.attendre(page, () => !!document.querySelector("article.demande")), "« Relever la boîte » : la demande arrive dans l'application");
    t.verif(r.imap.commandes.some((c) => / EXAMINE /.test(c)) && !r.imap.commandes.some((c) => / (SELECT|STORE) /.test(c)), "boîte ouverte en lecture seule (rien n'est marqué lu ni déplacé)");
    const carte = await page.evaluate(() => { const a = document.querySelector("article.demande"); return { lu: a.querySelector(".dem-lu").textContent, puces: a.querySelector(".dem-puces")?.textContent || "", pieces: a.innerText }; });
    t.verif(/Agadir/.test(carte.lu) && /Rungis/.test(carte.lu), `trajet lu : ${carte.lu.trim()}`);
    t.verif(/33/.test(carte.lu) && /2.*4\s*°C/.test(carte.lu), "palettes et température lues");
    t.verif(/Primeurs du Souss/.test(carte.puces), "client reconnu d'après son adresse e-mail");
    t.verif(/Facture FC-2211\.pdf/.test(carte.pieces) && /Packing list 0087\.pdf/.test(carte.pieces), "pièces jointes listées sur la demande");

    t.etape("créer la commande");
    await page.locator('article.demande [data-act="dem-commande"]').first().click(); await page.waitForTimeout(300);
    t.egal(await O.titreFenetre(page), "Nouvelle commande d'après le message", "le formulaire de commande est prérempli d'après le message");
    t.egal([await page.inputValue('#modale [name="origine"]'), await page.inputValue('#modale [name="destination"]'), await page.inputValue('#modale [name="palettes"]'), await page.inputValue('#modale [name="prix"]')], ["Agadir", "Rungis", "33", "3300"], "villes, palettes et prix repris");
    await O.valider(page);
    t.verif(await O.attendre(page, () => (S.demandes || []).some((d) => d.statut === "commande" && d.commandeId)), "demande classée « commande »");
    const cmd = await page.evaluate(() => { const d = S.demandes.find((x) => x.commandeId), c = parId(S.commandes, d.commandeId); return { id: c.id, ref: c.ref, cible: cibleDocuments(c) }; });
    t.verif(/^CMD-/.test(cmd.ref), `commande ${cmd.ref} créée`);
    t.verif(await O.attendre(page, (id) => ["facture", "colisage"].every((k) => parId(S.commandes, id).documents?.[k]?.recu), cmd.id), "facture et liste de colisage cochées reçues sur la commande");
    const ranges = await page.evaluate(async (cible) => (await photosComptes())[cible] || 0, cmd.cible);
    t.egal(ranges, 2, "les deux PDF sont enregistrés sur l'appareil avec la commande");
    const demId = await page.evaluate(() => S.demandes.find((x) => x.commandeId).id);
    t.verif((await r.appel(`/api/demandes/${encodeURIComponent(demId)}/pieces/1`)).code === 404, "une fois rangées sur l'appareil, les pièces sont effacées du relais");

    t.etape("réponse du client qui cite la commande");
    r.imap.messages.push({ uid: 102, brut: O.courriel({ de: "Service achats <achats@primeurs-souss.ma>", sujet: `Re: ${cmd.ref} — certificat d'origine`, date: new Date(), id: "dem-2@primeurs-souss.ma",
      texte: `Bonjour,\nCi-joint le certificat d'origine EUR.1 pour ${cmd.ref}.\nCordialement`, pieces: [{ nom: "EUR1 certificat origine.pdf", type: "application/pdf", contenu: O.petitPdf("EUR1") }] }) });
    await page.locator('[data-act="relever"]:visible').first().click();
    t.verif(await O.attendre(page, () => [...document.querySelectorAll(".toast")].some((x) => /moins de 20 secondes/.test(x.textContent))), "relève demandée deux fois de suite : message clair, pas de surcharge de la boîte");
    await r.relais.releverDemandes(); await page.evaluate(() => majDemandes());   // relève régulière du relais (toutes les 5 min), puis rafraîchissement de l'application
    t.verif(await O.attendre(page, () => (S.demandes || []).some((d) => d.statut === "rangee")), "la réponse est rangée toute seule sur sa commande (rien à trier)");
    t.verif(await O.attendre(page, (id) => !!parId(S.commandes, id).documents?.eur1?.recu, cmd.id), "certificat d'origine coché reçu sur la commande");
    t.verif(!(await O.deborde(page)), "demandes : rien ne dépasse l'écran");
  },
};
