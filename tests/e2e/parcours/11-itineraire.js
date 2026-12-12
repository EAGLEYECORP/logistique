// Itinéraire poids lourd par le relais (faux openrouteservice) : le voyage Agadir → Perpignan est découpé de part et d'autre du détroit,
// chaque tronçon est calculé en profil camion (gabarit, sans ferry) ; kilomètres, durée de conduite, kilomètres par pays et à péage s'affichent ;
// les kilomètres aller et les péages d'Europe du voyage sont remplis, une saisie à la main n'est jamais écrasée ; le devis part de l'itinéraire réel ;
// un refus du service est dit, rien n'est changé.
const MA = 134, ES = 187, FR = 70;
const reponseOrs = (corps) => {
  const [lon0, lat0] = corps.coordinates[0], maroc = lat0 < 35.95 && lon0 < -1;
  const s = maroc ? { km: 812, h: 10, pays: [[MA, 812]], peage: 640 } : { km: 1078, h: 12, pays: [[ES, 1050], [FR, 28]], peage: 900 };
  return { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "LineString", coordinates: corps.coordinates },
    properties: { summary: { distance: s.km * 1000, duration: s.h * 3600 }, extras: { countryinfo: { summary: s.pays.map(([value, km]) => ({ value, distance: km * 1000 })) }, tollways: { summary: [{ value: 1, distance: s.peage * 1000 }, { value: 0, distance: (s.km - s.peage) * 1000 }] } } } }] };
};
module.exports = {
  titre: "Itinéraire poids lourd (relais, openrouteservice)",
  relais: true,
  async executer(t) {
    const { O } = t;
    const etat = O.donnees();
    etat.params.peagesEu = { ES: 0.12, FR: 0.3 };   // tarifs d'essai (€/km)
    const v3 = etat.voyages.find((v) => v.id === "v3"); delete v3.kmAller;   // prévu, km à trouver
    etat.voyages.find((v) => v.id === "v1").kmPays = "ES 990, FR 30";      // km par pays saisis à la main
    etat.commandes.push({ id: "o9", ref: "CMD-2026-0093", clientId: "k2", marchandise: "Cartons", origine: "Agadir", paysOrigine: "Maroc", destination: "Valence", paysDest: "Espagne", dateChargement: "2026-11-24", devise: "EUR", statut: "devis", jalons: [] });   // aucun voyage passé sur ce trajet
    const r = await t.relais({ ors: { reponse: reponseOrs } });
    const { page } = await t.ouvrir({ appareil: "telephone", relais: r, donnees: etat });

    t.etape("réglages");
    await O.aller(page, "parametres");
    t.verif(await O.attendre(page, () => /Serveur du relais/.test(document.querySelector("#carte-itineraire")?.textContent || "")), "Réglages : « Itinéraire poids lourd — Serveur du relais »");

    t.etape("calculer l'itinéraire d'un voyage");
    await O.aller(page, "voyages", "voyagesOuverts.add('v3'); filtreVoyages = 'tous'");
    await page.locator('[data-act="fiche-onglet"][data-id="v3|suivi"]:visible').first().click();
    const bouton = page.locator('[data-act="itineraire-calculer"][data-id="v3"]:visible').first();
    t.verif(await O.attendre(page, () => !!document.querySelector('[data-act="itineraire-calculer"][data-id="v3"]')), "bouton « Calculer l'itinéraire réel » sur la fiche du voyage");
    const estimation = await page.locator("details.fiche[open]").first().innerText();
    t.verif(/Agadir → Tanger Med/.test(estimation) && /Algeciras → Perpignan/.test(estimation) && /estimation/.test(estimation), "avant calcul : deux tronçons routiers de part et d'autre du détroit, kilomètres estimés (dit)");
    await bouton.click();
    t.verif(await O.attendre(page, () => !!parId(S.voyages, "v3").itineraire), "itinéraire calculé");
    t.egal(r.ors.appels.length, 2, "deux appels au service : un par tronçon (la traversée est à part)");
    const a = r.ors.appels[0].corps;
    t.verif(a.options.vehicle_type === "hgv" && a.options.avoid_features.includes("ferries") && a.options.profile_params.restrictions.weight > 0 && /driving-hgv/.test(r.ors.appels[0].url), "profil camion : gabarit et tonnage, sans ferry");
    t.verif(Math.abs(a.coordinates[0][0] - -9.6) < 0.5 && Math.abs(a.coordinates[0][1] - 30.4) < 0.5, "coordonnées envoyées dans l'ordre du service (longitude, latitude)");
    const v = await page.evaluate(() => { const v = parId(S.voyages, "v3"); return { km: v.kmAller, auto: v.kmAllerAuto, kmPays: v.kmPays, it: v.itineraire, peages: peagesEuropeVoyage(v).eur }; });
    t.egal([v.it.km, v.it.heures, v.it.kmPeage], [1890, 22, 1540], "1 890 km, 22 h de conduite, 1 540 km à péage");
    t.egal(Object.entries(v.it.kmPays).sort(), [["ES", 1050], ["FR", 28], ["MA", 812]], "kilomètres par pays");
    t.egal([v.km, v.kmPays], [1890, "ES 1050, FR 28"], "km aller et km par pays repris dans le voyage");
    t.egal(v.peages, 134.4, "péages d'Europe recalculés (km par pays × tarif)");
    const resume = await page.locator(".itineraire-resume:visible").first().innerText();
    t.verif(/1[\s  ]?890 km de route/.test(resume) && /Espagne 1[\s  ]?050 km/.test(resume) && /à péage/.test(resume) && /OpenStreetMap/.test(resume), "résumé lisible sur la fiche (km, pays, péage, source)");
    t.verif((await O.messages(page)).some((x) => /Itinéraire : 1.890 km/.test(x) && /péages d'Europe recalculés/.test(x)), "message : km, durée, péages recalculés");

    t.etape("une saisie à la main n'est jamais écrasée");
    await O.aller(page, "voyages", "voyagesOuverts.add('v1'); filtreVoyages = 'tous'");
    await page.locator('[data-act="fiche-onglet"][data-id="v1|suivi"]:visible').first().click();
    await page.locator('[data-act="itineraire-calculer"][data-id="v1"]:visible').first().click();
    t.verif(await O.attendre(page, () => !!parId(S.voyages, "v1").itineraire), "itinéraire calculé pour le voyage en cours");
    t.egal(await page.evaluate(() => [parId(S.voyages, "v1").kmAller, parId(S.voyages, "v1").kmPays]), [2000, "ES 990, FR 30"], "km aller et km par pays saisis : gardés");
    t.verif((await O.messages(page)).some((x) => /vos km par pays sont gardés/.test(x)), "message : « vos km par pays sont gardés »");
    t.egal(r.ors.appels.length, 2, "même trajet : réponse gardée par le relais (le quota du service n'est pas consommé)");

    t.etape("devis à partir de l'itinéraire réel");
    await O.aller(page, "commandes", "filtreCmd = 'toutes'");
    await page.locator('#app [data-act="devis-chiffrer"][data-id="o9"]:visible').first().click();
    t.verif(await O.attendre(page, () => /Chiffrer CMD-2026-0093/.test(document.querySelector("#modale h2, #modale .modal-title, dialog[open] h2")?.textContent || "")), "fenêtre « Chiffrer » ouverte");
    const devis = await page.locator("dialog[open]").first().innerText();
    t.egal(await page.evaluate(() => parId(S.commandes, "o9").itineraire?.km), 1890, "itinéraire réel calculé avant le prix (trajet jamais fait)");
    t.verif(/3[\s\u202f\u00a0]?780 km aller-retour \(itinéraire poids lourd calculé\)/.test(devis), "coût de l'aller-retour sur 2 × 1 890 km, « itinéraire poids lourd calculé » (et non à vol d'oiseau)");
    await O.annuler(page);

    t.etape("service qui refuse");
    r.ors.statut(403);
    await page.evaluate(() => { parId(S.voyages, "v3").origine = "Marrakech"; delete parId(S.voyages, "v3").origineLat; sauver(); });
    await O.aller(page, "voyages", "voyagesOuverts.add('v3'); filtreVoyages = 'tous'");
    await page.locator('[data-act="fiche-onglet"][data-id="v3|suivi"]:visible').first().click();
    await page.locator('[data-act="itineraire-calculer"][data-id="v3"]:visible').first().click();
    t.verif(await O.attendre(page, () => [...document.querySelectorAll(".toast")].some((x) => /Clé refusée ou quota du service atteint/.test(x.textContent))), "refus du service : message clair (clé ou quota)");
    t.egal(await page.evaluate(() => [parId(S.voyages, "v3").kmAller, parId(S.voyages, "v3").itineraire.km]), [1890, 1890], "rien n'est changé sur le voyage");
    t.verif(!(await O.deborde(page)), "téléphone : rien ne dépasse l'écran");
  },
};
