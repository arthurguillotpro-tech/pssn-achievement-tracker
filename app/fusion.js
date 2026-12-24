// Fusionne les sources d'un jeu en une seule liste de succès. Test : `node app/fusion.js`
// defs  : IPlayerService/GetGameAchievements (noms, descriptions même cachées, % mondial)
// joueur : ISteamUserStats/GetPlayerAchievements (ce que tu as débloqué)
// extra :
//   locaux      Map id -> date, lue dans le fichier de Steam sur ton disque (à jour à la seconde)
//   infos       id -> { nomEn, desc, fr } lu dans le schéma local (secours si Steam ne donne pas de description)
//   aides       id -> astuce (texte) ou { texte, ratable } écrit dans donnees/aides.json
//   progression Map id -> valeur actuelle du compteur ; depart : Map id -> valeur au lancement du jeu (compteur de session)
const { palierDe, pointsDe } = require("./trophees");
const ICONES = "https://shared.akamai.steamstatic.com/community_assets/images/apps/"; // nouvelle adresse Steam, marche aussi pour les anciens jeux

function fusion(appid, defs, joueur, extra = {}) {
  const { locaux = new Map(), infos = {}, aides = {}, progression = new Map(), depart = new Map() } = extra;
  const etat = Object.fromEntries(joueur.map((a) => [a.apiname, a]));
  return defs
    .filter((d) => !d.archived)
    .map((d) => {
      const id = d.internal_name;
      const j = etat[id] || {};
      const aide = typeof aides[id] === "string" ? { texte: aides[id] } : aides[id] || {};
      const pct = d.player_percent_unlocked != null ? Number(d.player_percent_unlocked) : null;
      const max = Number(d.max_progress_int) || 0;
      return {
        id,
        nom: d.localized_name || infos[id]?.nomEn || id,
        nomEn: infos[id]?.nomEn || d.localized_name || id,
        desc: d.localized_desc || infos[id]?.desc || "",
        aide: aide.texte || "",
        ratable: !!aide.ratable,
        ratablePerso: !!aide.perso, // marqué ratable par toi dans l'app, pas par un guide
        traduit: infos[id] ? infos[id].fr !== false : true, // faux si Steam n'a pas de texte français officiel pour ce succès
        cache: !!d.hidden,
        fait: j.achieved === 1 || locaux.has(id),
        quand: j.unlocktime || locaux.get(id) || 0,
        icon: ICONES + appid + "/" + d.icon,
        icongray: ICONES + appid + "/" + d.icon_gray,
        pct,
        palier: palierDe(pct),
        points: pointsDe(pct),
        // Compteur (« marquez 100 buts ») : valeur réelle lue dans les fichiers de Steam, et ce qui a été gagné depuis le lancement du jeu.
        progres: progression.has(id) && max > 1
          ? { actuel: Math.min(progression.get(id), max), max, session: Math.max(0, progression.get(id) - (depart.get(id) ?? progression.get(id))) }
          : null,
      };
    });
}

// Succès faits dans `apres` mais pas dans `avant`.
function nouveaux(avant, apres) {
  const dejaFaits = new Set(avant.filter((s) => s.fait).map((s) => s.id));
  return apres.filter((s) => s.fait && !dejaFaits.has(s.id));
}

module.exports = { fusion, nouveaux };

if (require.main === module) {
  const assert = require("assert");
  const defs = [
    { internal_name: "A", localized_name: "Alpha", localized_desc: "fais A", hidden: false, icon: "a.jpg", icon_gray: "ag.jpg", player_percent_unlocked: "40.5" },
    { internal_name: "B", localized_name: "Beta", localized_desc: "", hidden: true, icon: "b.jpg", icon_gray: "bg.jpg", player_percent_unlocked: "2.5" },
    { internal_name: "C", localized_name: "Gamma", localized_desc: "marque 30 buts", icon: "c.jpg", icon_gray: "cg.jpg", player_percent_unlocked: "0.5", max_progress_int: 30 },
    { internal_name: "OLD", localized_name: "Retiré", archived: true },
  ];
  const v1 = fusion(7, defs, [{ apiname: "A", achieved: 1, unlocktime: 10 }, { apiname: "B", achieved: 0 }]);
  assert.strictEqual(v1.length, 3, "succès archivés ignorés");
  assert.deepStrictEqual(v1[0], {
    id: "A", nom: "Alpha", nomEn: "Alpha", desc: "fais A", aide: "", ratable: false, ratablePerso: false, traduit: true, cache: false, fait: true, quand: 10,
    icon: ICONES + "7/a.jpg", icongray: ICONES + "7/ag.jpg", pct: 40.5, palier: "bronze", points: 10, progres: null,
  });
  assert.deepStrictEqual([v1[1].fait, v1[1].desc, v1[1].palier, v1[1].points], [false, "", "saphir", 100]);
  // Le fichier local débloque B avant l'API, donne la description manquante ; aides.json ajoute l'astuce et le marque ratable.
  const v2 = fusion(7, defs, [{ apiname: "A", achieved: 1 }], {
    locaux: new Map([["B", 99]]), infos: { B: { desc: "secret", nomEn: "Beta EN", fr: false } }, aides: { B: { texte: "astuce", ratable: true }, A: "simple" },
    progression: new Map([["C", 23]]), depart: new Map([["C", 18]]),
  });
  assert.deepStrictEqual([v2[1].fait, v2[1].quand, v2[1].desc, v2[1].nomEn, v2[1].aide, v2[1].ratable, v2[1].traduit], [true, 99, "secret", "Beta EN", "astuce", true, false]);
  assert.strictEqual(v2[0].aide, "simple", "ancien format d'astuce (texte seul)");
  assert.deepStrictEqual(v2[2].progres, { actuel: 23, max: 30, session: 5 });
  assert.deepStrictEqual(nouveaux(v1, v2).map((s) => s.id), ["B"]);
  console.log("✅ Tests OK");
}
