// PSSN Achievement Tracker (serveur Discord Passione) : détecte le jeu Steam lancé et affiche ses succès en direct.
// F6 grande fenêtre de détails · F9 afficher/masquer l'overlay · F10 révéler/flouter les succès cachés
const { app, BrowserWindow, globalShortcut, screen, ipcMain, shell, nativeImage, Tray, Menu, dialog, Notification, clipboard, ClipboardItem, desktopCapturer } = require("electron");
const { execFile, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const ecrireSur = require("./ecrire");
const { analyser: analyserFiche, ensembles: ensemblesJeu } = require("./fiche");
const { dureeChasse, TOUCHES_BASE, rangPrecis } = require("./ui"); // même texte que dans F6 (« en 12 jours »)
const passione = require("./passione");
const os = require("os");
const { fusion, nouveaux } = require("./fusion");
const { lireSchema, lireJoueur } = require("./steamstats");
const { resumeJeu, analyseTriche, pointsDe, totaux } = require("./trophees");
const creerAmis = require("./amis");
const creerBravos = require("./bravo");
const { scanner } = require("./classement");
const { palette, flouter } = require("./couleurs");
const { imagesJeu } = require("./images");

// Une seule instance : relancer l'app (raccourci, démarrage Windows…) ouvre juste la fenêtre de détails.
if (!app.requestSingleInstanceLock()) app.exit(0);
// Une erreur imprévue ne doit jamais faire apparaître la boîte « JavaScript error » de Windows : on la note et l'app continue.
let JOURNAL_APP = null;
const { nettoyer: nettoyerRapport } = require("./rapports"); // ni clé ni identifiant, même dans le journal du PC
let rapports = null; // rapports d'erreur (rapports.js), prêts dès que les réglages sont lus
function noter(ligne) {
  console.log(ligne);
  rapports?.noter(ligne);
  if (!JOURNAL_APP) return;
  try {
    if (fs.existsSync(JOURNAL_APP) && fs.statSync(JOURNAL_APP).size > 200000) fs.renameSync(JOURNAL_APP, JOURNAL_APP + ".ancien");
    fs.appendFileSync(JOURNAL_APP, `${new Date().toLocaleString("fr-FR")}  ${ligne}\n`);
  } catch {}
}
process.on("uncaughtException", (e) => { noter(`Erreur : ${nettoyerRapport(e?.stack || e, 1500)}`); rapports?.signaler(e, { geree: false }); });
process.on("unhandledRejection", (e) => { noter(`Erreur (promesse) : ${nettoyerRapport(e?.stack || e, 1500)}`); rapports?.signaler(e, { geree: false, ou: "moteur (promesse)" }); });
// Les fenêtres tournent dans un bac à sable, sans Node : elles ne parlent au moteur que par pont.js.
const FENETRE_SURE = { preload: path.join(__dirname, "pont.js"), nodeIntegration: false, contextIsolation: true, sandbox: true };
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required"); // le son de déblocage joue sans clic préalable

// Deux façons de tourner :
//   - version installée (setup .exe) : le code est dans l'installation, la config et les données de chacun dans %APPDATA%\PSSN Achievement Tracker ;
//   - mode dossier (ta version d'origine) : app/ (le code), donnees/ et config.json à côté, comme avant.
const EMBALLEE = app.isPackaged;
const RACINE = path.join(__dirname, "..");
const BASE = EMBALLEE ? app.getPath("userData") : RACINE;
const DONNEES = path.join(BASE, "donnees");
fs.mkdirSync(DONNEES, { recursive: true });
JOURNAL_APP = path.join(DONNEES, "journal.txt");
noter(`Lancement de la version ${app.getVersion()}${EMBALLEE ? "" : " (mode dossier)"}`);
if (!EMBALLEE) rangerAncienDossier();
const CONFIG = path.join(BASE, "config.json");
const cfg = (() => { try { const c = JSON.parse(fs.readFileSync(CONFIG, "utf8").replace(/^\uFEFF/, "")); if (c.apiKey) c.apiKey = String(c.apiKey).trim(); return c; } catch { ecrireSur.mettreDeCote(CONFIG); return {}; } })(); // pas encore de config : l'assistant de premier lancement s'en charge
const API = process.env.PSSN_API || "https://api.steampowered.com"; // remplaçable par une fausse API Steam pour les tests
const compte = () => (/^\d{17}$/.test(cfg.steamId || "") ? String(BigInt(cfg.steamId) - 76561197960265728n) : "0"); // id de compte des fichiers Steam
const pret = () => /^\d{17}$/.test(cfg.steamId || ""); // compte Steam connu : le suivi peut démarrer
const FICHIER_EPINGLES = path.join(DONNEES, "epingles.json");
const FICHIER_BIBLIO = path.join(DONNEES, "bibliotheque.json");
const FICHIER_EXCEPTIONS = path.join(DONNEES, "exceptions.json"); // jeux à compter malgré l'anti-triche
const FICHIER_LAISSES = path.join(DONNEES, "laisses.json"); // jeux que tu ne veux plus voir proposés
// Réglages modifiables dans l'app (enregistrés dans config.json).
const { poserAmbiance, lireStyle, propreXY, propreStyles, ecartsNotif, suivreBase, trouverStyle, propreNotif, entreBornes, categorieNotif, exempleNotif, POSITIONS_NOTIF } = require("./notif");
const CLES_REGLAGES = ["fenetreFixe", "opacite", "position", "seuil", "palette", "son", "taille", "notifs", "manette", "notifCats", "notifPerso", "notifXY", "notifStyles", "notifJeux", "notifDebut", "notifPosition", "notifTaille", "notifVolume", "capture", "traduire", "visibleApp", "alerteTous", "alerteRares", "alerteEnsemble", "alertePlatine", "alerteClassement", "alerteBravo", "alerteObjectif", "ecran", "ecranSecours", "compagnon",
  "discordCent", "discordDiamant", "discordRang", "discordRecap", "animations", "intro", "discordNom", "obs", "nePasDeranger", "rapports", "overlayRares", "overlayReduit"];
// Réglages de départ, et ceux du bouton « Réglages conseillés ». Ce qui touche à ton matériel, ta vie privée, Discord, OBS et le téléphone n'y est pas : le bouton n'y touche jamais.
const CONSEILLES = {
  opacite: 0.7, position: "haut-droite", taille: "normal", overlayRares: false, overlayReduit: false, // lisible même sur un jeu clair
  seuil: 5, palette: "auto", animations: "normal", intro: true, fenetreFixe: true,
  son: true, notifs: "jeu", nePasDeranger: false, notifPosition: "overlay", notifTaille: 100, notifVolume: 100,
  // amis : seulement ce qui compte ; chaque petit trophée de chaque ami, ça finit par faire du bruit
  alerteTous: false, alerteRares: true, alerteEnsemble: true, alertePlatine: true, alerteClassement: true, alerteBravo: true, alerteObjectif: true,
};
const R = {
  opacite: cfg.opacite ?? CONSEILLES.opacite, position: cfg.position ?? CONSEILLES.position, seuil: cfg.seuil ?? CONSEILLES.seuil,
  palette: cfg.palette ?? CONSEILLES.palette, // Auto = couleurs du logo du jeu ; sinon l'id d'un thème (voir THEMES dans ui.js)
  son: cfg.son ?? CONSEILLES.son, taille: cfg.taille ?? CONSEILLES.taille,
  manette: cfg.manette ?? "xbox", // icônes des touches dans les astuces des guides
  notifs: cfg.notifs ?? CONSEILLES.notifs, // overlay : seulement overlay affiché · jeu : en jeu même masqué (F9) · partout : aussi hors jeu
  ecran: cfg.ecran ?? "principal", ecranSecours: cfg.ecranSecours ?? true, compagnon: cfg.compagnon ?? false,
  // chaque type de moment a son style, son son et sa durée (l'ancien réglage « Durée » donne les durées de départ)
  notifCats: propreNotif(cfg.notifCats, { court: 0.6, long: 1.6 }[cfg.dureeNotifs] || 1), notifPosition: Object.hasOwn(POSITIONS_NOTIF, cfg.notifPosition) ? cfg.notifPosition : CONSEILLES.notifPosition,
  notifTaille: entreBornes(cfg.notifTaille, 70, 160, CONSEILLES.notifTaille), notifVolume: entreBornes(cfg.notifVolume, 0, 100, CONSEILLES.notifVolume), notifSons: cfg.notifSons || {}, notifXY: propreXY(cfg.notifXY),
  intro: cfg.intro ?? CONSEILLES.intro, // animation de lancement
  fenetreFixe: cfg.fenetreFixe ?? CONSEILLES.fenetreFixe, // en jeu, F6 reste par-dessus le jeu tant que tu ne la ranges pas toi-même
  notifPerso: cfg.notifPerso ? propreNotif(cfg.notifPerso) : null, notifStyles: propreStyles(cfg.notifStyles), notifJeux: cfg.notifJeux && typeof cfg.notifJeux === "object" ? cfg.notifJeux : {}, notifDebut: cfg.notifDebut === true, // styles enregistrés, style par jeu, « suivi en direct » au lancement
  capture: ["rares", "toutes"].includes(cfg.capture) ? cfg.capture : "non",
  traduire: cfg.traduire ?? true, // descriptions de succès seulement en anglais sur Steam : traduites en français
  visibleApp: cfg.visibleApp ?? true, // tes amis voient que tu as l'app ouverte (présence sur l'app)
  // alertes des amis, une par type
  alerteTous: cfg.alerteTous ?? CONSEILLES.alerteTous, alerteRares: cfg.alerteRares ?? CONSEILLES.alerteRares, alerteEnsemble: cfg.alerteEnsemble ?? CONSEILLES.alerteEnsemble, alertePlatine: cfg.alertePlatine ?? CONSEILLES.alertePlatine, alerteClassement: cfg.alerteClassement ?? CONSEILLES.alerteClassement, alerteBravo: cfg.alerteBravo ?? CONSEILLES.alerteBravo, alerteObjectif: cfg.alerteObjectif ?? CONSEILLES.alerteObjectif,
  // ce que l'app publie sur le salon Discord (si un webhook est collé dans les réglages)
  discordCent: cfg.discordCent ?? true, discordDiamant: cfg.discordDiamant ?? true, discordRang: cfg.discordRang ?? true,
  discordRecap: cfg.discordRecap ?? false, // récap de fin de saison : une seule personne du serveur doit l'activer
  animations: cfg.animations ?? CONSEILLES.animations, // normal · reduit (moins de mouvements)
  discordNom: cfg.discordNom ?? true, // les messages Discord portent ton pseudo et ton avatar Steam
  obs: cfg.obs ?? false, // fenêtre pour le stream : http://localhost:7777/obs dans une source navigateur d'OBS
  overlayRares: cfg.overlayRares ?? CONSEILLES.overlayRares, // section « Rares » de l'overlay : cachée de base, elle prend de la place
  overlayReduit: cfg.overlayReduit ?? CONSEILLES.overlayReduit, // overlay réduit : la progression et un seul objectif
  rapports: cfg.rapports ?? null, // rapports d'erreur à Sentry : null = pas encore demandé (rien ne part), true, false
  nePasDeranger: cfg.nePasDeranger ?? CONSEILLES.nePasDeranger, // plus aucune notification à l'écran (l'écran compagnon et OBS continuent de les recevoir)
};
// Réglages figés par les versions 1.9.0 et avant (changer un réglage les enregistrait tous) : ceux restés à une ancienne valeur de base suivent celle d'aujourd'hui, une seule fois.
if (/^(0|1\.[0-8]|1\.9\.0)(\.|$)/.test(cfg.versionVue || "")) { if (R.opacite === 0.6) R.opacite = CONSEILLES.opacite; R.notifCats = suivreBase(R.notifCats); }
// Seulement ce qui diffère de nos réglages de base (undefined n'est pas écrit dans le fichier).
const reglagesChoisis = () => ({ ...R, ...Object.fromEntries(Object.keys(CONSEILLES).filter((k) => R[k] === CONSEILLES[k]).map((k) => [k, undefined])), notifCats: ecartsNotif(R.notifCats), dureeNotifs: undefined });
// Numéro au hasard, créé quand on accepte les rapports : il permet de retrouver les siens (« mon numéro est ABCD2345 »), rien d'autre.
function numeroRapport() {
  if (!cfg.rapportId) { cfg.rapportId = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join(""); ecrireConfig({ rapportId: cfg.rapportId }); }
  return cfg.rapportId;
}
// En mode dossier (développement, tests), rien ne part, sauf vers le faux serveur des tests.
rapports = require("./rapports")({ dsn: process.env.PSSN_SENTRY || undefined, accord: () => R.rapports === true && (EMBALLEE || !!process.env.PSSN_SENTRY),
  infos: () => ({ version: app.getVersion(), id: numeroRapport(), installee: EMBALLEE, electron: process.versions.electron, windows: os.release() }) });
const discord = require("./discord")({ url: () => cfg.discord, noter: (l) => noter(l), aMonNom: () => R.discordNom });
const moiPourDiscord = () => ({ nom: amis?.etat().profils[cfg.steamId]?.nom, avatar: amis?.etat().profils[cfg.steamId]?.avatarGrand || amis?.etat().profils[cfg.steamId]?.avatar });
const LARGEUR_OVERLAY = 360, HAUTEUR_OVERLAY = 640, MARGE_LUEUR = 24; // MARGE_LUEUR : la même dans overlay.html et notifs.html
let zoneOverlay = null; // place de l'overlay à l'écran, sans la marge de lueur
const SECOURS_API_MS = 60000; // l'API Web ne sert plus que de filet de sécurité
const DUREE_CACHE_MS = 30 * 60000;
// Lancement avec Windows : electron.exe + dossier de l'app ; --demarrage = rester discret dans la zone de notification.
const DEMARRAGE = EMBALLEE ? { path: process.execPath, args: ["--demarrage"] } : { path: process.execPath, args: [RACINE, "--demarrage"] };
const ANCIEN_DEMARRAGE = { path: process.execPath, args: [RACINE] }; // mode dossier, versions 0.6 et avant
const ICONE = path.join(__dirname, "icone.ico");
const relance = process.argv.includes("--relance"); // redémarrage après une mise à jour du code : ne pas rouvrir F6
let pageDemandee = null;
// Tests sans jouer : overlay.bat 2138720 (force un jeu) · demo.bat (simule des déblocages)
const FORCE = Number(process.argv.find((a) => /^\d+$/.test(a)) || 0);
const DEMO = process.argv.includes("demo");

let win, details, tray, dossierSteam, dossierStats, appid = 0, jeu = null, dernierRefresh = 0, occupe = false;
let jeuDevant = false; // le jeu était la fenêtre active (avant qu'on ouvre F6) : sert au « mode jeu » de F6
let masqueFini = false; // jeu déjà à 100 % quand tu le lances : l'overlay ne s'ouvre pas tout seul, F9 l'affiche quand même
let masque = false, premierPlan = true, flashJusqua = 0, powershell = null, appidRegistre = null, exclusif = false;
let epingles = {}, biblio = null, biblioDate = 0, exceptions = new Set(), laisses = new Set(), amis = null;
try { epingles = JSON.parse(fs.readFileSync(FICHIER_EPINGLES, "utf8")) || {}; } catch { ecrireSur.mettreDeCote(FICHIER_EPINGLES); }
try { exceptions = new Set(JSON.parse(fs.readFileSync(FICHIER_EXCEPTIONS, "utf8"))); } catch {}
try { laisses = new Set(JSON.parse(fs.readFileSync(FICHIER_LAISSES, "utf8"))); } catch {}
chargerBiblio();

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Steam a répondu ${r.status}`);
  return r.json();
}

function reg(valeur) {
  return new Promise((res) =>
    execFile("reg", ["query", "HKCU\\Software\\Valve\\Steam", "/v", valeur], { windowsHide: true }, (e, out) => res(out || "")) // sans windowsHide, une console s'ouvrait toutes les 3 s
  );
}

async function jeuLance() {
  if (FORCE) return FORCE;
  if (appidRegistre !== null) return appidRegistre; // lu en continu par premier-plan.ps1, sans lancer de processus
  const m = /0x([0-9a-f]+)/i.exec(await reg("RunningAppID"));
  return m ? parseInt(m[1], 16) : 0;
}

async function statsJoueur(id, steamid = cfg.steamId) {
  try {
    const p = await get(`${API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${cfg.apiKey}&steamid=${steamid}&appid=${id}&l=french`);
    return p.playerstats || {};
  } catch {
    return {}; // le fichier local suffit
  }
}

// La liste des succès d'un jeu change rarement : gardée 30 min en mémoire.
const cacheDefs = new Map();
// Liste des succès d'un jeu : en mémoire 30 min, et sur le disque (donnees/cache) pour que le prochain lancement
// n'attende pas Steam. Une copie de plus d'un jour sert tout de suite et se rafraîchit en fond ; au-delà de 7 jours, on attend Steam.
const DOSSIER_CACHE = path.join(DONNEES, "cache");
async function telechargerDefs(id, langue, k, fichier) {
  const g = await get(`${API}/IPlayerService/GetGameAchievements/v1/?appid=${id}&language=${langue}`);
  const defs = g.response?.achievements || [];
  cacheDefs.set(k, { defs, t: Date.now() });
  if (defs.length) try { fs.mkdirSync(DOSSIER_CACHE, { recursive: true }); ecrireSur(fichier, JSON.stringify(defs)); } catch {}
  return defs;
}
async function defsJeu(id, langue = "french") {
  const k = `${id}:${langue}`, c = cacheDefs.get(k);
  if (c && Date.now() - c.t < DUREE_CACHE_MS) return c.defs;
  const fichier = path.join(DOSSIER_CACHE, `defs-${Number(id)}-${langue.replace(/\W/g, "")}.json`);
  try {
    const age = Date.now() - fs.statSync(fichier).mtimeMs;
    if (age < 7 * 86400000) {
      const defs = JSON.parse(fs.readFileSync(fichier, "utf8"));
      cacheDefs.set(k, { defs, t: Date.now() });
      if (age > 86400000) telechargerDefs(id, langue, k, fichier).catch(() => {});
      return defs;
    }
  } catch {} // pas encore en cache
  return telechargerDefs(id, langue, k, fichier);
}

// aides.json peut désigner un succès par son nom anglais (« en:Elden Lord »), celui des guides de trophées :
// on retrouve son identifiant Steam avec la liste anglaise des succès du jeu.
async function resoudreAides(id, aides) {
  const parNom = Object.keys(aides).filter((k) => k.startsWith("en:"));
  if (!parNom.length) return aides;
  const anglais = await defsJeu(id, "english").catch(() => []);
  const ids = new Map(anglais.map((d) => [d.localized_name.trim().toLowerCase(), d.internal_name]));
  const res = { ...aides };
  for (const k of parNom) {
    const sid = ids.get(k.slice(3).trim().toLowerCase());
    const objet = (v) => (typeof v === "string" ? { texte: v } : v || {});
    if (sid) res[sid] = { ...objet(res[sid]), ...objet(aides[k]) }; // s'ajoute à une astuce déjà écrite pour ce succès
    delete res[k];
  }
  return res;
}

// Astuces et succès ratables : aides.json (vérifiés dans des guides de trophées) + ceux que tu marques toi-même dans l'app.
const FICHIER_RATABLES_PERSO = path.join(DONNEES, "ratables-perso.json");
const lireJson = (f, defaut) => { try { return JSON.parse(fs.readFileSync(f, "utf8")) ?? defaut; } catch { return defaut; } };
function lireAides(id) {
  const aides = { ...(lireJson(EMBALLEE ? path.join(__dirname, "aides.json") : path.join(DONNEES, "aides.json"), {})[id] || {}) };
  for (const s of lireJson(FICHIER_RATABLES_PERSO, {})[id] || []) {
    const a = typeof aides[s] === "string" ? { texte: aides[s] } : aides[s] || {};
    aides[s] = { ...a, ratable: true, perso: !a.ratable };
  }
  return aides;
}

function lireLocal(j) {
  try {
    if (!j.local.length) {
      j.local = lireSchema(path.join(dossierStats, `UserGameStatsSchema_${j.id}.bin`));
      j.infos = Object.fromEntries(j.local.map((s) => [s.id, s]));
    }
    const { debloques, progression } = lireJoueur(j.fJoueur, j.local);
    j.locaux = debloques;
    j.progression = progression;
    j.depart ||= new Map(progression); // valeurs au lancement du jeu, pour le compteur de session
    return true;
  } catch { return false; } // jamais lancé sur ce PC, ou fichier en cours d'écriture
}

// steamid : un ami (succès lus chez Steam seulement, pas de fichiers locaux ni de suivi en direct)
async function charger(id, steamid = cfg.steamId, discret = false) { // discret : ouvert depuis le téléphone, rien ne doit bouger dans F6
  // textes anglais : langue d'origine des succès, la plus sûre pour la fiche 100 % (nombre de parties, étiquettes)
  const [defs, stats, aides, anglais] = await Promise.all([defsJeu(id), statsJoueur(id, steamid), resoudreAides(id, lireAides(id)), defsJeu(id, "english").catch(() => [])]);
  const j = {
    id, nom: stats.gameName || `Jeu ${id}`, images: imagesJeu(dossierSteam, id), defs, joueur: stats.achievements || [],
    local: [], locaux: new Map(), progression: new Map(), depart: null, infos: {}, aides,
    textesEn: Object.fromEntries(anglais.map((d) => [d.internal_name, { nom: d.localized_name, desc: d.localized_desc }])),
    fJoueur: path.join(dossierStats, `UserGameStats_${compte()}_${id}.bin`), de: steamid === cfg.steamId ? null : steamid,
  };
  if (!j.de) lireLocal(j);
  j.aveugle = !j.joueur.length && !j.depart; // ni Steam ni ce PC n'ont dit ce que tu as déjà : voir recalculer()
  j.succes = calculer(j);
  // textes seulement en anglais : traduits en fond, puis la page se met à jour
  traduireManquants(j, () => { if (j === jeu) envoyerJeu(); else if (!discret && details && !details.isDestroyed()) details.webContents.send("jeu-vu", paquet(j)); });
  return j;
}

function calculer(j) {
  const succes = appliquerTraductions(fusion(j.id, j.defs, j.joueur, { locaux: j.locaux, infos: j.infos, aides: j.aides, progression: j.progression, depart: j.depart || undefined }));
  // textes anglais : ceux du fichier local de Steam si l'API n'a pas répondu
  const textes = Object.keys(j.textesEn || {}).length ? j.textesEn : Object.fromEntries(Object.entries(j.infos || {}).map(([k, v]) => [k, { nom: v.nomEn, desc: v.desc }]));
  j.fiche = analyserFiche(succes, textes, j.aides?._parties);
  j.ensembles = ensemblesJeu(succes, j.infos, j.local?.groupes);
  return succes;
}

// ---------- traduction automatique des succès que Steam n'a qu'en anglais ----------
// Service gratuit MyMemory : sans compte ni carte, environ 5 000 caractères par jour et par PC.
// Seules les descriptions sont traduites (les noms de succès sont souvent des jeux de mots) ; chaque texte n'est traduit
// qu'une fois et gardé dans donnees/traductions.json.
const FICHIER_TRAD = path.join(DONNEES, "traductions.json");
const trads = lireJson(FICHIER_TRAD, {});
let quotaTradJusqua = 0; // quota du jour atteint : on réessaie plus tard
async function traduireTexte(texte) {
  const r = await fetch(`https://api.mymemory.translated.net/get?langpair=en%7Cfr&q=${encodeURIComponent(texte.slice(0, 480))}`, { signal: AbortSignal.timeout(15000) });
  const d = r.ok ? await r.json() : null;
  const t = d?.responseData?.translatedText;
  if (r.status === 429 || d?.quotaFinished || /MYMEMORY WARNING|USED ALL AVAILABLE/i.test(t || "")) { quotaTradJusqua = Date.now() + 3 * 3600000; envoyer("reglages", reglagesPublics()); return null; }
  return Number(d?.responseStatus) === 200 && t && t.trim() !== texte.trim() ? t : null;
}
function appliquerTraductions(succes) {
  if (!R.traduire) return succes;
  return succes.map((s) => (s.traduit !== false || !s.desc || !trads[s.desc] ? s : { ...s, descOriginal: s.desc, desc: trads[s.desc], traduction: "auto" }));
}
const tradEnCours = new Set();
async function traduireManquants(j, apres) {
  if (!R.traduire || tradEnCours.has(j.id) || Date.now() < quotaTradJusqua) return;
  const manque = [...new Set(j.succes.filter((s) => s.traduit === false && !s.traduction && s.desc && !trads[s.desc]).map((s) => s.desc))];
  if (!manque.length) return;
  tradEnCours.add(j.id);
  let nouveaux = 0;
  try {
    for (const texte of manque) { // une à une, sans se presser : c'est un service gratuit
      const t = await traduireTexte(texte);
      if (Date.now() < quotaTradJusqua) break;
      if (t) { trads[texte] = t; nouveaux++; }
    }
  } catch (e) { noter(["Traduction impossible pour l'instant :", e.message].join(" ")); }
  tradEnCours.delete(j.id);
  if (!nouveaux) return;
  ecrireSur(FICHIER_TRAD, JSON.stringify(trads));
  j.succes = calculer(j);
  apres();
}

// Ne pas déranger : les notifications n'arrivent plus dans l'overlay (sauf « Tester les notifications ») ;
// F6, l'écran compagnon et la fenêtre OBS les reçoivent toujours.
const NOTIFICATIONS = new Set(["debloque", "ami-rare", "rang", "depasse", "ensemble", "bravo", "objectif", "palier"]);
const silence = () => R.nePasDeranger && Date.now() >= testJusqua;
function envoyer(canal, donnee) {
  if (NOTIFICATIONS.has(canal)) { notifierEcran(canal, donnee); return diffuserCompagnon(canal, { ...donnee, rendu: styleActuel()[categorieNotif(canal, donnee)] }); }
  for (const w of [win, details]) if (w && !w.isDestroyed()) w.webContents.send(canal, donnee);
  if (winNotifs && !winNotifs.isDestroyed()) { if (canal === "reglages") winNotifs.webContents.send("reglages", donnee); if (canal === "jeu") winNotifs.webContents.send("teinte", teinteNotifs()); }
  diffuserCompagnon(canal, donnee);
}

const paquet = (j) => j && {
  appid: j.id, nom: j.nom, succes: j.succes, reglages: { ...R, recu }, touches: { ...touches }, couleurs: j.couleurs || null, images: j.images, epingles: epingles[j.id] || [], fond: j.fond || null,
  ratables: j.aides?._ratables || null, // { aucun, source, note } : résultat de la vérification dans les guides
  fiche: j.fiche || null, // fiche 100 % : parties, étiquettes, difficulté, plan de chasse
  ensembles: j.ensembles || null, // jeu de base et DLC (ensembles Steam), quand il y en a au moins deux
  coop: amis?.quiAJeu(j.id).filter((x) => x.steamid !== j.de) || [], // qui, parmi tes amis, a ce jeu
  de: j.de ? { steamid: j.de, nom: amis?.etat().profils[j.de]?.nom || "Ton ami" } : null, // succès d'un ami (aperçu)
};

// Couleurs du jeu : logo officiel d'abord, puis image d'en-tête ; copies locales de Steam en priorité, CDN sinon.
// Si tout est presque sans couleur (jeu en noir et blanc, lavis d'encre…), palette sobre tirée de l'image d'en-tête.
const cacheCouleurs = new Map();
async function chargerImage(source, largeur) {
  try {
    let img;
    if (source.startsWith("http")) {
      const r = await fetch(source, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) return null;
      img = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer()));
    } else img = nativeImage.createFromPath(source);
    return img.isEmpty() ? null : img.resize({ width: largeur });
  } catch { return null; }
}
// Fond d'ambiance de F6 : l'image du jeu réduite à 160 px et floutée une fois pour toutes.
const cacheFonds = new Map();
async function fondDuJeu(id) {
  if (cacheFonds.has(id)) return cacheFonds.get(id);
  const im = imagesJeu(dossierSteam, id);
  const img = (await chargerImage(im.fichiers.hero || im.hero, 160)) || (await chargerImage(im.fichiers.header || im.header, 160));
  const t = img?.getSize(), url = img ? nativeImage.createFromBitmap(flouter(img.toBitmap(), t.width, t.height), t).toDataURL() : null;
  cacheFonds.set(id, url);
  return url;
}

async function couleursDuJeu(id) {
  if (cacheCouleurs.has(id)) return cacheCouleurs.get(id);
  const im = imagesJeu(dossierSteam, id);
  const sources = [[im.fichiers.logo || im.logo, 160], [im.fichiers.hero || im.hero, 80], [im.fichiers.header || im.header, 80]];
  let res = null, derniere = null;
  for (const [src, largeur] of sources) {
    const img = await chargerImage(src, largeur);
    if (!img) continue;
    if (largeur === 80) derniere ||= img; // image d'en-tête, gardée pour la palette sobre
    if ((res = palette(img.toBitmap()))) break;
  }
  if (!res && derniere) res = palette(derniere.toBitmap(), true);
  cacheCouleurs.set(id, res);
  return res;
}

function envoyerJeu() {
  envoyer("jeu", paquet(jeu));
  // l'icône près de l'horloge dit où tu en es, au survol
  tray?.setToolTip((jeu ? `PSSN Achievement Tracker · ${jeu.nom.slice(0, 60)} : ${jeu.succes.filter((s) => s.fait).length}/${jeu.succes.length}` : "PSSN Achievement Tracker") + (R.nePasDeranger ? " · Ne pas déranger" : ""));
}

const auDemarrage = () => app.getLoginItemSettings(DEMARRAGE).openAtLogin;

// Raccourcis clavier globaux, modifiables dans Réglages (gardés dans config.json sous "raccourcis").
const TOUCHES_DEFAUT = TOUCHES_BASE;
const ACTIONS_TOUCHES = { details: () => basculerDetails(), overlay: () => basculerOverlay(), reveler: () => envoyer("reveler"),
  rares: () => basculerRares(), reduit: () => basculerReduit(), silence: () => basculerSilence(), revoir: () => revoirDerniere() };
// Ces touches ne servent qu'à l'overlay : elles sont prises quand ton jeu est au premier plan, et rendues à Windows dès que tu le quittes.
const TOUCHES_EN_JEU = new Set(["rares", "reduit", "silence", "revoir"]);
const touches = { ...TOUCHES_DEFAUT, ...cfg.raccourcis };
// touche d'origine d'une nouveauté déjà choisie pour autre chose : ton choix gagne
for (const a of Object.keys(TOUCHES_DEFAUT)) if (!(a in (cfg.raccourcis || {})) && Object.entries(touches).some(([b, t]) => b !== a && t && t.toLowerCase() === touches[a].toLowerCase())) touches[a] = "";
const touchesPrises = {}; // action -> true si Windows a refusé la touche (déjà utilisée par un autre programme)
let touchesJeu = false, captureTouche = false;
function lierTouche(action, touche) {
  if (!touche) { touchesPrises[action] = false; return true; }
  try { touchesPrises[action] = !globalShortcut.register(touche, ACTIONS_TOUCHES[action]); }
  catch { touchesPrises[action] = true; } // combinaison que Windows ne connaît pas
  if (touchesPrises[action]) noter(`⚠️ La touche ${touche} est déjà prise par un autre programme.`);
  return !touchesPrises[action];
}
function lierToutes() {
  for (const a of Object.keys(ACTIONS_TOUCHES)) if (touches[a] && (touchesJeu || !TOUCHES_EN_JEU.has(a)) && !globalShortcut.isRegistered(touches[a])) lierTouche(a, touches[a]);
}
function majTouchesJeu(enAvant) {
  if (enAvant === touchesJeu) return;
  touchesJeu = enAvant;
  if (captureTouche) return;
  if (enAvant) lierToutes(); else for (const a of TOUCHES_EN_JEU) if (touches[a]) globalShortcut.unregister(touches[a]);
}
// Pendant qu'on choisit une nouvelle touche, les raccourcis sont suspendus pour que l'app reçoive la touche pressée.
ipcMain.on("capture-touche", (_, active) => {
  captureTouche = active;
  if (active) globalShortcut.unregisterAll(); else lierToutes();
});
// touche : la nouvelle, "" pour ne plus en avoir, null pour revenir à celle d'origine
ipcMain.on("changer-touche", (_, { action, touche }) => {
  captureTouche = false;
  if (!(action in ACTIONS_TOUCHES)) return lierToutes();
  touche ??= TOUCHES_DEFAUT[action];
  if (!touche && action === "details") touche = TOUCHES_DEFAUT.details; // il faut toujours pouvoir ouvrir l'app
  const doublon = touche && Object.entries(touches).find(([a, t]) => a !== action && t && t.toLowerCase() === touche.toLowerCase());
  let erreur = doublon ? "Cette touche sert déjà à une autre action de l'app." : null;
  if (!erreur && touche !== touches[action]) {
    globalShortcut.unregisterAll(); // la capture les a déjà suspendus ; on repart propre
    if (lierTouche(action, touche)) touches[action] = touche;
    else erreur = "Un autre programme utilise déjà cette touche. Essaie une autre combinaison.";
    if (touche && !erreur && TOUCHES_EN_JEU.has(action) && !touchesJeu) globalShortcut.unregister(touche); // elle était libre : on la rend jusqu'au prochain jeu
  }
  lierToutes();
  if (!erreur) { cfg.raccourcis = { ...touches }; ecrireConfig({ raccourcis: cfg.raccourcis }); menuTray(); if (jeu) envoyerJeu(); }
  details?.webContents.send("touche-changee", { action, erreur });
  envoyer("reglages", reglagesPublics());
});

// ---------- Notifications à l'écran et centre de notifications ----------
// Chaque notification est gardée dans l'historique (100 dernières). Celle que tu n'as pas pu voir (bureau, Ne pas déranger, overlay masqué) y est marquée « manquée ».
const FICHIER_NOTIFS = path.join(DONNEES, "notifications.json"), DOSSIER_SONS = path.join(DONNEES, "sons");
let historique = lireJson(FICHIER_NOTIFS, []); historique = (Array.isArray(historique) ? historique : []).filter((n) => n && n.canal !== "bingo"); // Bingo : retiré en 1.6
let winNotifs = null, numeroNotif = Date.now();
const teinteNotifs = () => ({ palette: R.palette || "auto", couleurs: jeu?.couleurs || null });
const dansOverlay = () => R.notifPosition === "overlay" || R.notifPosition === R.position; // même coin : l'une au-dessus de l'autre, jamais superposées
const notifVisible = () => Date.now() < testJusqua || (!silence() && (R.notifs === "partout" || (!!jeu && (premierPlan || !!FORCE) && (R.notifs !== "overlay" || !overlayMasque()))));
const publierCentre = () => { if (details && !details.isDestroyed()) details.webContents.send("centre", historique); };
function sauverCentre() { try { ecrireSur(FICHIER_NOTIFS, JSON.stringify(historique)); } catch (e) { noter(`Historique des notifications non enregistré : ${e.message}`); } publierCentre(); } // fichier verrouillé (antivirus…) : la notification s'affiche quand même
function notifierEcran(canal, n) {
  const visible = notifVisible(), e = { ...n, canal, num: ++numeroNotif };
  if (canal === "debut") return visible && montrerNotif(e); // rien à garder dans l'historique
  if (e.appid && !e.art) e.art = imagesJeu(dossierSteam, e.appid).header;
  const { nomEn, descOriginal, aide, progres, icongray, traduction, ...garde } = e;
  historique.unshift({ ...garde, recu: Date.now(), manquee: !visible }); historique = historique.slice(0, 100); sauverCentre();
  if (visible) montrerNotif(e);
}
function styleActuel() {
  const cle = jeu && R.notifJeux[jeu.id], x = cle && trouverStyle(cle, R.notifStyles);
  return !x ? R.notifCats : cle.startsWith("a:") ? poserAmbiance(R.notifCats, x) : x;
} // le style de ce jeu, sinon celui de tous les jours
// Montre une notification dans l'overlay, ou dans sa propre fenêtre si tu lui as donné une autre place.
function montrerNotif(n) {
  n.rendu ||= styleActuel()[categorieNotif(n.canal, n)];
  if (!n.cachee && !n.groupe && (n.desc || "").length > 95) n.rendu = { ...n.rendu, duree: Math.min(20, n.rendu.duree + 3) }; // longue description : le temps de la lire
  const duree = n.rendu.duree;
  flashJusqua = Math.max(flashJusqua, Date.now()) + duree * 1000 + 1700; // temps de sortie compris
  if (dansOverlay()) { win.webContents.send("notif", n); return majVisibilite(); }
  ouvrirNotifs().then((w) => { placerNotifs(); w.showInactive(); w.setAlwaysOnTop(true, "screen-saver"); w.moveTop(); w.webContents.send("notif", n); });
}
function ouvrirNotifs() {
  if (winNotifs && !winNotifs.isDestroyed()) return winNotifs.prete;
  winNotifs = new BrowserWindow({ transparent: true, frame: false, alwaysOnTop: true, skipTaskbar: true, focusable: false, resizable: false, show: false, hasShadow: false, webPreferences: FENETRE_SURE });
  winNotifs.setAlwaysOnTop(true, "screen-saver"); winNotifs.setIgnoreMouseEvents(true); // les clics passent au jeu
  const w = winNotifs;
  w.webContents.on("did-finish-load", () => { w.hide(); w.webContents.send("teinte", teinteNotifs()); w.webContents.send("reglages", reglagesPublics()); }); // aussi après un plantage : sinon elle oublie que le son est coupé
  w.prete = w.loadFile(path.join(__dirname, "notifs.html")).then(() => w);
  return w.prete;
}
function placerNotifs() {
  if (!winNotifs || winNotifs.isDestroyed()) return;
  const z = ecranOverlay().workArea, t = (R.notifTaille / 100) * facteurEcran(), l = Math.round(448 * t), h = Math.round(246 * t), p = R.notifPosition;
  winNotifs.webContents.send("echelle", t);
  winNotifs.setBounds({ width: l, height: h, x: p === "libre" ? z.x + Math.round((z.width - l) * R.notifXY.x / 100) : p.endsWith("gauche") ? z.x : p.endsWith("droite") ? z.x + z.width - l : z.x + Math.round((z.width - l) / 2), y: p === "libre" ? z.y + Math.round((z.height - h) * R.notifXY.y / 100) : p.startsWith("haut") ? z.y : z.y + z.height - h });
}
ipcMain.on("notifs-finies", (e) => { if (winNotifs && !winNotifs.isDestroyed() && e.sender === winNotifs.webContents) winNotifs.hide(); }); // plus rien à montrer : la fenêtre disparaît, elle ne coûte rien au jeu
ipcMain.on("notif-revoir", (_, num) => { const n = historique.find((x) => x.num === num); if (n) { const { capture, vignette, manquee, recu, ...e } = n; essayerNotif(e); } });
const revoirDerniere = () => { const n = historique[0]; if (n) { const { capture, vignette, manquee, recu, ...e } = n; essayerNotif(e); } };
ipcMain.on("notif-essai", (_, { cat }) => {
  if (!Object.hasOwn(R.notifCats, cat)) return;
  const ami = amis?.etat().profils[amis.etat().membres[0]];
  const n = { ...exempleNotif(cat, jeu && paquet(jeu), ami), rendu: R.notifCats[cat] }; // le style que tu es en train de régler, même si ce jeu a le sien
  essayerNotif(n); compagnon.versTelephones(n.canal, n);
});
function essayerNotif(n) { const d = styleActuel()[categorieNotif(n.canal, n)].duree * 1000 + 2000; testJusqua = Math.max(testJusqua, Date.now() + d); montrerNotif({ ...n, essai: true }); }
ipcMain.on("centre-lire", () => { publierCentre(); });
ipcMain.on("centre-vues", () => { if (!historique.some((x) => x.manquee)) return; for (const x of historique) x.manquee = false; sauverCentre(); });
ipcMain.on("centre-vider", () => { historique = []; sauverCentre(); });
// Ton propre son : copié dans les données de l'app (le fichier d'origine peut disparaître), jamais envoyé nulle part.
const nomSon = (f) => typeof f === "string" && /^[a-z]+-\d+\.(mp3|wav|ogg|m4a|flac)$/.test(f);
ipcMain.handle("son-choisir", async (_, cat) => {
  const pour = cat === "toutes" ? Object.keys(R.notifCats) : Object.hasOwn(R.notifCats, cat) ? [cat] : []; if (!pour.length) return { ok: false };
  const c = await dialog.showOpenDialog(details, { title: "Choisis un ou plusieurs sons (joués au hasard)", properties: ["openFile", "multiSelections"], filters: [{ name: "Sons", extensions: ["mp3", "wav", "ogg", "m4a", "flac"] }] });
  const choisis = c.canceled ? [] : c.filePaths.slice(0, 20); if (!choisis.length) return { ok: false };
  if (choisis.some((f) => !/\.(mp3|wav|ogg|m4a|flac)$/i.test(f))) return { ok: false, erreur: "Choisis des fichiers mp3, wav, ogg, m4a ou flac." };
  const fichiers = {};
  try {
    if (choisis.some((f) => fs.statSync(f).size > 5e6)) return { ok: false, erreur: "Un fichier dépasse 5 Mo. Choisis un son plus court." };
    const contenus = choisis.map((f) => fs.readFileSync(f)); // tout est lu avant de remplacer les anciens
    fs.mkdirSync(DOSSIER_SONS, { recursive: true });
    for (const type of pour) {
      for (const f of fs.readdirSync(DOSSIER_SONS)) if (f.startsWith(type + "-") && nomSon(f)) fs.unlinkSync(path.join(DOSSIER_SONS, f));
      fichiers[type] = contenus.map((x, k) => { const f = `${type}-${k}.${path.extname(choisis[k]).slice(1).toLowerCase()}`; fs.writeFileSync(path.join(DOSSIER_SONS, f), x); return f; });
    }
  } catch (e) { noter(`Son non copié : ${e.message}`); return { ok: false, erreur: "Impossible de lire ce fichier." }; }
  const nom = choisis.length > 1 ? `${choisis.length} sons au hasard` : path.basename(choisis[0]).slice(0, 60);
  R.notifSons = { ...R.notifSons, ...Object.fromEntries(pour.map((t) => [t, { fichiers: fichiers[t], nom }])) };
  R.notifCats = propreNotif({ ...R.notifCats, ...Object.fromEntries(pour.map((t) => [t, { ...R.notifCats[t], son: "fichier" }])) });
  ecrireConfig({ notifSons: R.notifSons, notifCats: ecartsNotif(R.notifCats) }); envoyer("reglages", reglagesPublics());
  return { ok: true };
});
ipcMain.handle("style-coller", () => { const s = lireStyle(clipboard.readText().slice(0, 5000)); if (s) changerReglages(s); return !!s; });
ipcMain.handle("son-notif", (_, cat) => {
  const l = (Array.isArray(R.notifSons[cat]?.fichiers) ? R.notifSons[cat].fichiers : []).filter(nomSon);
  try { return l.length ? new Uint8Array(fs.readFileSync(path.join(DOSSIER_SONS, l[Math.floor(Math.random() * l.length)]))) : null; } catch { return null; }
});
// Photo de l'écran au moment du trophée, notification comprise. Désactivée de base ; gardée sur ce PC, dans tes Images.
const DOSSIER_PHOTOS = process.env.PSSN_IMAGES || path.join(app.getPath("pictures"), "PSSN Achievement Tracker");
const nomFichier = (t) => String(t).replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/, "").trim().slice(0, 70) || "Sans nom";
function photographier(s) {
  if (!s || R.capture === "non" || !jeu || !(premierPlan || FORCE)) return;
  const nomJeu = jeu.nom, id = jeu.id;
  setTimeout(async () => {
    try {
      const ecran = ecranOverlay(), f = ecran.scaleFactor || 1, f6 = details?.isVisible() ? details : null;
      f6?.setContentProtection(true); // F6 restée ouverte en jeu : invisible sur la photo, pas à l'écran
      const sources = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: Math.round(ecran.size.width * f), height: Math.round(ecran.size.height * f) } }).finally(() => f6?.setContentProtection(false));
      const src = sources.find((x) => x.display_id === String(ecran.id)) || sources[0]; if (!src || src.thumbnail.isEmpty()) return;
      const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`;
      const dossier = path.join(DOSSIER_PHOTOS, nomFichier(nomJeu)); await fs.promises.mkdir(dossier, { recursive: true });
      const chemin = path.join(dossier, `${date} ${nomFichier(s.nom)}.jpg`); await fs.promises.writeFile(chemin, src.thumbnail.toJPEG(90));
      const n = historique.find((x) => x.id === s.id && x.appid === id && x.canal === "debloque"); if (n) { n.capture = chemin; n.vignette = "data:image/jpeg;base64," + src.thumbnail.resize({ width: 240 }).toJPEG(60).toString("base64"); sauverCentre(); }
    } catch (e) { noter(`Photo impossible : ${e.message}`); }
  }, 1600); // la notification est arrivée et bien en place
}
ipcMain.on("photo-ouvrir", (_, num) => { const n = historique.find((x) => x.num === num); if (n?.capture && fs.existsSync(n.capture)) shell.showItemInFolder(n.capture); });
ipcMain.on("photos-dossier", () => { try { fs.mkdirSync(DOSSIER_PHOTOS, { recursive: true }); } catch {} shell.openPath(DOSSIER_PHOTOS); });

// Petit mot dans l'overlay quand une touche ne change rien de visible (overlay masqué, aucun succès rare…) ou coupe les notifications.
function dire(texte, ic) {
  noteJusqua = Date.now() + 2600;
  win.webContents.send("note", { texte, ic });
  majVisibilite();
}
function basculerRares() {
  changerReglages({ overlayRares: !R.overlayRares });
  const n = jeu ? jeu.succes.filter((s) => !s.fait && s.pct != null && s.pct < R.seuil).length : 0;
  if (overlayMasque()) dire(`Succès rares ${R.overlayRares ? "affichés" : "cachés"}, mais l'overlay est masqué${touches.overlay ? ` (${touches.overlay})` : ""}`, "etoile");
  else if (!n) dire("Plus aucun succès rare à débloquer dans ce jeu", "etoile");
  else if (R.overlayReduit) dire(`Succès rares ${R.overlayRares ? "affichés" : "cachés"} quand l'overlay n'est pas réduit`, "etoile");
}
function basculerReduit() {
  changerReglages({ overlayReduit: !R.overlayReduit });
  if (overlayMasque()) dire(`Overlay ${R.overlayReduit ? "réduit" : "complet"}, mais masqué${touches.overlay ? ` (${touches.overlay})` : ""}`, "ecran");
}
function basculerSilence() {
  changerReglages({ nePasDeranger: !R.nePasDeranger });
  dire(R.nePasDeranger ? "Notifications coupées" : "Notifications réactivées", "cloche");
}

const NOUVEAUTES = lireJson(path.join(__dirname, "nouveautes.json"), {});
let nouvelleVersion = cfg.nouveautesAVoir || null; // nouveautés pas encore vues : le bandeau reste jusqu'à ce qu'on le ferme
ipcMain.on("nouveautes-vues", () => { nouvelleVersion = null; ecrireConfig({ nouveautesAVoir: null }); });
function reglagesPublics() {
  return {
    ...R, recu, nouveautes: NOUVEAUTES[app.getVersion()] || [], nouvelleVersion, majEtat, majPossible: EMBALLEE,
    pret: pret(), tradPause: Date.now() < quotaTradJusqua, discordOk: discord.valide(cfg.discord), dossierDonnees: BASE, version: app.getVersion(), majPrete, touches: { ...touches }, touchesPrises: { ...touchesPrises }, auDemarrage: auDemarrage(), cleOk: !!cfg.apiKey && !cfg.apiKey.includes("COLLE"), steamId: cfg.steamId, dossierStats,
    ecrans: screen.getAllDisplays().length, exclusif, telephone: telephonePublic(),
    rapportId: cfg.rapportId || null,
    adresseObs: R.obs ? `http://localhost:${creerCompagnon.PORT_OBS}/obs` : null,
  };
}

// Bibliothèque analysée, gardée en mémoire et mise à jour en direct quand tu débloques un succès.
function chargerBiblio() {
  try { biblio = JSON.parse(fs.readFileSync(FICHIER_BIBLIO, "utf8")); biblioDate = fs.statSync(FICHIER_BIBLIO).mtimeMs; } catch { biblio = null; }
  if (!Array.isArray(biblio)) biblio = null;
}

let attenteBiblio;
let versionBiblio = 0; // change à chaque modification de ta bibliothèque (classements à recalculer)
function sauverBiblio() {
  versionBiblio++;
  clearTimeout(attenteBiblio);
  attenteBiblio = setTimeout(() => ecrireSur(FICHIER_BIBLIO, JSON.stringify(biblio, (k, v) => (k === "images" ? undefined : v))), 2000);
}

function lireBiblio() {
  if (!biblio) return null;
  for (const g of biblio) if (!g.images) { const im = imagesJeu(dossierSteam, g.appid); g.images = { capsule: im.capsule, header: im.header }; }
  return { jeux: biblio, date: biblioDate, exceptions: [...exceptions], laisses: [...laisses] };
}

const totauxMoi = () => totaux(biblio || []);

// Le jeu en cours vient de changer : on met à jour sa ligne de la bibliothèque (points, trophées, dates) et on annonce un nouveau rang.
function majBiblioJeu(j) {
  if (!biblio) return; // pas encore analysée : partir de zéro annoncerait un faux nouveau rang. L'analyse comptera ce succès
  const avant = totauxMoi().rang, ptsAvant = totauxMoi().points;
  let g = biblio.find((x) => x.appid === j.id);
  if (!g) biblio.push((g = { appid: j.id, nom: j.nom, heures: 0 }));
  const faits = j.succes.filter((s) => s.fait).length;
  Object.assign(g, {
    nom: j.nom, total: j.succes.length, faits, restants: j.succes.length - faits,
    pct: j.succes.length ? Math.floor((faits / j.succes.length) * 1000) / 10 : 0,
    raresRestants: j.succes.filter((s) => !s.fait && s.pct != null && s.pct < 5).length,
    raresFaits: j.succes.filter((s) => s.fait && s.pct != null && s.pct < 5).length,
    ...resumeJeu(j.succes, exceptions.has(j.id), g.minutes != null ? g.minutes / 60 : g.heures || 0),
  });
  delete g.images;
  sauverBiblio();
  envoyer("biblio", lireBiblio());
  amis?.publier();
  const apres = totauxMoi().rang, ptsApres = totauxMoi().points;
  const pal = rangPrecis(ptsApres);
  if (apres.niveau === avant.niveau && pal.complet !== rangPrecis(ptsAvant).complet && ptsApres > ptsAvant) envoyer("palier", { nom: pal.complet, niveau: pal.niveau, prochain: pal.prochain });
  if (apres.niveau > avant.niveau) { envoyer("rang", apres); if (R.discordRang) discord.rang(moiPourDiscord(), apres); }
  majPassione();
  // Tu passes devant un ami au classement.
  const e = amis?.etat();
  for (const id of e?.membres || []) {
    const s = e.scores[id];
    if (R.alerteClassement && s?.points != null && ptsAvant <= s.points && ptsApres > s.points) envoyer("depasse", { sens: "moi", nom: e.profils[id]?.nom || "un ami", avatar: e.profils[id]?.avatar, points: s.points, moi: ptsApres });
  }
}

// ---------- classements du mois et de la semaine, séries ----------
// Calculé à partir de ta bibliothèque et de celles de tes amis (aucun serveur) ; renvoyé à F6 quand ça change.
const FICHIER_PASSIONE = path.join(DONNEES, "passione.json");
const memoPassione = lireJson(FICHIER_PASSIONE, { saisonPostee: null });
let dernierPassione = "", attentePassione = null;
let clePassione = "";
function etatPassione() {
  if (!biblio || !amis) return null;
  const e = amis.etat(), p = e.profils[cfg.steamId] || {};
  const autres = amis.bibliotheques();
  // rien n'a changé (bibliothèques, membres, noms, jour) : pas de nouveau calcul
  const cle = JSON.stringify([versionBiblio, biblioDate, biblio.length, autres.map((m) => [m.id, m.nom, m.avatar, m.version]), p.nom, p.avatar, new Date().toDateString(), new Date().getHours()]); // les 7 derniers jours avancent d'heure en heure
  if (cle === clePassione && dernierPassione) return JSON.parse(dernierPassione);
  clePassione = cle;
  const membres = [{ id: cfg.steamId, nom: p.nom || "Toi", avatar: p.avatar, jeux: biblio }, ...autres.map((m) => ({ ...m }))];
  const saison = { ...passione.saisons(membres), relue: moisEnCours(relueLe) };
  const series = Object.fromEntries(membres.map((m) => [m.id, { ...passione.serie(m), ...passione.serieSemaines(m) }]));
  return { saison, series, objectif: passione.objectif(membres), semaine: passione.semaine(membres), jeuMois: passione.jeuDuMois(membres, saison.cle), annees: Object.fromEntries([0, 1].map((k) => new Date().getFullYear() - k).map((a) => [a, passione.titresAnnee(membres, a)])), moi: cfg.steamId };
}
let relueLe = 0; // dernière relecture complète, la tienne et celles de tes amis
const moisEnCours = (t) => t > 0 && passione.cleMois(new Date(t)) === passione.cleMois(new Date());
// throttle : au plus une fois toutes les 5 s (plusieurs succès d'affilée, plusieurs amis analysés)
function majPassione() {
  clearTimeout(attentePassione);
  attentePassione = setTimeout(() => {
    let v;
    try { v = etatPassione(); } catch (e) { noter(`Classements : calcul impossible (${e.message})`); rapports.signaler(e, { ou: "passione" }); return; }
    if (!v) return;
    evenementsPassione(v);
    const t = JSON.stringify(v);
    if (t !== dernierPassione) { dernierPassione = t; envoyer("passione", v); }
  }, 5000);
}
// Podium du mois sur Discord.
function evenementsPassione(v) {
  let change = false;
  // récap de la saison passée : le 1er du mois à partir de midi, et jamais avant d'avoir relu les bibliothèques ce mois-ci (sinon il serait faux)
  const passee = v.saison.passees[0], hier = passione.cleMois(new Date(Date.now() - 86400000 * new Date().getDate()));
  if (R.discordRecap && (v.saison.relue || new Date().getDate() >= 4) && // toujours en jeu, ou Steam en panne : au 4 du mois, on publie ce qu'on sait
     passee?.cle === hier && memoPassione.saisonPostee !== hier && (new Date().getDate() > 1 || new Date().getHours() >= 12)) {
    if (discord.saison(passee)) { memoPassione.saisonPostee = hier; change = true; }
  }
  // objectif du groupe rempli : fêté une fois par semaine, même si c'est un ami qui a mis les derniers points. Jamais avant d'avoir relu tout le monde : avec des bibliothèques manquantes, le but serait trop bas
  const o = v.objectif;
  if (o?.atteint && v.saison.relue && memoPassione.objectifFete !== o.debut) { memoPassione.objectifFete = o.debut; change = true; if (R.alerteObjectif) envoyer("objectif", { total: o.total, cible: o.cible, joueurs: o.parts.length, suite: o.suite }); }
  if (change) try { ecrireSur(FICHIER_PASSIONE, JSON.stringify(memoPassione)); } catch {}
}

// Écran de l'overlay : celui choisi dans les Réglages ; pendant un jeu en plein écran exclusif, le 2e écran s'il y en a un
// (rien ne peut s'afficher par-dessus un plein écran exclusif).
function ecranOverlay() {
  const principal = screen.getPrimaryDisplay();
  const autre = screen.getAllDisplays().find((d) => d.id !== principal.id);
  if (!autre) return principal;
  if (R.ecran === "secondaire" || (exclusif && R.ecranSecours)) return autre;
  return principal;
}

// Écran 2K, 4K ou très grand : l'overlay et les notifications grandissent avec lui, sans prendre autant de place en proportion.
// On part de la hauteur vue par Windows (mise à l'échelle comprise) : 1080 donne 1, 1440 donne 1,21, 2160 donne 1,57.
const facteurEcran = () => Math.max(1, Math.round((ecranOverlay().size.height / 1080) ** 0.65 * 100) / 100);
function placerOverlay() {
  const z = ecranOverlay().workArea;
  const [v, h] = R.position.split("-");
  // la fenêtre grandit avec la taille choisie : le contenu zoomé garde la même place (elle laisse passer les clics)
  const f = ({ compact: 0.85, normal: 1, grand: 1.18 }[R.taille] || 1) * facteurEcran(), l = Math.round(LARGEUR_OVERLAY * f), H = Math.min(Math.round(HAUTEUR_OVERLAY * f), z.height - 20);
  zoneOverlay = {
    x: h === "gauche" ? z.x + 10 : z.x + z.width - l - 10,
    y: v === "haut" ? z.y + 10 : z.y + z.height - H - 10,
    width: l, height: H,
  };
  // la fenêtre déborde de cette zone (jusqu'au bord de l'écran, et de 24 px de l'autre côté) : la lueur des notifications n'est jamais coupée net
  const o = zoneOverlay, m = Math.round(MARGE_LUEUR * f), g = h === "gauche" ? 10 : m, d = h === "gauche" ? m : 10, ha = v === "haut" ? 10 : m, b = v === "haut" ? m : 10;
  win.setBounds({ x: o.x - g, y: o.y - ha, width: o.width + g + d, height: o.height + ha + b });
  win.webContents.send("echelle", f);
}

// L'overlay se montre seulement si : un jeu tourne, il est au premier plan, et F9 ne l'a pas masqué
// (sauf quelques secondes après un déblocage).
let manquees = { toi: 0, amis: 0 }; // succès tombés pendant que tu étais sur une autre fenêtre
let seulToast = null, minuteurFlash = null, testJusqua = 0, noteJusqua = 0;
let envoyerAmis = () => {}; // alertes des amis vers l'overlay (prêt une fois les fenêtres créées)
function majVisibilite() {
  const enAvant = jeu && (premierPlan || FORCE), fin = Math.max(dansOverlay() ? flashJusqua : 0, noteJusqua);
  majTouchesJeu(!!enAvant);
  const hud = enAvant && !overlayMasque();
  const toast = Date.now() < noteJusqua || (dansOverlay() && Date.now() < flashJusqua && notifVisible());
  if (Date.now() < fin) { clearTimeout(minuteurFlash); minuteurFlash = setTimeout(majVisibilite, fin - Date.now() + 60); }
  if (winNotifs?.isDestroyed?.() === false && winNotifs.isVisible() && !notifVisible()) { winNotifs.webContents.send("notifs-vider"); winNotifs.hide(); } // tu quittes le jeu : elle ne reste pas sur le bureau
  if (hud && manquees.toi + manquees.amis) { // de retour dans le jeu : ce qui est tombé pendant que tu étais ailleurs
    const { toi, amis: chezEux } = manquees; manquees = { toi: 0, amis: 0 };
    const n = (x) => `${x} succès`;
    if (!silence()) setTimeout(() => !absent() && dire(`Pendant ton absence : ${[toi && `${n(toi)} pour toi`, chezEux && `${n(chezEux)} chez tes amis`].filter(Boolean).join(", ")}`, "cloche"), 500);
  }
  montrerOverlay(hud, toast);
}
// La fenêtre est montrée avant que l'overlay arrive, et cachée seulement une fois qu'il est reparti (voir #hud dans overlay.html).
let minuteurCacher = null;
function montrerOverlay(hud, toast = false) {
  if (hud || toast) {
    clearTimeout(minuteurCacher); minuteurCacher = null;
    if (!win.isVisible()) win.showInactive();
    win.setAlwaysOnTop(true, "screen-saver");
    win.moveTop(); // certains jeux plein écran repassent devant : on reprend la première place
  } else if (win.isVisible()) minuteurCacher ??= setTimeout(() => { minuteurCacher = null; win.hide(); }, 220);
  // overlay masqué (F9) ou hors jeu : la liste s'efface, seule une notification peut rester
  if (seulToast !== !hud) { seulToast = !hud; win.webContents.send("seul-toast", seulToast); }
}

const absent = () => !!jeu && !premierPlan && !FORCE && R.notifs !== "partout"; // un jeu tourne, mais tu es sur une autre fenêtre : la notification ne s'affiche pas

const overlayMasque = () => masque || masqueFini;
function basculerOverlay() {
  masque = !overlayMasque(); masqueFini = false;
  flashJusqua = 0;
  diffuserCompagnon("reglages");
  majVisibilite();
  menuTray();
}

// Temps entre le premier et le dernier succès d'un jeu (ou d'un ensemble), en secondes ; null si inconnu.
function chronoChasse(liste) {
  const q = liste.map((s) => s.quand).filter((x) => x > 0);
  return q.length > 1 ? Math.max(...q) - Math.min(...q) : null;
}

function recalculer() {
  const finisAvant = new Set((jeu.ensembles || []).filter((e) => e.faits === e.total).map((e) => e.id));
  const apres = calculer(jeu);
  // Steam en panne au lancement, puis revenu : tes vieux succès apparaissent d'un coup, ils ne sont pas nouveaux
  const neufs = nouveaux(jeu.succes, apres).filter((s) => !jeu.aveugle || !(Date.now() / 1000 - s.quand >= 600));
  if (jeu.joueur.length || jeu.depart) jeu.aveugle = false;
  jeu.succes = apres;
  if (neufs.length) { // un succès épinglé qu'on vient d'avoir n'a plus besoin d'être épinglé
    const restants = (epingles[jeu.id] || []).filter((id) => !neufs.some((s) => s.id === id));
    if (restants.length !== (epingles[jeu.id] || []).length) sauverEpingles(jeu.id, restants);
  }
  envoyerJeu();
  if (!neufs.length) return;
  const total = jeu.succes.length, faits = jeu.succes.filter((x) => x.fait).length;
  const dits = neufs.map((s, k) => { const f = faits - (neufs.length - 1 - k); return { ...s, appid: jeu.id, jeu: jeu.nom, total, faits: f, fini: f === total }; });
  for (const s of dits) envoyer("debloque", s);
  photographier(dits.filter((s) => R.capture === "toutes" || categorieNotif("debloque", s) !== "ordinaire").sort((a, b) => (a.pct ?? 100) - (b.pct ?? 100))[0]); // plusieurs d'un coup : une seule photo, pour le plus rare
  if (absent()) manquees.toi += neufs.length;
  annoncerSucces(jeu, neufs); // tes amis avec l'app sont prévenus en quelques secondes, sans attendre Steam
  // Discord : trophées diamant et 100 % (seulement en direct, jamais pour un vieux succès retrouvé)
  if (R.discordDiamant) for (const s of neufs.filter((x) => x.palier === "diamant" && Date.now() / 1000 - (x.quand || 0) < 3600)) discord.diamant(moiPourDiscord(), jeu, s);
  const toutFini = jeu.succes.every((x) => x.fait);
  if (R.discordCent && toutFini) discord.cent(moiPourDiscord(), jeu, jeu.succes.length, Math.round((biblio?.find((g) => g.appid === jeu.id)?.minutes || 0) / 60), dureeChasse(chronoChasse(jeu.succes)));
  // jeu de base ou DLC terminé (le jeu entier, lui, a déjà sa notification 100 %)
  const ensFinis = toutFini ? [] : (jeu.ensembles || []).filter((x) => x.faits === x.total && !finisAvant.has(x.id) && neufs.some((n) => x.ids.includes(n.id)));
  for (const e of ensFinis) {
    const ids = new Set(e.ids), chrono = dureeChasse(chronoChasse(jeu.succes.filter((x) => ids.has(x.id))));
    envoyer("ensemble", { nom: e.nom, jeu: jeu.nom, appid: jeu.id, total: e.total, chrono });
    if (R.discordCent) discord.ensemble(moiPourDiscord(), jeu, e, chrono);
  }
  majBiblioJeu(jeu);
  majVisibilite();
}

function sauverEpingles(id, liste) {
  epingles[id] = liste;
  ecrireSur(FICHIER_EPINGLES, JSON.stringify(epingles, null, 2));
  envoyer("epingles", { appid: id, liste });
}

// Steam réécrit son fichier de stats à la seconde où un succès tombe : on surveille le dossier (évènement, pas de sondage).
function surveillerStats() {
  let attente;
  const lire = (essai) => {
    if (!jeu) return;
    if (lireLocal(jeu)) return recalculer();
    if (essai < 4) setTimeout(() => lire(essai + 1), 400); // fichier en cours d'écriture
  };
  try {
    fs.watch(dossierStats, (_, nom) => {
      if (!jeu || nom !== path.basename(jeu.fJoueur)) return;
      clearTimeout(attente);
      attente = setTimeout(() => lire(0), 250);
    });
  } catch {
    noter("⚠️ Dossier des stats Steam introuvable : les déblocages passeront par l'API Web (jusqu'à 1 min de retard).");
  }
}

// Un seul processus PowerShell, lancé une fois : il donne la fenêtre au premier plan et le jeu Steam en cours.
// Remplace l'ancien `reg query` lancé toutes les 3 secondes.
let relancesPs = 0, debutPs = 0;
function surveillerPremierPlan() {
  if (process.platform !== "win32") return;
  debutPs = Date.now();
  const ps = (powershell = spawn("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(__dirname, "premier-plan.ps1").replace("app.asar", "app.asar.unpacked"), "-App", String(process.pid)], { windowsHide: true }));
  let reste = "";
  ps.stdout.on("data", (d) => {
    const lignes = (reste + d).split(/\r?\n/);
    reste = lignes.pop();
    const derniere = lignes.filter(Boolean).at(-1);
    if (!derniere) return;
    const [pid, chemin, idJeu, etatAffichage] = derniere.split("|");
    const etaitExclusif = exclusif;
    exclusif = Number(etatAffichage) === 3; // QUNS_RUNNING_D3D_FULL_SCREEN
    if (exclusif !== etaitExclusif) {
      noter(exclusif ? "🖥️ Jeu en plein écran exclusif détecté" : "🖥️ Fin du plein écran exclusif");
      placerOverlay();
      envoyer("reglages", reglagesPublics());
    }
    // Nos fenêtres, un exe de jeu Steam, ou un exe illisible (dans le doute on laisse visible).
    // Entre deux fenêtres, Windows n'en a parfois aucune devant (pid 0), et nos propres fenêtres ne disent pas où tu es : dans les deux cas rien ne change.
    // Sinon l'overlay clignotait pendant un Alt+Tab et restait affiché sur le bureau quand tu ouvrais l'app hors du jeu.
    // exe illisible = souvent un jeu protégé par un anti-triche ; nos propres fenêtres ne changent rien
    if (Number(pid) && Number(pid) !== process.pid) premierPlan = jeuDevant = !chemin || /\\steamapps\\common\\/i.test(chemin);
    const revenu = enJeu() !== modeJeuF6; if (revenu) modeFenetre(); // jeu quitté des yeux ou retrouvé : F6 redevient une fenêtre normale, puis repasse devant
    const avant = appidRegistre;
    appidRegistre = Number(idJeu) || 0;
    if (avant !== null && avant !== appidRegistre) tick(); // jeu lancé ou quitté : réaction immédiate
    majVisibilite();
    if (revenu && details?.isVisible()) eviterOverlay(); // le jeu vient de passer devant : F6 restée ouverte ne couvre pas l'overlay
  });
  ps.on("error", () => {}); // PowerShell indisponible : on retombe sur reg query
  ps.on("exit", (code) => {
    appidRegistre = null; premierPlan = true; // plus personne pour dire où tu es : dans le doute, on montre
    if (quitte) return;
    // arrêté (antivirus, mise en veille…) : relancé, de moins en moins souvent s'il s'arrête en boucle ; reg query fait le relais en attendant
    relancesPs = Date.now() - debutPs > 60000 ? 0 : relancesPs + 1;
    noter(`Surveillance du jeu arrêtée (code ${code}), relance${relancesPs ? ` n° ${relancesPs}` : ""}`);
    if (relancesPs < 6) setTimeout(surveillerPremierPlan, 2000 * 2 ** relancesPs);
  });
}

// Rechargement automatique quand les fichiers de l'app changent : plus besoin de relancer l'app.
// Affichage (html, css, ui.js) : les fenêtres se rechargent. Moteur (.js) : l'app redémarre seule. aides.json : astuces relues.
function surveillerFichiers() {
  try {
    fs.watch(DONNEES, async (_, nom) => { if (["aides.json", "ratables-perso.json"].includes(nom) && jeu) { jeu.aides = await resoudreAides(jeu.id, lireAides(jeu.id)); recalculer(); } });
  } catch {}
  const MOTEUR = /^(main|fusion|steamstats|classement|couleurs|images|trophees|amis|ecrire|fiche|passione|discord|rapports|compagnon|bravo)\.js$|^premier-plan\.ps1$/;
  const VUES = /\.(html|css)$|^(ui|overlay|pont|notifs?|f6-[\w-]+)\.js$/; // fenêtre F6 : details.html, details.css et les f6-*.js
  let attente;
  fs.watch(__dirname, (_, nom) => {
    if (!nom) return;
    clearTimeout(attente);
    attente = setTimeout(() => {
      if (MOTEUR.test(nom)) {
        noter(`🔄 ${nom} modifié : redémarrage de l'app…`);
        quitter(true);
      } else if (VUES.test(nom)) {
        noter(`🔄 ${nom} modifié : rechargement de l'affichage`);
        for (const w of [win, details]) if (w && !w.isDestroyed()) w.webContents.reloadIgnoringCache();
      }
    }, 400); // les éditeurs écrivent souvent un fichier en plusieurs fois
  });
}

// ---------- Téléphone, tablette et fenêtre OBS (serveurs : compagnon.js) ----------
const creerCompagnon = require("./compagnon");
const avecImages = (id) => Object.fromEntries(["logo", "hero", "capsule", "header"].map((k) => [k, `/img/${id}/${k}`]));
const paquetWeb = (j) => j && { ...paquet(j), images: avecImages(j.id) };
// Ce que le téléphone reçoit : seulement ce qu'il affiche. Ni ta clé, ni tes dossiers, ni toute la bibliothèque.
const jeuTelephone = (j) => { if (!j) return null; const { reglages, touches, coop, de, ...p } = paquetWeb(j); return { ...p, coop: coop.filter((x) => !x.suspect).slice(0, 8).map(({ steamid, nom, avatar, faits, total, enJeu }) => ({ steamid, nom, avatar, faits, total, enJeu })) }; };
const reglagesTelephone = () => ({ palette: R.palette, seuil: R.seuil, animations: R.animations, manette: R.manette, silence: R.nePasDeranger, rares: R.overlayRares, reduit: R.overlayReduit, overlay: !overlayMasque(), version: app.getVersion() });
function amisTelephone() {
  const e = amis?.etat(); if (!e) return null;
  const t = totauxMoi(), un = (id, moi) => { const p = e.presence[id], a = e.surApp[id], sc = moi ? { points: t.points, niveau: t.rang.niveau, rang: t.rang.nom } : e.scores[id] || {};
    return { id, moi, nom: e.profils[id]?.nom || (moi ? "Toi" : "Un ami"), avatar: e.profils[id]?.avatar || null, jeu: moi ? jeu?.nom || null : p?.jeu || null, jeuId: moi ? jeu?.id || null : p?.jeuId || null, enLigne: moi || p?.statut > 0 || !!a, app: !moi && !!a, points: sc.points ?? null, niveau: sc.niveau ?? null, rang: sc.rang ?? null }; };
  return { membres: [un(cfg.steamId, true), ...e.membres.map((id) => un(id, false))], fil: e.fil.slice(0, 20).map(({ id, nom, avatar, succes, jeu: j, appid: a, icone, palier, pct, quand }) => { const s = cacheDefs.get(`${a}:french`)?.defs.find((x) => x.internal_name === id); // description : seulement si la liste du jeu est déjà là, le téléphone ne fait rien demander à Steam
    return { nom, avatar, succes, jeu: j, appid: a, icone: icone || (s?.icon ? `${ICONES_SUCCES}${a}/${s.icon}` : null), palier, pct, quand, ...(s?.hidden ? { cachee: true } : { desc: (R.traduire && trads[s?.localized_desc]) || s?.localized_desc || "" }) }; }) };
}
function moiTelephone() {
  const t = totauxMoi(), v = dernierPassione ? JSON.parse(dernierPassione) : null, moi = cfg.steamId, dernier = (g) => Math.max(0, ...(g.deblocages || []).map((d) => d[0]));
  const resume = (g) => ({ appid: g.appid, nom: g.nom, pct: g.pct, restants: g.restants, quand: dernier(g) }), l = (biblio || []).filter((g) => !g.suspect && g.faits && g.restants && !laisses.has(g.appid));
  const reprendre = [...l].sort((a, b) => dernier(b) - dernier(a)).slice(0, 6), pris = new Set(reprendre.map((g) => g.appid));
  const classe = v?.saison?.classement || [];
  return { points: t.points, rang: t.rang, finis: t.finis, succes: t.succes, paliers: t.paliers, serie: v?.series?.[moi] || null, objectif: v?.objectif ? { total: v.objectif.total, cible: v.objectif.cible, atteint: v.objectif.atteint, part: v.objectif.parts.find((p) => p.id === moi)?.points || 0 } : null, saison: v?.saison ? { nom: v.saison.nom || null, place: classe.findIndex((x) => x.id === moi) + 1, sur: classe.length, jours: v.saison.joursRestants } : null,
    reprendre: reprendre.map(resume), presque: l.filter((g) => !pris.has(g.appid)).sort((a, b2) => a.restants + (a.raresRestants || 0) * 4 - b2.restants - (b2.raresRestants || 0) * 4).slice(0, 6).map(resume) };
}
// autre jeu ouvert depuis le téléphone (pour préparer une session) : gardé 5 minutes, un seul chargement à la fois par jeu
const jeuxTelephone = new Map();
function jeuDe(id) {
  if (jeu?.id === id) return Promise.resolve(jeuTelephone(jeu));
  if (!(biblio || []).some((g) => g.appid === id)) return Promise.resolve(null);
  const c = jeuxTelephone.get(id);
  if (c && Date.now() - c.t < 300000) return c.p;
  if (jeuxTelephone.size > 20) jeuxTelephone.clear();
  const p = Promise.all([charger(id, cfg.steamId, true), couleursDuJeu(id), fondDuJeu(id)]).then(([j, couleurs, fond]) => jeuTelephone(Object.assign(j, { couleurs, fond })));
  p.catch(() => jeuxTelephone.delete(id));
  jeuxTelephone.set(id, { t: Date.now(), p });
  return p;
}
// Les seules choses que le téléphone peut faire faire au PC.
const ACTIONS_TELEPHONE = {
  epingler: ({ appid: id, succes }) => { if (!Number.isInteger(id) || typeof succes !== "string" || succes.length > 200) return false; basculerEpingle(id, succes); jeuxTelephone.delete(id); return true; },
  overlay: () => { basculerOverlay(); return true; }, rares: () => { basculerRares(); return true; }, reduit: () => { basculerReduit(); return true; }, silence: () => { basculerSilence(); return true; },
};
const compagnon = creerCompagnon({ dossier: __dirname, noter, code: () => cfg.codeTelephone, change: () => { clearTimeout(attenteTelephone); attenteTelephone = setTimeout(() => { for (const w of [win, details]) if (w && !w.isDestroyed()) w.webContents.send("reglages", reglagesPublics()); }, 200); },
  image: (id, genre) => { const im = imagesJeu(dossierSteam, id); return { local: im.fichiers[genre] || null, distante: im[genre] }; },
  etatObs: () => [["reglages", { ...R }], ["jeu", paquetWeb(jeu)]], jeuDe, action: (d) => { const f = Object.hasOwn(ACTIONS_TELEPHONE, d?.type) && ACTIONS_TELEPHONE[d.type]; return !!f && f(d); },
  etatTelephone: () => ({ jeu: jeuTelephone(jeu), amis: amisTelephone(), moi: moiTelephone(), reglages: reglagesTelephone() }) });
let attenteTelephone = null, attenteEnvoi = null;
// Vers le téléphone : les notifications partent tout de suite ; le reste est regroupé, et n'est renvoyé que s'il a changé.
const PARTIES = { jeu: () => jeuTelephone(jeu), amis: amisTelephone, moi: moiTelephone, reglages: reglagesTelephone }, SOURCES = { jeu: "jeu", epingles: "jeu", amis: "amis", passione: "moi", biblio: "moi", reglages: "reglages" };
const aEnvoyer = new Set(), dejaEnvoye = {};
function diffuserCompagnon(canal, donnee) {
  if (compagnon.aObs) compagnon.versObs(canal, canal === "jeu" ? paquetWeb(jeu) : canal === "reglages" ? { ...R } : donnee);
  if (!compagnon.actif) return;
  if (NOTIFICATIONS.has(canal) || canal === "erreur") return compagnon.versTelephones(canal, donnee);
  const partie = SOURCES[canal]; if (!partie) return;
  aEnvoyer.add(partie);
  attenteEnvoi ??= setTimeout(() => { attenteEnvoi = null; for (const p of aEnvoyer) { const d = PARTIES[p](), t = JSON.stringify(d); if (t !== dejaEnvoye[p]) { dejaEnvoye[p] = t; compagnon.versTelephones(p, d); } } aEnvoyer.clear(); }, 120);
}
function reglerCompagnon() {
  if (R.compagnon && !cfg.codeTelephone) { cfg.codeTelephone = creerCompagnon.nouveauCode(); ecrireConfig({ codeTelephone: cfg.codeTelephone }); }
  compagnon.regler({ telephone: !!R.compagnon, fenetreObs: !!R.obs });
}
// QR code : dessiné ici, une seule fois par adresse.
let dernierQr = { url: null, trace: null };
function telephonePublic() {
  const i = compagnon.infos(), lien = i.adresse && cfg.codeTelephone ? `${i.adresse}?c=${cfg.codeTelephone}` : null;
  if (lien && dernierQr.url !== lien) {
    const q = require("qrcode-generator")(0, "M"); q.addData(lien); q.make(); const n = q.getModuleCount(); let trace = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) trace += `M${x} ${y}h1v1h-1z`;
    dernierQr = { url: lien, trace, n };
  }
  return { ...i, lien, qr: lien ? { trace: dernierQr.trace, n: dernierQr.n } : null };
}

// Une seule fois : l'ancienne version avait tous ses fichiers à la racine. On range les données dans donnees/
// et on retire les anciennes copies du code (la version à jour est dans app/). config.json n'est jamais touché.
function rangerAncienDossier() {
  for (const f of ["bibliotheque.json", "epingles.json"]) {
    const ancien = path.join(RACINE, f), nouveau = path.join(DONNEES, f);
    try { if (fs.existsSync(ancien) && !fs.existsSync(nouveau)) fs.renameSync(ancien, nouveau); } catch {}
  }
  const anciens = ["main.js", "donnees.js", "steamstats.js", "classement.js", "couleurs.js", "images.js", "ui.js", "overlay.html", "details.html",
    "theme.css", "premier-plan.ps1", "icone.png", "steam.svg", "aides.json", "overlay.bat", "demo.bat", "classement.bat", "installer.bat",
    "HundoPerso.vbs"]; // ancien nom du lanceur
  if (!fs.existsSync(path.join(RACINE, "PSSN Achievement Tracker.vbs"))) anciens.pop();
  for (const f of anciens) {
    const remplacant = f === "donnees.js" ? "fusion.js" : f;
    const dejaRange = f.endsWith(".vbs") || fs.existsSync(path.join(__dirname, remplacant)) || fs.existsSync(path.join(DONNEES, f)) || fs.existsSync(path.join(RACINE, "outils"));
    try { if (dejaRange) fs.unlinkSync(path.join(RACINE, f)); } catch {}
  }
  try { if (fs.existsSync(path.join(__dirname, "polices"))) fs.rmSync(path.join(RACINE, "polices"), { recursive: true, force: true }); } catch {}
}

let quitte = false;
function quitter(relancer = false) {
  if (!relancer && !quitte && R.visibleApp) { quitte = true; return signalerPresence(true).finally(() => quitter(false)); } // dire « app fermée » (1,5 s au plus)
  quitte = true;
  powershell?.kill();
  tray?.destroy();
  if (relancer) app.relaunch({ args: [...process.argv.slice(1).filter((a) => a !== "--relance"), "--relance"] });
  app.exit(0);
}

function demo() {
  const restants = jeu.succes.filter((s) => !s.fait).sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0));
  if (!restants.length) return;
  const exemples = [restants[0], { ...restants.at(-1), pct: Math.min(restants.at(-1).pct ?? 2, 2.1) }];
  exemples.forEach((s, k) => setTimeout(() => envoyer("debloque", { ...s, fait: true }), 2500 + k * 9000));
}

let derniereErreur = null, attenteEssai = 0;
async function tick() {
  if (occupe || Date.now() < attenteEssai) return;
  occupe = true;
  try {
    const id = await jeuLance();
    if (id !== appid) {
      appid = id;
      jeu = null; manquees = { toi: 0, amis: 0 }; masqueFini = false;
      if (id) {
        const j = await charger(id);
        if (j.defs.length) { // jeu avec succès
          jeu = j; masqueFini = j.succes.every((s) => s.fait);
          dernierRefresh = Date.now();
          Promise.all([couleursDuJeu(id), fondDuJeu(id)]).then(([c, f]) => { if (jeu?.id === id) { jeu.couleurs = c; jeu.fond = f; envoyerJeu(); } });
          if (DEMO) demo();
        }
      }
      derniereErreur = null;
      envoyerJeu();
      majVisibilite();
      if (jeu && R.notifDebut && !masqueFini) setTimeout(() => jeu?.id === id && notifierEcran("debut", { appid: id, nom: jeu.nom, image: jeu.images?.capsule || jeu.images?.header, total: jeu.succes.length, faits: jeu.succes.filter((s) => s.fait).length }), 4000); // le jeu a eu le temps de s'afficher
      menuTray();
      modeFenetre();
      if (id && details?.isVisible()) eviterOverlay(); // F6 déjà ouverte quand le jeu démarre : jamais sur l'overlay
    } else if (jeu && Date.now() - dernierRefresh > SECOURS_API_MS) {
      dernierRefresh = Date.now();
      jeu.joueur = (await statsJoueur(appid)).achievements || jeu.joueur;
      recalculer();
    }
  } catch (e) {
    if (!jeu) { appid = 0; attenteEssai = Date.now() + 30000; } // jeu pas chargé (Steam injoignable…) : nouvel essai dans 30 s
    if (e.message !== derniereErreur) { noter(`Lecture du jeu impossible : ${e.message}`); envoyer("erreur", "Impossible de lire les succès de ce jeu. L'app réessaie toute seule."); montrerOverlay(true); }
    derniereErreur = e.message;
    return;
  } finally {
    occupe = false;
  }
}

// Ouvre F6 (sur une page précise si demandée), sans le refermer s'il est déjà ouvert.
function ouvrirPage(page) {
  const existe = !!details;
  if (!details?.isVisible()) basculerDetails();
  else { if (details.isMinimized()) details.restore(); details.focus(); }
  if (!page) return;
  if (existe) details.webContents.send("page", page);
  else pageDemandee = page; // fenêtre en cours de chargement : envoyée quand elle est prête
}

// En jeu, F6 se comporte comme un overlay : au-dessus du jeu, et masqué dès qu'on reclique dans le jeu.
// Hors jeu, c'est une fenêtre normale : dans la barre des tâches, redimensionnable, elle reste ouverte.
const enJeu = () => appid > 0 && (jeuDevant || !!FORCE);
// En jeu, elle passe devant le jeu et y reste tant que tu ne la ranges pas (F6). Agrandie, elle cacherait tout le jeu : elle n'est devant que si tu l'ouvres.
let modeJeuF6 = null; // dernier état envoyé
function modeFenetre(ouverte = false) {
  if (!details) return;
  modeJeuF6 = enJeu();
  details.setAlwaysOnTop(enJeu() && (ouverte || details.isFocused() || (R.fenetreFixe && !details.isMaximized())), "screen-saver");
  details.webContents.send("mode-jeu", enJeu());
}

// Taille et position de F6, gardées dans config.json (seulement si elles tiennent encore sur un écran branché).
function boundsValides(b) {
  if (!b?.width) return null;
  const visible = screen.getAllDisplays().some(({ workArea: z }) =>
    b.x < z.x + z.width - 80 && b.x + b.width > z.x + 80 && b.y >= z.y - 10 && b.y < z.y + z.height - 60);
  return visible ? b : { width: b.width, height: b.height };
}
let attenteFenetre, bougeeParApp = 0;
function memoriserFenetre() {
  if (Date.now() < bougeeParApp) return; // déplacée par eviterOverlay : pas un choix de la personne
  clearTimeout(attenteFenetre);
  attenteFenetre = setTimeout(() => {
    if (!details || details.isDestroyed() || details.isMinimized()) return;
    cfg.fenetre = { ...(details.isMaximized() ? cfg.fenetre : details.getBounds()), maximise: details.isMaximized() };
    ecrireConfig({ fenetre: cfg.fenetre });
  }, 600);
}

// En jeu, F6 s'ouvre en bas, du côté opposé à l'overlay, sans le couvrir (seulement si elle le chevauchait).
// Elle rétrécit si besoin, jamais sous sa taille minimale. Une position choisie à la main qui ne gêne pas est gardée.
function eviterOverlay() {
  if (!details || !enJeu() || details.isMaximized() || !win || !win.isVisible()) return;
  const o = zoneOverlay, f = details.getBounds(), z = screen.getDisplayMatching(o).workArea, m = 16;
  const chevauche = f.x < o.x + o.width && f.x + f.width > o.x && f.y < o.y + o.height && f.y + f.height > o.y;
  if (!chevauche) return;
  const aDroite = o.x + o.width / 2 > z.x + z.width / 2;
  const libre = aDroite ? o.x - z.x - 2 * m : z.x + z.width - (o.x + o.width) - 2 * m; // largeur à côté de l'overlay
  const width = Math.max(860, Math.min(f.width, libre)), height = Math.min(f.height, z.height - 2 * m);
  bougeeParApp = Date.now() + 500;
  details.setBounds({ x: aDroite ? z.x + m : z.x + z.width - m - width, y: z.y + z.height - m - height, width, height });
}

function basculerDetails() {
  const derriere = details && appid > 0 && !details.isAlwaysOnTop() && !details.isFocused(); // un jeu tourne et elle est derrière lui ou derrière une autre fenêtre (Alt+Tab) : la touche la ramène devant. Sinon, un appui la range
  if (details && details.isVisible() && !details.isMinimized() && !derriere) return details.hide();
  if (details) { if (details.isMinimized()) details.restore(); modeFenetre(true); eviterOverlay(); if (introVoulue()) details.webContents.send("intro"); details.show(); return details.focus(); }
  creerDetails(true);
}

// Animation de lancement : à la première ouverture seulement, jamais fenêtre cachée (démarrage avec Windows), ni en jeu, ni pendant l'assistant.
let introVue = false;
function introVoulue() { if (introVue || !R.intro || R.animations === "reduit" || !pret() || enJeu()) return false; return (introVue = true); }
function creerDetails(montrer) {
  if (details) return;
  const b = boundsValides(cfg.fenetre) || {};
  details = new BrowserWindow({
    width: b.width || Math.round(1180 * facteurEcran()), height: b.height || Math.round(760 * facteurEcran()), x: b.x, y: b.y, center: b.x === undefined,
    minWidth: 860, minHeight: 560, frame: false, resizable: true, maximizable: true, thickFrame: true, // bords de redimensionnement et coins arrondis de Windows 11
    backgroundColor: "#0c0d12", show: false, icon: ICONE, title: "PSSN Achievement Tracker",
    webPreferences: FENETRE_SURE,
  });
  details.on("blur", () => { if (enJeu() && !details.isMinimized() && (!R.fenetreFixe || details.isMaximized())) details.hide(); }); // clic dans le jeu : elle reste, sauf si tu préfères l'ancien comportement ou si elle couvre tout l'écran
  for (const ev of ["resize", "move"]) details.on(ev, memoriserFenetre);
  // boutons arrière / avant de la souris, tels que Windows les annonce
  details.on("app-command", (_, cmd) => { if (cmd === "browser-backward" || cmd === "browser-forward") details.webContents.send("naviguer", cmd === "browser-backward" ? -1 : 1); });
  for (const ev of ["maximize", "unmaximize"]) details.on(ev, () => { memoriserFenetre(); details.webContents.send("agrandie", details.isMaximized()); });
  details.on("close", (e) => { if (!quitte) { e.preventDefault(); details.hide(); } }); // la croix range l'app près de l'horloge
  details.loadFile(path.join(__dirname, "details.html"), montrer && introVoulue() ? { query: { intro: "1" } } : {});
  details.webContents.once("did-finish-load", () => {
    modeFenetre(montrer);
    if (!montrer) return void setTimeout(() => { if (!details.isVisible()) details.hide(); }, 5000); // jamais montrée, elle se croit visible (et dessine pour rien) : hide() le lui dit, une fois la première page prête
    if (cfg.fenetre?.maximise) details.maximize();
    eviterOverlay();
    details.show();
    details.focus();
  });
}

// Icône dans la zone de notification : l'app tourne sans fenêtre noire, on la pilote d'ici.
const entre = (t) => (t ? ` (${t})` : "");
function menuTray() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    ...(majPrete ? [{ label: `Redémarrer pour passer à la version ${majPrete}`, click: installerMaj }, { type: "separator" }]
      : verifierMaj ? [{ label: "Rechercher une mise à jour", click: () => verifierMaj() }, { type: "separator" }] : []),
    { label: `Ouvrir PSSN Achievement Tracker${entre(touches.details)}`, click: () => ouvrirPage() },
    { type: "separator" },
    { label: "Succès du jeu en cours", click: () => ouvrirPage("succes") },
    { label: "Bibliothèque", click: () => ouvrirPage("biblio") },
    { label: "Mon profil", click: () => ouvrirPage("profil") },
    { label: "Amis", click: () => ouvrirPage("amis") },
    { label: "Bilan de l'année", click: () => ouvrirPage("bilan") },
    { type: "separator" },
    { label: `${overlayMasque() ? "Afficher" : "Masquer"} l'overlay${entre(touches.overlay)}`, click: basculerOverlay },
    { label: `Succès rares dans l'overlay${entre(touches.rares)}`, type: "checkbox", checked: R.overlayRares, click: (i) => changerReglages({ overlayRares: i.checked }) },
    { label: `Overlay réduit${entre(touches.reduit)}`, type: "checkbox", checked: R.overlayReduit, click: (i) => changerReglages({ overlayReduit: i.checked }) },
    { label: `Révéler les succès cachés${entre(touches.reveler)}`, click: () => envoyer("reveler") },
    { label: "Sons des trophées", type: "checkbox", checked: R.son, click: (i) => changerReglages({ son: i.checked }) },
    { label: `Ne pas déranger${entre(touches.silence)}`, type: "checkbox", checked: R.nePasDeranger, click: (i) => changerReglages({ nePasDeranger: i.checked }) },
    { type: "separator" },
    { label: "Réglages", click: () => ouvrirPage("reglages") },
    { label: "Lancer avec Windows", type: "checkbox", checked: auDemarrage(), click: (i) => definirDemarrage(i.checked) },
    { label: "Ouvrir le dossier de mes données", click: () => shell.openPath(BASE) },
    { type: "separator" },
    { label: "Quitter", click: () => quitter() },
  ]));
}

// Raccourci sur le Bureau, créé une seule fois (s'il est supprimé, on ne le recrée pas).
function creerRaccourci() {
  if (EMBALLEE || cfg.raccourci || process.platform !== "win32") return; // version installée : l'installateur crée déjà les raccourcis
  const ok = shell.writeShortcutLink(path.join(app.getPath("desktop"), "PSSN Achievement Tracker.lnk"), {
    target: process.execPath, args: `"${RACINE}"`, cwd: RACINE, icon: ICONE, iconIndex: 0,
    description: "Suivi des succès Steam en direct", appUserModelId: "Passione.PSSNAchievementTracker",
  });
  if (ok) ecrireConfig({ raccourci: (cfg.raccourci = true) });
}

function ecrireConfig(extra) {
  // on relit : config.json garde la clé API et tout le reste ; s'il est illisible un instant, ce qu'on a en mémoire sert de base
  const disque = lireJson(CONFIG, null) || { ...cfg, ...R };
  ecrireSur(CONFIG, JSON.stringify({ ...disque, ...extra }, null, 2));
}

function definirDemarrage(actif) {
  app.setLoginItemSettings({ openAtLogin: actif, ...DEMARRAGE });
  menuTray();
  envoyer("reglages", reglagesPublics());
}

// Page, filtres et taille de l'interface de F6, retrouvés à la prochaine ouverture.
const FICHIER_INTERFACE = path.join(DONNEES, "interface.json");
ipcMain.on("memo-lire", (e) => { e.returnValue = lireJson(FICHIER_INTERFACE, {}); });
ipcMain.on("memo", (_, m) => { try { ecrireSur(FICHIER_INTERFACE, JSON.stringify(m)); } catch {} });
ipcMain.on("fermer-details", () => details?.hide());
ipcMain.on("fenetre", (_, action) => {
  if (action === "reduire") details?.minimize();
  if (action === "agrandir") details?.isMaximized() ? details.unmaximize() : details?.maximize();
});
ipcMain.on("details-pret", () => {
  if (pageDemandee) details.webContents.send("page", pageDemandee), (pageDemandee = null);
  details.webContents.send("agrandie", details.isMaximized());
  details.webContents.send("mode-jeu", enJeu());
  details.webContents.send("reglages", reglagesPublics());
  details.webContents.send("jeu", paquet(jeu));
  details.webContents.send("biblio", lireBiblio());
  if (dernierPassione) details.webContents.send("passione", JSON.parse(dernierPassione));
  details.webContents.send("amis", amis.etat());
});
// Un jeu que tu laisses tomber : plus proposé à l'Accueil ni sur le téléphone. Ses points et sa progression ne changent pas.
ipcMain.on("laisser-jeu", (_, id) => { if (!Number.isInteger(id)) return; laisses.has(id) ? laisses.delete(id) : laisses.add(id); ecrireSur(FICHIER_LAISSES, JSON.stringify([...laisses])); envoyer("biblio", lireBiblio()); });
// Anti-triche : compter quand même un jeu marqué suspect (ou revenir en arrière).
ipcMain.on("compter-quand-meme", (_, appid) => {
  exceptions.has(appid) ? exceptions.delete(appid) : exceptions.add(appid);
  ecrireSur(FICHIER_EXCEPTIONS, JSON.stringify([...exceptions]));
  const g = biblio?.find((x) => x.appid === appid);
  if (g) {
    const dates = (g.deblocages || []).map((x) => x[0]);
    const a = analyseTriche(dates, g.minutes != null ? g.minutes / 60 : g.heures || 0);
    g.suspect = !exceptions.has(appid) && a.suspect;
    g.raison = g.suspect ? a.raison : undefined;
    g.points = g.suspect ? 0 : (g.deblocages || []).reduce((n, x) => n + pointsDe(x[1]), 0);
    sauverBiblio();
  }
  envoyer("biblio", lireBiblio());
  amis.publier();
});
// Amis
ipcMain.on("amis-liste", async () => {
  try { details?.webContents.send("amis-liste", await amis.liste()); }
  catch (e) { details?.webContents.send("amis-liste", { erreur: e.message }); }
});
ipcMain.on("amis-membres", (_, ids) => amis.definirMembres([...ids].filter((id) => /^\d{17}$/.test(id)).slice(0, 200)));
ipcMain.on("amis-analyser", async () => {
  if (analyseEnCours) return details?.webContents.send("amis-progres", null);
  analyseEnCours = true;
  try { await amis.analyser((p) => details?.webContents.send("amis-progres", p)); } finally { analyseEnCours = false; }
  details?.webContents.send("amis-progres", null);
  amis.surveiller();
});
// Signaler (ou ne plus signaler) un jeu d'ami comme triché : ses points ne comptent plus.
// Activité des amis, avec le vrai nom et l'icône de chaque succès (retrouvés par la date, comme pour le profil).
ipcMain.on("activite", async () => {
  const liste = amis.activite();
  const parAmi = new Map();
  for (const e of liste) parAmi.set(e.steamid, [...(parAmi.get(e.steamid) || []), e]);
  const enrichis = (await Promise.all([...parAmi].map(([id, l]) => detaillerSucces(id, l.map((e) => ({ ...e, nom: e.succes }))).catch(() => l))))
    .flat().filter((e) => !e.doublon).map((e) => ({ ...e, succes: e.nom || e.succes, nom: amis.etat().profils[e.steamid]?.nom || "Un ami" }));
  details?.webContents.send("activite", enrichis.sort((x, y) => y.quand - x.quand));
});
ipcMain.on("triche-ami", (_, { steamid, appid: id }) => amis.basculerTriche(steamid, id));

// Mise à jour automatique en fond : ta bibliothèque puis celles de tes amis, toutes les 30 min, seulement hors jeu.
// Incrémentale (seuls les jeux rejoués sont relus) et 2 requêtes à la fois : en général une seule requête par joueur.
let analyseEnCours = false; // analyse des amis (ou mise à jour automatique) en cours

// Analyse de ta bibliothèque, à part de celle des amis : un clic sur « Mettre à jour » marche même pendant qu'ils sont relus.
// Si elle tourne déjà en fond, le clic s'y raccroche et suit sa progression. L'écran reçoit toujours une fin, réussie ou non.
let biblioEnCours = null, suiviBiblio = false;
function analyserBiblio({ paralleles = 4, suivi = false } = {}) {
  suiviBiblio ||= suivi;
  return (biblioEnCours ||= (async () => {
    let avis = null;
    try {
      const r = await scanner(cfg, (n, total) => { if (suiviBiblio) details?.webContents.send("biblio-progres", { n, total }); }, { exceptions, paralleles, fichier: FICHIER_BIBLIO });
      chargerBiblio();
      if (r.reportes?.length) {
        const n = r.reportes.length;
        noter(`Analyse de la bibliothèque : ${n} jeu(x) sans réponse de Steam, à refaire : ${r.reportes.slice(0, 5).join(", ")}`);
        avis = { texte: `Steam n'a pas répondu pour ${n === 1 ? r.reportes[0] : `${n} jeux`}. ${n === 1 ? "Il sera réessayé" : "Ils seront réessayés"} à la prochaine mise à jour, le reste est à jour.` };
      }
    } catch (e) {
      const cause = e.message === "CLE" ? "ta clé API Steam est refusée. Tu peux la changer dans Réglages, Compte et données"
        : e.message === "PRIVE" ? "ta clé est bonne, mais Steam garde tes succès privés. Dans Steam : ton profil, Modifier le profil, Confidentialité, puis passe « Détails des jeux » en Public" : /timeout|aborted|fetch failed/i.test(e.message) ? "Steam est injoignable, vérifie ta connexion" : e.message;
      noter(`Analyse de la bibliothèque impossible : ${e.message === "CLE" ? "clé API refusée" : e.message === "PRIVE" ? "succès privés sur Steam" : e.message}`);
      // refus de Steam : on note quel service a refusé, avec quel code, pour savoir si c'est la clé, la confidentialité ou autre chose
      rapports.signaler(e, { ou: "bibliothèque", niveau: "warning", details: { code: e.code ?? "", service: e.service || "", jeuxDejaConnus: biblio?.length || 0 } });
      avis = { erreur: true, lien: { CLE: "cle", PRIVE: "prive" }[e.message], texte: `Analyse impossible : ${cause.replace(/\.$/, "")}.${biblio ? " Tes données d'avant sont gardées." : ""}` };
    } finally {
      biblioEnCours = null; suiviBiblio = false;
    }
    details?.webContents.send("biblio-avis", avis);
    envoyer("biblio", lireBiblio());
    return !avis?.erreur;
  })());
}

async function majAuto() {
  if (analyseEnCours || appid > 0 || !cfg.apiKey || !pret()) return;
  analyseEnCours = true;
  try {
    if (!(await analyserBiblio({ paralleles: 2 }))) return; // Steam ne répond pas : inutile d'enchaîner sur les amis
    const rates = amis.etat().membres.length ? await amis.analyser(() => {}, { paralleles: 2 }) : 0;
    if (!rates && (biblio || []).filter((g) => g.aRefaire).length <= 5) { relueLe = Date.now(); clePassione = ""; majPassione(); }
    amis.publier();
  } catch (e) {
    noter(["Mise à jour automatique reportée :", e.message === "CLE" ? "clé API refusée" : e.message].join(" "));
  } finally {
    analyseEnCours = false;
  }
}
// Succès d'un joueur sur un jeu (gardés 10 min) : sert à retrouver quel succès correspond à une date de la bibliothèque.
const cacheSuccesJoueur = new Map();
async function succesJoueur(steamid, id, depuis = 0) { // depuis : date du succès cherché ; la réponse gardée ne sert pas si elle est plus vieille que lui
  const k = `${steamid}:${id}`, c = cacheSuccesJoueur.get(k);
  if (c && Date.now() - c.t < 600000 && depuis * 1000 < c.t) return c.v;
  const r = await get(`${API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${cfg.apiKey}&steamid=${steamid}&appid=${id}&l=french`).catch(() => null);
  if (!r) return c?.v || []; // Steam n'a pas répondu : on ne retient pas un échec, on redemandera
  const v = r.playerstats?.achievements || [];
  cacheSuccesJoueur.set(k, { v, t: Date.now() });
  return v;
}
// La bibliothèque ne garde que [date, %, nom si or ou mieux] : on retrouve le vrai succès (nom français, icône) par sa date de déblocage.
const ICONES_SUCCES = "https://shared.akamai.steamstatic.com/community_assets/images/apps/";
async function detaillerSucces(steamid, liste) {
  const ids = [...new Set(liste.map((x) => x.appid))];
  const infos = new Map(await Promise.all(ids.map(async (id) => [id, { defs: await defsJeu(id).catch(() => []), joueur: await succesJoueur(steamid, id, Math.max(0, ...liste.filter((x) => x.appid === id && !x.id).map((x) => x.quand))) }])));
  const pris = new Set(liste.filter((x) => x.id).map((x) => `${x.appid}:${x.id}`)); // déjà reconnus (annoncés en direct) : pas pour un autre
  return liste.map((x) => {
    const { defs, joueur } = infos.get(x.appid);
    const memeDate = x.id ? [] : joueur.filter((s) => s.achieved && s.unlocktime === x.quand), libres = memeDate.filter((s) => !pris.has(`${x.appid}:${s.apiname}`));
    const s = x.id ? joueur.find((c) => c.apiname === x.id) || { apiname: x.id } : libres.find((c) => c.name === x.nom) || libres[0];
    if (!s) return memeDate.length ? { ...x, doublon: true } : x; // tous les succès de cette seconde sont déjà pris : cette ligne en répète un
    pris.add(`${x.appid}:${s.apiname}`);
    const d = defs.find((def) => def.internal_name === s.apiname);
    return { ...x, id: s.apiname, cache: !!d?.hidden, nom: d?.localized_name || s.name || x.nom, desc: d?.localized_desc || s.description || "", icone: d?.icon ? `${ICONES_SUCCES}${x.appid}/${d.icon}` : null };
  });
}

// Page Profil : le tien (ta bibliothèque) ou celui d'un ami (sa bibliothèque analysée), avec son profil Steam en direct.
// leger : préparé d'avance, sans chercher les icônes des succès (beaucoup de demandes à Steam) ; elles viennent quand on ouvre le profil.
ipcMain.on("profil", async (_, demande) => {
  const { steamid, leger = false } = typeof demande === "object" ? demande : { steamid: demande };
  if (!/^\d{17}$/.test(steamid)) return; // sert de nom de fichier
  const moi = steamid === cfg.steamId;
  const jeux = moi ? biblio : amis.appliquer(steamid, lireJson(path.join(DONNEES, "amis", `${steamid}.json`), null));
  let rares = [], derniers = [];
  if (Array.isArray(jeux)) {
    const entree = (g, x) => ({ appid: g.appid, jeu: g.nom, quand: x[0], pct: x[1], nom: x[2] || null });
    rares = jeux.flatMap((g) => (g.suspect ? [] : (g.deblocages || []).filter((x) => x[2]).map((x) => entree(g, x)))).sort((a, b) => a.pct - b.pct).slice(0, 8);
    derniers = jeux.flatMap((g) => (g.deblocages || []).map((x) => entree(g, x))).sort((a, b) => b.quand - a.quand).slice(0, 8);
  }
  const envoyerProfil = (infos, etape = {}) => details?.webContents.send("profil", { steamid, moi, infos, rares, derniers, infosOk: false, complet: false, fini: false, ...etape, date: Date.now(),
    jeux: Array.isArray(jeux) ? jeux.map(({ images, ...g }) => g) : null, totaux: Array.isArray(jeux) ? totaux(jeux) : null });
  // 1) tout de suite : ce qu'on sait déjà (bibliothèque, pseudo et avatar connus) ; 2) puis complété par Steam (statut, icônes…).
  envoyerProfil(amis.profilEnCache(steamid) || { ...amis.etat().profils[steamid], avatar: amis.etat().profils[steamid]?.avatarGrand });
  const succes = leger ? null : Promise.all([detaillerSucces(steamid, rares).catch(() => rares), detaillerSucces(steamid, derniers).catch(() => derniers)]);
  const infos = await amis.profilComplet(steamid).catch((e) => ({ erreur: e.message, ...amis.etat().profils[steamid] }));
  for (const g of infos.recents || []) g.image = imagesJeu(dossierSteam, g.appid).header; // copie locale de Steam si le jeu est installé
  envoyerProfil(infos, { infosOk: true, fini: leger }); // statut, niveau et fond n'attendent pas les icônes des succès
  if (succes) { [rares, derniers] = await succes; envoyerProfil(infos, { infosOk: true, complet: true, fini: true }); }
  amis.publier(); // pseudo et avatar peut-être mis à jour
});
// Afficher les succès d'un autre jeu de la bibliothèque (sans suivi en direct).
ipcMain.on("voir-jeu", async (_, demande) => {
  const { appid: id, steamid = cfg.steamId } = typeof demande === "object" ? demande : { appid: demande };
  if (!Number.isInteger(id) || !/^\d{17}$/.test(steamid)) return;
  try {
    if (id === appid && steamid === cfg.steamId) return details.webContents.send("jeu-vu", null);
    const j = await charger(id, steamid);
    // on montre tout de suite ; les couleurs et le fond (images parfois lentes à venir) suivent dès qu'ils sont prêts
    const habillage = Promise.all([couleursDuJeu(id), fondDuJeu(id)]);
    const pret = await Promise.race([habillage, new Promise((r) => setTimeout(r, 800))]);
    if (pret) [j.couleurs, j.fond] = pret;
    details.webContents.send("jeu-vu", paquet(j));
    if (!pret) habillage.then(([c, f]) => { j.couleurs = c; j.fond = f; details?.webContents.send("jeu-vu", paquet(j)); }).catch(() => {});
  } catch (e) {
    noter(["Impossible de charger le jeu", id, e.message].join(" "));
    rapports.signaler(e, { ou: "succès d'un jeu", niveau: "warning", details: { appid: id } });
    details.webContents.send("jeu-vu-echec", id);
  }
});
// Marquer soi-même un succès comme ratable (ou retirer la marque).
ipcMain.on("marquer-ratable", async (_, { appid: id, succes }) => {
  const perso = lireJson(FICHIER_RATABLES_PERSO, {});
  const liste = new Set(perso[id] || []);
  liste.has(succes) ? liste.delete(succes) : liste.add(succes);
  perso[id] = [...liste];
  ecrireSur(FICHIER_RATABLES_PERSO, JSON.stringify(perso, null, 2));
  if (jeu?.id === id) { jeu.aides = await resoudreAides(id, lireAides(id)); return recalculer(); }
  try { const j = await charger(id); j.couleurs = await couleursDuJeu(id); details?.webContents.send("jeu-vu", paquet(j)); } catch {}
});
function basculerEpingle(id, succes) {
  const liste = new Set(epingles[id] || []);
  liste.has(succes) ? liste.delete(succes) : liste.add(succes);
  sauverEpingles(id, [...liste]);
}
ipcMain.on("epingler", (_, { appid: id, succes }) => basculerEpingle(id, succes));
ipcMain.on("telephone-code", () => { cfg.codeTelephone = creerCompagnon.nouveauCode(); ecrireConfig({ codeTelephone: cfg.codeTelephone }); compagnon.deconnecter(); }); // les appareils déjà reliés doivent rescanner
ipcMain.on("telephone-reseau", () => { if (process.platform === "win32") shell.openExternal("ms-settings:network-status"); });
ipcMain.on("telephone-chercher", () => compagnon.chercherAdresse());
ipcMain.on("analyser-biblio", async () => {
  if (await analyserBiblio({ suivi: true })) amis?.publier();
});
// Réglages modifiés dans l'app : appliqués tout de suite et gardés dans config.json.
let recu = 0; // numéro du dernier changement reçu de la fenêtre : elle ignore les réponses en retard sur ses propres clics
ipcMain.on("reglages-conseilles", (_, n, perso) => { recu = n;
  const change = JSON.stringify(propreNotif(R.notifCats)) !== JSON.stringify(propreNotif(null));
  // ton style (formes, sons, phrases) reste rangé avec tes styles enregistrés, sous « Avant ». Plus de place : sous « Personnalisé »
  const autres = R.notifStyles.filter((s) => s.nom !== "Avant"), garde = !change ? {} : autres.length < 20 ? { notifStyles: [{ nom: "Avant", cats: propreNotif(R.notifCats) }, ...autres] } : perso || !R.notifPerso ? { notifPerso: propreNotif(R.notifCats) } : {};
  changerReglages({ ...CONSEILLES, notifCats: {}, ...garde });
});
ipcMain.on("reglages", (_, modif, n) => { if (n) recu = n; changerReglages(modif); });
function changerReglages(modif) {
  for (const k of CLES_REGLAGES) if (k in modif) R[k] = modif[k];
  if ("notifCats" in modif) R.notifCats = propreNotif(R.notifCats);
  if ("notifPerso" in modif) R.notifPerso = R.notifPerso ? propreNotif(R.notifPerso) : null;
  if ("notifStyles" in modif) R.notifStyles = propreStyles(R.notifStyles);
  if ("notifXY" in modif) R.notifXY = propreXY(R.notifXY);
  if ("notifPosition" in modif || "position" in modif || "ecran" in modif) { if (!Object.hasOwn(POSITIONS_NOTIF, R.notifPosition)) R.notifPosition = "overlay"; for (const w of [win, winNotifs]) if (w && !w.isDestroyed()) w.webContents.send("notifs-vider"); }
  R.notifTaille = entreBornes(R.notifTaille, 70, 160, 100); R.notifVolume = entreBornes(R.notifVolume, 0, 100, 100);
  if ("visibleApp" in modif && !R.visibleApp) signalerPresence(true); // disparaît tout de suite chez tes amis
  if ("traduire" in modif && jeu) { jeu.succes = calculer(jeu); traduireManquants(jeu, envoyerJeu); } // effet immédiat sur le jeu affiché
  ecrireConfig(reglagesChoisis());
  if ("compagnon" in modif || "obs" in modif) reglerCompagnon();
  if ("nePasDeranger" in modif) { majVisibilite(); envoyerJeu(); }
  placerOverlay();
  envoyerJeu();
  envoyer("reglages", reglagesPublics());
  menuTray();
}
ipcMain.on("demarrage", (_, actif) => definirDemarrage(actif));
ipcMain.on("lancer-jeu", (_, id) => { if (Number.isInteger(id) && id > 0 && id < 2 ** 32) shell.openExternal(`steam://rungameid/${id}`); });
ipcMain.on("ouvrir", (_, url) => {
  if (/^https:\/\//.test(url)) shell.openExternal(url);
});

// Tout ce qui demande ton compte Steam : lancé au démarrage, ou à la fin de l'assistant de premier lancement.
let suiviDemarre = false;
function demarrerSuivi() {
  if (suiviDemarre) return;
  suiviDemarre = true;
  creerRaccourci();
  amis.demarrer();
  setTimeout(() => ipcMain.emit("profil", {}, cfg.steamId), 15000); // prépare ton profil (caches Steam) en arrière-plan
  setTimeout(majAuto, Number(process.env.PSSN_MAJ_AUTO_MS) || 3 * 60000); // première mise à jour 3 min après le lancement
  setInterval(majAuto, 30 * 60000);
  // présence sur l'app : un signal tout de suite puis toutes les 15 min (ou au changement de jeu), écoute en continu
  signalerPresence(); ecoutePresence.lancer(); ecouteBravo.lancer();
  setInterval(() => { signalerPresence(); majSurApp(); }, Number(process.env.PSSN_PRESENCE_MS) || 60000);
  // classements : recalculés quand les bibliothèques changent, et toutes les 2 min (changement de jour, de semaine)
  majPassione();
  setInterval(majPassione, Number(process.env.PSSN_PASSIONE_MS) || 120000);
}

// ---------- Assistant de premier lancement ----------
// Compte Steam de ce PC : celui connecté à Steam en ce moment, sinon le dernier utilisé (loginusers.vdf).
async function steamDetecte() {
  const actif = /ActiveUser\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(await new Promise((r) =>
    execFile("reg", ["query", "HKCU\\Software\\Valve\\Steam\\ActiveProcess", "/v", "ActiveUser"], { windowsHide: true }, (e, out) => r(out || ""))));
  const id = actif && parseInt(actif[1], 16);
  if (id) return String(76561197960265728n + BigInt(id));
  try {
    const vdf = fs.readFileSync(path.join(dossierSteam, "config", "loginusers.vdf"), "utf8");
    const comptes = [...vdf.matchAll(/"(\d{17})"\s*\{([^}]*)\}/g)];
    return (comptes.find(([, , corps]) => /"MostRecent"\s+"1"/.test(corps)) || comptes[0])?.[1] || null;
  } catch { return null; }
}
ipcMain.handle("accueil-detecter", async () => ({ steamId: await steamDetecte(), dossier: BASE }));
// Lien de profil personnalisé (steamcommunity.com/id/pseudo) : la page publique du profil donne l'identifiant à 17 chiffres.
ipcMain.handle("accueil-profil", async (_, pseudo) => {
  if (!/^[\w-]{2,32}$/.test(pseudo || "")) return null;
  try { const r = await fetch(`https://steamcommunity.com/id/${pseudo}?xml=1`, { signal: AbortSignal.timeout(10000) }); return /<steamID64>(\d{17})</.exec(await r.text())?.[1] || null; } catch { return null; }
});
// Vérifie la clé avec le compte : renvoie le pseudo et l'avatar, ou une erreur claire.
ipcMain.handle("accueil-verifier", (_, { steamId, apiKey }) => verifierCle(steamId, apiKey));
async function verifierCle(steamId, apiKey) {
  if (!/^\d{17}$/.test(steamId || "")) return { erreur: "L'identifiant Steam doit faire 17 chiffres (il commence par 7656)." };
  if (!/^[0-9A-F]{32}$/i.test((apiKey || "").trim())) return { erreur: "Une clé API Steam fait 32 caractères (chiffres et lettres de A à F). Copie-la en entier." };
  try {
    const r = await fetch(`${API}/ISteamUser/GetPlayerSummaries/v2/?key=${apiKey.trim()}&steamids=${steamId}`, { signal: AbortSignal.timeout(10000) });
    if (r.status === 401 || r.status === 403) return { erreur: "Steam refuse cette clé. Vérifie que tu l'as copiée en entier." };
    if (!r.ok) return { erreur: "Steam ne répond pas correctement. Réessaie dans un moment." };
    const p = (await r.json()).response?.players?.[0];
    if (!p) return { erreur: "Aucun compte Steam ne correspond à cet identifiant." };
    return { ok: true, nom: p.personaname, avatar: p.avatarfull, prive: p.communityvisibilitystate !== 3 };
  } catch { return { erreur: "Impossible de joindre Steam. Vérifie ta connexion internet." }; }
}
ipcMain.handle("accueil-terminer", async (_, { steamId, apiKey, auDemarrage }) => {
  Object.assign(cfg, { steamId, apiKey: (apiKey || "").trim() });
  ecrireConfig({ steamId: cfg.steamId, apiKey: cfg.apiKey });
  definirDemarrage(!!auDemarrage);
  demarrerSuivi();
  envoyer("reglages", reglagesPublics());
  tick();
  return true;
});
// Réglages > Compte et données : nouvelle clé, vérifiée auprès de Steam avant de remplacer l'ancienne. Prise en compte tout de suite.
ipcMain.handle("cle-changer", async (_, apiKey) => {
  const r = await verifierCle(cfg.steamId, apiKey);
  if (!r.ok) return r;
  cfg.apiKey = apiKey.trim();
  ecrireConfig({ apiKey: cfg.apiKey });
  noter("Clé API changée et vérifiée");
  envoyer("reglages", reglagesPublics());
  analyserBiblio({ suivi: true }).then((ok) => ok && amis?.publier());
  return r;
});
// Reprendre les données d'une installation en mode dossier (config.json + donnees/), par exemple ta version actuelle.
ipcMain.handle("accueil-importer", async () => {
  const r = await dialog.showOpenDialog(details, { title: "Dossier de ton ancienne version de PSSN Achievement Tracker", properties: ["openDirectory"] });
  if (r.canceled || !r.filePaths[0]) return null;
  const source = r.filePaths[0], ancienne = lireJson(path.join(source, "config.json"), null);
  if (!ancienne?.steamId) return { erreur: "Ce dossier ne contient pas de config.json de PSSN Achievement Tracker." };
  for (const f of fs.existsSync(path.join(source, "donnees")) ? fs.readdirSync(path.join(source, "donnees")) : [])
    if (f !== "aides.json") fs.cpSync(path.join(source, "donnees", f), path.join(DONNEES, f), { recursive: true });
  return { steamId: ancienne.steamId, apiKey: ancienne.apiKey || "" };
});

// ---------- Mises à jour automatiques (version installée) ----------
// Vérifie au lancement puis toutes les 6 h ; la nouvelle version se télécharge en fond et s'installe au prochain redémarrage.
let majPrete = null, majOutil = null, majEtat = null, verifierMaj = null;
function preparerMisesAJour() {
  if (!EMBALLEE) return;
  try { majOutil = require("electron-updater").autoUpdater; } catch { return; }
  majOutil.autoDownload = true;
  majOutil.autoInstallOnAppQuit = true;
  // où en est la mise à jour, affiché dans les Réglages
  const etatMaj = (e) => { majEtat = { ...e, date: Date.now() }; envoyer("reglages", reglagesPublics()); };
  majOutil.on("checking-for-update", () => etatMaj({ quoi: "cherche" }));
  majOutil.on("update-not-available", () => etatMaj({ quoi: "ajour" }));
  majOutil.on("update-available", (info) => etatMaj({ quoi: "telecharge", version: info.version, pct: 0 }));
  majOutil.on("download-progress", (p) => { if (Math.round(p.percent) !== majEtat?.pct) etatMaj({ quoi: "telecharge", version: majEtat?.version, pct: Math.round(p.percent) }); });
  majOutil.on("update-downloaded", (info) => {
    majPrete = info.version; menuTray(); etatMaj({ quoi: "prete", version: info.version });
    // prévenir aussi hors de l'app (centre de notifications de Windows) : on ne regarde pas forcément F6
    if (Notification.isSupported()) {
      const n = new Notification({ title: "PSSN Achievement Tracker", body: `La version ${info.version} est prête. Clique ici pour redémarrer l'app et l'installer (sinon, elle s'installera quand tu la fermeras).`, icon: ICONE });
      n.on("click", installerMaj); n.show();
    }
  });
  majOutil.on("error", (e) => { noter(["Mise à jour impossible pour l'instant :", e.message].join(" ")); etatMaj({ quoi: "erreur" }); });
  verifierMaj = () => majOutil.checkForUpdates().catch(() => {});
  const verifier = () => verifierMaj();
  setTimeout(verifier, 30000);
  setInterval(verifier, 6 * 3600000);
  menuTray(); // ajoute « Rechercher une mise à jour » au menu de l'icône
}
function installerMaj() {
  if (!majOutil || !majPrete) return;
  quitte = true; // laisse les fenêtres se fermer pour l'installation
  majOutil.quitAndInstall(true, true); // silencieux, puis relance l'app
}
ipcMain.on("maj-installer", installerMaj);
ipcMain.on("maj-verifier", () => verifierMaj?.());

// ---------- présence sur l'app ----------
// Chaque app signale toutes les 15 minutes (et quand le jeu change) qu'elle est ouverte, sur un canal public du service
// gratuit ntfy.sh, et écoute ce canal en continu (une seule connexion qui reste ouverte). Envoyé : SteamID, version de l'app, jeu en cours,
// déjà visibles sur un profil Steam public. Réglages > Compte et données pour ne plus être visible.
const CANAL_PRESENCE = process.env.PSSN_PRESENCE || "https://ntfy.sh/pssn-passione-presence-7f3a9c2e41";
// Un signal toutes les 15 min (le relais gratuit limite le nombre de messages par jour) : au-delà de 33 min sans signal, l'app est considérée fermée.
const SIGNAL_MS = 15 * 60000, FRAIS_MS = 33 * 60000;
let dernierSignal = { t: 0, jeu: undefined };
async function signalerPresence(ferme = false) {
  if (!pret() || (!R.visibleApp && !ferme)) return;
  const jeuNom = jeu?.nom || null;
  if (!ferme && jeuNom === dernierSignal.jeu && Math.abs(Date.now() - dernierSignal.t) < SIGNAL_MS) return;
  dernierSignal = { t: Date.now(), jeu: jeuNom };
  try {
    await fetch(CANAL_PRESENCE, { method: "POST", signal: AbortSignal.timeout(ferme ? 1500 : 10000), headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ s: cfg.steamId, v: app.getVersion(), j: ferme ? null : jeuNom, f: ferme || undefined, an: 1 }) }); // an : cette app annonce ses succès elle-même
  } catch {} // pas grave : on réessaiera au prochain signal
}
// Tes succès, annoncés tout de suite sur le même canal (regroupés s'il en tombe plusieurs en 2 secondes).
let aAnnoncer = [], minuteurAnnonce = null;
function annoncerSucces(j, neufs) {
  if (!pret() || !R.visibleApp || j.de) return;
  const fini = j.succes.length > 0 && j.succes.every((x) => x.fait); // platine : l'annonce le dit aussi
  aAnnoncer.push(...neufs.map((x) => ({ a: j.id, i: x.id.slice(0, 100), n: String(x.nom).slice(0, 80), p: x.pct, q: x.quand || Math.floor(Date.now() / 1000) })));
  clearTimeout(minuteurAnnonce);
  minuteurAnnonce = setTimeout(() => {
    // 10 succès au plus par message : le relais refuse les messages de plus de 4 Ko
    while (aAnnoncer.length) {
      const u = aAnnoncer.splice(0, 10), dernier = !aAnnoncer.length;
      fetch(CANAL_PRESENCE, { method: "POST", signal: AbortSignal.timeout(10000), headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ s: cfg.steamId, v: app.getVersion(), j: j.nom.slice(0, 80), u, an: 1, ...(fini && dernier ? { f100: j.succes.length } : {}) }) }).catch(() => {});
    }
    dernierSignal = { t: Date.now(), jeu: j.nom }; // vaut aussi signal de présence
  }, 2000);
}
// Lecture en continu du canal : présence de tes amis et leurs succès annoncés, à la seconde.
const vusApp = {};
function majSurApp() {
  amis?.definirSurApp(Object.fromEntries(Object.entries(vusApp).filter(([, v]) => !v.ferme && Date.now() - v.t < FRAIS_MS).map(([k, v]) => [k, { depuis: v.t, version: v.version, jeu: v.jeu, annonce: v.annonce }])));
}
function traiterMessagePresence(m) {
  if (m.event !== "message" || !amis) return; // « open », « keepalive » : signes de vie du relais
  if (m.id) dernierMessage = m.id; // reprise après une coupure : à partir de là, sans relire ce qu'on a déjà vu
  let x; try { x = JSON.parse(m.message); } catch { return; }
  if (!/^\d{17}$/.test(x?.s) || x.s === cfg.steamId || !amis.etat().membres.includes(x.s)) return; // seulement tes amis suivis
  const t = (m.time || 0) * 1000;
  if (!vusApp[x.s] || t >= vusApp[x.s].t) vusApp[x.s] = { t, ferme: !!x.f, version: String(x.v || "").slice(0, 12), jeu: x.j ? String(x.j).slice(0, 80) : null, annonce: !!x.an || Array.isArray(x.u) };
  bravos.vuSurApp(x.s, x.v);
  if (Array.isArray(x.u)) amis.relayer(x.s, x.j ? String(x.j).slice(0, 80) : null, x.u.slice(0, 20).filter((u) => Number.isInteger(u?.a) && typeof u.i === "string")
    .map((u) => ({ appid: u.a, id: u.i.slice(0, 120), succes: String(u.n || u.i).slice(0, 120), pct: Number.isFinite(u.p) ? Math.max(0, Math.min(100, u.p)) : null, // jamais dans le futur
      quand: Math.min(Number(u.q) > 0 ? Math.floor(Number(u.q)) : Infinity, Math.floor(t / 1000)) })),
    Number.isInteger(x.f100) && x.f100 > 0 && x.f100 < 20000 ? x.f100 : 0);
  majSurApp();
}
let dernierMessage = null, bravos = null;
// Une connexion qui reste ouverte sur un canal du relais. depuis() : à partir de quel message reprendre.
function ecouterCanal(canal, depuis, traiter) {
  const e = { active: false, lancer: async () => {
    if (e.active || !pret()) return;
    e.active = true;
    // le relais envoie un signe de vie toutes les 45 s : 2 min de silence = connexion morte (PC sorti de veille…), on la refait
    const arret = new AbortController();
    let silence = setTimeout(() => arret.abort(), 120000);
    try {
      const r = await fetch(`${canal}/json?since=${depuis()}`, { signal: arret.signal });
      const lecteur = r.body.getReader(), decodeur = new TextDecoder();
      let tampon = "";
      for (;;) {
        const { value, done } = await lecteur.read();
        clearTimeout(silence); silence = setTimeout(() => arret.abort(), 120000);
        if (done) break;
        tampon += decodeur.decode(value, { stream: true });
        let i;
        if (tampon.length > 1e6) break; // le relais n'envoie que de petits messages : on se reconnecte
        while ((i = tampon.indexOf("\n")) >= 0) { const l = tampon.slice(0, i); tampon = tampon.slice(i + 1); try { traiter(JSON.parse(l)); } catch {} }
      }
    } catch {} // coupure réseau : on se reconnecte
    clearTimeout(silence); arret.abort();
    e.active = false;
    setTimeout(e.lancer, 20000);
  } };
  return e;
}
const ecoutePresence = ecouterCanal(CANAL_PRESENCE, () => dernierMessage || "35m", (m) => traiterMessagePresence(m));
// Bravos : un canal à part, pour que les anciennes versions ne les prennent pas pour des signaux de présence (voir bravo.js).
const CANAL_BRAVO = process.env.PSSN_BRAVO || "https://ntfy.sh/pssn-bravo-5c1e8b7d20";
const ecouteBravo = ecouterCanal(CANAL_BRAVO, () => bravos.depuis(), (m) => bravos.recevoir(m));
ipcMain.handle("bravo", (_, x) => (R.visibleApp ? bravos.envoyer(x || {}) : { erreur: "Active « Visible sur l'app » dans Réglages, Amis : un bravo passe par le même relais." }));
ipcMain.on("bravos-lire", () => envoyer("bravos", bravos.etat()));
// Entraide : pour chaque succès d'un jeu, quels amis l'ont déjà et lesquels le cherchent encore (réponses de Steam gardées 10 min).
ipcMain.handle("entraide", async (_, appid) => {
  const l = (amis?.quiAJeu(Number(appid)) || []).filter((a) => !a.suspect).slice(0, 20), succes = {};
  await Promise.all(l.map(async (a) => { for (const x of await succesJoueur(a.steamid, Number(appid))) (succes[x.apiname] ||= { ont: [], cherchent: [] })[x.achieved ? "ont" : "cherchent"].push(a.steamid); }));
  return { amis: Object.fromEntries(l.map((a) => [a.steamid, { nom: a.nom, avatar: a.avatar, enJeu: a.enJeu }])), succes };
});

// Trophée d'un ami : ce qu'il fallait faire, pris dans la liste de succès du jeu. Steam trop lent ou muet : l'alerte part sans.
let steamMuet = 0; // après une attente pour rien, les alertes suivantes n'attendent plus pendant une minute
async function decrireAmi(e) {
  if (e.platine || e.groupe) return e;
  const defs = await Promise.race([defsJeu(e.appid).catch(() => null), new Promise((ok) => setTimeout(ok, Date.now() < steamMuet ? 300 : 5000, "muet"))]);
  if (defs === "muet") { steamMuet = Date.now() + 60000; return e; }
  const s = defs?.find((x) => x.internal_name === e.id), fait = jeu?.id === e.appid && jeu.succes.some((x) => x.id === e.id && x.fait);
  if (!s) return e;
  return s.hidden && !fait ? { ...e, cachee: true } : { ...e, desc: (R.traduire && trads[s.localized_desc]) || s.localized_desc || "" };
}
// Réglages > Notifications : chaque type d'alerte d'ami peut être coupé.
function alerteVoulue(canal, e) {
  if (canal === "depasse") return R.alerteClassement;
  if (canal === "bravo") return R.alerteBravo;
  if (canal !== "ami-rare") return true;
  if (e.platine) return R.alertePlatine;
  const rare = e.pct != null && e.pct < R.seuil && !e.groupe;
  if (rare || e.ensemble) return (R.alerteRares && rare) || (R.alerteEnsemble && e.ensemble);
  return R.alerteTous; // trophée ordinaire (ou plusieurs d'un coup)
}
ipcMain.on("dossier-donnees", () => shell.openPath(BASE));
// Réglages > Discord : le lien du webhook est vérifié, gardé dans config.json, puis un message de test est publié.
ipcMain.handle("discord-lier", async (_, url) => {
  const u = String(url || "").trim();
  if (!discord.valide(u)) return { erreur: "Ce n'est pas un lien de webhook Discord. Il commence par https://discord.com/api/webhooks/ suivi de deux codes." };
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(10000) }); // un webhook valide se lit sans rien publier
    if (r.status === 404 || r.status === 401) return { erreur: "Discord ne connaît pas ce webhook : il a peut-être été supprimé. Demandes-en un nouveau." };
    if (!r.ok) return { erreur: "Discord ne répond pas correctement. Réessaie dans un instant." };
  } catch { return { erreur: "Discord est injoignable pour l'instant. Vérifie ta connexion internet." }; }
  cfg.discord = u;
  ecrireConfig({ discord: u });
  discord.test(moiPourDiscord());
  envoyer("reglages", reglagesPublics());
  return { ok: true };
});
// Bilan en image : copié dans le presse-papiers ou publié sur Discord.
ipcMain.handle("partager-image", async (_, { mode, image, titre }) => {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(image || ""));
  if (!m || m[1].length > 8e6) return false;
  const donnees = Buffer.from(m[1], "base64");
  if (mode === "discord") return discord.image(moiPourDiscord(), String(titre || "Mon bilan").slice(0, 100), donnees);
  // presse-papiers d'Electron 45 : comme celui des navigateurs (asynchrone, avec des ClipboardItem)
  return clipboard.write([new ClipboardItem({ "image/png": new Blob([donnees], { type: "image/png" }) })]).then(() => true, (e) => { noter(`Image non copiée : ${e.message}`); return false; });
});
ipcMain.handle("qui-a-jeu", (_, appid) => (amis ? amis.quiAJeu(Number(appid)) : []));
ipcMain.handle("discord-test", () => discord.test(moiPourDiscord()));
ipcMain.handle("discord-retirer", () => { delete cfg.discord; ecrireConfig({ discord: null }); envoyer("reglages", reglagesPublics()); return true; });

// Réglages > Notifications > Tester : un exemple de chaque, affiché même hors jeu.
// Rapport de diagnostic (Réglages > À propos) : tout ce qu'il faut pour comprendre un souci à distance, jamais la clé API.
const finDe = (f, n) => { try { return fs.readFileSync(f, "utf8").trimEnd().split("\n").slice(-n).join("\n"); } catch { return "(vide)"; } };
const ilYa = (t) => (t ? `il y a ${Math.round((Date.now() - t) / 60000)} min` : "jamais");
function diagnostic() {
  const e = amis?.etat() || { membres: [], profils: {}, scores: {}, presence: {}, surApp: {} };
  const { apiKey, steamId, raccourcis, fenetre, ...autres } = cfg;
  const lignes = [
    `PSSN Achievement Tracker ${app.getVersion()}${EMBALLEE ? "" : " (mode dossier)"} · Windows ${os.release()} · ${new Date().toLocaleString("fr-FR")}`,
    `Compte : ${steamId || "aucun"} · clé API ${cfg.apiKey ? "présente" : "absente"} · dossier Steam ${dossierStats && fs.existsSync(dossierStats) ? "trouvé" : "introuvable"}`,
    `Jeu : ${jeu ? `${jeu.nom} (${jeu.id}), ${jeu.succes.filter((x) => x.fait).length}/${jeu.succes.length}` : appid ? `appid ${appid} sans succès` : "aucun"} · surveillance ${powershell && powershell.exitCode === null ? "active" : "par reg query"}${relancesPs ? ` (${relancesPs} relance(s))` : ""}`,
    `Overlay : ${masqueFini ? "fermé (jeu déjà à 100 %)" : masque ? "masqué (F9)" : "affiché"} · notifs ${R.notifs} · alertes amis : tous ${R.alerteTous ? "oui" : "non"}, rares ${R.alerteRares ? "oui" : "non"}, même jeu ${R.alerteEnsemble ? "oui" : "non"}, 100 % ${R.alertePlatine ? "oui" : "non"}, classement ${R.alerteClassement ? "oui" : "non"}`,
    `Discord : ${discord.valide(cfg.discord) ? "salon relié" : "pas relié"} · Classements : ${dernierPassione ? "calculé" : "pas encore calculé"}`,
    `Relais : écoute ${ecoutePresence.active ? "active" : "coupée"} · visible sur l'app ${R.visibleApp ? "oui" : "non"} · dernier signal envoyé ${ilYa(dernierSignal.t)}`,
    `Mise à jour : ${majPrete ? `${majPrete} prête` : majEtat ? `${majEtat.quoi} ${ilYa(majEtat.date)}` : "pas vérifiée"}`,
    `Réglages : ${JSON.stringify(R)}`,
    `Autres clés de config : ${Object.keys(autres).join(", ")}`,
    "",
    `Amis suivis (${e.membres.length}) :`,
    ...e.membres.map((id) => { const p = e.presence?.[id], a = e.surApp?.[id], sc = e.scores?.[id];
      return `- ${e.profils[id]?.nom || "?"} (${id}) : ${p ? (p.jeu ? `en jeu (${p.jeu})` : p.statut ? "en ligne" : "hors ligne") : "statut inconnu"}${a ? ` · sur l'app ${a.version || ""}` : ""} · ${sc?.erreur ? `erreur : ${sc.erreur}` : sc ? `${sc.points} pts (calculé ${ilYa(sc.date)})` : "score pas calculé"}`; }),
    "",
    "Journal de l'app :", finDe(JOURNAL_APP, 40), "",
    "Journal des amis :", finDe(path.join(DONNEES, "journal-amis.txt"), 40),
  ];
  return lignes.join("\n").replaceAll(cfg.apiKey || "\u0000", "[clé masquée]").replaceAll(cfg.discord || "\u0000", "[lien Discord masqué]");
}
// erreurs des fenêtres (F6, overlay) : voir la fin de ui.js
ipcMain.on("erreur-fenetre", (_, x) => { const e = { name: String(x?.name || "Erreur"), message: String(x?.message || ""), stack: String(x?.stack || "") }, ou = String(x?.ou || "fenêtre").slice(0, 30);
  noter(`Erreur (${ou}) : ${nettoyerRapport(e.stack || e.message, 800)}`); rapports.signaler(e, { ou, geree: false }); });
// « Signaler un souci » : part tout de suite, parce que la personne vient de le demander ; même filtre que les rapports automatiques
ipcMain.handle("signaler", async (_, texte) => {
  if (!EMBALLEE && !process.env.PSSN_SENTRY) return { ok: false };
  const ok = await rapports.manuel(String(texte || "").slice(0, 500), { reglages: JSON.stringify(R), cle: !!cfg.apiKey, dossierSteam: !!(dossierStats && fs.existsSync(dossierStats)), jeu: jeu ? jeu.id : 0, jeuxBibliotheque: biblio?.length || 0, amisSuivis: amis?.etat().membres.length || 0, maj: majEtat?.quoi || "" });
  envoyer("reglages", reglagesPublics());
  return { ok, id: numeroRapport() };
});
app.on("child-process-gone", (_, d) => { if (d.reason === "clean-exit" || d.reason === "killed") return; noter(`Processus ${d.type} arrêté : ${d.reason} (${d.exitCode})`); rapports?.signaler({ name: "ProcessusArrêté", message: `${d.type} : ${d.reason}` }, { geree: false, ou: "processus", details: { code: d.exitCode } }); });
ipcMain.on("copier", (_, texte) => Promise.resolve(clipboard.writeText(String(texte).slice(0, 2000))).catch((e) => noter(`Copie impossible : ${e.message}`)));
ipcMain.handle("diagnostic", async () => { try { const t = diagnostic(); await clipboard.writeText(t); return t; } catch (e) { noter(`Rapport impossible : ${e.message}`); return false; } });

// Les fenêtres n'affichent que les pages de l'app : un lien part dans le navigateur (https seulement), toute autre navigation
// (fichier déposé sur la fenêtre, dossier réseau…) est bloquée, et aucune autorisation (micro, caméra, position…) n'est accordée.
const PAGES_APP = require("url").pathToFileURL(__dirname).href + "/";
app.on("web-contents-created", (_, wc) => {
  let plantages = [];
  wc.on("render-process-gone", (_, d) => { if (d.reason === "clean-exit" || quitte) return;
    plantages = [...plantages.filter((t) => Date.now() - t < 600000), Date.now()];
    if (plantages.length <= 3) setTimeout(() => { if (!wc.isDestroyed()) wc.reload(); }, 1000); // l'overlay et la fenêtre reviennent tout seuls ; au 4e plantage en 10 minutes, on n'insiste pas
    if (d.reason === "killed") return; noter(`Fenêtre arrêtée : ${d.reason} (${d.exitCode})`); rapports?.signaler({ name: "FenêtreArrêtée", message: d.reason }, { geree: false, ou: "fenêtre", details: { code: d.exitCode } }); });
  wc.on("will-navigate", (e, url) => { if (!url.startsWith(PAGES_APP)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  wc.on("will-attach-webview", (e) => e.preventDefault());
  wc.session.setPermissionRequestHandler((_, __, repondre) => repondre(false));
  wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: "deny" }; });
});

app.on("second-instance", () => ouvrirPage()); // double-clic sur le raccourci alors que l'app tourne déjà
if (process.platform === "win32") app.setAppUserModelId("Passione.PSSNAchievementTracker");

app.whenReady().then(async () => {
  // Première ouverture après une mise à jour : F6 annonce les nouveautés de cette version.
  if (pret() && cfg.versionVue !== app.getVersion()) { if (cfg.versionVue) nouvelleVersion = app.getVersion(); ecrireConfig({ ...reglagesChoisis(), nouveautesAVoir: nouvelleVersion, versionVue: (cfg.versionVue = app.getVersion()) }); }
  const steam = process.env.PSSN_STEAM || /SteamPath\s+REG_SZ\s+(.+)/.exec(await reg("SteamPath"))?.[1]?.trim() || "C:\\Program Files (x86)\\Steam";
  dossierSteam = steam;
  dossierStats = path.join(steam, "appcache", "stats");

  win = new BrowserWindow({
    transparent: true, frame: false, alwaysOnTop: true, skipTaskbar: true,
    focusable: false, resizable: false, show: false, hasShadow: false,
    webPreferences: FENETRE_SURE,
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true); // les clics passent au jeu
  placerOverlay();
  win.loadFile(path.join(__dirname, "overlay.html"));
  win.webContents.on("did-finish-load", () => { seulToast = null; placerOverlay(); win.webContents.send("reglages", reglagesPublics()); majVisibilite(); }); // overlay rechargé : il repart sans « notification seule »

  lierToutes();

  reglerCompagnon();
  screen.on("display-added", placerOverlay);
  screen.on("display-removed", placerOverlay);
  screen.on("display-metrics-changed", () => { placerOverlay(); placerNotifs(); }); // un jeu change la définition de l'écran : l'overlay reste dans son coin

  // Ancien lancement avec Windows (sans --demarrage) : on le remplace pour que l'app reste discrète au démarrage du PC.
  if (app.getLoginItemSettings(ANCIEN_DEMARRAGE).openAtLogin) {
    app.setLoginItemSettings({ openAtLogin: false, ...ANCIEN_DEMARRAGE });
    app.setLoginItemSettings({ openAtLogin: true, ...DEMARRAGE });
  }
  tray = new Tray(nativeImage.createFromPath(ICONE));
  tray.setToolTip("PSSN Achievement Tracker");
  tray.on("click", basculerDetails);
  menuTray();
  // les alertes d'amis se montrent quelques secondes même si l'overlay est masqué (comme tes propres déblocages)
  let suite = Promise.resolve();
  envoyerAmis = (canal, donnee) => {
    if (!alerteVoulue(canal, donnee)) return; // type d'alerte coupé dans Réglages > Notifications
    if (canal === "ami-rare" && absent()) manquees.amis += donnee.groupe || 1;
    if (canal !== "ami-rare") return envoyer(canal, donnee);
    suite = suite.then(() => decrireAmi(donnee)).then((e) => envoyer(canal, e)).catch((e) => noter(`Alerte d'ami perdue : ${e.message}`)); // une à la fois : l'ordre reste le bon
  };
  amis = creerAmis({ cfg, dossier: DONNEES, envoyer: envoyerAmis, totauxMoi, seuil: () => R.seuil, jeuEnCours: () => jeu?.id || 0 });
  bravos = creerBravos({ dossier: DONNEES, moi: () => cfg.steamId, membres: () => amis.etat().membres, change: () => envoyer("bravos", bravos.etat()),
    publier: async (x) => {
      const poster = (entetes) => fetch(CANAL_BRAVO, { method: "POST", signal: AbortSignal.timeout(10000), headers: { "Content-Type": "text/plain", ...entetes }, body: JSON.stringify(x) }).then((r) => r.ok, () => false);
      const ok = await poster({});
      if (ok) for (const In of ["11h", "22h"]) poster({ In }); // le relais n'oublie qu'après 12 h : deux copies programmées, pour l'ami qui n'ouvre l'app que le lendemain (les doublons sont écartés à l'arrivée)
      return ok;
    },
    possede: (appid) => jeu?.id === appid || (biblio || []).some((g) => g.appid === appid),
    succesMoi: async (appid, id) => {
      const local = jeu?.id === appid && !jeu.de && jeu.succes.find((x) => x.id === id && x.fait); // partie en cours : lu sur ce PC, sans attendre Steam
      if (local) return { nom: local.nom, quand: local.quand || Date.now() / 1000, jeu: jeu.nom };
      const chercher = async () => (await succesJoueur(cfg.steamId, appid)).find((x) => x.apiname === id && x.achieved);
      let s = await chercher();
      if (!s) { cacheSuccesJoueur.delete(`${cfg.steamId}:${appid}`); s = await chercher(); } // la réponse gardée datait peut-être d'avant ce succès
      return s ? { nom: s.name || id, quand: s.unlocktime, jeu: (biblio || []).find((g) => g.appid === appid)?.nom || "" } : null;
    },
    notifier: (b) => { const p = amis.etat().profils; envoyerAmis("bravo", { ...b, noms: b.de.map((id) => p[id]?.nom || "Un ami"), avatar: p[b.de[0]]?.avatar }); } });
  if (pret()) demarrerSuivi();

  surveillerPremierPlan();
  surveillerStats();
  if (!EMBALLEE) surveillerFichiers(); // rechargement à chaud : seulement en mode dossier (développement)
  preparerMisesAJour();
  let demarre = false;
  win.webContents.on("did-finish-load", () => {
    if (demarre) return envoyerJeu(); // rechargement de l'affichage : on renvoie l'état
    demarre = true;
    console.log("✅ PSSN Achievement Tracker tourne. Lance un jeu Steam.  F6 détails · F9 overlay · F10 succès cachés");
    tick();
    setInterval(tick, 3000); // filet de sécurité ; le changement de jeu est normalement détecté tout de suite
    // Lancé à la main (raccourci, .vbs) : on ouvre F6 tout de suite. Sinon elle est préparée cachée, pour qu'F6 s'ouvre sans attendre.
    if ((!process.argv.includes("--demarrage") && !relance) || !pret()) basculerDetails(); // pas encore configuré : l'assistant s'ouvre
    else creerDetails(false);
  });
});

app.on("will-quit", () => globalShortcut.unregisterAll());
process.on("SIGTERM", () => quitter()); // arrêt demandé par le système : même fermeture propre que « Quitter »

// « --verifier » : GitHub lance l'app construite, sous Windows, avant de la publier. Si les deux fenêtres ne s'affichent pas
// (ou si leur bac à sable manque), la publication est annulée : une version qui ne démarre pas n'arrive jamais chez vous.
if (process.argv.includes("--verifier")) app.whenReady().then(async () => {
  const saine = (w) => !!w && w.webContents.executeJavaScript("typeof pont === 'object' && typeof require === 'undefined' && typeof (window.rendre || window.rendu) === 'function' && document.body.textContent.trim().length > 0").catch(() => false);
  for (let k = 0; k < 40; k++) {
    await new Promise((ok) => setTimeout(ok, 1000));
    if (win && !details) creerDetails(false);
    if ((await saine(win)) && (await saine(details))) { console.log("Vérification : l'app démarre bien"); return app.exit(0); }
  }
  console.log(`Vérification ratée : overlay ${await saine(win)}, fenêtre ${await saine(details)}`);
  app.exit(1);
});
