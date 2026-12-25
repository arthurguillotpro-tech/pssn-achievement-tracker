// Page Amis Passione : classement, activité, choix des amis.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Amis Passione ----------
function ilYa(ts) {
  const m = Math.round((Date.now() / 1000 - ts) / 60);
  return m < 60 ? `il y a ${Math.max(m, 1)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
}

function pageAmis() {
  const a = etat.amis;
  const entete = (sous, actions) => `<div class="entete-page"><div><h1 class="large">Amis Passione</h1><p>${sous}</p></div><div class="entete-actions">${actions}</div></div>`;
  // --- choisir ses amis dans la liste Steam ---
  if (etat.amisListe) {
    if (etat.amisListe === "chargement") return entete("Ta liste d'amis Steam arrive…", "") + `<div class="vide">Chargement de ta liste d'amis Steam…</div>`;
    if (etat.amisListe.erreur) return entete("", `<button class="bouton second" data-amis-fermer>Retour</button>`) +
      `<div class="vide"><strong>Liste d'amis inaccessible</strong>${esc(etat.amisListe.erreur)}. Mets ta liste d'amis en public dans la confidentialité de ton profil Steam.</div>`;
    const q = norm(etat.chercheAmi || "");
    const liste = etat.amisListe.filter((f) => !q || norm(f.nom || "").includes(q))
      .sort((x, y) => etat.amisChoix.has(y.steamid) - etat.amisChoix.has(x.steamid) || (x.nom || "").localeCompare(y.nom || ""));
    return entete(`Coche les membres de Passione à suivre : ${nb(etat.amisChoix.size, "ami choisi", "amis choisis")}.`,
      `<button class="bouton second" data-amis-fermer>Annuler</button><button class="bouton" data-amis-enregistrer>${icone("ok", 14)} Enregistrer</button>`) + `
      <div class="outils"><label class="recherche">${icone("chercher", 14)}<input id="cherche-ami" placeholder="Chercher un ami" value="${esc(etat.chercheAmi || "")}" spellcheck="false"></label></div>
      <div class="choix-amis">${liste.map((f) => `
        <button class="ami ${etat.amisChoix.has(f.steamid) ? "actif" : ""}" data-ami="${f.steamid}">
          <img src="${esc(f.avatar || "")}" alt=""><span><b>${esc(f.nom || f.steamid)}</b><small>${f.prive ? "Profil privé : ses scores resteront vides" : "Profil public"}</small></span>
          <span class="coche">${etat.amisChoix.has(f.steamid) ? icone("ok", 14) : ""}</span></button>`).join("") || `<div class="vide">Personne ne s'appelle « ${esc(etat.chercheAmi)} » dans ta liste.</div>`}</div>`;
  }
  const membres = a?.membres || [];
  const maj = etat.amisProgres
    ? `<button class="bouton second" disabled>${icone("actualiser", 14)} ${esc(etat.amisProgres.nom)} ${etat.amisProgres.ami}/${etat.amisProgres.sur}</button>`
    : menu("amis", icone("points", 16), choixMenu("data-amis-analyser", "Mettre à jour les scores", { avant: icone("actualiser", 15), aide: "Sinon c'est fait tout seul en fond" }) + choixMenu("data-amis-choisir", "Choisir mes amis", { avant: icone("amis", 15) }), { classe: "rond", titre: "Plus d'actions", fleche: false });
  const actions = membres.length ? maj : `<button class="bouton second" data-amis-choisir>${icone("amis", 14)} Choisir mes amis</button>`;
  if (!membres.length) return entete("Le classement de tes amis du serveur, leurs trophées en direct et leurs profils.", actions) +
    `<div class="vide"><strong>Aucun ami pour l'instant</strong>Choisis les membres de Passione dans ta liste d'amis Steam pour lancer le classement.<br><button class="bouton" data-amis-choisir>${icone("amis", 14)} Choisir mes amis</button></div>`;

  const moi = a.moi || {}, pres = a.presence || {}, app = a.surApp || {};
  // petit logo de l'app à côté du nom : cet ami a l'app ouverte en ce moment
  const marqueApp = (id) => app[id] ? `<img class="sur-app" src="icone.png" alt="" title="Sur l'app en ce moment${app[id].version ? ` (version ${esc(app[id].version)})` : ""}">` : "";
  const tous = [
    { steamid: moi.steamid, moi: true, nom: a.profils[moi.steamid]?.nom || "Toi", avatar: a.profils[moi.steamid]?.avatar, points: moi.points || 0, rang: moi.rang?.nom, niveau: moi.rang?.niveau, finis: moi.finis || 0, rares: moi.rares || 0 },
    ...membres.map((id) => ({ steamid: id, nom: a.profils[id]?.nom || id, avatar: a.profils[id]?.avatar, ...a.scores[id] })),
  ];
  const TRIS = { points: ["Points", (j) => j.points, (v) => `${nombre(v)} pts`], finis: ["Jeux à 100 %", (j) => j.finis, (v) => nb(v, "jeu", "jeux")], rares: ["Trophées rares", (j) => j.rares, (v) => nb(v, "rare", "rares")] };
  const tri = TRIS[etat.triAmis] ? etat.triAmis : "points", [, val, fmt] = TRIS[tri];
  const classes = tous.filter((j) => val(j) != null).sort((x, y) => val(y) - val(x));
  const sans = tous.filter((j) => val(j) == null);
  const tete = val(classes[0]) || 1;
  const enJeu = membres.filter((id) => pres[id]?.jeu);
  // statut en direct d'un joueur : en jeu > en ligne > son rang
  const statut = (j) => {
    if (j.moi) return null;
    const p = pres[j.steamid];
    if (p?.jeu) return `<span class="statut en-jeu">${esc(p.jeu)}</span>`;
    if (app[j.steamid]) return `<span class="statut sur-l-app">Sur l'app</span>`;
    if (p?.statut > 0) return `<span class="statut en-ligne">En ligne sur Steam</span>`;
    return null;
  };
  const avatar = (j, t = 40) => `<span class="avatar-ami" style="--t:${t}px"><img src="${esc(j.avatar || "")}" alt="">${pres[j.steamid]?.jeu ? `<i class="pastille jeu"></i>` : pres[j.steamid]?.statut > 0 ? `<i class="pastille connecte"></i>` : ""}</span>`;

  // --- podium : les trois premiers, et ta place si tu n'y es pas ---
  const GEMMES = ["or", "argent", "bronze"];
  const podium = classes.slice(0, 3).map((j, i) => `
    <button class="podium-carte p${i + 1} ${j.moi ? "moi" : ""}" data-profil="${j.steamid}" style="--avatar:url('${esc(j.avatar || "")}')" title="Voir le profil de ${esc(j.nom)}">
      <span class="podium-gemme">${gemme(GEMMES[i], i === 0 ? "moyen" : "mini", i === 0)}</span>
      ${avatar(j, i === 0 ? 76 : 60)}
      <b class="podium-nom">${esc(j.nom)}${j.moi ? " (toi)" : ""}${marqueApp(j.steamid)}</b>
      <span class="podium-rang">${j.niveau != null ? badgeRang(j.niveau, 26) : ""}${esc(j.rang || "")}</span>
      <span class="podium-valeur chiffres">${fmt(val(j))}</span>
      ${i > 0 ? `<small class="podium-ecart chiffres">${nombre(val(classes[i - 1]) - val(j))} derrière ${esc(classes[i - 1].nom)}</small>` : `<small class="podium-ecart">En tête</small>`}
    </button>`).join("");
  const maPlace = classes.findIndex((j) => j.moi);
  const carteMoi = maPlace > 2 ? (() => { const devant = classes[maPlace - 1];
    return `<div class="podium-moi"><span class="place-moi chiffres">${maPlace + 1}<sup>e</sup></span><div><b>Ta place</b>
      <small>${fmt(val(classes[maPlace]))} · encore <b class="chiffres">${nombre(val(devant) - val(classes[maPlace]) + 1)}</b> pour passer devant ${esc(devant.nom)}</small></div></div>`; })() : "";

  // --- activité regroupée par jour, avec filtre ---
  const jour = (ts) => { const d = new Date(ts * 1000), auj = new Date(); const ecart = Math.round((new Date(auj.toDateString()) - new Date(d.toDateString())) / 86400000);
    return ecart === 0 ? "Aujourd'hui" : ecart === 1 ? "Hier" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); };
  const filtreAct = etat.filtreActivite || "tout";
  const activite = (etat.activite || a.fil || []).filter((e) => filtreAct !== "rares" || (e.pct != null && e.pct < (etat.reglages.seuil || 5)));
  let dernierJour = "";
  const fil = activite.map((e) => { const palier = e.palier || palierDuPct(e.pct), p = PALIERS[palier], j = jour(e.quand);
    const titre = j !== dernierJour ? `<h4 class="jour">${(dernierJour = j)}</h4>` : "";
    return `${titre}<div class="evenement cliquable" style="--p:${p.couleur}" title="${esc(e.desc || "Voir ce succès")}" data-voir-succes="${esc(e.id || "")}" data-appid="${e.appid}" data-de="${e.steamid}" data-nom="${esc(e.succes || "")}">
      ${e.icone ? `<span class="icone-succes p-${palier}"><img src="${esc(e.icone)}" loading="lazy"></span>` : `<span class="icone-succes">${gemme(palier)}</span>`}
      <span class="texte-evenement"><span class="ligne1"><b class="lien-profil" data-profil="${e.steamid}" title="Voir le profil de ${esc(e.nom)}">${esc(e.nom)}</b><time>${new Date(e.quand * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</time></span>
        <b class="succes-evenement">${esc(e.succes || `Un trophée ${p.article}`)}</b>
        <small>${gemme(palier)}<span style="color:${p.couleur}">${p.nom}</span><span class="jeu-evt" title="${esc(e.jeu)}">· ${esc(e.jeu)}${e.pct != null ? ` · ${esc(pctTxt(e.pct))}` : ""}</span></small></span></div>`; }).join("");

  const vue = etat.vueAmis || "classement";
  const ongletsAmis = `<div class="onglets-page" role="tablist">${[["classement", "trophee", "Classement"], ["saison", "calendrier", "Saison"], ["bingo", "grille", "Bingo"]]
    .map(([k, ic, lib]) => `<button role="tab" aria-selected="${vue === k}" class="${vue === k ? "actif" : ""}" data-vue-amis="${k}">${icone(ic, 14)} ${lib}</button>`).join("")}</div>`;
  const nApp = membres.filter((id) => app[id]).length;
  const sousTitre = `${nb(membres.length, "membre suivi", "membres suivis")}${nApp ? ` · ${nApp} sur l'app` : ""}${enJeu.length ? ` · ${nb(enJeu.length, "joue", "jouent")} en ce moment` : ""}`;
  if (vue === "saison") return entete(sousTitre, ongletsAmis + actions) + vueSaison(avatar, marqueApp);
  if (vue === "bingo") return entete(sousTitre, ongletsAmis + actions) + vueBingo(avatar);
  return entete(sousTitre, ongletsAmis + actions) + `
    <section class="podium">${podium}${carteMoi}</section>
    <div class="amis-corps">
      <div class="panneau-amis">
        <div class="tete-panneau"><h3 class="section">${icone("trophee", 15)} Classement</h3>
          <div class="onglets-tri">${Object.entries(TRIS).map(([k, [lib]]) => `<button class="filtre ${tri === k ? "actif" : ""}" data-tri-amis="${k}">${lib}</button>`).join("")}</div></div>
        <div class="liste-classement">
        ${classes.map((j, i) => `<div class="joueur cliquable ${j.moi ? "moi" : ""}" data-profil="${j.steamid}" title="Voir le profil de ${esc(j.nom)}">
          <span class="place chiffres ${i < 3 ? `p${i + 1}` : ""}">${i + 1}</span>${avatar(j)}
          <span class="qui"><b>${esc(j.nom)}${j.moi ? " (toi)" : ""}${marqueApp(j.steamid)}</b>
            <small>${statut(j) || `${j.niveau != null ? badgeRang(j.niveau, 18) : ""}${esc(j.rang || "")}`}</small></span>
          <span class="barre-score"><i style="width:${Math.max(2, (val(j) / tete) * 100)}%"></i></span>
          <span class="pts chiffres">${fmt(val(j))}</span></div>`).join("")}
        ${sans.map((j) => `<div class="joueur cliquable sans-score" data-profil="${j.steamid}">
          <span class="place">–</span>${avatar(j)}<span class="qui"><b>${esc(j.nom)}</b><small>${j.erreur ? esc(j.erreur === "CLE" ? "Profil privé : ses succès ne sont pas publics." : j.erreur) : "Scores pas encore calculés"}</small></span></div>`).join("")}
        </div>
      </div>
      <aside class="panneau-amis">
        ${enJeu.length ? `<div class="en-ce-moment"><h3 class="section">${icone("lecture", 14)} En ce moment</h3>
          <div class="joue-bande">${enJeu.map((id) => `<button class="joue" data-profil="${id}" title="${esc(a.profils[id]?.nom || "")} joue à ${esc(pres[id].jeu)}">
            <img class="joue-art" src="${esc(art(pres[id].jeuId, "header.jpg"))}" alt="" loading="lazy" onerror="this.remove()">
            <span class="joue-qui">${avatar({ steamid: id, avatar: a.profils[id]?.avatar }, 26)}<span><b>${esc(a.profils[id]?.nom || id)}</b><small>${esc(pres[id].jeu)}</small></span></span></button>`).join("")}</div></div>` : ""}
        <div class="tete-panneau"><h3 class="section">${icone("ruban", 15)} Activité</h3>
          <div class="onglets-tri"><button class="filtre ${filtreAct === "tout" ? "actif" : ""}" data-filtre-activite="tout">Tout</button><button class="filtre ${filtreAct === "rares" ? "actif" : ""}" data-filtre-activite="rares">Rares</button></div></div>
        <div class="fil-activite">${fil || `<p class="desc">${!etat.activite ? "Chargement de l'activité…" : filtreAct === "rares" ? "Aucun trophée rare chez tes amis ces 14 derniers jours." : "Aucun succès chez tes amis ces 14 derniers jours."} Les nouveaux succès sont vérifiés toutes les 5 minutes, et chaque minute pour ceux qui jouent.</p>`}</div>
      </aside>
    </div>`;
}

// Pourquoi un jeu ne compte pas : affiché dans la Bibliothèque et les profils.
function raisonTriche(g) {
  const quand = g.rush ? new Date(g.rush.quand * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
  return {
    rush: `${g.rush?.n ?? "Presque tous ses"} succès sur ${g.faits} débloqués en moins de 5 minutes${quand ? `, le ${quand}` : ""}`,
    rafale: `${g.rush?.n} succès débloqués dans les mêmes 10 secondes${quand ? `, le ${quand}` : ""}, ce qu'on ne peut pas faire en jouant`,
    vitesse: `${g.faits} succès pour ${String(Math.round((g.minutes ?? g.heures * 60) / 6) / 10).replace(".", ",")} h de jeu : plus de 40 succès par heure`,
    manuel: "Signalé comme triché par toi",
  }[g.raison] || "Presque tous ses succès sont tombés en quelques minutes";
}


// ---------- Saison Passione : le classement du mois, les séries et les saisons passées ----------
const PLACES = ["or", "argent", "bronze"];
function vueSaison(avatar, marqueApp) {
  const P = etat.passione;
  if (!P) return `<div class="vide">Calcul de la saison…<br><small>Il faut que ta bibliothèque et celles de tes amis aient été analysées une fois.</small></div>`;
  const s = P.saison, jm = P.bingo?.jeuMois, moi = P.moi;
  const tete = s.classement[0]?.points || 1;
  const serie = (id) => P.series[id] || { actuelle: 0, record: 0 };
  const series = Object.entries(P.series).map(([id, x]) => ({ id, ...x, nom: id === moi ? "Toi" : etat.amis?.profils[id]?.nom || id, avatar: etat.amis?.profils[id]?.avatar }))
    .filter((x) => x.actuelle > 0 || x.record > 0).sort((a, b) => b.actuelle - a.actuelle || b.record - a.record).slice(0, 8);
  return `
    <section class="saison-tete" ${jm ? `style="--art:url('${art(jm.appid, "header.jpg")}')"` : ""}>
      <div><span class="sur-titre">${icone("calendrier", 13)} Saison en cours</span><h2 class="large">${esc(s.nom.replace(/^./, (c) => c.toUpperCase()))}</h2>
        <p>Les points gagnés ce mois-ci seulement. Tout le monde repart de zéro le 1<sup>er</sup> : fin dans <b class="chiffres">${nb(s.joursRestants, "jour")}</b>.</p></div>
      ${jm ? `<button class="jeu-du-mois" data-voir-jeu="${jm.appid}" title="Voir ce jeu"><span class="sur-titre">${icone("etoile", 13)} Jeu du mois</span><b>${esc(jm.nom || "")}</b>
        <small>${nb(jm.joueurs, "membre a", "membres ont")} avancé dessus le mois dernier</small></button>` : ""}
    </section>
    <div class="amis-corps">
      <div class="panneau-amis">
        <div class="tete-panneau"><h3 class="section">${icone("trophee", 15)} Classement du mois</h3></div>
        <div class="liste-classement">${s.classement.length ? s.classement.map((r, i) => `
          <div class="joueur cliquable ${r.id === moi ? "moi" : ""}" data-profil="${r.id}" title="Voir le profil de ${esc(r.nom)}">
            <span class="place chiffres ${i < 3 ? `p${i + 1}` : ""}">${i + 1}</span>${avatar({ steamid: r.id, avatar: r.avatar })}
            <span class="qui"><b>${esc(r.id === moi ? `${r.nom} (toi)` : r.nom)}${marqueApp(r.id)}</b>
              <small class="chiffres">${nb(r.succes, "succès").replace("succèss", "succès")}${r.rares ? ` · ${nb(r.rares, "rare")}` : ""}${r.finis ? ` · ${nb(r.finis, "jeu fini", "jeux finis")}` : ""}${serie(r.id).actuelle > 1 ? ` · ${icone("flamme", 11)} ${serie(r.id).actuelle} j` : ""}</small></span>
            <span class="barre-score"><i style="width:${Math.max(2, (r.points / tete) * 100)}%"></i></span>
            <span class="pts chiffres">${nombre(r.points)} pts</span></div>`).join("")
          : `<p class="desc">Personne n'a encore débloqué de succès ce mois-ci. Le premier prend la tête !</p>`}</div>
      </div>
      <aside class="panneau-amis">
        <div class="tete-panneau"><h3 class="section">${icone("flamme", 15)} Séries</h3></div>
        <p class="desc petite">Jours d'affilée avec au moins un succès. Pas encore de succès aujourd'hui ? La série tient jusqu'à minuit.</p>
        <div class="series">${series.map((x) => `<div class="serie ${x.id === moi ? "moi" : ""} ${x.aujourdhui ? "" : "en-danger"}">
          ${avatar({ steamid: x.id, avatar: x.avatar }, 28)}<b>${esc(x.nom)}</b>
          <span class="flamme-n chiffres" title="Série en cours">${icone("flamme", 13)} ${x.actuelle}</span>
          <small class="chiffres" title="Plus longue série">record ${x.record}</small></div>`).join("") || `<p class="desc">Aucune série en cours.</p>`}</div>
        <div class="tete-panneau"><h3 class="section">${icone("ruban", 15)} Saisons passées</h3></div>
        <div class="saisons-passees">${s.passees.slice(0, 6).map((x) => `<div class="saison-passee"><b>${esc(x.nom)}</b>
          <span class="podium-mini">${x.podium.map((r, i) => `<span class="mini-place" title="${i + 1}${i ? "e" : "er"} : ${esc(r.nom)}, ${nombre(r.points)} points">${gemme(PLACES[i], "mini")}<span>${esc(r.id === moi ? "Toi" : r.nom)}</span></span>`).join("")}</span></div>`).join("")
          || `<p class="desc">Les saisons passées s'afficheront ici.</p>`}</div>
      </aside>
    </div>`;
}

// ---------- Bingo Passione : la carte de la semaine ----------
function vueBingo(avatar) {
  const P = etat.passione;
  if (!P) return `<div class="vide">Préparation de la carte de Bingo…</div>`;
  const b = P.bingo, moi = b.joueurs.find((j) => j.id === P.moi) || { coches: [], lignes: 0, nb: 0 };
  const lignesFaites = new Set();
  for (const l of [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]) if (l.every((i) => moi.coches[i])) l.forEach((i) => lignesFaites.add(i));
  const NIV = ["", "Facile", "Moyen", "Difficile"];
  return `
    <section class="bingo-corps">
      <div class="bingo-carte-zone">
        <div class="bingo-tete"><div><span class="sur-titre">${icone("grille", 13)} Semaine ${b.semaine.num}</span><h2 class="large">Ta carte de Bingo</h2>
          <p>La même carte pour tout Passione. Les cases se cochent toutes seules avec tes succès de la semaine. Fin ${b.semaine.joursRestants <= 1 ? "ce soir à minuit" : `dans <b class="chiffres">${nb(b.semaine.joursRestants, "jour")}</b>`}.</p></div>
          <div class="bingo-score"><b class="chiffres">${moi.lignes}</b><small>${moi.lignes > 1 ? "lignes" : "ligne"}</small>${moi.plein ? `<span class="plein">Carton plein !</span>` : ""}</div></div>
        <div class="bingo-grille">${b.cases.map((c, i) => `<div class="bingo-case n${c.niveau} ${moi.coches[i] ? "cochee" : ""} ${lignesFaites.has(i) ? "en-ligne" : ""} ${c.id === "jeumois" ? "centre" : ""}" style="--i:${i}" title="${esc(c.aide || NIV[c.niveau])}">
          <span class="bingo-texte">${esc(c.texte)}${c.id === "jeumois" && b.jeuMois ? `<small>${esc(b.jeuMois.nom || "")}</small>` : ""}</span>
          <span class="bingo-marque">${moi.coches[i] ? icone("ok", 18) : `<small>${NIV[c.niveau]}</small>`}</span></div>`).join("")}</div>
      </div>
      <aside class="panneau-amis bingo-joueurs">
        <div class="tete-panneau"><h3 class="section">${icone("amis", 15)} Où en est Passione</h3></div>
        ${b.joueurs.map((j) => `<div class="bingo-joueur ${j.id === P.moi ? "moi" : ""} cliquable" data-profil="${j.id}">
          ${avatar({ steamid: j.id, avatar: j.avatar }, 30)}
          <span class="qui"><b>${esc(j.id === P.moi ? "Toi" : j.nom)}</b><small class="chiffres">${j.plein ? "Carton plein" : `${nb(j.lignes, "ligne")} · ${j.nb}/9 cases`}</small></span>
          <span class="mini-grille">${j.coches.map((c) => `<i class="${c ? "on" : ""}"></i>`).join("")}</span></div>`).join("")}
        <p class="desc petite">Une ligne, une colonne ou une diagonale complète compte. Chaque ligne est annoncée à tes amis${etat.reglages.discordOk ? " et sur Discord" : ""}.</p>
      </aside>
    </section>`;
}
