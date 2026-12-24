// État de la fenêtre F6, filtres et petites fonctions communes.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
const { ipcRenderer, webFrame, clipboard } = require("electron");

// Page et filtres retrouvés à la prochaine ouverture.
// gardés par le moteur dans donnees/interface.json (plus sûr que le stockage du navigateur si l'app est coupée net)
const memo = (() => { try { return ipcRenderer.sendSync("memo-lire") || {}; } catch { return {}; } })();
let dernierMemo = "";
const memoriser = () => {
  const m = JSON.stringify({ page: etat.page, filtreSucces: etat.filtreSucces, filtreBiblio: etat.filtreBiblio, zoom: etat.zoom, zoomAuto: etat.zoomAuto });
  if (m !== dernierMemo) { dernierMemo = m; ipcRenderer.send("memo", JSON.parse(m)); }
};
const etat = {
  page: memo.page || "succes", filtreSucces: memo.filtreSucces || "afaire", filtreBiblio: memo.filtreBiblio || "presque", recherche: "", zoom: memo.zoom || 1, zoomAuto: memo.zoomAuto !== false,
  modeJeu: false, capture: null, erreurTouche: null, profilId: null, profils: {}, profilCharge: null,
  courant: null, vu: null, biblio: null, analyse: null,
  reglages: { opacite: 0.6, position: "haut-droite", seuil: 5, palette: "auto" },
  choix: null, choixJeu: null, revele: false, reveles: new Set(), chargement: null, themesOuverts: false,
  amis: null, amisListe: null, amisChoix: new Set(), amisProgres: null,
};
const $ = (id) => document.getElementById(id);
const jeuAffiche = () => etat.vu || etat.courant;
const seuil = () => etat.reglages.seuil;
const correspond = (txt) => !etat.recherche || txt.toLowerCase().includes(etat.recherche.toLowerCase());
// Tes propres déblocages (bibliothèque analysée) : un succès caché que tu as déjà eu ne peut plus rien te gâcher.
const jaiDebloque = (appid, nom) => !!nom && (etat.biblio?.jeux || []).some((g) => g.appid === appid && (g.deblocages || []).some((d) => d[2] === nom));
// Succès caché flouté : pas encore eu (chez toi), ou vu chez un ami alors que toi tu ne l'as pas.
const estFlou = (s) => s.cache && !etat.revele && !etat.reveles.has(s.id)
  && (!s.fait || (!!jeuAffiche()?.de && !jaiDebloque(jeuAffiche().appid, s.nom)));
// Même règle pour un succès affiché hors de sa page (profil, activité des amis).
const spoil = (x) => !!x.cache && !etat.revele && !jaiDebloque(x.appid, x.nom);
const nb = (n, mot) => `${n.toLocaleString("fr-FR")} ${mot}${n > 1 ? "s" : ""}`;
const dateFr = (ts) => new Date(ts * 1000).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

const FILTRES_SUCCES = {
  afaire: ["À faire", (t) => t.filter((s) => !s.fait).sort((a, b) => b.ratable - a.ratable || (b.pct ?? 0) - (a.pct ?? 0))],
  ratables: ["Ratables", (t) => t.filter((s) => s.ratable && !s.fait)],
  rares: ["Rares", (t) => t.filter((s) => !s.fait && estRare(s, seuil())).sort((a, b) => a.pct - b.pct)],
  caches: ["Cachés", (t) => t.filter((s) => s.cache && !s.fait)],
  faits: ["Débloqués", (t) => t.filter((s) => s.fait).sort((a, b) => b.quand - a.quand)],
  tous: ["Tous", (t) => [...t].sort((a, b) => a.fait - b.fait || (b.pct ?? 0) - (a.pct ?? 0))],
};
const FILTRES_BIBLIO = {
  presque: ["Presque finis", (j) => j.filter((g) => g.restants > 0 && g.faits > 0).sort((a, b) => b.pct - a.pct || a.restants - b.restants)],
  joues: ["Les plus joués", (j) => j.filter((g) => g.restants > 0 && g.faits > 0).sort((a, b) => b.heures - a.heures)],
  finis: ["Vitrine", (j) => j.filter((g) => g.restants === 0).sort((a, b) => finiLe(b) - finiLe(a))],
  zero: ["Pas commencés", (j) => j.filter((g) => g.faits === 0).sort((a, b) => b.heures - a.heures)],
  tous: ["Tous", (j) => [...j].sort((a, b) => a.nom.localeCompare(b.nom))],
};

function outils(filtres, actif, listeSource, attribut, placeholder) {
  return `<div class="outils">${Object.entries(filtres).map(([k, [nom, f]]) =>
    `<button class="filtre ${actif === k ? "actif" : ""}" ${attribut}="${k}">${nom}<span class="n chiffres">${f(listeSource).length}</span></button>`).join("")}
    <label class="recherche">${icone("chercher", 14)}<input id="recherche" placeholder="${placeholder}" value="${esc(etat.recherche)}"></label></div>`;
}

// Listes filtrées affichées (utilisées aussi par la navigation au clavier).
const finiLe = (g) => Math.max(0, ...(g.deblocages || []).map((d) => d[0])); // date du dernier succès = date du 100 %
const listeSucces = () => { const j = jeuAffiche(); return j ? FILTRES_SUCCES[etat.filtreSucces][1](j.succes).filter((s) => correspond(`${s.nom} ${s.nomEn} ${s.desc}`)) : []; };
const listeBiblio = () => (etat.biblio ? FILTRES_BIBLIO[etat.filtreBiblio][1](etat.biblio.jeux).filter((g) => correspond(g.nom)) : []);
const estEpingle = (s) => (jeuAffiche()?.epingles || []).includes(s.id);

