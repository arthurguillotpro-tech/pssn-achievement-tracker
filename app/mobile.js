// L'app sur téléphone et tablette. Page servie par ton PC (compagnon.js), sans rien à installer.
// Trois pages (jeu, amis, moi) et une fiche de succès : en bas sur un téléphone, à droite sur une tablette.
const $ = (id) => document.getElementById(id);
const memo = (() => { try { return JSON.parse(localStorage.getItem("pssn")) || {}; } catch { return {}; } })();
const etat = { jeu: null, amis: null, moi: null, reglages: {}, autre: null, charge: null, recu: false, vue: ["jeu", "amis", "moi"].includes(memo.vue) ? memo.vue : "jeu", filtre: "afaire", cherche: "", choix: null, reveles: new Set(), ouverte: false };
const pref = { vibrer: true, son: false, eveil: false, grand: false, ...memo.pref };
const garder = () => { try { localStorage.setItem("pssn", JSON.stringify({ vue: etat.vue, pref })); } catch {} };
const nb = (n, mot, pluriel) => `${nombre(n)} ${n > 1 ? pluriel || mot + "s" : mot}`;
const ilYa = (ts) => { const m = Math.max(1, Math.round((Date.now() / 1000 - ts) / 60)), j = Math.round(m / 1440); return m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : j < 60 ? `il y a ${j} j` : j < 700 ? `il y a ${Math.round(j / 30.44)} mois` : `il y a ${Math.round(j / 365.25)} ans`; };
const jeuVu = () => etat.autre || etat.jeu;
const large = matchMedia("(min-width: 900px) and (min-height: 521px)"); // tablette : la fiche reste ouverte à droite
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") secourir(e.target); }, true);

// Ne change une zone que si son contenu a changé : le défilement et les images restent en place.
const pose = {};
function mettre(id, html) { if (pose[id] === html) return; pose[id] = html; $(id).innerHTML = html; }

// ---------- liaison avec le PC ----------
let flux = null, dernierSigne = 0, dejaRelie = false;
function relier() {
  flux?.close();
  dernierSigne = Date.now();
  flux = new EventSource("/flux");
  flux.onmessage = (m) => {
    dernierSigne = Date.now(); liaison(true);
    let x; try { x = JSON.parse(m.data); } catch { return; }
    recevoir(x.canal, x.donnee);
  };
  flux.onerror = async () => {
    liaison(false);
    if (flux.readyState !== EventSource.CLOSED) return; // le navigateur réessaie tout seul
    const r = await fetch("/api/vie").catch(() => null); // refusé : le code a changé sur le PC
    if (r?.status === 401) { flux = null; document.body.classList.add("coupe"); mettre("vue", vide("Ce téléphone n'est plus relié", "Rescanne le QR code sur ton PC : Réglages, Téléphone.")); }
  };
}
function liaison(ok) {
  if (ok) dejaRelie = true;
  $("liaison").className = ok ? "" : "vue";
  $("liaison").textContent = dejaRelie ? "Connexion au PC perdue, je réessaie…" : "Connexion au PC…";
}
// Un téléphone verrouillé coupe la liaison sans prévenir : on la refait dès qu'on revient, ou si le PC ne donne plus signe de vie.
const surveiller = () => { if (!document.hidden && flux !== undefined && Date.now() - dernierSigne > 45000 && !document.body.classList.contains("coupe")) { liaison(false); relier(); } };
setInterval(surveiller, 5000);
document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (Date.now() - dernierSigne > 22000 || flux?.readyState === EventSource.CLOSED) relier(); veiller(); });
addEventListener("online", () => relier());

function recevoir(canal, d) {
  if (canal === "vie") return;
  if (canal === "etat") { Object.assign(etat, d, { recu: true }); if (etat.autre) ouvrirJeu(etat.autre.appid, true); return rendre(); }
  if (canal in { amis: 1, moi: 1, reglages: 1 }) { etat[canal] = d; return rendre(); }
  if (canal === "jeu") {
    const change = etat.jeu?.appid !== d?.appid;
    etat.jeu = d;
    if (change) { etat.reveles.clear(); if (d) { etat.autre = null; etat.vue = "jeu"; fermerFiche(); } }
    else if (etat.autre?.appid === d?.appid) etat.autre = null;
    return rendre();
  }
  const n = annonceDe(canal, d); if (n) annoncer(n);
}
async function agir(type, plus = {}) {
  const r = await fetch("/api/action", { method: "POST", headers: { "Content-Type": "application/json", "X-PSSN": "1" }, body: JSON.stringify({ type, ...plus }) }).catch(() => null);
  if (!r?.ok) annoncer({ titre: "Ton PC n'a pas répondu", sous: "Vérifie que l'app est ouverte.", ic: "alerte", couleur: "#ff9b9b", court: true });
  return !!r?.ok;
}
async function ouvrirJeu(appid, silencieux = false) {
  if (etat.jeu?.appid === appid) { etat.autre = null; etat.vue = "jeu"; return rendre(); }
  if (!silencieux) { etat.charge = appid; rendre(); }
  const r = await fetch(`/api/jeu/${appid}`).catch(() => null), j = r?.ok ? await r.json().catch(() => null) : null;
  if (!silencieux) etat.charge = null;
  if (j) { etat.autre = j; if (!silencieux) Object.assign(etat, { vue: "jeu", filtre: "afaire", cherche: "", choix: null }); }
  else if (!silencieux) annoncer({ titre: "Impossible d'ouvrir ce jeu", sous: "Steam ne répond pas pour l'instant.", ic: "alerte", couleur: "#ff9b9b", court: true });
  rendre();
  if (j && !silencieux) document.querySelector(".defile")?.scrollTo(0, 0);
}

// ---------- pages ----------
const vide = (titre, texte) => `<div class="defile"><div class="vide"><strong>${titre}</strong>${texte}</div></div>`;
const flou = (s) => s.cache && !s.fait && !etat.reveles.has(s.id);
const plan = (j) => new Map((j.fiche?.plan || []).flatMap((e) => e.ids).map((id, i) => [id, i]));
const FILTRES = {
  afaire: ["À faire", (t, j) => { const ep = new Set(j.epingles), o = plan(j); return t.filter((s) => !s.fait).sort((a, b) => ep.has(b.id) - ep.has(a.id) || !!b.ratable - !!a.ratable || (o.get(a.id) ?? 1e9) - (o.get(b.id) ?? 1e9) || (b.pct ?? 0) - (a.pct ?? 0)); }],
  objectifs: ["Mes objectifs", (t, j) => t.filter((s) => !s.fait && j.epingles.includes(s.id))],
  ratables: ["À ne pas rater", (t) => t.filter((s) => !s.fait && s.ratable)],
  caches: ["Cachés", (t) => t.filter((s) => !s.fait && s.cache)],
  faits: ["Débloqués", (t) => t.filter((s) => s.fait).sort((a, b) => b.quand - a.quand)],
  tous: ["Tous", (t) => [...t].sort((a, b) => a.fait - b.fait || (b.pct ?? 0) - (a.pct ?? 0))],
};
const sansAccent = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const listeVue = (j) => { const q = sansAccent(etat.cherche); return FILTRES[etat.filtre][1](j.succes, j).filter((s) => !q || (!flou(s) && sansAccent(`${s.nom} ${s.desc}`).includes(q))); };
const icone2 = (s) => `<span class="icone-succes p-${s.palier || "bronze"} ${s.fait ? "" : "fade"}"><img src="${esc(s.fait ? s.icon : s.icongray || s.icon)}" alt="" loading="lazy" decoding="async"></span>`;
const compteur = (s) => (s.progres && !s.fait ? `<span class="compteur"><span class="jauge progres"><i style="width:${Math.min(100, (s.progres.actuel / s.progres.max) * 100)}%"></i></span><span class="chiffres">${nombre(s.progres.actuel)}/${nombre(s.progres.max)}</span></span>` : "");
const anneau = (p) => { const c = 2 * Math.PI * 34; return `<div class="anneau"><svg viewBox="0 0 78 78"><circle class="fond-anneau" cx="39" cy="39" r="34"/><circle class="val" cx="39" cy="39" r="34" stroke-dasharray="${c * p} ${c}"/></svg><b class="chiffres">${Math.floor(p * 100)}<small>%</small></b></div>`; };

function pageJeu() {
  const j = jeuVu();
  if (!j) return pageSansJeu();
  const faits = j.succes.filter((s) => s.fait).length, liste = listeVue(j), ep = new Set(j.epingles);
  const reste = j.succes.length - faits;
  return `<section class="tete-jeu" style="--art:url('${j.images.header}')"><div class="tete-fond"></div>
      ${etat.autre ? `<button class="puce-retour" data-direct>${icone("retour", 15)} ${etat.jeu ? `Revenir à ${esc(etat.jeu.nom)}` : "Retour"}</button>` : `<span class="puce-direct"><i></i>En direct</span>`}
      <div class="tete-bas"><div class="tete-nom"><img class="logo" src="${j.images.logo}" alt="${esc(j.nom)}" data-secours="voisin"><h1 class="large" hidden>${esc(j.nom)}</h1>
        <p><b class="chiffres">${faits}</b> sur ${j.succes.length} succès${reste ? "" : ", terminé !"}</p></div>${anneau(j.succes.length ? faits / j.succes.length : 0)}</div>
      ${j.ensembles ? `<div class="ensembles">${j.ensembles.map((e) => `<span class="${e.faits === e.total ? "fini" : ""}">${esc(e.nom)} <b class="chiffres">${e.faits}/${e.total}</b></span>`).join("")}</div>` : ""}</section>
    <section class="colonne-liste"><div class="outils">
        <label class="choix-filtre"><select id="filtre" aria-label="Afficher">${Object.entries(FILTRES).map(([k, [nom, f]]) => `<option value="${k}" ${k === etat.filtre ? "selected" : ""}>${nom} (${f(j.succes, j).length})</option>`).join("")}</select>${icone("bas", 16)}</label>
        <label class="recherche">${icone("chercher", 16)}<input id="cherche" type="search" placeholder="Chercher" value="${esc(etat.cherche)}" autocomplete="off" spellcheck="false" enterkeyhint="search"></label></div>
      <div class="liste" id="liste">${lignes(j, liste, ep)}</div></section>`;
}
function lignes(j, liste, ep = new Set(j.epingles)) {
  return liste.map((s) => { const f = flou(s); return `<button class="succes ${s.fait ? "fait" : ""} ${f ? "flou" : ""} ${s.id === etat.choix ? "choisi" : ""}" data-succes="${esc(s.id)}">${icone2(s)}
    <span class="texte"><b>${f ? "Succès caché" : esc(s.nom)}</b><small>${f ? "Touche pour voir" : esc(s.desc || "Steam ne donne aucune description.")}</small>${f ? "" : compteur(s)}
      ${ep.has(s.id) && !s.fait ? `<em class="objectif">${icone("epingle", 12)} Objectif</em>` : ""}${s.ratable && !s.fait ? `<em class="ratable">${icone("alerte", 12)} À ne pas rater</em>` : ""}</span>
    <span class="rarete">${gemme(s.palier)}<small class="chiffres">${s.fait ? icone("ok", 14) : pctTxt(s.pct)}</small></span></button>`; }).join("")
    || `<div class="vide">${etat.cherche ? `Aucun succès ne contient « ${esc(etat.cherche)} ».` : etat.filtre === "objectifs" ? "Pas encore d'objectif. Ouvre un succès et touche « Épingler » : il s'affiche en premier ici et dans l'overlay." : etat.filtre === "afaire" ? "<strong>Tout est débloqué</strong>Ce jeu est terminé à 100 %." : "Aucun succès ici."}</div>`;
}
const vignette = (g) => `<button class="jeu" data-ouvrir-jeu="${g.appid}"><img src="/img/${g.appid}/header" alt="" loading="lazy"><span class="texte"><b>${esc(g.nom)}</b><small>${etat.charge === g.appid ? "Ouverture…" : `${nb(g.restants, "succès", "succès")} à débloquer`}</small><span class="compteur"><span class="jauge progres"><i style="width:${g.pct}%"></i></span><span class="chiffres">${Math.floor(g.pct)} %</span></span></span></button>`;
function pageSansJeu() {
  if (!etat.recu) return vide("Connexion à ton PC…", "Garde l'app ouverte sur ton PC, et le téléphone sur le même Wi-Fi.");
  const m = etat.moi || {};
  return `<div class="defile"><header class="titre"><h1 class="large">Aucun jeu lancé</h1><p>Lance un jeu sur ton PC : ses succès s'affichent ici tout seuls. En attendant, prépare ta prochaine partie.</p></header><div class="cartes">
    ${m.reprendre?.length ? `<section class="carte"><h2>${icone("lecture", 16)} Reprendre</h2>${m.reprendre.map(vignette).join("")}</section>` : ""}
    ${m.presque?.length ? `<section class="carte"><h2>${icone("ruban", 16)} À portée de main</h2>${m.presque.map(vignette).join("")}</section>` : ""}</div></div>`;
}

const avatar = (m, t = 40) => `<span class="avatar" style="--t:${t}px">${m.avatar ? `<img src="${esc(m.avatar)}" alt="" loading="lazy">` : ""}${m.jeu ? '<i class="en-jeu"></i>' : m.enLigne ? "<i></i>" : ""}</span>`;
function pageAmis() {
  const a = etat.amis; if (!a) return vide("Pas encore d'amis", "Choisis tes amis Steam à suivre sur ton PC, page Amis.");
  const autres = a.membres.filter((m) => !m.moi), jouent = autres.filter((m) => m.jeu), classe = a.membres.filter((m) => m.points != null).sort((x, y) => y.points - x.points);
  return `<div class="defile"><header class="titre"><h1 class="large">Amis</h1><p>${jouent.length ? `${nb(jouent.length, "joue", "jouent")} en ce moment` : "Personne ne joue en ce moment"}${autres.some((m) => m.enLigne) ? `, ${nb(autres.filter((m) => m.enLigne).length, "en ligne", "en ligne")}` : ""}.</p></header><div class="cartes">
    ${jouent.length ? `<section class="carte"><h2>${icone("lecture", 16)} En ce moment</h2>${jouent.map((m) => `<div class="ligne">${avatar(m)}<span class="texte"><b>${esc(m.nom)}</b><small class="vert">${esc(m.jeu)}</small></span>${m.jeuId ? `<img class="mini-jeu" src="/img/${m.jeuId}/header" alt="" loading="lazy" data-secours="retirer">` : ""}</div>`).join("")}</section>` : ""}
    <section class="carte"><h2>${icone("ruban", 16)} Derniers succès</h2>${a.fil.map((e) => `<div class="ligne"><span class="icone-succes p-${e.palier || palierDuPct(e.pct)}">${e.icone ? `<img src="${esc(e.icone)}" alt="" loading="lazy">` : gemme(e.palier || palierDuPct(e.pct))}</span><span class="texte"><b>${esc(e.succes || "Un trophée")}</b><small>${esc(e.nom)} · ${esc(e.jeu)} · ${ilYa(e.quand)}</small>${e.cachee || e.desc ? `<small class="quoi-faire">${e.cachee ? "Succès caché, pour ne rien te dévoiler" : esc(e.desc)}</small>` : ""}</span></div>`).join("") || `<p class="rien">Rien de neuf ces derniers jours.</p>`}</section>
    <section class="carte"><h2>${icone("trophee", 16)} Classement</h2>${classe.map((m, i) => `<div class="ligne ${m.moi ? "moi" : ""}"><span class="place chiffres">${i + 1}</span>${avatar(m, 36)}<span class="texte"><b>${esc(m.nom)}</b><small>${m.niveau != null ? `${badgeRang(m.niveau, 18)} ${rangPrecis(m.points).complet}` : ""}</small></span><b class="points chiffres">${nombre(m.points)}</b></div>`).join("")}</section></div></div>`;
}

const interrupteur = (attr, on, titre, aide) => `<button class="reglage" ${attr} role="switch" aria-checked="${!!on}"><span class="texte"><b>${titre}</b><small>${aide}</small></span><span class="interrupteur ${on ? "on" : ""}"></span></button>`;
function pageMoi() {
  const m = etat.moi, r = etat.reglages; if (!m) return vide("Connexion à ton PC…", "");
  const moi = etat.amis?.membres.find((x) => x.moi), g = m.rang, rg = rangPrecis(m.points);
  return `<div class="defile"><div class="cartes">
    <section class="carte profil">${badgeRang(g.niveau, 84)}<div><h1 class="large">${esc(moi?.nom || g.nom)}</h1><p>${rg.complet} · <b class="chiffres">${nombre(m.points)}</b> points</p>
      ${rg.prochain ? `<span class="jauge progres"><i style="width:${rg.pct}%"></i></span><small>${rg.prochain.nom} dans ${nombre(rg.prochain.reste)} points</small>` : "<small>Le rang le plus haut</small>"}</div></section>
    <section class="carte trio"><div><b class="chiffres">${m.serie?.semaines || 0}</b><small>${m.serie?.semaines > 1 ? "semaines" : "semaine"} d'affilée</small></div>
      <div><b class="chiffres">${m.saison?.place ? `${m.saison.place}<sup>${m.saison.place === 1 ? "er" : "e"}</sup>` : "–"}</b><small>ce mois-ci</small></div><div><b class="chiffres">${m.finis || 0}</b><small>${m.finis > 1 ? "jeux" : "jeu"} à 100 %</small></div></section>
    ${m.objectif ? `<section class="carte"><h2>${icone("amis", 16)} Objectif du groupe</h2><span class="jauge progres"><i style="width:${Math.min(100, (m.objectif.total / m.objectif.cible) * 100)}%"></i></span><p class="note-objectif">${m.objectif.atteint ? "<b>Atteint cette semaine !</b>" : `<b class="chiffres">${nombre(m.objectif.total)}</b> points sur ${nombre(m.objectif.cible)} cette semaine.`} Ta part : <b class="chiffres">${nombre(m.objectif.part)}</b>.</p></section>` : ""}
    <section class="carte"><h2>${icone("ecran", 16)} Sur ton PC</h2>
      ${interrupteur('data-action="overlay"', r.overlay, "Overlay affiché", "Ta liste de succès par-dessus le jeu")}${interrupteur('data-action="reduit"', r.reduit, "Overlay réduit", "Juste la progression et un objectif")}
      ${interrupteur('data-action="rares"', r.rares, "Succès rares", "Dans l'overlay")}${interrupteur('data-action="silence"', r.silence, "Ne pas déranger", "Plus de notification à l'écran du PC. Ce téléphone les reçoit toujours.")}</section>
    <section class="carte"><h2>${icone("telephone", 16)} Ce téléphone</h2>
      ${interrupteur('data-pref="eveil"', pref.eveil, "Garder l'écran allumé", "Pratique posé à côté du clavier")}${"vibrate" in navigator ? interrupteur('data-pref="vibrer"', pref.vibrer, "Vibrer", "À chaque succès") : ""}
      ${interrupteur('data-pref="son"', pref.son, "Son", "Le carillon des trophées, ici aussi")}${interrupteur('data-pref="grand"', pref.grand, "Texte plus grand", "Pour lire de loin")}</section></div></div>`;
}

// ---------- fiche d'un succès ----------
function fiche() {
  const j = jeuVu(), s = j?.succes.find((x) => x.id === etat.choix);
  if (!s) return "";
  const p = PALIERS[s.palier] || PALIERS.bronze, tete = `<div class="poignee"></div><button class="fermer" data-fermer-fiche aria-label="Fermer">${icone("fermer", 18)}</button>`;
  if (flou(s)) return `${tete}<div class="fiche-corps cachee">${gemme("cache", "grand")}<h2 class="large">Succès caché</h2><p>Son nom ou sa description peuvent dévoiler l'histoire du jeu.</p><button class="bouton" data-reveler>${icone("oeil", 16)} Voir quand même</button></div>`;
  const q = encodeURIComponent(`${j.nom} ${s.nomEn || s.nom} achievement`), ep = j.epingles.includes(s.id);
  return `${tete}<div class="fiche-corps" style="--p:${p.couleur}"><div class="fiche-tete">${icone2({ ...s, fait: true })}<div><span class="palier">Trophée ${p.article} · ${s.points ?? p.points} points</span><h2 class="large">${esc(s.nom)}</h2></div></div>
    <p>${esc(s.desc || "Steam ne donne aucune description pour ce succès. Une vidéo t'aidera.")}</p>
    ${s.fait ? `<p class="etat-succes">${icone("ok", 16)} Débloqué${s.quand ? ` le ${new Date(s.quand * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : ""}</p>` : compteur(s) ? `<div class="bloc">${compteur(s)}</div>` : ""}
    ${s.ratable && !s.fait ? `<div class="bloc alerte"><b>${icone("alerte", 15)} À ne pas rater</b>Il peut devenir impossible à obtenir si tu avances trop dans le jeu.</div>` : ""}
    ${s.aide ? `<div class="bloc"><b>Astuce</b>${touchesDansTexte(esc(s.aide), etat.reglages.manette)}</div>` : ""}
    <div class="bloc">${esc(phraseRarete(s, etat.reglages.seuil))}.<span class="jauge"><i style="width:${s.pct ?? 0}%;background:var(--p)"></i></span></div>
    <div class="actions"><a class="bouton" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener noreferrer">${icone("lecture", 16)} Vidéo</a>
      <a class="bouton second" href="https://www.google.com/search?q=${q}+guide" target="_blank" rel="noopener noreferrer">${icone("lien", 16)} Guide</a>
      ${s.fait ? "" : `<button class="bouton second large-bouton" data-epingler>${icone("epingle", 16)} ${ep ? "Retirer des objectifs" : "Épingler dans l'overlay"}</button>`}</div></div>`;
}
function ouvrirFiche(id) {
  etat.choix = id;
  if (!large.matches && !etat.ouverte) { etat.ouverte = true; history.pushState({ fiche: 1 }, ""); } // le bouton Retour du téléphone ferme la fiche
  rendre(); $("fiche").scrollTo(0, 0);
}
function fermerFiche(parRetour = false) { if (!etat.ouverte) return; etat.ouverte = false; if (!parRetour) history.back(); rendre(); }
addEventListener("popstate", () => fermerFiche(true));
large.addEventListener("change", () => { if (large.matches) etat.ouverte = false; rendre(); });
// glisser la fiche vers le bas la ferme
let departY = null;
$("fiche").addEventListener("touchstart", (e) => { departY = !large.matches && $("fiche").scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
$("fiche").addEventListener("touchmove", (e) => { if (departY == null) return; const d = e.touches[0].clientY - departY; $("fiche").style.transition = "none"; $("fiche").style.transform = d > 0 ? `translateY(${d}px)` : ""; }, { passive: true });
$("fiche").addEventListener("touchend", (e) => { if (departY == null) return; const d = e.changedTouches[0].clientY - departY; departY = null; $("fiche").style.transition = ""; $("fiche").style.transform = ""; if (d > 90) fermerFiche(); });

// ---------- rendu ----------
const PAGES = [["jeu", "trophee", "Succès", pageJeu], ["amis", "amis", "Amis", pageAmis], ["moi", "graphique", "Moi", pageMoi]];
let teinte = "", affichee = "";
function rendre() {
  const j = jeuVu(), t = JSON.stringify([etat.reglages.palette, j?.couleurs]);
  if (t !== teinte) { teinte = t; appliquerTheme(etat.reglages.palette || "auto", j?.couleurs); }
  document.documentElement.classList.toggle("grand", pref.grand);
  document.body.classList.toggle("peu-anim", etat.reglages.animations === "reduit");
  $("fond").style.backgroundImage = j?.fond ? `url('${j.fond}')` : "";
  if (large.matches && etat.vue === "jeu" && j && !j.succes.some((s) => s.id === etat.choix)) etat.choix = listeVue(j)[0]?.id || null;
  const saisie = document.activeElement?.id === "cherche" ? $("cherche").selectionStart : null, haut = document.querySelector(".defile, .liste")?.scrollTop || 0, memePage = affichee === `${etat.vue}|${j?.appid}|${etat.filtre}`;
  affichee = `${etat.vue}|${j?.appid}|${etat.filtre}`;
  document.body.classList.toggle("avec-jeu", etat.vue === "jeu" && !!j);
  if (!document.body.classList.contains("coupe")) mettre("vue", PAGES.find(([k]) => k === etat.vue)[3]());
  if (saisie != null && $("cherche")) { $("cherche").focus(); $("cherche").setSelectionRange(saisie, saisie); }
  const zone = document.querySelector(".defile, .liste"); if (zone && memePage && zone.scrollTop !== haut) zone.scrollTop = haut;
  mettre("fiche", etat.vue === "jeu" ? fiche() : "");
  document.body.classList.toggle("fiche-ouverte", etat.ouverte && etat.vue === "jeu");
  const jouent = etat.amis?.membres.filter((m) => !m.moi && m.jeu).length || 0;
  mettre("nav", PAGES.map(([k, ic, nom]) => `<button data-vue="${k}" ${etat.vue === k ? 'aria-current="page"' : ""}>${icone(ic, 22)}<span>${nom}</span>${k === "amis" && jouent ? `<i class="chiffres">${jouent}</i>` : ""}</button>`).join(""));
  garder();
}

document.addEventListener("click", async (e) => {
  const t = (s) => e.target.closest(s); let el;
  if ((el = t("[data-vue]"))) { fermerFiche(); etat.vue = el.dataset.vue; rendre(); return document.querySelector(".defile")?.scrollTo(0, 0); }
  if (t("[data-fermer-fiche]")) return fermerFiche();
  if ((el = t("[data-succes]"))) return ouvrirFiche(el.dataset.succes);
  if (t("[data-reveler]")) { etat.reveles.add(etat.choix); return rendre(); }
  if (t("[data-direct]")) { etat.autre = null; etat.choix = null; return rendre(); }
  if ((el = t("[data-ouvrir-jeu]"))) return ouvrirJeu(Number(el.dataset.ouvrirJeu));
  if (t("[data-epingler]")) {
    const j = jeuVu(), id = etat.choix, avait = j.epingles.includes(id);
    if (!(await agir("epingler", { appid: j.appid, succes: id }))) return;
    j.epingles = avait ? j.epingles.filter((x) => x !== id) : [...j.epingles, id]; // affiché tout de suite ; le PC confirme juste après
    vibrer(12); return rendre();
  }
  if ((el = t("[data-action]"))) { vibrer(12); return agir(el.dataset.action); }
  if ((el = t("[data-pref]"))) {
    const k = el.dataset.pref; pref[k] = !pref[k]; vibrer(12);
    if (k === "eveil") veiller(); if (k === "son" && pref.son) jouerSon("or");
    return rendre();
  }
  if (t("#annonce")) finirAnnonce();
});
document.addEventListener("change", (e) => { if (e.target.id === "filtre") { etat.filtre = e.target.value; etat.choix = null; rendre(); $("liste")?.scrollTo(0, 0); } });
let attenteCherche;
document.addEventListener("input", (e) => { if (e.target.id !== "cherche") return; etat.cherche = e.target.value; clearTimeout(attenteCherche); attenteCherche = setTimeout(rendre, 140); });

// ---------- écran allumé ----------
let verrou = null;
async function veiller() {
  const v = $("eveil");
  if (!pref.eveil) { verrou?.release().catch(() => {}); verrou = null; return v.pause(); }
  if ("wakeLock" in navigator) { try { verrou = await navigator.wakeLock.request("screen"); return; } catch {} }
  v.play().catch(() => {}); // refusé tant qu'on n'a pas touché la page : on réessaie au premier toucher
}
$("eveil").addEventListener("ended", () => { if (pref.eveil) { $("eveil").currentTime = 0; $("eveil").play().catch(() => {}); } }); // pas de « loop » : une vidéo en boucle n'empêche pas la veille sur iPhone
document.addEventListener("pointerup", () => { if (pref.eveil && $("eveil").paused && !verrou) veiller(); });

// ---------- notifications ----------
const vibrer = (m) => { if (pref.vibrer) try { navigator.vibrate?.(m); } catch {} };
function annonceDe(canal, n) {
  if (!n) return null;
  const p = PALIERS[n.palier] || PALIERS.bronze;
  if (canal === "debloque") return { titre: n.nom, sous: n.desc || `Trophée ${p.article}`, quoi: `Trophée ${p.article}, +${n.points ?? p.points} points`, couleur: p.couleur, image: n.icon || n.icone, palier: n.palier, son: n.palier, fort: true };
  if (canal === "ami-rare") return { quoi: n.platine ? `${n.nom} a fini un jeu à 100 %` : n.groupe ? `${n.nom} a eu ${n.groupe} trophées` : `${n.nom} a eu un trophée ${p.article}`, titre: n.platine || n.groupe ? n.jeu : n.succes, sous: n.platine ? `${n.total} succès sur ${n.total}` : n.jeu, detail: n.platine || n.groupe ? "" : n.cachee ? "Succès caché, pour ne rien te dévoiler." : n.desc, couleur: n.platine ? "var(--bleu)" : p.couleur, image: n.avatar, palier: n.platine ? "diamant" : n.palier, son: "ami" };
  if (canal === "rang") return { quoi: "Nouveau rang", titre: n.nom, sous: n.nomSuivant ? `Prochain : ${n.nomSuivant} à ${nombre(n.suivant)} points` : "Le rang le plus haut. Respect.", couleur: "#ffcc33", rang: n.niveau, son: "rang", fort: true };
  if (canal === "ensemble") return { quoi: "Terminé à 100 %", titre: n.nom, sous: n.jeu, couleur: "var(--bleu)", ic: "ruban", son: "rang", fort: true };
  if (canal === "depasse") return { quoi: "Classement", titre: n.sens === "moi" ? `Tu passes devant ${n.nom}` : `${n.nom} te dépasse`, sous: `${nombre(n.moi)} points pour toi, ${nombre(n.points)} pour ${n.nom}`, couleur: "var(--bleu)", image: n.avatar, son: "ami" };
  if (canal === "objectif") return { quoi: "Objectif du groupe atteint", titre: `${nombre(n.total)} points à ${n.joueurs}`, sous: n.suite > 1 ? `${n.suite}e semaine réussie d'affilée` : "Bien joué, tout le monde !", couleur: "#ffcc33", palier: "or", son: "rang", fort: true };
  if (canal === "palier") return { quoi: "Nouveau palier", titre: n.nom, sous: n.prochain ? `${n.prochain.nom} dans ${nombre(n.prochain.reste)} points` : "", couleur: "var(--bleu)", rang: n.niveau, son: "argent" };
  if (canal === "bravo") return { quoi: "Bravo !", titre: phraseBravo(n), sous: `Pour « ${n.succes} »${n.jeu ? `, ${n.jeu}` : ""}`, couleur: "#ffcc33", image: n.avatar, son: "ami" };
  if (canal === "erreur") return { titre: "Souci sur ton PC", sous: String(n), couleur: "#ff9b9b", ic: "alerte" };
  return null;
}
const attente = []; let enCours = false, minuteurAnnonce;
function annoncer(n) { attente.push(n); if (attente.length > 8) attente.splice(0, attente.length - 8); if (!enCours) suivante(); }
function suivante() {
  const n = attente.shift(); if (!n) { enCours = false; return; }
  enCours = true;
  const e = $("annonce");
  e.innerHTML = `<div class="carton" style="--p:${n.couleur}">${n.rang != null ? badgeRang(n.rang, 56) : n.image ? `<img class="${n.son === "ami" ? "rond" : ""}" src="${esc(n.image)}" alt="">` : `<span class="rond-icone">${icone(n.ic || "cloche", 24)}</span>`}
    <span class="texte">${n.quoi ? `<em>${esc(n.quoi)}</em>` : ""}<b class="large">${esc(n.titre)}</b>${n.sous ? `<small>${esc(n.sous)}</small>` : ""}${n.detail ? `<small class="fait-quoi">${esc(n.detail)}</small>` : ""}</span>${n.palier ? gemme(n.palier, "moyen", true) : ""}${attente.length ? `<i class="chiffres">+${attente.length}</i>` : ""}</div>`;
  e.classList.add("vue");
  if (!document.hidden) { vibrer(n.fort ? [40, 60, 90] : 30); if (pref.son && n.son) jouerSon(n.son); }
  setTimeout(() => battement(true), 500);
  clearTimeout(minuteurAnnonce); minuteurAnnonce = setTimeout(finirAnnonce, n.court ? 3000 : 6000);
}
function finirAnnonce() { clearTimeout(minuteurAnnonce); $("annonce").classList.remove("vue"); setTimeout(suivante, 260); }

setInterval(() => battement(), 4000);
rendre(); relier(); veiller();
