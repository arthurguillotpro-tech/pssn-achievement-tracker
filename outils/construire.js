// Construit l'installateur Windows : node outils/construire.js [propriétaireGitHub]
// 1. electron-builder emballe l'app (dist/win-unpacked) ; 2. NSIS compile l'installateur ; 3. latest.yml pour les mises à jour.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");
const racine = path.join(__dirname, "..");
const pkg = require(path.join(racine, "package.json"));
const proprietaire = process.argv[2] || pkg.build.publish[0].owner;
const dist = path.join(racine, "dist"), source = path.join(dist, "win-unpacked");
const nomInstallateur = `PSSN-Achievement-Tracker-Setup-${pkg.version}.exe`;

console.log("1/3  Emballage de l'app…");
execFileSync("npx", ["electron-builder", "--win", "--x64", "--dir", "--publish", "never"], { cwd: racine, stdio: "inherit", shell: process.platform === "win32" }); // npx est un .cmd sous Windows
// où l'app cherche ses mises à jour (lu par electron-updater)
fs.writeFileSync(path.join(source, "resources", "app-update.yml"),
  `owner: ${proprietaire}\nrepo: ${pkg.build.publish[0].repo}\nprovider: github\nupdaterCacheDirName: pssn-achievement-tracker-updater\n`);

console.log("2/3  Compilation de l'installateur…");
// NSIS est téléchargé par electron-builder à l'étape 1, dans son cache
// (ou NSIS installé sur la machine, indiqué par la variable MAKENSIS : c'est le cas sur GitHub)
const cache = path.join(process.env.ELECTRON_BUILDER_CACHE || (process.platform === "win32" ? path.join(process.env.LOCALAPPDATA, "electron-builder", "Cache") : path.join(os.homedir(), ".cache", "electron-builder")), "nsis-3.0.4.1");
const nsis = process.env.MAKENSIS ? null : fs.readdirSync(cache).find((d) => fs.statSync(path.join(cache, d)).isDirectory());
const makensis = process.env.MAKENSIS || path.join(cache, nsis, process.platform === "win32" ? "makensis.exe" : process.platform === "darwin" ? "mac/makensis" : "linux/makensis");
const sortie = path.join(dist, nomInstallateur);
execFileSync(makensis, ["-V2", `-DVERSION=${pkg.version}`, `-DSOURCE=${source}`, `-DSORTIE=${sortie}`, `-DICONE=${path.join(racine, "app", "icone.ico")}`,
  path.join(__dirname, "installateur.nsi")], { stdio: "inherit", env: nsis ? { ...process.env, NSISDIR: path.join(cache, nsis) } : process.env });

console.log("3/3  Fiche de mise à jour…");
const contenu = fs.readFileSync(sortie);
const sha512 = crypto.createHash("sha512").update(contenu).digest("base64");
fs.writeFileSync(path.join(dist, "latest.yml"), [
  `version: ${pkg.version}`, "files:", `  - url: ${nomInstallateur}`, `    sha512: ${sha512}`, `    size: ${contenu.length}`,
  `path: ${nomInstallateur}`, `sha512: ${sha512}`, `releaseDate: '${new Date().toISOString()}'`, ""].join("\n"));
console.log(`✅ ${nomInstallateur} (${Math.round(contenu.length / 1048576)} Mo) et latest.yml dans dist/`);
