// Outils partagés des parcours de bout en bout : ouvrir l'application dans un vrai navigateur (téléphone ou bureau, clair ou sombre,
// heure figée, données de démonstration), démarrer un relais local branché sur de faux services, et quelques gestes communs.
"use strict";
const path = require("path");
const { devices } = require("playwright");
const { creer } = require("../../serveur/relais.js");
const { fauxSmtp, fauxImap, fauxOrs } = require("../faux-services.js");
const donneesDemo = require("../donnees-captures.js");

const MAINTENANT = Date.parse("2026-11-17T09:00:00Z"); // un mardi matin, comme les captures de référence
const APPAREILS = {
  telephone: { ...devices["Pixel 7"] }, // 412 px de large, doigt (pointer: coarse)
  bureau: { viewport: { width: 1280, height: 900 } },
};
const NOMS_APPAREILS = { telephone: "téléphone", bureau: "bureau" };

/** Données de démonstration (voyage en cours, prévu, terminé et facturé) relatives à `maintenant`. */
const donnees = (maintenant = MAINTENANT) => donneesDemo(maintenant);

/**
 * Ouvre l'application. Options :
 *   appareil "telephone" | "bureau" ; theme "clair" | "sombre" ; maintenant (ms) ou "reel" (heure de la machine, pour parler au relais) ;
 *   donnees : état à charger (par défaut la démonstration ; null pour garder l'application vierge) ;
 *   stockage : { clé: valeur } posé dans localStorage avant le chargement ; relais : relais local (t.relais()) à brancher ;
 *   serviceWorker : true pour laisser le cache hors ligne s'installer ; page : page à afficher après le chargement ;
 *   position : [lat, lon] donnée par le GPS de l'appareil (autorisation accordée).
 */
async function ouvrirApp(navigateur, urlApp, o = {}) {
  const appareil = o.appareil || "bureau", maintenant = o.maintenant === "reel" ? null : o.maintenant ?? MAINTENANT;
  const contexte = await navigateur.newContext({ ...APPAREILS[appareil], locale: "fr-FR", timezoneId: "Africa/Casablanca", colorScheme: o.theme === "sombre" ? "dark" : "light",
    reducedMotion: "reduce", serviceWorkers: o.serviceWorker ? "allow" : "block", acceptDownloads: true });
  if (o.position) { await contexte.grantPermissions(["geolocation"]); await contexte.setGeolocation({ latitude: o.position[0], longitude: o.position[1], accuracy: 15 }); }
  const page = await contexte.newPage(), erreurs = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("dialog", (d) => d.accept().catch(() => {})); // confirm() natif éventuel : accepté
  if (maintenant !== null) await page.clock.setFixedTime(maintenant);
  // Rien ne sort vers Internet (tuiles de carte, taux du jour, polices) : seulement l'application, le relais local et les faux services.
  const permis = [new URL(urlApp).origin, ...(o.relais ? [new URL(o.relais.base).origin] : []), ...(o.origines || [])];
  await contexte.route((u) => !permis.includes(u.origin) && !u.protocol.startsWith("data") && !u.protocol.startsWith("blob"), (r) => r.abort());
  const stockage = { ...(o.stockage || {}) };
  if (o.relais) stockage["logistique-direct"] = JSON.stringify({ mode: "relais", url: o.relais.base, jeton: o.relais.jetonLecture });
  if (Object.keys(stockage).length) await contexte.addInitScript((s) => { if (!sessionStorage.getItem("e2e-pose")) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.setItem("e2e-pose", "1"); } }, stockage);
  await page.goto(urlApp);
  await attendreApp(page);
  const etat = o.donnees === undefined ? donnees(maintenant ?? Date.now()) : o.donnees;
  await page.evaluate(([e, vue]) => {
    document.getElementById("assistant")?.open && document.getElementById("assistant").close();
    if (e) { Object.assign(S, e, { params: { ...S.params, ...(e.params || {}) } }); sauver(); }
    afficher(vue || (typeof modeChauffeurActif === "function" && modeChauffeurActif() ? "chauffeur" : "tableau")); scrollTo(0, 0);
  }, [etat, o.page || ""]);
  await page.waitForTimeout(150);
  return { page, contexte, erreurs, appareil };
}

/** L'application est chargée : état, pages et rendu prêts. */
const attendreApp = (page) => page.waitForFunction(() => typeof S !== "undefined" && S.meta && typeof afficher === "function" && typeof VUES !== "undefined" && !!document.querySelector("#app"), null, { timeout: 30000 });

/** Affiche une page de l'application (comme un clic dans le menu). */
async function aller(page, vue, avant = null) {
  await page.evaluate(([v, a]) => { if (a) (0, eval)(a); afficher(v); scrollTo(0, 0); }, [vue, avant]);
  await page.waitForTimeout(120);
}
/** Action « ajouter » de la page : bouton « + » flottant sur téléphone, bouton de l'en-tête sur bureau. */
async function ajouter(page) {
  const fab = page.locator("#fab:visible");
  if (await fab.count()) await fab.click(); else await page.locator('#actions [data-act="ajouter"]:visible').first().click();
  await page.waitForTimeout(200);
}
/** Valide la fenêtre ouverte (bouton principal du pied). */
async function valider(page) { await page.locator('#modale[open] footer button[value="ok"]').click(); await page.waitForTimeout(200); }
/** Répond « Annuler » (ou « Plus tard ») à la fenêtre ouverte. */
async function annuler(page) { await page.locator('#modale[open] footer button[value="annuler"]').click(); await page.waitForTimeout(200); }
/** Ferme la fenêtre ouverte s'il y en a une. */
async function fermer(page) { await page.evaluate(() => { const m = document.querySelector("#modale[open]"); if (m) m.close(); }); await page.waitForTimeout(120); }
const fenetreOuverte = (page) => page.evaluate(() => !!document.querySelector("#modale[open]"));
const titreFenetre = (page) => page.evaluate(() => document.querySelector("#modale[open] h2")?.textContent.trim() || "");
/** Vrai si la page défile de côté (rien ne doit dépasser l'écran). */
const deborde = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
/** Texte d'une ligne de tableau qui contient `texte` (lignes de cellules jointes par « / »). */
const ligne = (page, texte) => page.evaluate((x) => { const tr = [...document.querySelectorAll("#app tbody tr")].find((r) => r.textContent.includes(x)); return tr ? tr.innerText.replace(/\s*\n\s*/g, " / ").replace(/[\u00a0\u202f]/g, " ") : ""; }, texte);
/** Derniers messages (toasts) affichés. */
const messages = (page) => page.evaluate(() => [...document.querySelectorAll("#toasts .toast")].map((t) => t.textContent.trim()));
/** Attend qu'une condition évaluée dans la page devienne vraie (ou renvoie false après `ms`). */
const attendre = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }).then(() => true, () => false);
/** Contenu d'un téléchargement déclenché par `geste` : { nom, octets } ou null. */
async function telecharger(page, geste) {
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 8000 }).catch(() => null), geste()]);
  if (!dl) return null;
  const fs = require("fs"); const chemin = await dl.path();
  return { nom: dl.suggestedFilename(), octets: fs.readFileSync(chemin) };
}

/** Rapport de contraste WCAG entre deux couleurs CSS « rgb(…) ». */
function contraste(a, b) {
  const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * Relais local (le même code que serveur/relais.js) branché sur de faux services :
 *   imap: [messages] → boîte relevée ; smtp: true → faux serveur d'envoi ; ors: true → faux openrouteservice ; canaux, options : passés tels quels.
 * Renvoie { base, jetonLecture, jetonEcriture, relais, smtp, imap, ors, appel(chemin, { jeton, methode, corps }), fermer() }.
 */
async function demarrerRelais(o = {}) {
  const jetonLecture = "lecture-e2e", jetonEcriture = "ecriture-e2e";
  const smtp = o.smtp || o.imap ? await fauxSmtp(typeof o.smtp === "object" ? o.smtp : {}) : null;
  const imap = o.imap ? await fauxImap({ messages: o.imap }) : null;
  const ors = o.ors ? await fauxOrs(typeof o.ors === "object" ? o.ors : {}) : null;
  const dossier = o.dossier || null;
  const relais = creer({ jetonEcriture, jetonLecture, dossier, racine: path.join(__dirname, "..", ".."), limiteParMinute: 100000,
    smtp: smtp ? { hote: "127.0.0.1", port: smtp.port, securite: "aucune", de: "exploitation@atlas-fret.ma" } : null,
    imap: imap ? { hote: "127.0.0.1", port: imap.port, securite: "aucune", utilisateur: "contact@atlas-fret.ma", motDePasse: "app-pass", dossier: "INBOX" } : null,
    itineraire: ors ? { url: ors.url, quotaJour: 50 } : {},
    canaux: o.canaux || {}, ntfyHotes: ["127.0.0.1"], http_: o.http_ || ((...a) => fetch(...a)), ...(o.options || {}) });
  await new Promise((ok) => relais.serveur.listen(0, "127.0.0.1", ok));
  const sockets = new Set(); relais.serveur.on("connection", (c) => { sockets.add(c); c.on("close", () => sockets.delete(c)); });
  const base = `http://127.0.0.1:${relais.serveur.address().port}`;
  const appel = async (chemin, { jeton = jetonLecture, methode = "GET", corps } = {}) => {
    const r = await fetch(base + chemin, { method: methode, headers: { ...(jeton ? { authorization: `Bearer ${jeton}` } : {}), "content-type": "application/json" }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const texte = await r.text(); let json = null; try { json = JSON.parse(texte); } catch { /* pas du JSON */ }
    return { code: r.status, json, texte };
  };
  const fermer = async () => { for (const s of sockets) s.destroy(); await new Promise((ok) => relais.serveur.close(() => ok())); await Promise.all([smtp?.fermer(), imap?.fermer(), ors?.fermer()]); };
  return { base, jetonLecture, jetonEcriture, relais, smtp, imap, ors, appel, fermer };
}

/** Lit un e-mail reçu par le faux SMTP : { entetes, sujet, texte, pieces: [{ nom, type, octets }] } (multipart imbriqués, base64 / quoted-printable). */
function lireCourriel(brut) {
  const motEnClair = (v) => String(v || "").replace(/=\?UTF-8\?B\?([^?]*)\?=/gi, (_, b) => Buffer.from(b, "base64").toString("utf8")).replace(/=\?UTF-8\?Q\?([^?]*)\?=/gi, (_, q) => Buffer.from(q.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (__, h) => String.fromCharCode(parseInt(h, 16))), "latin1").toString("utf8"));
  const decouper = (partie) => {
    const i = partie.indexOf("\r\n\r\n"), tete = i < 0 ? partie : partie.slice(0, i), corps = i < 0 ? "" : partie.slice(i + 4), entetes = {};
    for (const l of tete.replace(/\r\n[ \t]+/g, " ").split("\r\n")) { const k = l.indexOf(":"); if (k > 0) entetes[l.slice(0, k).trim().toLowerCase()] = l.slice(k + 1).trim(); }
    return { entetes, corps };
  };
  const decoder = (corps, enc) => (/base64/i.test(enc || "") ? Buffer.from(corps.replace(/[^A-Za-z0-9+/=]/g, ""), "base64") : /quoted/i.test(enc || "") ? Buffer.from(corps.replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), "latin1") : Buffer.from(corps, "utf8"));
  const r = { entetes: {}, sujet: "", texte: "", pieces: [] };
  const parcourir = (partie, racine) => {
    const { entetes, corps } = decouper(partie); if (racine) { r.entetes = entetes; r.sujet = motEnClair(entetes.subject); }
    const type = entetes["content-type"] || "text/plain", frontiere = (type.match(/boundary="?([^";]+)"?/i) || [])[1];
    if (/^multipart\//i.test(type) && frontiere) { for (const p of corps.split(`--${frontiere}`).slice(1)) { if (p.startsWith("--")) break; parcourir(p.replace(/^\r\n/, ""), false); } return; }
    const nom = motEnClair(((entetes["content-disposition"] || "").match(/filename="?([^";]+)"?/i) || (type.match(/name="?([^";]+)"?/i)) || [])[1] || "");
    const octets = decoder(corps, entetes["content-transfer-encoding"]);
    if (nom || /attachment/i.test(entetes["content-disposition"] || "")) r.pieces.push({ nom, type: type.split(";")[0].trim(), octets });
    else if (/^text\/plain/i.test(type)) r.texte += octets.toString("utf8");
  };
  parcourir(String(brut), true);
  return r;
}

/** Un e-mail brut (lignes en CRLF) avec des pièces jointes facultatives { nom, type, contenu (Buffer) }. */
function courriel({ de, a = "contact@atlas-fret.ma", sujet, texte, date = new Date(), id = `${Date.now()}.${Math.random().toString(36).slice(2)}@client.example`, pieces = [], entetes = "" }) {
  const b64 = (s) => `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`;
  const corpsTexte = Buffer.from(texte, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n");
  const tete = `From: ${de}\r\nTo: ${a}\r\nSubject: ${b64(sujet)}\r\nDate: ${date.toUTCString().replace("GMT", "+0000")}\r\nMessage-ID: <${id}>\r\nMIME-Version: 1.0\r\n${entetes}`;
  if (!pieces.length) return `${tete}Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${corpsTexte}\r\n`;
  const f = "----frontiere-e2e";
  return `${tete}Content-Type: multipart/mixed; boundary="${f}"\r\n\r\n--${f}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${corpsTexte}\r\n` +
    pieces.map((p) => `--${f}\r\nContent-Type: ${p.type}; name="${p.nom}"\r\nContent-Disposition: attachment; filename="${p.nom}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${p.contenu.toString("base64").replace(/.{76}/g, "$&\r\n")}\r\n`).join("") + `--${f}--\r\n`;
}
/** Un petit PDF valide (une page, un texte). */
function petitPdf(texte = "Document") {
  const flux = `BT /F1 18 Tf 72 720 Td (${texte.replace(/[()\\]/g, "")}) Tj ET`;
  const objets = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", `<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let s = "%PDF-1.4\n"; const pos = [];
  objets.forEach((o, i) => { pos.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = s.length; s += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(s, "latin1");
}

module.exports = { MAINTENANT, APPAREILS, NOMS_APPAREILS, donnees, ouvrirApp, attendreApp, aller, ajouter, valider, annuler, fermer, fenetreOuverte, titreFenetre, deborde, ligne, messages, attendre, telecharger, contraste, demarrerRelais, courriel, lireCourriel, petitPdf };
