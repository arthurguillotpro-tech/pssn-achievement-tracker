// Lit les fichiers que Steam écrit dans Steam/appcache/stats/ dès qu'un succès tombe.
// UserGameStatsSchema_<appid>.bin : quel succès correspond à quel bit de quel stat (+ descriptions, même cachées).
// UserGameStats_<compte>_<appid>.bin : tes bits débloqués et leurs dates.
const fs = require("fs");

// Format "KeyValues binaire" de Valve : type (1 octet), clé (texte terminé par 0), valeur.
function parseKV(buf) {
  let i = 0;
  const texte = () => { const fin = buf.indexOf(0, i); const s = buf.toString("utf8", i, fin); i = fin + 1; return s; };
  function objet() {
    const o = {};
    for (;;) {
      const type = buf[i++];
      if (type === 0x08 || type === undefined) return o;
      const cle = texte();
      if (type === 0x00) o[cle] = objet();
      else if (type === 0x01) o[cle] = texte();
      else if (type === 0x02) { o[cle] = buf.readInt32LE(i); i += 4; }
      else if (type === 0x03) { o[cle] = buf.readFloatLE(i); i += 4; }
      else if (type === 0x07 || type === 0x0a) { o[cle] = Number(buf.readBigUInt64LE(i)); i += 8; }
      else throw new Error(`Type KeyValues inconnu 0x${type.toString(16)}`);
    }
  }
  return objet();
}

// Liste des succès du schéma : { id, stat, bit, nomEn, desc, fr, progres, ens }
// ens : l'ensemble Steam du succès (jeu de base, chaque DLC) ; liste.groupes donne leurs noms { id: nom }.
// progres : pour un succès à compteur (« marquez 100 buts »), la stat suivie et l'objectif { statId, flottant, min, max }.
function lireSchema(fichier) {
  const racine = parseKV(fs.readFileSync(fichier));
  const stats = Object.values(racine)[0]?.stats || {};
  const groupes = Object.values(racine)[0]?.groups || {};
  const parNom = Object.fromEntries(Object.entries(stats).filter(([, st]) => st.name).map(([id, st]) => [st.name, { id, type: st.type }]));
  const liste = [];
  for (const [statId, st] of Object.entries(stats)) {
    for (const [bit, b] of Object.entries(st.bits || {})) {
      const d = b.display?.desc || {};
      const p = b.progress, suivie = p?.value?.operation === "statvalue" && parNom[p.value.operand1];
      // fr : Steam a-t-il une version française officielle de ce succès ? (sinon on affiche le texte officiel, sans le traduire nous-mêmes)
      liste.push({
        id: b.name, stat: statId, bit: Number(bit), nomEn: b.display?.name?.english || b.name, desc: d.french || d.english || "", fr: !!b.display?.name?.french,
        progres: suivie ? { statId: suivie.id, flottant: /FLOAT/i.test(suivie.type || ""), min: Number(p.min_val) || 0, max: Number(p.max_val) || 0 } : null,
        ens: b.groupid ?? null,
      });
    }
  }
  liste.groupes = Object.fromEntries(Object.entries(groupes).map(([id, g]) => [id, g?.name?.french || g?.name?.english || ""]));
  return liste;
}

// Valeur d'une stat dans le fichier du joueur (les stats décimales sont stockées comme des entiers bruts).
function valeurStat(cache, statId, flottant) {
  const v = cache[statId]?.data;
  if (typeof v !== "number") return 0;
  if (!flottant) return v;
  const b = Buffer.alloc(4); b.writeInt32LE(v); return b.readFloatLE(0);
}

// Fichier du joueur : succès débloqués (Map id -> date unix) et progression des succès à compteur (Map id -> valeur).
function lireJoueur(fichier, schema) {
  const cache = parseKV(fs.readFileSync(fichier)).cache;
  if (!cache) throw new Error("fichier en cours d'écriture"); // vide un instant : le lire comme « aucun succès » ferait annoncer les anciens comme nouveaux
  const debloques = new Map(), progression = new Map();
  for (const s of schema) {
    const st = cache[s.stat];
    if (((st?.data ?? 0) >>> s.bit) & 1) debloques.set(s.id, st.AchievementTimes?.[s.bit] || 0);
    if (s.progres && s.progres.max > 1) progression.set(s.id, valeurStat(cache, s.progres.statId, s.progres.flottant));
  }
  return { debloques, progression };
}

const lireDebloques = (fichier, schema) => lireJoueur(fichier, schema).debloques;

module.exports = { parseKV, lireSchema, lireJoueur, lireDebloques };

// Test : node steamstats.js <schema.bin> <stats.bin>
if (require.main === module) {
  const [schemaBin, statsBin] = process.argv.slice(2);
  const schema = lireSchema(schemaBin);
  const { debloques: faits, progression } = lireJoueur(statsBin, schema);
  console.log(`${faits.size}/${schema.length} succès débloqués`);
  for (const s of schema) if (progression.has(s.id) && !faits.has(s.id)) console.log(`  en cours ${s.id} : ${progression.get(s.id)} / ${s.progres.max}`);
  console.log(schema.filter((s) => !faits.has(s.id)).map((s) => `  manque ${s.id} (${s.nomEn}) : ${s.desc}`).join("\n"));
}
