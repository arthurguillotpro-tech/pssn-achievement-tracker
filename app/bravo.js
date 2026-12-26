// Bravos : féliciter un ami pour un succès, en un clic. Passe par un canal public à part (ntfy.sh), sans aucun texte libre :
// { s: qui félicite, d: qui est félicité, a: jeu, i: succès }. Tout le monde peut y écrire : on ne montre un bravo que s'il vient
// d'un ami suivi, m'est adressé, et porte sur un succès que j'ai vraiment eu ces 14 derniers jours (vérifié chez Steam).
const fs = require("fs");
const path = require("path");
const ecrireSur = require("./ecrire");
const JOUR = 86400000;

// succesMoi(jeu, succès) : { nom, quand, jeu } si je l'ai, null sinon ; erreur si Steam ne répond pas. possede(jeu) : j'ai ce jeu, sans rien demander à Steam.
module.exports = function creerBravos({ dossier, moi, membres, possede, succesMoi, publier, notifier, change = () => {}, regroupement = 3000, delais = [60000, 300000, 1800000] }) {
  const FICHIER = path.join(dossier, "bravos.json");
  let d = { envoyes: {}, recus: {}, app: {}, dernier: null }; // clés « ami:jeu:succès » -> date ; app : amis dont l'app sait recevoir un bravo
  try { d = { ...d, ...JSON.parse(fs.readFileSync(FICHIER, "utf8")) }; } catch {}
  const sauver = () => {
    for (const k of ["envoyes", "recus"]) d[k] = Object.fromEntries(Object.entries(d[k]).sort((a, b) => b[1] - a[1]).slice(0, 500));
    try { ecrireSur(FICHIER, JSON.stringify(d)); } catch {} // fichier bloqué : au pire un bravo pourra repartir une 2e fois
  };
  const etat = () => ({ envoyes: Object.keys(d.envoyes), app: Object.keys(d.app).filter((id) => Date.now() - d.app[id] < 30 * JOUR) });
  const recents = (o, garde = () => true) => Object.entries(o).filter(([k, t]) => Math.abs(Date.now() - t) < JOUR && garde(k)).length;

  // Un ami vu sur l'app, en 1.7 ou plus : il peut recevoir un bravo.
  function vuSurApp(id, version) {
    const [a, b] = String(version).split(".").map(Number);
    if (!(a > 1 || (a === 1 && b >= 7)) || Date.now() - (d.app[id] || 0) < JOUR) return;
    d.app[id] = Date.now(); sauver(); change();
  }

  const enRoute = new Map(); // double clic : les deux attendent la même réponse
  function envoyer(x) {
    const cle = `${x.de}:${x.appid}:${x.id}`;
    if (!enRoute.has(cle)) enRoute.set(cle, partir(x, cle).finally(() => enRoute.delete(cle)));
    return enRoute.get(cle);
  }
  async function partir({ de, appid, id }, cle) {
    if (!membres().includes(de) || !Number.isInteger(appid) || typeof id !== "string" || !id || id.length > 120) return { erreur: "Ce succès ne peut pas recevoir de bravo." };
    if (d.envoyes[cle]) return { ok: true };
    if (recents(d.envoyes) >= 20) return { erreur: "20 bravos aujourd'hui, c'est le maximum. Reviens demain !" };
    d.envoyes[cle] = Date.now(); // noté tout de suite : compte dans les 20 du jour
    if (!(await publier({ s: moi(), d: de, a: appid, i: id }))) { delete d.envoyes[cle]; change(); return { erreur: "Le bravo n'est pas parti. Vérifie ta connexion." }; }
    sauver(); change();
    return { ok: true };
  }

  const groupes = new Map(); // plusieurs amis pour le même succès : une seule notification
  const enCours = new Set(); // bravos en train d'être vérifiés
  let lu = d.dernier, controles = [];
  // Steam publie parfois un succès avec retard, ou ne répond pas : on redemande après 1, 5 puis 30 minutes avant d'abandonner.
  async function verifier(x, cle, essai = 0) {
    controles = controles.filter((t) => Date.now() - t < 3600000);
    const s = controles.length >= 60 ? null : (controles.push(Date.now()), await succesMoi(x.a, x.i).catch(() => null)); // 60 vérifications par heure : personne ne peut faire travailler Steam avec ma clé
    if (!s && essai < delais.length) return void setTimeout(() => verifier(x, cle, essai + 1), delais[essai]).unref?.();
    enCours.delete(cle);
    if (s && Date.now() / 1000 - s.quand < 14 * 86400 && recents(d.recus, (k) => k.startsWith(`${x.s}:`)) < 10) {
      d.recus[cle] = Date.now();
      const g = `${x.a}:${x.i}`, qui = groupes.get(g);
      if (qui) qui.push(x.s);
      else { groupes.set(g, [x.s]); setTimeout(() => { const de = groupes.get(g); groupes.delete(g); notifier({ appid: x.a, id: x.i, succes: s.nom, jeu: s.jeu, de }); }, regroupement); }
    }
    if (!enCours.size) d.dernier = lu; // app fermée pendant une vérification : ces messages seront relus au prochain lancement
    sauver();
  }
  async function recevoir(m) {
    if (m?.event !== "message") return;
    if (typeof m.id === "string" && m.id.length < 40) lu = m.id; // reprise après une coupure, sans relire
    let x; try { x = JSON.parse(m.message); } catch { return; }
    if (x?.d !== moi() || !membres().includes(x.s) || !Number.isInteger(x.a) || typeof x.i !== "string" || x.i.length > 120 || !possede(x.a)) return;
    const cle = `${x.s}:${x.a}:${x.i}`;
    if (d.recus[cle] || enCours.has(cle) || enCours.size >= 50) return;
    enCours.add(cle);
    return verifier(x, cle);
  }
  return { etat, envoyer, recevoir, vuSurApp, depuis: () => lu || "12h" }; // ntfy.sh garde les messages 12 h
};
