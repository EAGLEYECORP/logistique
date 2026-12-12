// Faux services locaux pour les essais (aucune dépendance, rien ne sort de la machine) :
//   fauxSmtp     — serveur SMTP qui garde le dialogue et chaque message reçu ;
//   fauxImap     — boîte IMAP en lecture seule (EXAMINE, UID SEARCH, UID FETCH BODY.PEEK) ; on peut y ajouter des messages en cours d'essai ;
//   fauxOrs      — openrouteservice (POST /v2/directions/driving-hgv/geojson) qui renvoie un itinéraire fixe avec pays et péages ;
//   serveurStatique — sert l'application (fichiers du dépôt) comme GitHub Pages.
// Utilisés par tests/relais.test.js et par les essais de bout en bout (tests/e2e/).
"use strict";
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");

const ecouter = (serveur) => new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const fermeture = (serveur, sockets) => () => new Promise((ok) => { for (const s of sockets) s.destroy(); serveur.close(() => ok()); });
const suivreSockets = (serveur) => { const s = new Set(); serveur.on("connection", (c) => { s.add(c); c.on("close", () => s.delete(c)); }); return s; };

/** Faux serveur SMTP local : enregistre le dialogue (recu.commandes), le dernier message (recu.donnees) et tous les messages (recu.messages). */
async function fauxSmtp({ refuserRcpt = false } = {}) {
  let refus = refuserRcpt;
  const recu = { commandes: [], donnees: "", messages: [] };
  const serveur = net.createServer((c) => {
    let tampon = "", enDonnees = false, enveloppe = { de: "", a: [] }; c.write("220 faux.smtp ESMTP\r\n");
    c.on("data", (b) => {
      tampon += b.toString("utf8");
      if (enDonnees) {
        const i = tampon.indexOf("\r\n.\r\n"); if (i < 0) return;
        recu.donnees = tampon.slice(0, i); recu.messages.push({ ...enveloppe, donnees: recu.donnees }); enveloppe = { de: "", a: [] };
        tampon = tampon.slice(i + 5); enDonnees = false; c.write("250 2.0.0 accepte\r\n");
      }
      let i; while (!enDonnees && (i = tampon.indexOf("\r\n")) >= 0) {
        const l = tampon.slice(0, i); tampon = tampon.slice(i + 2); recu.commandes.push(l);
        if (/^EHLO/.test(l)) c.write("250-faux.smtp\r\n250-AUTH LOGIN\r\n250 8BITMIME\r\n"); else if (l === "AUTH LOGIN") c.write("334 VXNlcm5hbWU6\r\n");
        else if (recu.commandes[recu.commandes.length - 2] === "AUTH LOGIN") c.write("334 UGFzc3dvcmQ6\r\n"); else if (recu.commandes[recu.commandes.length - 3] === "AUTH LOGIN") c.write("235 ok\r\n");
        else if (/^MAIL FROM/.test(l)) { enveloppe.de = (l.match(/<([^>]*)>/) || [])[1] || ""; c.write("250 ok\r\n"); }
        else if (/^RCPT TO/.test(l)) { if (!refus) enveloppe.a.push((l.match(/<([^>]*)>/) || [])[1] || ""); c.write(refus ? "550 boite inconnue\r\n" : "250 ok\r\n"); }
        else if (l === "DATA") { c.write("354 allez-y\r\n"); enDonnees = true; } else if (l === "QUIT") { c.write("221 au revoir\r\n"); c.end(); }
        else if (l === "RSET" || l === "NOOP") c.write("250 ok\r\n");
      }
    });
    c.on("error", () => { /* client parti */ });
  });
  const sockets = suivreSockets(serveur); await ecouter(serveur);
  return { recu, port: serveur.address().port, refuser: (v = true) => { refus = v; }, fermer: fermeture(serveur, sockets) };
}

/** Faux serveur IMAP local : une boîte de messages { uid, brut } (tableau modifiable pendant l'essai) ; enregistre les commandes reçues. */
async function fauxImap({ messages = [], uidValidite = 7, motDePasse = "app-pass" } = {}) {
  const commandes = [];
  const serveur = net.createServer((c) => {
    let tampon = ""; c.write("* OK [CAPABILITY IMAP4rev1] faux.imap pret\r\n");
    c.on("data", (b) => {
      tampon += b.toString("latin1"); let i;
      while ((i = tampon.indexOf("\r\n")) >= 0) {
        const l = tampon.slice(0, i); tampon = tampon.slice(i + 2); commandes.push(l); const [tag, cmd, ...reste] = l.split(" ");
        if (cmd === "LOGIN") c.write(reste[1] === `"${motDePasse}"` ? `${tag} OK connecte\r\n` : `${tag} NO [AUTHENTICATIONFAILED] Invalid credentials\r\n`);
        else if (cmd === "EXAMINE") c.write(`* ${messages.length} EXISTS\r\n* OK [UIDVALIDITY ${uidValidite}] UIDs valid\r\n${tag} OK [READ-ONLY] EXAMINE fait\r\n`);
        else if (cmd === "UID" && reste[0] === "SEARCH") { const m = l.match(/UID (\d+):\*$/); const l2 = m ? messages.filter((x) => x.uid >= Number(m[1])) : messages; c.write(`* SEARCH ${(l2.length ? l2 : m && messages.length ? [messages[messages.length - 1]] : []).map((x) => x.uid).join(" ")}\r\n${tag} OK recherche\r\n`); }
        else if (cmd === "UID" && reste[0] === "FETCH") {
          const partiel = l.match(/BODY\.PEEK\[\]<0\.(\d+)>/); // lecture partielle (<0.N>) ou message entier
          for (const u of reste[1].split(",").map(Number)) { const m = messages.find((x) => x.uid === u); if (!m) continue; const tout = Buffer.from(m.brut, "latin1"), o = partiel ? tout.subarray(0, Number(partiel[1])) : tout; c.write(Buffer.concat([Buffer.from(`* ${u} FETCH (RFC822.SIZE ${tout.length} BODY[]${partiel ? "<0>" : ""} {${o.length}}\r\n`, "latin1"), o, Buffer.from(` UID ${u})\r\n`)])); }
          c.write(`${tag} OK fetch\r\n`);
        } else if (cmd === "LOGOUT") { c.write(`* BYE\r\n${tag} OK au revoir\r\n`); c.end(); }
        else c.write(`${tag} BAD inconnu\r\n`);
      }
    });
    c.on("error", () => { /* client parti */ });
  });
  const sockets = suivreSockets(serveur); await ecouter(serveur);
  return { commandes, messages, port: serveur.address().port, fermer: fermeture(serveur, sockets) };
}

/** Faux openrouteservice : itinéraire fixe (Agadir → Tanger Med par défaut) — 812 km au Maroc dont 640 à péage ; les appels sont gardés. */
async function fauxOrs({ reponse = null, statut = 200 } = {}) {
  const appels = []; let code = statut;
  const defaut = () => ({ type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "LineString", coordinates: [[-9.6, 30.42], [-5.5, 35.88]] },
    properties: { summary: { distance: 812000, duration: 36000 }, extras: { countryinfo: { summary: [{ value: 134, distance: 812000 }] }, tollways: { summary: [{ value: 1, distance: 640000 }, { value: 0, distance: 172000 }] } } } }] });
  const serveur = http.createServer((req, res) => {
    let corps = ""; req.on("data", (b) => { corps += b; });
    req.on("end", () => {
      if (req.method !== "POST" || !/^\/v2\/directions\/driving-hgv\/geojson$/.test(req.url)) { res.writeHead(404); return res.end(); }
      let j = null; try { j = JSON.parse(corps); } catch { /* corps illisible */ }
      appels.push({ url: req.url, corps: j, autorisation: req.headers.authorization || "" });
      res.writeHead(code, { "Content-Type": "application/geo+json" }); res.end(JSON.stringify(code === 200 ? (typeof reponse === "function" ? reponse(j) : reponse || defaut()) : { error: { message: "faux refus" } }));
    });
  });
  const sockets = suivreSockets(serveur); await ecouter(serveur);
  return { appels, url: `http://127.0.0.1:${serveur.address().port}`, statut: (c) => { code = c; }, fermer: fermeture(serveur, sockets) };
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2" };
/** Sert les fichiers de `racine` (l'application) en lecture seule, comme un hébergement statique ; jamais hors de la racine. `journal` : tableau qui reçoit chaque chemin demandé. */
async function serveurStatique(racine, { journal = null } = {}) {
  const base = path.resolve(racine);
  const serveur = http.createServer((req, res) => {
    let chemin; try { chemin = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400); return res.end(); }
    if (journal) journal.push(chemin);
    if (chemin.endsWith("/")) chemin += "index.html";
    const f = path.resolve(base, "." + chemin);
    if (!f.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
    fs.stat(f, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("introuvable"); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
      fs.createReadStream(f).pipe(res);
    });
  });
  const sockets = suivreSockets(serveur); await ecouter(serveur);
  return { url: `http://127.0.0.1:${serveur.address().port}/`, port: serveur.address().port, fermer: fermeture(serveur, sockets) };
}

module.exports = { fauxSmtp, fauxImap, fauxOrs, serveurStatique };
