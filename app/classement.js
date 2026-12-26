// Étape 1 : classe tes jeux Steam du plus proche du 100 % au plus loin.
// Lancer seul : node app/classement.js (depuis le dossier de l'app). Test : node app/classement.js --test
const fs = require("fs");
const path = require("path");
const ecrireSur = require("./ecrire");
const { resumeJeu } = require("./trophees");
const BIBLIO = path.join(__dirname, "..", "donnees", "bibliotheque.json");

const RARE = 5; // seuil "rare" en %
const API = process.env.PSSN_API || "https://api.steampowered.com"; // remplaçable par une fausse API Steam pour les tests

// Résume un jeu à partir de tes succès et des % mondiaux. Fonction pure, testée plus bas.
function resume(succes, pourcents) {
  const total = succes.length;
  const restants = succes.filter((s) => !s.achieved);
  const estRare = (s) => pourcents[s.apiname] !== undefined && pourcents[s.apiname] < RARE;
  const rares = restants.filter(estRare);
  return {
    total,
    faits: total - restants.length,
    pct: total ? Math.floor(((total - restants.length) / total) * 1000) / 10 : 0,
    restants: restants.length,
    raresRestants: rares.length,
    raresFaits: succes.filter((s) => s.achieved && estRare(s)).length,
  };
}

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); // sinon une requête bloquée fige l'analyse (et son verrou)
  if (r.status === 403 || r.status === 401) throw Object.assign(new Error("CLE"), { code: r.status, service: new URL(url).pathname.split("/")[2] });
  if (r.status === 429) throw Object.assign(new Error("Steam limite les requêtes (429). Réessaie dans quelques minutes."), { limite: true });
  if (r.status >= 500) throw new Error(`Steam a répondu ${r.status}`); // panne passagère : on réessaiera, sans rien conclure sur le jeu
  if (!r.ok) return null; // jeu sans succès, stats privées, etc.
  return r.json();
}
// Clé refusée, profil privé, trop de requêtes : inutile d'insister. Le reste (500, délai dépassé, coupure) mérite un nouvel essai.
const definitive = (e) => e.message === "CLE" || e.limite || /^Profil privé/.test(e.message);
async function insister(f, pauses) {
  for (let n = 0; ; n++) {
    try { return await f(); } catch (e) {
      if (definitive(e) || e.prive || n >= pauses.length) throw e;
      await new Promise((ok) => setTimeout(ok, pauses[n]));
    }
  }
}

// Les % mondiaux d'un jeu changent peu : partagés entre toi et tes amis pendant une analyse.
// Gardés un jour : l'app peut rester ouverte des semaines.
const cachePourcents = new Map();
async function pourcentsDe(appid) {
  const c = cachePourcents.get(appid);
  if (!c || Date.now() - c.t > 86400000) {
    // un refus sur un seul jeu ne veut pas dire que la clé est mauvaise : ce jeu n'a juste pas de %
    const p = await get(`${API}/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appid}`).catch((e) => { if (e.message === "CLE") return null; throw e; });
    const pourcents = {};
    for (const x of p?.achievementpercentages?.achievements || []) pourcents[x.name] = Number(x.percent);
    cachePourcents.set(appid, { pourcents, t: Date.now() });
  }
  return cachePourcents.get(appid).pourcents;
}

// Certains jeux sans aucun succès font répondre 500 à Steam au lieu de « pas de succès » : la liste officielle du jeu tranche.
const sansSucces = (appid) => get(`${API}/IPlayerService/GetGameAchievements/v1/?appid=${appid}&language=french`)
  .then((r) => !!r?.response && !r.response.achievements?.length, () => false);

async function jeu(cfg, g, steamId, exceptions) {
  let a;
  try { a = await get(`${API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${cfg.apiKey}&steamid=${steamId}&appid=${g.appid}&l=french`); }
  catch (e) { // la liste des jeux vient d'être donnée avec cette clé : un refus ici vient de la confidentialité, jamais de la clé
    if (e.message !== "CLE") throw e;
    if (steamId !== cfg.steamId) throw new Error("Profil privé : ses succès ne sont pas publics.");
    throw Object.assign(new Error("PRIVE"), { prive: true, code: e.code, service: e.service }); // toi : tout ton profil, ou juste ce jeu marqué privé
  }
  const succes = a?.playerstats?.achievements;
  if (!succes?.length) return null;
  const pourcents = await pourcentsDe(g.appid);
  const trophees = resumeJeu(
    succes.map((s) => ({ nom: s.name || s.apiname, pct: pourcents[s.apiname], fait: s.achieved === 1, quand: s.unlocktime })),
    exceptions.has(g.appid),
    g.playtime_forever / 60
  );
  return { lu: Date.now(), appid: g.appid, nom: g.name, heures: Math.round(g.playtime_forever / 60), minutes: g.playtime_forever, ...resume(succes, pourcents), ...trophees };
}

// Analyse toute une bibliothèque (la tienne, ou celle d'un ami si son profil est public).
// progres(n, total) est appelé après chaque jeu. exceptions : jeux à compter même s'ils semblent suspects.
// Analyse incrémentale : un jeu dont le temps de jeu n'a pas bougé depuis la dernière analyse n'a pas pu gagner de succès,
// on garde son résultat 7 jours (les % de rareté évoluent), sauf si complet = true. Chaque jeu a sa propre date de lecture (lu) :
// ils ne sont pas tous relus en même temps. Résultat d'une ancienne version, sans date : relu dans les 7 jours, réparti selon son numéro.
const SEPT_JOURS = 7 * 86400000;
// Un jeu que Steam n'arrive pas à donner (certains répondent 500 pendant des heures) n'arrête pas l'analyse : son ancien
// résultat est gardé, marqué aRefaire, et il est redemandé la fois suivante. resultats.reportes donne leurs noms.
const PANNE = 8; // autant d'échecs de suite : c'est Steam qui est en panne, pas un jeu
async function scanner(cfg, progres = () => {}, { steamId = cfg.steamId, fichier = BIBLIO, exceptions = new Set(), complet = false, paralleles = 4, pauses = [1500, 4000] } = {}) {
  const owned = await insister(() => get(`${API}/IPlayerService/GetOwnedGames/v1/?key=${cfg.apiKey}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1`), pauses);
  const tous = (owned?.response?.games || []).filter((g) => g.playtime_forever > 0);
  let avant = new Map(), anciens = new Map(); // anciens : tout ce qu'on savait, même périmé, au cas où un jeu ne répond pas
  try {
    const l = JSON.parse(fs.readFileSync(fichier, "utf8"));
    anciens = new Map(l.map((r) => [r.appid, r]));
    const maintenant = Date.now();
    if (!complet && maintenant - fs.statSync(fichier).mtimeMs < SEPT_JOURS)
      avant = new Map(l.map((r) => ({ ...r, lu: r.lu ?? maintenant - (r.appid % 7) * 86400000 })).filter((r) => r.minutes != null && !r.aRefaire && maintenant - r.lu < SEPT_JOURS).map((r) => [r.appid, r]));
  } catch {} // pas encore d'analyse : tout est analysé
  // jeux sans succès (logiciels, démos…) : notés à part avec leur temps de jeu, pour ne pas les redemander à Steam à chaque fois
  const fichierVides = fichier.replace(/\.json$/, "") + "-vides.json"; // l'ancien « -sans-succes.json » pouvait contenir de vrais jeux, rangés là après une mauvaise réponse de Steam
  fs.rmSync(fichier.replace(/\.json$/, "") + "-sans-succes.json", { force: true });
  let vides = {};
  try { if (avant.size) vides = JSON.parse(fs.readFileSync(fichierVides, "utf8")); } catch {}
  const inchanges = tous.filter((g) => avant.get(g.appid)?.minutes === g.playtime_forever).map((g) => avant.get(g.appid));
  const jeux = tous.filter((g) => avant.get(g.appid)?.minutes !== g.playtime_forever && vides[g.appid] !== g.playtime_forever);
  const videsApres = Object.fromEntries(tous.filter((g) => vides[g.appid] === g.playtime_forever).map((g) => [g.appid, g.playtime_forever]));
  if (!tous.length) throw new Error(steamId === cfg.steamId
    ? "Aucun jeu trouvé. Vérifie que « Détails des jeux » est en Public dans la confidentialité de ton profil Steam."
    : "Profil privé : ses détails de jeux ne sont pas publics.");
  // 4 requêtes en parallèle quand tu cliques sur « Mettre à jour », 2 pour la mise à jour automatique en fond.
  // les jeux inchangés gardent leur résultat ; le compteur de progression ne compte que ce qui est vraiment analysé
  const resultats = [...inchanges], reportes = [];
  let i = 0, faits = 0, deSuite = 0, arret = null;
  let dernier = null;
  const reporter = (g) => { reportes.push(g.name); if (anciens.has(g.appid)) resultats.push({ ...anciens.get(g.appid), aRefaire: true }); };
  await Promise.all(
    Array.from({ length: paralleles }, async () => {
      while (i < jeux.length && !arret) {
        const g = jeux[i++];
        try {
          const r = await insister(() => jeu(cfg, g, steamId, exceptions), pauses);
          if (r) resultats.push(r);
          else if (anciens.get(g.appid)?.total) reporter(g); // il avait des succès : Steam a mal répondu, on garde ce qu'on savait
          else videsApres[g.appid] = g.playtime_forever;
          deSuite = 0;
        } catch (e) {
          if (/^Steam a répondu 5/.test(e.message) && !anciens.get(g.appid)?.total && (await sansSucces(g.appid))) { videsApres[g.appid] = g.playtime_forever; progres(++faits, jeux.length); continue; }
          reporter(g); dernier = e;
          if (definitive(e) || ++deSuite >= PANNE) arret ||= e;
        }
        if (!arret) progres(++faits, jeux.length); // plus aucun compteur envoyé une fois l'analyse arrêtée
      }
    })
  );
  if (arret && !arret.limite && definitive(arret)) throw arret; // clé refusée ou profil privé : rien à garder
  while (i < jeux.length) reporter(jeux[i++]); // analyse interrompue : ce qui est déjà lu est gardé, le reste attend la prochaine fois
  if (jeux.length && reportes.length === jeux.length && (arret || !anciens.size)) throw arret || dernier; // rien n'a pu être lu
  if (!anciens.size) for (const r of resultats) r.lu -= (r.appid % 7) * 86400000; // toute première lecture : les suivantes s'étalent sur la semaine
  resultats.reportes = reportes;
  if (!jeux.length) progres(0, 0);
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  ecrireSur(fichier, JSON.stringify(resultats));
  try { ecrireSur(fichierVides, JSON.stringify(videsApres)); } catch {}
  return resultats;
}

async function main() {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
  if (!cfg.apiKey || cfg.apiKey.includes("COLLE")) {
    console.log("❌ Ouvre config.json avec le Bloc-notes et colle ta clé API Steam à la place de COLLE_TA_CLE_ICI.");
    return;
  }
  console.log("🔎 Analyse de ta bibliothèque… (ça peut prendre une minute)");
  const resultats = await scanner(cfg, (n, total) => process.stdout.write(`\r   ${n}/${total} jeux analysés`));
  console.log("\n");

  const finis = resultats.filter((r) => r.restants === 0);
  const enCours = resultats
    .filter((r) => r.restants > 0 && r.faits > 0)
    .sort((a, b) => b.pct - a.pct || a.restants - b.restants);

  console.log(`🏆 Jeux à 100 % : ${finis.length}`);
  console.log(`🎯 Les plus proches du 100 % :\n`);
  console.table(
    enCours.slice(0, 20).map((r) => ({
      Jeu: r.nom.slice(0, 40),
      "%": r.pct,
      Restants: r.restants,
      [`Rares <${RARE}%`]: r.raresRestants,
      Heures: r.heures,
    }))
  );
  console.log("Détail complet enregistré dans donnees/bibliotheque.json");
}

module.exports = { scanner };

if (process.argv.includes("--test")) {
  const assert = require("assert");
  const r = resume(
    [{ apiname: "A", achieved: 1 }, { apiname: "B", achieved: 0 }, { apiname: "C", achieved: 0 }, { apiname: "D", achieved: 1 }],
    { A: 50, B: 3.2, C: 40, D: 1 }
  );
  assert.deepStrictEqual(r, { total: 4, faits: 2, pct: 50, restants: 2, raresRestants: 1, raresFaits: 1 });
  assert.strictEqual(resume([], {}).pct, 0);
  console.log("✅ Tests OK");
} else if (require.main === module) {
  main().catch((e) =>
    console.log(e.message === "CLE" ? "❌ Clé API refusée : vérifie la clé dans config.json." : "❌ Erreur : " + e.message)
  );
}
