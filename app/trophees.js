// Trophées, points, rangs et anti-triche. Fonctions pures, testées : `node app/trophees.js`.
// Seuils choisis pour l'app (Steam n'a pas de paliers officiels) : pourcentage de joueurs qui ont le succès.
const PALIERS = [
  { id: "diamant", nom: "Diamant", max: 1, points: 250 },
  { id: "saphir", nom: "Saphir", max: 5, points: 100 },
  { id: "or", nom: "Or", max: 15, points: 50 },
  { id: "argent", nom: "Argent", max: 40, points: 25 },
  { id: "bronze", nom: "Bronze", max: Infinity, points: 10 },
];

const palierDe = (pct) => (pct == null ? "bronze" : PALIERS.find((p) => pct < p.max).id);
const pointsDe = (pct) => PALIERS.find((p) => p.id === palierDe(pct)).points;

const RANGS = [
  ["Recrue", 0], ["Initié", 500], ["Apprenti", 1000], ["Pisteur", 2500], ["Chasseur", 5000], ["Éclaireur", 9000],
  ["Vétéran", 15000], ["Champion", 24000], ["Expert", 35000], ["Maître", 70000], ["Grand Maître", 95000], ["Légende", 120000],
];

function rangDe(points) {
  const i = RANGS.findLastIndex(([, min]) => points >= min);
  return { nom: RANGS[i][0], niveau: i, min: RANGS[i][1], suivant: RANGS[i + 1]?.[1] ?? null, nomSuivant: RANGS[i + 1]?.[0] ?? null };
}

// Anti-triche : un jeu ne compte pas si au moins 90 % de ses succès débloqués (10 minimum) sont tombés en moins de 5 minutes.
// C'est la signature des outils qui débloquent tout d'un coup ; une vraie partie prend des heures.
// Le plus gros paquet de succès débloqués en moins de 5 minutes : { n, debut, fin }.
function plusGrosRush(t) {
  let best = { n: 0 };
  for (let i = 0, j = 0; i < t.length; i++) {
    while (t[i] - t[j] > 300) j++;
    if (i - j + 1 > best.n) best = { n: i - j + 1, debut: t[j], fin: t[i] };
  }
  return best;
}

// Plus grosse rafale : succès débloqués dans la même fenêtre de 10 secondes. Un outil comme Steam Achievement Manager
// débloque tout ce qu'on coche au même instant ; en jouant, 8 succès dans les mêmes 10 secondes, c'est quasi impossible.
function plusGrosseRafale(t) {
  let best = { n: 0 };
  for (let i = 0, j = 0; i < t.length; i++) {
    while (t[i] - t[j] > 10) j++;
    if (i - j + 1 > best.n) best = { n: i - j + 1, debut: t[j], fin: t[i] };
  }
  return best;
}

// Analyse anti-triche d'un jeu. Trois signes, chacun avec sa raison affichée dans l'app :
//   rush    : presque tout (90 %) débloqué en moins de 5 minutes ;
//   rafale  : au moins 8 succès dans les mêmes 10 secondes, formant au moins 30 % des succès du jeu ;
//   vitesse : plus de 40 succès par heure de jeu en moyenne (au moins 25 succès) : plus vite que ce qu'on peut jouer.
// Exception : importation de progression (ancienne version du jeu) : le paquet arrive au tout début,
// puis des succès sont gagnés normalement sur au moins 2 autres jours, avec au moins 5 h de jeu.
// Renvoie { suspect, importe, raison, rush: { n, quand } | null }.
function analyseTriche(dates, heures = 0) {
  const t = dates.filter(Boolean).sort((a, b) => a - b);
  const net = { suspect: false, importe: false, raison: null, rush: null };
  if (t.length < 8) return net;
  const importation = (paquet) => paquet.debut === t[0] && heures >= 5 &&
    new Set(t.filter((x) => x > paquet.fin + 300).map((x) => Math.floor(x / 86400))).size >= 2;
  const r = plusGrosRush(t), f = plusGrosseRafale(t);
  let paquet = null, raison = null;
  if (t.length >= 10 && r.n >= Math.max(10, 0.9 * t.length)) [paquet, raison] = [r, "rush"];
  else if (f.n >= 8 && f.n >= 0.3 * t.length) [paquet, raison] = [f, "rafale"];
  if (paquet) {
    if (importation(paquet)) return { ...net, importe: true, rush: { n: paquet.n, quand: paquet.debut } };
    return { suspect: true, importe: false, raison, rush: { n: paquet.n, quand: paquet.debut } };
  }
  if (t.length >= 25 && heures > 0 && t.length / heures > 40) return { ...net, suspect: true, raison: "vitesse" };
  return net;
}
const estSuspect = (dates, heures = 0) => analyseTriche(dates, heures).suspect;

// Résumé d'un jeu à partir de ses succès [{ nom, pct, fait, quand }] :
// points, trophées par palier, déblocages datés (pour le graphique, le bilan et les duels), jeu suspect ou non.
function resumeJeu(succes, compterQuandMeme = false, heures = 0) {
  const faits = succes.filter((s) => s.fait);
  const triche = analyseTriche(faits.map((s) => s.quand), heures);
  const suspect = !compterQuandMeme && triche.suspect;
  const paliers = Object.fromEntries(PALIERS.map((p) => [p.id, 0]));
  for (const s of faits) paliers[palierDe(s.pct)]++;
  return {
    points: suspect ? 0 : faits.reduce((n, s) => n + pointsDe(s.pct), 0),
    paliers,
    suspect,
    importe: triche.importe || undefined,
    raison: suspect ? triche.raison : undefined, // rush, rafale ou vitesse
    rush: triche.rush || undefined, // pour expliquer la détection : « 45 succès en moins de 5 minutes le … »
    // [date, % de joueurs, nom] ; le nom n'est gardé que pour les trophées or et plus (bilan de l'année)
    deblocages: faits.filter((s) => s.quand).map((s) => (s.pct != null && s.pct < 15 ? [s.quand, s.pct, s.nom] : [s.quand, s.pct ?? null])),
  };
}

// Totaux d'un joueur à partir de sa bibliothèque analysée (les jeux suspects ne rapportent rien).
function totaux(jeux) {
  const ok = (jeux || []).filter((g) => !g.suspect);
  const points = ok.reduce((n, g) => n + (g.points || 0), 0);
  const paliers = Object.fromEntries(PALIERS.map((p) => [p.id, ok.reduce((n, g) => n + (g.paliers?.[p.id] || 0), 0)]));
  return {
    points, rang: rangDe(points), paliers,
    succes: ok.reduce((n, g) => n + g.faits, 0),
    finis: ok.filter((g) => g.total && g.restants === 0).length,
    rares: paliers.diamant + paliers.saphir,
    suspects: (jeux || []).filter((g) => g.suspect).length,
  };
}

module.exports = { PALIERS, palierDe, pointsDe, RANGS, rangDe, estSuspect, analyseTriche, resumeJeu, totaux };

if (require.main === module) {
  const assert = require("assert");
  assert.deepStrictEqual([0.4, 3, 10, 30, 80, null].map(palierDe), ["diamant", "saphir", "or", "argent", "bronze", "bronze"]);
  assert.strictEqual(pointsDe(0.5), 250);
  assert.deepStrictEqual(rangDe(0), { nom: "Recrue", niveau: 0, min: 0, suivant: 500, nomSuivant: "Initié" });
  assert.strictEqual(rangDe(40000).nom, "Expert");
  assert.strictEqual(rangDe(500000).suivant, null);
  // 12 succès en 2 minutes : suspect. Les mêmes étalés sur des heures : normal.
  const rapide = Array.from({ length: 12 }, (_, i) => 1000 + i * 10);
  const lent = Array.from({ length: 12 }, (_, i) => 1000 + i * 3600);
  assert.strictEqual(estSuspect(rapide), true);
  assert.strictEqual(estSuspect(lent), false);
  assert.strictEqual(estSuspect(rapide.slice(0, 5)), false, "trop peu de succès pour juger");
  // Importation : 30 succès d'un coup au premier lancement, puis 3 gagnés normalement sur 3 jours, 40 h de jeu → compté.
  const importation = [...Array.from({ length: 30 }, (_, i) => 1e6 + i), 1e6 + 2 * 86400, 1e6 + 5 * 86400, 1e6 + 9 * 86400];
  assert.deepStrictEqual(analyseTriche(importation, 40), { suspect: false, importe: true, raison: null, rush: { n: 30, quand: 1e6 } });
  assert.strictEqual(estSuspect(importation, 0.5), true, "même schéma sans temps de jeu : suspect");
  assert.strictEqual(estSuspect([...importation.slice(0, 30), 1e6 + 2 * 86400], 40), true, "un seul jour après : pas assez pour conclure");
  // Rafale : 40 succès joués normalement sur des semaines + 20 débloqués dans les mêmes 3 secondes → suspect (outil).
  const normal = Array.from({ length: 40 }, (_, i) => 2e6 + i * 20000);
  const sam = [...normal, ...Array.from({ length: 20 }, (_, i) => 3e6 + (i % 3))];
  assert.deepStrictEqual([analyseTriche(sam, 80).suspect, analyseTriche(sam, 80).raison], [true, "rafale"]);
  // Fin de jeu normale : 5 succès à la même seconde (fin + difficulté + sans mourir…) sur 40 → pas suspect.
  assert.strictEqual(estSuspect([...normal, ...Array(5).fill(9e6)], 60), false);
  // Vitesse : 300 succès étalés sur la journée mais avec 2 h de jeu seulement → suspect.
  const etales = Array.from({ length: 300 }, (_, i) => 4e6 + i * 120);
  assert.deepStrictEqual([analyseTriche(etales, 2).raison, analyseTriche(etales, 200).suspect], ["vitesse", false]);
  const r = resumeJeu([{ nom: "A", pct: 0.5, fait: true, quand: 10 }, { nom: "B", pct: 60, fait: true, quand: 20 }, { nom: "C", pct: 3, fait: false }]);
  assert.strictEqual(r.points, 260);
  assert.deepStrictEqual(r.paliers, { diamant: 1, saphir: 0, or: 0, argent: 0, bronze: 1 });
  assert.deepStrictEqual(r.deblocages, [[10, 0.5, "A"], [20, 60]]);
  const triche = resumeJeu(rapide.map((q) => ({ nom: "x", pct: 50, fait: true, quand: q })));
  assert.deepStrictEqual([triche.suspect, triche.points, triche.rush.n], [true, 0, 12]);
  assert.strictEqual(resumeJeu(rapide.map((q) => ({ pct: 50, fait: true, quand: q })), true).points, 120, "exception manuelle");
  const t = totaux([{ points: 260, paliers: r.paliers, faits: 2, total: 2, restants: 0 }, { points: 0, suspect: true, paliers: { bronze: 12 }, faits: 12, total: 20, restants: 8 }]);
  assert.deepStrictEqual([t.points, t.finis, t.rares, t.succes, t.suspects, t.paliers.bronze], [260, 1, 1, 2, 1, 1]);
  console.log("✅ Tests OK");
}
