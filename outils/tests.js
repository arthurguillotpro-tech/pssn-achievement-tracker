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

// textes des nouveautés : la version de package.json a les siennes
etape("nouveautés de la version", () => {
  const v = require("../package.json").version;
  assert.ok((JSON.parse(fs.readFileSync(path.join(app, "nouveautes.json"), "utf8"))[v] || []).length, `aucune nouveauté pour ${v}`);
});
console.log(`\n${ok} tests réussis`);
