// Amis : classement, profils, alertes quand un ami débloque un succès rare.
// Tout passe par l'API Web de Steam avec ta clé : pas de serveur. Il faut que les amis aient leurs « Détails des jeux » en public.
// Données gardées dans donnees/amis.json (et donnees/amis/<steamid>.json pour la bibliothèque analysée de chacun).
const fs = require("fs");
const path = require("path");
const ecrireSur = require("./ecrire");
const { scanner } = require("./classement");
const { pointsDe, palierDe, totaux, rangDe } = require("./trophees");

const API = process.env.PSSN_API || "https://api.steampowered.com";
const SURVEILLANCE_MS = 5 * 60000;

const RANG_PALIER = { bronze: 0, argent: 1, or: 2, saphir: 3, diamant: 4 };
module.exports = function creerAmis({ cfg, dossier, envoyer, totauxMoi, seuil, jeuEnCours = () => 0 }) {
  const FICHIER = path.join(dossier, "amis.json");
  let d = { membres: [], profils: {}, scores: {}, fil: [], vus: {}, triche: {} }; // triche : jeux d'amis que tu as signalés
  try { d = { ...d, ...JSON.parse(fs.readFileSync(FICHIER, "utf8")) }; } catch { ecrireSur.mettreDeCote(FICHIER); }
  delete d.duels; // fonction retirée
  const sauver = () => ecrireSur(FICHIER, JSON.stringify(d));
  let pause = 0; // Steam dit « trop de demandes » (429) : plus rien jusque-là
  const get = async (url) => {
    if (Date.now() < pause) throw new Error("Steam demande une pause");
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); // Steam qui ne répond pas ne doit pas bloquer la surveillance
    if (r.status === 429) pause = Date.now() + Math.min(900, Number(r.headers.get("retry-after")) || 300) * 1000;
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "Profil ou liste d'amis privé" : `Steam a répondu ${r.status}`);
    return r.json();
  };
  const nomDe = (id) => d.profils[id]?.nom || "Un ami";
  const JOURNAL = path.join(dossier, "journal-amis.txt");
  const journal = (ligne) => {
    try {
      if (fs.existsSync(JOURNAL) && fs.statSync(JOURNAL).size > 100000) fs.renameSync(JOURNAL, JOURNAL + ".ancien");
      fs.appendFileSync(JOURNAL, `${new Date().toLocaleString("fr-FR")}  ${ligne}\n`);
    } catch {}
  };
  // présence en direct (en ligne, en jeu) : mise à jour chaque minute, pas gardée sur le disque
  let presence = {};
  let surApp = {}; // amis qui ont l'app ouverte en ce moment (voir presenceApp dans main.js)
  const definirSurApp = (m) => { if (JSON.stringify(m) !== JSON.stringify(surApp)) { surApp = m; publier(); } };
  // le rang se déduit toujours des points : un rang enregistré par une ancienne version (7 rangs) n'est jamais relu
  const scores = () => Object.fromEntries(Object.entries(d.scores).map(([id, s]) => { if (s.points == null) return [id, s]; const r = rangDe(s.points); return [id, { ...s, rang: r.nom, niveau: r.niveau }]; }));
  const etat = () => ({ membres: d.membres, profils: d.profils, scores: scores(), fil: d.fil, triche: d.triche, presence, surApp, moi: { steamid: cfg.steamId, ...totauxMoi() } });
  const publier = () => envoyer("amis", etat());

  async function profils(ids) {
    for (let i = 0; i < ids.length; i += 100) {
      const r = await get(`${API}/ISteamUser/GetPlayerSummaries/v2/?key=${cfg.apiKey}&steamids=${ids.slice(i, i + 100).join(",")}`);
      for (const p of r.response?.players || []) d.profils[p.steamid] = { nom: p.personaname, avatar: p.avatarmedium, avatarGrand: p.avatarfull, prive: p.communityvisibilitystate !== 3 };
    }
  }

  // Liste de tes amis Steam, pour choisir qui suivre.
  async function liste() {
    const r = await get(`${API}/ISteamUser/GetFriendList/v1/?key=${cfg.apiKey}&steamid=${cfg.steamId}&relationship=friend`);
    const ids = (r.friendslist?.friends || []).map((f) => f.steamid);
    await profils([...ids, cfg.steamId]);
    sauver();
    return ids.map((id) => ({ steamid: id, ...d.profils[id], membre: d.membres.includes(id) })).sort((a, b) => (a.nom || "").localeCompare(b.nom || ""));
  }

  function definirMembres(ids) {
    d.membres = ids;
    sauver();
    publier();
  }

  // Bibliothèques analysées de tes amis, relues seulement si le fichier a changé (classements, activité, qui a ce jeu).
  const cacheBiblios = new Map();
  function bibliotheque(id) {
    try {
      const f = fichierAmi(id), m = fs.statSync(f).mtimeMs, c = cacheBiblios.get(id);
      if (!c || c.m !== m) cacheBiblios.set(id, { m, j: JSON.parse(fs.readFileSync(f, "utf8")) });
      return appliquer(id, cacheBiblios.get(id).j);
    } catch { return null; }
  }
  const bibliotheques = () => d.membres.map((id) => ({ id, nom: nomDe(id), avatar: d.profils[id]?.avatar, jeux: bibliotheque(id), version: `${cacheBiblios.get(id)?.m}:${(d.triche[id] || []).length}` })).filter((m) => m.jeux);
  // Qui, parmi tes amis, a ce jeu et où il en est (chasse à plusieurs, temps pour le 100 %).
  function quiAJeu(appid) {
    const l = [];
    for (const m of bibliotheques()) {
      const g = m.jeux.find((x) => x.appid === appid);
      if (!g) continue;
      const dernier = Math.max(0, ...(g.deblocages || []).map((x) => x[0]));
      l.push({ steamid: m.id, nom: m.nom, avatar: m.avatar, faits: g.faits, total: g.total, minutes: g.minutes ?? (g.heures != null ? g.heures * 60 : null), dernier, suspect: !!g.suspect,
        enJeu: Number(presence[m.id]?.jeuId) === appid });
    }
    return l.sort((a, b) => b.faits / (b.total || 1) - a.faits / (a.total || 1));
  }

  // Activité de tes amis : le fil en direct + leurs déblocages des 14 derniers jours (bibliothèques déjà analysées).
  function activite() {
    const limite = Date.now() / 1000 - 14 * 86400, liste = [...d.fil], libres = new Set(d.fil);
    // même déblocage vu en direct et dans la bibliothèque : une seule ligne. L'heure peut différer un peu (PC de l'ami, serveur de Steam), la rareté aussi (elle bouge d'un jour à l'autre).
    // Chaque ligne du direct n'en remplace qu'une : plusieurs succès tombés d'un coup restent distincts.
    const enDirect = (e) => { for (const x of libres) if (x.steamid === e.steamid && x.appid === e.appid && Math.abs(x.quand - e.quand) <= 90 && (e.succes ? x.succes === e.succes : x.pct == null || e.pct == null || Math.abs(x.pct - e.pct) <= 0.5)) return libres.delete(x); return false; };
    const ajouter = (e) => enDirect(e) || liste.push(e);
    for (const id of d.membres) {
      const jeux = bibliotheque(id);
      if (!jeux) continue;
      for (const g of jeux) {
        if (g.suspect) continue; // un jeu triché n'a rien à faire dans le fil
        for (const x of g.deblocages || []) if (x[0] > limite)
          ajouter({ quand: x[0], steamid: id, nom: nomDe(id), avatar: d.profils[id]?.avatar, appid: g.appid, jeu: g.nom, succes: x[2] || null, pct: x[1], palier: palierDe(x[1]) });
      }
    }
    return liste.sort((x, y) => y.quand - x.quand).slice(0, 40);
  }

  // Jeux signalés comme trichés : ils ne rapportent rien, quoi qu'en dise la détection automatique.
  const appliquer = (id, jeux) => (jeux || []).map((g) => ((d.triche[id] || []).includes(g.appid) ? { ...g, suspect: true, raison: "manuel", points: 0 } : g));
  const fichierAmi = (id) => path.join(dossier, "amis", `${id}.json`);
  const noter = (id, jeux) => {
    const t = totaux(appliquer(id, jeux));
    const avant = d.scores[id]?.points;
    d.scores[id] = { points: t.points, finis: t.finis, rares: t.rares, succes: t.succes, suspects: t.suspects, date: Date.now() };
    depassement(id, avant);
  };
  // Un ami qui passe devant toi au classement : une alerte par jour et par ami au plus (jamais au premier calcul de son score).
  const depasse = {};
  function depassement(id, avant) {
    const points = d.scores[id]?.points, moi = totauxMoi().points;
    if (avant == null || points == null || avant > moi || points <= moi || Date.now() - (depasse[id] || 0) < 86400000) return;
    depasse[id] = Date.now();
    envoyer("depasse", { sens: "ami", nom: nomDe(id), avatar: d.profils[id]?.avatar, points, moi });
  }
  function basculerTriche(id, appid) {
    const l = new Set(d.triche[id] || []);
    l.has(appid) ? l.delete(appid) : l.add(appid);
    d.triche[id] = [...l];
    try { noter(id, JSON.parse(fs.readFileSync(fichierAmi(id), "utf8"))); } catch {}
    sauver();
    publier();
  }

  // Analyse la bibliothèque de chaque ami (comme la tienne) pour le classement. Incrémentale : seuls les jeux rejoués sont relus.
  async function analyser(progres = () => {}, { paralleles = 4 } = {}) {
    let rates = 0; // lectures incomplètes (Steam en panne) : un profil privé n'en est pas une
    for (const [k, id] of d.membres.entries()) {
      try {
        const jeux = await scanner(cfg, (n, total) => progres({ nom: nomDe(id), n, total, ami: k + 1, sur: d.membres.length }),
          { steamId: id, fichier: fichierAmi(id), paralleles });
        noter(id, jeux); if (jeux.reportes?.length > 5) rates++; // un ou deux jeux que Steam ne donne jamais ne comptent pas
      } catch (e) {
        if (!/^Profil privé/.test(e.message)) rates++;
        // Steam en panne : le dernier score connu reste affiché ; un profil devenu privé, lui, s'affiche comme tel
        if (/^Profil privé/.test(e.message) || d.scores[id]?.points == null) d.scores[id] = { erreur: e.message === "CLE" ? "Ta clé API Steam est refusée" : /^Profil privé/.test(e.message) ? e.message : "Steam n'a pas répondu", date: Date.now() };
      }
      sauver();
      publier();
    }
    return rates;
  }

  const pourcents = new Map();
  const panne = new Map(); // jeu -> début de la panne des %
  async function pourcentsDe(appid) {
    if (!pourcents.has(appid)) {
      // refus net (ce jeu ne donne pas ses %) : retenu. Panne ou trop de demandes : l'erreur remonte et ce jeu sera relu, au lieu d'annoncer un diamant comme un bronze
      const p = await get(`${API}/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appid}`).catch((e) => { if (/privé|répondu 4(?!29)/.test(e.message)) return null;
        if (!panne.has(appid)) panne.set(appid, Date.now());
        if (Date.now() - panne.get(appid) < 30 * 60000) throw e;
        return undefined; // une demi-heure sans % : l'alerte part quand même, sans rareté, et rien n'est retenu
      });
      if (p === undefined) return {};
      panne.delete(appid);
      pourcents.set(appid, Object.fromEntries((p?.achievementpercentages?.achievements || []).map((x) => [x.name, Number(x.percent)])));
    }
    return pourcents.get(appid);
  }

  async function succesDe(steamid, appid) {
    const a = await get(`${API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${cfg.apiKey}&steamid=${steamid}&appid=${appid}&l=french`);
    return { jeu: a.playerstats?.gameName, succes: a.playerstats?.achievements || [] };
  }

  // Alertes pour une série de nouveaux succès d'un ami : rare ou sur ton jeu, une alerte chacun ; les autres regroupés en une.
  function alerter(evts) {
    const ordinaires = [];
    for (const e of evts) {
      if ((e.pct != null && e.pct < seuil()) || e.appid === jeuEnCours()) envoyer("ami-rare", { ...e, ensemble: e.appid === jeuEnCours() });
      else ordinaires.push(e);
    }
    if (ordinaires.length === 1) envoyer("ami-rare", ordinaires[0]);
    else if (ordinaires.length > 1) envoyer("ami-rare", { ...ordinaires[0], groupe: ordinaires.length, palier: ordinaires.map((e) => e.palier).sort((x, y) => RANG_PALIER[y] - RANG_PALIER[x])[0] });
  }
  const platine = (id, appid, jeu, total) => envoyer("ami-rare", { steamid: id, nom: nomDe(id), avatar: d.profils[id]?.avatar, appid, jeu, platine: true, total, palier: "diamant" });
  const dejaDansFil = (id, appid, apiname, quand, nom) => d.fil.find((x) => x.steamid === id && x.appid === appid && (x.id ? x.id === apiname : x.quand === quand && x.succes === nom));

  // Nouveaux succès d'un ami sur un jeu, lus chez Steam : ajoutés au fil, points et alertes.
  async function verifierJeu(id, appid, nomJeu) {
    const { jeu, succes } = await succesDe(id, appid);
    // annoncé par le relais il y a plus de 20 minutes et toujours pas chez Steam : c'était faux, il disparaît du fil
    const faux = (e) => e.relais && e.steamid === id && e.appid === appid && (Date.now() / 1000 - (e.recu ?? e.quand)) > 1200 && succes.length && !succes.some((s) => s.apiname === e.id && s.achieved);
    if (d.fil.some(faux)) { d.fil = d.fil.filter((e) => !faux(e)); journal(`${nomDe(id)} : succès annoncés mais inconnus de Steam, retirés`); }
    const vus = (d.vus[id] ||= {});
    const dernier = vus[appid];
    // première fois : on ne relaie que les 2 derniers jours (sans alerte ni points en plus, déjà comptés par l'analyse)
    const depuis = dernier ?? Date.now() / 1000 - 2 * 86400, premiereFois = dernier === undefined;
    const neufs = succes.filter((s) => s.achieved && s.unlocktime > depuis);
    const vuJusqua = Math.max(dernier || 0, ...succes.map((s) => s.unlocktime || 0));
    if (!neufs.length) { vus[appid] = vuJusqua; return false; }
    const pct = await pourcentsDe(appid);
    if ((vus[appid] ?? -1) >= vuJusqua) return false; // l'autre surveillance vient de passer
    journal(`${nomDe(id)} : ${neufs.length} nouveau(x) succès sur ${jeu || nomJeu || appid}${premiereFois ? " (première vérification, 2 derniers jours)" : ""}`);
    vus[appid] = vuJusqua; // après les % : s'ils n'arrivent pas, ces succès seront repris au prochain passage
    const ajoutes = [], pointsAvant = d.scores[id]?.points;
    for (const s of neufs) {
      const deja = dejaDansFil(id, appid, s.apiname, s.unlocktime, s.name || s.apiname);
      if (deja) { // déjà annoncé par l'app de l'ami : Steam le confirme, ses points comptent maintenant (alerte déjà faite)
        if (deja.relais) { delete deja.relais; deja.quand = s.unlocktime; /* l'heure de Steam fait foi */ if (!premiereFois && d.scores[id] && !d.scores[id].erreur) d.scores[id].points += pointsDe(deja.pct); }
        continue;
      }
      const evt = { quand: s.unlocktime, steamid: id, nom: nomDe(id), avatar: d.profils[id]?.avatar, appid, jeu: jeu || nomJeu, id: s.apiname,
        succes: s.name || s.apiname, pct: pct[s.apiname] ?? null, palier: palierDe(pct[s.apiname]) };
      d.fil.unshift(evt);
      if (premiereFois) continue;
      if (d.scores[id] && !d.scores[id].erreur) d.scores[id].points += pointsDe(evt.pct);
      ajoutes.push(evt);
    }
    alerter(ajoutes);
    depassement(id, pointsAvant);
    // platine : l'ami vient de finir le jeu à 100 % (pas deux fois si son app l'a déjà annoncé)
    if (ajoutes.length && succes.every((s) => s.achieved)) platine(id, appid, jeu || nomJeu, succes.length);
    d.fil = d.fil.sort((x, y) => y.quand - x.quand).slice(0, 40);
    return true;
  }

  // Succès annoncés par l'app d'un ami lui-même : alerte en quelques secondes, sans attendre Steam.
  // Le canal est public : ces succès restent « à confirmer » (aucun point) jusqu'à ce que Steam les montre (voir verifierJeu).
  // 30 succès annoncés par ami et par quart d'heure au plus : personne ne peut noyer ton écran en se faisant passer pour lui
  // (au-delà, la vérification par Steam toutes les 5 minutes prend le relais).
  const annonces = {};
  function relayer(id, nomJeu, liste, fini) {
    if (!d.membres.includes(id) || !liste.length) return;
    const recentes = (annonces[id] || []).filter((t) => Date.now() - t < 15 * 60000);
    liste = liste.filter((u) => !dejaDansFil(id, u.appid, u.id)).slice(0, Math.max(0, 30 - recentes.length));
    annonces[id] = [...recentes, ...liste.map(() => Date.now())];
    const neufs = [];
    for (const u of liste) {
      if (dejaDansFil(id, u.appid, u.id)) continue;
      const evt = { ...u, steamid: id, nom: nomDe(id), avatar: d.profils[id]?.avatar, jeu: nomJeu, palier: palierDe(u.pct), relais: true, recu: Math.floor(Date.now() / 1000) };
      d.fil.unshift(evt); neufs.push(evt);
    }
    if (!neufs.length) return;
    d.fil = d.fil.sort((x, y) => y.quand - x.quand).slice(0, 40);
    journal(`${nomDe(id)} : ${neufs.length} succès annoncé(s) par son app sur ${nomJeu || neufs[0].appid}`);
    sauver(); publier();
    const recents = neufs.filter((e) => Date.now() / 1000 - e.quand < 600); // après une reconnexion : pas d'alerte pour du vieux
    alerter(recents);
    if (fini && recents.length) platine(id, recents[0].appid, nomJeu, fini);
  }

  // Toutes les 5 minutes : les 5 jeux récents de chaque ami.
  // Économie : un jeu dont le temps de jeu n'a pas bougé depuis la dernière vérification n'a pas pu donner de succès,
  // et un ami resté hors ligne depuis notre dernier passage n'a rien pu débloquer : on ne redemande rien à Steam pour eux.
  const tempsVu = {}, dernierPassage = {};
  async function surveiller() {
    for (const id of d.membres) {
      const p = presence[id];
      // succès annoncés par le relais et pas encore confirmés : on demande à Steam, même si l'ami ne joue plus à ce jeu
      const douteux = (e) => e.relais && e.steamid === id && Date.now() / 1000 - (e.recu ?? e.quand) > 1200;
      for (const appid of new Set(d.fil.filter(douteux).map((e) => e.appid))) {
        try { await verifierJeu(id, appid); } catch (e) { if (/400/.test(e.message)) d.fil = d.fil.filter((x) => !(douteux(x) && x.appid === appid)); } // 400 : ce jeu n'a pas de succès, l'annonce était fausse
      }
      // (un ami en mode Invisible paraît hors ligne : il est quand même revérifié toutes les 30 minutes)
      if (dernierPassage[id] && Date.now() - dernierPassage[id] < 30 * 60000 && p && !p.statut && !p.jeu && p.vu && p.vu * 1000 < dernierPassage[id]) continue;
      try {
        const r = await get(`${API}/IPlayerService/GetRecentlyPlayedGames/v1/?key=${cfg.apiKey}&steamid=${id}&count=5`);
        const vus = (tempsVu[id] ||= {});
        for (const g of r.response?.games || []) {
          // le jeu auquel il joue en ce moment est toujours revérifié (Steam ne met pas toujours son temps de jeu à jour pendant la partie)
          if (vus[g.appid] === g.playtime_forever && g.appid !== p?.jeuId) continue;
          // un jeu sans succès (logiciel, démo…) fait répondre 400 à Steam : on passe au jeu suivant au lieu d'abandonner l'ami
          try { await verifierJeu(id, g.appid, g.name); vus[g.appid] = g.playtime_forever; }
          catch (e) { if (/400/.test(e.message)) vus[g.appid] = g.playtime_forever; else journal(`${nomDe(id)} : ${g.name} illisible (${e.message})`); }
        }
        dernierPassage[id] = Date.now();
      } catch (e) { journal(`${nomDe(id)} : vérification impossible (${e.message})`); } // profil privé ou Steam indisponible : on réessaiera
    }
    sauver();
    publier();
  }

  // Chaque minute, en léger : une requête pour savoir qui joue, puis seulement le jeu en cours de ces amis-là.
  let rapideEnCours = false;
  async function surveillerEnJeu() {
    if (rapideEnCours || !d.membres.length) return;
    rapideEnCours = true;
    try {
      const r = await get(`${API}/ISteamUser/GetPlayerSummaries/v2/?key=${cfg.apiKey}&steamids=${d.membres.join(",")}`);
      let change = false;
      const joueurs = r.response?.players || [];
      const p2 = Object.fromEntries(joueurs.map((p) => [p.steamid, { statut: p.personastate || 0, jeu: p.gameextrainfo || null, jeuId: Number(p.gameid) || null, vu: p.lastlogoff || null }]));
      const presenceChangee = JSON.stringify(p2) !== JSON.stringify(presence);
      presence = p2;
      for (const p of joueurs) if (d.profils[p.steamid]) d.profils[p.steamid].avatar = p.avatarmedium || d.profils[p.steamid].avatar; // avatar changé sur Steam
      const enJeu = joueurs.filter((p) => p.gameid);
      // un ami dont l'app est ouverte annonce lui-même ses succès à la seconde : inutile de redemander à Steam chaque minute
      // (la vérification toutes les 5 minutes confirme quand même ses succès et ses points)
      const aVerifier = enJeu.filter((p) => !surApp[p.steamid]?.annonce);
      if (enJeu.length) journal(`en jeu : ${enJeu.map((p) => `${nomDe(p.steamid)} (${p.gameextrainfo || p.gameid})`).join(", ")}`);
      for (const p of aVerifier) {
        try { change = (await verifierJeu(p.steamid, Number(p.gameid), p.gameextrainfo)) || change; }
        catch (e) { if (!/400/.test(e.message)) journal(`${nomDe(p.steamid)} : succès illisibles (${e.message})`); }
      }
      if (change) sauver();
      if (change || presenceChangee) publier();
    } catch {} finally { rapideEnCours = false; }
  }

  // Profil Steam complet (page Profil) : statut en direct, niveau, jeux récents. Chaque partie peut échouer seule (profil privé).
  const cacheComplet = new Map();
  const profilEnCache = (steamid) => cacheComplet.get(steamid)?.v || null;
  async function profilComplet(steamid) {
    const c = cacheComplet.get(steamid);
    if (c && Date.now() - c.t < 120000) return c.v;
    const v = await profilSteam(steamid);
    cacheComplet.set(steamid, { v, t: Date.now() });
    return v;
  }
  async function profilSteam(steamid) {
    const [r, niveau, recents, badges, objets] = await Promise.all([ // tout en même temps : le profil arrive en une seule attente
      get(`${API}/ISteamUser/GetPlayerSummaries/v2/?key=${cfg.apiKey}&steamids=${steamid}`),
      get(`${API}/IPlayerService/GetSteamLevel/v1/?key=${cfg.apiKey}&steamid=${steamid}`).then((x) => x.response?.player_level ?? null).catch(() => null),
      get(`${API}/IPlayerService/GetRecentlyPlayedGames/v1/?key=${cfg.apiKey}&steamid=${steamid}&count=4`).then((x) => x.response?.games || []).catch(() => []),
      get(`${API}/IPlayerService/GetBadges/v1/?key=${cfg.apiKey}&steamid=${steamid}`).then((x) => badgesSteam(x.response)).catch(() => null),
      get(`${API}/IPlayerService/GetProfileItemsEquipped/v1/?steamid=${steamid}`).then((x) => objetsSteam(x.response)).catch(() => null),
    ]);
    const p = r.response?.players?.[0];
    if (!p) throw new Error("Profil Steam introuvable");
    d.profils[steamid] = { ...d.profils[steamid], nom: p.personaname, avatar: p.avatarmedium, avatarGrand: p.avatarfull, prive: p.communityvisibilitystate !== 3 };
    sauver();
    return {
      nom: p.personaname, avatar: p.avatarfull, url: p.profileurl, statut: p.personastate, enJeu: p.gameextrainfo || null, enJeuId: Number(p.gameid) || null,
      cree: p.timecreated || null, vuLe: p.lastlogoff || null, prive: p.communityvisibilitystate !== 3, niveau, badges, objets,
      recents: recents.map((g) => ({ appid: g.appid, nom: g.name, heures2sem: Math.round((g.playtime_2weeks || 0) / 6) / 10, heures: Math.round((g.playtime_forever || 0) / 60) })),
    };
  }

  // Niveau Steam : XP gagnée dans le niveau actuel et XP qu'il reste pour le suivant.
  function badgesSteam(r) {
    if (!r || r.player_xp == null) return null;
    const dansNiveau = r.player_xp - (r.player_xp_needed_current_level || 0), reste = r.player_xp_needed_to_level_up || 0;
    return { nb: (r.badges || []).length, xp: r.player_xp, reste, avance: dansNiveau + reste > 0 ? dansNiveau / (dansNiveau + reste) : 0 };
  }
  // Apparence choisie sur le profil Steam : arrière-plan (image ou vidéo), cadre d'avatar, avatar animé.
  // Les chemins renvoyés par Steam sont relatifs : deux serveurs d'images possibles, le second sert de secours.
  const IMAGES_COMMU = ["https://cdn.akamai.steamstatic.com/steamcommunity/public/images/", "https://shared.fastly.steamstatic.com/community_assets/images/"];
  const urls = (chemin) => (chemin ? IMAGES_COMMU.map((b) => b + chemin) : null);
  function objetsSteam(r) {
    if (!r) return null;
    const f = r.profile_background || {}, c = r.avatar_frame || {}, a = r.animated_avatar || {};
    const o = { fond: urls(f.image_large), video: urls(f.movie_webm_small || f.movie_webm), videoMp4: urls(f.movie_mp4_small || f.movie_mp4),
      nomFond: f.item_title || f.name || null, cadre: urls(c.image_small || c.image_large), avatarAnime: urls(a.image_small || a.image_large) };
    return Object.values(o).some(Boolean) ? o : null;
  }

  let minuteur = null;
  function demarrer() {
    if (minuteur) return;
    profils([cfg.steamId]).then(sauver).catch(() => {}); // ton pseudo et ton avatar pour le classement
    setTimeout(() => d.membres.length && surveiller(), 20000); // laisse l'app démarrer d'abord
    minuteur = setInterval(() => d.membres.length && surveiller(), SURVEILLANCE_MS);
    setInterval(surveillerEnJeu, Number(process.env.PSSN_AMIS_RAPIDE_MS) || 60000);
  }

  return { etat, definirSurApp, relayer, bibliotheques, quiAJeu, liste, profilComplet, profilEnCache, appliquer, basculerTriche, activite, definirMembres, analyser, surveiller, demarrer, publier };
};
