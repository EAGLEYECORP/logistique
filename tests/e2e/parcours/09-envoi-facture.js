// Envoi de la facture par le relais : le faux serveur d'e-mail reçoit le message, depuis l'adresse de l'entreprise, avec la facture PDF
// et la preuve de livraison ; un refus du serveur d'e-mail est dit et rien n'est noté envoyé ; les relances automatiques partent du relais
// à l'heure, dans la langue du client, une seule fois.
module.exports = {
  titre: "Envoi de facture et relances par e-mail (relais)",
  relais: true,
  async executer(t) {
    const { O } = t;
    const now = Date.now(), j = (n) => new Date(now + n * 864e5).toISOString().slice(0, 10);
    const etat = O.donnees(now);
    delete etat.factures[0].envoi;   // FAC-2026-0112 (V-2026-0038, livré avec preuve) : pas encore envoyée
    etat.clients.push({ id: "k3", nom: "Frutas Levante SL", email: "pagos@frutas-levante.es", langueNotif: "es", pays: "Espagne", delai: 30 });
    etat.factures.push({ id: "f9", numero: "FAC-2026-0120", clientId: "k3", commandeIds: [], voyageIds: [], date: j(-36), echeance: j(-6), devise: "EUR", tva: 0, statut: "emise",
      envoi: { date: new Date(now - 36 * 864e5).toISOString(), a: "pagos@frutas-levante.es", pieces: 1, via: "relais" }, lignes: [{ designation: "Transporte Agadir → Valencia", montant: 2900 }] });
    const r = await t.relais({ smtp: true });
    const { page } = await t.ouvrir({ appareil: "bureau", maintenant: "reel", relais: r, donnees: etat, page: "factures" });
    const ligne = (num) => page.locator("#app tbody tr", { hasText: num });

    t.etape("envoyer la facture");
    await ligne("FAC-2026-0112").locator('[data-act="envoyer-facture"]').first().click(); await page.waitForTimeout(400);
    t.egal(await O.titreFenetre(page), "Envoyer FAC-2026-0112 — Primeurs du Souss", "fenêtre d'envoi de la facture");
    t.egal((await page.locator('#modale button[value="ok"]').textContent()).trim(), "Envoyer l'e-mail", "relais avec serveur d'e-mail : envoi direct (pas de messagerie à ouvrir)");
    t.egal(await page.inputValue('#modale [name="a"]'), "achats@primeurs-souss.ma", "adresse du client reprise de sa fiche");
    const cases = await page.locator('#modale .pieces-liste input[type="checkbox"]').count();
    t.verif(cases >= 2, `facture et preuve de livraison proposées en pièces jointes (${cases})`);
    await O.valider(page);
    t.verif(await O.attendre(page, () => !!parId(S.factures, "f1").envoi), "facture notée envoyée");
    const recu = r.smtp.recu.messages.at(-1), m = O.lireCourriel(recu?.donnees || "");
    t.egal([recu?.de, recu?.a.join(",")], ["exploitation@atlas-fret.ma", "achats@primeurs-souss.ma"], "e-mail parti de l'adresse de l'entreprise vers le client");
    t.verif(/FAC-2026-0112/.test(m.sujet), `objet : ${m.sujet}`);
    const pdf = m.pieces.find((p) => p.nom === "FAC-2026-0112.pdf"), pod = m.pieces.find((p) => /^Preuve de livraison V-2026-0038\.pdf$/.test(p.nom));
    t.verif(pdf && pdf.octets.subarray(0, 5).toString() === "%PDF-" && pdf.octets.toString("latin1").includes("FAC-2026-0112"), "facture jointe : un vrai PDF, à son numéro");
    t.verif(pod && pod.octets.subarray(0, 5).toString() === "%PDF-" && /Laurent/.test(pod.octets.toString("latin1")), "preuve de livraison jointe (PDF, signataire)");
    t.verif((await O.messages(page)).some((x) => /FAC-2026-0112 envoyée à achats@primeurs-souss\.ma \(\d+ pièces jointes\)/.test(x)), "message de confirmation : à qui, combien de pièces");
    t.verif(await ligne("FAC-2026-0112").locator('[data-act="envoyer-facture"]', { hasText: "Renvoyer" }).count() === 1, "le bouton devient « Renvoyer »");

    t.etape("serveur d'e-mail qui refuse");
    r.smtp.refuser(true);
    const avant = await page.evaluate(() => parId(S.factures, "f1").envoi.date);
    await ligne("FAC-2026-0112").locator('[data-act="envoyer-facture"]').first().click(); await page.waitForTimeout(400);
    await O.valider(page);
    t.verif(await O.attendre(page, () => [...document.querySelectorAll(".toast")].some((x) => /Envoi impossible/.test(x.textContent))), "refus du serveur d'e-mail : « Envoi impossible » affiché");
    t.egal(await page.evaluate(() => parId(S.factures, "f1").envoi.date), avant, "rien n'est noté envoyé quand l'e-mail n'est pas parti");
    r.smtp.refuser(false);

    t.etape("relances automatiques");
    await O.aller(page, "parametres"); await page.locator('[data-act="onglet-reglages"][data-id="rappels"]').click();
    await page.locator('#f-relances [name="relancesAuto"]').check(); await page.locator('#f-relances button').click();
    t.verif(await page.evaluate(() => S.params.relancesAuto === true), "« Envoyer aussi les relances par e-mail » activé");
    const id = "relance:f9:7:client";
    let confiee = false; for (let i = 0; i < 40 && !confiee; i++) { confiee = r.relais.planif().messages.some((x) => x.id === id); if (!confiee) await page.waitForTimeout(250); }
    t.verif(confiee, "la relance J+7 est confiée au relais (elle partira application fermée)");
    const prevu = r.relais.planif().messages.find((x) => x.id === id);
    t.verif(prevu.quand > now && prevu.quand < now + 2 * 864e5, "programmée demain à 9 h 30 (heure du Maroc)");
    const n0 = r.smtp.recu.messages.length;
    await r.relais.tick(prevu.quand - 60000);
    t.egal(r.smtp.recu.messages.length, n0, "rien ne part avant l'heure");
    await r.relais.tick(prevu.quand + 60000);
    t.egal(r.smtp.recu.messages.length, n0 + 1, "à l'heure, le relais envoie la relance");
    const rel = r.smtp.recu.messages.at(-1), mr = O.lireCourriel(rel.donnees);
    t.egal(rel.a.join(","), "pagos@frutas-levante.es", "relance adressée au client");
    t.verif(/Factura FAC-2026-0120 pendiente/.test(mr.sujet) && /salvo error por nuestra parte/i.test(mr.texte) && /2\D?900/.test(mr.texte), `relance dans la langue du client (espagnol), avec le montant : ${mr.sujet}`);
    await r.relais.tick(prevu.quand + 120000);
    t.egal(r.smtp.recu.messages.length, n0 + 1, "une seule fois (pas de doublon au passage suivant)");
  },
};
