// Notifications : ce qu'elles disent, leurs styles et leur file d'attente.
// Le même code dessine l'overlay, la fenêtre de notifications, OBS et l'aperçu des réglages : ce que tu vois en réglant est ce que tu auras en jeu.
// Chargé aussi par le moteur (main.js) pour les catégories, les durées et les réglages reçus d'un ami.
const CATS_NOTIF = {
  ordinaire: { nom: "Bronze et argent", aide: "Tes trophées de bronze et d'argent" },
  rare: { nom: "Or et plus", aide: "Tes trophées d'or, de saphir et de diamant" },
  cent: { nom: "Grands moments", aide: "Un jeu ou un DLC à 100 %, un nouveau rang, l'objectif du groupe" },
  amis: { nom: "Amis", aide: "Leurs trophées, leurs bravos et le classement" },
};
const STYLES_NOTIF = { medaillon: "Médaillon", carte: "Carte", ruban: "Ruban", capsule: "Capsule", affiche: "Affiche", mini: "Mini" };
const SONS_NOTIF = { carillon: "Carillon", cristal: "Cristal", arcade: "Arcade", velours: "Velours", fichier: "Mes sons", aucun: "Aucun son" };
const POSITIONS_NOTIF = { overlay: "Avec l'overlay", "haut-gauche": "En haut à gauche", haut: "En haut au centre", "haut-droite": "En haut à droite", "bas-gauche": "En bas à gauche", bas: "En bas au centre", "bas-droite": "En bas à droite", libre: "Où je veux" };
const FONDS_NOTIF = { auto: "Automatique", theme: "Sombre", degrade: "Dégradé", jeu: "Image du jeu" };
const LUEURS_NOTIF = { sans: "Aucune", douce: "Douce", forte: "Forte", vivante: "Vivante" };
const BAS_NOTIF = { rarete: "Rareté", desc: "Description", alterne: "Les deux", jeu: "Nom du jeu" };
const modele = (x) => ({ style: "medaillon", son: "carillon", duree: 7, fond: "auto", couleur: "", arrondi: 16, opacite: 100, lueur: "douce", bas: "alterne", phrase: "", ...x });
// De base : plus le moment est rare, plus il prend de place et de temps. Tes amis ont une autre forme et un son plus doux : tu sais sans lire si c'est toi ou eux.
const BASE_NOTIF = { ordinaire: modele(), rare: modele({ duree: 8, lueur: "forte" }), cent: modele({ style: "affiche", duree: 10, lueur: "vivante" }), amis: modele({ style: "capsule", son: "velours", duree: 8 }) };
// Ambiances toutes prêtes : couleurs, fond, lueur, coins, sons et durée. Jamais la forme : elle se choisit à part et reste celle que tu as prise.
const ambiance = (commun, cent = {}) => Object.fromEntries(Object.entries(BASE_NOTIF).map(([k, b]) => [k, { ...b, ...commun, ...(k === "cent" ? cent : {}) }]));
const AMBIANCES_NOTIF = {
  Classique: BASE_NOTIF,
  Salon: ambiance({ son: "velours", fond: "theme", couleur: "#f2f5fa", arrondi: 30, lueur: "douce" }),
  Néon: ambiance({ son: "cristal", fond: "theme", arrondi: 6, lueur: "forte" }, { lueur: "vivante" }),
  Éclat: ambiance({ son: "cristal", fond: "degrade", arrondi: 20, lueur: "forte" }, { lueur: "vivante" }),
  Cinéma: ambiance({ son: "velours", fond: "jeu", arrondi: 4, lueur: "sans", duree: 9 }),
  Rétro: ambiance({ son: "arcade", fond: "degrade", arrondi: 0, lueur: "sans" }),
  Discret: ambiance({ son: "velours", fond: "theme", arrondi: 12, lueur: "sans", opacite: 75, duree: 4 }, { duree: 6 }),
};
// Pose une ambiance sur un style : la forme, ta phrase, tes fichiers sons et « Aucun son » restent.
const poserAmbiance = (cats, a) => Object.fromEntries(Object.keys(BASE_NOTIF).map((k) => [k, { ...a[k], style: cats[k].style, phrase: cats[k].phrase, son: ["fichier", "aucun"].includes(cats[k].son) ? cats[k].son : a[k].son }]));

// Réglages venus du disque ou du code d'un ami : seules les valeurs connues passent, le reste reprend la valeur de base.
function propreNotif(x, facteur = 1) {
  const un = (v, liste, base) => (typeof v === "string" && Object.hasOwn(liste, v) ? v : base);
  return Object.fromEntries(Object.entries(BASE_NOTIF).map(([cat, b]) => { const c = x?.[cat] || {}, d = Number(c.duree);
    return [cat, { style: un(c.style, STYLES_NOTIF, b.style), son: un(c.son, SONS_NOTIF, b.son), duree: Number.isFinite(d) && d > 0 ? Math.max(3, Math.min(20, Math.round(d))) : Math.round(b.duree * facteur),
      fond: un(c.fond, FONDS_NOTIF, b.fond), couleur: /^#[0-9a-f]{6}$/i.test(c.couleur) ? c.couleur : "", arrondi: entreBornes(c.arrondi, 0, 30, b.arrondi), opacite: Number(c.opacite) === 96 ? 100 : entreBornes(c.opacite, 40, 100, b.opacite), // 96 : ancienne valeur de base, le texte du jeu se voyait au travers
      
      lueur: un(c.lueur, LUEURS_NOTIF, b.lueur), bas: un(c.bas, BAS_NOTIF, b.bas), phrase: typeof c.phrase === "string" ? c.phrase.replace(/[\u0000-\u001f]/g, " ").slice(0, 40) : "" }]; }));
}
const propreXY = (p) => ({ x: entreBornes(p?.x, 0, 100, 50), y: entreBornes(p?.y, 0, 100, 8) });
// Styles enregistrés par la personne : 20 au plus, noms courts, contenu nettoyé.
const propreStyles = (l) => (Array.isArray(l) ? l : []).filter((s) => s && typeof s.nom === "string" && s.nom.trim()).slice(0, 20).map((s) => ({ nom: s.nom.trim().slice(0, 24), cats: propreNotif(s.cats) }));
// Style d'un jeu : « a:Néon » (ambiance) ou « m:nom » (style enregistré). Effacé ou inconnu : celui de tous les jours.
// Seulement ce que la personne a changé : le reste suivra nos réglages de base s'ils s'améliorent, au lieu de rester figé à leur valeur du jour.
const ecartsNotif = (cats) => Object.fromEntries(Object.entries(propreNotif(cats)).map(([k, c]) => [k, Object.fromEntries(Object.entries(c).filter(([x, v]) => v !== BASE_NOTIF[k][x]))]).filter(([, c]) => Object.keys(c).length));
// Bases des versions 1.5 et 1.6.0, enregistrées telles quelles chez ceux qui n'y avaient pas touché : elles passent à celles d'aujourd'hui.
const ANCIENNES_BASES = { ordinaire: [{ duree: 8 }], rare: [{ duree: 9, lueur: "douce" }], cent: [{ duree: 9 }], amis: [{ style: "medaillon", son: "carillon" }, { duree: 6 }] };
const suivreBase = (cats) => Object.fromEntries(Object.entries(cats).map(([k, c]) => [k, ANCIENNES_BASES[k].some((a) => Object.entries({ ...BASE_NOTIF[k], ...a }).every(([x, v]) => c[x] === v)) ? BASE_NOTIF[k] : c]));
const trouverStyle = (cle, styles) => (typeof cle !== "string" ? null : cle === "a:Passione" ? BASE_NOTIF : // ancien nom de « Classique »
  cle.startsWith("a:") ? (Object.hasOwn(AMBIANCES_NOTIF, cle.slice(2)) ? AMBIANCES_NOTIF[cle.slice(2)] : null) : propreStyles(styles).find((s) => "m:" + s.nom === cle)?.cats || null);
// Bord de l'écran le plus proche, pour savoir d'où elle arrive.
function bordNotif(r) {
  const p = r.notifPosition || "overlay"; if (p === "overlay") return r.position || "haut-droite"; if (p !== "libre") return p;
  const { x, y } = propreXY(r.notifXY), c = x < 34 ? "-gauche" : x > 66 ? "-droite" : ""; return (y < 50 ? "haut" : "bas") + c;
}
const entreBornes = (v, min, max, base) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.max(min, Math.min(max, Math.round(Number(v)))) : base);
const categorieNotif = (canal, n) => (canal === "debut" ? "ordinaire" : canal === "debloque" ? (n.fini ? "cent" : ["or", "saphir", "diamant"].includes(n.palier) ? "rare" : "ordinaire") : ["rang", "ensemble", "objectif"].includes(canal) ? "cent" : canal === "palier" ? "ordinaire" : "amis");

// Style à partager : un petit texte à coller sur Discord. Aucun fichier, aucun code : seulement les choix ci-dessus.
const enBase = (t) => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/=+$/, ""), deBase = (t) => new TextDecoder().decode(Uint8Array.from(atob(t), (c) => c.charCodeAt(0))); // accents compris
const codeStyle = (r) => "PSSN1." + enBase(JSON.stringify([r.notifCats, r.notifPosition, r.notifTaille, r.notifXY]));
function lireStyle(t) {
  const m = /PSSN1\.([A-Za-z0-9+/]{20,4000})/.exec(String(t || "")); if (!m) return null;
  try { const [cats, position, taille, xy] = JSON.parse(deBase(m[1])); return { notifXY: propreXY(xy), notifCats: propreNotif(cats), notifPosition: Object.hasOwn(POSITIONS_NOTIF, position) ? position : "overlay", notifTaille: entreBornes(taille, 70, 160, 100) }; } catch { return null; }
}
if (typeof window === "undefined" && typeof module === "object") module.exports = { get exempleNotif() { return (...x) => exempleNotif(...x); }, CATS_NOTIF, STYLES_NOTIF, SONS_NOTIF, POSITIONS_NOTIF, BASE_NOTIF, AMBIANCES_NOTIF, poserAmbiance, propreNotif, propreXY, propreStyles, ecartsNotif, suivreBase, trouverStyle, entreBornes, categorieNotif, codeStyle, lireStyle };

// ---------- contenu ----------
// Ce qu'un ami a dû faire pour son trophée. Un succès caché ne dévoile rien : tu joueras peut-être à ce jeu.
const detailAmi = (n) => (n.cachee ? "Succès caché : à découvrir dans l'onglet Amis." : n.desc || "");
// Une description unique, quel que soit le style : au-dessus, le titre, en dessous, une image et un trophée.
function decrireNotif(canal, n, seuil = 5) {
  const p = PALIERS[n.palier] || PALIERS.bronze, d = { cat: categorieNotif(canal, n), appid: n.appid, art: n.art };
  if (canal === "debloque") return { ...d, couleur: n.fini ? "var(--bleu)" : p.couleur, quoi: n.fini ? "Jeu terminé à 100 %" : `Trophée ${p.article}`, plus: `+${n.points ?? p.points} points`, ...(n.fini ? { titre: n.jeu || n.nom, sous: `${n.total} succès sur ${n.total}`, gain: n.nom } : { titre: n.nom, sous: phraseRarete(n, seuil).split(", ")[0], desc: n.desc }), nom: n.nom, jeu: n.jeu, rarete: n.pct != null ? pctTxt(n.pct) : "", points: n.points ?? p.points,
    image: n.icone || n.icon, cadre: n.palier, palier: n.palier, son: n.fini ? "diamant" : n.palier, faits: n.faits, total: n.total, fort: d.cat !== "ordinaire", eclats: n.fini || ["saphir", "diamant"].includes(n.palier) };
  if (canal === "ami-rare") return n.platine
    ? { ...d, couleur: "var(--bleu)", quoi: `${n.nom} a fini un jeu à 100 %`, titre: n.jeu, sous: `${n.total} succès sur ${n.total}`, image: n.avatar, rond: true, ic: "amis", palier: "diamant", son: "diamant", fort: true, eclats: true }
    : { ...d, couleur: p.couleur, quoi: n.groupe ? `${n.nom} a eu ${n.groupe} trophées` : `${n.nom} a eu un trophée ${p.article}`, titre: n.groupe ? n.jeu : n.succes, sous: n.groupe ? `Dont « ${n.succes} »` : n.ensemble ? "Sur ta partie en ce moment" : `${n.jeu}${n.pct != null ? `, ${pctTxt(n.pct)}` : ""}`, detail: n.groupe ? "" : detailAmi(n), image: n.avatar, rond: true, ic: "amis", palier: n.palier, son: "ami" };
  if (canal === "depasse") { const moi = n.sens === "moi"; return { ...d, couleur: moi ? "var(--bleu)" : "#ff8a5c", quoi: "Classement", titre: moi ? `Tu passes devant ${n.nom}` : `${n.nom} te dépasse`, sous: moi ? `${nombre(n.moi)} points contre ${nombre(n.points)}` : `${nombre(n.points)} points contre ${nombre(n.moi)} pour toi`, image: n.avatar, rond: true, ic: "trophee", son: moi ? "rang" : "ami" }; }
  if (canal === "bravo") return { ...d, couleur: "#ffcc33", quoi: "Bravo !", titre: phraseBravo(n), sous: `Pour « ${n.succes} »${n.jeu ? `, ${n.jeu}` : ""}`, image: n.avatar, rond: true, ic: "etoile", son: "ami" };
  if (canal === "objectif") return { ...d, couleur: "#ffcc33", quoi: "Objectif du groupe atteint", titre: `${nombre(n.total)} points à\u00a0${n.joueurs}`, sous: n.suite > 1 ? `${n.suite}e semaine réussie d'affilée !` : "Bien joué, tout le monde !", palier: "or", ic: "amis", son: "rang", fort: true, eclats: true };
  if (canal === "palier") return { ...d, couleur: "var(--bleu)", quoi: "Nouveau palier", titre: n.nom, sous: n.prochain ? `${n.prochain.nom} dans ${nombre(n.prochain.reste)} points` : "", rang: n.niveau, son: "argent" };
  if (canal === "ensemble") return { ...d, couleur: "var(--bleu)", quoi: "Terminé à 100 %", titre: n.nom, sous: `${n.total} succès sur ${n.total}${n.chrono ? `, ${n.chrono}` : ""} · ${n.jeu}`, ic: "ruban", son: "rang", fort: true, eclats: true };
  if (canal === "debut") return { ...d, couleur: "var(--bleu)", quoi: "Suivi en direct", titre: n.nom, sous: n.faits ? `${n.faits} succès sur ${n.total}, encore ${n.total - n.faits}` : `${n.total} succès à débloquer`, ic: "lecture", image: n.image, rond: true, son: "aucun", faits: n.faits, total: n.total, pose: true };
  if (canal === "rang") return { ...d, couleur: { 9: "#b06bff", 10: "#4f8dff", 11: "#8fe6ff" }[n.niveau] || "#ffcc33", quoi: "Nouveau rang", titre: n.nom, sous: n.nomSuivant ? `Prochain : ${n.nomSuivant} à ${nombre(n.suivant)} points` : "Le rang le plus haut. Respect.", rang: n.niveau, son: "rang", fort: true };
  return null;
}

// Applique le style choisi : phrase personnelle (mots entre accolades remplacés), ligne du bas, couleur.
function habiller(d, c) {
  const mots = { jeu: d.jeu, points: d.points, rarete: d.rarete, trophee: d.palier && PALIERS[d.palier]?.nom, nom: d.nom || d.titre };
  if (c.phrase && !d.pose) { d.quoi = c.phrase.replace(/\{(\w+)\}/g, (t, m) => (m in mots ? mots[m] ?? "" : t)).trim() || d.quoi; }
  if (!d.gain && (d.desc !== undefined || d.jeu)) { // seulement pour tes trophées : les autres ont leur propre phrase
    if (c.bas === "desc" && d.desc) d.sous = d.desc; else if (c.bas === "jeu" && d.jeu) d.sous = d.jeu; else if (c.bas === "alterne" && d.desc) d.detail = d.desc;
  }
  if (d.gain && c.style !== "affiche") d.sous = `${d.gain} · ${d.sous}`; // les autres formes n'ont pas de place à part pour le dernier succès
  if (d.detail && c.style === "medaillon") d.puis = d.detail; // même chose que les autres formes : la description prend la place du texte à mi-parcours (.nt-a puis .nt-b)
  if (c.style === "ruban" && !d.detail) d.detail = d.sous;
  if (c.couleur) d.couleur = c.couleur;
  return { ...d, style: c.style, fond: c.fond === "auto" ? (["affiche", "medaillon"].includes(c.style) ? "jeu" : "theme") : c.fond, lueur: c.lueur, arrondi: c.arrondi, opacite: c.opacite, sonChoisi: c.son };
}
const estScene = (d) => d.style === "affiche" && (d.cat === "cent" || (d.palier === "diamant" && d.cat === "rare"));
const classesNotif = (d) => `nt s-${d.style} ${estScene(d) ? "scene" : ""} f-${d.fond} l-${d.lueur} ${d.fort ? "fort" : ""}`;
function varsNotif(el, d, duree) {
  if (/ffcc33|--or\)/i.test(d.couleur)) el.style.setProperty("--nt-nuit", "#4a1a02"); else el.style.removeProperty("--nt-nuit"); // l'or assombri vire au kaki : on l'assombrit vers le brun
  for (const [k, v] of Object.entries({ "--p": d.couleur, "--nt-rond": d.arrondi + "px", "--nt-fond": d.opacite / 100, "--duree": (duree || 6000) + "ms" })) el.style.setProperty(k, v); }

// Image large du jeu, derrière le style « Affiche » : la copie de Steam sur ce PC, sinon son site.
const artNotif = (d) => (d.art && location.protocol === "file:" ? d.art : d.appid ? art(d.appid, "header.jpg") : "");
function htmlNotif(d, attente = 0) {
  const visuel = d.rang != null ? `<span class="nt-visuel nu">${badgeRang(d.rang, 64)}</span>` : d.image ? `<span class="nt-visuel ${d.rond ? "rond" : `icone-succes p-${d.cadre || "bronze"} ${d.fort ? "brille" : ""}`}"><img src="${esc(d.image)}" alt="" data-secours="retirer"></span>` : `<span class="nt-visuel rond plein">${icone(d.ic || "cloche", 28)}</span>`;
  const fond = d.fond === "jeu" && d.style !== "mini" ? artNotif(d) : "";
  // Médaillon : notre trophée arrive seul dans une pastille, qui s'ouvre en bandeau puis se referme (voir notif.css)
  if (d.style === "medaillon") return `<span class="nt-barre">${fond ? `<img class="nt-fond" src="${esc(fond)}" alt="" data-secours="retirer">` : ""}</span>
    <span class="nt-medaille"><i class="nt-onde"></i><i class="nt-onde"></i><span>${d.pose && d.image ? `<img src="${esc(d.image)}" alt="" data-secours="retirer">` : d.rang != null ? badgeRang(d.rang, 58) : d.palier ? gemme(d.palier, "moyen", true) : icone(d.ic || "cloche", 32)}</span></span>
    ${visuel}<span class="nt-texte ${d.puis ? "nt-a" : ""}"><em class="quoi"><span>${esc(d.quoi)}</span>${d.plus ? `<span class="nt-plus chiffres">${esc(d.plus)}</span>` : ""}</em><b class="titre large ${d.titre?.length > 24 ? "long" : ""}">${esc(d.titre)}</b><small>${esc(d.sous || "")}</small></span>
    ${d.puis ? `<span class="nt-texte nt-b ${d.puis.length > 95 ? "long" : ""}">${esc(d.puis)}</span>` : ""}${d.palier ? `<span class="nt-trophee">${gemme(d.palier, "moyen", true)}</span>` : ""}
    ${d.total ? `<span class="nt-prog"><span class="jauge progres"><i style="width:${Math.max(0, ((d.faits - 1) / d.total) * 100)}%"></i></span></span>` : ""}<span class="nt-attente chiffres">${attente ? `+${attente}` : ""}</span>`;
  // Affiche pour un grand moment (100 %, rang, diamant) : une vraie scène, avec le trophée ou le badge en grand
  if (estScene(d)) return `${fond ? `<img class="nt-fond" src="${esc(fond)}" alt="" data-secours="retirer">` : ""}<span class="nt-reflet"></span>
    <span class="nt-texte"><em class="quoi"><span>${esc(d.quoi)}</span></em><b class="titre large ${d.titre?.length > 18 ? "long" : ""}">${esc(d.titre)}</b><small>${esc(d.detail || d.sous || "")}</small>
      ${d.gain || d.plus ? `<span class="nt-gain">${d.image ? `<img src="${esc(d.image)}" alt="" data-secours="retirer">` : ""}${d.gain ? `<span>${esc(d.gain)}</span>` : ""}${d.plus ? `<b>${esc(d.plus.replace(" points", ""))}</b>` : ""}</span>` : ""}</span>
    <span class="nt-scene"><i class="nt-flash"></i>${d.rang != null ? badgeRang(d.rang, 118) : gemme(d.gain ? "diamant" : d.palier || "diamant", "grand", true)}</span><span class="nt-temps"></span><span class="nt-attente chiffres">${attente ? `+${attente}` : ""}</span>`;
  return `${fond ? `<img class="nt-fond" src="${esc(fond)}" alt="" data-secours="retirer">` : ""}<span class="nt-reflet"></span>${visuel}
    <span class="nt-texte ${d.detail ? "nt-a" : ""}"><em class="quoi"><span>${esc(d.quoi)}</span>${d.plus ? `<span class="nt-plus chiffres">${esc(d.plus)}</span>` : ""}</em><b class="titre large ${d.titre?.length > 24 ? "long" : ""}">${esc(d.titre)}</b><small>${esc(d.sous || "")}</small></span>${d.detail ? `<span class="nt-texte nt-b ${d.detail.length > 95 ? "long" : ""}">${esc(d.detail)}</span>` : ""}
    ${d.palier ? `<span class="nt-trophee">${gemme(d.palier, "moyen", true)}${d.eclats ? `<span class="nt-eclats">${Array.from({ length: 10 }, (_, k) => `<i style="--a:${k * 36}deg;--k:${k}"></i>`).join("")}</span>` : ""}</span>` : ""}
    ${d.total ? `<span class="nt-prog"><span class="jauge progres"><i style="width:${Math.max(0, ((d.faits - 1) / d.total) * 100)}%"></i></span><span class="chiffres">${d.faits} / ${d.total}</span></span>` : ""}
    <span class="nt-temps"></span><span class="nt-attente chiffres">${attente ? `+${attente}` : ""}</span>`;
}

// ---------- son ----------
async function sonNotif(d, reglages) {
  const volume = (reglages.son === false ? 0 : entreBornes(reglages.notifVolume, 0, 100, 100)) / 100, choix = d.sonChoisi;
  if (!volume || choix === "aucun" || d.son === "aucun") return;
  if (choix === "fichier" && window.pont) {
    try {
      contexteAudio ||= new AudioContext();
      const o = await window.pont.invoke("son-notif", d.cat); // un de tes fichiers, au hasard s'il y en a plusieurs
      if (o) { const s = contexteAudio.createBufferSource(), g = contexteAudio.createGain(); s.buffer = await contexteAudio.decodeAudioData(o.slice().buffer); g.gain.value = volume; s.connect(g).connect(contexteAudio.destination); s.start(0, 0, 15); return; } // 15 secondes au plus
    } catch {} // fichier abîmé ou absent : le carillon le remplace
  }
  jouerSon(d.son, { volume, timbre: choix });
}

// ---------- file d'attente : une notification à la fois ----------
// fini() est appelé quand il n'y a plus rien à montrer.
function fileNotif(el, reglages, { muet = false, fini = () => {} } = {}) {
  const file = [], t = []; let enCours = false, passe = 0;
  const plusTard = (f, ms) => t.push(setTimeout(f, ms));
  function suivante() {
    const n = file.shift();
    if (!n) { enCours = false; el.className = "nt"; el.replaceChildren(); return fini(); }
    enCours = true;
    const r = reglages(), brut = decrireNotif(n.canal, n, r.seuil); if (!brut) return suivante();
    const c = n.rendu || propreNotif(r.notifCats)[brut.cat], d = habiller(brut, c), duree = c.duree * 1000;
    el.className = classesNotif(d); varsNotif(el, d, duree); el.innerHTML = htmlNotif(d, file.length);
    if (!muet && !n.muet) sonNotif(d, r);
    void el.offsetWidth; // relance l'animation
    el.classList.add("nt-joue");
    plusTard(() => battement(true), 900); // le trophée brille juste après son arrivée
    if (d.total) plusTard(() => { const b = el.querySelector(".nt-prog i"); if (b) b.style.width = (d.faits / d.total) * 100 + "%"; }, d.style === "medaillon" ? 2100 : 700);
    plusTard(() => { el.classList.remove("nt-joue"); el.classList.add("nt-sort"); plusTard(suivante, d.style === "medaillon" ? 1500 : 340); }, duree);
  }
  return {
    file, get active() { return enCours; },
    ajouter(n) {
      if (n.essai) { t.splice(0).forEach(clearTimeout); file.splice(0, file.length, n, ...file.filter((x) => !x.essai)); return suivante(); } // demandée par un clic : elle passe devant tout de suite
      file.push(n); if (file.length > 30) file.splice(0, file.length - 30);
      if (!enCours) return suivante();
      const a = el.querySelector(".nt-attente"); if (a) a.textContent = "+" + file.length;
    },
    arreter() { t.splice(0).forEach(clearTimeout); file.length = 0; enCours = false; el.className = "nt"; el.replaceChildren(); },
  };
}
// Côté de l'écran : d'où elle arrive, et contre quel bord se rangent les styles étroits.
function placerNotif(el, position) {
  const g = position.endsWith("gauche"), d = position.endsWith("droite"), bas = position.startsWith("bas");
  for (const [k, v] of Object.entries({ "--dx": g ? "-24px" : d ? "24px" : "0px", "--dy": g || d ? "0px" : bas ? "24px" : "-24px", "--place-g": g ? "0" : "auto", "--place-d": d ? "0" : "auto", "--rognure-g": g ? "0%" : d ? "100%" : "50%", "--rognure-d": g ? "100%" : d ? "0%" : "50%" })) el.style.setProperty(k, v);
  el.classList.toggle("en-bas", bas); el.classList.toggle("a-gauche", g);
}
// Une notification d'exemple par catégorie, pour l'aperçu et le bouton « Voir sur mon écran ».
function exempleNotif(cat, jeu, ami) {
  const s = (palier) => jeu?.succes?.find((x) => x.palier === palier && !x.cache) || jeu?.succes?.find((x) => !x.cache), total = jeu?.succes?.length || 37, base = { appid: jeu?.appid, art: jeu?.images?.header, total };
  const mien = (palier, nom, pct, plus) => { const x = s(palier); return { canal: "debloque", jeu: jeu?.nom || "Un jeu Steam", desc: x?.desc || "La description du succès s'affiche ici", nom: x?.nom || nom, icone: x?.icon || x?.icone || "icone.png", palier, pct, faits: Math.max(1, Math.round(total * .6)), ...base, ...plus }; };
  if (cat === "ordinaire") return mien("argent", "Premier de cordée", 32.4);
  if (cat === "rare") return mien("saphir", "Personne ne l'avait vu venir", 3.2);
  if (cat === "cent") return mien("diamant", "Le tout dernier", 0.8, { faits: total, fini: true });
  return { canal: "ami-rare", nom: ami?.nom || "Un ami", avatar: ami?.avatar || "icone.png", succes: "Exemple d'alerte d'ami", desc: s("or")?.desc || "Ce que ton ami a dû faire s'affiche ici", jeu: jeu?.nom || "Un jeu Steam", pct: 12.5, palier: "or", appid: jeu?.appid, art: jeu?.images?.header };
}

if (typeof window === "undefined" && typeof require !== "undefined" && require.main === module) {
  const assert = require("assert"), { propreNotif: propre } = module.exports;
  assert.deepStrictEqual(propre(null), BASE_NOTIF);
  assert.deepStrictEqual(propre({ rare: { style: "<img onerror=1>", son: "__proto__", duree: 1e9, couleur: "red;}", arrondi: -5, opacite: 0 }, amis: { style: "mini", duree: "4", couleur: "#FF00aa", phrase: 12 } }), { ...BASE_NOTIF, rare: { ...BASE_NOTIF.rare, duree: 20, arrondi: 0, opacite: 40 }, amis: { ...BASE_NOTIF.amis, style: "mini", duree: 4, couleur: "#FF00aa" } });
  for (const a of Object.values(AMBIANCES_NOTIF)) assert.deepStrictEqual(propre(a), a); // les ambiances toutes prêtes sont valides
  { const miens = propre({ rare: { style: "ruban", son: "aucun", phrase: "GG" } }), x = poserAmbiance(miens, AMBIANCES_NOTIF.Éclat).rare; assert.deepStrictEqual([x.style, x.son, x.phrase, x.fond], ["ruban", "aucun", "GG", "degrade"]); }
  assert.deepStrictEqual(module.exports.ecartsNotif(null), {}); // rien de changé : rien d'enregistré
  { const miens = propre({ amis: { style: "ruban", duree: 12 }, cent: { phrase: "GG" } }), e = module.exports.ecartsNotif(miens); assert.deepStrictEqual(e, { cent: { phrase: "GG" }, amis: { style: "ruban", duree: 12 } }); assert.deepStrictEqual(propre(e), miens); }
  { const v15 = propre({ ordinaire: { duree: 8 }, amis: { style: "medaillon", son: "carillon", duree: 8, opacite: 96 }, rare: { duree: 9, lueur: "douce", couleur: "#ff0000" } }), s = module.exports.suivreBase(v15); assert.deepStrictEqual([s.ordinaire, s.amis, s.rare], [BASE_NOTIF.ordinaire, BASE_NOTIF.amis, v15.rare]); } // un style vraiment choisi ne bouge pas
  assert.strictEqual(trouverStyle("a:constructor", []), null); assert.strictEqual(trouverStyle("m:Le mien", [{ nom: "Le mien", cats: AMBIANCES_NOTIF.Néon }]).rare.lueur, "forte");
  assert.strictEqual(bordNotif({ notifPosition: "libre", notifXY: { x: 90, y: 80 } }), "bas-droite");
  assert.strictEqual(propre(null, 0.6).ordinaire.duree, 4); // ancien réglage « Durée courte »
  const mien = { notifCats: propre({ cent: { style: "affiche", son: "cristal", duree: 12, phrase: "Terminé, bébé ! 🏆" } }), notifPosition: "libre", notifTaille: 130, notifXY: { x: 12, y: 88 } };
  assert.deepStrictEqual(lireStyle("Voici le mien : " + codeStyle(mien) + " 🙂"), mien);
  assert.strictEqual(lireStyle("n'importe quoi"), null); assert.strictEqual(lireStyle("PSSN1.AAAAAAAAAAAAAAAAAAAAAAAAAAAA"), null);
  assert.deepStrictEqual([["debloque", { palier: "bronze" }], ["debloque", { palier: "or" }], ["debloque", { palier: "bronze", fini: true }], ["depasse", {}]].map(([c, n]) => categorieNotif(c, n)), ["ordinaire", "rare", "cent", "amis"]);
  console.log("✅ Tests OK");
}
