// Images officielles d'un jeu : d'abord la copie locale que le client Steam garde dans appcache/librarycache
// (exactement ce que Steam affiche, sans réseau), sinon le CDN de Steam.
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const NOMS = {
  "logo.png": "logo",
  "library_hero.jpg": "hero",
  "library_capsule.jpg": "capsule",
  "library_600x900.jpg": "capsule",
  "library_header.jpg": "header",
  "header.jpg": "header",
};
const CDN = "https://cdn.akamai.steamstatic.com/steam/apps/";

// Renvoie { logo, hero, capsule, header } en URL (file:// si local) et les chemins locaux dans .fichiers.
function imagesJeu(dossierSteam, appid) {
  const res = { fichiers: {} };
  const cache = path.join(dossierSteam || "", "appcache", "librarycache");
  const noter = (fichier, nom) => {
    const cle = NOMS[nom];
    if (cle && !res.fichiers[cle]) res.fichiers[cle] = fichier;
  };
  try {
    // Format actuel : librarycache/<appid>/<empreinte>/logo.png
    const base = path.join(cache, String(appid));
    for (const e of fs.readdirSync(base, { withFileTypes: true })) {
      if (e.isDirectory()) for (const f of fs.readdirSync(path.join(base, e.name))) noter(path.join(base, e.name, f), f);
      else noter(path.join(base, e.name), e.name);
    }
  } catch {}
  // Ancien format : librarycache/<appid>_logo.png
  for (const nom of Object.keys(NOMS)) {
    const f = path.join(cache, `${appid}_${nom}`);
    if (!res.fichiers[NOMS[nom]] && fs.existsSync(f)) res.fichiers[NOMS[nom]] = f;
  }
  for (const [cle, nom] of [["logo", "logo.png"], ["hero", "library_hero.jpg"], ["capsule", "library_600x900.jpg"], ["header", "header.jpg"]])
    res[cle] = res.fichiers[cle] ? pathToFileURL(res.fichiers[cle]).href : `${CDN}${appid}/${nom}`;
  return res;
}

module.exports = { imagesJeu };

// Test : node images.js "C:\Program Files (x86)\Steam" 4115450
if (require.main === module) console.log(imagesJeu(process.argv[2], process.argv[3]));
