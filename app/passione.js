// Saisons, séries et Bingo Passione. Fonctions pures, testées : `node app/passione.js`.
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
  // le jour (heure du PC) est calculé une seule fois : séries, saisons et Bingo s'en servent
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
  const aujourdhui = cleJour(t), hier = cleJour(t - 86400);
  // série en cours : compte à rebours depuis aujourd'hui (ou hier, si rien encore aujourd'hui : elle n'est pas perdue avant minuit)
  let actuelle = 0;
  for (let d = jours.has(aujourdhui) ? t : jours.has(hier) ? t - 86400 : null; d != null && jours.has(cleJour(d)); d -= 86400) actuelle++;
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

// ---------- Bingo de la semaine ----------
// Semaine du lundi 0 h au dimanche 24 h (heure du PC). Carte de 9 défis tirés au sort à partir du numéro de semaine :
// la même pour tout Passione, sans serveur.
function semaineDe(maintenant = Date.now()) {
  const d = new Date(maintenant); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // lundi
  const debut = d.getTime() / 1000, fin = debut + 7 * 86400;
  // numéro ISO : le jeudi de la semaine donne l'année
  const jeudi = new Date(d); jeudi.setDate(d.getDate() + 3);
  const an = jeudi.getFullYear(), premier = new Date(an, 0, 4);
  const num = 1 + Math.round(((jeudi - premier) / 86400000 - 3 + ((premier.getDay() + 6) % 7)) / 7);
  return { cle: `${an}-S${String(num).padStart(2, "0")}`, num, debut, fin };
}

// ctx : { l: déblocages de la semaine, tous: tous ses déblocages, finis, jeuMois, autres: appids joués par les autres membres cette semaine }
const DEFIS = [
  { id: "n5", niveau: 1, texte: "Débloque 5 succès", ok: (c) => c.l.length >= 5 },
  { id: "argent", niveau: 1, texte: "Un succès argent ou mieux", ok: (c) => c.l.some((x) => x.pct != null && x.pct < 40) },
  { id: "jeux2", niveau: 1, texte: "Des succès dans 2 jeux", ok: (c) => new Set(c.l.map((x) => x.appid)).size >= 2 },
  { id: "weekend", niveau: 1, texte: "Un succès le week-end", ok: (c) => c.l.some((x) => [0, 6].includes(new Date(x.quand * 1000).getDay())) },
  { id: "jour3", niveau: 1, texte: "3 succès le même jour", ok: (c) => Math.max(0, ...Object.values(compter(c.l, (x) => x.jour))) >= 3 },
  { id: "n20", niveau: 2, texte: "Débloque 20 succès", ok: (c) => c.l.length >= 20 },
  { id: "or", niveau: 2, texte: "Un succès or ou mieux", ok: (c) => c.l.some((x) => x.pct != null && x.pct < 15) },
  { id: "jeux4", niveau: 2, texte: "Des succès dans 4 jeux", ok: (c) => new Set(c.l.map((x) => x.appid)).size >= 4 },
  { id: "p300", niveau: 2, texte: "300 points dans la semaine", ok: (c) => c.l.reduce((n, x) => n + pointsDe(x.pct), 0) >= 300 },
  { id: "nouveau", niveau: 2, texte: "Commence un nouveau jeu", aide: "Un premier succès dans un jeu où tu n'en avais aucun", ok: (c) => c.l.some((x) => !c.tous.some((y) => y.appid === x.appid && y.quand < c.debut)) },
  { id: "oublie", niveau: 2, texte: "Ressors un jeu oublié", aide: "Un succès dans un jeu où tu n'avais rien débloqué depuis 6 mois", ok: (c) => c.l.some((x) => { const avant = c.tous.filter((y) => y.appid === x.appid && y.quand < c.debut); return avant.length && Math.max(...avant.map((y) => y.quand)) < c.debut - 182 * 86400; }) },
  { id: "ensemble", niveau: 2, texte: "Même jeu qu'un autre membre", aide: "Un succès dans un jeu où un autre membre de Passione en a aussi débloqué cette semaine", ok: (c) => c.l.some((x) => c.autres.has(x.appid)) },
  { id: "nuit", niveau: 2, texte: "Un succès entre minuit et 5 h", ok: (c) => c.l.some((x) => new Date(x.quand * 1000).getHours() < 5) },
  { id: "saphir", niveau: 3, texte: "Un succès saphir ou mieux", ok: (c) => c.l.some((x) => x.pct != null && x.pct < 5) },
  { id: "cent", niveau: 3, texte: "Finis un jeu à 100 %", ok: (c) => c.finis.some((f) => f.quand >= c.debut && f.quand < c.fin) },
  { id: "n50", niveau: 3, texte: "Débloque 50 succès", ok: (c) => c.l.length >= 50 },
  { id: "p1000", niveau: 3, texte: "1 000 points dans la semaine", ok: (c) => c.l.reduce((n, x) => n + pointsDe(x.pct), 0) >= 1000 },
  { id: "or5", niveau: 3, texte: "5 succès or ou mieux", ok: (c) => c.l.filter((x) => x.pct != null && x.pct < 15).length >= 5 },
];
const JEU_DU_MOIS = { id: "jeumois", niveau: 2, texte: "Un succès sur le jeu du mois", ok: (c) => c.jeuMois && c.l.some((x) => x.appid === c.jeuMois.appid) };
const compter = (l, cle) => l.reduce((o, x) => ((o[cle(x)] = (o[cle(x)] || 0) + 1), o), {});
const LIGNES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

// petit tirage au sort reproductible (même graine = même carte partout)
function hasard(graine) {
  let h = 2166136261;
  for (const c of graine) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
function melanger(l, r) { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function carte(semaine, jeuMois) {
  const r = hasard(`passione-${semaine.cle}`);
  const par = (n) => melanger(DEFIS.filter((d) => d.niveau === n), r);
  const cases = [...par(1).slice(0, 4), ...par(2).slice(0, jeuMois ? 2 : 3), ...par(3).slice(0, 2)];
  const melange = melanger(cases, r);
  if (jeuMois) melange.splice(4, 0, JEU_DU_MOIS); // le jeu du mois au centre
  return melange.slice(0, 9);
}

// membres : [{ id, nom, avatar, jeux }]. Renvoie la carte et, pour chacun, les cases cochées et les lignes faites.
function bingo(membres, maintenant = Date.now()) {
  const semaine = semaineDe(maintenant);
  const mois = cleMois(new Date(maintenant));
  const jeuMois = jeuDuMois(membres, mois);
  const cases = carte(semaine, jeuMois);
  const parMembre = membres.map((m) => ({ m, tous: listeDe(m) }));
  const joues = new Map(parMembre.map(({ m, tous }) => [m.id, new Set(tous.filter((x) => x.quand >= semaine.debut && x.quand < semaine.fin).map((x) => x.appid))]));
  const joueurs = parMembre.map(({ m, tous }) => {
    const autres = new Set(); for (const [id, s] of joues) if (id !== m.id) s.forEach((a) => autres.add(a));
    const ctx = { l: tous.filter((x) => x.quand >= semaine.debut && x.quand < semaine.fin), tous, finis: finisDe(m), jeuMois, autres, debut: semaine.debut, fin: semaine.fin };
    const coches = cases.map((d) => !!d.ok(ctx));
    const lignes = LIGNES.filter((l) => l.every((i) => coches[i])).length;
    return { id: m.id, nom: m.nom, avatar: m.avatar, coches, lignes, plein: coches.every(Boolean), nb: coches.filter(Boolean).length };
  }).sort((a, b) => b.lignes - a.lignes || b.nb - a.nb);
  return { semaine: { ...semaine, joursRestants: Math.ceil((semaine.fin * 1000 - maintenant) / 86400000) }, jeuMois, cases: cases.map(({ id, texte, aide, niveau }) => ({ id, texte, aide, niveau })), joueurs };
}

module.exports = { saisons, serie, bingo, jeuDuMois, semaineDe, deblocages, finis, nomMois, cleMois, LIGNES };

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

  // semaine ISO : le jeudi 24 décembre 2026 est en semaine 52, du lundi 21
  const sem = semaineDe(maintenant);
  assert.strictEqual(sem.cle, "2026-S52");
  assert.strictEqual(new Date(sem.debut * 1000).getDate(), 21);
  assert.strictEqual(semaineDe(new Date("2027-01-01T12:00:00").getTime()).cle, "2026-S53");

  // jeu du mois de décembre : celui où le plus de membres ont avancé en novembre
  const c = { id: "C", nom: "C", jeux: [jeu(2, [[t("2026-11-20T10:00"), 60]])] };
  assert.strictEqual(jeuDuMois([a, b, c], "2026-12").appid, 2);

  // Bingo : même carte pour tout le monde, 9 cases, jeu du mois au centre ; cases cochées d'après la semaine
  const semaineB = { id: "D", nom: "D", jeux: [jeu(2, [[t("2026-12-21T01:00"), 0.5], [t("2026-12-22T10:00"), 30], [t("2026-12-22T11:00"), 30], [t("2026-12-22T12:00"), 30], [t("2026-12-29T12:00"), 10]], 5)] };
  const bg = bingo([a, b, c, semaineB], maintenant);
  assert.strictEqual(bg.cases.length, 9);
  assert.strictEqual(bg.cases[4].id, "jeumois");
  assert.deepStrictEqual(bingo([a, b, c, semaineB], maintenant).cases.map((x) => x.id), bg.cases.map((x) => x.id));
  const d = bg.joueurs.find((j) => j.id === "D");
  const coche = (id) => d.coches[bg.cases.findIndex((x) => x.id === id)];
  if (bg.cases.some((x) => x.id === "n5")) assert.strictEqual(coche("n5"), false); // 4 succès cette semaine (le 26 est après)
  assert.strictEqual(coche("jeumois"), true);
  assert.ok(d.nb >= 2);
  assert.ok(bg.joueurs.find((j) => j.id === "A").nb === 0);
  console.log("passione.js : tests OK");
}
