// État de la fenêtre F6, filtres et petites fonctions communes.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
const ipcRenderer = window.pont; // voir pont.js

// Page et filtres retrouvés à la prochaine ouverture.
// gardés par le moteur dans donnees/interface.json (plus sûr que le stockage du navigateur si l'app est coupée net)
const memo = (() => { try { return ipcRenderer.sendSync("memo-lire") || {}; } catch { return {}; } })();
let dernierMemo = "";
const memoriser = () => {
  const m = JSON.stringify({ page: etat.page, filtreSucces: etat.filtreSucces, filtreBiblio: etat.filtreBiblio, triBiblio: etat.triBiblio, zoom: etat.zoom, zoomAuto: etat.zoomAuto, vueAmis: etat.vueAmis, bienvenueVue: etat.bienvenueVue, bandeauxVus: etat.bandeauxVus });
  if (m !== dernierMemo) { dernierMemo = m; ipcRenderer.send("memo", JSON.parse(m)); }
};
const etat = {
  bandeauxVus: Array.isArray(memo.bandeauxVus) ? memo.bandeauxVus.slice(-8) : [], // annonces de l'accueil déjà fermées : « mois:2026-12 »
  page: memo.page || "tableau", filtreSucces: memo.filtreSucces || "afaire", vueAmis: memo.vueAmis || "classement", bienvenueVue: memo.bienvenueVue || null /* version dont le bandeau a été fermé : "1.1" */, filtreBiblio: memo.filtreBiblio || "presque", triBiblio: memo.triBiblio || "auto", recherche: "", zoom: memo.zoom || 1, zoomAuto: memo.zoomAuto !== false,
  modeJeu: false, capture: null, erreurTouche: null, profilId: null, profils: {}, profilsEnRoute: new Set(),
  courant: null, vu: null, biblio: null, analyse: null,
  reglages: { opacite: 0.6, position: "haut-droite", seuil: 5, palette: "auto" },
  choix: null, choixJeu: null, revele: false, reveles: new Set(), chargement: null,
  amis: null, amisListe: null, amisChoix: new Set(), amisProgres: null,
};
// Sans clé Steam, rien ne peut arriver de Steam : on le dit, avec le bouton qui règle le problème.
const sansCle = () => (etat.reglages.cleOk === false && !etat.biblio ? `<div class="vide"><strong>Il manque ta clé API Steam</strong>Le suivi en direct de tes jeux marche déjà. Pour tes points, ta bibliothèque et tes amis, l'app a besoin d'une clé API gratuite, à créer sur le site de Steam.
    <br><button class="bouton" data-ouvrir-reglage="compte">Ajouter ma clé</button></div>` : "");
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
// Qui a ce succès et qui le cherche, parmi tes amis (demandé à Steam quand un jeu s'affiche, voir demanderEntraide).
const entraideDe = (s) => (etat.entraide?.appid === jeuAffiche()?.appid && !jeuAffiche()?.de ? etat.entraide.d?.succes[s.id] : null);
const FILTRES_SUCCES = {
  afaire: ["À faire", (t) => t.filter((s) => !s.fait).sort((a, b) => b.ratable - a.ratable || (b.pct ?? 0) - (a.pct ?? 0))],
  plan: ["Plan de chasse", ordrePlan],
  ratables: ["À ne pas rater", (t) => t.filter((s) => s.ratable && !s.fait)],
  rares: ["Rares", (t) => t.filter((s) => !s.fait && estRare(s, seuil())).sort((a, b) => a.pct - b.pct)],
  caches: ["Cachés", (t) => t.filter((s) => s.cache && !s.fait)],
  faits: ["Débloqués", (t) => t.filter((s) => s.fait).sort((a, b) => b.quand - a.quand)],
  tous: ["Tous", (t) => [...t].sort((a, b) => a.fait - b.fait || (b.pct ?? 0) - (a.pct ?? 0))],
  amis: ["À faire entre amis", (t) => t.filter((s) => !s.fait && jeuAffiche()?.fiche?.etiquettes?.[s.id]?.includes("ligne") && entraideDe(s)?.cherchent.length)],
};
const FILTRES_BIBLIO = {
  presque: ["Presque finis", (j) => j.filter((g) => g.restants > 0 && g.faits > 0).sort((a, b) => b.pct - a.pct || a.restants - b.restants)],
  joues: ["Les plus joués", (j) => j.filter((g) => g.restants > 0 && g.faits > 0).sort((a, b) => b.heures - a.heures)],
  finis: ["Vitrine", (j) => j.filter((g) => g.restants === 0).sort((a, b) => finiLe(b) - finiLe(a))],
  zero: ["Pas commencés", (j) => j.filter((g) => g.faits === 0).sort((a, b) => b.heures - a.heures)],
  tous: ["Tous", (j) => [...j].sort((a, b) => a.nom.localeCompare(b.nom))],
};

// ---------- menu déroulant ----------
// Un seul composant pour toute l'app, sur les « popovers » du navigateur : le panneau passe au-dessus de tout (jamais coupé par un cadre),
// se ferme avec Échap ou un clic à côté, et s'ouvre vers le haut s'il n'y a pas la place en bas. Clavier : voir f6-evenements.js.
function menu(id, libelle, contenu, { classe = "", panneau = "", titre = "", fleche = true } = {}) {
  return `<button class="menu-bouton ${classe}" popovertarget="menu-${id}" style="anchor-name:--menu-${id}" ${titre ? `title="${esc(titre)}" aria-label="${esc(titre)}"` : ""}>${libelle}${fleche ? icone("bas", 14) : ""}</button>
    <div id="menu-${id}" popover class="menu-panneau ${panneau}" style="position-anchor:--menu-${id}">${contenu}</div>`;
}
// un choix du menu ; avant : icône ou image, n : compteur, aide : petite ligne dessous
const choixMenu = (attributs, nom, { actif = false, avant = "", n = null, aide = "" } = {}) => `<button class="menu-choix ${actif ? "actif" : ""}" ${actif ? 'aria-current="true"' : ""} ${attributs}>
  ${avant}<span class="menu-nom">${nom}${aide ? `<small>${aide}</small>` : ""}</span>${n !== null ? `<span class="n chiffres">${n}</span>` : ""}<span class="menu-coche">${actif ? icone("ok", 14) : ""}</span></button>`;

// barre d'une liste : ce qu'on affiche (menu), la recherche, puis ce que la page ajoute
function outils(id, filtres, actif, listeSource, attribut, placeholder, suite = "") {
  const compte = Object.fromEntries(Object.entries(filtres).map(([k, [, f]]) => [k, f(listeSource).length]));
  return `<div class="outils">${menu(id, `<b>${filtres[actif][0]}</b><span class="n chiffres">${compte[actif]}</span>`,
    Object.entries(filtres).map(([k, [nom]]) => choixMenu(`${attribut}="${k}"`, nom, { actif: actif === k, n: compte[k] })).join(""), { classe: "menu-filtre", titre: `Afficher : ${filtres[actif][0]}` })}
    <label class="recherche">${icone("chercher", 14)}<input id="recherche" placeholder="${placeholder}" value="${esc(etat.recherche)}"></label>${suite}</div>`;
}
// ordre de la bibliothèque : celui du filtre, ou celui que tu choisis
const TRIS_BIBLIO = {
  auto: ["Conseillé", null], pct: ["Progression", (x, y) => y.pct - x.pct], restants: ["Succès restants", (x, y) => x.restants - y.restants], heures: ["Temps de jeu", (x, y) => (y.heures || 0) - (x.heures || 0)],
  recent: ["Dernier succès", (x, y) => finiLe(y) - finiLe(x)], nom: ["Nom", (x, y) => x.nom.localeCompare(y.nom)],
};

// Listes filtrées affichées (utilisées aussi par la navigation au clavier).
const finiLe = (g) => Math.max(0, ...(g.deblocages || []).map((d) => d[0])); // date du dernier succès = date du 100 %
const ETEINTS_PAR_DEFAUT = ["compagnon", "obs", "nePasDeranger", "discordRecap", "rapports", "overlayRares", "overlayReduit", "notifDebut"]; // réglages désactivés tant qu'on ne les allume pas
// Contenu choisi (jeu de base ou un DLC) : la liste ne garde que ses succès.
const succesDuContenu = (j) => { const e = j.ensembles?.find((x) => x.id === etat.ensemble); if (!e) return j.succes; const ids = new Set(e.ids); return j.succes.filter((s) => ids.has(s.id)); };
const listeSucces = () => { const j = jeuAffiche(); return j ? FILTRES_SUCCES[etat.filtreSucces][1](succesDuContenu(j)).filter((s) => correspond(`${s.nom} ${s.nomEn} ${s.desc}`)) : []; };
const debutChasse = (g) => { const q = (g.deblocages || []).map((d) => d[0]).filter((x) => x > 0); return q.length > 1 ? Math.min(...q) : 0; }; // premier succès du jeu
const listeBiblio = () => (etat.biblio ? trierBiblio(FILTRES_BIBLIO[etat.filtreBiblio][1](etat.biblio.jeux).filter((g) => correspond(g.nom))) : []);
const trierBiblio = (l) => { const f = TRIS_BIBLIO[etat.triBiblio]?.[1]; return f ? [...l].sort(f) : l; };
const estEpingle = (s) => (jeuAffiche()?.epingles || []).includes(s.id);

