// Page Bibliothèque : statistiques, vitrine, anti-triche.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Bibliothèque ----------
const aDesPoints = () => etat.biblio?.jeux.some((g) => "points" in g);

function pageBiblio() {
  const analyse = etat.analyse
    ? `<button class="bouton second" disabled>${icone("actualiser", 14)} Analyse ${etat.analyse.n} / ${etat.analyse.total}</button>`
    : `<button class="bouton second" data-analyser>${icone("actualiser", 14)} Analyser mes jeux</button>`;
  const a = etat.avisBiblio, avis = a && !etat.analyse ? `<p class="avis-biblio ${a.erreur ? "ko" : ""}">${icone(a.erreur ? "alerte" : "info", 14)} <span>${esc(a.texte)}</span>
    ${a.lien === "cle" ? `<button class="bouton second petit" data-ouvrir-reglage="compte">Changer ma clé</button>` : a.lien === "prive" ? `<button class="bouton second petit" data-ouvrir="https://steamcommunity.com/my/edit/settings">Ouvrir la confidentialité Steam</button>` : ""}</p>` : "";
  if (!etat.biblio) return `<div class="entete-page"><div><h1 class="large">Bibliothèque</h1><p>Tous tes jeux, avec ce qu'il te reste à débloquer.</p>${avis}</div></div>` + (sansCle() || premiereAnalyse() || `<div class="vide"><strong>Ta bibliothèque n'a pas encore été lue</strong>L'app lit tes jeux chez Steam pour calculer tes points et ton rang.<br><button class="bouton" data-analyser>${icone("actualiser", 14)} Analyser mes jeux</button></div>`);
  const jeux = etat.biblio.jeux;
  const commences = jeux.filter((g) => g.faits > 0);
  const moyenne = commences.length ? commences.reduce((n, g) => n + g.pct, 0) / commences.length : 0;
  const heures = jeux.reduce((n, g) => n + (g.heures || 0), 0);
  // tes points et trophées sont dans Profil : ici, juste de quoi se situer
  const resume = `${nb(jeux.length, "jeu", "jeux")} · <b>${jeux.filter((g) => g.total && !g.restants).length}</b> à 100 % · <b>${Math.round(moyenne)} %</b> de complétion moyenne · <b>${nombre(heures)} h</b> de jeu`;
  const liste = listeBiblio();
  if (!liste.some((g) => g.appid === etat.choixJeu)) etat.choixJeu = liste[0]?.appid ?? null;
  const g = jeux.find((x) => x.appid === etat.choixJeu);
  const vitrine = etat.filtreBiblio === "finis";
  const exception = (etat.biblio.exceptions || []).includes(g?.appid), laisse = (etat.biblio.laisses || []).includes(g?.appid);
  return `
    <div class="entete-page"><div><h1 class="large">Bibliothèque</h1><p>${aDesPoints() ? resume : "Clique sur « Analyser mes jeux » pour calculer tes points, tes trophées et ton activité."}</p>${avis}</div>${analyse}</div>
    <div class="colonnes biblio-colonnes"><div class="biblio-gauche">
      ${outils("biblio", FILTRES_BIBLIO, etat.filtreBiblio, jeux, "data-filtre-biblio", "Chercher un jeu",
        menu("tri", `${icone("trier", 14)}<span class="lib">${TRIS_BIBLIO[etat.triBiblio][0]}</span>`, `<h3>Trier par</h3>` + Object.entries(TRIS_BIBLIO).map(([k, [nom]]) => choixMenu(`data-tri-biblio="${k}"`, nom, { actif: etat.triBiblio === k })).join(""), { titre: "Trier les jeux" }))}
      <div class="grille ${vitrine ? "vitrine" : ""}">${liste.map((x) => `
        <button class="capsule ${x.restants === 0 ? "fini" : ""} ${x.appid === etat.choixJeu ? "choisi" : ""}" data-jeu="${x.appid}" title="${esc(x.nom)}">
          <span class="affiche"><span>${esc(x.nom)}</span><img src="${esc(x.images?.capsule || art(x.appid, "library_600x900.jpg"))}" loading="lazy" decoding="async" data-secours="retirer">
            ${x.suspect ? `<span class="suspect" title="Ne compte pas : déblocages suspects">${icone("alerte", 14)}</span>` : ""}
            ${x.appid === etat.passione?.jeuMois?.appid ? `<span class="badge-mois" title="Jeu du mois : celui où le plus de tes amis ont avancé le mois dernier">${icone("etoile", 12)}<span class="lib">Jeu du mois</span></span>` : ""}</span>
          <span class="titre-jeu">${esc(x.nom)}</span>
          ${vitrine ? `<span class="socle" ${debutChasse(x) ? `title="Fini ${dureeChasse(finiLe(x) - debutChasse(x))}"` : ""}>${gemme("diamant")}${finiLe(x) ? `${new Date(finiLe(x) * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}` : "100 %"}</span>`
            : `<span class="bas"><span class="jauge ${x.restants === 0 ? "or" : "progres"}"><i style="width:${x.pct}%"></i></span><span class="chiffres">${Math.floor(x.pct)} %</span></span>`}
        </button>`).join("") || `${etat.recherche ? videRecherche() : `<div class="vide">${vitrine ? "Pas encore de jeu à 100 %. Le premier aura sa place ici." : "Aucun jeu ici."}</div>`}`}</div></div>
      <aside class="detail jeu">${g ? `
        <img class="entete-jeu" src="${esc(g.images?.header || art(g.appid, "header.jpg"))}" data-secours="retirer">
        <h2 class="large">${esc(g.nom)}</h2>
        <p class="desc">${g.restants ? `Il te reste ${nb(g.restants, "succès").replace("succèss", "succès")} sur ${g.total}${g.raresRestants ? `, dont ${g.raresRestants} rare${g.raresRestants > 1 ? "s" : ""}` : ""}.` : `Terminé à 100 %${finiLe(g) ? " le " + dateFr(finiLe(g)) : ""}.`} Tu y as joué ${nb(g.heures || 0, "heure")}.</p>
        ${!g.restants && debutChasse(g) ? `<p class="chrono-chasse">${icone("chrono", 14)} Du premier au dernier succès : <b>${dureeChasse(finiLe(g) - debutChasse(g)).replace(/^en /, "")}</b></p>` : ""}
        <div class="bloc"><p>${g.faits} / ${g.total} succès, ${Math.floor(g.pct)} %${"points" in g ? ` · <b class="chiffres">${nombre(g.points)}</b> points` : ""}</p><div class="jauge ${g.restants ? "progres" : "or"}"><i style="width:${g.pct}%"></i></div>
          ${g.paliers ? `<div class="mini-paliers">${Object.entries(PALIERS).filter(([id]) => g.paliers[id]).map(([id, p]) => `<span style="color:${p.couleur}">${gemme(id)} ${g.paliers[id]}</span>`).join("")}</div>` : ""}</div>
        ${g.suspect || exception ? `<div class="bloc ratable-bloc"><h3>${icone("alerte", 14)} ${exception ? "Compté malgré l'anti-triche" : "Ne compte pas dans tes points"}</h3>
          <p>${exception ? "Tu as choisi de compter ce jeu même si ses succès sont tombés presque tous en même temps."
            : `${raisonTriche(g)}. Ça ressemble à un outil de déblocage. Si c'est normal pour ce jeu (synchronisation, jeu très court), tu peux le compter quand même.`}</p>
          <div class="actions"><button class="bouton second" data-compter="${g.appid}">${exception ? "Ne plus le compter" : "Compter quand même"}</button></div></div>` : ""}
        ${blocCoopBiblio(g)}
        ${g.importe && !g.suspect ? `<div class="bloc"><p>${icone("ok", 13)} ${g.rush.n} succès importés d'un coup le ${dateFr(g.rush.quand)} (progression d'une autre version du jeu), puis gagnés normalement : ils comptent dans tes points.</p></div>` : ""}
        <div class="actions">${etat.chargement === g.appid ? `<button class="bouton" disabled>${icone("actualiser", 14)} Chargement des succès…</button>`
          : `<button class="bouton" data-voir="${g.appid}">Voir les succès de ce jeu</button>`}${g.faits && g.restants ? `<button class="bouton second" data-laisser="${g.appid}" title="${laisse ? "Il reviendra dans « Reprendre » et « À portée de main »" : "Il ne sera plus dans « Reprendre » ni « À portée de main ». Tes points ne changent pas."}">${laisse ? "Me le proposer à nouveau" : "Ne plus me le proposer"}</button>` : ""}</div>
        <div class="bloc"><p>Dernière analyse le ${dateFr(etat.biblio.date / 1000)}.</p></div>` : ""}</aside>
    </div>`;
}


// Bibliothèque : qui, parmi tes amis, a ce jeu, et combien de temps ils ont mis pour le finir (demandé au moteur, gardé 5 min).
function blocCoopBiblio(g) {
  const c = etat.coopJeux?.[g.appid];
  if (!c || Date.now() - c.t > 300000) {
    etat.coopJeux ||= {};
    if (!c?.enCours) { etat.coopJeux[g.appid] = { ...(c || {}), enCours: true, t: c?.t || 0 }; ipcRenderer.invoke("qui-a-jeu", g.appid).then((l) => { etat.coopJeux[g.appid] = { l, t: Date.now() }; if (etat.page === "biblio" && etat.choixJeu === g.appid) rendre(); }); }
    if (!c?.l) return "";
  }
  const l = (c.l || []).filter((x) => !x.suspect);
  if (!l.length) return `<div class="bloc"><p class="desc-petite">${icone("amis", 13)} Aucun de tes amis n'a ce jeu pour l'instant.</p></div>`;
  const finis = l.filter((x) => x.total && x.faits === x.total && x.minutes).map((x) => x.minutes).sort((a, b) => a - b);
  const mediane = finis.length ? Math.round(finis[Math.floor(finis.length / 2)] / 60) : null;
  return `<div class="bloc coop-biblio"><h3>${icone("amis", 14)} Tes amis sur ce jeu</h3>
    ${mediane != null ? `<p>${finis.length > 1 ? `Ceux qui l'ont fini y ont passé environ <b class="chiffres">${mediane} h</b>` : `${esc(l.find((x) => x.faits === x.total)?.nom || "Un ami")} l'a fini en <b class="chiffres">${mediane} h</b>`}${g.heures != null ? ` ; tu en es à ${nombre(g.heures)} h` : ""}.</p>` : ""}
    <div class="coop-liste colonne">${l.slice(0, 6).map((x) => `<button class="coop" data-profil="${x.steamid}" title="Voir le profil de ${esc(x.nom)}"><img src="${esc(x.avatar || "")}" alt="">
      <span><b>${esc(x.nom)}</b><small class="chiffres">${x.faits}/${x.total}${x.enJeu ? " · joue en ce moment" : ""}</small></span><i class="mini-jauge"><i style="width:${x.total ? (x.faits / x.total) * 100 : 0}%"></i></i></button>`).join("")}</div></div>`;
}
