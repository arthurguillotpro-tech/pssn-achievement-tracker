// Page Bilan de l'année.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Bilan de l'année ----------
function typeDeChasseur(annee, jeuxAnnee, finisAnnee, total, cetteAnnee = "cette année") {
  const rares = annee.filter((d) => d[1] != null && d[1] < 5).length;
  const top = jeuxAnnee[0]?.n || 0;
  if (total && rares / total > 0.15) return ["Chasseur de raretés", "Plus de 15 % de tes succès de l'année sont des trophées saphir ou diamant."];
  if (finisAnnee >= 3) return ["Finisseur", `Tu as terminé ${finisAnnee} jeux à 100 % ${cetteAnnee}.`];
  if (total && top / total > 0.5) return ["Spécialiste", "Plus de la moitié de tes succès de l'année viennent d'un seul jeu."];
  if (jeuxAnnee.length >= 15) return ["Explorateur", `Tu as débloqué des succès dans ${jeuxAnnee.length} jeux différents.`];
  return ["Chasseur régulier", "Un peu partout, tout au long de l'année."];
}

function pageBilan() {
  const actuelle = new Date().getFullYear();
  // années où tu as débloqué des succès : on peut revoir les précédentes ; en janvier, l'année qui vient de finir est montrée d'abord
  const compte = new Map();
  for (const g of etat.biblio?.jeux || []) if (!g.suspect) for (const [q] of g.deblocages || []) { const a = new Date(q * 1000).getFullYear(); compte.set(a, (compte.get(a) || 0) + 1); }
  const annees = [...compte.keys()].sort((x, y) => y - x).slice(0, 6);
  const parDefaut = new Date().getMonth() === 0 && (compte.get(actuelle) || 0) < 10 && compte.has(actuelle - 1) ? actuelle - 1 : actuelle;
  const an = annees.includes(etat.anneeBilan) || etat.anneeBilan === actuelle ? etat.anneeBilan : parDefaut;
  const cetteAnnee = an === actuelle ? "cette année" : `en ${an}`;
  const choixAn = annees.length > 1 ? `<div class="choix">${[...new Set([actuelle, ...annees])].sort((x, y) => y - x).slice(0, 6).map((a) => `<button data-annee-bilan="${a}" class="${a === an ? "actif" : ""}">${a}</button>`).join("")}</div>` : "";
  if (!aDesPoints()) return `<div class="entete-page"><div><h1 class="large">Ton année ${an}</h1><p>Va dans Bibliothèque et clique sur « Mettre à jour » : le bilan se calcule à partir de tes dates de déblocage.</p></div></div>`;
  const debut = new Date(an, 0, 1) / 1000, fin = new Date(an + 1, 0, 1) / 1000;
  const jeux = etat.biblio.jeux.filter((g) => !g.suspect);
  const annee = [], parJeu = [];
  for (const g of jeux) {
    const d = (g.deblocages || []).filter(([q]) => q >= debut && q < fin);
    if (d.length) { annee.push(...d.map((x) => [...x, g])); parJeu.push({ g, n: d.length }); }
  }
  parJeu.sort((x, y) => y.n - x.n);
  if (!annee.length) return `<div class="entete-page"><div><h1 class="large">Ton année ${an}</h1><p>Aucun succès débloqué ${cetteAnnee}${an === actuelle ? " pour l'instant" : ""}.</p></div>${choixAn}</div>`;
  const points = annee.reduce((n, d) => n + (PALIERS[palierDuPct(d[1])].points), 0);
  const jours = new Map();
  for (const [q] of annee) { const k = new Date(q * 1000).toDateString(); jours.set(k, (jours.get(k) || 0) + 1); }
  const [meilleurJour, meilleurN] = [...jours].sort((x, y) => y[1] - x[1])[0];
  const finisAnnee = jeux.filter((g) => g.total && g.restants === 0 && finiLe(g) >= debut && finiLe(g) < fin);
  const plusRare = annee.filter((d) => d[2]).sort((x, y) => x[1] - y[1])[0];
  const mois = Array.from({ length: 12 }, (_, m) => annee.filter(([q]) => new Date(q * 1000).getMonth() === m).length);
  const maxMois = Math.max(1, ...mois);
  const paliers = Object.fromEntries(Object.keys(PALIERS).map((id) => [id, annee.filter((d) => palierDuPct(d[1]) === id).length]));
  const [type, pourquoi] = typeDeChasseur(annee, parJeu, finisAnnee.length, annee.length, cetteAnnee);
  const jeuAn = parJeu[0].g;
  return `<div class="bilan">
    <div class="entete-page"><div><h1 class="large">Ton année ${an}</h1><p>Calculé à partir de tes dates de déblocage Steam. Les jeux suspects ne comptent pas.</p></div>${choixAn}</div>
    <div class="stats">
      <div class="or"><b class="chiffres">${nombre(annee.length)}</b><span>succès débloqués</span></div>
      <div><b class="chiffres">${nombre(points)}</b><span>points gagnés</span></div>
      <div><b class="chiffres">${jours.size}</b><span>jours de chasse</span></div>
      <div><b class="chiffres">${finisAnnee.length}</b><span>jeux terminés à 100 %</span></div>
      <div><b class="chiffres">${meilleurN}</b><span>succès le ${new Date(meilleurJour).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, ton record</span></div>
    </div>
    <div class="cartes-bilan">
      <div class="carte-bilan"><h3>Jeu de l'année</h3><img src="${esc(jeuAn.images?.header || art(jeuAn.appid, "header.jpg"))}" onerror="this.remove()">
        <b>${esc(jeuAn.nom)}</b><small>${nb(parJeu[0].n, "succès").replace("succèss", "succès")} débloqués ${cetteAnnee}</small></div>
      <div class="carte-bilan"><h3>Ton succès le plus rare</h3>${plusRare ? `<span class="gros">${gemme(palierDuPct(plusRare[1]), "moyen", true)}</span>
        <b>${esc(plusRare[2])}</b><small>${esc(plusRare[3].nom)} · ${pctTxt(plusRare[1])} des joueurs · ${new Date(plusRare[0] * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</small>` : `<small>Aucun trophée or ou plus ${cetteAnnee}.</small>`}</div>
      <div class="carte-bilan"><h3>Ton profil de chasseur</h3><span class="gros">${icone("ruban", 42)}</span><b>${type}</b><small>${pourquoi}</small></div>
    </div>
    <div class="graph"><div class="graph-titre">${icone("graphique", 14)} Mois par mois</div>
      <div class="barres mois">${mois.map((n, m) => `<div class="barre-jour" title="${n} succès"><i style="height:${(n / maxMois) * 100}%"></i><span>${new Date(an, m, 1).toLocaleDateString("fr-FR", { month: "short" })}</span></div>`).join("")}</div></div>
    <div class="stats">${Object.entries(PALIERS).map(([id, p]) => `<div class="palier" style="--p:${p.couleur}"><b class="chiffres">${gemme(id)}${paliers[id]}</b><span>trophées ${p.article}</span></div>`).join("")}</div>
    ${finisAnnee.length ? `<h3 class="section">Terminés à 100 % en ${an}</h3><div class="grille vitrine bilan-vitrine">${finisAnnee.map((g) => `
      <div class="capsule fini"><span class="affiche"><span>${esc(g.nom)}</span><img src="${esc(g.images?.capsule || art(g.appid, "library_600x900.jpg"))}" loading="lazy" onerror="this.remove()"></span>
      <span class="socle">${new Date(finiLe(g) * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span></div>`).join("")}</div>` : ""}
  </div>`;
}

