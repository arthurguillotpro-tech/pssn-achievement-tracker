// Overlay en jeu, écran compagnon et fenêtre OBS : affichage et notifications.
// Dans l'app : messages d'Electron. Sur l'écran compagnon (navigateur du téléphone) : flux envoyé par le PC.
const ipcRenderer = window.pont || (() => {
  document.body.classList.add("web");
  const ecouteurs = {};
  new EventSource("/flux").onmessage = (m) => { const { canal, donnee } = JSON.parse(m.data); ecouteurs[canal]?.(null, donnee); };
  return { on: (canal, f) => (ecouteurs[canal] = f), send() {} };
})();
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") secourir(e.target); }, true); // image Steam absente : pas d'icône cassée
let jeu = null, revele = false, seuil = 5, reglages = {}; // réglages connus même hors jeu (son, durée des notifications)

// Le cadre de l'icône annonce le trophée à gagner (bronze à diamant).
function icoSucces(s, url, brille) {
  return `<span class="icone-succes p-${s.palier || "bronze"} ${brille ? "brille" : ""}"><img src="${esc(url)}"></span>`;
}

// Compteur d'un succès à paliers (« marquez 100 buts ») : où tu en es, ce qu'il reste, ce que tu as fait depuis le lancement.
function compteur(s) {
  const p = s.progres;
  if (!p || s.fait) return "";
  return `<div class="compteur"><span class="jauge progres"><i style="width:${(p.actuel / p.max) * 100}%"></i></span>
    <span class="chiffres">${nombre(p.actuel)} / ${nombre(p.max)}</span>${p.session ? `<em class="chiffres">+${nombre(p.session)} cette session</em>` : ""}</div>`;
}

// Lignes déjà montrées : seules les nouvelles glissent en place (toutes, en cascade, quand un jeu démarre).
let vus = new Set(), k = 0;
function ligne(s) {
  const flou = s.cache && !s.fait && !revele;
  const neuve = !vus.has(s.id);
  return `<div class="s ${flou ? "flou" : ""} ${neuve ? "entre" : ""}" ${neuve ? `style="--k:${k++}"` : ""}>${icoSucces(s, s.icongray)}
    <div class="txt"><b>${flou ? "Succès caché" : esc(s.nom)}</b><small>${flou ? "Masqué pour ne rien te dévoiler" : esc(s.desc || "Steam ne donne aucune description")}</small>${compteur(s)}</div>
    <span class="pct chiffres" ${PALIERS[s.palier] ? `style="--pc:${PALIERS[s.palier].couleur}"` : ""}>${pctTxt(s.pct)}</span></div>`;
}
let avant = null; // { appid, faits } du dernier affichage, pour animer la jauge et le compteur

function rendu() {
  const hud = document.getElementById("hud");
  if (!jeu) { avant = null; return (hud.innerHTML = `<div class="vide">En attente d'un jeu Steam…</div>`); }
  const tous = jeu.succes;
  const restants = tous.filter((s) => !s.fait).sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0));
  const faits = tous.length - restants.length;
  const epingles = new Set(jeu.epingles || []);
  const ratables = restants.filter((s) => s.ratable); // à faire avant qu'il soit trop tard (donnees/aides.json)
  const cibles = restants.filter((s) => epingles.has(s.id) && !s.ratable); // succès que tu as épinglés depuis F6
  const libres = restants.filter((s) => !epingles.has(s.id) && !s.ratable);
  const tousRares = libres.filter((s) => estRare(s, seuil)).sort((a, b) => a.pct - b.pct);
  // prochains : l'ordre du plan de chasse (fiche 100 %), sinon les plus faciles
  const ordre = jeu.fiche ? new Map(jeu.fiche.plan.flatMap((e) => e.ids).map((id, i) => [id, i])) : null;
  const possibles = libres.filter((s) => !estRare(s, seuil)).sort((a, b) => (ordre ? (ordre.get(a.id) ?? 1e9) - (ordre.get(b.id) ?? 1e9) : 0)), visibles = possibles.filter((s) => revele || !s.cache); // un succès caché n'est pas un objectif : on ne sait pas quoi faire
  const prochains = (visibles.length ? visibles : possibles).slice(0, cibles.length ? 2 : 3);
  const affRatables = ratables.slice(0, 3);
  // rares : cachés de base (touche F4) ; montrés quand même s'il ne reste qu'eux, sinon l'overlay serait vide
  const queRares = !affRatables.length && !cibles.length && !prochains.length;
  const rares = reglages.overlayRares || queRares ? tousRares.slice(0, cibles.length ? 2 : 3) : [];
  const autres = restants.length - affRatables.length - cibles.length - prochains.length - rares.length;
  const nouveauJeu = avant?.appid !== jeu.appid, monte = !nouveauJeu && faits > avant.faits;
  const pctAvant = nouveauJeu ? (faits / tous.length) * 100 : (avant.faits / tous.length) * 100;
  if (nouveauJeu) vus = new Set();
  k = 0;
  const reduit = reglages.overlayReduit, suivant1 = affRatables[0] || cibles[0] || prochains[0] || rares[0];
  hud.classList.toggle("reduit", !!reduit);
  // Logo officiel du jeu ; si Steam n'en a pas, on affiche le nom.
  hud.innerHTML = `
    <div class="tete">
      <img class="logo" src="${esc(jeu.images?.logo || art(jeu.appid, "logo.png"))}" data-secours="voisin">
      <span class="nom large" hidden>${esc(jeu.nom)}</span>
      <span class="compte chiffres"><b>${faits}</b> / ${tous.length}</span>
    </div>
    <div class="avancee"><div class="jauge progres"><i style="width:${pctAvant}%"></i></div><span class="chiffres">${Math.floor((faits / tous.length) * 100)} %</span></div>
    ${jeu.ensembles ? `<div class="ensembles">${jeu.ensembles.map((e) => `<span class="ens ${e.faits === e.total ? "fini" : ""}" title="${esc(e.nom)}">${e.faits === e.total ? icone("ok", 11) : ""}<span>${esc(e.nom)}</span><b class="chiffres">${e.faits}/${e.total}</b></span>`).join("")}</div>` : ""}
    ${!restants.length ? `<h2 class="fini">${icone("ruban", 14)} Jeu terminé à 100 %</h2>` : ""}
    ${reduit ? (suivant1 ? ligne(suivant1) : "") : `
    ${affRatables.length ? `<h2 class="ratables">${icone("alerte", 13)} À ne pas rater${ratables.length > 3 ? `<span>et ${ratables.length - 3} de plus dans l'app</span>` : ""}</h2>${affRatables.map(ligne).join("")}` : ""}
    ${cibles.length ? `<h2 class="epingles">${icone("epingle", 13)} Mes objectifs</h2>${cibles.map(ligne).join("")}` : ""}
    ${prochains.length ? `<h2>${icone(ordre ? "carte" : "fleche", 13)} Prochains succès<span>${ordre ? "selon le plan de chasse" : "les plus faciles d'abord"}</span></h2>${prochains.map(ligne).join("")}` : ""}
    ${rares.length ? `<h2 class="rares">${icone("etoile", 13)} Rares<span>moins de ${seuil} % des joueurs</span></h2>${rares.map(ligne).join("")}` : ""}
    ${maSerie?.semaines > 1 || autres > 0 ? `<div class="pied">${maSerie?.semaines > 1 ? `<span class="serie" title="Semaines d'affilée avec au moins un succès">${icone("flamme", 11)} série de ${maSerie.semaines} semaines</span>` : ""}${autres > 0 ? `<span>${autres} autre${autres > 1 ? "s" : ""} à chasser</span>` : ""}</div>` : ""}`}`;
  vus = new Set((reduit ? [suivant1].filter(Boolean) : [...affRatables, ...cibles, ...prochains, ...rares]).map((s) => s.id));
  // entrée du panneau à l'arrivée d'un jeu ; jauge et compteur qui avancent quand un succès tombe
  if (nouveauJeu) { hud.classList.remove("arrive"); void hud.offsetWidth; hud.classList.add("arrive"); }
  if (monte) {
    hud.querySelector(".compte b")?.classList.add("monte");
    requestAnimationFrame(() => requestAnimationFrame(() => { const b = hud.querySelector(".avancee .jauge > i"); if (b) b.style.width = (faits / tous.length) * 100 + "%"; }));
  }
  avant = { appid: jeu.appid, faits };
}

// ---------- notifications (contenu, styles et file d'attente : notif.js) ----------
const notifs = fileNotif(document.getElementById("toast"), () => reglages), file = notifs.file;
const notifier = (canal) => (_, n) => notifs.ajouter({ ...n, canal });

ipcRenderer.on("echelle", (_, f) => { document.body.style.zoom = f; document.body.style.setProperty("--zoom", f); }); // taille choisie × taille de l'écran (jamais envoyée à OBS)
ipcRenderer.on("jeu", (_, j) => {
  jeu = j;
  if (!j && !document.body.classList.contains("web")) return; // fin de partie : l'overlay s'efface avec son contenu, sans repasser par « En attente d'un jeu »
  if (j) {
    reglages = j.reglages;
    document.body.classList.toggle("peu-anim", j.reglages.animations === "reduit");
    seuil = j.reglages.seuil;
    document.documentElement.style.setProperty("--opa", j.reglages.opacite);
    document.body.classList.toggle("bas", j.reglages.position.startsWith("bas")); document.body.classList.toggle("gauche", j.reglages.position.endsWith("gauche"));
    document.body.style.setProperty("--bord-ecran", j.reglages.position.endsWith("gauche") ? -1 : 1);
    placerNotif(document.body, j.reglages.position);
    appliquerTheme(j.reglages.palette || "auto", j.couleurs); // Auto : couleurs du logo du jeu
  }
  rendu();
});
ipcRenderer.on("reglages", (_, r) => { reglages = r; document.body.classList.toggle("peu-anim", r.animations === "reduit"); });
setInterval(() => battement(true), 4000); // l'overlay n'a jamais le focus : le battement ne dépend que de ce qui est affiché
let maSerie = null;
ipcRenderer.on("passione", (_, p) => { const avant = maSerie?.semaines; maSerie = p?.series?.[p.moi] || null; if (maSerie?.semaines !== avant) rendu(); });
const OBS = location.pathname === "/obs", OBS_PANNEAU = OBS && new URLSearchParams(location.search).has("panneau");
if (OBS) document.body.classList.add("obs", ...(OBS_PANNEAU ? [] : ["seul-toast"]));
ipcRenderer.on("seul-toast", (_, v) => { if (!OBS) document.body.classList.toggle("seul-toast", v); });
ipcRenderer.on("reveler", () => { revele = !revele; rendu(); });
ipcRenderer.on("epingles", (_, e) => { if (jeu && jeu.appid === e.appid) { jeu.epingles = e.liste; rendu(); } });
ipcRenderer.on("erreur", (_, m) => {
  document.getElementById("hud").innerHTML = `<div class="err">${esc(m)}</div><div class="pied">Vérifie ta connexion internet, puis ta clé API Steam dans les Réglages de l'app.</div>`;
});
for (const canal of ["debloque", "ami-rare", "rang", "ensemble", "depasse", "bravo", "objectif", "palier"]) ipcRenderer.on(canal, notifier(canal)); // fenêtre OBS
ipcRenderer.on("notif", (_, n) => notifs.ajouter(n)); // overlay : le moteur ne l'envoie que si elle doit s'afficher
ipcRenderer.on("notifs-vider", () => notifs.arreter());
// petit mot après une touche : sans son, deux secondes ; le dernier remplace le précédent
let finNote;
ipcRenderer.on("note", (_, n) => {
  const e = document.getElementById("note");
  e.innerHTML = `${icone(n.ic, 14)}<span>${esc(n.texte)}</span>`; e.classList.add("vue");
  clearTimeout(finNote); finNote = setTimeout(() => e.classList.remove("vue"), 2300);
});
