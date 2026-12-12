// Liens sans compte, servis par le relais et ouverts sur le téléphone d'un tiers (navigateur vierge, sans l'application) :
// · suivi client : étapes et position approximative, ni chauffeur, ni plaque, ni balise ; révoqué → la page ne montre plus rien ;
// · dépôt de documents : le client envoie un PDF et une photo ; l'application les range sur le voyage, coche les documents, les efface du relais ;
// · transitaire : il marque une étape de douane avec sa référence ; l'application l'applique au voyage.
const fs = require("fs"), path = require("path");
module.exports = {
  titre: "Liens client et transitaire (relais)",
  relais: true,
  async executer(t) {
    const { O } = t;
    const now = Date.now(), etat = O.donnees(now);
    etat.camions.find((c) => c.id === "c1").balise = "TRK-4471";
    const r = await t.relais();
    await r.appel("/api/positions", { jeton: r.jetonEcriture, methode: "POST", corps: { id: "TRK-4471", lat: 37.18, lon: -3.6, t: Math.floor(now / 1000) - 120, speed: 78 } });
    const { page } = await t.ouvrir({ appareil: "bureau", maintenant: "reel", relais: r, donnees: etat });
    const fiche = async (onglet) => { await O.aller(page, "voyages", "voyagesOuverts.add('v1'); filtreVoyages = 'tous'"); await page.locator(`[data-act="fiche-onglet"][data-id="v1|${onglet}"]:visible`).first().click(); };
    const lienDeLaFenetre = () => page.locator("dialog[open] input[readonly]").first().inputValue();

    t.etape("suivi pour le client");
    await fiche("suivi");
    await page.locator('[data-act="partager"][data-id="v1"]:visible').first().click(); await page.waitForTimeout(250);
    t.egal(await O.titreFenetre(page), "Partager le suivi — V-2026-0041", "« Partager le suivi » : référence, précision, durée, langue");
    await page.fill('#modale [name="reference"]', "PO-7781"); await O.valider(page);
    t.verif(await O.attendre(page, () => /^Lien client/.test(document.querySelector("dialog[open] h2")?.textContent || "")), "lien créé");
    const lienSuivi = await page.inputValue("#lien-client"); await O.valider(page);
    t.verif(lienSuivi.startsWith(`${r.base}/suivi/`) && lienSuivi.length > r.base.length + 30, "adresse longue et imprévisible, sur le relais");
    const client = await t.exterieur(lienSuivi);
    t.verif(await O.attendre(client, () => /Agadir → Perpignan/.test(document.getElementById("route")?.textContent || "")), "le client ouvre la page sans compte : trajet affiché");
    const vu = await client.locator("main").innerText();
    t.verif(/PO-7781/.test(vu) && /Arrivé en Europe/.test(vu) && /Embarqué pour la traversée/.test(vu), "sa référence et les étapes du voyage");
    t.verif(await client.locator("main svg").count() === 1, "position du camion sur un plan");
    t.verif(!/Youssef|El Amrani|111-A-1|TRK-4471|R-4411/.test(await client.content()), "ni chauffeur, ni plaque, ni remorque, ni balise dans la page");
    await fiche("suivi");
    await page.locator('[data-act="partager"][data-id="v1"]:visible').first().click(); await page.waitForTimeout(250);
    await page.locator('dialog[open] [name="revoquer"]').check(); await O.valider(page);
    t.verif(await O.attendre(page, () => !parId(S.voyages, "v1").partage), "lien révoqué depuis l'application");
    await client.reload();
    t.verif(await O.attendre(client, () => !/Agadir/.test(document.getElementById("route")?.textContent || "") && /introuvable|expir/i.test(document.body.innerText)), "lien révoqué : la page du client ne montre plus rien");

    t.etape("dépôt de documents par le client");
    await fiche("documents");
    await page.locator('[data-act="lien-depot"][data-id="o1"]:visible').first().click();
    t.verif(await O.attendre(page, () => /Lien de dépôt — CMD-2026-0087/.test(document.querySelector("dialog[open] h2")?.textContent || "")), "« Créer et envoyer le lien » : fenêtre WhatsApp, e-mail, copier");
    const lienDepot = await lienDeLaFenetre(); await O.valider(page);
    const depot = await t.exterieur(lienDepot);
    t.verif(await O.attendre(depot, () => document.querySelectorAll("#liste .card").length >= 3), "le client voit la liste des documents demandés");
    const carte = (lib) => depot.locator("#liste .card", { has: depot.locator("b", { hasText: lib }) }).first();
    const libs = await depot.locator("#liste .card b").allTextContents();
    t.verif(libs.includes("Facture commerciale") && libs.includes("Certificat phytosanitaire") && libs.includes("Liste de colisage"), `documents attendus pour un export de frais : ${libs.slice(0, 4).join(", ")}…`);
    await carte("Facture commerciale").locator('input[type="file"][multiple]').setInputFiles({ name: "facture-4471.pdf", mimeType: "application/pdf", buffer: O.petitPdf("Facture 4471") });
    t.verif(await O.attendre(depot, () => /1 /.test([...document.querySelectorAll("#liste .card")].find((c) => /Facture commerciale/.test(c.textContent))?.querySelector(".ligne .etat")?.textContent || "")), "PDF envoyé : « ✓ 1 envoyé » sur la ligne de la facture");
    const image = fs.readFileSync(path.join(__dirname, "..", "..", "..", "icon-192.png"));
    await carte("Certificat phytosanitaire").locator('input[capture]').setInputFiles({ name: "phyto.png", mimeType: "image/png", buffer: image });
    t.verif(await O.attendre(depot, () => /1 /.test([...document.querySelectorAll("#liste .card")].find((c) => /phytosanitaire/.test(c.textContent))?.querySelector(".ligne .etat")?.textContent || "")), "photo envoyée pour le certificat phytosanitaire");
    const avantPhotos = await page.evaluate(async () => (await photosComptes())["voyage:v1"] || 0);
    await fiche("documents");
    await page.locator('[data-act="liens-verifier"][data-id="v1"]:visible').first().click();
    t.verif(await O.attendre(page, () => !!parId(S.commandes, "o1").documents?.facture?.recu && !!parId(S.commandes, "o1").documents?.phyto?.recu), "l'application récupère les fichiers : facture et certificat phytosanitaire cochés reçus");
    t.verif((await O.messages(page)).some((x) => /Primeurs du Souss a envoyé 2 documents \(CMD-2026-0087\)/.test(x)), "message : qui a envoyé quoi, pour quelle commande");
    t.egal(await page.evaluate(async () => (await photosComptes())["voyage:v1"] || 0), avantPhotos + 2, "les deux fichiers sont enregistrés avec les documents du voyage");
    const surRelais = await r.appel(`/api/liens/${await page.evaluate(() => parId(S.commandes, "o1").lienDepot.id)}`);
    t.egal(surRelais.json?.fichiers?.length, 0, "une fois récupérés, les fichiers sont effacés du relais");
    await depot.reload();
    t.verif(await O.attendre(depot, () => /Reçu/i.test([...document.querySelectorAll("#liste .card")].find((c) => /Facture commerciale/.test(c.textContent))?.querySelector(".ligne .etat")?.textContent || "")), "la page du client montre « ✓ Reçu »");

    t.etape("étapes de douane par le transitaire");
    await fiche("suivi");
    await page.locator('[data-act="lien-transit"][data-id="v1"]:visible').first().click();
    t.verif(await O.attendre(page, () => /Lien transitaire — V-2026-0041/.test(document.querySelector("dialog[open] h2")?.textContent || "")), "« Lien transitaire » créé");
    const lienTransit = await lienDeLaFenetre(); await O.valider(page);
    const transitaire = await t.exterieur(lienTransit, { langue: "es-ES" });
    t.verif(await O.attendre(transitaire, () => document.querySelectorAll("#liste .card").length > 3), "le transitaire voit les étapes, groupées par port");
    const faites = await transitaire.locator("#liste .card .ligne .etat.ok").count();
    t.verif(faites >= 5, `les étapes déjà faites sont marquées (${faites})`);
    const aFaire = transitaire.locator("#liste .card", { has: transitaire.locator("input[aria-label]:not([aria-label='Note'])") }).filter({ hasNot: transitaire.locator(".etat.ok") }).first();
    const libEtape = (await aFaire.locator("b").textContent()).trim();
    await aFaire.locator("input").first().fill("DUA 26ES00431"); await aFaire.locator("button.pr").click();
    t.verif(await O.attendre(transitaire, (lib) => [...document.querySelectorAll("#liste .card")].some((c) => c.querySelector("b")?.textContent.trim() === lib && c.querySelector(".etat.ok")), libEtape), `il marque « ${libEtape} » avec sa référence`);
    await fiche("suivi");
    await page.locator('[data-act="liens-verifier"][data-id="v1"]:visible').first().click();
    const appliquee = await O.attendre(page, () => Object.values(parId(S.voyages, "v1").etapesPort || {}).some((s) => s.par === "transitaire" && s.ref === "DUA 26ES00431"));
    t.verif(appliquee, "l'application applique l'étape au voyage, avec la référence du transitaire");
    t.verif((await O.messages(page)).some((x) => x.startsWith("Transitaire, V-2026-0041") && x.includes(libEtape)), "message : « Transitaire, V-2026-0041 : … »");
    t.verif(!(await O.deborde(transitaire)) && !(await O.deborde(depot)), "pages du client et du transitaire : rien ne dépasse l'écran du téléphone");
  },
};
