// Page Bibliothèque : statistiques, graphique des 14 jours, vitrine, anti-triche.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Bibliothèque ----------
const aDesPoints = () => etat.biblio?.jeux.some((g) => "points" in g);

// Succès débloqués par jour sur les 14 derniers jours (toute la bibliothèque, mis à jour en direct).
function graphique14() {
  const jours = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d; });
  const compte = jours.map(() => 0);
  for (const g of etat.biblio.jeux) for (const [q] of g.deblocages || []) {
    const i = jours.findIndex((d, k) => q * 1000 >= d && (k === 13 || q * 1000 < jours[k + 1]));
    if (i >= 0) compte[i]++;
  }
  const max = Math.max(1, ...compte), total = compte.reduce((a, b) => a + b, 0);
  return `<div class="graph"><div class="graph-titre">${icone("graphique", 14)} Tes 14 derniers jours <span>${nb(total, "succès").replace("succèss", "succès")}</span></div>
    <div class="barres">${compte.map((n, i) => `<div class="barre-jour" title="${jours[i].toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} : ${n}">
      <i style="height:${(n / max) * 100}%"></i><span>${jours[i].toLocaleDateString("fr-FR", { weekday: "narrow" })}</span></div>`).join("")}</div></div>`;
}

function pageBiblio() {
  const analyse = etat.analyse
    ? `<button class="bouton second" disabled>${icone("actualiser", 14)} Analyse ${etat.analyse.n} / ${etat.analyse.total}</button>`
    : `<button class="bouton second" data-analyser>${icone("actualiser", 14)} Mettre à jour</button>`;
  if (!etat.biblio) return `<div class="entete-page"><div><h1 class="large">Bibliothèque</h1><p>Lance une première analyse pour classer tes jeux.</p></div>${analyse}</div>`;
  const jeux = etat.biblio.jeux;
  const moi = etat.amis?.moi;
  const commences = jeux.filter((g) => g.faits > 0);
  const moyenne = commences.length ? commences.reduce((n, g) => n + g.pct, 0) / commences.length : 0;
  const heures = jeux.reduce((n, g) => n + (g.heures || 0), 0);
  const stat = (valeur, libelle, classe = "") => `<div class="${classe}"><b>${valeur}</b><span>${libelle}</span></div>`;
  const liste = listeBiblio();
  if (!liste.some((g) => g.appid === etat.choixJeu)) etat.choixJeu = liste[0]?.appid ?? null;
  const g = jeux.find((x) => x.appid === etat.choixJeu);
  const vitrine = etat.filtreBiblio === "finis";
  const exception = (etat.biblio.exceptions || []).includes(g?.appid);
  return `
    <div class="entete-page"><div><h1 class="large">Bibliothèque</h1><p>${nb(jeux.length, "jeu")} avec des succès sur ton compte Steam.</p></div>${analyse}</div>
    ${aDesPoints() && moi ? `<div class="biblio-haut"><div class="stats">
      ${stat(nombre(moi.points), `points · rang ${moi.rang.nom}`, "or")}
      ${Object.entries(PALIERS).map(([id, p]) => stat(`${gemme(id)}${nombre(moi.paliers[id] || 0)}`, p.nom.toLowerCase(), `palier" style="--p:${p.couleur}`)).join("")}
      ${stat(moi.finis, "jeux à 100 %")}
      ${stat(Math.round(moyenne) + " %", "complétion moyenne")}
      ${stat(nombre(heures) + " h", "de jeu")}
    </div>${graphique14()}</div>` : `<div class="stats"><div><span>Clique sur « Mettre à jour » pour calculer tes points, tes trophées et ton activité.</span></div></div>`}
    ${outils(FILTRES_BIBLIO, etat.filtreBiblio, jeux, "data-filtre-biblio", "Chercher un jeu")}
    <div class="colonnes">
      <div class="grille ${vitrine ? "vitrine" : ""}">${liste.map((x) => `
        <button class="capsule ${x.restants === 0 ? "fini" : ""} ${x.appid === etat.choixJeu ? "choisi" : ""}" data-jeu="${x.appid}" title="${esc(x.nom)}">
          <span class="affiche"><span>${esc(x.nom)}</span><img src="${esc(x.images?.capsule || art(x.appid, "library_600x900.jpg"))}" loading="lazy" decoding="async" onerror="this.remove()">
            ${x.suspect ? `<span class="suspect" title="Ne compte pas : déblocages suspects">${icone("alerte", 14)}</span>` : ""}</span>
          ${vitrine ? `<span class="socle">${gemme("diamant")}${finiLe(x) ? `${new Date(finiLe(x) * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}` : "100 %"}</span>`
            : `<span class="bas"><span class="jauge ${x.restants === 0 ? "or" : "progres"}"><i style="width:${x.pct}%"></i></span><span class="chiffres">${Math.floor(x.pct)} %</span></span>`}
        </button>`).join("") || `${etat.recherche ? videRecherche() : `<div class="vide">${vitrine ? "Pas encore de jeu à 100 %. Le premier aura sa place ici." : "Aucun jeu ici."}</div>`}`}</div>
      <aside class="detail jeu">${g ? `
        <img class="entete-jeu" src="${esc(g.images?.header || art(g.appid, "header.jpg"))}" onerror="this.remove()">
        <h2 class="large">${esc(g.nom)}</h2>
        <p class="desc">${g.restants ? `Il te reste ${nb(g.restants, "succès").replace("succèss", "succès")} sur ${g.total}${g.raresRestants ? `, dont ${g.raresRestants} rare${g.raresRestants > 1 ? "s" : ""}` : ""}.` : `Terminé à 100 %${finiLe(g) ? " le " + dateFr(finiLe(g)) : ""}.`} Tu y as joué ${nb(g.heures || 0, "heure")}.</p>
        <div class="bloc"><p>${g.faits} / ${g.total} succès, ${Math.floor(g.pct)} %${"points" in g ? ` · <b class="chiffres">${nombre(g.points)}</b> points` : ""}</p><div class="jauge ${g.restants ? "progres" : "or"}"><i style="width:${g.pct}%"></i></div>
          ${g.paliers ? `<div class="mini-paliers">${Object.entries(PALIERS).filter(([id]) => g.paliers[id]).map(([id, p]) => `<span style="color:${p.couleur}">${gemme(id)} ${g.paliers[id]}</span>`).join("")}</div>` : ""}</div>
        ${g.suspect || exception ? `<div class="bloc ratable-bloc"><h3>${icone("alerte", 14)} ${exception ? "Compté malgré l'anti-triche" : "Ne compte pas dans tes points"}</h3>
          <p>${exception ? "Tu as choisi de compter ce jeu même si ses succès sont tombés presque tous en même temps."
            : `${raisonTriche(g)}. Ça ressemble à un outil de déblocage. Si c'est normal pour ce jeu (synchronisation, jeu très court), tu peux le compter quand même.`}</p>
          <div class="actions"><button class="bouton second" data-compter="${g.appid}">${exception ? "Ne plus le compter" : "Compter quand même"}</button></div></div>` : ""}
        ${g.importe && !g.suspect ? `<div class="bloc"><p>${icone("ok", 13)} ${g.rush.n} succès importés d'un coup le ${dateFr(g.rush.quand)} (progression d'une autre version du jeu), puis gagnés normalement : ils comptent dans tes points.</p></div>` : ""}
        <div class="actions">${etat.chargement === g.appid ? `<button class="bouton" disabled>${icone("actualiser", 14)} Chargement des succès…</button>`
          : `<button class="bouton" data-voir="${g.appid}">Voir les succès de ce jeu</button>`}</div>
        <div class="bloc"><p>Dernière analyse le ${dateFr(etat.biblio.date / 1000)}.</p></div>` : ""}</aside>
    </div>`;
}

