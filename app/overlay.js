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
    <div class="txt"><b>${esc(s.nom)}</b><small>${esc(s.desc || "Succès caché")}</small>${compteur(s)}</div>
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
  const prochains = libres.filter((s) => !estRare(s, seuil)).sort((a, b) => (ordre ? (ordre.get(a.id) ?? 1e9) - (ordre.get(b.id) ?? 1e9) : 0)).slice(0, cibles.length ? 2 : 3);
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
    ${affRatables.length ? `<h2 class="ratables">${icone("alerte", 13)} À ne pas rater${ratables.length > 3 ? `<span>et ${ratables.length - 3} de plus dans F6</span>` : ""}</h2>${affRatables.map(ligne).join("")}` : ""}
    ${cibles.length ? `<h2 class="epingles">${icone("epingle", 13)} Mes objectifs</h2>${cibles.map(ligne).join("")}` : ""}
    ${prochains.length ? `<h2>${icone(ordre ? "carte" : "fleche", 13)} Prochains objectifs<span>${ordre ? "selon le plan de chasse" : "les plus faciles d'abord"}</span></h2>${prochains.map(ligne).join("")}` : ""}
    ${rares.length ? `<h2 class="rares">${icone("etoile", 13)} Rares<span>moins de ${seuil} % des joueurs</span></h2>${rares.map(ligne).join("")}` : ""}
    ${maSerie?.actuelle > 1 || autres > 0 ? `<div class="pied">${maSerie?.actuelle > 1 ? `<span class="serie" title="Jours d'affilée avec au moins un succès">${icone("flamme", 11)} série de ${maSerie.actuelle} jours</span>` : ""}${autres > 0 ? `<span>${autres} autre${autres > 1 ? "s" : ""} à chasser</span>` : ""}</div>` : ""}`}`;
  vus = new Set((reduit ? [suivant1].filter(Boolean) : [...affRatables, ...cibles, ...prochains, ...rares]).map((s) => s.id));
  // entrée du panneau à l'arrivée d'un jeu ; jauge et compteur qui avancent quand un succès tombe
  if (nouveauJeu) { hud.classList.remove("arrive"); void hud.offsetWidth; hud.classList.add("arrive"); }
  if (monte) {
    hud.querySelector(".compte b")?.classList.add("monte");
    requestAnimationFrame(() => requestAnimationFrame(() => { const b = hud.querySelector(".avancee .jauge > i"); if (b) b.style.width = (faits / tous.length) * 100 + "%"; }));
  }
  avant = { appid: jeu.appid, faits };
}

// ---------- Déblocages : joués un par un ----------
const file = [];
let enCours = false;

// Trois sortes de notifications : ton déblocage (type absent), un ami qui a eu un succès rare, ton nouveau rang.
function contenu(n) {
  if (n.type === "ami" && n.platine) return { couleur: "var(--bleu)", son: "diamant", duree: 8000, fete: true, etincelles: true, html: `
      <div class="corps">${n.avatar ? `<img class="avatar" src="${esc(n.avatar)}">` : `<span class="rang">${icone("amis", 36)}</span>`}
        <div style="min-width:0;flex:1"><div class="quoi">${icone("ruban", 13)} <span class="pseudo">${esc(n.nom)}</span><span style="flex:none">a fini un jeu à 100 %</span></div>
          <div class="titre large">${esc(n.jeu)}</div><small>${n.total} succès sur ${n.total}</small></div>${gemme("diamant", "moyen", true)}</div>` };
  if (n.type === "ami") {
    const p = PALIERS[n.palier] || PALIERS.bronze;
    return { couleur: p.couleur, son: "ami", duree: 7000, html: `
      <div class="corps">${n.avatar ? `<img class="avatar" src="${esc(n.avatar)}">` : ""}
        <div style="min-width:0"><div class="quoi">${icone("amis", 13)} <span class="pseudo">${esc(n.nom)}</span><span style="flex:none">${n.groupe ? `a eu ${n.groupe} trophées` : `a eu un trophée ${p.article}`}</span></div>
          <div class="titre large">${n.groupe ? esc(n.jeu) : esc(n.succes)}</div><small>${n.groupe ? `Dont « ${esc(n.succes)} »` : n.ensemble ? "Sur ta partie en ce moment" : esc(n.jeu)}${n.pct != null && !n.groupe ? ` · ${esc(pctTxt(n.pct))} des joueurs` : ""}</small></div>${gemme(n.palier)}</div>` };
  }
  if (n.type === "depasse") {
    const moi = n.sens === "moi";
    return { couleur: moi ? "var(--bleu)" : "#ff8a5c", son: moi ? "rang" : "ami", duree: 7000, html: `
      <div class="corps">${n.avatar ? `<img class="avatar" src="${esc(n.avatar)}">` : `<span class="rang">${icone("amis", 36)}</span>`}
        <div style="min-width:0"><div class="quoi">${icone("trophee", 13)} Classement Passione</div>
          <div class="titre large">${moi ? `Tu passes devant ${esc(n.nom)}` : `${esc(n.nom)} te dépasse`}</div>
          <small class="chiffres">${moi ? `${nombre(n.moi)} points contre ${nombre(n.points)}` : `${nombre(n.points)} points contre ${nombre(n.moi)} pour toi`}</small></div></div>` };
  }
  if (n.type === "bingo") return { couleur: "var(--or)", son: n.plein ? "diamant" : "rang", duree: 7000, fete: true, html: `
      <div class="corps">${n.avatar ? `<img class="avatar" src="${esc(n.avatar)}">` : `<span class="rang">${icone("grille", 36)}</span>`}
        <div style="min-width:0;flex:1"><div class="quoi">${icone("grille", 13)} Bingo Passione</div>
          <div class="titre large">${n.moi ? (n.plein ? "Carton plein !" : `Tu as ${n.lignes > 1 ? `${n.lignes} lignes` : "une ligne"}`) : `${esc(n.nom)} ${n.plein ? "a fait carton plein" : `a ${n.lignes > 1 ? `${n.lignes} lignes` : "une ligne"}`}`}</div>
          <small>${n.moi ? "Ta carte de la semaine est dans F6, Amis, Bingo" : "Et toi, où en est ta carte ?"}</small></div></div>` };
  if (n.type === "ensemble") return { couleur: "var(--bleu)", son: "rang", duree: 8000, fete: true, html: `
      <div class="corps"><span class="rang">${icone("ruban", 40)}</span>
        <div style="min-width:0;flex:1"><div class="quoi">${icone("ok", 13)} Terminé à 100 %</div>
          <div class="titre large">${esc(n.nom)}</div><small>${n.total} succès sur ${n.total}${n.chrono ? `, ${esc(n.chrono)}` : ""} · ${esc(n.jeu)}</small></div></div>` };
  if (n.type === "rang") return { couleur: "#ffcc33", son: "rang", duree: 8000, html: `
      <div class="corps"><span class="rang">${badgeRang(n.niveau, 68)}</span>
        <div><div class="quoi">Nouveau rang</div><div class="titre large rang">${esc(n.nom)}</div>
          <small>${n.nomSuivant ? `Prochain : ${esc(n.nomSuivant)} à ${nombre(n.suivant)} points` : "Le rang le plus haut. Respect."}</small></div></div>` };
  const total = jeu ? jeu.succes.length : 0;
  const faits = jeu ? jeu.succes.filter((x) => x.fait).length : 0;
  const fini = total > 0 && faits === total;
  const p = PALIERS[n.palier] || PALIERS.bronze;
  const brille = fini || ["or", "saphir", "diamant"].includes(n.palier);
  return { couleur: fini ? "var(--bleu)" : p.couleur, son: fini ? "diamant" : n.palier, duree: brille ? 8000 : 6000, faits, total, fete: brille, etincelles: fini || ["saphir", "diamant"].includes(n.palier), html: `
    <div class="corps">${icoSucces(n, n.icon, brille)}
      <div style="min-width:0;flex:1"><div class="quoi">${fini ? `${icone("ruban", 13)} Jeu terminé à 100 %` : `Trophée ${p.article}`} · +${p.points} points</div>
        <div class="titre large">${esc(n.nom)}</div><small>${esc(phraseRarete(n, seuil))}</small></div>${gemme(n.palier, "moyen", true)}</div>
    ${total ? `<div class="prog"><div class="jauge progres"><i style="width:${((faits - 1) / total) * 100}%"></i></div><span class="chiffres">${faits} / ${total}</span></div>` : ""}` };
}

function suivant() {
  const n = file.shift();
  if (!n) return (enCours = false);
  enCours = true;
  const t = document.getElementById("toast");
  const c = contenu(n);
  t.className = "toast";
  t.style.setProperty("--p", c.couleur);
  // étincelles : 10 petits points en cercle autour de la gemme (diamant, saphir, 100 %)
  const duree = c.duree * ({ court: 0.6, long: 1.6 }[reglages.dureeNotifs] || 1);
  t.style.setProperty("--duree", duree + "ms");
  t.innerHTML = `<span class="attente">${file.length ? "+" + file.length : ""}</span><span class="temps"></span>` + c.html + (c.etincelles ? `<span class="etincelles">${Array.from({ length: 10 }, (_, k) => `<i style="--a:${k * 36}deg;--k:${k}"></i>`).join("")}</span>` : "");
  if (reglages.son !== false) jouerSon(c.son);
  void t.offsetWidth; // relance l'animation
  setTimeout(() => battement(true), 900); // le trophée brille juste après son arrivée
  t.className = `toast joue ${c.fete ? "fete" : ""}`;
  if (c.total) setTimeout(() => { const b = t.querySelector(".prog .jauge > i"); if (b) b.style.width = (c.faits / c.total) * 100 + "%"; }, 500);
  setTimeout(() => {
    t.className = "toast sort";
    setTimeout(() => { t.className = "toast"; suivant(); }, 230);
  }, duree);
}
// une notification qui arrive pendant qu'une autre est affichée : le compteur « +N » se met à jour
const notifier = (n) => { file.push(n); if (!enCours) suivant(); else { const a = document.querySelector("#toast .attente"); if (a) a.textContent = "+" + file.length; } };

ipcRenderer.on("jeu", (_, j) => {
  jeu = j;
  if (!j && !document.body.classList.contains("web")) return; // fin de partie : l'overlay s'efface avec son contenu, sans repasser par « En attente d'un jeu »
  if (j) {
    reglages = j.reglages;
    document.body.classList.toggle("peu-anim", j.reglages.animations === "reduit");
    seuil = j.reglages.seuil;
    document.documentElement.style.setProperty("--opa", j.reglages.opacite);
    document.body.classList.toggle("bas", j.reglages.position.startsWith("bas"));
    document.body.style.setProperty("--bord-ecran", j.reglages.position.endsWith("gauche") ? -1 : 1);
    appliquerTheme(j.reglages.palette || "auto", j.couleurs); // Auto : couleurs du logo du jeu
    if (!document.body.classList.contains("web")) document.body.style.zoom = { compact: 0.85, normal: 1, grand: 1.18 }[j.reglages.taille] || 1;
  }
  rendu();
});
ipcRenderer.on("reglages", (_, r) => { reglages = r; document.body.classList.toggle("peu-anim", r.animations === "reduit"); });
setInterval(() => battement(true), 4000); // l'overlay n'a jamais le focus : le battement ne dépend que de ce qui est affiché
let maSerie = null;
ipcRenderer.on("passione", (_, p) => { const avant = maSerie?.actuelle; maSerie = p?.series?.[p.moi] || null; if (maSerie?.actuelle !== avant) rendu(); });
ipcRenderer.on("bingo", (_, b) => notifier({ ...b, type: "bingo" }));
const OBS = location.pathname === "/obs", OBS_PANNEAU = OBS && new URLSearchParams(location.search).has("panneau");
if (OBS) document.body.classList.add("obs", ...(OBS_PANNEAU ? [] : ["seul-toast"]));
ipcRenderer.on("seul-toast", (_, v) => { if (!OBS) document.body.classList.toggle("seul-toast", v); });
ipcRenderer.on("reveler", () => { revele = !revele; rendu(); });
ipcRenderer.on("epingles", (_, e) => { if (jeu && jeu.appid === e.appid) { jeu.epingles = e.liste; rendu(); } });
ipcRenderer.on("erreur", (_, m) => {
  document.getElementById("hud").innerHTML = `<div class="err">${esc(m)}</div><div class="pied">Vérifie ta connexion internet, puis ta clé API Steam dans les Réglages (F6).</div>`;
});
ipcRenderer.on("debloque", (_, s) => notifier(s));
ipcRenderer.on("ami-rare", (_, e) => notifier({ ...e, type: "ami" }));
// petit mot après une touche : sans son, deux secondes ; le dernier remplace le précédent
let finNote;
ipcRenderer.on("note", (_, n) => {
  const e = document.getElementById("note");
  e.innerHTML = `${icone(n.ic, 14)}<span>${esc(n.texte)}</span>`; e.classList.add("vue");
  clearTimeout(finNote); finNote = setTimeout(() => e.classList.remove("vue"), 2300);
});
ipcRenderer.on("rang", (_, r) => notifier({ ...r, type: "rang" }));
ipcRenderer.on("ensemble", (_, e) => notifier({ ...e, type: "ensemble" }));
ipcRenderer.on("depasse", (_, r) => notifier({ ...r, type: "depasse" }));
