// Texte de la release GitHub (notes.md) à partir de app/nouveautes.json. Refuse si l'étiquette ne correspond pas à package.json.
const fs = require("fs");
const path = require("path");
const racine = path.join(__dirname, "..");
const v = require(path.join(racine, "package.json")).version;
const tag = process.argv[2];
if (tag && tag !== `v${v}`) { console.error(`L'étiquette ${tag} ne correspond pas à la version ${v} de package.json.`); process.exit(1); }
const nouveautes = JSON.parse(fs.readFileSync(path.join(racine, "app", "nouveautes.json"), "utf8"))[v] || [];
fs.writeFileSync(path.join(racine, "notes.md"), [
  `**Installer** : télécharge \`PSSN-Achievement-Tracker-Setup-${v}.exe\` ci-dessous et lance-le.`,
  "Windows peut afficher « Windows a protégé votre ordinateur » (l'app n'est pas signée) : clique sur **Informations complémentaires**, puis **Exécuter quand même**.",
  "",
  "Au premier lancement, un assistant demande ton identifiant Steam et ta clé API Steam. Les mises à jour suivantes s'installent toutes seules.",
  "",
  `### Nouveautés de la ${v}`,
  ...nouveautes.map((l) => `- ${l}`),
  "",
].join("\n"));
console.log(`notes.md prêt pour la ${v}`);
