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

// ton profil préparé par le moteur au démarrage : F6 ne le redemande pas en route (les deux se relançaient sans fin, un cœur entier occupé)
etape("profil préparé d'avance : pas redemandé en boucle", () => {
  const lire = (f) => fs.readFileSync(path.join(app, f), "utf8"), ecoute = /ipcRenderer\.on\("profil"[\s\S]*?\n\}\);/.exec(lire("f6-evenements.js"))[0], demandes = [];
  const etat = { page: "tableau", amis: { moi: { steamid: "1" } }, reglages: {}, profils: {}, profilsEnRoute: new Set() };
  let recevoir;
  new Function("etat", "ipcRenderer", `${lire("f6-profil.js")}; const rendre = () => demanderProfil(moiId()); ${ecoute}`)(etat, { send: (c, id) => demandes.push(id), on: (_, f) => (recevoir = f) });
  const etapes = [{}, { infosOk: true }, { infosOk: true, complet: true, fini: true }];
  for (const e of etapes) recevoir(null, { steamid: "1", rares: [], derniers: [], date: Date.now(), ...e });
  assert.deepStrictEqual([demandes, etat.profilsEnRoute.size], [[], 0]);
});

// sous Windows (publication sur GitHub) : le script qui suit la fenêtre au premier plan se compile et répond
if (process.platform === "win32") etape("script Windows : fenêtre au premier plan", () => {
  const r = require("child_process").spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(app, "premier-plan.ps1"), "-App", String(process.pid), "-Essai"], { encoding: "utf8", timeout: 60000 });
  assert.match(r.stdout, /^\d+\|[^|]*\|\d+\|\d+\r?\nrecul ok\r?\n$/, r.stdout + r.stderr);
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
  // activité : le même succès vu en direct puis relu dans la bibliothèque ne fait qu'une ligne, même si l'heure et la rareté bougent un peu ; deux succès tombés ensemble en font deux
  fs.mkdirSync(path.join(dossier, "amis"), { recursive: true });
  fs.writeFileSync(path.join(dossier, "amis", `${ami}.json`), JSON.stringify([{ appid: 10, nom: "Jeu", total: 9, faits: 4, deblocages: [[maintenant - 2, 50.3], [maintenant - 2, 50.1], [maintenant - 3600, 49.9], [maintenant - 7200, 50]] }]));
  assert.deepStrictEqual(amis.activite().map((e) => e.id || Math.round(maintenant - e.quand)).sort(), [2, 7200, "ACH_1", "ACH_2", "ACH_3"].sort());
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
    fs.writeFileSync(f2, JSON.stringify(JSON.parse(fs.readFileSync(f2, "utf8")).filter((x) => x.appid !== 105)));
    vide = true; panne = (id) => id === 105; jeux[5].playtime_forever = 95; ({ r } = await lancer());
    assert.deepStrictEqual([r.reportes, r.some((x) => x.appid === 105)], [[], false]);
    ({ p } = await lancer()); assert.deepStrictEqual(p, ["0/0"]); vide = false;
    // jeu connu avec ses succès, mais Steam répond « rien » une fois : on garde ce qu'on savait, et il est redemandé
    jeux[6].playtime_forever = 90; panne = Object.assign((id) => id === 106, { code: 400 }); ({ r } = await lancer());
    assert.deepStrictEqual([r.find((x) => x.appid === 106)?.faits, r.reportes], [1, ["Jeu 106"]]);
    panne = () => false; ({ r, p } = await lancer()); assert.deepStrictEqual([r.find((x) => x.appid === 106).aRefaire, p], [undefined, ["1/1"]]);
    // Steam entièrement en panne, ou clé refusée : une erreur claire et le fichier d'avant intact
    const intact = fs.readFileSync(f2, "utf8");
    panne = () => true; await assert.rejects(lancer({ complet: true }), /500/);
    panne = Object.assign(() => true, { code: 403 }); await assert.rejects(lancer({ complet: true }), /PRIVE/); // liste donnée, succès refusés : profil privé, pas la clé
    refus = true; await assert.rejects(lancer({ complet: true }), /CLE/); refus = false;
    panne = Object.assign((id) => id === 105, { code: 403 }); ({ r } = await lancer({ complet: true, fichier: path.join(dossier, "b3.json") })); // un seul jeu marqué privé
    assert.deepStrictEqual([r.length, r.reportes], [32, ["Jeu 105"]]);
    assert.strictEqual(fs.readFileSync(f2, "utf8"), intact);
    ok++; console.log("✅ analyse : un jeu en panne chez Steam ne bloque pas les autres");

    // raretés : chaque jeu est relu quand sa propre lecture a plus de 7 jours, même si le fichier est réécrit sans arrêt
    const l2 = JSON.parse(intact); l2.forEach((x) => (x.lu = Date.now())); l2[0].lu = Date.now() - 8 * 86400000; fs.writeFileSync(f2, JSON.stringify(l2)); panne = () => false;
    ({ p } = await lancer()); assert.deepStrictEqual(p, ["1/1"]); ({ p } = await lancer()); assert.deepStrictEqual(p, ["0/0"]);
    ok++; console.log("✅ analyse : raretés rafraîchies jeu par jeu");

    // un ami en direct : % mondiaux en panne = repris plus tard avec la bonne rareté ; il te dépasse = une alerte, une seule
    const moi = "76561198000000002", ami = "76561198000000001", dos = path.join(dossier, "a"), t0 = Math.floor(Date.now() / 1000), recus = []; let faits = 0, limite = true;
    fs.mkdirSync(dos); fs.writeFileSync(path.join(dos, "amis.json"), JSON.stringify({ membres: [ami], profils: { [ami]: { nom: "Ami" } }, scores: { [ami]: { points: 100 } } }));
    global.fetch = async (url) => { const u = String(url), rep = (status, corps) => ({ status, ok: status < 400, json: async () => corps });
      if (u.includes("Percentages")) return limite ? rep(429, {}) : rep(200, { achievementpercentages: { achievements: [{ name: "S1", percent: "0.4" }, { name: "S2", percent: "60" }] } });
      if (u.includes("GetPlayerAchievements")) return rep(200, { playerstats: { gameName: "Jeu", achievements: [1, 2].map((n) => ({ apiname: `S${n}`, name: `S${n}`, achieved: n <= faits ? 1 : 0, unlocktime: n <= faits ? t0 + n : 0 })) } });
      if (u.includes("GetRecentlyPlayedGames")) return rep(200, { response: { games: [{ appid: 7, name: "Jeu", playtime_forever: 10 + faits }] } });
      return rep(200, { response: {} }); };
    const amis = require(path.join(app, "amis.js"))({ cfg: { steamId: moi, apiKey: "x" }, dossier: dos, envoyer: (c, e) => c !== "amis" && recus.push([c, e.palier ?? e.points]), totauxMoi: () => ({ points: 200 }), seuil: () => 5 });
    await amis.surveiller(); faits = 1; await amis.surveiller(); assert.deepStrictEqual(recus, []);
    limite = false; await amis.surveiller(); assert.strictEqual(recus[0][1], "diamant"); assert.strictEqual(recus.filter(([c]) => c === "depasse").length, 1);
    faits = 2; await amis.surveiller(); assert.strictEqual(recus.filter(([c]) => c === "depasse").length, 1);
    ok++; console.log("✅ ami : rareté juste après une panne, dépassement annoncé");

    // Discord injoignable un instant : le message repart ; séries : le changement d'heure ne compte pas un jour en double
    const envois = []; let coupe = 2;
    global.fetch = async (_, o) => { if (coupe-- > 0) throw new Error("coupure"); envois.push(JSON.parse(o.body).content); return { ok: true, status: 204, headers: new Map() }; };
    require(path.join(app, "discord.js"))({ url: () => "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz", attenteDiscord: 1 }).poster({ content: "podium" });
    await new Promise((r2) => setTimeout(r2, 100)); assert.deepStrictEqual(envois, ["podium"]);
    const fuseau = process.env.TZ; process.env.TZ = "Europe/Paris"; const s2 = (x) => Math.floor(new Date(x) / 1000), serieDe = (l, q) => require(path.join(app, "passione.js")).serie([{ appid: 1, nom: "x", total: 9, faits: l.length, deblocages: l.map((x) => [s2(x), 50]) }], +new Date(q)).actuelle;
    assert.deepStrictEqual([serieDe(["2026-10-23T12:00", "2026-10-24T12:00", "2026-10-25T12:00"], "2026-10-25T23:30"), serieDe(["2026-10-23T12:00", "2026-10-24T12:00"], "2026-10-25T23:30"), serieDe(["2027-03-27T12:00", "2027-03-28T12:00"], "2027-03-29T00:30")], [3, 2, 2]);
    if (fuseau === undefined) delete process.env.TZ; else process.env.TZ = fuseau;
    ok++; console.log("✅ Discord réessaie, séries justes au changement d'heure");

    // Bravos : le canal est public, donc seul un vrai bravo, d'un ami, pour un succès que j'ai, s'affiche
    const recusB = [], partis = [], maintenant = Math.floor(Date.now() / 1000); let reseau = true, steam = true, controles = 0;
    const creer = () => require(path.join(app, "bravo.js"))({ dossier: dos, moi: () => moi, membres: () => [ami, "76561198000000003"], possede: (a) => a < 10, regroupement: 5, delais: [40], publier: async (x) => (partis.push(x), reseau), notifier: (b) => recusB.push([b.id, b.de.length]),
      succesMoi: async (a, i) => { controles++; if (!steam) throw new Error("panne"); return /^S\d$/.test(i) ? { nom: "Un", quand: maintenant - 60, jeu: "Jeu" } : i === "VIEUX" ? { nom: "Vieux", quand: maintenant - 20 * 86400 } : null; } });
    let bravos = creer(); const msg = (x, id = "m") => bravos.recevoir({ event: "message", id, message: JSON.stringify(x) }), attendre = (ms = 20) => new Promise((r2) => setTimeout(r2, ms));
    for (let k = 0; k < 40; k++) await msg({ s: ami, d: moi, a: 100 + k, i: "S1" }); assert.strictEqual(controles, 0); // jeux que je n'ai pas : Steam n'est pas dérangé
    for (let k = 0; k < 12; k++) await msg({ s: ami, d: moi, a: 7, i: `FAUX${k}` }); // des faux n'usent pas le droit de cet ami
    await Promise.all([msg({ s: ami, d: moi, a: 7, i: "S1" }), msg({ s: ami, d: moi, a: 7, i: "S1" }), msg({ s: "76561198000000003", d: moi, a: 7, i: "S1" }), msg({ s: "76561198000000009", d: moi, a: 7, i: "S1" }), msg({ s: ami, d: ami, a: 7, i: "S1" }), msg({ s: ami, d: moi, a: 7, i: "VIEUX" }), msg(null), msg({ s: ami, d: moi, a: "7", i: {} })]);
    await attendre(); assert.deepStrictEqual(recusB, [["S1", 2]]); await attendre(60); // deux amis : une notification
    steam = false; await msg({ s: ami, d: moi, a: 7, i: "S2" }, "pendant"); assert.notStrictEqual(creer().depuis(), "pendant"); // app fermée à ce moment : il serait relu
    steam = true; await attendre(80); assert.deepStrictEqual(recusB.at(-1), ["S2", 1]); assert.strictEqual(creer().depuis(), "pendant"); // Steam en panne : redemandé tout seul
    reseau = false; assert.ok((await bravos.envoyer({ de: ami, appid: 7, id: "S1" })).erreur); reseau = true;
    assert.deepStrictEqual([await bravos.envoyer({ de: ami, appid: 7, id: "S1" }), await bravos.envoyer({ de: ami, appid: 7, id: "S1" })], [{ ok: true }, { ok: true }]); assert.strictEqual(partis.length, 2); // raté, puis parti une seule fois
    for (let k = 0; k < 25; k++) await bravos.envoyer({ de: ami, appid: 7, id: `B${k}` }); assert.strictEqual(partis.length, 21); // 20 par jour
    assert.ok((await bravos.envoyer({ de: "76561198000000009", appid: 7, id: "S1" })).erreur);
    bravos.vuSurApp(ami, "1.6.2"); assert.deepStrictEqual(bravos.etat().app, []); bravos.vuSurApp(ami, "1.10.0"); assert.deepStrictEqual(bravos.etat().app, [ami]);
    ok++; console.log("✅ bravos : vérifiés, regroupés, limités");
  } finally { global.fetch = vraiFetch; fs.rmSync(dossier, { recursive: true, force: true }); }
})();

// modules de la 1.0, chacun avec ses propres vérifications (fiche 100 %, saisons et Bingo, Discord)
etape("fiche 100 %, saisons, Discord", () => {
  for (const m of ["fiche.js", "passione.js", "discord.js"])
    require("child_process").execFileSync(process.execPath, [path.join(app, m)], { env: { ...process.env, TZ: "Europe/Paris" }, stdio: "pipe" });
});

// textes des nouveautés : la version de package.json a les siennes
etape("nouveautés de la version", () => {
  const v = require("../package.json").version;
  assert.ok((JSON.parse(fs.readFileSync(path.join(app, "nouveautes.json"), "utf8"))[v] || []).length, `aucune nouveauté pour ${v}`);
});
testSansSucces.then(() => console.log(`\n${ok} tests réussis`), (e) => { console.error("❌ jeux sans succès pas redemandés :", e.message); process.exit(1); });
