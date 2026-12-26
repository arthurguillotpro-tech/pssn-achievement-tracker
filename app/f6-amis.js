// Page Amis : classement et activité, échelle des rangs, palmarès des mois passés, choix des amis.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
function ilYa(ts) {
  const m = Math.round((Date.now() / 1000 - ts) / 60), j = Math.round(m / 1440);
  return m < 60 ? `il y a ${Math.max(m, 1)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : j < 60 ? `il y a ${j} j` : j < 700 ? `il y a ${Math.round(j / 30.44)} mois` : `il y a ${Math.round(j / 365.25)} ans`;
}

function pageAmis() {
  const a = etat.amis;
  const entete = (sous, actions) => `<div class="entete-page"><div><h1 class="large">Amis</h1><p>${sous}</p></div><div class="entete-actions">${actions}</div></div>`;
  // --- choisir ses amis dans la liste Steam ---
  if (etat.amisListe) {
    if (etat.amisListe === "chargement") return entete("Ta liste d'amis Steam arrive…", "") + `<div class="vide">Chargement de ta liste d'amis Steam…</div>`;
    if (etat.amisListe.erreur) return entete("", `<button class="bouton second" data-amis-fermer>Retour</button>`) +
      `<div class="vide"><strong>Liste d'amis inaccessible</strong>${/privé/i.test(etat.amisListe.erreur) ? "Mets ta liste d'amis en public dans la confidentialité de ton profil Steam." : "Steam n'a pas répondu. Vérifie ta connexion, puis réessaie."}</div>`;
    const q = norm(etat.chercheAmi || "");
    const liste = etat.amisListe.filter((f) => !q || norm(f.nom || "").includes(q))
      .sort((x, y) => etat.amisChoix.has(y.steamid) - etat.amisChoix.has(x.steamid) || (x.nom || "").localeCompare(y.nom || ""));
    return entete(`Coche les amis à suivre : ${nb(etat.amisChoix.size, "ami choisi", "amis choisis")}.`,
      `<button class="bouton second" data-amis-fermer>Annuler</button><button class="bouton" data-amis-enregistrer>${icone("ok", 14)} Enregistrer</button>`) + `
      <div class="outils"><label class="recherche">${icone("chercher", 14)}<input id="cherche-ami" placeholder="Chercher un ami" value="${esc(etat.chercheAmi || "")}" spellcheck="false"></label></div>
      <div class="choix-amis">${liste.map((f) => `
        <button class="ami ${etat.amisChoix.has(f.steamid) ? "actif" : ""}" data-ami="${f.steamid}">
          <img src="${esc(f.avatar || "")}" alt=""><span><b>${esc(f.nom || f.steamid)}</b><small>${f.prive ? "Profil privé : ses scores resteront vides" : "Profil visible"}</small></span>
          <span class="coche">${etat.amisChoix.has(f.steamid) ? icone("ok", 14) : ""}</span></button>`).join("") || `<div class="vide">Personne ne s'appelle « ${esc(etat.chercheAmi)} » dans ta liste.</div>`}</div>`;
  }
  if (sansCle()) return entete("Le classement et l'activité de ton groupe.", "") + sansCle();
  const membres = a?.membres || [];
  const maj = etat.amisProgres
    ? `<button class="bouton second" disabled>${icone("actualiser", 14)} ${esc(etat.amisProgres.nom)} ${etat.amisProgres.ami}/${etat.amisProgres.sur}</button>`
    : menu("amis", icone("points", 16), choixMenu("data-amis-analyser", "Mettre à jour les scores", { avant: icone("actualiser", 15), aide: "Sinon c'est fait tout seul en fond" }) + choixMenu("data-amis-choisir", "Choisir mes amis", { avant: icone("amis", 15) }), { classe: "rond", titre: "Plus d'actions", fleche: false });
  const actions = membres.length ? maj : `<button class="bouton second" data-amis-choisir>${icone("amis", 14)} Choisir mes amis</button>`;
  if (!membres.length) return entete("Le classement entre amis, leurs trophées en direct et leurs profils.", actions) +
    `<div class="vide"><strong>Aucun ami pour l'instant</strong>Choisis qui suivre dans ta liste d'amis Steam pour lancer le classement.<br><button class="bouton" data-amis-choisir>${icone("amis", 14)} Choisir mes amis</button></div>`;

  const vue = VUES_AMIS[etat.vueAmis] ? etat.vueAmis : "classement", app = a.surApp || {}, enJeu = membres.filter((id) => a.presence?.[id]?.jeu), nApp = membres.filter((id) => app[id]).length;
  const onglets = `<div class="onglets-page" role="tablist">${Object.entries(VUES_AMIS).map(([k, [ic, lib]]) => `<button role="tab" aria-selected="${vue === k}" class="${vue === k ? "actif" : ""}" data-vue-amis="${k}">${icone(ic, 14)} ${lib}</button>`).join("")}</div>`;
  const sousTitre = `${nb(membres.length, "ami suivi", "amis suivis")}${nApp ? ` · ${nApp} sur l'app` : ""}${enJeu.length ? ` · ${nb(enJeu.length, "joue", "jouent")} en ce moment` : ""}`;
  return entete(sousTitre, onglets + actions) + { classement: vueClassement, rangs: vueRangs, palmares: vuePalmares }[vue]();
}
const VUES_AMIS = { classement: ["trophee", "Classement"], rangs: ["ruban", "Rangs"], palmares: ["calendrier", "Palmarès"] };

// ---------- morceaux communs ----------
const avatarAmi = (id, t = 40, src = etat.amis?.profils?.[id]?.avatar) => { const p = etat.amis?.presence?.[id];
  return `<span class="avatar-ami" style="--t:${t}px"><img src="${esc(src || "")}" alt="">${p?.jeu ? `<i class="pastille jeu"></i>` : p?.statut > 0 ? `<i class="pastille connecte"></i>` : ""}</span>`; };
// petit logo de l'app à côté du nom : cet ami a l'app ouverte en ce moment
const marqueApp = (id) => { const x = etat.amis?.surApp?.[id]; return x ? `<img class="sur-app" src="icone.png" alt="" title="Sur l'app en ce moment${x.version ? ` (version ${esc(x.version)})` : ""}">` : ""; };
// Bouton « Bravo » d'un succès d'ami. Seulement pour ceux dont l'app sait le recevoir (1.7 et plus) : sinon il partirait dans le vide.
const cleBravo = (e) => `${e.steamid}:${e.appid}:${e.id}`;
function boutonBravo(e) {
  const b = etat.bravos; if (!b || !e.id || !e.steamid) return "";
  if (b.envoyes.includes(cleBravo(e))) return `<span class="bravo fait">${icone("ok", 13)} Bravo envoyé</span>`;
  return b.app.includes(e.steamid) && Date.now() / 1000 - e.quand < 14 * 86400 ? `<button class="bravo" data-bravo="${esc(e.id)}" data-appid="${e.appid}" data-de="${e.steamid}" title="Féliciter ${esc(e.nom)}">${icone("etoile", 13)} Bravo</button>` : "";
}
const nomJoueur = (j) => `${esc(j.nom)}${j.moi ? " (toi)" : ""}`;
const placeTxt = (n) => `${n}<sup>${n === 1 ? "er" : "e"}</sup>`;
const METAUX = ["or", "argent", "bronze"];
// Toi et tes amis, avec le total de points de chacun (celui qui donne le rang).
function joueurs() {
  const a = etat.amis, moi = a.moi || {};
  return [{ id: moi.steamid, moi: true, nom: a.profils[moi.steamid]?.nom || "Toi", avatar: a.profils[moi.steamid]?.avatar, points: moi.points || 0, finis: moi.finis || 0, rares: moi.rares || 0 },
    ...(a.membres || []).map((id) => { const { points, finis, rares, erreur } = a.scores[id] || {}; return { id, nom: a.profils[id]?.nom || id, avatar: a.profils[id]?.avatar, points, finis, rares, erreur }; })];
}

// ---------- classement ----------
const PERIODES = { toujours: "Depuis toujours", mois: "Ce mois-ci", semaine: "7 jours" };
// progression : seulement sur « Ce mois-ci ». Chacun est comparé à lui-même : un débutant peut battre le plus gros joueur.
const CRITERES = { points: ["Points", (v) => nombre(v), "point", "points"], finis: ["Jeux à 100 %", (v) => nombre(v), "jeu", "jeux"], rares: ["Saphir et diamant", (v) => nombre(v), "trophée", "trophées"], progression: ["Progression", (v) => `${nombre(v)} %`, "", ""] };
const criteresDe = (periode) => Object.entries(CRITERES).filter(([k]) => k !== "progression" || periode === "mois");
function classementDe(periode, critere) {
  const P = etat.passione, tous = joueurs(), gains = new Map((P?.semaine || []).map((r) => [r.id, r]));
  const source = periode === "toujours" ? null : new Map((periode === "mois" ? P?.saison?.classement || [] : P?.semaine || []).map((r) => [r.id, r]));
  const l = tous.map((j) => { const x = source ? source.get(j.id) : j; return { ...j, detail: source ? x : null, val: source ? x?.[critere] || 0 : j[critere], gain: gains.get(j.id)?.[critere] || 0 }; });
  const classes = l.filter((j) => j.val != null && (periode === "toujours" || j.val > 0)).sort((x, y) => y.val - x.val || (y.points || 0) - (x.points || 0));
  // places gagnées ou perdues : le même classement il y a 7 jours
  if (periode === "toujours") { const avant = [...classes].sort((x, y) => y.val - y.gain - (x.val - x.gain)); for (const [i, j] of classes.entries()) j.bouge = avant.indexOf(j) - i; }
  return { classes, sans: periode === "toujours" ? l.filter((j) => j.val == null) : [], calcule: periode === "toujours" || !!P };
}
function vueClassement() {
  const a = etat.amis, pres = a.presence || {}, periode = PERIODES[etat.periodeAmis] ? etat.periodeAmis : "toujours", critere = criteresDe(periode).some(([k]) => k === etat.triAmis) ? etat.triAmis : "points";
  const { classes, sans, calcule } = classementDe(periode, critere), [, fmt, un, plusieurs] = CRITERES[critere], unite = (v) => (v > 1 ? plusieurs : un);
  const relatif = critere === "progression", duMois = (j) => nb(j.detail?.points || 0, "point"); // des % de chacun ne se soustraient pas : on montre ses points
  const maPlace = classes.findIndex((j) => j.moi), P = etat.passione, enJeu = a.membres.filter((id) => pres[id]?.jeu);
  // les trois marches : la hauteur dit la place, le métal la couleur
  const marche = (j, i) => `<button class="marche m${i + 1} ${j.moi ? "moi" : ""}" data-profil="${j.id}" title="Voir le profil de ${esc(j.nom)}">
      <span class="marche-avatar">${avatarAmi(j.id, i ? 58 : 74, j.avatar)}<span class="marche-coupe">${gemme(METAUX[i], "mini")}</span></span>
      <b class="marche-nom">${nomJoueur(j)}${marqueApp(j.id)}</b>
      <span class="marche-rang">${badgeRang(rangPrecis(j.points).niveau, 20)}${rangPrecis(j.points).complet}</span>
      <span class="marche-bloc"><i class="marche-n large">${i + 1}</i><span><b class="chiffres">${fmt(j.val)}</b><small>${relatif ? duMois(j) : i ? `à ${fmt(classes[i - 1].val - j.val)} du ${i === 1 ? "1<sup>er</sup>" : "2<sup>e</sup>"}` : `${unite(j.val)}, en tête`}</small></span></span></button>`;
  const podium = classes.length ? `<div class="podium">${classes.slice(0, 3).map(marche).join("")}</div>`
    : `<div class="vide petit"><strong>${calcule ? relatif ? "Personne n'a encore 100 points ce mois-ci" : `Personne n'a marqué ${periode === "mois" ? "ce mois-ci" : "ces 7 derniers jours"}` : "Calcul du classement…"}</strong>${calcule ? (relatif ? "Il en faut 100 pour entrer dans ce classement." : "Le premier succès prend la tête.") : "Il faut que ta bibliothèque et celles de tes amis aient été analysées une fois."}</div>`;
  return `<div class="page-classement">
    <section class="panneau-amis bloc-podium">
      <div class="reglettes"><div class="choix" role="group" aria-label="Période">${Object.entries(PERIODES).map(([k, lib]) => `<button data-periode-amis="${k}" class="${k === periode ? "actif" : ""}">${lib}</button>`).join("")}</div>
        <div class="choix" role="group" aria-label="Classer par">${criteresDe(periode).map(([k, [lib]]) => `<button data-tri-amis="${k}" class="${k === critere ? "actif" : ""}">${lib}</button>`).join("")}</div></div>
      ${podium}
      ${critere === "progression" ? `<p class="note-periode">${icone("graphique", 13)} Tes points du mois, comparés à ta moyenne des 3 mois d'avant (150 au moins). 100 % : comme d'habitude. À partir de 100 points.</p>` : periode === "mois" && P ? `<p class="note-periode">${icone("calendrier", 13)} Tout le monde repart de zéro dans <b class="chiffres">${nb(P.saison.joursRestants, "jour")}</b>.${P.jeuMois ? ` Jeu du mois : <button class="lien" data-voir-jeu="${P.jeuMois.appid}">${esc(P.jeuMois.nom || "")}</button>` : ""}</p>` : ""}
    </section>
    ${maPosition(classes, maPlace, periode, fmt, unite, relatif)}
    <section class="panneau-amis bloc-liste">
      <div class="entete-liste"><span>Place</span><span>Joueur</span><span class="col-rang">Rang</span><span class="col-gain">${periode === "toujours" ? "7 jours" : "Succès"}</span><span class="col-val">${CRITERES[critere][0]}</span></div>
      <div class="liste-classement">
      ${classes.map((j, i) => { const rg = rangPrecis(j.points), p = pres[j.id], etatJ = p?.jeu ? `<span class="statut en-jeu">${esc(p.jeu)}</span>` : relatif ? `${duMois(j)} ce mois-ci` : i ? `à ${fmt(classes[i - 1].val - j.val)} de ${classes[i - 1].moi ? "toi" : esc(classes[i - 1].nom)}` : "En tête";
        return `<div role="button" tabindex="0" class="joueur cliquable ${j.moi ? "moi" : ""}" data-profil="${j.id}" title="Voir le profil de ${esc(j.nom)}">
        <span class="place chiffres ${i < 3 ? `p${i + 1}` : ""}">${i + 1}${j.bouge ? `<i class="${j.bouge > 0 ? "monte" : "descend"}" title="${j.bouge > 0 ? "A gagné" : "A perdu"} ${nb(Math.abs(j.bouge), "place")} en 7 jours">${j.bouge > 0 ? "▲" : "▼"}${Math.abs(j.bouge)}</i>` : ""}</span>
        <span class="qui-joueur">${avatarAmi(j.id, 38, j.avatar)}<span class="qui"><b>${nomJoueur(j)}${marqueApp(j.id)}</b><small>${etatJ}</small></span></span>
        <span class="col-rang" title="${rg.prochain ? `${rg.prochain.nom} dans ${nombre(rg.prochain.reste)} points` : "Le rang le plus haut"}">${badgeRang(rg.niveau, 26)}<span><b>${rg.complet}</b><span class="jauge progres"><i style="width:${rg.pct}%"></i></span></span></span>
        <span class="col-gain chiffres ${periode === "toujours" && j.gain ? "plus" : ""}">${periode === "toujours" ? (j.gain ? `+${nombre(j.gain)}` : "–") : nombre(j.detail?.succes || 0)}</span>
        <span class="col-val pts chiffres">${fmt(j.val)}</span></div>`; }).join("")}
      ${sans.map((j) => `<div role="button" tabindex="0" class="joueur cliquable sans-score" data-profil="${j.id}"><span class="place">–</span><span class="qui-joueur">${avatarAmi(j.id, 38, j.avatar)}<span class="qui"><b>${esc(j.nom)}</b><small>${j.erreur ? esc(j.erreur === "CLE" ? "Profil privé : ses succès ne sont pas publics." : j.erreur) : "Scores pas encore calculés"}</small></span></span></div>`).join("")}
      </div>
    </section>
    <aside class="panneau-amis bloc-activite">
      ${enJeu.length ? `<div class="en-ce-moment"><h3 class="section">${icone("lecture", 14)} En ce moment</h3>
        <div class="joue-bande">${enJeu.map((id) => `<button class="joue" data-profil="${id}" title="${esc(a.profils[id]?.nom || "")} joue à ${esc(pres[id].jeu)}">
          <img class="joue-art" src="${esc(art(pres[id].jeuId, "header.jpg"))}" alt="" loading="lazy" data-secours="retirer">
          <span class="joue-qui">${avatarAmi(id, 26)}<span><b>${esc(a.profils[id]?.nom || id)}</b><small>${esc(pres[id].jeu)}</small></span></span></button>`).join("")}</div></div>` : ""}
      ${filActivite()}
    </aside></div>`;
}

// Ta position : ta place, ton rang précis et ce qu'il manque pour la suite.
function maPosition(classes, i, periode, fmt, unite, relatif) {
  const j = i >= 0 ? classes[i] : { ...joueurs()[0], val: 0 }, rg = rangPrecis(j.points), devant = classes[i > 0 ? i - 1 : i < 0 ? classes.length - 1 : -1], derriere = i >= 0 ? classes[i + 1] : null;
  const ligne = (ic, titre, txt) => `<div class="fait">${icone(ic, 14)}<span><b>${titre}</b><small>${txt}</small></span></div>`;
  return `<section class="panneau-amis ma-position">
    <div class="tete-position"><span class="ma-place large">${i >= 0 ? placeTxt(i + 1) : "–"}</span><span><b>Ta place</b><small>${i >= 0 ? `sur ${classes.length} · ${PERIODES[periode].toLowerCase()}` : "Pas encore classé sur cette période"}</small></span></div>
    <button class="mon-rang" data-vue-amis="rangs" title="Voir tous les rangs">${badgeRang(rg.niveau, 56)}<span><b class="large">${rg.complet}</b><small class="chiffres">${nombre(j.points)} points au total</small>
      ${jaugeRang(rg)}</span></button>
    ${rg.prochain ? `<p class="prochain">Encore <b class="chiffres">${nombre(rg.prochain.reste)}</b> points pour <b>${rg.prochain.nom}</b></p>` : `<p class="prochain">Tu as le rang le plus haut.</p>`}
    <div class="faits">${devant && devant !== j ? ligne("trophee", `Devant toi : ${esc(devant.nom)}`, relatif ? `à ${fmt(devant.val)}` : `encore ${fmt(devant.val - j.val + 1)} ${unite(devant.val - j.val + 1)} pour passer devant`) : i === 0 ? ligne("trophee", "Tu es en tête", relatif ? `à ${fmt(j.val)}` : classes[1] ? `${fmt(j.val - classes[1].val)} ${unite(j.val - classes[1].val)} d'avance` : "Personne d'autre n'a marqué") : ""}
      ${derriere && i > 0 ? ligne("amis", `Derrière toi : ${esc(derriere.nom)}`, relatif ? `à ${fmt(derriere.val)}` : `à ${fmt(j.val - derriere.val)} ${unite(j.val - derriere.val)}`) : ""}
      ${periode === "toujours" ? ligne("graphique", `+${fmt(j.gain || 0)} ${unite(j.gain || 0)}`, "ces 7 derniers jours") : ""}</div></section>`;
}
// Jauge du rang, coupée en trois : III, II, I.
const jaugeRang = (rg) => (rg.seuils ? `<span class="jauge-rang">${PALIERS_RANG.map((_, k) => { const x = Math.max(0, Math.min(100, rg.pct * 3 - k * 100)); return `<i><u style="width:${x}%"></u></i>`; }).join("")}</span>` : `<span class="jauge-rang"><i><u style="width:100%"></u></i></span>`);

// --- activité regroupée par jour, avec filtre ---
function filActivite() {
  const a = etat.amis, filtre = etat.filtreActivite || "tout";
  const jour = (ts) => { const d = new Date(ts * 1000), ecart = Math.round((new Date(new Date().toDateString()) - new Date(d.toDateString())) / 86400000);
    return ecart === 0 ? "Aujourd'hui" : ecart === 1 ? "Hier" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); };
  const activite = (etat.activite || a.fil || []).filter((e) => filtre !== "rares" || (e.pct != null && e.pct < (etat.reglages.seuil || 5)));
  let dernierJour = "";
  const fil = activite.map((e) => { const palier = e.palier || palierDuPct(e.pct), p = PALIERS[palier], j = jour(e.quand);
    const titre = j !== dernierJour ? `<h4 class="jour">${(dernierJour = j)}</h4>` : "";
    return `${titre}<div role="button" tabindex="0" class="evenement cliquable" style="--p:${p.couleur}" title="Voir ce succès" data-voir-succes="${esc(e.id || "")}" data-appid="${e.appid}" data-de="${e.steamid}" data-nom="${esc(e.succes || "")}">
      ${e.icone ? `<span class="icone-succes p-${palier}"><img src="${esc(e.icone)}" loading="lazy"></span>` : `<span class="icone-succes">${gemme(palier)}</span>`}
      <span class="texte-evenement"><span class="ligne1"><b class="lien-profil" data-profil="${e.steamid}" title="Voir le profil de ${esc(e.nom)}">${esc(e.nom)}</b><time>${new Date(e.quand * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</time></span>
        <b class="succes-evenement">${esc(e.succes || `Un trophée ${p.article}`)}</b>
        ${e.cache || e.desc ? `<span class="fait-quoi">${e.cache ? "Succès caché : clique pour le voir" : esc(e.desc)}</span>` : ""}
        <small>${gemme(palier)}<span style="color:${p.couleur}">${p.nom}</span><span class="jeu-evt" title="${esc(e.jeu)}">· ${esc(e.jeu)}${e.pct != null ? ` · ${esc(pctTxt(e.pct))}` : ""}</span></small>${boutonBravo(e) ? `<span class="ligne-bravo">${boutonBravo(e)}</span>` : ""}</span></div>`; }).join("");
  return `<div class="tete-panneau"><h3 class="section">${icone("ruban", 15)} Activité</h3>
      <div class="onglets-tri"><button class="filtre ${filtre === "tout" ? "actif" : ""}" data-filtre-activite="tout">Tout</button><button class="filtre ${filtre === "rares" ? "actif" : ""}" data-filtre-activite="rares">Rares</button></div></div>
    <div class="fil-activite">${fil || `<p class="desc">${!etat.activite ? "Chargement de l'activité…" : filtre === "rares" ? "Aucun trophée rare chez tes amis ces 14 derniers jours." : "Aucun succès chez tes amis ces 14 derniers jours."} Les nouveaux succès sont vérifiés toutes les 5 minutes, et chaque minute pour ceux qui jouent.</p>`}</div>`;
}

// ---------- rangs : l'échelle complète, du plus haut au plus bas, avec qui en est où ----------
function vueRangs() {
  const tous = joueurs().filter((j) => j.points != null).map((j) => ({ ...j, rg: rangPrecis(j.points) })).sort((x, y) => y.points - x.points), moi = tous.find((j) => j.moi);
  return `<div class="page-rangs"><section class="panneau-amis echelle-rangs">
      ${NOMS_RANGS.map((nom, n) => { const min = RANGS_POINTS[n], fin = RANGS_POINTS[n + 1], ici = tous.filter((j) => j.rg.niveau === n), mien = moi?.rg.niveau === n, atteint = moi && moi.rg.niveau >= n, rg = rangPrecis(min);
        return `<div class="echelon ${mien ? "mien" : ""} ${atteint ? "" : "a-venir"}">${badgeRang(n, 48)}
          <span class="echelon-nom"><b class="large">${nom}</b><small class="chiffres">${fin ? `${nombre(min)} à ${nombre(fin - 1)} points` : `${nombre(min)} points et plus`}</small></span>
          <span class="echelon-paliers chiffres">${rg.seuils ? rg.seuils.map((s, k) => `<span class="${mien && moi.rg.palier === PALIERS_RANG[k] ? "actif" : ""}" title="${nom} ${PALIERS_RANG[k]} à partir de ${nombre(s)} points"><b>${PALIERS_RANG[k]}</b>${nombre(s)}</span>`).join("") : ""}</span>
          <span class="echelon-qui">${ici.slice(0, 6).map((j) => `<button data-profil="${j.id}" title="${esc(j.nom)}, ${j.rg.complet}, ${nombre(j.points)} points">${avatarAmi(j.id, 30, j.avatar)}</button>`).join("")}${ici.length > 6 ? `<small class="chiffres">+${ici.length - 6}</small>` : ""}</span></div>`; }).reverse().join("")}
    </section>
    <aside class="panneau-amis aide-rangs">
      ${moi ? `<div class="mon-rang">${badgeRang(moi.rg.niveau, 72)}<span><b class="large">${moi.rg.complet}</b><small class="chiffres">${nombre(moi.points)} points</small>${jaugeRang(moi.rg)}</span></div>
        ${moi.rg.prochain ? `<p class="prochain">Encore <b class="chiffres">${nombre(moi.rg.prochain.reste)}</b> points pour <b>${moi.rg.prochain.nom}</b></p>` : ""}` : ""}
      <h3 class="section">Comment ça marche</h3>
      <p class="desc petite">Chaque succès rapporte des points selon sa rareté sur Steam. Ton total donne ton rang, et chaque rang a trois paliers : III à l'entrée, puis II et I. Les jeux écartés par l'anti-triche ne comptent pas.</p>
      <div class="bareme">${[["bronze", "40 % des joueurs ou plus"], ["argent", "moins de 40 %"], ["or", "moins de 15 %"], ["saphir", "moins de 5 %"], ["diamant", "moins de 1 %"]].map(([p, txt]) => `<span>${gemme(p)}<span><b>${PALIERS[p].nom}</b><small>${txt}</small></span><b class="chiffres">+${PALIERS[p].points}</b></span>`).join("")}</div>
    </aside></div>`;
}

// ---------- palmarès : le podium de chaque mois, les titres et les séries ----------
function vuePalmares() {
  const P = etat.passione;
  if (!P) return `<div class="vide">Calcul du palmarès…<br><small>Il faut que ta bibliothèque et celles de tes amis aient été analysées une fois.</small></div>`;
  const moi = P.moi, nomDe = (id, nom) => (id === moi ? "Toi" : etat.amis?.profils[id]?.nom || nom || id), maj = (t) => t.replace(/^./, (c) => c.toUpperCase());
  const mois = P.saison.passees.map((x) => { const places = P.saison.mois.find((m) => m.cle === x.cle)?.places || {}, ma = places[moi], sur = Object.keys(places).length;
    return `<article class="mois-passe"><header><b>${esc(maj(x.nom))}</b><small>${ma ? `Toi : ${placeTxt(ma)} sur ${sur}` : "Tu n'as pas joué ce mois-là"}</small></header>
      ${x.podium.map((r, i) => `<button class="mois-ligne m${i + 1} ${r.id === moi ? "moi" : ""}" data-profil="${r.id}" title="Voir le profil de ${esc(r.nom)}"><i class="medaille-n">${i + 1}</i>${avatarAmi(r.id, i ? 28 : 40, r.avatar)}<span class="qui"><b>${esc(nomDe(r.id, r.nom))}</b><small class="chiffres">${r.succes} succès${r.finis ? ` · ${nb(r.finis, "jeu fini", "jeux finis")}` : ""}</small></span><b class="pts chiffres">${nombre(r.points)}</b></button>`).join("")}</article>`; }).join("");
  const titres = Object.entries(P.saison.badges).map(([id, l]) => ({ id, n: [1, 2, 3].map((p) => l.filter((b) => b.place === p).length) })).sort((x, y) => y.n[0] - x.n[0] || y.n[1] - x.n[1] || y.n[2] - x.n[2]).slice(0, 8);
  const series = Object.entries(P.series).map(([id, x]) => ({ id, ...x })).filter((x) => x.semaines > 0 || x.recordSemaines > 0).sort((x, y) => y.semaines - x.semaines || y.recordSemaines - x.recordSemaines).slice(0, 8);
  return `<div class="page-palmares"><section class="mois-passes">${mois || `<div class="vide"><strong>Pas encore de mois terminé</strong>Le podium de chaque mois s'affichera ici, à partir du 1er du mois prochain.</div>`}</section>
    <aside class="panneau-amis">
      ${titres.length ? `<h3 class="section">${icone("trophee", 15)} Les plus titrés</h3><p class="desc petite">Podiums du mois sur les 12 derniers mois.</p>
        <div class="titres"><div class="titre-ligne tete"><span></span><span></span>${METAUX.map((m, k) => `<i class="medaille-n m${k + 1}">${k + 1}</i>`).join("")}</div>${titres.map((x) => `<button class="titre-ligne ${x.id === moi ? "moi" : ""}" data-profil="${x.id}">${avatarAmi(x.id, 28)}<b>${esc(nomDe(x.id))}</b>${x.n.map((v) => `<span class="chiffres ${v ? "" : "zero"}">${v}</span>`).join("")}</button>`).join("")}</div>` : ""}
      <h3 class="section">${icone("flamme", 15)} Séries en cours</h3>
      <p class="desc petite">Semaines d'affilée avec au moins un succès. Rien cette semaine ? La série tient jusqu'à dimanche soir.</p>
      <div class="series">${series.map((x) => `<div class="serie ${x.id === moi ? "moi" : ""} ${x.cetteSemaine ? "" : "en-danger"}">${avatarAmi(x.id, 28)}<b>${esc(nomDe(x.id))}</b>
        <span class="flamme-n chiffres" title="Série en cours">${icone("flamme", 13)} ${x.semaines}</span><small class="chiffres" title="Plus longue série">record ${x.recordSemaines}</small></div>`).join("") || `<p class="desc">Aucune série en cours.</p>`}</div>
    </aside></div>`;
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
