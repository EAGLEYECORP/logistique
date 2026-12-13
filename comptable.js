"use strict";
/* ============================================================
   Export pour le comptable — logique pure, testée.
   Pour un mois (AAAA-MM) :
   · journal des ventes : factures et avoirs dans un même fichier, les avoirs en négatif ; ICE (ou n° de TVA) du client,
     HT, taux et montant de TVA, TTC, devise, taux de change et contre-valeur en MAD ;
   · journal des encaissements : date, facture, client, mode, référence, montant, contre-valeur en MAD
     (les dirhams réellement crédités quand le relevé bancaire les donne, sinon au taux de la facture) ;
     les écarts abandonnés (frais bancaires, change, reliquat) y figurent, marqués comme tels ;
   · récapitulatif : par taux de TVA (factures, avoirs, net), encaissements par mode, et les points à vérifier ;
   · contrôles avant l'export : ICE manquant, numéro sauté ou en double, dates dans le désordre, facture en euros sans taux.
   CSV lisibles par Excel en français (séparateur « ; », virgule décimale, UTF-8 avec BOM), réunis dans un ZIP.
   L'export reprend ce qui est sur les factures : il ne décide ni du taux ni de l'exonération de TVA (à voir avec le comptable).
   Interface : comptable_ui.js. Dépend de noyau.js, encaissements.js, couts.js (ajouterMois), tresorerie.js (ajouterJours), sauvegarde.js (CSV, ZIP).
   ============================================================ */

/** Bornes d'un mois « AAAA-MM » : { debut, fin } (dates ISO incluses). */
const bornesMois = (mois) => { const d = `${mois}-01`; return { debut: d, fin: ajouterJours(ajouterMois(d, 1), -1) }; };
const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const libMois = (mois) => `${NOMS_MOIS[Number(mois.slice(5, 7)) - 1]} ${mois.slice(0, 4)}`;
/** Date ISO → jj/mm/aaaa (ce qu'Excel en français reconnaît comme une date). */
const dateCompta = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
/** Taux de change écrit à quatre décimales, virgule française (le CSV arrondirait un nombre à deux). */
const tauxCompta = (t) => (t > 0 && t !== 1 ? t.toFixed(4).replace(".", ",") : "");
const fmtTaux = (t) => fmt(t, 4);

/** D'où vient un taux figé (pour le comptable). */
function sourceTaux(i) {
  if (!i) return "";
  if (i.saisi) return `saisi le ${dateFr(i.saisi)}${i.note ? ` (${i.note})` : ""}`;
  if (i.source === "reglages") return `taux des Réglages au ${dateFr(i.date)}`;
  return `${i.officiel ? "cours officiel" : "cours"}${i.source ? ` ${i.source}` : ""} du ${dateFr(i.date)}`;
}
/** Taux EUR → MAD d'une facture ou d'un avoir : { taux, source, officiel }. MAD : taux 1. Sans taux : taux null (à saisir). Un avoir sans taux propre prend celui de sa facture. */
function tauxPiece(p) {
  if ((p?.devise || "MAD") !== "EUR") return { taux: 1, source: "", officiel: true };
  if (num(p.tauxEUR) > 0) return { taux: num(p.tauxEUR), source: sourceTaux(p.tauxEURInfo), officiel: !!p.tauxEURInfo?.officiel || !!p.tauxEURInfo?.saisi };
  const f = p.factureId && parId(S.factures, p.factureId);
  if (f && num(f.tauxEUR) > 0) return { taux: num(f.tauxEUR), source: `taux de la facture ${f.numero}`, officiel: !!f.tauxEURInfo?.officiel || !!f.tauxEURInfo?.saisi };
  return { taux: null, source: "", officiel: false };
}
/** Taux proposé pour une facture en euros qui n'en a pas : celui figé sur son voyage (à sa fin ou à sa facturation), si tous ses voyages ont le même. */
function tauxPropose(f) {
  const vs = S.voyages.filter((v) => v.factureId === f.id || (f.voyageIds || []).includes(v.id)), t = [...new Set(vs.map((v) => num(v.tauxEUR)).filter((x) => x > 0))];
  return t.length === 1 ? { taux: t[0], source: `taux figé du voyage ${vs.filter((v) => num(v.tauxEUR) > 0).map((v) => v.ref).join(", ")}` } : null;
}
/** Enregistre le taux d'une facture (saisi à l'export). Renvoie un message d'erreur, ou "" si c'est fait. */
function saisirTauxPiece(p, taux, note = "") {
  const t = num(taux);
  if (!p || (p.devise || "MAD") !== "EUR") return "Cette pièce n'est pas en euros.";
  if (!(t > 5 && t < 20)) return "Taux attendu entre 5 et 20 MAD pour 1 €.";
  p.tauxEUR = Math.round(t * 10000) / 10000; p.tauxEURInfo = { saisi: today(), ...(note ? { note: String(note).slice(0, 80) } : {}) };
  return "";
}

/** Le client est-il marocain (ICE attendu) ? Sans pays, oui. */
const clientMarocain = (c) => !c?.pays || sansAccent(c.pays) === "maroc";
const iceNormalise = (x) => String(x || "").replace(/[\s.-]/g, "");
/** ICE valable : 15 chiffres. */
const iceValide = (x) => /^\d{15}$/.test(iceNormalise(x));

const objetPiece = (p) => (p.lignes || []).map((l) => String(l.designation || "").trim()).filter(Boolean).join(" | ").slice(0, 240);
/** Pièces d'un mois : factures et avoirs datés dans le mois, triés par date puis numéro. */
function piecesDuMois(mois) {
  const { debut, fin } = bornesMois(mois), dans = (p) => (p.date || "") >= debut && (p.date || "") <= fin;
  const f = S.factures.filter(dans).map((p) => ({ type: "facture", p })), a = (S.avoirs || []).filter(dans).map((p) => ({ type: "avoir", p }));
  return [...f, ...a].sort((x, y) => String(x.p.date).localeCompare(String(y.p.date)) || String(x.p.numero).localeCompare(String(y.p.numero)));
}

/** Journal des ventes du mois : une ligne par facture ou avoir ; montants des avoirs en négatif ; contre-valeur en MAD (vide si le taux manque). */
function journalVentes(mois) {
  return piecesDuMois(mois).map(({ type, p }) => {
    const signe = type === "avoir" ? -1 : 1, t = totauxFacture(p), c = parId(S.clients, p.clientId) || {}, r = tauxPiece(p), f = type === "avoir" ? parId(S.factures, p.factureId) : null;
    const s = (x) => arrondiMontant(signe * x), ht = s(t.ht), tva = s(t.tva);
    const htMad = r.taux ? arrondiMontant(ht * r.taux) : null, tvaMad = r.taux ? arrondiMontant(tva * r.taux) : null;
    const remarque = type === "avoir" ? `${p.total ? "Annulation" : "Avoir partiel"} — ${libDe(MOTIFS_AVOIR, p.motif) || p.motif || ""}`.replace(/ — $/, "")
      : p.statut === "annulee" ? `Annulée par avoir ${avoirsDe(p).map((x) => x.numero).join(", ")}` : avoirsDe(p).length ? `Avoir ${avoirsDe(p).map((x) => x.numero).join(", ")}` : "";
    return { type: type === "avoir" ? "Avoir" : "Facture", numero: p.numero || "", date: p.date || "", factureOrigine: f?.numero || "", client: c.nom || "—", pays: c.pays || "Maroc", ice: c.ice || "",
      devise: p.devise || "MAD", ht, tauxTva: num(p.tva), tva, ttc: arrondiMontant(ht + tva), taux: r.taux, sourceTaux: (p.devise || "MAD") === "EUR" ? r.source || "taux à saisir" : "",
      htMad, tvaMad, ttcMad: r.taux ? arrondiMontant(htMad + tvaMad) : null, echeance: type === "facture" ? p.echeance || "" : "", objet: objetPiece(p), remarque, id: p.id, genre: type };
  });
}

/** Journal des encaissements du mois : encaissements et écarts abandonnés datés dans le mois, toutes factures confondues. */
function journalEncaissements(mois) {
  const { debut, fin } = bornesMois(mois), l = [];
  for (const f of S.factures) for (const p of paiementsDe(f)) {
    const d = String(p.date || "").slice(0, 10); if (d < debut || d > fin) continue;
    const c = parId(S.clients, f.clientId) || {}, r = tauxPiece(f), ecart = p.mode === "ecart", euros = (f.devise || "MAD") === "EUR", montant = arrondiMontant(p.montant);
    const recu = euros && !ecart && num(p.recuMad) > 0 ? num(p.recuMad) : null;
    l.push({ date: d, facture: f.numero || "", client: c.nom || "—", ice: c.ice || "", nature: ecart ? "Écart abandonné" : "Encaissement", mode: libModePaiement(p), reference: p.ref || "",
      montant, devise: f.devise || "MAD", mad: !euros ? montant : recu !== null ? arrondiMontant(recu) : r.taux ? arrondiMontant(montant * r.taux) : null,
      base: !euros ? "" : recu !== null ? "dirhams crédités en banque" : r.taux ? `taux de la facture (${fmtTaux(r.taux)})` : "taux de la facture à saisir",
      origine: p.implicite ? "facture marquée payée (avant la v5.24)" : p.source === "releve" ? "relevé bancaire" : "saisie", libelle: p.libelle || "", factureId: f.id, ecart });
  }
  return l.sort((a, b) => a.date.localeCompare(b.date) || a.facture.localeCompare(b.facture));
}

/**
 * Numéros d'une série (FAC, AV) sur une année, des pièces émises jusqu'à la fin du mois : manquants entre le premier et le dernier numéro
 * de l'application (une série peut continuer celle d'un autre logiciel : FAC-2026-0112 en premier n'est pas un « trou » de 111), en double, dates dans le désordre.
 */
function controleNumeros(prefixe, liste, annee, finMois) {
  const re = new RegExp(`^${prefixe}-${annee}-(\\d+)$`), emis = liste.filter((x) => re.test(x.numero || "") && (x.date || "") <= finMois).map((x) => ({ n: +re.exec(x.numero)[1], x })).sort((a, b) => a.n - b.n);
  const vus = new Map(); for (const e of emis) vus.set(e.n, (vus.get(e.n) || 0) + 1);
  const min = emis.length ? emis[0].n : 1, max = emis.length ? emis[emis.length - 1].n : 0, manquants = [], doubles = [], desordre = [];
  for (let n = min; n <= max; n++) if (!vus.has(n)) manquants.push(`${prefixe}-${annee}-${String(n).padStart(4, "0")}`);
  for (const [n, k] of vus) if (k > 1) doubles.push(`${prefixe}-${annee}-${String(n).padStart(4, "0")}`);
  for (let i = 1; i < emis.length; i++) if (emis[i].n !== emis[i - 1].n && (emis[i].x.date || "") < (emis[i - 1].x.date || "")) desordre.push(`${emis[i].x.numero} (${dateFr(emis[i].x.date)}) avant ${emis[i - 1].x.numero} (${dateFr(emis[i - 1].x.date)})`);
  return { manquants, doubles, desordre, premier: emis.length ? emis[0].x.numero : "" };
}

/**
 * Contrôles avant l'export du mois : [{ code, niveau, titre, texte, ... }].
 * niveau « corriger » : à régler avant d'envoyer (ICE manquant, taux manquant, numéro sauté ou en double) ; « verifier » : à signaler au comptable.
 */
function controlesComptables(mois) {
  const { fin } = bornesMois(mois), annee = mois.slice(0, 4), pieces = piecesDuMois(mois), enc = journalEncaissements(mois), r = [], E = S.entreprise || {};
  if (!iceValide(E.ice)) r.push({ code: "ice-entreprise", niveau: "corriger", titre: "Votre ICE", texte: E.ice ? `« ${E.ice} » : l'ICE compte 15 chiffres (Réglages → Général → Entreprise).` : "Il manque dans Réglages → Général → Entreprise ; il doit figurer sur chaque facture." });
  // ICE des clients facturés ce mois-ci
  const parClient = new Map(); for (const { p } of pieces) { const k = p.clientId || ""; (parClient.get(k) || parClient.set(k, []).get(k)).push(p.numero); }
  for (const [id, nums] of parClient) {
    const c = parId(S.clients, id);
    if (!c) { r.push({ code: "client-inconnu", niveau: "corriger", titre: "Client introuvable", texte: `${nums.join(", ")} : le client de la pièce n'existe plus.` }); continue; }
    if (clientMarocain(c) && !iceValide(c.ice)) r.push({ code: "ice-client", niveau: "corriger", clientId: c.id, titre: `ICE de ${c.nom}`, texte: `${c.ice ? `« ${c.ice} » : 15 chiffres attendus` : "ICE manquant"} — ${nums.join(", ")}.`, valeur: c.ice || "" });
    else if (!clientMarocain(c) && !String(c.ice || "").trim()) r.push({ code: "tva-client", niveau: "verifier", clientId: c.id, titre: `N° de TVA de ${c.nom} (${c.pays})`, texte: `Identifiant fiscal du client étranger manquant — ${nums.join(", ")}.`, valeur: "" });
  }
  // numérotation continue (article 145 du CGI)
  for (const [prefixe, liste, nom] of [["FAC", S.factures, "Factures"], ["AV", S.avoirs || [], "Avoirs"]]) {
    const n = controleNumeros(prefixe, liste, annee, fin);
    if (n.manquants.length) r.push({ code: "numero-saute", niveau: "corriger", titre: `${nom} : numéro${n.manquants.length > 1 ? "s" : ""} sauté${n.manquants.length > 1 ? "s" : ""}`, texte: `${n.manquants.slice(0, 12).join(", ")}${n.manquants.length > 12 ? `… (${n.manquants.length})` : ""} : aucune pièce ne porte ce numéro en ${annee}. Le comptable demandera pourquoi (pièce supprimée avant la v5.24, numéro tapé à la main ?).` });
    if (n.doubles.length) r.push({ code: "numero-double", niveau: "corriger", titre: `${nom} : numéro en double`, texte: `${n.doubles.join(", ")} : deux pièces portent le même numéro.` });
    if (n.desordre.length) r.push({ code: "dates-desordre", niveau: "verifier", titre: `${nom} : dates dans le désordre`, texte: `${n.desordre.slice(0, 5).join(" ; ")}${n.desordre.length > 5 ? "…" : ""} — un numéro plus grand doit avoir une date égale ou plus récente.` });
  }
  // taux de change
  const sansTaux = new Map(), nonOfficiels = new Map();
  // un avoir sans taux propre prend celui de sa facture : c'est la facture qu'on complète
  const noter = (p, genre) => { if (!p || (p.devise || "MAD") !== "EUR") return; const t = tauxPiece(p), f = genre === "avoir" && !(num(p.tauxEUR) > 0) && parId(S.factures, p.factureId), cible = f || p, g = f ? "facture" : genre;
    if (!t.taux) sansTaux.set(cible.id, { p: cible, genre: g }); else if (!t.officiel) nonOfficiels.set(cible.id, cible); };
  for (const { type, p } of pieces) noter(p, type);
  for (const e of enc) if (e.base === "taux de la facture à saisir") noter(parId(S.factures, e.factureId), "facture");
  for (const { p, genre } of sansTaux.values()) r.push({ code: "taux-manquant", niveau: "corriger", pieceId: p.id, genre, titre: `Taux de ${p.numero}`, texte: `${genre === "avoir" ? "Avoir" : "Facture"} en euros du ${dateFr(p.date)} sans taux de change : sa contre-valeur en MAD reste vide. Saisissez le cours du ${dateFr(p.date)} (Bank Al-Maghrib).`, propose: genre === "facture" ? tauxPropose(p) : null });
  if (nonOfficiels.size) r.push({ code: "taux-reglages", niveau: "verifier", titre: "Taux à confirmer", texte: `${[...nonOfficiels.values()].map((f) => `${f.numero} (${fmtTaux(tauxPiece(f).taux)})`).join(", ")} : taux des Réglages, pas le cours officiel du jour reçu du relais.` });
  return r;
}

/** Totaux du mois en MAD : par taux de TVA (factures, avoirs, net), encaissements par mode, écarts ; pièces sans taux comptées à part. */
function recapComptable(mois) {
  const v = journalVentes(mois), e = journalEncaissements(mois), parTaux = new Map();
  for (const l of v) {
    const k = l.tauxTva, x = parTaux.get(k) || { taux: k, factures: { n: 0, ht: 0, tva: 0, ttc: 0 }, avoirs: { n: 0, ht: 0, tva: 0, ttc: 0 }, sansTaux: 0 };
    if (l.taux === null) x.sansTaux++;
    else { const g = l.genre === "avoir" ? x.avoirs : x.factures; g.n++; g.ht += l.htMad; g.tva += l.tvaMad; g.ttc += l.ttcMad; }
    parTaux.set(k, x);
  }
  const taux = [...parTaux.values()].sort((a, b) => a.taux - b.taux).map((x) => ({ ...x, net: { ht: arrondiMontant(x.factures.ht + x.avoirs.ht), tva: arrondiMontant(x.factures.tva + x.avoirs.tva), ttc: arrondiMontant(x.factures.ttc + x.avoirs.ttc) } }));
  const somme = (g) => taux.reduce((s, x) => ({ n: s.n + x[g].n, ht: s.ht + x[g].ht, tva: s.tva + x[g].tva, ttc: s.ttc + x[g].ttc }), { n: 0, ht: 0, tva: 0, ttc: 0 });
  const modes = new Map(); let ecarts = 0, nEnc = 0, encSansTaux = 0;
  for (const l of e) { if (l.mad === null) { encSansTaux++; continue; } if (l.ecart) { ecarts += l.mad; continue; } nEnc++; modes.set(l.mode, arrondiMontant((modes.get(l.mode) || 0) + l.mad)); }
  return { mois, taux, factures: somme("factures"), avoirs: somme("avoirs"), sansTaux: v.filter((l) => l.taux === null).length, pieces: { factures: v.filter((l) => l.genre !== "avoir").length, avoirs: v.filter((l) => l.genre === "avoir").length, encaissements: e.filter((l) => !l.ecart).length }, encaissements: { n: nEnc, total: arrondiMontant([...modes.values()].reduce((s, x) => s + x, 0)), modes: [...modes.entries()], ecarts: arrondiMontant(ecarts), sansTaux: encSansTaux }, nbVentes: v.length, nbEnc: e.length };
}

/** Texte qu'Excel prendrait pour une formule (=, +, @, ou - suivi d'autre chose qu'un nombre) : précédé d'une apostrophe, il reste du texte. */
const texteSur = (v) => (typeof v === "string" && /^(?:[=+@\t\r]|-(?!\s*\d))/.test(v) ? `'${v}` : v);
/** Tableau CSV avec en-têtes (même vide : le comptable voit les colonnes) — Excel en français. */
const MONTANTS_CSV = new Set(["ht", "tva", "ttc", "htMad", "tvaMad", "ttcMad", "montant", "mad"]);
/** Montant toujours à deux décimales (37060,00 ; -4360,00) : une colonne de montants se lit et s'additionne sans surprise. */
const montantCsv = (v) => (Math.round(v * 100) / 100).toFixed(2).replace(".", ",").replace(/^-(0,00)$/, "$1");
function csvTableau(colonnes, lignes) {
  const valeur = (l, k) => (l[k] === null || l[k] === undefined ? "" : typeof l[k] === "number" && MONTANTS_CSV.has(k) ? montantCsv(l[k]) : texteSur(l[k]));
  return String.fromCharCode(0xfeff) + [colonnes.map(([, t]) => csvValeur(t)).join(";"), ...lignes.map((l) => colonnes.map(([k]) => csvValeur(valeur(l, k))).join(";"))].join("\r\n");
}
const COLONNES_VENTES = [["type", "Type"], ["numero", "N° de pièce"], ["date", "Date"], ["factureOrigine", "Facture d'origine"], ["client", "Client"], ["pays", "Pays du client"], ["ice", "ICE / n° de TVA du client"], ["devise", "Devise"],
  ["ht", "Total HT"], ["tauxTva", "Taux de TVA (%)"], ["tva", "TVA"], ["ttc", "Total TTC"], ["taux", "Taux de change (MAD pour 1 €)"], ["sourceTaux", "Source du taux"], ["htMad", "HT en MAD"], ["tvaMad", "TVA en MAD"], ["ttcMad", "TTC en MAD"],
  ["echeance", "Échéance"], ["objet", "Objet"], ["remarque", "Remarque"]];
const COLONNES_ENCAISSEMENTS = [["date", "Date"], ["facture", "Facture"], ["client", "Client"], ["ice", "ICE / n° de TVA du client"], ["nature", "Nature"], ["mode", "Mode"], ["reference", "Référence"], ["montant", "Montant"], ["devise", "Devise"],
  ["mad", "Contre-valeur en MAD"], ["base", "Base de la contre-valeur"], ["origine", "Origine"], ["libelle", "Libellé"]];
const COLONNES_RECAP = [["rubrique", "Rubrique"], ["tauxTva", "Taux de TVA (%)"], ["pieces", "Pièces"], ["ht", "HT en MAD"], ["tva", "TVA en MAD"], ["ttc", "TTC en MAD"], ["detail", "Détail"]];

/** Lignes du récapitulatif (fichier recapitulatif-AAAA-MM.csv). */
function lignesRecap(mois) {
  const r = recapComptable(mois), E = S.entreprise || {}, l = [], a = arrondiMontant;
  l.push({ rubrique: `Export comptable — ${libMois(mois)}`, detail: `${E.nom || ""}${E.ice ? ` · ICE ${E.ice}` : ""} · établi le ${dateFr(today())}` });
  for (const x of r.taux) {
    if (x.factures.n) l.push({ rubrique: "Factures", tauxTva: x.taux, pieces: x.factures.n, ht: a(x.factures.ht), tva: a(x.factures.tva), ttc: a(x.factures.ttc) });
    if (x.avoirs.n) l.push({ rubrique: "Avoirs", tauxTva: x.taux, pieces: x.avoirs.n, ht: a(x.avoirs.ht), tva: a(x.avoirs.tva), ttc: a(x.avoirs.ttc) });
    l.push({ rubrique: "Net du taux", tauxTva: x.taux, pieces: x.factures.n + x.avoirs.n, ht: x.net.ht, tva: x.net.tva, ttc: x.net.ttc });
  }
  l.push({ rubrique: "Total des ventes (net)", pieces: r.factures.n + r.avoirs.n, ht: a(r.factures.ht + r.avoirs.ht), tva: a(r.factures.tva + r.avoirs.tva), ttc: a(r.factures.ttc + r.avoirs.ttc), detail: r.sansTaux ? `${r.sansTaux} pièce(s) en euros sans taux non comptées` : "" });
  for (const [mode, m] of r.encaissements.modes) l.push({ rubrique: "Encaissements", ttc: m, detail: mode });
  l.push({ rubrique: "Total encaissé", pieces: r.encaissements.n, ttc: r.encaissements.total, detail: r.encaissements.sansTaux ? `${r.encaissements.sansTaux} encaissement(s) en euros sans taux non comptés` : "" });
  if (r.encaissements.ecarts) l.push({ rubrique: "Écarts abandonnés", ttc: r.encaissements.ecarts, detail: "frais bancaires, écarts de change, reliquats : pas de l'argent reçu" });
  for (const c of controlesComptables(mois)) l.push({ rubrique: c.niveau === "corriger" ? "À corriger" : "À vérifier", detail: `${c.titre} : ${c.texte}` });
  l.push({ rubrique: "Note", detail: "Montants tels qu'ils figurent sur les factures ; le traitement de la TVA du transport international (taux, exonération) relève du comptable." });
  return l;
}

/** Le ZIP du mois : { nom, octets, type, fichiers } — ventes, encaissements, récapitulatif. */
function exportComptableConstruire(mois) {
  const fichiers = [
    { nom: `ventes-${mois}.csv`, texte: csvTableau(COLONNES_VENTES, journalVentes(mois).map((l) => ({ ...l, date: dateCompta(l.date), echeance: dateCompta(l.echeance), taux: l.devise === "EUR" ? (l.taux ? tauxCompta(l.taux) : "") : "" }))) },
    { nom: `encaissements-${mois}.csv`, texte: csvTableau(COLONNES_ENCAISSEMENTS, journalEncaissements(mois).map((l) => ({ ...l, date: dateCompta(l.date) }))) },
    { nom: `recapitulatif-${mois}.csv`, texte: csvTableau(COLONNES_RECAP, lignesRecap(mois)) },
  ].map((f) => ({ nom: f.nom, donnees: _enc.encode(f.texte) }));
  return { nom: `export-comptable-${mois}.zip`, octets: zipCreer(fichiers), type: "application/zip", fichiers: fichiers.map((f) => f.nom) };
}

/** Mois proposés : les 12 derniers, plus tout mois qui a une pièce ou un encaissement ; du plus récent au plus ancien. */
function moisComptables(auj = today()) {
  const m = new Set(); let d = `${auj.slice(0, 7)}-01`;
  for (let i = 0; i < 12; i++) { m.add(d.slice(0, 7)); d = ajouterMois(d, -1); }
  for (const p of [...S.factures, ...(S.avoirs || [])]) if (/^\d{4}-\d{2}/.test(p.date || "")) m.add(p.date.slice(0, 7));
  for (const f of S.factures) for (const p of paiementsDe(f)) if (/^\d{4}-\d{2}/.test(p.date || "")) m.add(String(p.date).slice(0, 7));
  return [...m].sort().reverse();
}
