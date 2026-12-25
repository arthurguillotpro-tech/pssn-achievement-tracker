// Accueil quand aucun jeu n'est lancé : quoi reprendre, quoi finir vite, où tu en es dans Passione, ce que font tes amis.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
function pageTableau() {
  const jeux = (etat.biblio?.jeux || []).filter((g) => !g.suspect && g.total), P = etat.passione, a = etat.amis, moi = moiId();
  const h = new Date().getHours(), nom = a?.profils?.[moi]?.nom;
  const entete = (sous) => `<div class="entete-page"><div><h1 class="large">${h < 5 || h >= 18 ? "Bonsoir" : "Bonjour"}${nom ? ` ${esc(nom)}` : ""}</h1><p>${sous}</p></div></div>`;
  if (!jeux.length) return entete("Lance un jeu Steam : tes succès s'affichent ici, en direct.") + `<div class="vide"><strong>Aucun jeu lancé</strong>Analyse ta bibliothèque pour voir ici quoi reprendre et ce qui est presque fini.
    <br><button class="bouton" data-page="biblio">Ouvrir la bibliothèque</button></div>`;
  const dernier = (g) => Math.max(0, ...(g.deblocages || []).map((d) => d[0]));
  const enCours = jeux.filter((g) => g.faits && g.restants);
  const reprendre = [...enCours].sort((x, y) => dernier(y) - dernier(x)).slice(0, 4), deja = new Set(reprendre.map((g) => g.appid));
  // à portée de main : peu de succès manquants, et des succès que d'autres joueurs ont (les très rares passent après)
  const presque = enCours.filter((g) => !deja.has(g.appid)).sort((x, y) => x.restants + (x.raresRestants || 0) * 4 - (y.restants + (y.raresRestants || 0) * 4)).slice(0, 6);
  const image = (g) => esc(g.images?.header || art(g.appid, "header.jpg"));
  const succes = (n) => nb(n, "succès", "succès");
  const carte = (g) => `<button class="reprendre" data-voir="${g.appid}" title="Voir les succès de ${esc(g.nom)}"><img src="${image(g)}" alt="" loading="lazy" onerror="this.remove()">
    <span class="reprendre-texte"><b>${esc(g.nom)}</b><small>${succes(g.restants)} à débloquer · ${ilYa(dernier(g))}</small>
      <span class="ligne-jauge"><span class="jauge progres"><i style="width:${g.pct}%"></i></span><span class="chiffres">${Math.floor(g.pct)} %</span></span></span></button>`;
  const ligne = (g) => `<button class="presque" data-voir="${g.appid}" title="Voir les succès de ${esc(g.nom)}"><img src="${image(g)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
    <span class="qui"><b>${esc(g.nom)}</b><small>${g.raresRestants ? `dont ${g.raresRestants} rare${g.raresRestants > 1 ? "s" : ""}` : "aucun rare"}</small></span>
    <span class="reste chiffres">${g.restants}<small>${g.restants > 1 ? "restants" : "restant"}</small></span></button>`;

  const serie = P?.series?.[moi], classe = P?.saison?.classement || [], place = classe.findIndex((r) => r.id === moi) + 1, b = P?.bingo?.joueurs.find((j) => j.id === moi);
  const tuile = (vers, ic, valeur, libelle, extra = "") => `<button class="tuile" data-aller="${vers}"><span class="tuile-ic">${icone(ic, 16)}</span><span><b class="chiffres">${valeur}</b><small>${libelle}</small></span>${extra}</button>`;
  const tuiles = P ? `<div class="tuiles">
    ${tuile("profil", "flamme", serie?.actuelle || 0, serie?.actuelle ? (serie.aujourdhui ? `${serie.actuelle > 1 ? "jours" : "jour"} d'affilée` : "à prolonger aujourd'hui") : "série à lancer")}
    ${tuile("amis:saison", "trophee", place ? `${place}<sup>${place === 1 ? "er" : "e"}</sup>` : "–", place ? `de la saison, sur ${classe.length}` : "pas encore classé")}
    ${b ? tuile("amis:bingo", "grille", `${b.nb}<small>/9</small>`, b.lignes ? nb(b.lignes, "ligne") + " au Bingo" : "cases du Bingo", `<span class="mini-grille">${b.coches.map((c) => `<i class="${c ? "on" : ""}"></i>`).join("")}</span>`) : ""}</div>` : "";
  // tes derniers trophées, avec leur nom et leur icône : préparés par le moteur, comme sur ton profil
  const miens = (etat.profils[moi]?.derniers || []).slice(0, 6);
  const trophee = (x) => { const p = palierDuPct(x.pct), titre = x.nom || `Trophée ${PALIERS[p].article}`; return `<button class="presque" data-voir-succes="${esc(x.id || "")}" data-appid="${x.appid}" data-de="${moi}" data-nom="${esc(x.nom || "")}" title="${esc(titre)} · ${esc(x.jeu)}">
    ${x.icone ? `<span class="icone-succes p-${p}"><img src="${esc(x.icone)}" alt="" loading="lazy"></span>` : gemme(p)}
    <span class="qui"><b>${esc(titre)}</b><small>${esc(x.jeu)} · ${ilYa(x.quand)}</small></span></button>`; };
  const pres = a?.presence || {}, joue = (a?.membres || []).filter((id) => pres[id]?.jeu).slice(0, 5), fil = (etat.activite || a?.fil || []).slice(0, 15);
  const enCeMoment = joue.length ? `<section class="panneau"><h3 class="section">${icone("lecture", 15)} En ce moment</h3>
    ${joue.map((id) => `<button class="ami-ligne" data-profil="${id}" title="Voir le profil de ${esc(a.profils[id]?.nom || id)}"><span class="avatar-ami" style="--t:34px"><img src="${esc(a.profils[id]?.avatar || "")}" alt=""><i class="pastille jeu"></i></span>
      <span class="qui"><b>${esc(a.profils[id]?.nom || id)}</b><small>${esc(pres[id].jeu)}</small></span>
      ${pres[id].jeuId ? `<img class="vignette" src="${esc(art(pres[id].jeuId, "header.jpg"))}" alt="" loading="lazy" onerror="this.remove()">` : ""}</button>`).join("")}</section>` : "";
  const derniers = a?.membres?.length ? `<section class="panneau derniers"><div class="tete-panneau"><h3 class="section">${icone("amis", 15)} Succès de tes amis</h3><button class="lien" data-aller="amis:classement">Tout voir</button></div>
    <div class="fil-amis">${fil.map((e) => { const p = e.palier || palierDuPct(e.pct); return `<button class="ami-ligne" data-voir-succes="${esc(e.id || "")}" data-appid="${e.appid}" data-de="${e.steamid}" data-nom="${esc(e.succes || "")}">
      <span class="icone-succes p-${p}">${e.icone ? `<img src="${esc(e.icone)}" alt="" loading="lazy">` : gemme(p)}</span>
      <span class="qui"><b>${esc(e.succes || `Un trophée ${PALIERS[p].article}`)}</b><small>${esc(e.nom)} · ${esc(e.jeu)} · ${ilYa(e.quand)}</small></span></button>`; }).join("") || `<p class="desc-petite">Rien de neuf chez tes amis ces derniers jours.</p>`}</div></section>` : "";
  return `${entete("Aucun jeu lancé. Voici où tu en étais.")}
    <div class="tableau"><div class="tableau-gauche">
      ${tuiles}
      ${reprendre.length ? `<section class="panneau"><h3 class="section">${icone("lecture", 15)} Reprendre</h3><div class="reprendre-grille">${reprendre.map(carte).join("")}</div></section>` : ""}
      ${presque.length ? `<section class="panneau"><div class="tete-panneau"><h3 class="section">${icone("ruban", 15)} À portée de main</h3><button class="lien" data-aller="biblio:presque">Tout voir</button></div><div class="presque-grille">${presque.map(ligne).join("")}</div></section>` : ""}
      ${miens.length ? `<section class="panneau"><div class="tete-panneau"><h3 class="section">${icone("trophee", 15)} Tes derniers trophées</h3><button class="lien" data-aller="profil">Tout voir</button></div><div class="presque-grille">${miens.map(trophee).join("")}</div></section>` : ""}
    </div>${enCeMoment || derniers ? `<aside>${enCeMoment}${derniers}</aside>` : ""}</div>`;
}
