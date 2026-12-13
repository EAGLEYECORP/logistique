"use strict";
/* Page publique du devis (lien sans compte servi par le relais) : le client voit le devis — trajet, dates, marchandise, prix, validité,
   conditions, paiement — et l'accepte (avec son nom, sa référence et un mot) ou le refuse (avec une raison et un mot).
   Une seule réponse ; après la validité, on ne peut plus accepter. « Imprimer ou enregistrer en PDF » garde une copie du devis.
   Autonome, sans dépendance externe, en français, anglais, espagnol et arabe. */
const { CSS_LIENS, echapper } = require("./page-lien.js");

const T = {
  fr: { titre: "Devis", pour: "Pour", de: "Proposé par", chargement: "Chargement", livraison: "Livraison", marchandise: "Marchandise", prix: "Prix", valable: "Valable jusqu'au", conditions: "Conditions", paiement: "Paiement",
    accepter: "Accepter le devis", refuser: "Refuser", nom: "Votre nom", nomph: "Prénom et nom", refc: "Votre n° de commande (facultatif)", mot: "Un mot pour nous (facultatif)", confirmer: "Confirmer l'accord",
    engagement: "En confirmant, vous commandez ce transport au prix et aux conditions ci-dessus.", motif: "Raison", motifs: { prix: "Trop cher", delai: "Date ou délai", autre: "Autre raison" }, envoyer: "Envoyer ma réponse", retour: "Retour",
    accepte: "Devis accepté", refuse: "Devis refusé", le: "Le", par: "par", merciA: "Merci ! Votre accord est transmis : nous revenons vers vous pour organiser le chargement.", merciR: "Merci pour votre réponse.",
    perime: "Ce devis a expiré le", perime2: "Contactez-nous pour un prix à jour.", question: "Une question ?", imprimer: "Imprimer ou enregistrer en PDF", envoi: "Envoi…", erreur: "Envoi impossible, réessayez.", nomManque: "Indiquez votre nom.",
    expire: "Ce lien a expiré : demandez-nous un nouveau devis.", introuvable: "Lien introuvable ou révoqué.", ref: "Votre référence" },
  en: { titre: "Quotation", pour: "For", de: "From", chargement: "Loading", livraison: "Delivery", marchandise: "Goods", prix: "Price", valable: "Valid until", conditions: "Terms", paiement: "Payment",
    accepter: "Accept the quotation", refuser: "Decline", nom: "Your name", nomph: "First and last name", refc: "Your order number (optional)", mot: "A note for us (optional)", confirmer: "Confirm the order",
    engagement: "By confirming, you order this transport at the price and on the terms above.", motif: "Reason", motifs: { prix: "Too expensive", delai: "Date or lead time", autre: "Other reason" }, envoyer: "Send my answer", retour: "Back",
    accepte: "Quotation accepted", refuse: "Quotation declined", le: "On", par: "by", merciA: "Thank you! Your order has been passed on: we will get back to you to arrange the loading.", merciR: "Thank you for your answer.",
    perime: "This quotation expired on", perime2: "Please contact us for an updated price.", question: "Any question?", imprimer: "Print or save as PDF", envoi: "Sending…", erreur: "Could not send, please retry.", nomManque: "Please enter your name.",
    expire: "This link has expired: please ask us for a new quotation.", introuvable: "Link not found or revoked.", ref: "Your reference" },
  es: { titre: "Presupuesto", pour: "Para", de: "De", chargement: "Carga", livraison: "Entrega", marchandise: "Mercancía", prix: "Precio", valable: "Válido hasta el", conditions: "Condiciones", paiement: "Pago",
    accepter: "Aceptar el presupuesto", refuser: "Rechazar", nom: "Su nombre", nomph: "Nombre y apellidos", refc: "Su n.º de pedido (opcional)", mot: "Un comentario (opcional)", confirmer: "Confirmar el pedido",
    engagement: "Al confirmar, encarga este transporte al precio y en las condiciones indicadas.", motif: "Motivo", motifs: { prix: "Demasiado caro", delai: "Fecha o plazo", autre: "Otro motivo" }, envoyer: "Enviar mi respuesta", retour: "Volver",
    accepte: "Presupuesto aceptado", refuse: "Presupuesto rechazado", le: "El", par: "por", merciA: "¡Gracias! Su pedido ha sido transmitido: le contactaremos para organizar la carga.", merciR: "Gracias por su respuesta.",
    perime: "Este presupuesto caducó el", perime2: "Contáctenos para un precio actualizado.", question: "¿Alguna pregunta?", imprimer: "Imprimir o guardar en PDF", envoi: "Enviando…", erreur: "Error de envío, inténtelo de nuevo.", nomManque: "Indique su nombre.",
    expire: "Este enlace ha caducado: pídanos un nuevo presupuesto.", introuvable: "Enlace no encontrado o revocado.", ref: "Su referencia" },
  ar: { titre: "عرض سعر", pour: "لفائدة", de: "مقدم من", chargement: "الشحن", livraison: "التسليم", marchandise: "البضاعة", prix: "السعر", valable: "صالح إلى غاية", conditions: "الشروط", paiement: "الأداء",
    accepter: "قبول العرض", refuser: "رفض", nom: "اسمكم", nomph: "الاسم الكامل", refc: "رقم طلبيتكم (اختياري)", mot: "كلمة لنا (اختياري)", confirmer: "تأكيد الموافقة",
    engagement: "بالتأكيد، تطلبون هذا النقل بالسعر والشروط المذكورة أعلاه.", motif: "السبب", motifs: { prix: "مرتفع الثمن", delai: "التاريخ أو الأجل", autre: "سبب آخر" }, envoyer: "إرسال جوابي", retour: "رجوع",
    accepte: "تم قبول العرض", refuse: "تم رفض العرض", le: "بتاريخ", par: "من طرف", merciA: "شكرا! تم إرسال موافقتكم: سنتصل بكم لتنظيم الشحن.", merciR: "شكرا على جوابكم.",
    perime: "انتهت صلاحية هذا العرض في", perime2: "اتصلوا بنا للحصول على سعر محيّن.", question: "سؤال؟", imprimer: "طباعة أو حفظ بصيغة PDF", envoi: "جارٍ الإرسال…", erreur: "تعذر الإرسال، أعيدوا المحاولة.", nomManque: "أدخلوا اسمكم.",
    expire: "انتهت صلاحية هذا الرابط: اطلبوا منا عرضا جديدا.", introuvable: "الرابط غير موجود أو ملغى.", ref: "مرجعكم" },
};

const CSS_DEVIS = `.prix{font-size:2rem;font-weight:700;letter-spacing:-.02em;margin:2px 0}.grille{display:grid;grid-template-columns:1fr 1fr;gap:12px}.k{font-size:.78rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--mu)}
.v{font-weight:600}.v>div,.pt{unicode-bidi:plaintext}[dir=rtl] .v>div,[dir=rtl] .pt{text-align:right}ul.cond{margin:6px 0 0;padding-inline-start:18px}ul.cond li{margin:4px 0}.rep{border-color:var(--ok)}.rep.non{border-color:var(--bd)}form{display:grid;gap:10px;margin-top:12px}
label.f{display:grid;gap:4px;font-size:.9rem;color:var(--mu)}textarea,select{width:100%;min-height:42px;border:1px solid var(--bd);border-radius:12px;padding:10px 12px;font:inherit;background:var(--s2);color:var(--tx)}
.err{color:var(--da);font-size:.9rem;min-height:1.2em}a{color:var(--pr)}button.lien{background:none;border:0;color:var(--pr);font:inherit;padding:8px 0;cursor:pointer;text-decoration:underline}
@media(max-width:420px){.grille{grid-template-columns:1fr}}@media print{.lang,.boutons,form,.err,button.lien{display:none!important}body{background:#fff}.card{border-color:#ccc}}`;

/** Page du devis ; `erreur` : "introuvable" ou "expire" (lien révoqué ou expiré). */
function pageDevis(langue = "fr", erreur = "") {
  const l = T[langue] ? langue : "fr", t = T[l];
  const langues = `<div class="lang">${["fr", "en", "es", "ar"].map((k) => `<a href="?lang=${k}" class="${k === l ? "on" : ""}">${{ fr: "Français", en: "English", es: "Español", ar: "العربية" }[k]}</a>`).join("")}</div>`;
  const tete = `<!doctype html><html lang="${l}" dir="${l === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${echapper(t.titre)}</title><style>${CSS_LIENS}\n${CSS_DEVIS}</style></head><body><main>`;
  if (erreur) return `${tete}<h1>${echapper(t.titre)}</h1><div class="card">${echapper(erreur === "expire" ? t.expire : t.introuvable)}</div>${langues}</main></body></html>`;
  const script = `
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function jour(x){return x?new Date(x+"T12:00:00Z").toLocaleDateString(L,{day:"2-digit",month:"2-digit",year:"numeric"}):""}
function quand(x){return new Date(x).toLocaleDateString(L,{day:"2-digit",month:"2-digit",year:"numeric"})}
function prix(d){return new Intl.NumberFormat(L,{maximumFractionDigits:2}).format(d.prix)+" "+(d.devise==="MAD"?"MAD":"€")+" HT"}
function bloc(k,v){var b=el("div");b.appendChild(el("div","k",k));var x=el("div","v");v.forEach(function(s){if(s)x.appendChild(el("div","",s))});b.appendChild(x);return b}
var D=null;
function rendre(d){D=d;var v=d.devis||{},z=document.getElementById("corps");z.innerHTML="";
 document.getElementById("de").textContent=d.entreprise?T.de+" "+d.entreprise:"";document.getElementById("titre").textContent=T.titre+" "+(v.ref||"");
 document.getElementById("pour").textContent=v.client?T.pour+" "+v.client+(v.contact?" — "+v.contact:""):"";
 var c1=el("div","card"),g=el("div","grille");g.appendChild(bloc(T.chargement,[[v.origine,v.paysOrigine].filter(Boolean).join(", "),jour(v.chargement)]));g.appendChild(bloc(T.livraison,[[v.destination,v.paysDest].filter(Boolean).join(", "),jour(v.livraison)]));c1.appendChild(g);
 if(v.marchandise||v.details){var m=bloc(T.marchandise,[v.marchandise,v.details]);m.style.marginTop="12px";c1.appendChild(m)}
 if(v.refClient){var rc=bloc(T.ref,[v.refClient]);rc.style.marginTop="12px";c1.appendChild(rc)}z.appendChild(c1);
 var c2=el("div","card");c2.appendChild(el("div","k",T.prix));c2.appendChild(el("div","prix",prix(v)));if(v.inclus)c2.appendChild(el("div","mu pt",v.inclus));
 if(v.validite)c2.appendChild(el("p",d.perime?"da":"",(d.perime?T.perime:T.valable)+" "+jour(v.validite)));if(v.paiement){c2.appendChild(el("div","k",T.paiement));c2.appendChild(el("div","pt",v.paiement))}z.appendChild(c2);
 if(v.conditions&&v.conditions.length){var c3=el("div","card");c3.appendChild(el("div","k",T.conditions));var ul=el("ul","cond");v.conditions.forEach(function(x){ul.appendChild(el("li","pt",x))});c3.appendChild(ul);z.appendChild(c3)}
 var r=el("div","card");r.id="reponse";z.appendChild(r);reponse(r,d);
 var ct=d.contact||{};if(ct.tel||ct.email){var q=el("p","mu");q.appendChild(document.createTextNode(T.question+" "));if(ct.tel){var a=el("a","",ct.tel);a.href="tel:"+ct.tel.replace(/[^+0-9]/g,"");q.appendChild(a)}
  if(ct.email){if(ct.tel)q.appendChild(document.createTextNode(" · "));var b=el("a","",ct.email);b.href="mailto:"+ct.email+"?subject="+encodeURIComponent(T.titre+" "+(v.ref||""));q.appendChild(b)}z.appendChild(q)}
 var p=el("button","lien",T.imprimer);p.type="button";p.onclick=function(){window.print()};z.appendChild(p)}
function reponse(r,d){r.innerHTML="";var x=d.reponse;
 if(x){r.className="card rep"+(x.decision==="accepte"?"":" non");r.appendChild(el("b",x.decision==="accepte"?"ok":"",(x.decision==="accepte"?"✓ "+T.accepte:T.refuse)));
  r.appendChild(el("div","mu",T.le+" "+quand(x.date)+(x.nom?" "+T.par+" "+x.nom:"")+(x.refClient?" · "+T.ref+" "+x.refClient:"")));if(x.decision==="refuse"&&x.motif)r.appendChild(el("div","mu",T.motif+" : "+(T.motifs[x.motif]||x.motif)));
  if(x.mot)r.appendChild(el("p","pt","« "+x.mot+" »"));r.appendChild(el("p","",x.decision==="accepte"?T.merciA:T.merciR));return}
 if(d.perime){r.className="card";r.appendChild(el("b","da",T.perime+" "+jour(d.devis.validite)));r.appendChild(el("p","",T.perime2));return}
 r.className="card";var bs=el("div","boutons"),a=el("button","btn pr",T.accepter),n=el("button","btn",T.refuser);a.type=n.type="button";bs.appendChild(a);bs.appendChild(n);r.appendChild(bs);
 a.onclick=function(){formulaire(r,"accepte")};n.onclick=function(){formulaire(r,"refuse")}}
function champ(f,lib,tag,o){var l=el("label","f",lib),i=document.createElement(tag);for(var k in o)i.setAttribute(k,o[k]);l.appendChild(i);f.appendChild(l);return i}
function formulaire(r,decision){r.innerHTML="";var f=document.createElement("form"),ok=decision==="accepte",nom,refc,motif,mot;
 r.appendChild(el("b","",ok?T.accepter:T.refuser));
 if(ok){nom=champ(f,T.nom,"input",{type:"text",name:"nom",autocomplete:"name",placeholder:T.nomph,maxlength:"80",required:""});refc=champ(f,T.refc,"input",{type:"text",name:"refClient",maxlength:"60",autocomplete:"off"})}
 else{motif=champ(f,T.motif,"select",{name:"motif"});["prix","delai","autre"].forEach(function(k){var o=el("option","",T.motifs[k]);o.value=k;motif.appendChild(o)})}
 mot=champ(f,T.mot,"textarea",{name:"mot",rows:"3",maxlength:"500"});if(ok)f.appendChild(el("p","mu",T.engagement));
 var err=el("div","err");err.setAttribute("role","alert");f.appendChild(err);var bs=el("div","boutons"),e=el("button","btn pr",ok?T.confirmer:T.envoyer),b=el("button","btn",T.retour);b.type="button";b.onclick=function(){reponse(r,D)};bs.appendChild(e);bs.appendChild(b);f.appendChild(bs);r.appendChild(f);
 (nom||motif).focus();
 f.onsubmit=function(ev){ev.preventDefault();if(ok&&nom.value.trim().length<2){err.textContent=T.nomManque;nom.focus();return}err.textContent="";e.disabled=true;e.textContent=T.envoi;
  fetch(location.pathname+"/reponse",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({decision:decision,nom:nom?nom.value:"",refClient:refc?refc.value:"",motif:motif?motif.value:"",mot:mot.value})})
  .then(function(x){return x.json().then(function(j){return{s:x.status,j:j}})}).then(function(x){if(x.s===200||x.s===409){charger();return}if(x.s===410){charger();return}e.disabled=false;e.textContent=ok?T.confirmer:T.envoyer;err.textContent=x.j&&x.j.erreur==="nom"?T.nomManque:T.erreur})
  .catch(function(){e.disabled=false;e.textContent=ok?T.confirmer:T.envoyer;err.textContent=T.erreur})}}
function charger(){fetch(location.pathname+"/donnees").then(function(r){return r.ok?r.json():Promise.reject(r.status)}).then(rendre).catch(function(s){document.getElementById("corps").innerHTML="";var c=el("div","card",s===410?T.expire:T.introuvable);document.getElementById("corps").appendChild(c)})}
charger();`;
  return `${tete}<div class="mu" id="de"></div><h1 id="titre">${echapper(t.titre)}</h1><div class="mu" id="pour"></div><div id="corps"></div>${langues}</main>
<script>var T=${JSON.stringify(t)},L=${JSON.stringify(l === "ar" ? "ar-MA" : l === "en" ? "en-GB" : l)};${script}</script></body></html>`;
}

module.exports = { pageDevis, TEXTES_DEVIS: T };
