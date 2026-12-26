// Accueil : le jeu du moment en grand, puis quoi reprendre, quoi finir vite, ton rang et tes places, ce que font tes amis.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// Grande carte du jeu en cours (en direct, avec les prochains succès), sinon du dernier jeu joué.
function vedette(g, c) {
  const id = c?.appid ?? g.appid, nom = c?.nom ?? g.nom, img = c?.images || g?.images || {}, total = c ? c.succes.length : g.total, faits = c ? c.succes.filter((s) => s.fait).length : g.faits;
  const suite = c ? [...c.succes].filter((s) => !s.fait && !s.cache).sort((a, b) => estEpingleDans(c, b) - estEpingleDans(c, a) || (b.pct ?? 0) - (a.pct ?? 0)).slice(0, 3) : [];
  return `<section class="vedette" style="--art:url('${img.hero || art(id, "library_hero.jpg")}'), url('${img.header || art(id, "header.jpg")}')">
    <div class="vedette-texte"><span class="vedette-quoi">${c ? `<i class="point"></i> En jeu` : `Dernier succès : ${ilYa(Math.max(0, ...(g.deblocages || []).map((d) => d[0])))}`}</span>
      <h2 class="large">${esc(nom)}</h2>
      <span class="ligne-jauge"><span class="jauge progres"><i style="width:${(faits / total) * 100}%"></i></span><span class="chiffres">${faits} / ${total}</span></span>
      <div class="duo">${c ? `<button class="bouton" data-voir-courant>${icone("trophee", 14)} Voir mes succès</button>` : `<button class="bouton" data-lancer="${id}">${icone("lecture", 14)} Jouer</button><button class="bouton second" data-voir="${id}">${icone("trophee", 14)} Voir mes succès</button>`}</div></div>
    ${suite.length ? `<div class="vedette-suite"><b>À viser maintenant</b>${suite.map((s) => `<button data-voir-courant="${esc(s.id)}" title="${esc(s.desc || s.nom)}"><span class="icone-succes p-${s.palier}"><img src="${esc(s.icongray || s.icon)}" alt="" loading="lazy" data-secours="retirer"></span><span class="qui"><b>${esc(s.nom)}</b><small>${esc(s.desc || (s.pct != null ? `${pctTxt(s.pct)} des joueurs` : "Rareté inconnue"))}</small></span>${s.pct != null ? `<span class="pct-viser chiffres" title="${pctTxt(s.pct)} des joueurs l'ont">${pctTxt(s.pct)}</span>` : ""}</button>`).join("")}</div>` : ""}</section>`;
}
const estEpingleDans = (j, s) => ((j.epingles || []).includes(s.id) ? 1 : 0);
const joueLe = (g) => Math.max(0, ...(g.deblocages || []).map((d) => d[0]));
const imageJeu = (g) => esc(g.images?.header || art(g.appid, "header.jpg"));
const carteReprendre = (g) => `<button class="reprendre" data-voir="${g.appid}" title="Voir les succès de ${esc(g.nom)}"><img src="${imageJeu(g)}" alt="" loading="lazy" data-secours="retirer">
    <span class="reprendre-texte"><b>${esc(g.nom)}</b><small>${nb(g.restants, "succès", "succès")} à débloquer · ${ilYa(joueLe(g))}</small>
      <span class="ligne-jauge"><span class="jauge progres"><i style="width:${g.pct}%"></i></span><span class="chiffres">${Math.floor(g.pct)} %</span></span></span></button>`;
// Page Succès sans jeu lancé : on choisit lequel regarder.
function choisirJeu() {
  const l = (etat.biblio?.jeux || []).filter((g) => !g.suspect && g.faits && g.restants && !(etat.biblio.laisses || []).includes(g.appid)).sort((x, y) => joueLe(y) - joueLe(x)).slice(0, 24);
  return `<div class="entete-page"><div><h1 class="large">Succès</h1><p>Aucun jeu lancé. Choisis un jeu, ou lance-le : ses succès s'affichent ici tout seuls.</p></div><button class="bouton second" data-page="biblio">${icone("grille", 14)} Toute la bibliothèque</button></div>
    ${l.length ? `<div class="choix-jeu">${l.map(carteReprendre).join("")}</div>` : `<div class="vide"><strong>Pas encore de jeu à montrer</strong>Analyse ta bibliothèque pour retrouver tes jeux ici.<br><button class="bouton" data-page="biblio">Ouvrir la bibliothèque</button></div>`}`;
}

// Objectif du groupe : la barre de la semaine, une part par personne.
function panneauObjectif(o, moi) {
  if (!o) return "";
  const reste = o.cible - o.total, large = Math.max(o.cible, o.total), mienne = o.parts.find((p) => p.id === moi);
  const quand = o.jours <= 1 ? "ce soir" : "dimanche soir";
  return `<section class="panneau objectif ${o.atteint ? "atteint" : ""}"><div class="tete-panneau"><h3 class="section">${icone("amis", 15)} Objectif du groupe</h3><small class="chiffres">${nombre(o.total)} / ${nombre(o.cible)} points</small></div>
    <div class="barre-groupe" role="img" aria-label="${nombre(o.total)} points sur ${nombre(o.cible)}">${o.parts.map((p, i) => `<span style="width:${(p.points / large) * 100}%;--k:${i % 4}" title="${esc(p.id === moi ? "Toi" : p.nom)} : ${nombre(p.points)} points${p.brut > p.points ? ` comptés sur ${nombre(p.brut)}` : ""}">${p.points / large > 0.09 ? `<img src="${esc(p.avatar || "")}" alt="" data-secours="retirer">` : ""}</span>`).join("")}</div>
    <p>${o.atteint ? `<b>Atteint !</b> ${o.suite > 1 ? `${o.suite} semaines réussies d'affilée.` : "Rendez-vous lundi pour le prochain."}` : `Encore <b class="chiffres">${nb(reste, "point")}</b> à vous tous avant ${quand}.${o.suite ? ` ${nb(o.suite, "semaine réussie", "semaines réussies")} d'affilée à prolonger.` : ""}`}
      ${mienne ? `Ta part : <b class="chiffres">${nombre(mienne.points)}</b>${mienne.brut >= o.plafond ? `, le maximum par personne` : ""}.` : "Un succès suffit pour participer."} Calculé avec les amis que tu suis.</p></section>`;
}
// Fin de mois, résultat du mois passé, année terminée : une seule annonce à la fois, qu'on peut fermer.
function bandeauMois(quand = new Date()) {
  const S = etat.passione?.saison, moi = moiId(), jour = quand.getDate(), vu = (cle) => etat.bandeauxVus.includes(cle);
  const bandeau = (cle, ic, titre, texte, bouton) => `<section class="bandeau-mois"><span class="tuile-ic">${icone(ic, 18)}</span><span class="qui"><b>${titre}</b><small>${texte}</small></span>${bouton}<button class="ctrl" data-bandeau-fermer="${cle}" title="Fermer" aria-label="Fermer">${icone("fermer", 13)}</button></section>`;
  const place = (n) => `${n}<sup>${n === 1 ? "er" : "e"}</sup>`, an = quand.getFullYear() - 1;
  if (S && etat.amis?.membres?.length) {
    const passee = S.passees?.[0], cle = `mois:${passee?.cle}`, avant = new Date(quand.getFullYear(), quand.getMonth() - 1, 1), hier = `${avant.getFullYear()}-${String(avant.getMonth() + 1).padStart(2, "0")}`;
    if (jour <= 7 && passee?.cle === hier && !vu(cle)) {
      const mienne = S.mois?.find((x) => x.cle === passee.cle)?.places?.[moi], [un, ...suite] = passee.podium;
      return bandeau(cle, "trophee", `Résultat ${/^[ao]/i.test(passee.nom) ? "d'" : "de "}${esc(passee.nom)} : ${un.id === moi ? "tu gagnes" : `${esc(un.nom)} gagne`} avec ${nombre(un.points)} points`,
        `${suite.length ? `Sur le podium aussi : ${suite.map((r) => (r.id === moi ? "toi" : esc(r.nom))).join(" et ")}. ` : ""}${mienne > 3 ? `Tu finis ${place(mienne)}. ` : ""}${S.relue === false ? "Résultat provisoire : l'app relit encore les jeux de chacun." : "Tout le monde repart de zéro."}`, `<button class="bouton second petit" data-aller="amis:palmares">Voir le palmarès</button>`);
    }
    const l = S.classement || [], i = l.findIndex((r) => r.id === moi), reste = S.joursRestants, fin = `fin:${S.cle}`;
    if (reste <= 3 && !vu(fin)) return bandeau(fin, "flamme", `${S.nom[0].toUpperCase()}${esc(S.nom.slice(1))} se termine ${reste <= 1 ? "ce soir" : `dans ${reste} jours`}`,
      i < 0 ? "Un seul succès suffit pour entrer au classement du mois." : i === 0 ? (l[1] ? `Tu es en tête, ${nb(l[0].points - l[1].points, "point")} devant ${esc(l[1].nom)}.` : "Tu es seul au classement pour l'instant.")
        : `Tu es ${place(i + 1)}, à ${nb(l[i - 1].points - l[i].points, "point")} de ${esc(l[i - 1].nom)}.`, `<button class="bouton second petit" data-aller="amis:mois">Voir le classement</button>`);
  }
  if (quand.getMonth() === 0 && !vu(`annee:${an}`) && (etat.biblio?.jeux || []).some((g) => !g.suspect && (g.deblocages || []).some(([q]) => new Date(q * 1000).getFullYear() === an)))
    return bandeau(`annee:${an}`, "calendrier", `Ton année ${an} est prête`, "Ton jeu de l'année, ton succès le plus rare, tes meilleurs jours : à voir, et à partager avec tes amis.", `<button class="bouton petit" data-aller="bilan:${an}">Voir mon année</button>`);
  return "";
}
// Première lecture de la bibliothèque : on montre où elle en est, au lieu d'une page vide.
function premiereAnalyse() {
  if (!etat.analyse) return "";
  const { n, total } = etat.analyse;
  return `<div class="vide"><strong>On lit tes jeux Steam…</strong>Ça prend une à deux minutes la première fois. Tes points, ton rang et ta bibliothèque arrivent juste après.
    <span class="ligne-jauge premiere"><span class="jauge progres"><i style="width:${total > 0 ? (n / total) * 100 : 0}%"></i></span><span class="chiffres">${n} / ${total}</span></span>
    ${etat.amis?.membres?.length ? "" : `<button class="bouton second" data-amis-choisir>${icone("amis", 14)} Choisir mes amis en attendant</button>`}</div>`;
}

function pageTableau() {
  const jeux = (etat.biblio?.jeux || []).filter((g) => !g.suspect && g.total), P = etat.passione, a = etat.amis, moi = moiId();
  const h = new Date().getHours(), nom = a?.profils?.[moi]?.nom;
  const entete = (sous) => `<div class="entete-page"><div><h1 class="large">${h < 5 || h >= 18 ? "Bonsoir" : "Bonjour"}${nom ? ` ${esc(nom)}` : ""}</h1><p>${sous}</p></div></div>`;
  const c = etat.courant?.succes?.length ? etat.courant : null;
  if (!jeux.length && !c) return entete("Lance un jeu Steam : tes succès s'affichent ici, en direct.") + (sansCle() || premiereAnalyse() || `<div class="vide"><strong>Aucun jeu lancé</strong>Analyse ta bibliothèque pour voir ici quoi reprendre et ce qui est presque fini.
    <br><button class="bouton" data-page="biblio">Ouvrir la bibliothèque</button></div>`);
  const laisses = etat.biblio?.laisses || [], enCours = jeux.filter((g) => g.faits && g.restants && !laisses.includes(g.appid));
  const recents = enCours.filter((g) => g.appid !== c?.appid).sort((x, y) => joueLe(y) - joueLe(x)), grand = c ? null : recents.shift(), reprendre = recents.slice(0, 4), deja = new Set([...reprendre, ...(grand ? [grand] : []), ...(c ? [c] : [])].map((g) => g.appid));
  // à portée de main : peu de succès manquants, et des succès que d'autres joueurs ont (les très rares passent après)
  const presque = enCours.filter((g) => !deja.has(g.appid)).sort((x, y) => x.restants + (x.raresRestants || 0) * 4 - (y.restants + (y.raresRestants || 0) * 4)).slice(0, 6);
  const ligne = (g) => `<button class="presque" data-voir="${g.appid}" title="Voir les succès de ${esc(g.nom)}"><img src="${imageJeu(g)}" alt="" loading="lazy">
    <span class="qui"><b>${esc(g.nom)}</b><small>${g.raresRestants ? `dont ${g.raresRestants} rare${g.raresRestants > 1 ? "s" : ""}` : "aucun rare"}</small></span>
    <span class="reste chiffres">${g.restants}<small>${g.restants > 1 ? "restants" : "restant"}</small></span></button>`;

  const serie = P?.series?.[moi], classe = P?.saison?.classement || [], place = classe.findIndex((r) => r.id === moi) + 1, rg = rangPrecis(a?.moi?.points);
  const tuile = (vers, ic, valeur, libelle, extra = "") => `<button class="tuile" data-aller="${vers}"><span class="tuile-ic">${icone(ic, 16)}</span><span><b class="chiffres">${valeur}</b><small>${libelle}</small></span>${extra}</button>`;
  const tuiles = P ? `<div class="tuiles">
    ${tuile("profil", "flamme", serie?.semaines || 0, serie?.semaines ? (serie.cetteSemaine ? `${serie.semaines > 1 ? "semaines" : "semaine"} d'affilée` : "à prolonger avant dimanche") : "série à lancer")}
    ${tuile("amis:mois", "trophee", place ? `${place}<sup>${place === 1 ? "er" : "e"}</sup>` : "–", place ? `ce mois-ci, sur ${classe.length}` : "pas encore classé ce mois-ci")}
    ${tuile("amis:rangs", "ruban", rg.complet, rg.prochain ? `${rg.prochain.nom} dans ${nombre(rg.prochain.reste)} pts` : "le rang le plus haut", badgeRang(rg.niveau, 34))}</div>` : "";
  // tes derniers trophées, avec leur nom et leur icône : préparés par le moteur, comme sur ton profil
  const miens = (etat.profils[moi]?.derniers || []).slice(0, 6);
  const trophee = (x) => { const p = palierDuPct(x.pct), titre = x.nom || `Trophée ${PALIERS[p].article}`; return `<button class="presque" data-voir-succes="${esc(x.id || "")}" data-appid="${x.appid}" data-de="${moi}" data-nom="${esc(x.nom || "")}" title="${esc(titre)} · ${esc(x.jeu)}">
    ${x.icone ? `<span class="icone-succes p-${p}"><img src="${esc(x.icone)}" alt="" loading="lazy"></span>` : gemme(p)}
    <span class="qui"><b>${esc(titre)}</b><small>${esc(x.jeu)} · ${ilYa(x.quand)}</small></span></button>`; };
  const pres = a?.presence || {}, joue = (a?.membres || []).filter((id) => pres[id]?.jeu).slice(0, 5), fil = (etat.activite || a?.fil || []).slice(0, 15);
  const enCeMoment = joue.length ? `<section class="panneau"><h3 class="section">${icone("lecture", 15)} En ce moment</h3>
    ${joue.map((id) => `<button class="ami-ligne" data-profil="${id}" title="Voir le profil de ${esc(a.profils[id]?.nom || id)}"><span class="avatar-ami" style="--t:34px"><img src="${esc(a.profils[id]?.avatar || "")}" alt=""><i class="pastille jeu"></i></span>
      <span class="qui"><b>${esc(a.profils[id]?.nom || id)}</b><small>${esc(pres[id].jeu)}</small></span>
      ${pres[id].jeuId ? `<img class="vignette" src="${esc(art(pres[id].jeuId, "header.jpg"))}" alt="" loading="lazy" data-secours="retirer">` : ""}</button>`).join("")}</section>` : "";
  const derniers = a?.membres?.length ? `<section class="panneau derniers"><div class="tete-panneau"><h3 class="section">${icone("amis", 15)} Succès de tes amis</h3><button class="lien" data-aller="amis:classement">Tout voir</button></div>
    <div class="fil-amis">${fil.map((e) => { const p = e.palier || palierDuPct(e.pct); return `<div role="button" tabindex="0" class="ami-ligne" title="Voir ce succès" data-voir-succes="${esc(e.id || "")}" data-appid="${e.appid}" data-de="${e.steamid}" data-nom="${esc(e.succes || "")}">
      <span class="icone-succes p-${p}">${e.icone ? `<img src="${esc(e.icone)}" alt="" loading="lazy">` : gemme(p)}</span>
      <span class="qui"><b>${esc(e.succes || `Un trophée ${PALIERS[p].article}`)}</b><small>${esc(e.nom)} · ${esc(e.jeu)} · ${ilYa(e.quand)}</small>${e.cache || e.desc ? `<small class="quoi-faire">${e.cache ? "Succès caché : clique pour le voir" : esc(e.desc)}</small>` : ""}</span>${boutonBravo(e)}</div>`; }).join("") || `<p class="desc-petite">Rien de neuf chez tes amis ces derniers jours.</p>`}</div></section>` : "";
  return `${entete(c ? "Ta partie est suivie en direct." : "Voici où tu en étais.")}
    <div class="tableau"><div class="tableau-gauche">
      ${bandeauMois()}
      ${c || grand ? vedette(grand, c) : ""}
      ${tuiles}
      ${panneauObjectif(P?.objectif, moi)}
      ${reprendre.length ? `<section class="panneau"><h3 class="section">${icone("lecture", 15)} Reprendre</h3><div class="reprendre-grille">${reprendre.map(carteReprendre).join("")}</div></section>` : ""}
      ${presque.length ? `<section class="panneau"><div class="tete-panneau"><h3 class="section">${icone("ruban", 15)} À portée de main</h3><button class="lien" data-aller="biblio:presque">Tout voir</button></div><div class="presque-grille">${presque.map(ligne).join("")}</div></section>` : ""}
      ${miens.length ? `<section class="panneau"><div class="tete-panneau"><h3 class="section">${icone("trophee", 15)} Tes derniers trophées</h3><button class="lien" data-aller="profil">Tout voir</button></div><div class="presque-grille">${miens.map(trophee).join("")}</div></section>` : ""}
    </div>${enCeMoment || derniers ? `<aside>${enCeMoment}${derniers}</aside>` : ""}</div>`;
}
