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
  const parDefaut = new Date().getMonth() === 0 && compte.has(actuelle - 1) ? actuelle - 1 : actuelle;
  const an = annees.includes(etat.anneeBilan) || etat.anneeBilan === actuelle ? etat.anneeBilan : parDefaut;
  const cetteAnnee = an === actuelle ? "cette année" : `en ${an}`;
  const choixAn = annees.length > 1 ? menu("annee", `${icone("calendrier", 14)}<span>${an}</span>`, [...new Set([actuelle, ...annees])].sort((x, y) => y - x).slice(0, 6).map((a) => choixMenu(`data-annee-bilan="${a}"`, a, { actif: a === an, aide: `${nombre(compte.get(a) || 0)} succès` })).join(""), { titre: "Choisir l'année" }) : "";
  if (!aDesPoints()) return `<div class="entete-page"><div><h1 class="large">Ton année ${an}</h1><p>Le bilan se calcule à partir des dates de tes succès.</p></div></div>` + (sansCle() || premiereAnalyse() || `<div class="vide"><strong>Rien à montrer pour l'instant</strong>L'app doit d'abord lire tes jeux chez Steam.<br><button class="bouton" data-analyser>${icone("actualiser", 14)} Analyser mes jeux</button></div>`);
  const debut = new Date(an, 0, 1) / 1000, fin = new Date(an + 1, 0, 1) / 1000;
  const jeux = etat.biblio.jeux.filter((g) => !g.suspect);
  const annee = [], parJeu = [];
  for (const g of jeux) {
    const d = (g.deblocages || []).filter(([q]) => q >= debut && q < fin);
    if (d.length) { annee.push(...d.map(([quand, pct, nom]) => [quand, pct, nom, g])); /* le nom n'est gardé que pour les succès or et mieux */ parJeu.push({ g, n: d.length }); }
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
  // l'année d'avant, juste pour situer : jamais de rouge ni de flèche
  const avant = jeux.flatMap((g) => (g.deblocages || []).filter(([q]) => q >= new Date(an - 1, 0, 1) / 1000 && q < debut)), finisAvant = jeux.filter((g) => g.total && g.restants === 0 && finiLe(g) >= new Date(an - 1, 0, 1) / 1000 && finiLe(g) < debut).length;
  const hier = (n) => (avant.length ? `<small class="an-dernier chiffres">${an - 1} : ${nombre(n)}</small>` : "");
  const duMois = mois.map((n, m) => { const c = new Map(); for (const [q, , , g] of annee) if (new Date(q * 1000).getMonth() === m) c.set(g.nom, (c.get(g.nom) || 0) + 1); return n ? `${nombre(n)} succès, surtout sur ${[...c].reduce((a, b) => (b[1] > a[1] ? b : a))[0]}` : "Aucun succès"; });
  const groupe = etat.passione?.annees?.[an] || [], moi = moiId(), nomDe = (x) => (x.id === moi ? "Toi" : etat.amis?.profils?.[x.id]?.nom || x.nom);
  // de quoi dessiner la carte à partager (bouton Partager)
  etat.carteBilan = { an, succes: annee.length, points, jours: jours.size, finis: finisAnnee.length, jeuAn: jeuAn.nom, nJeuAn: parJeu[0].n, type, rare: plusRare ? { nom: plusRare[2], pct: plusRare[1], jeu: plusRare[3].nom } : null, paliers, groupe: groupe.map((x) => ({ ...x, nom: etat.amis?.profils?.[x.id]?.nom || x.nom })) };
  const partage = menu("partage", `${icone("partager", 14)}<span>Partager</span>`, choixMenu('data-partager-bilan="copier"', "Copier l'image", { avant: icone("image", 15), aide: "À coller où tu veux" })
    + (groupe.length ? choixMenu('data-partager-bilan="groupe"', "Copier l'image du groupe", { avant: icone("amis", 15), aide: "Le titre de chacun" }) : "")
    + (etat.reglages.discordOk ? choixMenu('data-partager-bilan="discord"', "Publier sur Discord", { avant: icone("message", 15), aide: "Dans le salon relié" }) : ""), { titre: "Partager ton bilan" });
  return `<div class="bilan">
    <div class="entete-page"><div><h1 class="large">Ton année ${an}</h1><p>Calculé à partir de tes dates de déblocage Steam.</p></div><div class="entete-actions">${choixAn}${partage}</div></div>
    <div class="stats">
      <div class="or"><b class="chiffres">${nombre(annee.length)}</b><span>succès débloqués</span>${hier(avant.length)}</div>
      <div><b class="chiffres">${nombre(points)}</b><span>points gagnés</span>${hier(avant.reduce((n, x) => n + PALIERS[palierDuPct(x[1])].points, 0))}</div>
      <div><b class="chiffres">${jours.size}</b><span>${jours.size > 1 ? "jours" : "jour"} de chasse</span>${hier(new Set(avant.map(([q]) => new Date(q * 1000).toDateString())).size)}</div>
      <div><b class="chiffres">${finisAnnee.length}</b><span>${finisAnnee.length > 1 ? "jeux terminés" : "jeu terminé"} à 100 %</span>${hier(finisAvant)}</div>
      <div><b class="chiffres">${meilleurN}</b><span>succès le ${new Date(meilleurJour).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}, ton record</span></div>
    </div>
    <div class="cartes-bilan">
      <div class="carte-bilan"><h3>Jeu de l'année</h3><img src="${esc(jeuAn.images?.header || art(jeuAn.appid, "header.jpg"))}" data-secours="retirer">
        <b>${esc(jeuAn.nom)}</b><small>${nb(parJeu[0].n, "succès").replace("succèss", "succès")} débloqués ${cetteAnnee}</small></div>
      <div class="carte-bilan"><h3>Ton succès le plus rare</h3>${plusRare ? `<span class="gros">${gemme(palierDuPct(plusRare[1]), "moyen", true)}</span>
        <b>${esc(plusRare[2])}</b><small>${esc(plusRare[3].nom)} · ${pctTxt(plusRare[1])} des joueurs · ${new Date(plusRare[0] * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</small>` : `<small>Aucun trophée or ou plus ${cetteAnnee}.</small>`}</div>
      <div class="carte-bilan"><h3>Ton profil de chasseur</h3><span class="gros">${icone("ruban", 42)}</span><b>${type}</b><small>${pourquoi}</small></div>
    </div>
    ${groupe.length ? `<section class="annee-groupe"><h3 class="section">${icone("amis", 15)} Votre année à ${groupe.length}</h3><p class="desc petite">Un titre chacun : ce qui le distingue le plus des autres. Calculé avec les amis que tu suis.</p>
      <div class="titres-groupe">${groupe.map((x) => `<button class="titre-ami ${x.id === moi ? "moi" : ""}" data-profil="${x.id}" title="Voir le profil de ${esc(nomDe(x))}">${avatarAmi(x.id, 44, x.avatar)}<span><b>${esc(x.titre)}</b><span>${esc(nomDe(x))}</span><small>${esc(x.pourquoi)}</small></span></button>`).join("")}</div></section>` : ""}
    <div class="graph"><div class="graph-titre">${icone("graphique", 14)} Mois par mois</div>
      <div class="barres mois">${mois.map((n, m) => `<div class="barre-jour" title="${esc(duMois[m])}"><i style="height:${(n / maxMois) * 100}%"></i><span>${new Date(an, m, 1).toLocaleDateString("fr-FR", { month: "short" })}</span></div>`).join("")}</div></div>
    <div class="stats">${Object.entries(PALIERS).map(([id, p]) => `<div class="palier" style="--p:${p.couleur}"><b class="chiffres">${gemme(id)}${paliers[id]}</b><span>trophées ${p.article}</span></div>`).join("")}</div>
    ${finisAnnee.length ? `<h3 class="section">Terminés à 100 % en ${an}</h3><div class="grille vitrine bilan-vitrine">${finisAnnee.map((g) => `
      <div class="capsule fini"><span class="affiche"><span>${esc(g.nom)}</span><img src="${esc(g.images?.capsule || art(g.appid, "library_600x900.jpg"))}" loading="lazy" data-secours="retirer"></span>
      <span class="socle">${new Date(finiLe(g) * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span></div>`).join("")}</div>` : ""}
  </div>`;
}


// Ce que partagent les deux images : le fond aux couleurs du thème, la signature et de quoi écrire.
async function fondCarte() {
  await document.fonts.ready;
  const c = document.createElement("canvas"); c.width = 1200; c.height = 630;
  const g = c.getContext("2d"), css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim() || "#888";
  const POLICE = '"Mona Sans", "Segoe UI", sans-serif';
  const fond = g.createLinearGradient(0, 0, 1200, 630); fond.addColorStop(0, v("--nuit")); fond.addColorStop(1, v("--ardoise"));
  g.fillStyle = fond; g.fillRect(0, 0, 1200, 630);
  for (const [x, y, r, col] of [[1050, 40, 520, v("--accent2")], [80, 640, 560, v("--bleu")]]) {
    const halo = g.createRadialGradient(x, y, 0, x, y, r); halo.addColorStop(0, col + "55"); halo.addColorStop(1, col + "00");
    g.fillStyle = halo; g.fillRect(0, 0, 1200, 630);
  }
  const deg = g.createLinearGradient(60, 0, 600, 0); deg.addColorStop(0, v("--bleu")); deg.addColorStop(1, v("--accent2"));
  g.fillStyle = deg; g.fillRect(0, 0, 1200, 6);
  const texte = (t, x, y, taille, poids = 600, couleur = v("--texte"), max = 0) => {
    g.font = `${poids} ${taille}px ${POLICE}`; g.fillStyle = couleur;
    let s = String(t); if (max) while (g.measureText(s).width > max && s.length > 3) s = s.slice(0, -2).trimEnd() + "…";
    g.fillText(s, x, y);
  };
  texte("PSSN Achievement Tracker", 60, 588, 20, 500, v("--texte-pale"));
  return { c, g, v, texte };
}
// Carte image du groupe : le titre de chacun, sur deux colonnes (10 personnes au plus). Sans les avatars : ils viennent d'un autre site, l'image ne pourrait plus être copiée.
async function dessinerGroupe(d) {
  const { c, g, v, texte } = await fondCarte(), l = d.groupe.slice(0, 10), pas = l.length > 8 ? 76 : 94;
  texte(`Notre année ${d.an} sur Steam`, 60, 108, 52, 800);
  l.forEach((x, i) => { const cx = 60 + (i % 2) * 550, y = 150 + Math.floor(i / 2) * pas; g.fillStyle = "rgba(255,255,255,.06)"; g.beginPath(); g.roundRect(cx, y, 530, pas - 12, 16); g.fill();
    texte(x.titre, cx + 22, y + pas * 0.37, 25, 800, v("--texte"), 270); texte(x.nom, cx + 508 - 200, y + pas * 0.37, 20, 600, v("--bleu"), 200); texte(x.pourquoi, cx + 22, y + pas * 0.7, 18, 500, v("--texte-doux"), 486); });
  return c.toDataURL("image/png");
}

// Carte image du bilan (1200 × 630, le format des aperçus Discord) dessinée dans un canvas, aux couleurs du thème.
async function dessinerBilan(d) {
  const { c, g, v, texte } = await fondCarte();
  const nom = etat.amis?.profils?.[moiId()]?.nom || "";
  texte(`Mon année ${d.an} sur Steam`, 60, 110, 56, 800);
  texte(nom ? `${nom} · ${d.type}` : d.type, 60, 156, 26, 500, v("--texte-doux"), 640);
  const stats = [[nombre(d.succes), "succès débloqués"], [nombre(d.points), "points gagnés"], [String(d.finis), d.finis > 1 ? "jeux finis à 100 %" : "jeu fini à 100 %"], [String(d.jours), d.jours > 1 ? "jours de chasse" : "jour de chasse"]];
  stats.forEach(([n, lib], i) => { const x = 60 + (i % 2) * 300, y = 270 + Math.floor(i / 2) * 140;
    texte(n, x, y, 64, 800, i === 0 ? v("--or") : v("--texte")); texte(lib, x, y + 34, 22, 500, v("--texte-doux")); });
  g.fillStyle = "rgba(255,255,255,.06)"; g.beginPath(); g.roundRect(700, 210, 440, 300, 24); g.fill();
  texte("Jeu de l'année", 730, 260, 20, 600, v("--texte-pale"));
  texte(d.jeuAn, 730, 298, 30, 700, v("--texte"), 380);
  texte(`${nombre(d.nJeuAn)} succès`, 730, 332, 20, 500, v("--texte-doux"));
  if (d.rare) { texte("Succès le plus rare", 730, 392, 20, 600, v("--texte-pale")); texte(d.rare.nom, 730, 428, 26, 700, v("--texte"), 380);
    texte(`${pctTxt(d.rare.pct)} des joueurs · ${d.rare.jeu}`, 730, 460, 19, 500, v("--texte-doux"), 380); }
  return c.toDataURL("image/png");
}
