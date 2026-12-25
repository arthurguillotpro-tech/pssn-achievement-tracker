// Page Amis Passione : classement, activité, choix des amis.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Amis Passione ----------
function ilYa(ts) {
  const m = Math.round((Date.now() / 1000 - ts) / 60);
  return m < 60 ? `il y a ${Math.max(m, 1)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
}

function pageAmis() {
  const a = etat.amis;
  const entete = (sous, actions) => `<div class="entete-page"><div><h1 class="large">Amis Passione</h1><p>${sous}</p></div><div class="boutons">${actions}</div></div>`;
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
    ? `<button class="bouton" disabled>${icone("actualiser", 14)} ${esc(etat.amisProgres.nom)} ${etat.amisProgres.ami}/${etat.amisProgres.sur}</button>`
    : `<button class="bouton second" data-amis-analyser title="Recalcule tous les scores maintenant (sinon c'est fait tout seul en fond)">${icone("actualiser", 14)} Mettre à jour</button>`;
  const actions = (membres.length ? maj : "") + `<button class="bouton second" data-amis-choisir>${icone("amis", 14)} Choisir mes amis</button>`;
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
  const avatar = (j, t = 40) => `<span class="avatar-ami" style="--t:${t}px"><img src="${esc(j.avatar || "")}" alt="">${pres[j.steamid]?.jeu ? `<i class="pastille jeu"></i>` : pres[j.steamid]?.statut > 0 ? `<i class="pastille ligne"></i>` : ""}</span>`;

  // --- podium : les trois premiers, et ta place si tu n'y es pas ---
  const GEMMES = ["or", "argent", "bronze"];
  const podium = classes.slice(0, 3).map((j, i) => `
    <button class="podium-carte p${i + 1} ${j.moi ? "moi" : ""}" data-profil="${j.steamid}" style="--avatar:url('${esc(j.avatar || "")}')" title="Voir le profil de ${esc(j.nom)}">
      <span class="podium-gemme">${gemme(GEMMES[i], i === 0 ? "moyen" : "mini", i === 0)}</span>
      ${avatar(j, i === 0 ? 76 : 60)}
      <b class="podium-nom">${esc(j.nom)}${j.moi ? " (toi)" : ""}${marqueApp(j.steamid)}</b>
      <span class="podium-rang">${j.niveau != null ? badgeRang(j.niveau, 20) : ""}${esc(j.rang || "")}</span>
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

  const nApp = membres.filter((id) => app[id]).length;
  const sousTitre = `${nb(membres.length, "membre suivi", "membres suivis")}${nApp ? ` · ${nApp} sur l'app` : ""}${enJeu.length ? ` · ${nb(enJeu.length, "joue", "jouent")} en ce moment` : ""}. Clique sur quelqu'un pour voir son profil.`;
  return entete(sousTitre, actions) + `
    <section class="podium">${podium}${carteMoi}</section>
    <div class="amis-corps">
      <div class="panneau-amis">
        <div class="tete-panneau"><h3 class="section">${icone("trophee", 15)} Classement</h3>
          <div class="onglets-tri">${Object.entries(TRIS).map(([k, [lib]]) => `<button class="filtre ${tri === k ? "actif" : ""}" data-tri-amis="${k}">${lib}</button>`).join("")}</div></div>
        <div class="liste-classement">
        ${classes.map((j, i) => `<div class="joueur cliquable ${j.moi ? "moi" : ""}" data-profil="${j.steamid}" title="Voir le profil de ${esc(j.nom)}">
          <span class="place chiffres ${i < 3 ? `p${i + 1}` : ""}">${i + 1}</span>${avatar(j)}
          <span class="qui"><b>${esc(j.nom)}${j.moi ? " (toi)" : ""}${marqueApp(j.steamid)}</b>
            <small>${statut(j) || `${j.niveau != null ? badgeRang(j.niveau, 16) : ""}${esc(j.rang || "")}`}</small></span>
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

