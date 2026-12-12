// Hors ligne et mises à jour, sur le site tel qu'il est publié (mêmes fichiers et mêmes empreintes que la publication GitHub Pages) :
// la première visite précharge toute l'application ; sans réseau, elle s'ouvre, garde ce qu'on saisit et le retrouve après rechargement ;
// une nouvelle version publiée est proposée (jamais imposée en cours d'usage) et seuls les fichiers modifiés sont téléchargés.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { serveurStatique } = require("../../faux-services.js");

const RACINE = path.join(__dirname, "..", "..", "..");
/** Construit le site comme la publication : fichiers de l'application, vendor/, puis version et empreintes posées dans sw.js. */
function construireSite(dossier, version, retouche = null) {
  fs.rmSync(dossier, { recursive: true, force: true }); fs.mkdirSync(dossier, { recursive: true });
  for (const f of fs.readdirSync(RACINE)) if (/\.(html|css|js|webmanifest|svg|png)$/.test(f) && fs.statSync(path.join(RACINE, f)).isFile()) fs.copyFileSync(path.join(RACINE, f), path.join(dossier, f));
  fs.cpSync(path.join(RACINE, "vendor"), path.join(dossier, "vendor"), { recursive: true });
  if (retouche) retouche(dossier);
  execFileSync(process.execPath, [path.join(RACINE, "serveur", "empreintes.js"), dossier, version], { stdio: "ignore" });
}

module.exports = {
  titre: "Hors ligne et mise à jour de l'application",
  async executer(t) {
    const { O } = t;
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "lf-site-")), journal = [];
    t.plusTard(() => fs.rmSync(dossier, { recursive: true, force: true }));
    construireSite(dossier, "e2e-v1");
    const site = await serveurStatique(dossier, { journal }); t.plusTard(() => site.fermer());
    const { page, contexte, erreurs } = await O.ouvrirApp(await contexte0(t), site.url, { appareil: "telephone", serviceWorker: true });
    t.plusTard(async () => { t.verif(!erreurs.length, `aucune erreur dans la page${erreurs.length ? ` : ${erreurs.slice(0, 3).join(" | ")}` : ""}`); await contexte.close(); });
    t.suivre(page);

    t.etape("première visite : préchargement");
    const pret = await page.evaluate(async () => { const r = await Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(() => ok(null), 15000))]); return !!r?.active; });
    t.verif(pret, "le service hors ligne est installé");
    const cache = await page.evaluate(async () => { const k = (await caches.keys()).find((x) => x.startsWith("logistique-")); return k ? { nom: k, n: (await (await caches.open(k)).keys()).length } : null; });
    t.verif(cache?.nom === "logistique-e2e-v1" && cache.n > 100, `toute l'application est gardée sur l'appareil (${cache?.n} fichiers, version ${cache?.nom})`);
    await page.reload(); await O.attendreApp(page);
    t.verif(await page.evaluate(() => !!navigator.serviceWorker.controller), "au rechargement, l'application est servie par la copie hors ligne");

    t.etape("sans réseau");
    await contexte.setOffline(true);
    await page.reload(); await O.attendreApp(page); await page.waitForTimeout(300);
    t.verif(await page.evaluate(() => !navigator.onLine && S.voyages.some((v) => v.ref === "V-2026-0041")), "sans réseau : l'application s'ouvre avec toutes ses données");
    await page.evaluate(() => { document.getElementById("assistant")?.open && document.getElementById("assistant").close(); afficher("clients"); });
    await O.ajouter(page);
    await page.fill('#modale [name="nom"]', "Client saisi hors ligne"); await O.valider(page);
    t.verif(await page.evaluate(() => S.clients.some((c) => c.nom === "Client saisi hors ligne")), "un client ajouté sans réseau est enregistré");
    await page.reload(); await O.attendreApp(page);
    t.verif(await page.evaluate(() => S.clients.some((c) => c.nom === "Client saisi hors ligne")), "il est toujours là après rechargement hors ligne");
    t.verif(await page.evaluate(() => !document.getElementById("hors-ligne").hidden), "le bandeau « Mode hors ligne » est affiché");
    const pages = [], larges = [];
    for (const v of ["tableau", "clients", "voyages", "factures", "direction"]) {
      const r = await page.evaluate((x) => { afficher(x); return { ok: document.getElementById("app").children.length > 0 && !!document.getElementById("titre").textContent, large: Math.max(innerWidth, document.documentElement.scrollWidth) }; }, v);
      pages.push(r.ok); if (r.large > 412) larges.push(`${v} ${r.large} px`);
    }
    t.verif(pages.every(Boolean), "accueil, clients, voyages, factures et direction s'affichent hors ligne");
    // le téléphone fait 412 px : une page plus large oblige le navigateur à dézoomer (cas réel : le style du bandeau s'appliquait à toute la page)
    t.verif(!larges.length, `hors ligne, aucune page ne déborde de l'écran du téléphone${larges.length ? ` : ${larges.join(", ")}` : ""}`);
    await contexte.setOffline(false);

    t.etape("nouvelle version publiée");
    construireSite(dossier, "e2e-v2", (d) => fs.appendFileSync(path.join(d, "style.css"), "\n/* e2e : nouvelle version */\n"));
    journal.length = 0;
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    const banniere = await O.attendre(page, () => !!document.querySelector("#maj"), null, 15000);
    t.verif(banniere, "« Une nouvelle version est disponible » est proposé, sans recharger d'office");
    // sw.js et les trois scripts qu'il charge lui-même (data.js, noyau.js, stockage.js) sont relus par le navigateur à chaque vérification
    const telecharges = [...new Set(journal.filter((c) => !/^\/(sw|data|noyau|stockage)\.js$/.test(c)))];
    t.egal(telecharges, ["/style.css"], `seul le fichier modifié est téléchargé (style.css), les ${cache.n - 5} autres sont repris de la copie`);
    t.verif(await page.evaluate(() => S.clients.some((c) => c.nom === "Client saisi hors ligne")), "la saisie en cours n'est pas perdue en attendant");
    const recharge = page.waitForEvent("load", { timeout: 15000 }).catch(() => null);
    await page.locator("#maj .btn").click();
    await recharge; await O.attendreApp(page); await page.waitForTimeout(300);
    const apres = await page.evaluate(async () => (await caches.keys()).filter((x) => x.startsWith("logistique-")));
    t.egal(apres, ["logistique-e2e-v2"], "« Mettre à jour » : nouvelle version en place, l'ancienne copie effacée");
    t.verif(await page.evaluate(() => S.clients.some((c) => c.nom === "Client saisi hors ligne")), "les données sont intactes après la mise à jour");
  },
};
/** Le navigateur partagé n'est pas exposé aux parcours : on en ouvre un dédié (service worker et hors ligne demandent un contexte propre). */
async function contexte0(t) { const { chromium } = require("playwright"); const nav = await chromium.launch(); t.plusTard(() => nav.close()); return nav; }
