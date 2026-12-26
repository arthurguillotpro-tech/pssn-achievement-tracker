// Page Profil : le tien ou celui d'un ami.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Profil (le tien ou celui d'un ami) ----------
const moiId = () => etat.amis?.moi?.steamid || etat.reglages.steamId;
const idProfil = () => etat.profilId || moiId();
function demanderProfil(id) {
  const p = etat.profils[id];
  if (!id || etat.profilsEnRoute.has(id) || (p?.complet && Date.now() - p.date < 120000)) return; // gardé 2 min : le statut Steam bouge peu
  etat.profilsEnRoute.add(id);
  ipcRenderer.send("profil", id);
}
// Sur Amis et Profil, les profils des autres se préparent d'avance, un par un : au clic, tout est déjà là.
let preparation = false;
function preparerProfils() {
  if (preparation || etat.profilsEnRoute.size) return;
  const id = (etat.amis?.membres || []).find((m) => !etat.profils[m]);
  if (!id) return;
  preparation = true;
  setTimeout(() => { preparation = false; if (etat.page === "amis" || etat.page === "profil") { if (!etat.profils[id] && !etat.profilsEnRoute.has(id)) { etat.profilsEnRoute.add(id); ipcRenderer.send("profil", { steamid: id, leger: true }); } } }, 350);
}
// Un profil arrive en plusieurs fois (ce qu'on sait, puis Steam, puis les icônes) : une étape n'efface jamais ce qu'on avait déjà de mieux.
function recevoirProfil(d) {
  const a = etat.profils[d.steamid];
  if (a) {
    if (!d.infosOk && a.infosOk) Object.assign(d, { infos: a.infos, infosOk: true });
    if (!d.complet && a.complet) { const connus = (l) => { const m = new Map(l.map((x) => [`${x.appid}:${x.quand}:${x.pct}`, x])); return (n) => m.get(`${n.appid}:${n.quand}:${n.pct}`) || n; };
      d.rares = d.rares.map(connus(a.rares)); d.derniers = d.derniers.map(connus(a.derniers)); }
  }
  etat.profils[d.steamid] = d;
}
function ouvrirProfil(id) { arreterCapture(); etat.page = "profil"; etat.profilId = id; etat.recherche = ""; rendre(); }

const STATUTS = { 0: "Hors ligne", 1: "En ligne", 2: "Occupé", 3: "Absent", 4: "En veille", 5: "Cherche un échange", 6: "Cherche à jouer" };
function statutProfil(i) {
  if (i.enJeu) return ["jeu", `En jeu : ${esc(i.enJeu)}`];
  if (i.statut > 0) return ["ligne", STATUTS[i.statut] || "En ligne"];
  return ["hors", i.vuLe ? `Hors ligne · vu ${ilYa(i.vuLe)}` : "Hors ligne"];
}

// Liste des membres à droite du profil, rangée comme sur Discord : en jeu, en ligne, hors ligne. Un clic ouvre le profil.
function listeMembres(id) {
  const a = etat.amis, pres = a?.presence || {}, app = a?.surApp || {}, nom = (m) => a.profils[m]?.nom || "Ami";
  if (!a?.membres?.length) return "";
  const ligne = (m, moi) => { const p = pres[m], jeu = moi ? etat.courant?.nom : p?.jeu, enLigne = moi || p?.statut > 0 || app[m];
    return `<button class="membre ${m === id ? "actif" : ""} ${jeu || enLigne ? "" : "absent"}" data-profil="${m}" ${m === id ? 'aria-current="true"' : ""} title="${esc(nom(m))}${jeu ? ` joue à ${esc(jeu)}` : enLigne ? " est en ligne" : " est hors ligne"}">
      <span class="avatar-ami" style="--t:34px"><img src="${esc(a.profils[m]?.avatar || "")}" alt="">${jeu ? '<i class="pastille jeu"></i>' : enLigne ? '<i class="pastille connecte"></i>' : ""}</span>
      <span class="qui"><b>${esc(nom(m))}${moi ? " (toi)" : ""}${!moi && app[m] ? '<img class="sur-app" src="icone.png" alt="" title="Sur l\'app en ce moment">' : ""}</b>${jeu ? `<small>${esc(jeu)}</small>` : ""}</span></button>`; };
  const tri = [...a.membres].sort((x, y) => nom(x).localeCompare(nom(y)));
  const enJeu = tri.filter((m) => pres[m]?.jeu), enLigne = tri.filter((m) => !pres[m]?.jeu && (pres[m]?.statut > 0 || app[m])), hors = tri.filter((m) => !enJeu.includes(m) && !enLigne.includes(m));
  return `<aside class="membres" aria-label="Tes amis">${ligne(moiId(), true)}
    ${[["En jeu", enJeu], ["En ligne", enLigne], ["Hors ligne", hors]].map(([titre, l]) => l.length ? `<h3><span>${titre}</span> <span class="chiffres">${l.length}</span></h3>${l.map((m) => ligne(m)).join("")}` : "").join("")}</aside>`;
}

function pageProfil() {
  return `<div class="profil-page">${contenuProfil()}${listeMembres(idProfil())}</div>`;
}
function contenuProfil() {
  const id = idProfil(), moi = id === moiId(), pr = etat.amis?.profils || {};
  const d = etat.profils[id];
  if (!d && sansCle()) return `<div class="profil">${sansCle()}</div>`;
  if (!d) return `<div class="profil"><div class="vide"><strong>Chargement du profil Steam…</strong></div></div>`;
  const i = d.infos || {}, t = d.totaux, jeux = d.jeux || [], o = i.objets, b = i.badges;
  const nom = i.nom || pr[id]?.nom || "Joueur Steam", pron = moi ? "Tes" : "Ses";
  const [cs, txtStatut] = i.erreur ? ["hors", "Profil illisible pour l'instant"] : statutProfil(i);
  const moiTotaux = etat.amis?.moi;
  const ecart = !moi && t && moiTotaux ? t.points - moiTotaux.points : null;
  const rares = d.rares || [], tous = d.derniers || []; // préparés par le moteur, avec le vrai nom et l'icône du succès
  const vitrine = jeux.filter((g) => g.total && g.restants === 0).sort((a, b) => finiLe(b) - finiLe(a));
  const commences = jeux.filter((g) => g.faits > 0);
  const ligneSuc = (x) => { const palier = palierDuPct(x.pct), p = PALIERS[palier];
    return `<button class="ligne-profil cliquable" style="--p:${p.couleur}" title="${esc(x.desc || "Voir ce succès")}"
      data-voir-succes="${esc(x.id || "")}" data-appid="${x.appid}" data-de="${id}" data-nom="${esc(x.nom || "")}">
      ${x.icone ? `<span class="icone-succes p-${palier}"><img src="${esc(x.icone)}" loading="lazy" data-secours="parent"></span>` : `<span class="medaille">${gemme(palier)}</span>`}
      <span class="qui"><b>${esc(x.nom || `Trophée ${p.article}`)}</b><small><span class="trophee">${p.nom}</span> ${esc(x.jeu)} · ${new Date(x.quand * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</small></span>
      <span class="pct chiffres">${pctTxt(x.pct)}</span></button>`; };
  return `<div class="profil">
    <section class="profil-hero ${o?.fond || o?.video ? "avec-fond" : ""}" style="--avatar:url('${esc(pr[id]?.avatar || i.avatar || "")}')">
      ${o?.video && !mouvementReduit() ? `<span class="fond-steam" data-video="${esc(JSON.stringify({ webm: o.video, mp4: o.videoMp4, image: o.fond }))}"></span>`
        : o?.fond ? imageSecours(o.fond, "fond-steam") : ""}
      <span class="avatar-steam ${o?.cadre ? "avec-cadre" : ""}">
        ${o?.avatarAnime ? imageSecours([...o.avatarAnime, i.avatar || pr[id]?.avatarGrand || pr[id]?.avatar], "avatar-grand") : `<img class="avatar-grand" src="${esc(i.avatar || pr[id]?.avatarGrand || pr[id]?.avatar || "")}" alt="">`}
        ${o?.cadre ? imageSecours(o.cadre, "cadre-avatar") : ""}</span>
      <div class="identite">
        <h1 class="large">${esc(nom)}</h1>
        <div class="statut-profil s-${cs}"><span class="pastille"></span>${!d.infosOk && !i.statut && !i.enJeu ? "Mise à jour depuis Steam…" : txtStatut}</div>
        <div class="infos-profil">${i.niveau != null ? `<span class="niveau" title="${b ? `${nombre(b.reste)} XP avant le niveau ${i.niveau + 1}` : ""}"><span class="niveau-steam" style="--n:${(b ? b.avance : 0) * 360}deg">${i.niveau}</span>Niveau Steam</span>` : ""}
          ${b?.nb ? `<span>${nb(b.nb, "badge")}</span>` : ""}
          ${i.cree ? `<span>Sur Steam depuis ${new Date(i.cree * 1000).getFullYear()}</span>` : ""}</div>
        <div class="boutons">${i.url ? `<button class="bouton second" data-ouvrir="${esc(i.url)}"><img class="steam" src="steam.svg" alt=""> Voir sur Steam</button>` : ""}
          <button class="bouton second petit" data-profil-maj="${id}" title="Recharger le profil">${icone("actualiser", 14)}</button></div>
      </div>
      ${t ? `<div class="rang-profil">
        <span class="trophee-geant">${badgeRang(t.rang.niveau, 92)}</span>
        <b class="large">${rangPrecis(t.points).complet}</b>
        <span class="points chiffres">${nombre(t.points)} points</span>
        ${(() => { const rg = rangPrecis(t.points); return `${jaugeRang(rg)}<small>${rg.prochain ? `${rg.prochain.nom} dans ${nombre(rg.prochain.reste)} points` : "Le rang le plus haut"}</small>`; })()}
        ${ecart !== null ? `<small class="${ecart > 0 ? "ko" : "ok"}">${ecart > 0 ? `${nombre(ecart)} points d'avance sur toi` : ecart < 0 ? `${nombre(-ecart)} points de retard sur toi` : "À égalité avec toi"}</small>` : ""}
      </div>` : ""}
    </section>
    ${!t ? `<div class="vide">${moi ? "<strong>Pas encore de points</strong>Va dans Bibliothèque et clique sur « Analyser mes jeux »."
        : d.infos?.prive || /^Profil privé/.test(etat.amis?.scores?.[id]?.erreur || "") ? `<strong>Profil privé</strong>${esc(nom)} doit mettre « Détails des jeux » en public dans sa confidentialité Steam pour que ses succès apparaissent.`
        : etat.amis?.scores?.[id]?.erreur ? `<strong>Scores indisponibles</strong>Steam n'a pas répondu pour ${esc(nom)}. L'app réessaiera toute seule.`
        : `<strong>Scores pas encore calculés</strong>Va dans Amis, ouvre le menu ⋮ et clique sur « Mettre à jour les scores ».`}</div>` : `
    <div class="stats">
      ${Object.entries(PALIERS).map(([pid, p]) => `<div class="palier" style="--p:${p.couleur}"><b>${gemme(pid)}${nombre(t.paliers[pid] || 0)}</b><span>${p.nom.toLowerCase()}</span></div>`).join("")}
      <div><b>${nombre(t.succes)}</b><span>succès</span></div>
      <div class="or"><b>${t.finis}</b><span>${t.finis > 1 ? "jeux" : "jeu"} à 100 %</span></div>
      <div><b>${Math.round(commences.length ? commences.reduce((n, g) => n + g.pct, 0) / commences.length : 0)} %</b><span>complétion moyenne</span></div>
    </div>
    ${blocPassione(id, moi, jeux)}
    <div class="profil-colonnes">
      <div class="carte-profil"><h3>${icone("trophee", 15)} ${pron} succès les plus rares</h3>${rares.map(ligneSuc).join("") || `<p class="desc">Aucun trophée or, saphir ou diamant pour l'instant.</p>`}</div>
      <div class="carte-profil"><h3>${icone("graphique", 15)} ${pron} derniers succès</h3>${tous.map(ligneSuc).join("") || `<p class="desc">Aucun succès récent.</p>`}</div>
      <div class="carte-profil"><h3>${icone("lecture", 15)} ${moi ? "Tu joues" : "Joue"} en ce moment</h3>${(i.recents || []).map((g) => `<div class="ligne-profil">
          <img class="capsule-mini" src="${esc(g.image || art(g.appid, "header.jpg"))}">
          <span class="qui"><b>${esc(g.nom)}</b><small>${String(g.heures2sem).replace(".", ",")} h ces 2 dernières semaines · ${nombre(g.heures)} h en tout</small></span></div>`).join("")
          || `<p class="desc">${i.erreur || i.prive ? "Jeux récents non visibles (profil privé)." : "Aucun jeu lancé ces 2 dernières semaines."}</p>`}</div>
    </div>
    <h3 class="section">${icone("ruban", 15)} Vitrine des jeux à 100 % <span class="n chiffres">${vitrine.length}</span></h3>
    ${vitrine.length ? `<div class="grille vitrine profil-vitrine">${vitrine.map((g) => `<button class="capsule fini" data-voir-jeu="${g.appid}" data-de="${id}" title="Voir ${moi ? "tes" : "ses"} succès de ${esc(g.nom)}">
        <span class="affiche"><span>${esc(g.nom)}</span><img src="${esc(art(g.appid, "library_600x900.jpg"))}" loading="lazy" data-secours="retirer">
          ${g.suspect ? `<span class="suspect" title="${esc(raisonTriche(g))}">${icone("alerte", 14)}</span>` : ""}</span>
        <span class="socle">${etat.chargement === g.appid ? "Chargement…" : finiLe(g) ? `${gemme("diamant")}${new Date(finiLe(g) * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}` : "100 %"}</span></button>`).join("")}</div>`
      : `<div class="vide petit">Pas encore de jeu à 100 %.</div>`}
    ${(() => {
      const ecartes = jeux.filter((g) => g.suspect).sort((a, b) => (b.faits || 0) - (a.faits || 0));
      if (!ecartes.length) return "";
      return `<h3 class="section">${icone("alerte", 15)} Jeux écartés par l'anti-triche <span class="n chiffres">${ecartes.length}</span></h3>
      <div class="carte-profil ecartes">${ecartes.map((g) => `<div class="ligne-profil">
        <img class="capsule-mini" src="${esc(art(g.appid, "header.jpg"))}">
        <span class="qui"><b>${esc(g.nom)}</b><small>${esc(raisonTriche(g))} · ${nombre(g.faits || 0)} succès ne comptent pas</small></span>
        ${moi ? `<button class="bouton second petit" data-compter="${g.appid}">Compter quand même</button>`
          : g.raison === "manuel" ? `<button class="bouton second petit" data-triche="${g.appid}" data-de="${id}">Retirer le signalement</button>` : ""}
        <button class="bouton second petit" data-voir-jeu="${g.appid}" data-de="${id}" title="Voir les succès et leurs dates">${icone("oeil", 14)}</button></div>`).join("")}</div>`;
    })()}`}
  </div>`;
}



// Images de la communauté Steam : deux adresses possibles, la seconde sert si la première ne répond pas ; rien si aucune.
function imageSecours(liste, classe) {
  const [premiere, ...suite] = liste.filter(Boolean);
  return `<img class="${classe}" src="${esc(premiere)}" data-secours="${esc(suite.join("|"))}" alt="" data-secours="suivante">`;
}
function imageSuivante(img) {
  const [suivante, ...reste] = img.dataset.secours.split("|").filter(Boolean);
  img.dataset.origine ||= img.getAttribute("src");
  if (suivante) { img.dataset.secours = reste.join("|"); img.src = suivante; return; }
  img.parentNode?.classList.remove("avec-fond", "avec-cadre"); // plus d'image : on revient à l'affichage habituel
  img.remove();
}
const mouvementReduit = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Arrière-plan animé : une seule vidéo par profil, gardée entre deux rendus pour qu'elle ne recommence pas à chaque mise à jour.
const videosProfil = new Map();
function brancherVideos() {
  for (const place of document.querySelectorAll("span.fond-steam[data-video]")) {
    const cle = place.dataset.video;
    let v = videosProfil.get(cle);
    if (!v) {
      const f = JSON.parse(cle);
      v = document.createElement("video");
      Object.assign(v, { muted: true, loop: true, autoplay: true, playsInline: true, poster: f.image?.[0] || "" });
      v.className = "fond-steam"; v.dataset.video = cle;
      v.innerHTML = [...(f.webm || []).map((u) => `<source src="${esc(u)}" type="video/webm">`), ...(f.mp4 || []).map((u) => `<source src="${esc(u)}" type="video/mp4">`)].join("");
      // aucune source lisible : on revient à l'affichage habituel
      v.lastElementChild?.addEventListener("error", () => { v.parentNode?.classList.remove("avec-fond"); v.remove(); videosProfil.delete(cle); });
      if (videosProfil.size > 6) videosProfil.delete(videosProfil.keys().next().value);
      videosProfil.set(cle, v);
    }
    place.replaceWith(v);
    v.play().catch(() => {});
  }
}

// ---------- sur le profil : série, classements du mois, calendrier de l'année, et toi contre lui ----------
function blocPassione(id, moi, jeux) {
  const P = etat.passione;
  const sr = P?.series?.[id], badges = P?.saison?.badges?.[id] || [];
  const comparaison = moi ? "" : toiContreLui(jeux, etat.amis?.profils?.[id]?.nom || "ton ami");
  if (!sr && !badges.length && !comparaison) return "";
  return `<div class="profil-passione">
    ${sr ? `<div class="carte-profil carte-serie"><h3>${icone("flamme", 15)} Série</h3>
      <div class="serie-chiffres"><span><b class="chiffres ${sr.semaines ? "" : "eteinte"}">${sr.semaines}</b><small>${sr.semaines > 1 ? "semaines d'affilée" : "semaine"}${sr.semaines && !sr.cetteSemaine ? ", à prolonger avant dimanche soir" : ""}</small></span>
        <span><b class="chiffres">${sr.recordSemaines}</b><small>record</small></span></div>
      ${calendrier(sr.jours)}</div>` : ""}
    ${badges.length ? saisonsProfil(id, P.saison.mois || []) : ""}
    ${comparaison}
  </div>`;
}

// Les 12 derniers mois, une case de même taille chacun : la grille est toujours pleine (12 se divise par 6, 4 et 3).
function saisonsProfil(id, mois) {
  const rang = (n) => (n === 1 ? "1re" : `${n}e`);
  return `<div class="carte-profil carte-badges"><h3>${icone("ruban", 15)} Classements du mois<small>12 derniers mois</small></h3><div class="badges-saison">${mois.map((m) => {
    const p = m.places[id], podium = p <= 3, court = new Date(`${m.cle}-15T12:00`).toLocaleDateString("fr-FR", { month: "short", year: "numeric" });
    return `<span class="badge-saison ${podium ? `p${p}` : "hors"}" title="${p ? `${rang(p)} place en ${esc(m.nom)}` : `Aucun succès en ${esc(m.nom)}`}">${gemme(podium ? METAUX[p - 1] : "cache", "mini")}<b>${p ? rang(p) : "–"}</b><small>${esc(court)}</small></span>`;
  }).join("")}</div></div>`;
}

// Calendrier de chasse : une case par jour sur un an, plus claire les jours sans succès.
function calendrier(jours = {}) {
  const fin = new Date(); fin.setHours(12, 0, 0, 0);
  const debut = new Date(fin); debut.setDate(debut.getDate() - 364 - ((debut.getDay() + 6) % 7)); // commence un lundi
  const cle = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const cases = [];
  for (const d = new Date(debut); d <= fin; d.setDate(d.getDate() + 1)) {
    const n = jours[cle(d)] || 0;
    cases.push(`<i class="j${n === 0 ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 20 ? 3 : 4}" title="${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} : ${n ? nb(n, "succès").replace("succèss", "succès") : "aucun succès"}"></i>`);
  }
  const actifs = Object.keys(jours).length;
  return `<div class="calendrier" aria-label="Calendrier de chasse de l'année">${cases.join("")}</div><small class="calendrier-legende">${nb(actifs, "jour")} avec des succès sur les 12 derniers mois</small>`;
}

// Toi contre lui : les jeux que vous avez tous les deux, avec votre avancée.
function toiContreLui(jeuxAmi, nom) {
  const miens = new Map((etat.biblio?.jeux || []).map((g) => [g.appid, g]));
  const communs = (jeuxAmi || []).filter((g) => miens.has(g.appid) && !g.suspect && (g.faits || miens.get(g.appid).faits))
    .map((g) => ({ g, m: miens.get(g.appid) })).sort((a, b) => (b.g.faits + b.m.faits) - (a.g.faits + a.m.faits));
  if (!communs.length) return "";
  const devant = communs.filter((x) => x.m.pct > x.g.pct).length, derriere = communs.filter((x) => x.m.pct < x.g.pct).length;
  return `<div class="carte-profil carte-duo"><h3>${icone("amis", 15)} <span class="duo-nom">Toi et ${esc(nom)}</span> <span class="n chiffres">${nb(communs.length, "jeu", "jeux")} en commun</span></h3>
    <p class="desc">Tu es devant sur <b>${devant}</b> ${devant > 1 ? "jeux" : "jeu"}, derrière sur <b>${derriere}</b>.</p>
    <div class="duo-liste">${communs.slice(0, 12).map(({ g, m }) => `<button class="duo-jeu" data-voir-jeu="${g.appid}" title="Voir tes succès de ${esc(g.nom)}">
      <span class="duo-nom">${esc(g.nom)}</span>
      <span class="duo-barres"><span class="duo-barre moi" title="Toi : ${m.pct} %"><i style="width:${m.pct}%"></i></span><span class="duo-barre lui" title="${esc(nom)} : ${g.pct} %"><i style="width:${g.pct}%"></i></span></span>
      <span class="duo-pct chiffres"><b class="${m.pct >= g.pct ? "devant" : ""}">${Math.floor(m.pct)} %</b><small>${Math.floor(g.pct)} %</small></span></button>`).join("")}</div></div>`;
}
