// Devis accepté en ligne (relais 2.4.0) : le devis part avec un lien ; le client l'ouvre sur son téléphone, sans compte, voit le trajet,
// le prix, la validité et les conditions, et l'accepte avec son nom et son n° de commande → l'application confirme la commande et prévient
// l'équipe ; un devis resté sans réponse montre « Relancer » ; le client refuse avec une raison → devis perdu, motif gardé ; page en arabe.
module.exports = {
  titre: "Devis accepté en ligne par le client (relais)",
  relais: true,
  async executer(t) {
    const { O } = t;
    const now = Date.now(), etat = O.donnees(now), j = (n) => new Date(now + n * 864e5).toISOString().slice(0, 10);
    etat.entreprise.tel = "+212 528 00 00 00";
    etat.commandes.push(
      { id: "d1", ref: "CMD-2026-0095", clientId: "k2", marchandise: "Cartons pliés", origine: "Perpignan", paysOrigine: "France", destination: "Agadir", paysDest: "Maroc", dateChargement: j(4), palettes: 26, poids: 14000, devise: "EUR", statut: "devis", jalons: [] },
      { id: "d2", ref: "CMD-2026-0096", clientId: "k1", marchandise: "Tomates grappe", origine: "Agadir", paysOrigine: "Maroc", destination: "Perpignan", paysDest: "France", dateChargement: j(6), palettes: 33, devise: "EUR", statut: "devis", jalons: [],
        devis: { prix: 2400, devise: "EUR", date: j(-3), validite: j(5) } });
    const r = await t.relais();
    const { page } = await t.ouvrir({ appareil: "bureau", maintenant: "reel", relais: r, donnees: etat });
    const ligne = (ref) => page.locator("#app tbody tr", { hasText: ref }).first();
    const commandes = () => O.aller(page, "commandes", "filtreCmd = 'toutes'");

    t.etape("le devis part avec son lien");
    await O.aller(page, "commandes", "filtreCmd = 'chiffrer'");
    await ligne("CMD-2026-0095").locator('[data-act="devis-chiffrer"]').click(); await page.waitForTimeout(250);
    await page.fill('#modale [name="prix"]', "1850"); await page.fill('#modale [name="validite"]', "10");
    await O.valider(page);
    t.verif(await O.attendre(page, () => /^Envoyer le devis CMD-2026-0095/.test(document.querySelector("#modale[open] h2")?.textContent || "") && !!document.querySelector("#modale[open] input[readonly]")), "devis enregistré : la fenêtre d'envoi montre « Devis en ligne »");
    const envoi = await page.evaluate(() => { const m = document.querySelector("#modale[open]"); return { url: m.querySelector("input[readonly]").value, texte: m.querySelector("textarea").value, copier: !!m.querySelector("[data-copier]"), mail: [...m.querySelectorAll(".liens-envoi a")].map((a) => a.getAttribute("href")).find((h) => h.startsWith("mailto:")) || "", aide: m.querySelector(".hint")?.textContent || "" }; });
    t.verif(envoi.url.startsWith(`${r.base}/devis/`) && envoi.url.length > r.base.length + 35, "adresse longue et imprévisible, sur le relais");
    t.verif(envoi.texte.includes(envoi.url) && /accepter le devis/i.test(envoi.texte), "le lien est dans le texte du devis (WhatsApp, e-mail)");
    t.verif(decodeURIComponent(envoi.mail).includes(envoi.url) && envoi.copier, "e-mail prérempli avec le lien, bouton « Copier le lien »");
    t.verif(/sans compte/.test(envoi.aide), "la fenêtre explique ce que le client verra");
    await O.fermer(page);
    await O.aller(page, "commandes", "filtreCmd = 'chiffrer'");
    t.verif(/en ligne, pas encore ouvert/.test(await ligne("CMD-2026-0095").innerText()), "sur la ligne du devis : « en ligne, pas encore ouvert »");

    t.etape("le client l'ouvre sur son téléphone");
    const client = await t.exterieur(envoi.url);
    t.verif(await O.attendre(client, () => /1\s?850 € HT/.test(document.querySelector(".prix")?.textContent.replace(/[  ]/g, " ") || "")), "le prix s'affiche en grand : 1 850 € HT");
    const vu = (await client.locator("main").innerText()).replace(/[  ]/g, " ");
    t.verif(/CMD-2026-0095/.test(vu) && /Roussillon Emballages/.test(vu) && /Atlas Fret/.test(vu), "référence du devis, client et transporteur");
    t.verif(/Perpignan, France/.test(vu) && /Agadir, Maroc/.test(vu) && /Cartons pliés/.test(vu) && /26 pal/.test(vu), "trajet, marchandise et chargement");
    t.verif(/Valable jusqu'au/.test(vu) && /45 jours/.test(vu), "validité et délai de paiement (45 jours, celui du client)");
    t.verif(await client.locator("ul.cond li").count() >= 3, "conditions du transport");
    t.verif(/\+212 528 00 00 00/.test(vu) && await client.locator('a[href^="mailto:contact@atlas-fret.ma"]').count() === 1, "une question ? téléphone et e-mail du transporteur");
    t.verif(await client.getByRole("button", { name: "Imprimer ou enregistrer en PDF" }).count() === 1, "« Imprimer ou enregistrer en PDF »");
    t.verif(!/marge|plancher|conseill|gasoil/i.test(vu), "ni marge, ni prix plancher, ni coût de revient sur la page du client");
    t.verif(!(await O.deborde(client)), "page du devis : rien ne dépasse l'écran du téléphone");
    await page.evaluate(() => majLiens());
    t.verif(await O.attendre(page, () => !!parId(S.commandes, "d1").lienDevis?.vu), "l'application relève que le client a ouvert le devis");
    await O.aller(page, "commandes", "filtreCmd = 'chiffrer'");
    t.verif(/vu le \d\d\/\d\d\/\d{4}/.test(await ligne("CMD-2026-0095").innerText()), "sur la ligne : « vu le … »");

    t.etape("il l'accepte, avec son nom et son n° de commande");
    await client.getByRole("button", { name: "Accepter le devis" }).click();
    await client.getByRole("button", { name: "Confirmer l'accord" }).click();
    t.verif(await client.evaluate(() => document.querySelector('#reponse [name="nom"]').matches(":invalid") && !document.querySelector("#reponse.rep")), "sans son nom, l'accord n'est pas envoyé (champ obligatoire)");
    await client.fill('#reponse [name="nom"]', "C"); await client.getByRole("button", { name: "Confirmer l'accord" }).click();
    t.verif(await O.attendre(client, () => document.querySelector("#reponse .err")?.textContent === "Indiquez votre nom." && !document.querySelector("#reponse.rep")), "une seule lettre : « Indiquez votre nom. »");
    await client.fill('#reponse [name="nom"]', "Claire Martin"); await client.fill('#reponse [name="refClient"]', "PO-881");
    await client.fill('#reponse [name="mot"]', "Chargement quai 3, merci");
    await client.getByRole("button", { name: "Confirmer l'accord" }).click();
    t.verif(await O.attendre(client, () => /Devis accepté/.test(document.querySelector("#reponse.rep")?.textContent || "")), "réponse enregistrée : « ✓ Devis accepté »");
    const rep = await client.locator("#reponse").innerText();
    t.verif(/Claire Martin/.test(rep) && /PO-881/.test(rep) && /quai 3/.test(rep), "son nom, sa référence et son mot sont rappelés");
    t.verif(await client.locator("#reponse button").count() === 0, "plus de bouton : une seule réponse possible");

    t.etape("l'application confirme la commande et prévient l'équipe");
    await page.evaluate(() => recupererAlertesManquees());
    t.verif(await O.attendre(page, () => parId(S.commandes, "d1").statut === "confirme"), "la réponse du relais confirme la commande, sans attendre");
    const d1 = await page.evaluate(() => { const c = parId(S.commandes, "d1"); return { ref: c.refClient, accepte: c.devis.accepte, fil: (S.notificationsApp || []).map((x) => x.texte) }; });
    t.verif(d1.ref === "PO-881" && !!d1.accepte, "sa référence (PO-881) est reprise sur la commande");
    t.verif(d1.fil.some((x) => /^Devis CMD-2026-0095 accepté par Roussillon Emballages \(Claire Martin\)/.test(x) && /PO-881/.test(x) && /Commande à planifier/.test(x)), "fil de l'équipe : « Devis … accepté par Roussillon Emballages (Claire Martin) … Commande à planifier »");
    t.verif((await O.messages(page)).some((x) => /CMD-2026-0095/.test(x) && /accept/i.test(x)), "message à l'écran");
    await commandes();
    t.verif(await page.locator('[data-act="planifier"][data-id="d1"]:visible').count() > 0, "elle se planifie aussitôt (« Planifier »)");

    t.etape("devis sans réponse : relance, puis refus en ligne");
    await O.aller(page, "commandes", "filtreCmd = 'chiffrer'");
    t.verif(await ligne("CMD-2026-0096").locator('[data-act="devis-relancer"]').count() === 1, "envoyé il y a 3 jours, sans réponse : « Relancer »");
    t.verif(await ligne("CMD-2026-0095").locator('[data-act="devis-relancer"]').count() === 0, "rien à relancer sur un devis accepté");
    await ligne("CMD-2026-0096").locator('[data-act="devis-relancer"]').click();
    t.verif(await O.attendre(page, () => /^Relancer le devis CMD-2026-0096/.test(document.querySelector("#modale[open] h2")?.textContent || "") && !!document.querySelector("#modale[open] input[readonly]")), "« Relancer » : message de relance avec le lien du devis");
    const relance = await page.evaluate(() => { const m = document.querySelector("#modale[open]"); return { url: m.querySelector("input[readonly]").value, texte: m.querySelector("textarea").value }; });
    t.verif(relance.texte.includes(relance.url) && /CMD-2026-0096/.test(relance.texte), "le texte de relance porte la référence et le lien");
    await O.fermer(page);
    t.verif(await page.evaluate(() => !!parId(S.commandes, "d2").devis.relance), "relance notée : le bouton ne revient pas aussitôt");
    const arabe = await t.exterieur(`${relance.url}?lang=ar`);
    t.verif(await O.attendre(arabe, () => document.documentElement.dir === "rtl" && /[؀-ۿ]/.test(document.querySelector("#reponse")?.textContent || "")), "page en arabe, de droite à gauche");
    t.verif(!(await O.deborde(arabe)), "page en arabe : rien ne dépasse l'écran");
    const refus = await t.exterieur(relance.url);
    await refus.getByRole("button", { name: "Refuser" }).click();
    await refus.selectOption('#reponse [name="motif"]', "prix"); await refus.fill('#reponse [name="mot"]', "Nous avons 2 100 € ailleurs");
    await refus.getByRole("button", { name: "Envoyer ma réponse" }).click();
    t.verif(await O.attendre(refus, () => /refusé/i.test(document.querySelector("#reponse.rep")?.textContent || "")), "le client refuse avec sa raison (trop cher)");
    await page.evaluate(() => majLiens());
    t.verif(await O.attendre(page, () => parId(S.commandes, "d2").perdu?.motif === "prix" && parId(S.commandes, "d2").perdu.enLigne), "l'application marque le devis perdu, motif « prix », gardé pour vos prochains prix");
    t.verif(await page.evaluate(() => /2 100 € ailleurs/.test(parId(S.commandes, "d2").perdu.note || "")), "son mot est gardé avec le motif");
    await commandes();
    t.verif(/refusé en ligne/.test(await ligne("CMD-2026-0096").innerText()), "sur la ligne : « refusé en ligne »");
    t.verif(!(await O.deborde(page)), "commandes : rien ne dépasse l'écran");
  },
};
