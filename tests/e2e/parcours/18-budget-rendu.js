// Budget de rendu avec un gros historique (trois ans d'activité : 1 200 voyages, 1 500 commandes, 1 100 factures), sur un téléphone moyen
// (processeur ralenti 4 fois) : ouverture de l'application et affichage des pages les plus lourdes sous leur budget.
const BUDGET_OUVERTURE = 6000, BUDGET_PAGE = 2000; // ms, processeur ralenti 4 fois (≈ 3 fois la mesure sur la machine de développement : une machine d'intégration plus lente passe, une régression se voit)
function historique(maintenant) {
  const j = (n) => new Date(maintenant - n * 864e5).toISOString().slice(0, 10);
  const villes = [["Agadir", "Perpignan", "France"], ["Agadir", "Lyon", "France"], ["Casablanca", "Madrid", "Espagne"], ["Tanger", "Milan", "Italie"], ["Agadir", "Rungis", "France"]];
  const clients = Array.from({ length: 40 }, (_, i) => ({ id: `k${i}`, nom: `Client ${i + 1} SARL`, email: `achats${i}@client${i}.example`, delai: 30 + (i % 3) * 15 }));
  const camions = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, immat: `${100 + i}-A-${i}`, marque: "Volvo FH", km: 200000 + i * 10000, essieux: 5, fixeMensuel: 9000 }));
  const chauffeurs = Array.from({ length: 14 }, (_, i) => ({ id: `h${i}`, nom: `Chauffeur ${i + 1}`, tel: `06600000${String(i).padStart(2, "0")}`, camionId: `c${i % 12}`, sejours: [] }));
  const commandes = [], voyages = [], factures = [], pleins = [];
  for (let i = 0; i < 1200; i++) {
    const [o, d, p] = villes[i % villes.length], age = Math.floor(i * 0.9) + 5, k = `k${i % 40}`;
    commandes.push({ id: `o${i}`, ref: `CMD-H-${i}`, clientId: k, marchandise: "Primeurs", origine: o, paysOrigine: "Maroc", destination: d, paysDest: p, dateChargement: j(age), prix: 3000 + (i % 7) * 100, devise: "EUR", statut: "livre", jalons: [], factureId: i < 1100 ? `f${i}` : undefined });
    if (i % 4 === 0) commandes.push({ id: `r${i}`, ref: `CMD-R-${i}`, clientId: k, marchandise: "Emballages", origine: d, paysOrigine: p, destination: o, paysDest: "Maroc", dateChargement: j(age - 3), prix: 1300, devise: "EUR", statut: "livre", jalons: [] });
    voyages.push({ id: `v${i}`, ref: `V-H-${i}`, statut: "termine", clientId: k, commandeId: `o${i}`, ...(i % 4 === 0 ? { commandeRetourId: `r${i}` } : {}), origine: o, destination: d, dateDepart: j(age), dateRetourPrevue: j(age - 8), chauffeurId: `h${i % 14}`, camionId: `c${i % 12}`, prix: 3000 + (i % 7) * 100, devise: "EUR", kmAller: 2100, kmRetourVide: 2100, carburantMad: 15000, fraisRouteMad: 3500, peagesMad: 1100,
      lignesCout: [{ id: `l${i}`, type: "carburant", montant: 9000, devise: "MAD", date: j(age) }], jalons: [{ type: "depart", date: `${j(age)}T06:00:00Z` }, { type: "livre", date: `${j(age - 3)}T10:00:00Z` }, { type: "retour", date: `${j(age - 8)}T18:00:00Z` }],
      traversees: [{ sens: "aller", ligne: "tmed-alg", armateur: "DFDS", fret: 320, statut: "effectuee" }, { sens: "retour", ligne: "alg-tmed", armateur: "DFDS", fret: 300, statut: "effectuee" }], ...(i < 1100 ? { factureId: `f${i}` } : {}) });
    if (i < 1100) factures.push({ id: `f${i}`, numero: `FAC-H-${String(i).padStart(4, "0")}`, clientId: k, commandeIds: [`o${i}`], voyageIds: [`v${i}`], date: j(age - 4), echeance: j(age - 4 - 45), devise: "EUR", tva: 0, statut: i > 60 ? "payee" : "emise", datePaiement: i > 60 ? j(age - 40) : undefined, lignes: [{ designation: `Transport ${o} → ${d}`, montant: 3000 + (i % 7) * 100 }] });
    if (i % 2 === 0) pleins.push({ id: `p${i}`, date: j(age), camionId: `c${i % 12}`, km: 200000 + i * 900, litres: 400, prix: 12.5, plein: true });
  }
  return { meta: { version: 8, onboarde: true }, params: { tauxEUR: 10.9 }, entreprise: { nom: "Atlas Fret" }, clients, camions, chauffeurs, commandes, voyages, factures, pleins };
}
module.exports = {
  titre: "Budget de rendu : gros historique sur un téléphone moyen",
  async executer(t) {
    const { O } = t;
    const etat = historique(O.MAINTENANT);
    const { page, contexte } = await t.ouvrir({ appareil: "telephone", donnees: etat });
    const cdp = await contexte.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    t.etape(`${etat.voyages.length} voyages, ${etat.commandes.length} commandes, ${etat.factures.length} factures · processeur ralenti 4 fois`);
    const t0 = Date.now();
    await page.reload(); await O.attendreApp(page);
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const ouverture = Date.now() - t0;
    t.verif(await page.evaluate(() => S.voyages.length) === etat.voyages.length, "tout l'historique est rechargé");
    t.verif(ouverture < BUDGET_OUVERTURE, `ouverture de l'application en ${ouverture} ms (budget ${BUDGET_OUVERTURE} ms)`);
    for (const v of ["tableau", "voyages", "factures", "commandes", "direction", "rentabilite", "planning", "operations"]) {
      const ms = await page.evaluate((x) => { const a = performance.now(); afficher(x); return Math.round(performance.now() - a); }, v);
      t.verif(ms < BUDGET_PAGE, `${v} affichée en ${ms} ms (budget ${BUDGET_PAGE} ms)`);
    }
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  },
};
