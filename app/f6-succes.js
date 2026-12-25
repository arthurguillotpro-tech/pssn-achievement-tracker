// Page Succès : liste, détail d'un succès, en-tête du jeu.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Succès ----------
function ligneSucces(s) {
  const p = PALIERS[s.palier] || PALIERS.bronze;
  return `<button class="ligne ${estFlou(s) ? "flou" : ""} ${etat.choix === s.id ? "choisi" : ""}" data-succes="${esc(s.id)}" style="--p:${p.couleur}"${estFlou(s) ? ` title="Succès caché : clic droit pour l'afficher"` : ""}>
    <span class="icone-succes p-${s.palier}"><img src="${esc(s.fait ? s.icon : s.icongray)}" loading="lazy"></span>
    <span class="txt"><b>${s.fait ? icone("ok", 14) : ""}${s.ratable && !s.fait ? `<span class="ratable">${icone("alerte", 13)}</span>` : ""}${estEpingle(s) && !s.fait ? `<span class="epingle">${icone("epingle", 13)}</span>` : ""}${esc(s.nom)}</b>
      <small>${s.progres && !s.fait ? `<span class="chiffres">${nombre(s.progres.actuel)} / ${nombre(s.progres.max)}</span> · ` : ""}${esc(s.desc || "Pas de description chez Steam")}</small>
      ${!s.fait && !estFlou(s) ? etiquettesDe(s, 2) : ""}</span>
    <span class="rarete"><span class="chiffres pct-palier">${gemme(s.palier)}${pctTxt(s.pct)}</span><span class="jauge palier"><i style="width:${s.pct ?? 0}%"></i></span></span></button>`;
}

// Étiquettes de la fiche 100 % (en ligne, difficulté, contrainte…) : sur les lignes, les plus utiles seulement.
const ORDRE_ETIQUETTES = ["ligne", "contrainte", "ngplus", "fin", "chrono", "difficulte", "collection", "grind"];
function etiquettesDe(s, max, detail = false) {
  const e = (jeuAffiche()?.fiche?.etiquettes?.[s.id] || []).filter((x) => ORDRE_ETIQUETTES.includes(x)).sort((a, b) => ORDRE_ETIQUETTES.indexOf(a) - ORDRE_ETIQUETTES.indexOf(b)).slice(0, max);
  if (!e.length) return "";
  return `<span class="etiquettes ${detail ? "grandes" : ""}">${e.map((x) => `<span class="etiquette e-${x}" title="${esc(ETIQUETTES[x].aide)}">${esc(ETIQUETTES[x].nom)}</span>`).join("")}</span>`;
}
const ETIQUETTES = {
  ligne: { nom: "En ligne", aide: "Demande de jouer en ligne ou avec d'autres joueurs" },
  difficulte: { nom: "Difficulté", aide: "Demande une difficulté précise" },
  contrainte: { nom: "Contrainte", aide: "Partie avec une restriction : sans mourir, sans améliorer, sans soin…" },
  chrono: { nom: "Chrono", aide: "À faire en un temps limité" },
  fin: { nom: "Fin", aide: "Lié à une fin ou à une route de l'histoire" },
  ngplus: { nom: "Nouvelle partie +", aide: "Demande de recommencer le jeu" },
  collection: { nom: "Collection", aide: "Trouver ou ramasser tous les objets d'un type" },
  grind: { nom: "Long", aide: "Demande de répéter une action de nombreuses fois" },
};

// Fiche 100 % : parties, difficulté, rareté du 100 %, temps des amis. Sous l'en-tête du jeu.
function ficheJeu(j) {
  const f = j.fiche;
  if (!f || !j.succes.length) return "";
  const rarest = Math.min(...j.succes.map((s) => s.pct ?? 100));
  const temps = (j.coop || []).filter((x) => x.total && x.faits === x.total && x.minutes).map((x) => x.minutes).sort((a, b) => a - b);
  const mediane = temps.length ? Math.round(temps[Math.floor(temps.length / 2)] / 60) : null;
  const p = f.parties;
  const ouvert = etat.ficheOuverte;
  return `<section class="fiche ${ouvert ? "ouverte" : ""}">
    <button class="fiche-resume" data-fiche aria-expanded="${!!ouvert}">
      <span class="fiche-case ${p.min > 1 ? "attention" : ""}"><b class="chiffres">${p.sur ? "" : "≈ "}${p.min}</b><small title="Nombre de parties qu'il faut probablement pour le 100 %">${p.min > 1 ? "parties" : "partie"}</small></span>
      ${f.difficulte != null ? `<span class="fiche-case"><b class="chiffres">${String(f.difficulte).replace(".", ",")}<small>/10</small></b><small title="Estimée d'après la rareté des succès">difficulté</small></span>` : ""}
      ${rarest < 100 ? `<span class="fiche-case"><b class="chiffres">${esc(pctTxt(rarest))}</b><small title="Part des joueurs qui ont le succès le plus rare : au plus autant ont fini le jeu à 100 %">à 100 % au plus</small></span>` : ""}
      ${mediane != null ? `<span class="fiche-case"><b class="chiffres">${mediane} h</b><small title="Temps de jeu médian des membres de Passione qui l'ont fini à 100 %">chez Passione</small></span>` : ""}
      <span class="fiche-plus">${ouvert ? "Masquer" : "Pourquoi ?"}${icone("fleche", 12)}</span>
    </button>
    ${ouvert ? `<div class="fiche-detail">
      ${p.raisons.length ? p.raisons.map((r) => `<p>${icone("info", 13)} ${esc(r.texte)} <span class="fiche-ids">${r.ids.slice(0, 4).map((id) => { const s = j.succes.find((x) => x.id === id); return s ? `<button class="lien" data-aller-succes="${esc(id)}">${esc(estFlou(s) ? "Succès caché" : s.nom)}</button>` : ""; }).join(" · ")}</span></p>`).join("")
        : `<p>${icone("ok", 13)} Rien dans les succès n'indique qu'il faille refaire le jeu.</p>`}
      ${p.sur ? `<p class="desc">Nombre de parties vérifié dans un guide${p.note ? ` : ${esc(p.note)}` : ""}.</p>` : `<p class="desc">Estimé d'après les textes des succès : vérifie dans un guide avant de te lancer.</p>`}
      ${f.difficulte != null ? `<p class="desc">La difficulté vient de la rareté des succès : le plus rare compte le plus.</p>` : ""}
    </div>` : ""}
  </section>`;
}

// Qui, dans Passione, a ce jeu : pour s'entraider sur les succès en coop, ou comparer.
function bandeCoop(j) {
  const l = (j.coop || []).filter((x) => !x.suspect);
  if (!l.length) return "";
  return `<section class="bande-coop"><h3 class="section">${icone("amis", 14)} Dans Passione</h3><div class="coop-liste">${l.slice(0, 8).map((x) => `
    <button class="coop" data-profil="${x.steamid}" title="Voir le profil de ${esc(x.nom)}">
      <img src="${esc(x.avatar || "")}" alt=""><span><b>${esc(x.nom)}</b><small class="chiffres">${x.faits}/${x.total}${x.enJeu ? " · joue en ce moment" : x.dernier ? ` · ${ilYa(x.dernier)}` : ""}</small></span>
      <i class="mini-jauge"><i style="width:${x.total ? (x.faits / x.total) * 100 : 0}%"></i></i></button>`).join("")}</div></section>`;
}

function detailSucces(s) {
  if (estFlou(s)) return `
    <div class="trophee-cache">${gemme("cache", "grand", true)}</div>
    <div class="trophee-detail alerte-spoil">${icone("alerte", 14)} Attention, risque de spoil</div>
    <h2 class="large">Succès caché</h2>
    <p class="desc">Steam le garde secret : son nom et sa description peuvent dévoiler une partie de l'histoire ou une surprise du jeu. Tu veux le voir quand même ?</p>
    <div class="actions"><button class="bouton" data-reveler="${esc(s.id)}">${icone("oeil", 15)} Voir quand même</button>
      ${hist.avant.length ? `<button class="bouton second" data-revenir>${icone("retour", 15)} Revenir</button>` : ""}</div>
    <p class="desc-petite">Astuce : un clic droit sur un succès caché de la liste l'affiche aussi, et un second clic droit le cache à nouveau.</p>`;
  const p = PALIERS[s.palier] || PALIERS.bronze;
  const pr = s.progres;
  return `
    <div class="socle-trophee" style="--p:${p.couleur}"><span class="icone-succes p-${s.palier} ${["or", "saphir", "diamant"].includes(s.palier) ? "brille" : ""}"><img src="${esc(s.fait ? s.icon : s.icongray)}"></span>${gemme(s.palier, "moyen", true)}</div>
    <div class="titre-succes">
      <div class="trophee-detail" style="color:${p.couleur}">Trophée ${p.article} · ${p.points} points</div>
      <h2 class="large">${esc(s.nom)}</h2>
      <p class="desc">${esc((etat.voirOriginal && s.traduction ? s.descOriginal : s.desc) || "Steam ne donne aucune description pour ce succès. Les boutons ci-dessous trouvent comment l'obtenir.")}</p>
      ${s.traduction ? `<p class="en">Description traduite automatiquement (le jeu n'a pas de texte français sur Steam). <button class="lien" data-original>${etat.voirOriginal ? "Voir la traduction" : "Voir le texte anglais"}</button></p>`
        : s.traduit === false ? `<p class="en">Texte en anglais : le jeu n'a pas de version française sur Steam. ${etat.reglages.traduire ? (etat.reglages.tradPause ? "La traduction gratuite a atteint sa limite du jour : elle reprendra toute seule dans quelques heures." : "Traduction en cours…") : `<button class="lien" data-aller-reglage="traduction">Activer la traduction automatique</button>`}</p>` : ""}
      <div class="statut ${s.fait ? "fait" : ""}">${s.fait ? `${icone("ok", 14)} Débloqué${s.quand ? " le " + dateFr(s.quand) : ""}` : `${icone("cadenas", 13)} Pas encore débloqué`}</div>
    </div>
    ${etiquettesDe(s, 9, true)}
    ${s.ratable && !s.fait ? `<div class="bloc ratable-bloc"><h3>${icone("alerte", 14)} À ne pas rater</h3><p>${s.ratablePerso ? "Tu l'as marqué toi-même comme ratable." : "Ce succès peut devenir impossible à obtenir si tu avances trop dans le jeu sans le faire."}</p></div>` : ""}
    ${pr && !s.fait ? `<div class="bloc"><p>Compteur : <b class="chiffres">${nombre(pr.actuel)} / ${nombre(pr.max)}</b>, encore ${nombre(pr.max - pr.actuel)}${pr.session ? ` · <span class="session">+${nombre(pr.session)} pendant cette session</span>` : ""}</p>
      <div class="jauge progres"><i style="width:${(pr.actuel / pr.max) * 100}%"></i></div></div>` : ""}
    <div class="bloc" style="--p:${p.couleur}"><p>${esc(phraseRarete(s, seuil()))}.</p><div class="jauge palier"><i style="width:${s.pct ?? 0}%"></i></div></div>
    ${s.aide ? `<div class="bloc astuce"><h3>Astuce</h3><p>${touchesDansTexte(esc(s.aide), etat.reglages.manette)}</p></div>` : ""}
    <div class="actions">
      <button class="bouton" data-lien="video">${icone("lecture", 15)} Regarder la soluce sur YouTube</button>
      <div class="duo"><button class="bouton second" data-lien="guide">${icone("lien", 14)} Guide écrit</button>
        <button class="bouton second" data-copier title="Copier le nom du succès">${icone("copier", 14)} Copier le nom</button></div>
      ${s.fait || jeuAffiche()?.de ? "" : `<div class="duo"><button class="bouton second" data-epingler>${icone("epingle", 14)} ${estEpingle(s) ? "Retirer des objectifs" : "Épingler"}</button>
        ${s.ratable && !s.ratablePerso ? "" : `<button class="bouton second" data-marquer-ratable title="${s.ratablePerso ? "Tu l'avais marqué toi-même" : "Le signaler comme ratable : il remonte en haut et dans l'overlay"}">${icone("alerte", 14)} ${s.ratablePerso ? "Pas ratable" : "Marquer ratable"}</button>`}</div>`}
    </div>`;
}

const anneau = (part) => { const c = 2 * Math.PI * 34;
  return `<div class="anneau"><svg viewBox="0 0 78 78"><circle class="fond" cx="39" cy="39" r="34"/><circle class="val" cx="39" cy="39" r="34" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - part)}"/></svg>
    <b class="chiffres"><span>${Math.floor(part * 100)}<small>%</small></span></b></div>`; };

// Plan de chasse : les étapes conseillées, chacune avec son explication.
function listePlan(j, liste) {
  const visibles = new Set(liste.map((s) => s.id));
  return j.fiche.plan.map((e) => { const l = e.ids.filter((id) => visibles.has(id)).map((id) => j.succes.find((s) => s.id === id)).filter(Boolean);
    return l.length ? `<h4 class="etape-plan"><span>${esc(e.titre)} <span class="n chiffres">${l.length}</span></span>${e.aide ? `<small>${esc(e.aide)}</small>` : ""}</h4>${l.map(ligneSucces).join("")}` : ""; }).join("");
}

// Jeu de base et DLC (ensembles Steam) : un bouton chacun avec sa progression ; un clic ne montre que ses succès.
function contenusJeu(j) {
  if (!j.ensembles) return "";
  const bouton = (e) => `<button class="contenu ${etat.ensemble === e.id ? "actif" : ""} ${e.faits === e.total ? "fini" : ""}" data-ensemble="${esc(e.id)}" title="${esc(e.nom)} : ${e.faits} succès sur ${e.total}${etat.ensemble === e.id ? ". Clique à nouveau pour tout revoir" : ""}">
    <span class="nom-contenu">${e.faits === e.total ? icone("ok", 13) : ""}<span>${esc(e.nom)}</span></span><span class="chiffres">${e.faits}/${e.total}</span>
    <span class="jauge ${e.faits === e.total ? "or" : "progres"}"><i style="width:${(e.faits / e.total) * 100}%"></i></span></button>`;
  return `<div class="contenus">${j.ensembles.map(bouton).join("")}</div>`;
}

function pageSucces() {
  const j = jeuAffiche();
  if (!j) return `<div class="vide"><strong>Aucun jeu lancé</strong>Lance un jeu Steam, ou choisis-en un dans la bibliothèque pour voir ses succès.</div>`;
  const tous = j.succes;
  if (!tous.length) return `<div class="vide"><strong>${esc(j.nom)} n'a pas de succès Steam</strong>Ou Steam ne les donne pas pour l'instant.
    ${j.de ? `<br><button class="bouton second" data-retour-profil="${j.de.steamid}">${icone("retour", 14)} Retour au profil de ${esc(j.de.nom)}</button>` : ""}</div>`;
  const faits = tous.filter((s) => s.fait).length;
  const liste = listeSucces();
  if (!liste.some((s) => s.id === etat.choix)) etat.choix = liste[0]?.id ?? null;
  const choisi = tous.find((s) => s.id === etat.choix);
  const enDirect = etat.courant && etat.courant.appid === j.appid;
  return `
    <section class="hero" style="--art:url('${j.images?.hero || art(j.appid, "library_hero.jpg")}'), url('${j.images?.header || art(j.appid, "header.jpg")}')">
      <img class="logo" src="${esc(j.images?.logo || art(j.appid, "logo.png"))}" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false">
      <h1 class="large" hidden>${esc(j.nom)}</h1>
      <div class="avancee">
        ${anneau(faits / tous.length)}
        <div class="texte-avancee">${j.de ? `<span class="de-qui">${icone("amis", 13)} Succès de ${esc(j.de.nom)}</span>` : ""}<b class="chiffres">${faits} / ${tous.length} succès</b>
          <span class="chiffres">${nombre(tous.reduce((n, s) => n + (s.fait ? s.points || 0 : 0), 0))} points gagnés sur ce jeu</span>
          ${j.ratables?.aucun ? `<span class="rien-a-rater" title="D'après ${esc(j.ratables.source)}">${icone("ok", 13)} Rien de ratable dans ce jeu</span>` : ""}
        <div class="suivi">${j.de ? `<button class="retour" data-retour-profil="${j.de.steamid}">${icone("retour", 13)} Retour au profil de ${esc(j.de.nom)}</button>`
          : enDirect ? `<span class="point"></span>Suivi en direct pendant que tu joues`
          : `<button class="retour" data-retour>${icone("retour", 13)} ${etat.courant ? "Revenir au jeu en cours" : "Fermer cet aperçu"}</button>`}</div></div>
      </div>
    </section>
    ${j.de ? `<div class="bandeau-ami">${icone("amis", 15)}<span>Tu regardes les succès de <b>${esc(j.de.nom)}</b> : les dates de déblocage aident à repérer une triche.</span>
      <button class="bouton second petit" data-triche="${j.appid}" data-de="${j.de.steamid}">${(etat.amis?.triche?.[j.de.steamid] || []).includes(j.appid) ? "Retirer le signalement" : `${icone("alerte", 14)} Signaler comme triché`}</button></div>` : ""}
    ${j.fiche || j.coop?.length ? `<div class="fiche-et-coop">${ficheJeu(j)}${bandeCoop(j)}</div>` : ""}
    ${contenusJeu(j)}
    ${outils(FILTRES_SUCCES, etat.filtreSucces, succesDuContenu(j), "data-filtre", "Chercher un succès")}
    <div class="colonnes">
      <div class="liste">${(etat.filtreSucces === "plan" && j.fiche && !etat.recherche ? listePlan(j, liste) : liste.map(ligneSucces).join("")) || (etat.recherche ? videRecherche() : etat.filtreSucces === "ratables" ? videRatables(j) : `<div class="vide">${etat.filtreSucces === "afaire" ? `<strong>Tout est débloqué</strong>${j.ensembles?.some((e) => e.id === etat.ensemble) ? "Ce contenu" : "Ce jeu"} est terminé à 100 %.` : "Aucun succès ici."}</div>`)}</div>
      <aside class="detail">${choisi ? detailSucces(choisi) : ""}</aside>
    </div>`;
}

