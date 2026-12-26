// Classements du mois et de la semaine, séries. Fonctions pures, testées : `node app/passione.js`.
// Tout se calcule à partir des dates de déblocage Steam de chacun (bibliothèques déjà analysées) : pas de serveur,
// et chaque app arrive au même résultat pour tout le monde. Les jeux suspects (triche) ne comptent jamais.
const { pointsDe } = require("./trophees");

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const cleMois = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const nomMois = (cle) => { const [a, m] = cle.split("-").map(Number); return `${MOIS[m - 1]} ${a}`; };
const debutMois = (cle) => { const [a, m] = cle.split("-").map(Number); return new Date(a, m - 1, 1).getTime() / 1000; };
const moisSuivant = (cle) => { const [a, m] = cle.split("-").map(Number); return cleMois(new Date(a, m, 1)); };
const moisPrecedent = (cle) => { const [a, m] = cle.split("-").map(Number); return cleMois(new Date(a, m - 2, 1)); };
const cleJour = (t) => { const d = new Date(t * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// Tous les déblocages d'un joueur : [{ quand, pct, appid, nom }], jeux suspects exclus.
function deblocages(jeux) {
  const l = [];
  // le jour (heure du PC) est calculé une seule fois : séries et classements s'en servent
  for (const g of jeux || []) if (!g.suspect) for (const [quand, pct, nom] of g.deblocages || []) if (quand > 0) l.push({ quand, pct, appid: g.appid, jeu: g.nom, nom, jour: cleJour(quand) });
  return l.sort((a, b) => a.quand - b.quand);
}
// Jeux finis à 100 % et quand (date du dernier succès).
const finis = (jeux) => (jeux || []).filter((g) => !g.suspect && g.total > 0 && g.faits === g.total && g.deblocages?.length)
  .map((g) => ({ appid: g.appid, nom: g.nom, quand: Math.max(...g.deblocages.map((x) => x[0])) }));

// Chaque membre peut arriver avec ses déblocages déjà listés (m.liste, m.lesFinis) : calculés une fois, servis partout.
const listeDe = (m) => m.liste || (m.liste = deblocages(m.jeux));
const finisDe = (m) => m.lesFinis || (m.lesFinis = finis(m.jeux));
// Bilan d'un mois : rangé une fois par mois pour tous les déblocages du membre (les saisons relisent 13 mois).
function bilanMois(m, cle) {
  if (!m.parMois) {
    m.parMois = new Map();
    for (const x of listeDe(m)) {
      const k = x.jour.slice(0, 7), b = m.parMois.get(k) || { points: 0, succes: 0, rares: 0, finis: 0 };
      b.points += pointsDe(x.pct); b.succes++; if (x.pct != null && x.pct < 5) b.rares++;
      m.parMois.set(k, b);
    }
    for (const f of finisDe(m)) { const k = cleMois(new Date(f.quand * 1000)), b = m.parMois.get(k); if (b) b.finis++; }
  }
  return m.parMois.get(cle) || { points: 0, succes: 0, rares: 0, finis: 0 };
}

// ---------- saisons : un classement par mois ----------
// membres : [{ id, nom, avatar, jeux }] (toi compris). Renvoie la saison en cours, les 12 précédentes et les badges gagnés.
function saisons(membres, maintenant = Date.now()) {
  const actuelle = cleMois(new Date(maintenant));
  const classer = (cle) => {
    return membres.map((m) => ({ id: m.id, nom: m.nom, avatar: m.avatar, ...bilanMois(m, cle) }))
      .filter((r) => r.succes > 0).sort((a, b) => b.points - a.points || b.succes - a.succes);
  };
  const passees = [], mois = []; // mois : les 12 derniers, même vides, avec la place de chacun
  for (let k = 0, cle = moisPrecedent(actuelle); k < 12; k++, cle = moisPrecedent(cle)) {
    const c = classer(cle);
    mois.push({ cle, nom: nomMois(cle), places: Object.fromEntries(c.map((r, i) => [r.id, i + 1])) });
    if (c.length) passees.push({ cle, nom: nomMois(cle), podium: c.slice(0, 3) });
  }
  const badges = {};
  for (const s of passees) s.podium.forEach((r, i) => (badges[r.id] ||= []).push({ cle: s.cle, nom: s.nom, place: i + 1 }));
  const fin = debutMois(moisSuivant(actuelle)) * 1000;
  return { cle: actuelle, nom: nomMois(actuelle), fin, joursRestants: Math.ceil((fin - maintenant) / 86400000), classement: classer(actuelle), passees, mois, badges };
}

// ---------- séries : jours d'affilée avec au moins un succès ----------
function serie(m, maintenant = Date.now()) {
  const jours = new Map();
  for (const x of Array.isArray(m) ? deblocages(m) : listeDe(m)) jours.set(x.jour, (jours.get(x.jour) || 0) + 1);
  const t = Math.floor(maintenant / 1000);
  const recule = (n) => { const d = new Date(maintenant); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return cleJour(d.getTime() / 1000); }; // à midi : le changement d'heure ne fait ni sauter ni compter deux fois un jour
  const aujourdhui = recule(0), hier = recule(1);
  // série en cours : compte à rebours depuis aujourd'hui (ou hier, si rien encore aujourd'hui : elle n'est pas perdue avant minuit)
  let actuelle = 0;
  for (let n = jours.has(aujourdhui) ? 0 : jours.has(hier) ? 1 : null; n != null && jours.has(recule(n)); n++) actuelle++;
  // record : la plus longue suite de jours consécutifs
  let record = 0, suite = 0, prec = null;
  for (const j of [...jours.keys()].sort()) {
    const d = new Date(`${j}T12:00:00`).getTime();
    suite = prec != null && Math.round((d - prec) / 86400000) === 1 ? suite + 1 : 1;
    record = Math.max(record, suite);
    prec = d;
  }
  // calendrier : seulement la dernière année (c'est ce que le profil affiche)
  const depuis = cleJour(t - 371 * 86400);
  return { actuelle, record: Math.max(record, actuelle), aujourdhui: jours.has(aujourdhui), jours: Object.fromEntries([...jours].filter(([j]) => j >= depuis)) };
}

// ---------- jeu du mois : celui où le plus de membres ont avancé le mois d'avant ----------
function jeuDuMois(membres, cle) {
  const avant = moisPrecedent(cle), debut = debutMois(avant), fin = debutMois(cle);
  const jeux = new Map();
  for (const m of membres) {
    const vus = new Set();
    for (const x of listeDe(m)) if (x.quand >= debut && x.quand < fin) {
      const j = jeux.get(x.appid) || { appid: x.appid, nom: x.jeu, joueurs: 0, succes: 0 };
      j.succes++;
      if (!vus.has(x.appid)) { vus.add(x.appid); j.joueurs++; }
      jeux.set(x.appid, j);
    }
  }
  // départage stable : plus de joueurs, puis plus de succès, puis le plus petit appid (toutes les apps choisissent le même)
  return [...jeux.values()].sort((a, b) => b.joueurs - a.joueurs || b.succes - a.succes || a.appid - b.appid)[0] || null;
}

// ---------- 7 derniers jours : ce que chacun a gagné ----------
// Sert au classement de la semaine et aux places gagnées ou perdues au classement général.
function semaine(membres, maintenant = Date.now()) {
  const debut = maintenant / 1000 - 7 * 86400;
  return membres.map((m) => {
    const l = listeDe(m).filter((x) => x.quand >= debut);
    return { id: m.id, nom: m.nom, avatar: m.avatar, points: l.reduce((n, x) => n + pointsDe(x.pct), 0), succes: l.length, rares: l.filter((x) => x.pct != null && x.pct < 5).length, finis: finisDe(m).filter((f) => f.quand >= debut).length };
  }).sort((a, b) => b.points - a.points || b.succes - a.succes);
}

module.exports = { saisons, serie, semaine, jeuDuMois, deblocages, finis, nomMois, cleMois };

if (require.main === module) {
  const assert = require("assert");
  const t = (s) => Math.floor(new Date(s).getTime() / 1000);
  const jeu = (appid, unlocks, total = unlocks.length + 5, suspect = false) => ({ appid, nom: `Jeu ${appid}`, total, faits: unlocks.length, suspect, deblocages: unlocks });
  const maintenant = new Date("2026-12-24T15:00:00").getTime();
  const a = { id: "A", nom: "A", jeux: [jeu(1, [[t("2026-12-02T10:00"), 3], [t("2026-12-03T10:00"), 50], [t("2026-11-10T10:00"), 0.5]])] };
  const b = { id: "B", nom: "B", jeux: [jeu(2, [[t("2026-12-05T10:00"), 0.5], [t("2026-11-11T10:00"), 30]]), jeu(9, [[t("2026-12-05T10:00"), 0.1]], 3, true)] };
  const s = saisons([a, b], maintenant);
  assert.strictEqual(s.nom, "décembre 2026");
  assert.deepStrictEqual(s.classement.map((r) => [r.id, r.points]), [["B", 250], ["A", 110]]); // le jeu suspect ne compte pas
  assert.deepStrictEqual(s.passees[0].podium.map((r) => r.id), ["A", "B"]); // novembre : diamant de A (250) > argent de B (25)
  assert.deepStrictEqual(s.badges.A[0], { cle: "2026-11", nom: "novembre 2026", place: 1 });
  assert.deepStrictEqual([s.mois.length, s.mois[0].places, s.mois[1].places], [12, { A: 1, B: 2 }, {}]);
  assert.strictEqual(s.joursRestants, 8);

  // série : 22, 23, 24 décembre = 3 jours ; record 3
  const sr = serie([jeu(3, [[t("2026-12-22T20:00"), 50], [t("2026-12-23T20:00"), 50], [t("2026-12-24T09:00"), 50], [t("2026-12-10T09:00"), 50]])], maintenant);
  assert.deepStrictEqual([sr.actuelle, sr.record, sr.aujourdhui], [3, 3, true]);
  // pas encore de succès aujourd'hui : la série d'hier tient jusqu'à minuit
  assert.strictEqual(serie([jeu(3, [[t("2026-12-23T20:00"), 50]])], maintenant).actuelle, 1);
  assert.strictEqual(serie([jeu(3, [[t("2026-12-21T20:00"), 50]])], maintenant).actuelle, 0);

  // jeu du mois de décembre : celui où le plus de membres ont avancé en novembre
  const c = { id: "C", nom: "C", jeux: [jeu(2, [[t("2026-11-20T10:00"), 60]])] };
  assert.strictEqual(jeuDuMois([a, b, c], "2026-12").appid, 2);

  // 7 derniers jours : le succès du 5 décembre n'y est plus, le jeu suspect ne compte pas
  const d = { id: "D", nom: "D", jeux: [jeu(2, [[t("2026-12-20T10:00"), 0.5], [t("2026-12-05T10:00"), 30]], 2)] };
  assert.deepStrictEqual(semaine([a, b, d], maintenant).map((r) => [r.id, r.points, r.succes, r.rares, r.finis]), [["D", 250, 1, 1, 1], ["A", 0, 0, 0, 0], ["B", 0, 0, 0, 0]]);
  console.log("passione.js : tests OK");
}
