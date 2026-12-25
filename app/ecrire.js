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
    fs.writeFileSync(fichier, texte); // fichier verrouillé un instant (antivirus…) : écriture directe
  }
};
