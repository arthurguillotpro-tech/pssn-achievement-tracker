// Tests rapides, sans Steam ni fenêtre : npm test
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const app = path.join(__dirname, "..", "app");
let ok = 0;
const etape = (nom, f) => { f(); ok++; console.log(`✅ ${nom}`); };

// tests intégrés aux modules (ils s'arrêtent en erreur si une vérification échoue)
for (const [f, args] of [["trophees.js", []], ["fusion.js", []], ["classement.js", ["--test"]], ["fiche.js", []], ["rapports.js", []], ["discord.js", []], ["passione.js", []], ["compagnon.js", []], ["notif.js", []]])
  etape(f, () => execFileSync(process.execPath, [path.join(app, f), ...args], { stdio: "pipe" }));

// schéma local de Steam : ensembles de succès (jeu de base, DLC) lus avec leurs noms
etape("ensembles de succès du schéma local", () => {
  const os = require("os"), { lireSchema } = require(path.join(app, "steamstats.js"));
  const kv = (o) => Buffer.concat([...Object.entries(o).map(([k, v]) => typeof v === "object"
    ? Buffer.concat([Buffer.from([0]), Buffer.from(k + "\0"), kv(v)])
    : typeof v === "number" ? Buffer.concat([Buffer.from([2]), Buffer.from(k + "\0"), (() => { const b = Buffer.alloc(4); b.writeInt32LE(v); return b; })()])
    : Buffer.concat([Buffer.from([1]), Buffer.from(k + "\0"), Buffer.from(v + "\0")])), Buffer.from([8])]);
  const bit = (nom, g) => ({ name: nom, display: { name: { english: nom }, desc: { english: "d" } }, ...(g != null ? { groupid: g } : {}) });
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pssn-")), "s.bin");
  fs.writeFileSync(f, kv({ 10: { stats: { 1: { type: "4", bits: { 0: bit("A", 0), 1: bit("B", 0), 2: bit("C", 5) } } }, groups: { 0: { name: { english: "Base Game" } }, 5: { name: { english: "DLC", french: "Le DLC" } } } } }));
  const l = lireSchema(f);
  assert.deepStrictEqual(l.map((s) => s.ens), [0, 0, 5]);
  assert.deepStrictEqual(l.groupes, { 0: "Base Game", 5: "Le DLC" });
});

// touches dans les astuces : on charge ui.js comme le fait la fenêtre
const ui = new Function(`${fs.readFileSync(path.join(app, "ui.js"), "utf8")}; return { touchesDansTexte, MANETTE, CLAVIER, PALIERS, NOMS_RANGS, RANGS_POINTS, rangPrecis };`)();
const rendu = (t, m) => ui.touchesDansTexte(t, m).replace(/<img[^>]*src="touches\/([^"]+)\.png"[^>]*>/g, "{$1}").replace(/<span class="plus">\+<\/span>/g, "+").replace(/<\/?span[^>]*>/g, "");
etape("touches des astuces", () => {
  assert.strictEqual(rendu("[LB+RB] puis [A]", "xbox"), "{xbox/LB}+{xbox/RB} puis {xbox/A}");
  assert.strictEqual(rendu("[L1+R1] puis [Croix]", "playstation"), "{playstation/LB}+{playstation/RB} puis {playstation/A}");
  assert.strictEqual(rendu("[Touche E] [Maj+Clic droit]", "xbox"), "{clavier/E} {clavier/MAJ}+{clavier/CLICD}");
  assert.strictEqual(rendu("[une note]", "xbox"), "[une note]");
});

etape("rangs précis", () => {
  const r = (p) => { const x = ui.rangPrecis(p); return [x.complet, x.prochain?.nom ?? null, x.prochain?.reste ?? null]; };
  assert.deepStrictEqual(r(0), ["Recrue III", "Recrue II", 167]);
  assert.deepStrictEqual(r(39510), ["Expert III", "Expert II", 7157]);
  assert.deepStrictEqual(r(46667), ["Expert II", "Expert I", 11667]);
  assert.deepStrictEqual(r(69999), ["Expert I", "Maître III", 1]);
  assert.deepStrictEqual(r(119999), ["Grand Maître I", "Légende", 1]);
  assert.deepStrictEqual(r(500000), ["Légende", null, null]);
  assert.strictEqual(ui.rangPrecis(undefined).complet, "Recrue III");
});

// toutes les images dont l'app a besoin sont là
etape("images de l'app", () => {
  const manque = [
    ...[...ui.MANETTE].flatMap((t) => [`touches/xbox/${t}.png`, `touches/playstation/${t}.png`]),
    ...[...ui.CLAVIER].map((t) => `touches/clavier/${t}.png`),
    ...[...Object.keys(ui.PALIERS), "cache"].flatMap((p) => [`trophees/${p}-128.webp`, `trophees/${p}-320.webp`]),
    ...ui.NOMS_RANGS.flatMap((_, n) => [`rangs/rang-${n}-64.webp`, `rangs/rang-${n}-224.webp`]),
  ].filter((f) => !fs.existsSync(path.join(app, f)));
  assert.deepStrictEqual(manque, []);
  assert.deepStrictEqual(ui.NOMS_RANGS.map((n, i) => [n, ui.RANGS_POINTS[i]]), require(path.join(app, "trophees.js")).RANGS);
});

// succès annoncé par l'app d'un ami : une alerte tout de suite, une seule fois, sans points tant que Steam ne l'a pas confirmé
etape("succès relayés par l'app d'un ami", () => {
  const os = require("os"), dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pssn-"));
  const recus = [], ami = "76561198000000001";
  const amis = require(path.join(app, "amis.js"))({ cfg: { steamId: "76561198000000002" }, dossier, envoyer: (c, e) => recus.push([c, e]), totauxMoi: () => ({ points: 0 }), seuil: () => 5 });
  amis.definirMembres([ami]);
  // un rang enregistré par une version à 7 rangs (niveau 4 = Expert) est recalculé d'après les points
  { const dos = fs.mkdtempSync(path.join(require("os").tmpdir(), "rangs-")); fs.writeFileSync(path.join(dos, "amis.json"), JSON.stringify({ membres: [ami], scores: { [ami]: { points: 36000, rang: "Expert", niveau: 4 } } }));
    const s = require(path.join(app, "amis.js"))({ cfg: { steamId: "76561198000000002" }, dossier: dos, envoyer() {}, totauxMoi: () => ({ points: 0 }), seuil: () => 5 }).etat().scores[ami]; assert.deepStrictEqual([s.rang, s.niveau], ["Expert", 8]); }
  const maintenant = Math.floor(Date.now() / 1000), u = { appid: 10, id: "ACH_1", succes: "Premier", pct: 50, quand: maintenant };
  amis.relayer(ami, "Jeu", [u], 0);
  amis.relayer(ami, "Jeu", [u], 0); // reçu deux fois (reconnexion) : une seule alerte
  amis.relayer("76561198000000003", "Jeu", [{ ...u, id: "X" }], 0); // pas un ami suivi : ignoré
  amis.relayer(ami, "Jeu", [{ ...u, id: "ACH_2", quand: maintenant - 3600 }], 0); // vieux : dans le fil, sans alerte
  amis.relayer(ami, "Jeu", [{ ...u, id: "ACH_3", pct: 0.5 }], 12); // dernier succès du jeu : alerte rare + platine
  const alertes = recus.filter(([c]) => c === "ami-rare").map(([, e]) => (e.platine ? "platine" : e.id));
  assert.deepStrictEqual(alertes, ["ACH_1", "ACH_3", "platine"]);
  assert.deepStrictEqual(amis.etat().fil.map((e) => [e.id, e.relais]), [["ACH_3", true], ["ACH_1", true], ["ACH_2", true]]);
  const avantFlot = recus.length; // quelqu'un inonde le relais en se faisant passer pour l'ami : 30 succès au plus par quart d'heure
  for (let k = 0; k < 20; k++) amis.relayer(ami, "Jeu", Array.from({ length: 20 }, (_, n) => ({ ...u, id: `FAUX_${k}_${n}` })), 0);
  assert.ok(recus.slice(avantFlot).filter(([c]) => c === "ami-rare").length <= 3, "trop d'alertes"); assert.ok(amis.etat().fil.filter((e) => /^FAUX/.test(e.id)).length <= 30);
  fs.rmSync(dossier, { recursive: true, force: true });
});

// analyse de la bibliothèque : un jeu sans succès n'est redemandé à Steam que si on y rejoue
const testSansSucces = (async () => {
  const os = require("os"), dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pssn-")), fichier = path.join(dossier, "biblio.json");
  const { scanner } = require(path.join(app, "classement.js"));
  let minutes = 60;
  const demandes = [], vraiFetch = global.fetch;
  global.fetch = async (url) => {
    const u = String(url), rep = (status, corps) => ({ status, ok: status < 400, json: async () => corps });
    if (u.includes("GetOwnedGames")) return rep(200, { response: { games: [{ appid: 1, name: "Jeu", playtime_forever: 100 }, { appid: 2, name: "Logiciel", playtime_forever: minutes }] } });
    if (u.includes("GetPlayerAchievements")) { demandes.push(u.match(/appid=(\d+)/)[1]); return u.includes("appid=2") ? rep(400, {}) : rep(200, { playerstats: { achievements: [{ apiname: "A", achieved: 1, unlocktime: 10 }] } }); }
    return rep(200, { achievementpercentages: { achievements: [{ name: "A", percent: 50 }] } });
  };
  const cfg = { apiKey: "x", steamId: "76561198000000002" };
  try {
    await scanner(cfg, () => {}, { fichier });
    await scanner(cfg, () => {}, { fichier }); // rien n'a bougé : aucune demande
    minutes = 90; await scanner(cfg, () => {}, { fichier }); // on a rouvert le logiciel : redemandé une fois
    assert.deepStrictEqual(demandes, ["1", "2", "2"]);
    ok++; console.log("✅ jeux sans succès pas redemandés");

    // un jeu que Steam refuse de donner (500) : le reste est analysé, le compteur va au bout, puis plus rien n'est envoyé
    const f2 = path.join(dossier, "b2.json"), jeux = Array.from({ length: 33 }, (_, k) => ({ appid: 100 + k, name: `Jeu ${100 + k}`, playtime_forever: 60 }));
    let panne = (id) => id === 105, essais = 0, refus = false, vide = false;
    global.fetch = async (url) => {
      const u = String(url), rep = (status, corps) => ({ status, ok: status < 400, json: async () => corps });
      if (u.includes("GetOwnedGames")) return refus ? rep(401, {}) : rep(200, { response: { games: jeux } });
      if (u.includes("GetPlayerAchievements")) { const id = Number(u.match(/appid=(\d+)/)[1]); if (panne(id)) { essais++; return rep(panne.code || 500, {}); } return rep(200, { playerstats: { achievements: [{ apiname: "A", achieved: 1, unlocktime: 10 }] } }); }
      if (u.includes("GetGameAchievements")) return rep(200, { response: vide ? {} : { achievements: [{ internal_name: "A" }] } });
      return rep(200, { achievementpercentages: { achievements: [{ name: "A", percent: 50 }] } });
    };
    const lancer = (o = {}) => { const p = []; return scanner(cfg, (n, t) => p.push(`${n}/${t}`), { fichier: f2, pauses: [1, 1], ...o }).then((r) => ({ r, p })); };
    let { r, p } = await lancer();
    assert.deepStrictEqual([r.length, r.reportes, p.at(-1), essais], [32, ["Jeu 105"], "33/33", 3]);
    panne = () => false; ({ r, p } = await lancer()); // la fois suivante : seul celui-là est redemandé
    assert.deepStrictEqual([r.length, r.reportes, p], [33, [], ["1/1"]]);
    panne = (id) => id === 105; jeux[5].playtime_forever = 90; ({ r } = await lancer()); // rejoué mais en panne : l'ancien résultat reste
    assert.strictEqual(r.find((x) => x.appid === 105).aRefaire, true);
    panne = () => false; ({ r, p } = await lancer());
    assert.deepStrictEqual([r.find((x) => x.appid === 105).aRefaire, p], [undefined, ["1/1"]]);
    // jeu sans aucun succès qui répond 500 (Spring Dash) : classé « sans succès », ni signalé ni redemandé
    vide = true; panne = (id) => id === 105; jeux[5].playtime_forever = 95; ({ r } = await lancer());
    assert.deepStrictEqual([r.reportes, r.some((x) => x.appid === 105)], [[], false]);
    ({ p } = await lancer()); assert.deepStrictEqual(p, ["0/0"]); vide = false;
    // Steam entièrement en panne, ou clé refusée : une erreur claire et le fichier d'avant intact
    const intact = fs.readFileSync(f2, "utf8");
    panne = () => true; await assert.rejects(lancer({ complet: true }), /500/);
    panne = Object.assign(() => true, { code: 403 }); await assert.rejects(lancer({ complet: true }), /PRIVE/); // liste donnée, succès refusés : profil privé, pas la clé
    refus = true; await assert.rejects(lancer({ complet: true }), /CLE/); refus = false;
    panne = Object.assign((id) => id === 105, { code: 403 }); ({ r } = await lancer({ complet: true, fichier: path.join(dossier, "b3.json") })); // un seul jeu marqué privé
    assert.deepStrictEqual([r.length, r.reportes], [32, ["Jeu 105"]]);
    assert.strictEqual(fs.readFileSync(f2, "utf8"), intact);
    ok++; console.log("✅ analyse : un jeu en panne chez Steam ne bloque pas les autres");
  } finally { global.fetch = vraiFetch; fs.rmSync(dossier, { recursive: true, force: true }); }
})();

// modules de la 1.0, chacun avec ses propres vérifications (fiche 100 %, saisons et Bingo, Discord)
etape("fiche 100 %, saisons, Bingo, Discord", () => {
  for (const m of ["fiche.js", "passione.js", "discord.js"])
    require("child_process").execFileSync(process.execPath, [path.join(app, m)], { env: { ...process.env, TZ: "Europe/Paris" }, stdio: "pipe" });
});

// textes des nouveautés : la version de package.json a les siennes
etape("nouveautés de la version", () => {
  const v = require("../package.json").version;
  assert.ok((JSON.parse(fs.readFileSync(path.join(app, "nouveautes.json"), "utf8"))[v] || []).length, `aucune nouveauté pour ${v}`);
});
testSansSucces.then(() => console.log(`\n${ok} tests réussis`), (e) => { console.error("❌ jeux sans succès pas redemandés :", e.message); process.exit(1); });
