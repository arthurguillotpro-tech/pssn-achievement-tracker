// Tests rapides, sans Steam ni fenêtre : npm test
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const app = path.join(__dirname, "..", "app");
let ok = 0;
const etape = (nom, f) => { f(); ok++; console.log(`✅ ${nom}`); };

// tests intégrés aux modules (ils s'arrêtent en erreur si une vérification échoue)
for (const [f, args] of [["trophees.js", []], ["fusion.js", []], ["classement.js", ["--test"]]])
  etape(f, () => execFileSync(process.execPath, [path.join(app, f), ...args], { stdio: "pipe" }));

// touches dans les astuces : on charge ui.js comme le fait la fenêtre
const ui = new Function(`${fs.readFileSync(path.join(app, "ui.js"), "utf8")}; return { touchesDansTexte, MANETTE, CLAVIER, PALIERS };`)();
const rendu = (t, m) => ui.touchesDansTexte(t, m).replace(/<img[^>]*src="touches\/([^"]+)\.png"[^>]*>/g, "{$1}").replace(/<span class="plus">\+<\/span>/g, "+").replace(/<\/?span[^>]*>/g, "");
etape("touches des astuces", () => {
  assert.strictEqual(rendu("[LB+RB] puis [A]", "xbox"), "{xbox/LB}+{xbox/RB} puis {xbox/A}");
  assert.strictEqual(rendu("[L1+R1] puis [Croix]", "playstation"), "{playstation/LB}+{playstation/RB} puis {playstation/A}");
  assert.strictEqual(rendu("[Touche E] [Maj+Clic droit]", "xbox"), "{clavier/E} {clavier/MAJ}+{clavier/CLICD}");
  assert.strictEqual(rendu("[une note]", "xbox"), "[une note]");
});

// toutes les images dont l'app a besoin sont là
etape("images de l'app", () => {
  const manque = [
    ...[...ui.MANETTE].flatMap((t) => [`touches/xbox/${t}.png`, `touches/playstation/${t}.png`]),
    ...[...ui.CLAVIER].map((t) => `touches/clavier/${t}.png`),
    ...Object.keys(ui.PALIERS).map((p) => `paliers/${p}.png`),
    ...[0, 1, 2, 3, 4, 5, 6].map((n) => `rangs/rang-${n}.png`),
  ].filter((f) => !fs.existsSync(path.join(app, f)));
  assert.deepStrictEqual(manque, []);
});

// succès annoncé par l'app d'un ami : une alerte tout de suite, une seule fois, sans points tant que Steam ne l'a pas confirmé
etape("succès relayés par l'app d'un ami", () => {
  const os = require("os"), dossier = fs.mkdtempSync(path.join(os.tmpdir(), "pssn-"));
  const recus = [], ami = "76561198000000001";
  const amis = require(path.join(app, "amis.js"))({ cfg: { steamId: "76561198000000002" }, dossier, envoyer: (c, e) => recus.push([c, e]), totauxMoi: () => ({ points: 0 }), seuil: () => 5 });
  amis.definirMembres([ami]);
  const maintenant = Math.floor(Date.now() / 1000), u = { appid: 10, id: "ACH_1", succes: "Premier", pct: 50, quand: maintenant };
  amis.relayer(ami, "Jeu", [u], 0);
  amis.relayer(ami, "Jeu", [u], 0); // reçu deux fois (reconnexion) : une seule alerte
  amis.relayer("76561198000000003", "Jeu", [{ ...u, id: "X" }], 0); // pas un ami suivi : ignoré
  amis.relayer(ami, "Jeu", [{ ...u, id: "ACH_2", quand: maintenant - 3600 }], 0); // vieux : dans le fil, sans alerte
  amis.relayer(ami, "Jeu", [{ ...u, id: "ACH_3", pct: 0.5 }], 12); // dernier succès du jeu : alerte rare + platine
  const alertes = recus.filter(([c]) => c === "ami-rare").map(([, e]) => (e.platine ? "platine" : e.id));
  assert.deepStrictEqual(alertes, ["ACH_1", "ACH_3", "platine"]);
  assert.deepStrictEqual(amis.etat().fil.map((e) => [e.id, e.relais]), [["ACH_3", true], ["ACH_1", true], ["ACH_2", true]]);
  fs.rmSync(dossier, { recursive: true, force: true });
});

// textes des nouveautés : la version de package.json a les siennes
etape("nouveautés de la version", () => {
  const v = require("../package.json").version;
  assert.ok((JSON.parse(fs.readFileSync(path.join(app, "nouveautes.json"), "utf8"))[v] || []).length, `aucune nouveauté pour ${v}`);
});
console.log(`\n${ok} tests réussis`);
