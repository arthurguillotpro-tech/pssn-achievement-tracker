// État de la fenêtre F6, filtres et petites fonctions communes.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
const { ipcRenderer, webFrame } = require("electron"); // presse-papiers : par le moteur (plus disponible dans la fenêtre depuis Electron 40)

// Page et filtres retrouvés à la prochaine ouverture.
// gardés par le moteur dans donnees/interface.json (plus sûr que le stockage du navigateur si l'app est coupée net)
const memo = (() => { try { return ipcRenderer.sendSync("memo-lire") || {}; } catch { return {}; } })();
let dernierMemo = "";
const memoriser = () => {
  const m = JSON.stringify({ page: etat.page, filtreSucces: etat.filtreSucces, filtreBiblio: etat.filtreBiblio, zoom: etat.zoom, zoomAuto: etat.zoomAuto, vueAmis: etat.vueAmis, bienvenueVue: etat.bienvenueVue });
  if (m !== dernierMemo) { dernierMemo = m; ipcRenderer.send("memo", JSON.parse(m)); }
};
const etat = {
  page: memo.page || "succes", filtreSucces: memo.filtreSucces || "afaire", vueAmis: memo.vueAmis || "classement", bienvenueVue: memo.bienvenueVue || null /* version dont le bandeau a été fermé : "1.1" */, filtreBiblio: memo.filtreBiblio || "presque", recherche: "", zoom: memo.zoom || 1, zoomAuto: memo.zoomAuto !== false,
  modeJeu: false, capture: null, erreurTouche: null, profilId: null, profils: {}, profilsEnRoute: new Set(),
  courant: null, vu: null, biblio: null, analyse: null,
  reglages: { opacite: 0.6, position: "haut-droite", seuil: 5, palette: "auto" },
  choix: null, choixJeu: null, revele: false, reveles: new Set(), chargement: null, themesOuverts: false,
  amis: null, amisListe: null, amisChoix: new Set(), amisProgres: null,
};
const $ = (id) => document.getElementById(id);
const jeuAffiche = () => etat.vu || etat.courant;
const seuil = () => etat.reglages.seuil;
const norm = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); // sans accents ni majuscules
const correspond = (txt) => !etat.recherche || txt.toLowerCase().includes(etat.recherche.toLowerCase());
// Succès caché flouté : même règle que Steam. Il reste secret tant que la personne de la page ne l'a pas débloqué ;
// un succès qu'elle a eu (toi ou ton ami) s'affiche normalement. Cliquer un succès flouté demande confirmation.
const estFlou = (s) => s.cache && !s.fait && !etat.revele && !etat.reveles.has(s.id);
const nb = (n, mot, pluriel) => `${n.toLocaleString("fr-FR")} ${n > 1 ? pluriel || mot + "s" : mot}`;
const dateFr = (ts) => new Date(ts * 1000).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

// ordre du plan de chasse (fiche 100 % calculée par le moteur) ; sans fiche, les succès à faire
const ordrePlan = (t) => { const f = jeuAffiche()?.fiche; if (!f) return t.filter((s) => !s.fait); const m = new Map(t.map((s) => [s.id, s])); return f.plan.flatMap((e) => e.ids).map((id) => m.get(id)).filter(Boolean); };
const FILTRES_SUCCES = {
  afaire: ["À faire", (t) => t.filter((s) => !s.fait).sort((a, b) => b.ratable - a.ratable || (b.pct ?? 0) - (a.pct ?? 0))],
  plan: ["Plan de chasse", ordrePlan],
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
const ETEINTS_PAR_DEFAUT = ["compagnon", "obs", "nePasDeranger", "discordRecap", "rapports", "overlayRares", "overlayReduit"]; // réglages désactivés tant qu'on ne les allume pas
// Contenu choisi (jeu de base ou un DLC) : la liste ne garde que ses succès.
const succesDuContenu = (j) => { const e = j.ensembles?.find((x) => x.id === etat.ensemble); if (!e) return j.succes; const ids = new Set(e.ids); return j.succes.filter((s) => ids.has(s.id)); };
const listeSucces = () => { const j = jeuAffiche(); return j ? FILTRES_SUCCES[etat.filtreSucces][1](succesDuContenu(j)).filter((s) => correspond(`${s.nom} ${s.nomEn} ${s.desc}`)) : []; };
const debutChasse = (g) => { const q = (g.deblocages || []).map((d) => d[0]).filter((x) => x > 0); return q.length > 1 ? Math.min(...q) : 0; }; // premier succès du jeu
const listeBiblio = () => (etat.biblio ? FILTRES_BIBLIO[etat.filtreBiblio][1](etat.biblio.jeux).filter((g) => correspond(g.nom)) : []);
const estEpingle = (s) => (jeuAffiche()?.epingles || []).includes(s.id);

