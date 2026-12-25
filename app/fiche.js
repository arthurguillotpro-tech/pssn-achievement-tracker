// Fiche 100 % d'un jeu, tirée des textes de ses succès (en anglais si possible : c'est la langue d'origine des jeux).
// Rien ne vient d'un site extérieur : c'est une estimation, et chaque conclusion dit sur quels succès elle s'appuie.
//   etiquettes  id -> ["ligne", "difficulte", ...]
//   parties     { min, raisons: [{ texte, ids }], note? } : nombre de parties probable pour le 100 %
//   difficulte  1 à 10, d'après la rareté des succès
//   plan        étapes conseillées : [{ cle, titre, ids }] (les succès déjà faits n'y sont pas)

const ETIQUETTES = {
  ligne: { nom: "En ligne", aide: "Demande de jouer en ligne ou avec d'autres joueurs" },
  difficulte: { nom: "Difficulté", aide: "Demande une difficulté précise" },
  contrainte: { nom: "Contrainte", aide: "Partie avec une restriction : sans mourir, sans améliorer, sans soin…" },
  chrono: { nom: "Chrono", aide: "À faire en un temps limité" },
  fin: { nom: "Fin", aide: "Lié à une fin ou à une route de l'histoire" },
  ngplus: { nom: "Nouvelle partie +", aide: "Demande de recommencer le jeu" },
  collection: { nom: "Collection", aide: "Trouver ou ramasser tous les objets d'un type" },
  grind: { nom: "Long", aide: "Demande de répéter une action de nombreuses fois" },
  histoire: { nom: "Histoire", aide: "Avancer ou finir l'histoire" },
  ratable: { nom: "Ratable", aide: "Peut se rater définitivement si tu avances trop" },
};

// difficultés connues, de la plus facile à la plus dure (le rang sert à savoir laquelle est la plus haute)
const NIVEAUX = ["very easy", "story", "casual", "easy", "assisted", "normal", "standard", "medium", "veteran", "hard", "harder", "expert", "very hard",
  "professional", "insane", "nightmare", "brutal", "extreme", "realistic", "survivor", "grounded", "hardcore", "legendary", "master", "critical", "crushing",
  "deadly", "impossible", "ultimate", "ultra", "inferno", "hell", "madness", "apocalypse", "god", "infinity",
  "facile", "difficile", "très difficile", "cauchemar", "extrême", "légendaire", "ultime", "infernal"];
const reNiveau = new RegExp(`\\b(${NIVEAUX.map((n) => n.replace(/ /g, "\\s+")).join("|")})\\b(?=[^.]*\\b(difficult[yé]|mode|setting)\\b|\\s*(difficult[yé]|mode)\\b)`, "i");
const reNiveauSeul = new RegExp(`\\b(on|in|en|au mode|en mode|en difficulté)\\s+["'«]?\\s*(${NIVEAUX.map((n) => n.replace(/ /g, "\\s+")).join("|")})\\b`, "i");

const RE = {
  ligne: /\b(online|multiplayer|multi-player|co-?op(erative)?|pvp|ranked|matchmaking|lobby|versus|other players?|another player|with a friend|en ligne|multijoueur|coopération|contre d'autres joueurs)\b/i,
  difficulte: /\b(difficulty|difficulté)\b/i,
  cumul: /\b(or (higher|above|harder)|any difficulty|ou (supérieure?|plus)|n'importe quelle difficulté)\b/i,
  fini: /\b(complete|completed|finish|finished|beat|beaten|clear|cleared|win)\b[^.]{0,40}\b(the game|game|the story|story( mode)?|the campaign|campaign|main story|all (chapters|missions|levels|stages|acts))\b|\b(terminer|termine|terminez|finir|finis|finissez|achever|boucler)\b[^.]{0,30}\b(le jeu|l'histoire|la campagne|tous les (chapitres|niveaux))\b|^(clear|complete|beat) (on|in)\b/i,
  contrainte: /\b(without|no (damage|deaths?|dying|healing|heals?|upgrades?|saves?|saving|kills?|continues?|items?|hits?)|never (die|dying|use|using|upgrad\w*|heal\w*|sav\w*|get hit)|only (using|with|use)|deathless|pacifist|flawless|in one sitting|single life|one life|permadeath|ironman|sans (mourir|mort|dégâts|soin|améliorer|amélioration|sauvegarder|tuer|utiliser)|une seule vie)\b/i,
  chrono: /\b(under|within|in less than|less than|en moins de)\s+\d+(\.\d+)?\s*(h|hrs?|hours?|minutes?|mins?|heures?)\b|\bspeed ?run\b/i,
  fin: /\b(endings?|routes?|(good|bad|true|secret|golden|normal|alternate|happy|sad|best|worst) end\b|la (bonne|mauvaise|vraie|véritable) fin|toutes les fins|les fins)\b/i,
  // « New Game + » écrit en toutes lettres : fiable même dans le nom du succès
  ngplus: /\b(new game ?\+|ng ?\+|new game plus|nouvelle partie ?\+)|\bnew game plus\b/i,
  // le reste seulement dans la description : les noms sont souvent des jeux de mots (« Third Time's a Charm » = améliorer 3 fois)
  ngplusDesc: /\b(second|third|2nd|3rd|another) (playthrough|play-through|cycle|journey)\b|\b(complete|finish|beat|clear) the (game|story|campaign) (a |for the )?(second|third|2nd|3rd) time\b|\bjourney 2\b|\b(deuxième|seconde|troisième) partie\b|\bterminer le jeu (une )?(deuxième|seconde|troisième) fois\b/i,
  collection: /\b(all|every|each)\b[^.]{0,40}\b(collectibles?|secrets?|items?|chests?|cards?|pieces?|journals?|notes?|letters?|treasures?|tokens?|records?|outfits?|costumes?|weapons?|relics?|artifacts?|feathers?|orbs?|coins?|gems?|trophies|documents?|files?|photos?|figurines?|toys?)\b|\b(collect|find) (all|every)\b|\b(tous les|toutes les)\b[^.]{0,30}\b(objets|secrets|collectibles|trésors|documents|cartes|armes|tenues|lettres|notes)\b/i,
  histoire: /\b(chapter|act|episode|mission|prologue|epilogue|story|chapitre|acte|épisode|prologue|épilogue|histoire)\b|\b(defeat|beat|kill) (the )?(final )?boss\b/i,
  perso: /\b(?:as|with|en tant que|avec)\s+([A-Z][\w'-]+)\b/,
};

const MOTS_COURANTS = /^(the|all|any|every|each|only|less|more|full|max|maximum|minimal|zero|one|two|three|your|his|her|their|friends?|allies|rank|grade|les|une|des|tous|toutes|chaque|seulement|moins|plus)$/i;
function niveauDe(t) {
  const m = reNiveauSeul.exec(t) || reNiveau.exec(t);
  if (!m) return null;
  const nom = (m[2] && NIVEAUX.some((n) => new RegExp(`^${n}$`, "i").test(m[2].replace(/\s+/g, " "))) ? m[2] : m[1]).toLowerCase().replace(/\s+/g, " ");
  return NIVEAUX.includes(nom) ? nom : null;
}
const rangNiveau = (n) => NIVEAUX.indexOf(n);

// grands nombres (« tue 1 000 ennemis ») sauf les années et les nombres collés à une unité de temps ou de points
function grandNombre(t) {
  for (const m of t.matchAll(/\b\d{1,3}(?:[,.\s]\d{3})+\b|\b\d{3,}\b/g)) {
    const n = Number(m[0].replace(/[,.\s]/g, ""));
    const avant = t.slice(Math.max(0, m.index - 20), m.index); // « combo de 100 », « niveau 100 », « score de 500 » : un palier, pas du farm
    if (n >= 100 && !(n >= 1900 && n <= 2100) && !/^\s*(%|points?|pts|score|xp)/i.test(t.slice(m.index + m[0].length)) && !/(combo|level|niveau|rank|rang|score|streak|série)( of| de)?\s*$/i.test(avant)) return n;
  }
  return 0;
}

// succes : [{ id, nom, desc, pct, fait, ratable }] ; textes : id -> { nom, desc } en anglais (optionnel) ; reglage : { parties, note } de aides.json
function analyser(succes, textes = {}, reglage = null) {
  const etiquettes = {}, infos = {};
  for (const s of succes) {
    const en = textes[s.id] || {};
    const t = `${en.nom || ""}. ${en.desc || ""}. ${s.nom || ""}. ${s.desc || ""}`;
    const desc = `${en.desc || ""}. ${s.desc || ""}`;
    const e = new Set();
    if (RE.ligne.test(t)) e.add("ligne");
    const fini = RE.fini.test(desc);
    const niveau = niveauDe(desc);
    if (niveau || (RE.difficulte.test(desc) && fini)) e.add("difficulte");
    if (RE.contrainte.test(desc)) e.add("contrainte");
    if (RE.chrono.test(desc)) e.add("chrono");
    if (RE.fin.test(t)) e.add("fin");
    if (RE.ngplus.test(t) || RE.ngplusDesc.test(desc)) e.add("ngplus");
    if (RE.collection.test(desc)) e.add("collection");
    if (grandNombre(desc) >= 100 && !e.has("collection")) e.add("grind");
    if (fini || RE.histoire.test(desc)) e.add("histoire");
    if (s.ratable) e.add("ratable");
    etiquettes[s.id] = [...e];
    const perso = fini ? (RE.perso.exec(en.desc || "") || RE.perso.exec(s.desc || ""))?.[1] : null;
    // personnage : un nom propre après « as / with » (« Finish the game as Leon »), pas une difficulté ni un mot courant
    const persoOk = perso && perso.length > 2 && !NIVEAUX.includes(perso.toLowerCase()) && !MOTS_COURANTS.test(perso);
    infos[s.id] = { fini, niveau, cumul: RE.cumul.test(desc), perso: persoOk ? perso : null };
  }

  // ----- nombre de parties -----
  const raisons = [];
  const avec = (cle) => succes.filter((s) => etiquettes[s.id].includes(cle));
  const fins = avec("fin").filter((s) => !/\b(all endings|every ending|toutes les fins)\b/i.test(`${textes[s.id]?.desc || ""} ${s.desc}`));
  const contraintes = succes.filter((s) => etiquettes[s.id].includes("contrainte") && infos[s.id].fini);
  const niveauxLibres = [...new Set(succes.filter((s) => infos[s.id].fini && infos[s.id].niveau && !etiquettes[s.id].includes("contrainte") && !infos[s.id].cumul).map((s) => infos[s.id].niveau))]
    .sort((a, b) => rangNiveau(a) - rangNiveau(b));
  const persos = [...new Set(succes.filter((s) => infos[s.id].perso).map((s) => infos[s.id].perso))];
  let min = 1;
  if (contraintes.length) {
    min += 1;
    raisons.push({ texte: `${contraintes.length > 1 ? "Des succès demandent" : "Un succès demande"} de finir le jeu avec une contrainte : à faire dans une partie à part, en général sans viser le reste.`, ids: contraintes.map((s) => s.id) });
  }
  // finir le jeu en un temps limité : une partie rapide à part, sauf si elle peut se faire avec celle à contraintes
  const chronos = succes.filter((s) => infos[s.id].fini && etiquettes[s.id].includes("chrono") && !etiquettes[s.id].includes("contrainte"));
  if (chronos.length) {
    if (!contraintes.length) min += 1;
    raisons.push({ texte: contraintes.length ? "Un succès demande de finir le jeu vite : ça se combine souvent avec la partie à contraintes, en connaissant déjà le jeu."
      : "Un succès demande de finir le jeu en un temps limité : plus simple dans une partie à part, une fois que tu connais le jeu.", ids: chronos.map((s) => s.id) });
  }
  if (niveauxLibres.length >= 2) {
    min += 1;
    const ids = succes.filter((s) => infos[s.id].fini && niveauxLibres.includes(infos[s.id].niveau) && !etiquettes[s.id].includes("contrainte")).map((s) => s.id);
    raisons.push({ texte: `Le jeu est à finir dans ${niveauxLibres.length} difficultés (${niveauxLibres.join(", ")}). Souvent, la plus haute débloque aussi les autres : vérifie-le avant ta première partie, ça peut t'en épargner une.`, ids });
  }
  if (avec("ngplus").length) {
    min += 1;
    raisons.push({ texte: "Un succès demande de recommencer le jeu (Nouvelle partie + ou deuxième partie).", ids: avec("ngplus").map((s) => s.id) });
  }
  if (fins.length >= 2) {
    min = Math.max(min, fins.length);
    raisons.push({ texte: `${fins.length} succès sont liés à des fins différentes : jusqu'à ${fins.length} parties, sauf si le jeu permet de recharger avant le choix final ou de choisir son chapitre.`, ids: fins.map((s) => s.id) });
  }
  if (persos.length >= 2) {
    min = Math.max(min, persos.length);
    raisons.push({ texte: `Le jeu est à finir avec ${persos.length} personnages (${persos.join(", ")}).`, ids: succes.filter((s) => infos[s.id].perso).map((s) => s.id) });
  }
  const parties = reglage?.parties
    ? { min: reglage.parties, raisons, note: reglage.note || "", sur: true } // vérifié dans un guide (aides.json)
    : { min, raisons, sur: false };

  // ----- difficulté : d'après le succès le plus rare et la rareté moyenne -----
  const pcts = succes.map((s) => s.pct).filter((p) => p != null && p >= 0).sort((a, b) => a - b);
  let difficulte = null;
  if (pcts.length) {
    const echelle = (p) => Math.max(1, Math.min(10, 10 - Math.log2(Math.max(p, 0.05) / 0.1) * 0.95));
    const mediane = pcts[Math.floor(pcts.length / 2)];
    difficulte = Math.round((echelle(pcts[0]) * 0.7 + echelle(mediane) * 0.3) * 2) / 2;
  }

  // ----- plan de chasse : l'ordre conseillé pour ce qui reste -----
  const reste = succes.filter((s) => !s.fait);
  const pris = new Set();
  const etape = (cle, titre, aide, filtre, tri = (a, b) => (b.pct ?? 0) - (a.pct ?? 0)) => {
    const ids = reste.filter((s) => !pris.has(s.id) && filtre(s)).sort(tri).map((s) => s.id);
    ids.forEach((id) => pris.add(id));
    return ids.length ? { cle, titre, aide, ids } : null;
  };
  const a = (s, ...cles) => cles.some((c) => etiquettes[s.id].includes(c));
  const plan = [
    etape("ratables", "À ne pas rater", "Ils se perdent si tu avances trop : garde-les en tête dès le début.", (s) => a(s, "ratable")),
    etape("premiere", "Pendant ta première partie", "L'histoire et ce qui vient naturellement en jouant, des plus courants aux plus rares.", (s) => !a(s, "ligne", "contrainte", "chrono", "ngplus", "grind", "collection") && !(infos[s.id].niveau && !infos[s.id].cumul && niveauxLibres.length >= 2)),
    etape("collection", "Collections", "Plus simple avec un guide, et souvent possible après l'histoire avec la sélection de chapitre.", (s) => a(s, "collection")),
    etape("parties", "Parties suivantes", "Difficultés, contraintes, chrono, nouvelle partie + : à regrouper intelligemment.", (s) => a(s, "contrainte", "chrono", "ngplus", "difficulte", "fin")),
    etape("long", "Le long terme", "Les compteurs à faire monter : ils avancent tout seuls pendant le reste.", (s) => a(s, "grind")),
    etape("ligne", "En ligne", "À faire tant que les serveurs et les joueurs sont là.", (s) => a(s, "ligne")),
    etape("reste", "Le reste", "", () => true),
  ].filter(Boolean);

  // prochain conseillé : le plus courant de la première étape utile (les ratables restent affichés à part)
  const prochain = plan.find((e) => e.cle !== "ratables" && e.cle !== "ligne")?.ids[0] || plan[0]?.ids[0] || null;
  return { etiquettes, parties, difficulte, plan, prochain };
}

// Ensembles Steam (jeu de base, DLC) : seulement quand le jeu en a au moins deux, sinon c'est le 100 % habituel.
// succes : liste fusionnée (id, fait) ; infos : { id: { ens } } du schéma local ; groupes : { id: nom } du schéma.
// Un succès sans ensemble va avec le jeu de base.
function ensembles(succes, infos = {}, groupes = {}) {
  const par = new Map();
  for (const s of succes) {
    const g = infos[s.id]?.ens ?? "base";
    if (!par.has(g)) par.set(g, []);
    par.get(g).push(s);
  }
  if (par.size < 2) return null;
  const ordre = [...par.keys()].sort((a, b) => (a === "base" ? -1 : b === "base" ? 1 : Number(a) - Number(b)));
  return ordre.map((g, i) => {
    const l = par.get(g), brut = (groupes[g] || "").trim();
    const nom = /^base game$/i.test(brut) ? "Jeu de base" : brut || (i === 0 ? "Jeu de base" : `Contenu additionnel ${i}`);
    return { id: String(g), nom, ids: l.map((s) => s.id), faits: l.filter((s) => s.fait).length, total: l.length };
  });
}

module.exports = { analyser, ETIQUETTES, ensembles };

if (require.main === module) {
  const assert = require("assert");
  // Onimusha : finir en Ultime + finir en Normal sans améliorer = 2 parties
  const oni = [
    { id: "a", nom: "The Ultimate Champion", desc: "Complete the game on Ultimate difficulty.", pct: 4 },
    { id: "b", nom: "Blunt Sword, Sharp Mind", desc: "Complete the game on Normal without enhancing swords or using Jewels.", pct: 3 },
    { id: "c", nom: "Your Soul is Mine", desc: "Use the gauntlet to absorb demon souls.", pct: 86 },
    { id: "d", nom: "Collector", desc: "Collect all Fluorite.", pct: 10 },
    { id: "e", nom: "Slayer", desc: "Defeat 1,000 enemies.", pct: 7 },
  ];
  const f = analyser(oni);
  assert.strictEqual(f.parties.min, 2, JSON.stringify(f.parties));
  assert.deepStrictEqual(f.etiquettes.b.sort(), ["contrainte", "difficulte", "histoire"]);
  assert.ok(f.etiquettes.e.includes("grind") && f.etiquettes.d.includes("collection"));
  assert.strictEqual(f.prochain, "c");
  // nouvelle partie + : jeux de mots dans le nom ignorés, vraies parties suivantes détectées
  const ng = (nom, desc) => analyser([{ id: "x", desc }], { x: { nom, desc } }).etiquettes.x.includes("ngplus");
  assert.ok(!ng("Third Time's a Charm", "Upgrade a piece of gear 3 times")); // Hogwarts Legacy
  assert.ok(!ng("Second Time Around", "Win 2 races"));
  assert.ok(ng("Again and Again", "Complete the game a second time"));
  assert.ok(ng("Eternal", "Beat New Game+"));
  assert.ok(ng("NG+ Master", "Finish the story on the highest difficulty"));
  assert.ok(ng("Cycle", "Complete a second playthrough"));
  assert.ok(!analyser([{ id: "c", desc: "Reach a combo of 100" }]).etiquettes.c.includes("grind"));
  assert.ok(analyser([{ id: "k", desc: "Defeat 500 enemies" }]).etiquettes.k.includes("grind"));
  // ensembles : un seul, rien ; deux, le premier est le jeu de base ; « Base Game » en français
  const ss = [{ id: "a", fait: true }, { id: "b", fait: true }, { id: "c", fait: false }];
  assert.strictEqual(ensembles(ss, { a: { ens: 0 }, b: { ens: 0 }, c: { ens: 0 } }), null);
  const ens = ensembles(ss, { a: { ens: 0 }, b: { ens: 0 }, c: { ens: 7 } }, { 0: "Base Game", 7: "Le Retour" });
  assert.deepStrictEqual(ens.map((e) => [e.nom, e.faits, e.total]), [["Jeu de base", 2, 2], ["Le Retour", 0, 1]]);
  assert.deepStrictEqual(ensembles(ss, { c: { ens: 3 } }).map((e) => e.nom), ["Jeu de base", "Contenu additionnel 1"]);
  // deux difficultés « ou plus » : ça se cumule, 1 partie
  const cumul = analyser([{ id: "x", desc: "Finish the game on Hard or higher.", pct: 20 }, { id: "y", desc: "Finish the game on Normal or higher.", pct: 40 }]);
  assert.strictEqual(cumul.parties.min, 1);
  // deux difficultés sans précision : 2 parties possibles, avec l'astuce du cumul
  const deux = analyser([{ id: "x", desc: "Beat the game on Nightmare difficulty.", pct: 2 }, { id: "y", desc: "Beat the game on Easy difficulty.", pct: 60 }]);
  assert.strictEqual(deux.parties.min, 2);
  // trois fins
  const fins = analyser([{ id: "f1", desc: "See the good ending." }, { id: "f2", desc: "See the bad ending." }, { id: "f3", desc: "See the true ending." }, { id: "f4", desc: "See all endings." }]);
  assert.strictEqual(fins.parties.min, 3);
  // jeu simple : 1 partie, rien d'inventé
  const simple = analyser([{ id: "s1", desc: "Reach level 10.", pct: 50 }, { id: "s2", desc: "Win your first race.", pct: 90 }]);
  assert.strictEqual(simple.parties.min, 1);
  assert.strictEqual(simple.parties.raisons.length, 0);
  // « with Normal difficulty », « with S rank » ne sont pas des personnages ; « as Leon » et « as Claire » si
  assert.strictEqual(analyser([{ id: "a", desc: "Complete the game with Normal difficulty." }, { id: "b", desc: "Complete the game with Hard difficulty or higher." }]).parties.min, 1);
  assert.strictEqual(analyser([{ id: "a", desc: "Complete the story as Leon." }, { id: "b", desc: "Complete the story as Claire." }]).parties.min, 2);
  // Hollow Knight (version simplifiée) : course de moins de 5 h = une partie de plus
  assert.strictEqual(analyser([{ id: "a", desc: "Complete the game." }, { id: "b", desc: "Complete the game in under 5 hours." }]).parties.min, 2);
  // Onimusha avec sa course : toujours 2 (la course se fait avec la partie Ultime)
  assert.strictEqual(analyser([...oni, { id: "f", desc: "Complete the game in under 3 hours." }]).parties.min, 2);
  // réglage vérifié dans un guide
  assert.deepStrictEqual(analyser(oni, {}, { parties: 3, note: "guide" }).parties.min, 3);
  // une année n'est pas du grind ; le français marche aussi
  assert.ok(!analyser([{ id: "y", desc: "Play in 2024." }]).etiquettes.y.includes("grind"));
  assert.ok(analyser([{ id: "z", desc: "Terminer le jeu sans mourir." }]).etiquettes.z.includes("contrainte"));
  console.log("fiche.js : tests OK");
}
