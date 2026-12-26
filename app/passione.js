// Classements du mois et de la semaine, séries. Fonctions pures, testées : `node app/passione.js`.
// Tout se calcule à partir des dates de déblocage Steam de chacun (bibliothèques déjà analysées) : pas de serveur,
// et deux apps qui suivent les mêmes amis arrivent au même résultat. Les jeux suspects (triche) ne comptent jamais.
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
  // progression : tes points du mois, comparés à ta moyenne des 3 mois d'avant (150 au moins, pour qu'un mois vide ne fasse pas exploser le chiffre)
  const classement = classer(actuelle).map((r) => { const m = membres.find((x) => x.id === r.id); let cle = actuelle, avant = 0; for (let k = 0; k < 3; k++) avant += bilanMois(m, (cle = moisPrecedent(cle))).points / 3; return { ...r, progression: r.points >= 100 ? Math.round((r.points / Math.max(150, avant)) * 100) : 0 }; });
  const passees = [], mois = []; // mois : les 12 derniers, même vides, avec la place de chacun
  for (let k = 0, cle = moisPrecedent(actuelle); k < 12; k++, cle = moisPrecedent(cle)) {
    const c = classer(cle);
    mois.push({ cle, nom: nomMois(cle), places: Object.fromEntries(c.map((r, i) => [r.id, i + 1])) });
    if (c.length) passees.push({ cle, nom: nomMois(cle), podium: c.slice(0, 3) });
  }
  const badges = {};
  for (const s of passees) s.podium.forEach((r, i) => (badges[r.id] ||= []).push({ cle: s.cle, nom: s.nom, place: i + 1 }));
  const fin = debutMois(moisSuivant(actuelle)) * 1000;
  return { cle: actuelle, nom: nomMois(actuelle), fin, joursRestants: Math.ceil((fin - maintenant) / 86400000), classement, passees, mois, badges };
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

// ---------- semaines, du lundi au dimanche ----------
const lundi = (ms, n = 0) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) - 7 * n).getTime(); }; // n semaines avant
// Semaines d'affilée avec au moins un succès : bien plus tenable que des jours d'affilée.
function serieSemaines(m, maintenant = Date.now()) {
  const vues = new Set(listeDe(m).map((x) => lundi(x.quand * 1000))), cette = vues.has(lundi(maintenant));
  let actuelle = 0, record = 0;
  for (let n = cette ? 0 : 1; vues.has(lundi(maintenant, n)); n++) actuelle++;
  for (const s of vues) { if (vues.has(lundi(s, 1))) continue; let n = 1; while (vues.has(lundi(s, -n))) n++; record = Math.max(record, n); }
  return { semaines: actuelle, recordSemaines: record, cetteSemaine: cette };
}
// ---------- objectif du groupe : une barre que tout le monde remplit, chaque semaine ----------
// 300 points comptés au plus par personne : personne ne la remplit seul, et un petit score compte. Le but : 90 % de votre moyenne des 4 semaines d'avant, donc à portée si tout le monde s'y met.
const PLAFOND = 300;
function objectif(membres, maintenant = Date.now()) {
  if (membres.length < 2) return null;
  const parSemaine = membres.map((m) => { const s = new Map(); for (const x of listeDe(m)) { const k = lundi(x.quand * 1000); s.set(k, (s.get(k) || 0) + pointsDe(x.pct)); } return s; });
  const total = (debut) => parSemaine.reduce((n, s) => n + Math.min(PLAFOND, s.get(debut) || 0), 0);
  const semaine = (n) => { const debut = lundi(maintenant, n), moyenne = [1, 2, 3, 4].reduce((t, k) => t + total(lundi(debut, k)), 0) / 4, cible = Math.max(200, Math.ceil((moyenne * 0.9) / 50) * 50), t = total(debut); return { debut, cible, total: t, atteint: t >= cible }; };
  const s = semaine(0), parts = membres.map((m, i) => { const brut = parSemaine[i].get(s.debut) || 0; return { id: m.id, nom: m.nom, avatar: m.avatar, points: Math.min(PLAFOND, brut), brut }; }).filter((p) => p.points).sort((a, b) => b.points - a.points || (a.id < b.id ? -1 : 1));
  let suite = 0; while (suite < 52 && semaine(suite + 1).atteint) suite++; // semaines réussies d'affilée, celle-ci en plus si elle l'est
  const fin = lundi(maintenant, -1);
  return { ...s, plafond: PLAFOND, parts, fin, jours: Math.min(7, Math.ceil((fin - maintenant) / 86400000)), suite: suite + (s.atteint ? 1 : 0) };
}

// ---------- l'année du groupe : un titre par personne, toujours gentil ----------
// Chacun reçoit ce qui le distingue le plus des autres (sa valeur, comparée à la moyenne du groupe). Jamais deux fois le même titre.
const pl = (n, un, plusieurs = un + "s") => `${n} ${n > 1 ? plusieurs : un}`;
const TITRES = [
  ["Perle rare", (l) => { const r = l.filter((x) => x.pct > 0); if (!r.length) return null; const x = r.reduce((a, b) => (b.pct < a.pct ? b : a)); return x.pct < 5 && [1 / x.pct, `Un succès que ${String(Math.max(0.1, Math.round(x.pct * 10) / 10)).replace(".", ",")} % des joueurs ont`]; }],
  ["Finisseur", (l, m, d, f) => { const n = finisDe(m).filter((x) => x.quand >= d && x.quand < f).length; return n && [n, `${pl(n, "jeu", "jeux")} à 100 %`]; }],
  ["Marathonien", (l) => { const j = new Map(); for (const x of l) j.set(x.jour, (j.get(x.jour) || 0) + 1); const [jour, n] = [...j].reduce((a, b) => (b[1] > a[1] ? b : a)); return n >= 5 && [n, `${n} succès le ${+jour.slice(8)} ${MOIS[+jour.slice(5, 7) - 1]}`]; }],
  ["Couche-tard", (l) => { const n = l.filter((x) => new Date(x.quand * 1000).getHours() < 5).length; return n >= 5 && [n / l.length, `${n} succès après minuit`]; }],
  ["Lève-tôt", (l) => { const n = l.filter((x) => { const h = new Date(x.quand * 1000).getHours(); return h >= 5 && h < 10; }).length; return n >= 5 && [n / l.length, `${n} succès avant 10 h`]; }],
  ["Explorateur", (l) => { const n = new Set(l.map((x) => x.appid)).size; return n >= 5 && [n, `Des succès dans ${n} jeux`]; }],
  ["Fidèle", (l) => { const j = new Map(); for (const x of l) j.set(x.jeu, (j.get(x.jeu) || 0) + 1); const [jeu, n] = [...j].reduce((a, b) => (b[1] > a[1] ? b : a)); return n >= 10 && [n / l.length, `${n} succès sur ${jeu}`]; }],
  ["Métronome", (l) => { const n = new Set(l.map((x) => x.jour)).size; return n >= 10 && [n, `Des succès ${n} jours différents`]; }],
  ["Joueur du week-end", (l) => { const n = l.filter((x) => [0, 6].includes(new Date(x.quand * 1000).getDay())).length; return n >= 10 && [n / l.length, `${Math.round((n / l.length) * 100)} % de ses succès le week-end`]; }],
  ["Machine à succès", (l) => [l.length, `${pl(l.length, "succès", "succès")} dans l'année`]],
];
function titresAnnee(membres, an) {
  const d = new Date(an, 0, 1) / 1000, f = new Date(an + 1, 0, 1) / 1000;
  const actifs = membres.map((m) => ({ m, l: listeDe(m).filter((x) => x.quand >= d && x.quand < f) })).filter((x) => x.l.length >= 5);
  if (actifs.length < 3) return [];
  const pistes = [];
  for (const [t, [titre, mesure]] of TITRES.entries()) {
    const v = actifs.map(({ m, l }) => ({ m, r: mesure(l, m, d, f) })).filter((x) => x.r), moyenne = v.reduce((n, x) => n + x.r[0], 0) / actifs.length;
    for (const x of v) pistes.push({ m: x.m, t, titre, pourquoi: x.r[1], force: Math.min(3, x.r[0] / moyenne) });
  }
  const eus = new Map(), pris = new Set();
  for (const p of pistes.sort((a, b) => b.force - a.force || a.t - b.t || (a.m.id < b.m.id ? -1 : 1))) if (!eus.has(p.m.id) && !pris.has(p.t)) { pris.add(p.t); eus.set(p.m.id, p); }
  for (const { m, l } of actifs) if (!eus.has(m.id)) eus.set(m.id, { titre: "Pilier du groupe", pourquoi: `${pl(l.length, "succès", "succès")} dans l'année` }); // plus de titre à donner
  return actifs.sort((a, b) => b.l.length - a.l.length || (a.m.id < b.m.id ? -1 : 1)).map(({ m }) => { const p = eus.get(m.id); return { id: m.id, nom: m.nom, avatar: m.avatar, titre: p.titre, pourquoi: p.pourquoi }; });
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

module.exports = { saisons, serie, serieSemaines, objectif, titresAnnee, semaine, jeuDuMois, deblocages, finis, nomMois, cleMois };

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

  // progression : A fait 110 points en décembre, 250 en novembre et rien avant : moyenne 83, donc 150 → 73 %
  assert.deepStrictEqual(s.classement.map((r) => [r.id, r.progression]), [["B", 167], ["A", 73]]);
  // semaines (lundi à dimanche) : 24 déc. 2026 = jeudi ; lundi 21, 14, 7. Une semaine vide coupe, la semaine en cours n'est pas perdue avant dimanche
  const ss = (l) => serieSemaines({ jeux: [jeu(3, l.map((x) => [t(x), 50]))] }, maintenant);
  assert.deepStrictEqual(ss(["2026-12-14T00:10", "2026-12-13T23:50", "2026-11-30T10:00", "2026-11-23T10:00", "2026-11-16T10:00"]), { semaines: 5, recordSemaines: 5, cetteSemaine: false });
  assert.deepStrictEqual(ss(["2026-12-21T10:00", "2026-12-07T10:00"]), { semaines: 1, recordSemaines: 1, cetteSemaine: true });
  assert.deepStrictEqual(ss(["2026-10-19T10:00", "2026-10-26T10:00", "2027-03-22T10:00", "2027-03-29T10:00"]).recordSemaines, 2); // changements d'heure
  // objectif du groupe : plafond par personne, but à 200 au moins, semaines réussies d'affilée
  const gros = { id: "G", nom: "G", jeux: [jeu(5, [["2026-12-22T10:00", .5], ["2026-12-22T11:00", .5], ["2026-12-15T10:00", .5]].map(([x, p]) => [t(x), p]))] }, petit = { id: "P", nom: "P", jeux: [jeu(6, [[t("2026-12-23T10:00"), 50]])] };
  const ob = objectif([gros, petit], maintenant);
  assert.deepStrictEqual([ob.cible, ob.total, ob.atteint, ob.parts.map((p) => [p.id, p.points, p.brut]), ob.jours, ob.suite], [200, 310, true, [["G", 300, 500], ["P", 10, 10]], 4, 2]);
  assert.strictEqual(objectif([gros], maintenant), null);
  // titres de l'année : un chacun, jamais le même ; l'année d'avant ne compte pas ; pas de titre à moins de 3 joueurs actifs
  const an = (id, n, h, app = 1) => ({ id, nom: id, jeux: [{ ...jeu(app, Array.from({ length: n }, (_, k) => [t(`2026-0${1 + (k % 9)}-1${k % 7}T${h}:00`), 40])), nom: `Jeu ${app}` }] });
  const tt = titresAnnee([an("N", 20, "02"), an("M", 20, "07"), an("F", 60, "15")], 2026), par = Object.fromEntries(tt.map((x) => [x.id, x.titre]));
  assert.deepStrictEqual([tt.length, new Set(tt.map((x) => x.titre)).size, par.N, par.M], [3, 3, "Couche-tard", "Lève-tôt"]);
  assert.deepStrictEqual(titresAnnee([an("N", 20, "02"), an("M", 20, "07")], 2026), []);
  assert.deepStrictEqual(titresAnnee([an("N", 20, "02"), an("M", 20, "07"), an("F", 60, "15")], 2025), []);

  // 7 derniers jours : le succès du 5 décembre n'y est plus, le jeu suspect ne compte pas
  const d = { id: "D", nom: "D", jeux: [jeu(2, [[t("2026-12-20T10:00"), 0.5], [t("2026-12-05T10:00"), 30]], 2)] };
  assert.deepStrictEqual(semaine([a, b, d], maintenant).map((r) => [r.id, r.points, r.succes, r.rares, r.finis]), [["D", 250, 1, 1, 1], ["A", 0, 0, 0, 0], ["B", 0, 0, 0, 0]]);
  console.log("passione.js : tests OK");
}
