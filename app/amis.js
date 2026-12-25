// Amis Passione : classement, profils, alertes quand un ami débloque un succès rare.
// Tout passe par l'API Web de Steam avec ta clé : pas de serveur. Il faut que les amis aient leurs « Détails des jeux » en public.
// Données gardées dans donnees/amis.json (et donnees/amis/<steamid>.json pour la bibliothèque analysée de chacun).
const fs = require("fs");
const path = require("path");
const { scanner } = require("./classement");
const { pointsDe, palierDe, totaux } = require("./trophees");

const API = process.env.PSSN_API || "https://api.steampowered.com";
const SURVEILLANCE_MS = 5 * 60000;

const RANG_PALIER = { bronze: 0, argent: 1, or: 2, saphir: 3, diamant: 4 };
module.exports = function creerAmis({ cfg, dossier, envoyer, totauxMoi, seuil, jeuEnCours = () => 0 }) {
  const FICHIER = path.join(dossier, "amis.json");
  let d = { membres: [], profils: {}, scores: {}, fil: [], vus: {}, triche: {} }; // triche : jeux d'amis que tu as signalés
  try { d = { ...d, ...JSON.parse(fs.readFileSync(FICHIER, "utf8")) }; } catch {}
  delete d.duels; // fonction retirée
  const sauver = () => fs.writeFileSync(FICHIER, JSON.stringify(d));
  const get = async (url) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); // Steam qui ne répond pas ne doit pas bloquer la surveillance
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
  const etat = () => ({ membres: d.membres, profils: d.profils, scores: d.scores, fil: d.fil, triche: d.triche, presence, surApp, moi: { steamid: cfg.steamId, ...totauxMoi() } });
  const publier = () => envoyer("amis", etat());

  async function profils(ids) {
    for (let i = 0; i < ids.length; i += 100) {
      const r = await get(`${API}/ISteamUser/GetPlayerSummaries/v2/?key=${cfg.apiKey}&steamids=${ids.slice(i, i + 100).join(",")}`);
      for (const p of r.response?.players || []) d.profils[p.steamid] = { nom: p.personaname, avatar: p.avatarmedium, avatarGrand: p.avatarfull, prive: p.communityvisibilitystate !== 3 };
    }
  }

  // Liste de tes amis Steam, pour choisir ceux de Passione.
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

  // Activité de tes amis : le fil en direct + leurs déblocages des 14 derniers jours (bibliothèques déjà analysées).
  function activite() {
    const limite = Date.now() / 1000 - 14 * 86400, vu = new Set(), liste = [];
    // même déblocage vu en direct et dans la bibliothèque : même ami, jeu, seconde et rareté (plusieurs succès à la même seconde restent distincts)
    const ajouter = (e) => { const k = `${e.steamid}:${e.appid}:${e.quand}:${e.pct == null ? e.succes : Math.round(e.pct * 10)}`; if (!vu.has(k)) { vu.add(k); liste.push(e); } };
    d.fil.forEach(ajouter);
    for (const id of d.membres) {
      let jeux; try { jeux = JSON.parse(fs.readFileSync(fichierAmi(id), "utf8")); } catch { continue; }
      for (const g of appliquer(id, jeux)) {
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
    // Un ami qui passe devant toi au classement : petite alerte dans l'overlay (jamais au premier calcul de son score).
    const avant = d.scores[id]?.points, moi = totauxMoi().points;
    if (avant != null && avant <= moi && t.points > moi) envoyer("depasse", { sens: "ami", nom: nomDe(id), avatar: d.profils[id]?.avatar, points: t.points, moi });
    d.scores[id] = { points: t.points, rang: t.rang.nom, niveau: t.rang.niveau, finis: t.finis, rares: t.rares, succes: t.succes, suspects: t.suspects, date: Date.now() };
  };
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
    for (const [k, id] of d.membres.entries()) {
      try {
        const jeux = await scanner(cfg, (n, total) => progres({ nom: nomDe(id), n, total, ami: k + 1, sur: d.membres.length }),
          { steamId: id, fichier: fichierAmi(id), paralleles });
        noter(id, jeux);
      } catch (e) {
        d.scores[id] = { erreur: e.message, date: Date.now() };
      }
      sauver();
      publier();
    }
  }

  const pourcents = new Map();
  async function pourcentsDe(appid) {
    if (!pourcents.has(appid)) {
      const p = await get(`${API}/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${appid}`).catch(() => null);
      pourcents.set(appid, Object.fromEntries((p?.achievementpercentages?.achievements || []).map((x) => [x.name, Number(x.percent)])));
    }
    return pourcents.get(appid);
  }

  async function succesDe(steamid, appid) {
    const a = await get(`${API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${cfg.apiKey}&steamid=${steamid}&appid=${appid}&l=french`);
    return { jeu: a.playerstats?.gameName, succes: a.playerstats?.achievements || [] };
  }

  // Nouveaux succès d'un ami sur un jeu : ajoutés au fil ; alerte dans l'overlay si rare, si vous jouez au même jeu, ou s'il finit le jeu.
  async function verifierJeu(id, appid, nomJeu) {
    const { jeu, succes } = await succesDe(id, appid);
    const vus = (d.vus[id] ||= {});
    const dernier = vus[appid];
    // première fois : on ne relaie que les 2 derniers jours (sans alerte ni points en plus, déjà comptés par l'analyse)
    const depuis = dernier ?? Date.now() / 1000 - 2 * 86400, premiereFois = dernier === undefined;
    const neufs = succes.filter((s) => s.achieved && s.unlocktime > depuis);
    vus[appid] = Math.max(dernier || 0, ...succes.map((s) => s.unlocktime || 0));
    if (!neufs.length) return false;
    journal(`${nomDe(id)} : ${neufs.length} nouveau(x) succès sur ${jeu || nomJeu || appid}${premiereFois ? " (première vérification, 2 derniers jours)" : ""}`);
    const pct = await pourcentsDe(appid);
    const ordinaires = []; // ni rares ni sur ton jeu : regroupés en une seule alerte s'il y en a plusieurs d'un coup
    for (const s of neufs) {
      const evt = { quand: s.unlocktime, steamid: id, nom: nomDe(id), avatar: d.profils[id]?.avatar, appid, jeu: jeu || nomJeu, id: s.apiname,
        succes: s.name || s.apiname, pct: pct[s.apiname] ?? null, palier: palierDe(pct[s.apiname]) };
      if (d.fil.some((x) => x.steamid === id && x.appid === appid && (x.id ? x.id === s.apiname : x.quand === s.unlocktime && x.succes === evt.succes))) continue; // plusieurs succès à la même seconde : chacun compte
      d.fil.unshift(evt);
      if (premiereFois) continue;
      if (d.scores[id] && !d.scores[id].erreur) d.scores[id].points += pointsDe(evt.pct);
      // alerte : succès rare, ou ami sur le même jeu que toi (vous jouez ensemble) ; les autres sont regroupés
      if ((evt.pct != null && evt.pct < seuil()) || appid === jeuEnCours()) envoyer("ami-rare", { ...evt, ensemble: appid === jeuEnCours() });
      else ordinaires.push(evt);
    }
    if (ordinaires.length === 1) envoyer("ami-rare", ordinaires[0]);
    else if (ordinaires.length > 1) envoyer("ami-rare", { ...ordinaires[0], groupe: ordinaires.length, palier: ordinaires.map((e) => e.palier).sort((x, y) => RANG_PALIER[y] - RANG_PALIER[x])[0] });
    // platine : l'ami vient de finir le jeu à 100 %
    if (!premiereFois && succes.length && succes.every((s) => s.achieved) && neufs.length)
      envoyer("ami-rare", { steamid: id, nom: nomDe(id), avatar: d.profils[id]?.avatar, appid, jeu: jeu || nomJeu, platine: true, total: succes.length, palier: "diamant" });
    d.fil = d.fil.sort((x, y) => y.quand - x.quand).slice(0, 40);
    return true;
  }

  // Toutes les 5 minutes : les 5 jeux récents de chaque ami.
  // Économie : un jeu dont le temps de jeu n'a pas bougé depuis la dernière vérification n'a pas pu donner de succès,
  // et un ami resté hors ligne depuis notre dernier passage n'a rien pu débloquer : on ne redemande rien à Steam pour eux.
  const tempsVu = {}, dernierPassage = {};
  async function surveiller() {
    for (const id of d.membres) {
      const p = presence[id];
      if (dernierPassage[id] && p && !p.statut && !p.jeu && p.vu && p.vu * 1000 < dernierPassage[id]) continue;
      try {
        const r = await get(`${API}/IPlayerService/GetRecentlyPlayedGames/v1/?key=${cfg.apiKey}&steamid=${id}&count=5`);
        const vus = (tempsVu[id] ||= {});
        for (const g of r.response?.games || []) {
          if (vus[g.appid] === g.playtime_forever) continue;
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
      if (enJeu.length) journal(`en jeu : ${enJeu.map((p) => `${nomDe(p.steamid)} (${p.gameextrainfo || p.gameid})`).join(", ")}`);
      for (const p of enJeu) {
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
    const r = await get(`${API}/ISteamUser/GetPlayerSummaries/v2/?key=${cfg.apiKey}&steamids=${steamid}`);
    const p = r.response?.players?.[0];
    if (!p) throw new Error("Profil Steam introuvable");
    d.profils[steamid] = { ...d.profils[steamid], nom: p.personaname, avatar: p.avatarmedium, avatarGrand: p.avatarfull, prive: p.communityvisibilitystate !== 3 };
    sauver();
    const [niveau, recents, badges, objets] = await Promise.all([
      get(`${API}/IPlayerService/GetSteamLevel/v1/?key=${cfg.apiKey}&steamid=${steamid}`).then((x) => x.response?.player_level ?? null).catch(() => null),
      get(`${API}/IPlayerService/GetRecentlyPlayedGames/v1/?key=${cfg.apiKey}&steamid=${steamid}&count=4`).then((x) => x.response?.games || []).catch(() => []),
      get(`${API}/IPlayerService/GetBadges/v1/?key=${cfg.apiKey}&steamid=${steamid}`).then((x) => badgesSteam(x.response)).catch(() => null),
      get(`${API}/IPlayerService/GetProfileItemsEquipped/v1/?steamid=${steamid}`).then((x) => objetsSteam(x.response)).catch(() => null),
    ]);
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

  return { etat, definirSurApp, liste, profilComplet, profilEnCache, appliquer, basculerTriche, activite, definirMembres, analyser, surveiller, demarrer, publier };
};
