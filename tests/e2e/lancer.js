// Essais de bout en bout : de vrais parcours dans un vrai navigateur (Chromium), sur téléphone et sur bureau,
// avec un relais local branché sur de faux services (IMAP, SMTP, openrouteservice) — rien ne sort de la machine.
//   npm run e2e                                 tous les parcours (l'application est servie par l'essai lui-même)
//   node tests/e2e/lancer.js --parcours facture,chauffeur   seulement les parcours dont le nom contient ces mots
//   node tests/e2e/lancer.js --url https://eagleyecorp.github.io/logistique/   contre la version publiée (parcours sans relais seulement)
//   options : --visible (fenêtre du navigateur affichée), --lent 200 (pause en ms entre les gestes), --liste
// Il faut Playwright et son Chromium : « npm i --no-save playwright » puis « npx playwright install chromium » (déjà là sur la machine de développement).
// En cas d'échec, une image de l'écran est rangée dans tests/e2e/echecs/ (non versionné).
"use strict";
const fs = require("fs");
const path = require("path");

const arg = (nom, defaut) => { const i = process.argv.indexOf(nom); return i > 0 ? process.argv[i + 1] : defaut; };
let chromium;
try { ({ chromium } = require("playwright")); }
catch { console.error("Playwright est introuvable. Installez-le pour les essais (l'application n'en dépend pas) :\n  npm i --no-save playwright && npx playwright install chromium"); process.exit(2); }
const O = require("./outils.js");
const { serveurStatique } = require("../faux-services.js");

const DOSSIER = path.join(__dirname, "parcours"), ECHECS = path.join(__dirname, "echecs");
const RACINE = path.join(__dirname, "..", "..");
const DUREE_MAX = 120000; // un parcours bloqué ne bloque pas les autres

function listerParcours() {
  const filtre = (arg("--parcours", "") || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return fs.readdirSync(DOSSIER).filter((f) => /^\d+-.+\.js$/.test(f)).sort()
    .filter((f) => !filtre.length || filtre.some((m) => f.toLowerCase().includes(m)))
    .map((f) => ({ fichier: f, ...require(path.join(DOSSIER, f)) }));
}

(async () => {
  const parcours = listerParcours();
  if (process.argv.includes("--liste")) { for (const p of parcours) console.log(`${p.fichier.padEnd(34)} ${p.titre}${p.relais ? " (relais)" : ""}`); return; }
  if (!parcours.length) { console.error("Aucun parcours ne correspond."); process.exit(2); }
  const externe = arg("--url", "");
  const statique = externe ? null : await serveurStatique(RACINE);
  const URL_APP = externe || statique.url;
  const navigateur = await chromium.launch({ headless: !process.argv.includes("--visible"), slowMo: Number(arg("--lent", 0)) || 0 });
  fs.rmSync(ECHECS, { recursive: true, force: true });
  const debut = Date.now(); let reussies = 0, echecs = 0; const bilan = [];
  console.log(`Essais de bout en bout · ${URL_APP} · ${parcours.length} parcours\n`);

  for (const p of parcours) {
    if (p.relais && externe) { console.log(`○ ${p.titre} — ignoré (relais local et version publiée ne se parlent pas)\n`); bilan.push([p.titre, "ignoré"]); continue; }
    console.log(`▶ ${p.titre}`);
    const t0 = Date.now(), aFermer = [], pages = []; let ok = 0, ko = 0, numero = 0;
    const t = {
      url: URL_APP, O,
      etape: (titre) => console.log(`  · ${titre}`),
      verif(condition, message) { if (condition) { ok++; console.log(`    ✓ ${message}`); } else { ko++; console.log(`    ✗ ${message}`); capturer(`verif-${++numero}`); } return !!condition; },
      egal(obtenu, attendu, message) { const v = JSON.stringify(obtenu) === JSON.stringify(attendu); return this.verif(v, v ? message : `${message} — obtenu ${JSON.stringify(obtenu)}, attendu ${JSON.stringify(attendu)}`); },
      async ouvrir(options = {}) { const r = await O.ouvrirApp(navigateur, URL_APP, options); aFermer.push(async () => { if (r.erreurs.length) t.verif(false, `aucune erreur dans la page (${O.NOMS_APPAREILS[r.appareil]}) : ${r.erreurs.slice(0, 3).join(" | ")}`); await r.contexte.close(); }); pages.push(r.page); return r; },
      async relais(options = {}) { const r = await O.demarrerRelais(options); aFermer.push(() => r.fermer()); return r; },
      // Le téléphone de quelqu'un d'autre (client, transitaire) : un navigateur vierge, sans l'application, qui ouvre une adresse.
      async exterieur(adresse, { appareil = "telephone", langue = "fr-FR" } = {}) {
        const contexte = await navigateur.newContext({ ...O.APPAREILS[appareil], locale: langue, timezoneId: "Europe/Madrid", reducedMotion: "reduce" }), page = await contexte.newPage(), erreurs = [];
        page.setDefaultTimeout(10000); page.on("pageerror", (e) => erreurs.push(e.message));
        await contexte.route((u) => !["127.0.0.1", "localhost"].includes(u.hostname) && !u.protocol.startsWith("data") && !u.protocol.startsWith("blob"), (r) => r.abort());
        aFermer.push(async () => { if (erreurs.length) t.verif(false, `aucune erreur dans la page externe : ${erreurs.slice(0, 3).join(" | ")}`); await contexte.close(); });
        pages.push(page); await page.goto(adresse); return page;
      },
      plusTard: (fn) => aFermer.push(fn),
      suivre: (page) => pages.push(page),   // page ouverte hors de t.ouvrir : image prise si le parcours échoue
    };
    async function capturer(nom) {
      const page = pages[pages.length - 1]; if (!page || page.isClosed()) return;
      try { fs.mkdirSync(ECHECS, { recursive: true }); await page.screenshot({ path: path.join(ECHECS, `${p.fichier.replace(/\.js$/, "")}-${nom}.png`), fullPage: false }); } catch { /* page fermée */ }
    }
    let minuterie;
    try {
      await Promise.race([p.executer(t), new Promise((_, ko_) => { minuterie = setTimeout(() => ko_(new Error(`parcours trop long (plus de ${DUREE_MAX / 1000} s)`)), DUREE_MAX); })]);
    } catch (e) {
      ko++; const lignes = String(e.message || e).split("\n");
      console.log(`    ✗ le parcours s'est arrêté : ${lignes[0]}`);
      // journal de Playwright : pourquoi le clic n'a pas pu se faire (élément caché, recouvert, instable…)
      for (const l of lignes.slice(1).filter((x) => /intercepts|not visible|not stable|not enabled|outside|waiting for|retrying/.test(x)).slice(-6)) console.log(`      ${l.trim()}`);
      const pile = String(e.stack || "").split("\n").find((l) => l.includes(`parcours${path.sep}`)); if (pile) console.log(`      ${pile.trim()}`);
      await capturer("arret");
    } finally { clearTimeout(minuterie); }
    for (const f of aFermer.reverse()) { try { await f(); } catch (e) { console.log(`    (fermeture : ${e.message})`); } }
    reussies += ok; echecs += ko;
    console.log(`  ${ko ? "✗" : "✓"} ${ok} vérification(s) réussie(s)${ko ? `, ${ko} échec(s)` : ""} · ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
    bilan.push([p.titre, ko ? `${ko} échec(s)` : "ok"]);
  }
  await navigateur.close(); if (statique) await statique.fermer();
  console.log("Bilan");
  for (const [titre, etat] of bilan) console.log(`  ${etat === "ok" ? "✓" : etat === "ignoré" ? "○" : "✗"} ${titre}${etat === "ok" ? "" : ` — ${etat}`}`);
  console.log(`\n${reussies} vérification(s) réussie(s), ${echecs} échec(s) · ${((Date.now() - debut) / 1000).toFixed(0)} s${echecs ? ` · images des échecs dans ${path.relative(process.cwd(), ECHECS)}/` : ""}`);
  process.exitCode = echecs ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
