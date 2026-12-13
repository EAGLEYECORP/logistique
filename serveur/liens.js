"use strict";
/* ============================================================
   Liens sans compte, servis par le relais, comme le lien de suivi :
   · lien de dépôt (/depot/<id>) : le client envoie les documents d'une commande (photos ou PDF) depuis son téléphone ;
     les fichiers attendent sur le relais (chiffrés au repos si le chiffrement est actif) jusqu'à ce que l'application les récupère ;
   · lien transitaire (/transit/<id>) : le transitaire marque les étapes de douane d'un voyage (« fait », référence, note) ;
     l'application applique ces étapes au voyage ;
   · lien de devis (/devis/<id>) : le client voit le devis (trajet, marchandise, prix, validité, conditions) et l'accepte (avec son nom)
     ou le refuse (avec un mot) ; une seule réponse, l'acceptation n'est plus possible après la validité ; l'équipe est prévenue aussitôt
     (surReponse) et l'application confirme la commande à sa prochaine relève.
   Identifiant secret dans l'adresse (24 octets au hasard), date d'expiration, révocation, quotas. La page ne montre que le titre
   choisi par l'application (référence, client), la liste des documents ou des étapes et le nom de l'entreprise.
   ============================================================ */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ID_LIEN = /^[A-Za-z0-9_-]{24,64}$/, ID_COURT = /^[A-Za-z0-9_-]{1,40}$/;
const TYPES_FICHIERS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif", "application/pdf": "pdf" };
const texte = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const jourValide = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(String(x || "")) && Number.isFinite(Date.parse(`${x}T00:00:00Z`)) ? String(x) : "");
const DECISIONS_DEVIS = ["accepte", "refuse"], MOTIFS_REFUS_DEVIS = ["prix", "delai", "autre"];

function creerLiens({ dossier = null, coffre, maxMo = 1024, fichierMaxMo = 12, maxFichiersParLien = 40, maxLiens = 300, maintenant = () => Date.now(), surReponse = () => {} } = {}) {
  const liens = new Map(), memoire = new Map(); // memoire : contenu des fichiers sans dossier (essais)
  const dossierFichiers = dossier ? path.join(dossier, "liens") : null, fichierListe = () => path.join(dossier, "liens.json");
  if (dossier) { fs.mkdirSync(dossierFichiers, { recursive: true }); try { for (const l of JSON.parse(coffre.lireTexte(fichierListe()))) liens.set(l.id, l); } catch { /* aucun lien */ } }
  const sauver = () => { if (dossier) { try { coffre.ecrire(fichierListe(), JSON.stringify([...liens.values()])); } catch { /* garde en mémoire */ } } };
  const chemin = (id, n) => path.join(dossierFichiers, `${id}-${n}.bin`);
  const ecrireFichier = (id, n, o) => { if (dossier) coffre.ecrire(chemin(id, n), o); else memoire.set(`${id}-${n}`, o); };
  const lireFichier = (id, n) => { try { return dossier ? coffre.lireOctets(chemin(id, n)) : memoire.get(`${id}-${n}`) || null; } catch { return null; } };
  const effacerFichier = (id, n) => { if (dossier) { try { fs.unlinkSync(chemin(id, n)); } catch { /* déjà effacé */ } } else memoire.delete(`${id}-${n}`); };
  const octetsTotal = () => { let n = 0; for (const l of liens.values()) for (const f of l.fichiers || []) if (!f.efface) n += f.taille; return n; };
  /** Liens expirés depuis plus de 7 jours : effacés avec leurs fichiers. */
  function purger() {
    const limite = maintenant() - 7 * 86400000; let n = 0;
    for (const l of [...liens.values()]) if (l.expire * 1000 < limite) { for (const f of l.fichiers || []) effacerFichier(l.id, f.n); liens.delete(l.id); n++; }
    if (n) sauver(); return n;
  }
  purger();

  /** Ce que l'application peut fixer à la création et le mettre à jour. */
  function lire(b, base) {
    const o = { ...base };
    if (b.titre !== undefined) o.titre = texte(b.titre, 140);
    if (b.entreprise !== undefined) o.entreprise = texte(b.entreprise, 100);
    if (b.message !== undefined) o.message = texte(b.message, 600);
    if (b.langue !== undefined) o.langue = ["fr", "en", "es", "ar"].includes(b.langue) ? b.langue : "fr";
    if (b.jours !== undefined) o.expire = Math.floor(maintenant() / 1000) + Math.round(Math.min(120, Math.max(1, Number(b.jours) || 14)) * 86400);
    if (o.type === "depot" && Array.isArray(b.docs)) o.docs = b.docs.slice(0, 30).map((d) => ({ id: texte(d.id, 40).replace(/[^\w-]/g, "") || "autre", lib: texte(d.lib, 120), recu: !!d.recu })).filter((d) => d.lib);
    if (o.type === "devis" && b.devis && typeof b.devis === "object") {
      const d = b.devis;
      o.devis = { ref: texte(d.ref, 40), client: texte(d.client, 120), contact: texte(d.contact, 80), refClient: texte(d.refClient, 60), origine: texte(d.origine, 80), paysOrigine: texte(d.paysOrigine, 40),
        destination: texte(d.destination, 80), paysDest: texte(d.paysDest, 40), chargement: jourValide(d.chargement), livraison: jourValide(d.livraison), marchandise: texte(d.marchandise, 140), details: texte(d.details, 160),
        prix: Math.max(0, Math.round(Number(d.prix) * 100) / 100) || 0, devise: d.devise === "MAD" ? "MAD" : "EUR", emis: jourValide(d.emis), validite: jourValide(d.validite), inclus: texte(d.inclus, 200), paiement: texte(d.paiement, 200),
        conditions: (Array.isArray(d.conditions) ? d.conditions : []).slice(0, 8).map((x) => texte(x, 400)).filter(Boolean) };
    }
    if (o.type === "devis" && b.contact && typeof b.contact === "object") o.contact = { tel: texte(b.contact.tel, 40), email: texte(b.contact.email, 120) };
    if (o.type === "transit" && Array.isArray(b.etapes)) o.etapes = b.etapes.slice(0, 40).map((e) => ({ id: texte(e.id, 40).replace(/[^\w-]/g, ""), lib: texte(e.lib, 140), port: texte(e.port, 80), refLib: texte(e.refLib, 60), detail: texte(e.detail, 300), docs: (Array.isArray(e.docs) ? e.docs : []).slice(0, 8).map((x) => texte(x, 80)), fait: !!e.fait, date: texte(e.date, 30), ref: texte(e.ref, 80) })).filter((e) => e.id && e.lib);
    return o;
  }
  /** Devis dont la validité est passée (fin du jour indiqué) : on ne peut plus l'accepter. */
  const devisPerime = (l) => !!l.devis?.validite && maintenant() > Date.parse(`${l.devis.validite}T23:59:59Z`);
  const reponsePublique = (r) => (r ? { decision: r.decision, nom: r.nom, date: r.date, motif: r.motif, mot: r.mot, refClient: r.refClient } : null);
  /** Ce que voit la page publique (jamais les fichiers ni les notes internes). */
  function publics(l) {
    const base = { type: l.type, titre: l.titre, entreprise: l.entreprise, message: l.message, langue: l.langue, expire: l.expire };
    if (l.type === "devis") return { ...base, devis: l.devis || {}, contact: l.contact || {}, reponse: reponsePublique(l.reponse), perime: devisPerime(l) };
    if (l.type === "depot") return { ...base, docs: (l.docs || []).map((d) => ({ id: d.id, lib: d.lib, recu: d.recu, envoyes: (l.fichiers || []).filter((f) => f.doc === d.id).length })), autres: (l.fichiers || []).filter((f) => f.doc === "autre").length, envoyes: (l.fichiers || []).length, max: maxFichiersParLien };
    return { ...base, etapes: (l.etapes || []).map(({ id, lib, port, refLib, detail, docs, fait, date, ref }) => ({ id, lib, port, refLib, detail, docs, fait, date, ref })) };
  }
  const etat = (l) => ({ id: l.id, type: l.type, titre: l.titre, expire: l.expire, cree: l.cree, fichiers: (l.fichiers || []).filter((f) => !f.efface).map(({ n, doc, nom, type, taille, t }) => ({ n, doc, nom, type, taille, t })), evenements: l.evenements || [],
    ...(l.type === "devis" ? { reponse: l.reponse || null, vu: l.vu || "", vues: l.vues || 0, derniereVue: l.derniereVue || "", perime: devisPerime(l) } : {}) });

  /** Pages et envois publics : /depot/<id>, /transit/<id>, /devis/<id>. Renvoie true si la requête est traitée. */
  async function traiterPublic(req, res, p, { json, corpsOctets, corpsJson, page, entetesPublics, entetes }) {
    const m = p.match(/^\/(depot|transit|devis)\/([A-Za-z0-9_-]{24,64})(\/donnees|\/fichier|\/etape|\/reponse)?$/); if (!m) return false;
    const l = liens.get(m[2]);
    const refus = (code, cle) => { if (req.method === "GET" && !m[3]) { res.writeHead(code, entetes({ "Content-Type": "text/html; charset=utf-8", ...entetesPublics })); res.end(page(m[1], "fr", cle)); } else json(res, code, { erreur: cle }); return true; };
    if (!l || l.type !== m[1] || l.revoque) return refus(404, "introuvable");
    if (l.expire * 1000 < maintenant()) return refus(410, "expire");
    if (req.method === "GET" && !m[3]) { res.writeHead(200, entetes({ "Content-Type": "text/html; charset=utf-8", ...entetesPublics })); res.end(page(l.type, new URL(req.url, "http://x").searchParams.get("lang") || l.langue || "fr")); return true; }
    if (req.method === "GET" && m[3] === "/donnees") {
      if (l.type === "devis") { const t = new Date(maintenant()).toISOString(); l.vu ||= t; l.derniereVue = t; l.vues = (l.vues || 0) + 1; sauver(); } // « vu par le client » : utile au commercial
      json(res, 200, publics(l)); return true;
    }
    if (req.method === "POST" && m[3] === "/reponse" && l.type === "devis") {
      let b; try { b = await corpsJson(req); } catch { return json(res, 400, { erreur: "illisible" }), true; }
      if (l.reponse) return json(res, 409, { erreur: "deja", reponse: reponsePublique(l.reponse) }), true;
      const decision = DECISIONS_DEVIS.includes(b?.decision) ? b.decision : "", nom = texte(b?.nom, 80);
      if (!decision) return json(res, 400, { erreur: "decision" }), true;
      if (decision === "accepte" && nom.length < 2) return json(res, 400, { erreur: "nom" }), true;
      if (decision === "accepte" && devisPerime(l)) return json(res, 410, { erreur: "perime" }), true;
      l.reponse = { decision, nom, mot: texte(b.mot, 500), motif: decision === "refuse" ? (MOTIFS_REFUS_DEVIS.includes(b.motif) ? b.motif : "autre") : "", refClient: decision === "accepte" ? texte(b.refClient, 60) : "", date: new Date(maintenant()).toISOString() };
      sauver(); try { surReponse(l); } catch { /* la réponse est gardée ; l'application la verra */ }
      json(res, 200, { ok: true, reponse: reponsePublique(l.reponse) }); return true;
    }
    if (req.method === "POST" && m[3] === "/fichier" && l.type === "depot") {
      const url = new URL(req.url, "http://x"), doc = texte(url.searchParams.get("doc"), 40), type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
      if (!(l.docs || []).some((d) => d.id === doc) && doc !== "autre") return json(res, 400, { erreur: "document inconnu" }), true;
      if (!TYPES_FICHIERS[type]) return json(res, 415, { erreur: "type" }), true;
      if ((l.fichiers || []).length >= maxFichiersParLien) return json(res, 429, { erreur: "trop" }), true;
      let o; try { o = await corpsOctets(req, fichierMaxMo * 1024 * 1024); } catch { return json(res, 413, { erreur: "taille" }), true; }
      if (!o.length) return json(res, 400, { erreur: "vide" }), true;
      if (octetsTotal() + o.length > maxMo * 1024 * 1024) return json(res, 507, { erreur: "plein" }), true;
      const n = (l.dernier || 0) + 1, nom = texte(url.searchParams.get("nom"), 100).replace(/[\\/]/g, "_") || `document.${TYPES_FICHIERS[type]}`;
      try { ecrireFichier(l.id, n, o); } catch { return json(res, 500, { erreur: "ecriture" }), true; }
      l.dernier = n; (l.fichiers ||= []).push({ n, doc, nom, type, taille: o.length, t: maintenant() }); sauver();
      json(res, 201, { ok: true, envoyes: l.fichiers.length }); return true;
    }
    if (req.method === "POST" && m[3] === "/etape" && l.type === "transit") {
      let b; try { b = await corpsJson(req); } catch { return json(res, 400, { erreur: "illisible" }), true; }
      const e = (l.etapes || []).find((x) => x.id === b.etape); if (!e) return json(res, 400, { erreur: "etape" }), true;
      if ((l.evenements || []).length >= 300) return json(res, 429, { erreur: "trop" }), true;
      const ev = { n: (l.evenements || []).length + 1, etape: e.id, date: new Date(maintenant()).toISOString(), ref: texte(b.ref, 80), note: texte(b.note, 300), annule: !!b.annuler };
      (l.evenements ||= []).push(ev); Object.assign(e, ev.annule ? { fait: false, date: "", ref: "" } : { fait: true, date: ev.date, ref: ev.ref || e.ref }); sauver();
      json(res, 200, { ok: true, etape: e }); return true;
    }
    json(res, 405, { erreur: "methode" }); return true;
  }

  /** Routes de l'application (jeton de lecture) : /api/liens… Renvoie true si la requête est traitée. */
  async function traiterApi(req, res, p, { json, corpsJson, entetes }) {
    const m = p.match(/^\/api\/liens(?:\/([A-Za-z0-9_-]{24,64})(?:\/fichiers\/(\d+))?)?$/); if (!m) return false;
    const [, id, nf] = m;
    if (!id && req.method === "GET") { json(res, 200, [...liens.values()].filter((l) => !l.revoque).map(etat)); return true; }
    if (!id && req.method === "POST") {
      if ([...liens.values()].filter((l) => !l.revoque && l.expire * 1000 > maintenant()).length >= maxLiens) return json(res, 429, { erreur: "Trop de liens actifs : révoquez les anciens." }), true;
      let b; try { b = await corpsJson(req); } catch { return json(res, 400, { erreur: "JSON invalide." }), true; }
      if (!["depot", "transit", "devis"].includes(b.type)) return json(res, 400, { erreur: "type : depot, transit ou devis." }), true;
      const l = lire({ jours: 14, ...b }, { id: crypto.randomBytes(24).toString("base64url"), type: b.type, cree: Math.floor(maintenant() / 1000), langue: "fr", titre: "", entreprise: "", message: "", docs: [], etapes: [], fichiers: [], evenements: [] });
      if (l.type === "depot" && !l.docs.length) return json(res, 400, { erreur: "Aucun document demandé." }), true;
      if (l.type === "transit" && !l.etapes.length) return json(res, 400, { erreur: "Aucune étape." }), true;
      if (l.type === "devis" && !(l.devis?.prix > 0 && l.devis.ref)) return json(res, 400, { erreur: "Devis sans référence ou sans prix." }), true;
      liens.set(l.id, l); sauver(); json(res, 201, { id: l.id, chemin: `/${l.type}/${l.id}`, expire: l.expire }); return true;
    }
    const l = liens.get(id);
    if (!l || l.revoque) return json(res, 404, { erreur: "Lien introuvable." }), true;
    if (nf) {
      const f = (l.fichiers || []).find((x) => x.n === Number(nf) && !x.efface); if (!f) return json(res, 404, { erreur: "Fichier introuvable." }), true;
      if (req.method === "GET") { const o = lireFichier(l.id, f.n); if (!o) return json(res, 404, { erreur: "Fichier introuvable." }), true; res.writeHead(200, entetes({ "Content-Type": f.type, "Content-Length": o.length })); res.end(o); return true; }
      if (req.method === "DELETE") { effacerFichier(l.id, f.n); f.efface = true; sauver(); json(res, 200, { ok: true }); return true; }
    }
    if (req.method === "GET") { json(res, 200, etat(l)); return true; }
    if (req.method === "PUT" && l.type === "devis" && l.reponse) return json(res, 409, { erreur: "Le client a déjà répondu : créez un nouveau lien pour un nouveau prix." }), true;
    if (req.method === "PUT") { let b; try { b = await corpsJson(req); } catch { return json(res, 400, { erreur: "JSON invalide." }), true; } liens.set(id, lire(b, l)); sauver(); json(res, 200, { ok: true, expire: liens.get(id).expire }); return true; }
    if (req.method === "DELETE") { for (const f of l.fichiers || []) effacerFichier(l.id, f.n); l.revoque = true; l.fichiers = []; sauver(); json(res, 200, { ok: true }); return true; }
    json(res, 405, { erreur: "Méthode non gérée." }); return true;
  }
  /** Le devis d'un lien attend-il encore une réponse ? (relance programmée : rien à envoyer sinon) */
  const devisEnAttente = (id) => { const l = liens.get(id); return !!l && l.type === "devis" && !l.revoque && !l.reponse && l.expire * 1000 > maintenant() && !devisPerime(l); };
  return { traiterPublic, traiterApi, purger, liens, devisEnAttente };
}

module.exports = { creerLiens, TYPES_FICHIERS, ID_LIEN, ID_COURT };
