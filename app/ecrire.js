// Écriture sûre d'un fichier : on écrit une copie puis on la met à la place d'un coup.
// Une coupure de courant ou un plantage au milieu ne laisse jamais un fichier à moitié écrit (config.json, bibliothèque…).
const fs = require("fs");
module.exports = function ecrireSur(fichier, texte) {
  const tmp = `${fichier}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, texte);
    fs.renameSync(tmp, fichier);
  } catch (e) {
    try { fs.rmSync(tmp, { force: true }); } catch {}
    if (e.code === "ENOSPC") throw e; // disque plein : écrire par-dessus viderait le bon fichier
    fs.writeFileSync(fichier, texte); // fichier verrouillé un instant (antivirus…) : écriture directe
  }
};
// Fichier illisible au démarrage : mis de côté avant que l'app en écrive un neuf, pour pouvoir le réparer.
module.exports.mettreDeCote = (fichier) => { try { if (fs.statSync(fichier).size) fs.copyFileSync(fichier, `${fichier}.abime`); } catch {} };
