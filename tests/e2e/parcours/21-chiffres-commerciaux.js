// Chiffres commerciaux (v5.30) : la page Commandes → Chiffres montre les demandes reçues, les devis envoyés, gagnés et perdus, le délai de réponse,
// le chiffre d'affaires et la marge ; les demandes restées sans devis plus de 24 h se règlent d'un geste (« Chiffrer », « Trier ») ;
// tableau par client, par trajet (coût réel contre devis) et par mois ; export pour Excel. Une commande dont le voyage est terminé montre
// son coût prévu au devis contre le coût réel ; nouveau poste « Sous-traitance / affrètement ». Clavier : « / » ouvre la recherche,
// qui commence par les actions rapides. Un profil sans les prix ne voit ni la page ni l'export du comptable. Téléphone : rien ne déborde.
module.exports = {
  titre: "Chiffres commerciaux, actions rapides au clavier",
  async executer(t) {
    const { O } = t;
    const etat = () => {
      const now = O.MAINTENANT, e = O.donnees(now), j = (n) => new Date(now + n * 864e5).toISOString().slice(0, 10), h = (n) => new Date(now + n * 36e5).toISOString();
      const cmd = (o) => e.commandes.find((c) => c.id === o);
      Object.assign(cmd("o2"), { devis: { prix: 3400, devise: "EUR", date: j(-20), validite: j(-13), premier: h(-20 * 24) }, estimation: { coutMad: 30000, source: "historique", n: 3, complete: true, date: j(-20) } });
      Object.assign(cmd("o4"), { devis: { prix: 3100, devise: "EUR", date: j(-5), validite: j(2), premier: h(-118) } });
      e.commandes.push(
        { id: "q1", ref: "CMD-2026-0097", clientId: "k2", marchandise: "Cartons pliés", origine: "Perpignan", paysOrigine: "France", destination: "Agadir", paysDest: "Maroc", dateChargement: j(5), devise: "EUR", statut: "devis", jalons: [],
          devis: { prix: 1450, devise: "EUR", date: j(-1), validite: j(6), premier: h(-20) }, lienDevis: { id: "l-q1", vu: h(-5), vues: 2 } },
        { id: "q2", ref: "CMD-2026-0094", clientId: "k1", marchandise: "Courgettes", origine: "Agadir", paysOrigine: "Maroc", destination: "Perpignan", paysDest: "France", dateChargement: j(-2), devise: "EUR", statut: "devis", jalons: [],
          devis: { prix: 3300, devise: "EUR", date: j(-7), validite: j(-1), premier: h(-166) }, perdu: { date: j(-3), motif: "prix" } },
        { id: "q3", ref: "CMD-2026-0098", clientId: "k2", marchandise: "Bobines de papier", origine: "Perpignan", paysOrigine: "France", destination: "Casablanca", paysDest: "Maroc", dateChargement: j(6), palettes: 24, poids: 16000, devise: "EUR", statut: "devis", jalons: [] });
      e.demandes = [
        { id: "dA", source: "email", de: { nom: "Primeurs du Souss", email: "achats@primeurs-souss.ma" }, sujet: "Poivrons Agadir → Perpignan", date: h(-122), texte: "Poivrons, 33 palettes.", statut: "devis", commandeId: "o4" },
        { id: "dB", source: "email", de: { nom: "Primeurs du Souss", email: "achats@primeurs-souss.ma" }, sujet: "Courgettes", date: h(-170), texte: "Courgettes, 33 palettes.", statut: "devis", commandeId: "q2" },
        { id: "dC", source: "email", de: { nom: "Roussillon Emballages", email: "log@roussillon-emb.fr" }, sujet: "Retour cartons", date: h(-26), texte: "Cartons pliés.", statut: "devis", commandeId: "q1" },
        { id: "dD", source: "email", de: { nom: "Nord-Sud Logistique", email: "transit@nordsud-logistique.fr" }, sujet: "Demande de prix Tanger → Madrid", date: h(-50), texte: "Bonjour, prix pour 20 palettes Tanger → Madrid ?", statut: "a_trier" },
        { id: "dE", source: "email", de: { nom: "Roussillon Emballages", email: "log@roussillon-emb.fr" }, sujet: "Bobines de papier", date: h(-30), texte: "Bobines, 24 palettes.", statut: "devis", commandeId: "q3" },
        { id: "dF", source: "email", de: { nom: "Lettre", email: "news@salon-fret.example" }, sujet: "Salon du fret", date: h(-40), texte: "Inscrivez-vous", statut: "a_trier", masse: true },
        { id: "dG", source: "whatsapp", de: { nom: "+212 661 22 33 44" }, sujet: "", date: h(-3), texte: "Salam, camion frigo pour Rungis la semaine prochaine ?", statut: "a_trier" },
      ];
      return e;
    };

    t.etape("bureau : la page Chiffres");
    const { page, erreurs } = await t.ouvrir({ appareil: "bureau", donnees: etat() });
    await O.aller(page, "commandes");
    const sousOnglets = await page.evaluate(() => [...document.querySelectorAll(".sous-onglets [data-tab]")].map((b) => b.dataset.tab));
    t.verif(sousOnglets.includes("chiffres"), "« Chiffres » est un onglet de la section Commandes");
    await page.locator('.sous-onglets [data-tab="chiffres"]').click(); await page.waitForTimeout(200);
    t.egal(await page.evaluate(() => ongletActif), "chiffres", "l'onglet ouvre la page des chiffres commerciaux");
    const kpis = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".chf-kpis .kpi")].map((k) => [k.querySelector(".l").textContent.trim(), [k.querySelector(".v").textContent.replace(/[\u00a0\u202f]/g, " ").trim(), k.querySelector(".s").textContent.replace(/[\u00a0\u202f]/g, " ").trim()]])));
    t.egal(Object.keys(kpis).length, 6, "six chiffres clés");
    t.egal(kpis["Demandes reçues"]?.[0], "6", "6 demandes de transport (la lettre d'information n'est pas comptée)");
    t.verif(/2 sans devis depuis plus de 24 h/.test(kpis["Demandes reçues"]?.[1]), `dont 2 restées sans devis plus de 24 h (${kpis["Demandes reçues"]?.[1]})`);
    t.egal(kpis["Devis envoyés"]?.[0], "4", "4 devis envoyés sur 90 jours");
    t.verif(/2 gagnés · 1 perdu · 1 en attente/.test(kpis["Devis envoyés"]?.[1]), `ce qu'ils sont devenus (${kpis["Devis envoyés"]?.[1]})`);
    t.egal(kpis["Devis gagnés"]?.[0], "67 %", "taux : 2 gagnés sur 3 réponses");
    t.egal(kpis["Délai de réponse"]?.[0], "4 h", "délai médian de la demande au devis : 4 h");
    t.verif(/MAD/.test(kpis["Chiffre d'affaires"]?.[0]) && /%/.test(kpis["Marge directe"]?.[0]), "chiffre d'affaires en MAD, marge directe en %");
    t.verif(/Devis en ligne : 1 devis envoyé avec un lien, 1 ouvert par le client ; 0 réponse donnée en ligne, sur 3 réponses reçues/.test((await page.locator(".chf-en-ligne").innerText()).replace(/[\u00a0\u202f]/g, " ")), "devis en ligne : lien ouvert par le client");

    t.etape("demandes restées sans devis");
    const sans = await page.evaluate(() => [...document.querySelectorAll(".chf-sans-devis .chf-sd")].map((r) => r.innerText.replace(/\s*\n\s*/g, " / ").replace(/[\u00a0\u202f]/g, " ")));
    t.egal(sans.length, 2, "deux demandes de plus de 24 h ; celle d'il y a 3 h n'y est pas encore");
    t.verif(/Nord-Sud Logistique/.test(sans[0]) && /il y a 2 j/.test(sans[0]) && /Trier/.test(sans[0]), `la plus ancienne d'abord, à trier (${sans[0]})`);
    t.verif(/Roussillon Emballages/.test(sans[1]) && /CMD-2026-0098 à chiffrer/.test(sans[1]) && /Chiffrer/.test(sans[1]), `puis la commande à chiffrer (${sans[1]})`);
    await page.locator('.chf-sans-devis [data-act="chf-chiffrer"]').click(); await page.waitForTimeout(250);
    t.verif(/CMD-2026-0098/.test(await O.titreFenetre(page)), "« Chiffrer » ouvre le devis de la commande");
    await page.fill('#modale [name="prix"]', "1500"); await O.valider(page);
    await O.fermer(page); await page.waitForTimeout(150);
    const q3 = await page.evaluate(() => { const c = S.commandes.find((x) => x.id === "q3"); return { prix: c.devis?.prix, premier: c.devis?.premier, est: c.estimation }; });
    t.verif(q3.prix === 1500 && /T/.test(q3.premier || ""), "devis noté, avec l'heure de l'envoi (pour le délai de réponse)");
    t.verif(q3.est && q3.est.coutMad > 0 && ["historique", "estimation"].includes(q3.est.source), `coût prévu gardé avec le devis (${q3.est?.coutMad} MAD, ${q3.est?.source})`);
    if (await page.evaluate(() => ongletActif) !== "chiffres") await O.aller(page, "chiffres");
    t.egal(await page.locator(".chf-sans-devis .chf-sd").count(), 1, "la demande chiffrée quitte la liste");
    await page.locator('.chf-sans-devis [data-act="chf-trier"]').click(); await page.waitForTimeout(200);
    t.egal(await page.evaluate(() => [ongletActif, filtreDemandes]), ["demandes", "a_trier"], "« Trier » ouvre la boîte des demandes, filtre « À trier »");

    t.etape("par client, par trajet, par mois ; export");
    await O.aller(page, "chiffres");
    const lignes = () => page.evaluate(() => [...document.querySelectorAll(".chf-table tbody tr")].map((r) => r.innerText.replace(/\s*\n\s*/g, " / ").replace(/[\u00a0\u202f]/g, " ")));
    const clients = await lignes();
    t.verif(clients.some((l) => /^Primeurs du Souss/.test(l)) && clients.some((l) => /^Roussillon Emballages/.test(l)) && clients.some((l) => /^Client non reconnu/.test(l)), "une ligne par client, plus « Client non reconnu »");
    await page.locator('[data-act="chf-vue"][data-id="corridors"]').click(); await page.waitForTimeout(150);
    t.verif(await page.locator('.chf-table th:has-text("Coût réel / devis")').count() === 1, "par trajet : colonne « Coût réel / devis »");
    const lyon = (await lignes()).find((l) => /^Agadir → Lyon/.test(l)) || "";
    t.verif(/[+-]?\d+(,\d)? % \/ 1 voyage/.test(lyon), `Agadir → Lyon : écart du coût réel sur le devis (${lyon})`);
    await page.locator('[data-act="chf-vue"][data-id="mois"]').click(); await page.waitForTimeout(150);
    t.verif((await lignes()).some((l) => /^Novembre 2026/i.test(l)), "par mois : novembre 2026");
    await page.locator('[data-act="chf-periode"][data-id="12m"]').click(); await page.waitForTimeout(150);
    t.egal(await page.evaluate(() => document.querySelector('[data-act="chf-periode"][aria-pressed="true"]')?.dataset.id), "12m", "période : 12 mois");
    const dl = await O.telecharger(page, () => page.locator('#actions [data-act="chf-export"]').click());
    const csv = dl ? dl.octets.toString("utf8").replace(/"/g, "") : "";
    t.verif(dl && /^chiffres-commerciaux-2026-11-17\.csv$/.test(dl.nom), `export : ${dl?.nom}`);
    t.verif(/type;nom;demandes;devis;gagnes/.test(csv) && /Total;Total;6;5;/.test(csv) && /Trajet;Agadir → Lyon/.test(csv) && /Mois;2026-11/.test(csv), `le fichier a le total, les clients, les trajets et les mois (${csv.split("\r\n")[1]})`);

    t.etape("coût prévu contre coût réel, sous-traitance");
    await O.aller(page, "commandes", "filtreCmd = 'toutes'");
    const o2 = await O.ligne(page, "CMD-2026-0080");
    t.verif(/coût réel 12,7 % sous le devis/.test(o2), `la commande livrée compare le coût réel au coût prévu au devis (${o2.match(/coût réel[^/]*/)?.[0]})`);
    t.verif(/30 000 MAD prévus au devis, 26 201 MAD relevés sur le voyage V-2026-0038/.test((await page.locator('#app tbody tr:has-text("CMD-2026-0080") [title*="prévus au devis"]').first().getAttribute("title") || "").replace(/[\u00a0\u202f]/g, " ")), "le détail en montants est dans l'info-bulle");

    t.etape("clavier : « / » et les actions rapides");
    await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("/"); await page.waitForTimeout(200);
    t.verif(await page.evaluate(() => document.querySelector("#palette")?.open && document.activeElement?.id === "pq"), "« / » ouvre la recherche, le curseur dans le champ");
    const vide = await page.evaluate(() => [...document.querySelectorAll("#pres > *")].map((x) => x.classList.contains("pres-groupe") ? `# ${x.textContent}` : x.querySelector("strong").textContent));
    t.egal(vide.slice(0, 6), ["# Actions rapides", "Nouvelle commande", "Coller un message", "Chiffres commerciaux", "Export pour le comptable", "# Pages"], "sans rien taper : les actions rapides d'abord, puis les pages");
    await page.keyboard.press("Enter"); await page.waitForTimeout(300);
    t.egal([await page.evaluate(() => ongletActif), await O.titreFenetre(page)], ["commandes", "Nouvelle commande"], "Entrée : la fiche d'une nouvelle commande s'ouvre");
    t.verif(await page.locator('#modale [name="sousTraitance"]').count() === 1, "la commande a un poste « Sous-traitance / affrètement »");
    await page.selectOption('#modale [name="clientId"]', "k1");
    await page.fill('#modale [name="marchandise"]', "Melons"); await page.fill('#modale [name="origine"]', "Agadir"); await page.fill('#modale [name="destination"]', "Perpignan");
    await page.fill('#modale [name="dateChargement"]', "2026-11-20"); await page.fill('#modale [name="prix"]', "2000"); await page.selectOption('#modale [name="devise"]', "EUR");
    await page.fill('#modale [name="sousTraitance"]', "15000");
    await page.keyboard.press("/");
    t.egal(await page.inputValue('#modale [name="sousTraitance"]'), "15000", "« / » dans un champ s'écrit normalement (la recherche ne s'ouvre pas)");
    t.verif(!(await page.evaluate(() => document.querySelector("#palette").open)), "pas de recherche ouverte pendant la saisie");
    await O.valider(page);
    const melons = await page.evaluate(() => { const c = S.commandes.find((x) => x.marchandise === "Melons"); return c && { st: c.sousTraitance, cout: coutCommande(c), marge: margeCommande(c) }; });
    t.verif(melons?.st === 15000 && melons.cout >= 15000, `sous-traitance comptée dans le coût de la commande (${melons?.cout} MAD)`);
    await page.keyboard.press("Control+k"); await page.waitForTimeout(200);
    await page.fill("#pq", "comptable"); await page.waitForTimeout(100);
    t.verif(/Export pour le comptable/.test(await page.locator("#pres .pres.sel").innerText()), "« comptable » trouve l'action « Export pour le comptable »");
    await page.keyboard.press("Enter"); await page.waitForTimeout(300);
    t.egal([await page.evaluate(() => ongletActif), await page.locator("#carte-comptable").count()], ["parametres", 1], "elle ouvre Réglages → Données, à la carte de l'export");
    t.egal(erreurs, [], "aucune erreur dans la page");

    t.etape("profil sans les prix");
    const ex = await t.ouvrir({ appareil: "bureau", donnees: etat(), stockage: { "logistique-role": JSON.stringify({ role: "exploitation" }) } });
    await O.aller(ex.page, "commandes");
    t.verif(!(await ex.page.evaluate(() => [...document.querySelectorAll(".sous-onglets [data-tab]")].some((b) => b.dataset.tab === "chiffres"))), "pas d'onglet « Chiffres » pour l'exploitation");
    await ex.page.evaluate(() => afficher("chiffres")); await ex.page.waitForTimeout(150);
    t.egal(await ex.page.evaluate(() => ongletActif), "tableau", "l'adresse #chiffres ramène à l'accueil");
    await ex.page.evaluate(() => document.activeElement?.blur()); await ex.page.keyboard.press("/"); await ex.page.waitForTimeout(200);
    const actionsEx = await ex.page.evaluate(() => [...document.querySelectorAll("#pres .pres.action strong")].map((x) => x.textContent));
    t.verif(!actionsEx.includes("Chiffres commerciaux") && !actionsEx.includes("Export pour le comptable"), `ni chiffres ni export du comptable dans les actions rapides (${actionsEx.join(", ")})`);

    t.etape("téléphone");
    const tel = await t.ouvrir({ appareil: "telephone", donnees: etat(), page: "chiffres" });
    t.egal(await tel.page.evaluate(() => ongletActif), "chiffres", "la page s'ouvre sur téléphone");
    t.verif(!(await O.deborde(tel.page)), "rien ne déborde de l'écran (412 px)");
    const larg = await tel.page.evaluate(() => { const k = [...document.querySelectorAll(".chf-kpis .kpi")].map((x) => Math.round(x.getBoundingClientRect().width)); return { k, table: document.querySelector(".chf-table")?.closest(".table-wrap")?.scrollWidth > 0 }; });
    t.verif(larg.k.length === 6 && larg.k.every((w) => w > 120), `six cases lisibles (${larg.k.join(", ")} px)`);
    t.egal(tel.erreurs, [], "aucune erreur sur téléphone");
  },
};
