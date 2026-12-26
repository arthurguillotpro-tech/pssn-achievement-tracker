// Rendu commun : en-tête, menu, barre d'état, défilement gardé, bulles, zoom.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- rendu ----------
const PAGES = { tableau: "Accueil", succes: "Succès", biblio: "Bibliothèque", amis: "Amis", profil: "Profil", bilan: "Bilan", reglages: "Réglages" }; // Réglages : bouton à droite, près de la cloche
// Les mises à jour en direct (déblocage, amis…) redessinent la page : on garde l'endroit où tu as défilé.
const DEFILABLES = ".liste, .page-classement, .liste-classement, .fil-activite, .bloc-activite, .echelle-rangs, .mois-passes, .grille, .choix-jeu, .detail, .contenu-reglages, .menu-reglages, .bilan, .choix-amis, .profil, .membres, .tableau";
let sensArrivee = 0; // -1 : bouton arrière, 1 : bouton avant (glissement très court au lieu de l'arrivée complète)
let derniereVue = "", dernierChoix = "", derniereEntree = "";
// relance une animation CSS d'arrivée sur un élément (classe retirée à la fin pour ne pas la rejouer au prochain rendu)
function rejouer(el, classe) {
  if (!el) return;
  el.classList.remove(classe); void el.offsetWidth; el.classList.add(classe);
  clearTimeout(el._finAnim); el._finAnim = setTimeout(() => el.classList.remove(classe), 700);
}

// ---------- retouche de la page ----------
// Pose le nouveau contenu en gardant les éléments qui n'ont pas changé : l'icône sous la souris reste la même pendant une mise à jour
// (sinon son effet de survol repartait de zéro à chaque fois), les images ne clignotent pas et une saisie en cours est gardée.
// Images que Steam n'a pas : notées, pour ne pas les redemander à chaque retouche (elles le sont en rouvrant la page).
const imagesAbsentes = new WeakSet(), adressesAbsentes = new Set();
const moule = document.createElement("template"); // contenu inerte : rien ne se charge avant d'être posé
const cleNoeud = (e) => (e.nodeType !== 1 ? "" : e.id || e.dataset.jeu || e.dataset.succes || e.dataset.profil || e.dataset.ami || e.dataset.voirSucces || e.dataset.reglage || e.dataset.bascule || "");
function memeNoeud(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeName === "VIDEO" && b.dataset?.video) return a.dataset.video === b.dataset.video; // arrière-plan animé déjà branché
  if (a.nodeName !== b.nodeName || cleNoeud(a) !== cleNoeud(b)) return false;
  // une autre image (ou une image en échec) est remplacée : sinon l'ancienne resterait affichée le temps que la nouvelle arrive
  return a.nodeName !== "IMG" || (a.dataset.origine || a.getAttribute("src")) === b.getAttribute("src");
}
function accorder(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeName === "VIDEO" || a.dataset.origine || a.dataset.libre !== undefined) return; // data-libre : zone animée ailleurs (aperçu des notifications)
  if (a.nodeName !== "INPUT" && cleNoeud(a) && a.isEqualNode(b)) return; // un jeu, un succès ou un ami inchangé : comparé d'un coup par le navigateur
  if (imagesAbsentes.has(a)) { aRemasquer.push(a); return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === "style" && a.cadree)) a.removeAttribute(name); // tailles posées par cadrerGrille() : gardées
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.nodeName === "INPUT" && b.hasAttribute("value") && a !== document.activeElement && a.value !== b.getAttribute("value")) a.value = b.getAttribute("value");
  accorderEnfants(a, b);
}
function accorderEnfants(a, b) {
  const libres = [...a.childNodes], parCle = new Map();
  const voulus = [...b.childNodes].filter((v) => !(v.nodeName === "IMG" && adressesAbsentes.has(v.getAttribute("src")) && v.dataset.secours === "retirer"));
  for (const n of libres) { const c = cleNoeud(n); if (c) (parCle.get(c) || parCle.set(c, []).get(c)).push(n); }
  const pris = new Set();
  let i = 0;
  const trouves = voulus.map((v) => {
    const c = cleNoeud(v);
    let n = null;
    if (c) n = (parCle.get(c) || []).find((x) => !pris.has(x) && memeNoeud(x, v));
    else for (let k = i, essais = 0; k < libres.length && essais < 6; k++) { if (pris.has(libres[k])) continue; if (memeNoeud(libres[k], v)) { n = libres[k]; i = k + 1; break; } essais++; }
    if (n) pris.add(n);
    return n || null;
  });
  for (const n of libres) if (!pris.has(n)) n.remove(); // d'abord ce qui part : le reste n'a presque jamais besoin de bouger
  voulus.forEach((v, k) => {
    const n = trouves[k], place = a.childNodes[k] || null;
    if (n) { if (n !== place) a.insertBefore(n, place); accorder(n, v); } else a.insertBefore(document.importNode(v, true), place);
  });
}
let aRemasquer = [];
function poser(el, html) {
  moule.innerHTML = html; aRemasquer = [];
  accorderEnfants(el, moule.content);
  for (const i of aRemasquer) if (i.isConnected) secourir(i); // le nom à la place du logo, etc.
}

let aRendre = false, dernierContenu = "";
document.addEventListener("visibilitychange", () => { if (!document.hidden && aRendre) rendre(); });
let derniereTeinte = "";

function rendre() {
  if (document.hidden) { aRendre = true; return; } // fenêtre cachée : rien à dessiner, on le fera à la réouverture
  aRendre = false;
  // pas encore configuré (première installation) : l'assistant d'accueil, sans menu
  const enAccueil = etat.reglages.pret === false;
  document.body.classList.toggle("en-accueil", enAccueil);
  if (enAccueil) { etat.page = "accueil"; preparerAccueil(); } else if (etat.page === "accueil") etat.page = "tableau";
  $("vers-reglages").classList.toggle("actif", etat.page === "reglages");
  const j = jeuAffiche();
  const teinte = JSON.stringify([etat.reglages.palette || "auto", j?.couleurs]);
  if (teinte !== derniereTeinte) { derniereTeinte = teinte; appliquerTheme(etat.reglages.palette || "auto", j?.couleurs); } // Auto : couleurs du jeu affiché
  // Fond d'ambiance : petite image déjà floutée par le moteur (elle arrive juste après le jeu).
  const fondArt = j?.fond || "";
  if ($("ambiance").dataset.art !== fondArt) {
    $("ambiance").dataset.art = fondArt;
    $("ambiance").style.setProperty("--art", fondArt ? `url('${fondArt}')` : "none");
  }
  poser($("menu"), Object.entries(PAGES).filter(([k]) => k !== "reglages").map(([k, v]) => `<button data-page="${k}" class="${etat.page === k ? "actif" : ""}">${v}</button>`).join(""));
  // champ de saisie en cours (recherche, ami, réglage) : il garde le curseur même si une mise à jour en direct redessine la page
  const champ = document.activeElement?.matches?.("input[id]") ? document.activeElement : null;
  const focus = champ ? { id: champ.id, pos: champ.type === "range" ? null : champ.selectionStart } : null;
  const vue = [etat.page, etat.filtreSucces, etat.filtreBiblio, etat.triBiblio, j?.appid, etat.recherche, etat.profilId].join("|"), choix = `${etat.choix}|${etat.choixJeu}`;
  const garde = vue === derniereVue ? [...$("page").querySelectorAll(DEFILABLES)].map((e) => (e.classList.contains("detail") && choix !== dernierChoix ? 0 : e.scrollTop)) : [];
  noterPosition();
  if (etat.page === "profil") demanderProfil(idProfil());
  else if (etat.page === "tableau") demanderProfil(moiId()); // accueil : tes derniers trophées
  if ((etat.page === "amis" || etat.page === "tableau") && Date.now() - (etat.activiteDate || 0) > 60000 && (etat.amis?.membres || []).length) { etat.activiteDate = Date.now(); ipcRenderer.send("activite"); }
  // animation d'arrivée : seulement quand on change de page, d'onglet ou de succès choisi, jamais pour une mise à jour en direct
  const cleEntree = [etat.page, etat.vueAmis, etat.sectionReglage, etat.profilId, etat.anneeBilan, j?.appid].join("|");
  const nouvellePage = cleEntree !== derniereEntree, nouveauChoix = choix !== dernierChoix;
  const contenu = bienvenue() + { tableau: pageTableau, succes: pageSucces, biblio: pageBiblio, profil: pageProfil, amis: pageAmis, bilan: pageBilan, reglages: pageReglages, accueil: pageAccueil }[etat.page]();
  // d'un profil à l'autre : la liste des membres reste en place, seul le profil change et repart du haut
  const autreProfil = nouvellePage && etat.page === "profil" && !!$("page").querySelector(".profil-page");
  if (nouvellePage) adressesAbsentes.clear();
  if (nouvellePage && !autreProfil) $("page").innerHTML = contenu; else if (contenu !== dernierContenu) poser($("page"), contenu); // rien de neuf à afficher : on ne touche à rien
  dernierContenu = contenu;
  if (autreProfil) { derniereEntree = cleEntree; const p = $("page").querySelector(".profil"); p.scrollTop = 0; rejouer(p, "entre"); }
  else if (nouvellePage) { derniereEntree = cleEntree; $("page").classList.remove("entre", "recule", "avance"); rejouer($("page"), sensArrivee < 0 ? "recule" : sensArrivee > 0 ? "avance" : "entre"); }
  else if (nouveauChoix) rejouer($("page").querySelector(".detail, .apercu-jeu"), "entre");
  cadrerGrille(); // tailles exactes avant de remettre le défilement, sinon la grille « saute »
  [...$("page").querySelectorAll(DEFILABLES)].forEach((e, i) => { if (garde[i]) e.scrollTop = garde[i]; });
  if (etat.page === "profil") brancherVideos();
  brancherApercu();
  if (etat.page === "profil" || etat.page === "amis") preparerProfils();
  derniereVue = vue; dernierChoix = `${etat.choix}|${etat.choixJeu}`;
  $("touche-f6").textContent = etat.reglages.touches?.details || "F6";
  ajusterBarre();
  $("rang").dataset.profil = moiId() || "";
  memoriser();
  const moi = etat.amis?.moi;
  const rg = moi && rangPrecis(moi.points);
  $("rang").title = rg?.prochain ? `Voir mon profil · ${rg.prochain.nom} dans ${nombre(rg.prochain.reste)} points` : "Voir mon profil";
  poser($("rang"), moi && aDesPoints() ? `${badgeRang(rg.niveau, 30)}<span><b>${rg.complet}</b><small class="chiffres">${nombre(moi.points)} points</small></span>
    ${rg.prochain ? `<span class="jauge progres"><i style="width:${rg.pct}%"></i></span>` : ""}` : "");
  if (focus && $(focus.id) && $(focus.id) !== document.activeElement) { $(focus.id).focus(); if (focus.pos != null) try { $(focus.id).setSelectionRange(focus.pos, focus.pos); } catch {} }
  const c = etat.courant;
  poser($("etat"), (c ? `<span class="point"></span><span class="texte-etat">Suivi en direct : ${esc(c.nom)}, ${c.succes.filter((s) => s.fait).length} succès sur ${c.succes.length}</span>`
    : `<span class="point off"></span><span class="texte-etat">Aucun jeu Steam lancé pour l'instant</span>`) +
    (etat.reglages.nePasDeranger ? `<button class="ndd" data-bascule="nePasDeranger" title="Clique pour réactiver les notifications">${icone("cloche", 13)} Ne pas déranger</button>` : "") +
    (etat.reglages.majPrete ? `<button class="bouton petit maj" data-maj>${icone("actualiser", 13)} Version ${esc(etat.reglages.majPrete)} prête : redémarrer</button>` : "") +
    `<span class="version"><img class="steam" src="steam.svg" alt=""> Données Steam · PSSN Achievement Tracker ${esc(etat.reglages.version || "0.9")}</span>`);
}

function ouvrirSoluce(type) {
  const j = jeuAffiche(), s = j?.succes.find((x) => x.id === etat.choix);
  if (!s || estFlou(s)) return; // un succès caché ne part pas dans une recherche
  const q = encodeURIComponent(`${j.nom} ${s.nomEn} achievement`);
  ipcRenderer.send("ouvrir", type === "guide" ? `https://www.google.com/search?q=${q}+guide` : `https://www.youtube.com/results?search_query=${q}`);
}

function voirJeu(id) {
  if (etat.vu && !etat.vu.de && etat.vu.appid === id) { Object.assign(etat, { page: "succes", recherche: "" }); return rendre(); } // déjà ouvert
  etat.chargement = id;
  rendre();
  ipcRenderer.send("voir-jeu", id);
}

function epingler() {
  const j = jeuAffiche(), s = j?.succes.find((x) => x.id === etat.choix);
  if (!s || s.fait) return;
  bulle(estEpingle(s) ? "Retiré de tes objectifs" : "Épinglé dans l'overlay", "epingle");
  ipcRenderer.send("epingler", { appid: j.appid, succes: s.id });
}

let minuteurBulle;
function bulle(texte, ic = "ok", duree = 1900) {
  $("bulle").innerHTML = `${icone(ic, 15)}${esc(texte)}`;
  $("bulle").classList.add("vue");
  clearTimeout(minuteurBulle);
  minuteurBulle = setTimeout(() => $("bulle").classList.remove("vue"), duree);
}

// Fenêtre agrandie : tout grandit avec elle (à partir de 1600 px de large, jusqu'à +35 %), en plus de la taille choisie.
// Grande fenêtre (2K, 4K, ultra-large) : tout grandit avec elle, un peu moins vite qu'elle.
function facteurFenetre() {
  if (!etat.zoomAuto) return 1;
  const l = Math.min(window.outerWidth, window.outerHeight * 1.86); // ultra-large : c'est la hauteur qui limite
  const fenetre = l <= 1920 ? Math.max(1, l / 1600) : 1.2 * (l / 1920) ** 0.65;
  // petite fenêtre sur un grand écran : textes à la taille de l'écran, tant qu'il reste la place d'afficher autant de choses qu'en 1180 × 760
  return Math.max(fenetre, Math.min((screen.height / 1080) ** 0.65, window.outerWidth / 1180, window.outerHeight / 760));
}
let zoomApplique = 0;
function appliquerZoom() {
  const z = Math.round(etat.zoom * facteurFenetre() * 100) / 100;
  if (z !== zoomApplique) { zoomApplique = z; ipcRenderer.zoom(z); }
}
function zoomer(z, annoncer = true) {
  etat.zoom = Math.min(1.6, Math.max(0.7, Math.round(z * 100) / 100));
  appliquerZoom();
  memoriser();
  if (annoncer) { bulle(`Taille de l'interface : ${Math.round(etat.zoom * 100)} %`, "chercher"); if (etat.page === "reglages") rendre(); }
}

// Choix d'un raccourci : lettres par caractère (AZERTY ou QWERTY), chiffres et le reste par position.
function versRaccourci(e) {
  if (["Control", "Shift", "Alt", "Meta", "AltGraph"].includes(e.key)) return null; // on attend la vraie touche
  const speciales = { Insert: "Insert", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown", Pause: "Pause", ScrollLock: "Scrolllock", Space: "Space",
    ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", NumpadAdd: "numadd", NumpadSubtract: "numsub", NumpadMultiply: "nummult", NumpadDivide: "numdiv" };
  const nom = /^F([1-9]|1\d|2[0-4])$/.test(e.key) ? e.key
    : /^[a-z]$/i.test(e.key) ? e.key.toUpperCase()
    : e.code.startsWith("Digit") ? e.code.slice(5)
    : /^Numpad\d$/.test(e.code) ? "num" + e.code.slice(-1)
    : speciales[e.code];
  if (!nom) return "";
  const mods = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift"].filter(Boolean);
  // Une lettre ou un chiffre seul bloquerait cette touche dans tous tes programmes et tes jeux.
  if (!mods.length && !/^(F\d+|Insert|Home|End|PageUp|PageDown|Pause|Scrolllock|num.+)$/.test(nom)) return "";
  return [...mods, nom].join("+");
}
function arreterCapture() {
  if (!etat.capture) return;
  etat.capture = null;
  ipcRenderer.send("capture-touche", false);
}

// Navigation au clavier : flèches, Entrée, P, / ou Ctrl+F, 1 à 5, Échap.
function deplacer(pas) {
  if (etat.page === "succes") {
    const l = listeSucces(), i = l.findIndex((s) => s.id === etat.choix);
    etat.choix = l[Math.min(Math.max(i + pas, 0), l.length - 1)]?.id ?? etat.choix;
  } else if (etat.page === "biblio") {
    const l = listeBiblio(), i = l.findIndex((g) => g.appid === etat.choixJeu);
    etat.choixJeu = l[Math.min(Math.max(i + pas, 0), l.length - 1)]?.appid ?? etat.choixJeu;
  }
  rendre();
  const c = document.querySelector(".choisi"); c?.scrollIntoView({ block: "nearest" });
  if (c && document.activeElement?.matches(".ligne, .capsule")) c.focus(); // le clavier suit la sélection
}

function sauver(cle, valeur) {
  etat.reglages = { ...etat.reglages, [cle]: valeur };
  envois[cle] = ++numeroEnvoi;
  ipcRenderer.send("reglages", { [cle]: valeur }, numeroEnvoi);
}
// Réponse du moteur : un réglage recliqué entre-temps garde ta dernière valeur, au lieu de revenir en arrière un instant.
let numeroEnvoi = Date.now(); const envois = {};
function recevoirReglages(r) {
  const garde = Object.fromEntries(Object.keys(envois).filter((k) => envois[k] > (r.recu || 0)).map((k) => [k, etat.reglages[k]]));
  etat.reglages = { ...etat.reglages, ...r, ...garde };
}



// ---------- historique : bouton retour, boutons latéraux de la souris, Alt+← et Alt+→ ----------
// Une position = page + profil ouvert + jeu affiché. Changer de filtre ou de succès sélectionné ne compte pas.
const hist = { avant: [], apres: [], pos: null, attendu: null };
const positionActuelle = () => ({ page: etat.page, profilId: etat.profilId, donnees: etat.vu, t: Date.now(), vu: etat.vu ? { appid: etat.vu.appid, de: etat.vu.de?.steamid || null, nom: etat.vu.nom } : null });
const clePos = (p) => JSON.stringify([p.page, p.profilId, p.vu?.appid, p.vu?.de]);
function noterPosition() {
  if (etat.page === "accueil") return;
  const p = positionActuelle(), k = clePos(p);
  // retour vers un jeu : on attend qu'il soit chargé sans enregistrer les étapes intermédiaires (5 s au plus)
  const retour = hist.attendu;
  if (hist.attendu) { if (k === hist.attendu.k || Date.now() - hist.attendu.t > 5000) hist.attendu = null; else return majBoutonsHist(); }
  if (hist.pos && k !== clePos(hist.pos)) {
    hist.pos.defil = [...$("page").querySelectorAll(DEFILABLES)].map((e) => e.scrollTop); // la page affichée est encore l'ancienne
    hist.avant.push(hist.pos); if (hist.avant.length > 50) hist.avant.shift();
    hist.apres = [];
    if (!retour) etat.chargement = null; // parti ailleurs : le jeu demandé ne doit plus prendre la place
  }
  if (!hist.pos || k !== clePos(hist.pos)) hist.pos = p;
  majBoutonsHist();
}
let dernierSaut = { t: 0, source: "" };
function naviguer(sens, source = "app") {
  // un même clic arrive parfois deux fois, par la souris puis par Windows : le doublon est ignoré, pas les clics rapides
  if (source !== "app" && dernierSaut.source !== "app" && source !== dernierSaut.source && Date.now() - dernierSaut.t < 300) return;
  dernierSaut = { t: Date.now(), source };
  const pile = sens < 0 ? hist.avant : hist.apres, autre = sens < 0 ? hist.apres : hist.avant;
  const cible = pile.pop();
  if (!cible) return;
  hist.pos.defil = [...$("page").querySelectorAll(DEFILABLES)].map((e) => e.scrollTop);
  if (etat.vu && etat.vu.appid === hist.pos.vu?.appid) Object.assign(hist.pos, { donnees: etat.vu });
  autre.push(hist.pos);
  hist.pos = cible;
  arreterCapture();
  Object.assign(etat, { page: cible.page, profilId: cible.profilId, recherche: "", choix: null });
  if (cible.donnees && Date.now() - cible.t < 1800000) { // jeu déjà vu il y a moins de 30 min : affiché tout de suite, sans repasser par Steam
    etat.vu = !cible.vu.de && etat.courant?.appid === cible.vu.appid ? null : cible.donnees; etat.chargement = null; hist.attendu = null;
  } else if (cible.vu) {
    hist.attendu = { k: clePos(cible), t: Date.now() };
    etat.chargement = cible.vu.appid;
    ipcRenderer.send("voir-jeu", { appid: cible.vu.appid, steamid: cible.vu.de || undefined });
  } else etat.vu = etat.chargement = null;
  sensArrivee = sens;
  rendre();
  sensArrivee = 0;
  if (cible.defil) [...$("page").querySelectorAll(DEFILABLES)].forEach((e, i) => { if (cible.defil[i]) e.scrollTop = cible.defil[i]; }); // avant le premier affichage : aucun saut
}
const nomPos = (p) => !p ? "" : p.vu && p.page === "succes" ? `les succès de ${p.vu.nom || "ce jeu"}` : p.page === "profil" && p.profilId && p.profilId !== moiId()
  ? `le profil de ${etat.amis?.profils?.[p.profilId]?.nom || "ton ami"}` : PAGES[p.page] || "";
function majBoutonsHist() {
  const r = hist.avant.at(-1), s = hist.apres.at(-1);
  $("precedent").disabled = !r; $("suivant").disabled = !s;
  $("precedent").title = r ? `Revenir à ${nomPos(r)} (bouton arrière de la souris, Alt+←)` : "Rien avant";
  $("suivant").title = s ? `Aller à ${nomPos(s)} (bouton avant de la souris, Alt+→)` : "Rien après";
}


// ---------- en-tête qui tient toujours dans la fenêtre ----------
// Si tout ne tient pas (taille, zoom, long nom de rang), on retire des détails un par un au lieu de déborder.
const SERRAGES = ["serre-1", "serre-2", "serre-3"];
let cleBarre = "";
function ajusterBarre() {
  const b = document.querySelector(".barre");
  // on ne remesure que si quelque chose a pu changer la largeur de l'en-tête (mesurer force le navigateur à recalculer la page)
  const cle = `${innerWidth}|${$("rang").textContent}|${document.body.className}|${$("touche-f6").textContent}`;
  if (cle === cleBarre) return;
  cleBarre = cle;
  b.classList.remove(...SERRAGES);
  for (const n of SERRAGES) { if (b.scrollWidth <= b.clientWidth + 1) break; b.classList.add(n); }
}
let minuteurTaille = null;
window.addEventListener("resize", () => { cancelAnimationFrame(minuteurTaille); minuteurTaille = requestAnimationFrame(() => { appliquerZoom(); ajusterBarre(); cadrerGrille(); }); });

// Bibliothèque : deux rangées entières remplissent la hauteur de la grille, affiches à leur vrai format (2:3, jamais rognées).
// La colonne de gauche fait juste la largeur de ses affiches (7 au plus) et le panneau du jeu prend tout le reste : jamais de vide entre les deux.
// Les rangées ont une hauteur exacte, ce qui garde le défilement au même endroit quand la page se redessine.
const GRILLE = { pad: 16, ecartY: 20, ecartX: 16, bas: 46, barre: 11, minAffiche: 125, panneauMin: 360, panneauMax: 760 };
function cadrerGrille() {
  const c = document.querySelector(".biblio-colonnes"), g = c?.querySelector(".grille");
  if (!g || !g.clientHeight) return;
  c.cadree = g.cadree = true;
  const ecart = parseFloat(getComputedStyle(c).columnGap) || 16;
  const haut = (n) => (g.clientHeight - 2 * GRILLE.pad - (n - 1) * GRILLE.ecartY) / n - GRILLE.bas; // hauteur d'affiche pour n rangées entières
  const rangs = haut(2) >= GRILLE.minAffiche ? 2 : 1; // petite fenêtre : une rangée de grandes affiches plutôt que deux de timbres
  let affiche = Math.max(GRILLE.minAffiche, haut(rangs)), larg = affiche * 2 / 3;
  const bord = 2 * GRILLE.pad + GRILLE.barre, largeur = (n) => bord + n * larg + (n - 1) * GRILLE.ecartX;
  const place = c.clientWidth - ecart - Math.max(300, Math.min(GRILLE.panneauMin, c.clientWidth * 0.36)); // petite fenêtre : panneau plus étroit
  let cols = Math.min(7, Math.floor((place - bord + GRILLE.ecartX) / (larg + GRILLE.ecartX)));
  const serree = (place - bord - cols * GRILLE.ecartX) / (cols + 1); // une affiche de plus par rangée si elles n'ont qu'à maigrir un peu
  if (cols < 7 && serree >= larg * 0.85) { cols++; larg = serree; affiche = larg * 1.5; }
  while (cols < 10 && c.clientWidth - ecart - largeur(cols + 1) > GRILLE.panneauMax) cols++; // très grand écran : plus de jeux plutôt qu'un panneau géant
  if (cols < 3) { cols = 3; larg = Math.min(larg, (place - bord - 2 * GRILLE.ecartX) / 3); affiche = larg * 1.5; } // fenêtre étroite : trois affiches un peu plus petites
  c.style.gridTemplateColumns = `${Math.ceil(largeur(cols))}px minmax(0, 1fr)`;
  // une seule rangée : l'écart la pousse assez loin pour que la suivante reste entièrement sous le bord
  for (const [k, v] of [["cols", cols], ["rangs", rangs], ["affiche", affiche + "px"], ["larg", larg + "px"],
    ["ecart", rangs > 1 ? Math.max(GRILLE.ecartY, g.clientHeight - 2 * GRILLE.pad - 2 * (affiche + GRILLE.bas)) + "px" : Math.max(GRILLE.ecartY, g.clientHeight - GRILLE.pad - affiche - GRILLE.bas) + "px"]]) g.style.setProperty("--" + k, v);
}

// Arrivée de la 1.0 : un bandeau unique qui montre les grandes nouveautés, jusqu'à ce qu'on le ferme.
// Bandeau de bienvenue d'une nouvelle version (1.1, 1.2…) : une fois fermé, il ne revient qu'à la version suivante.
const versionCourte = () => (etat.reglages.version || "").split(".").slice(0, 2).join(".");
function bienvenue() {
  // une seule question, une seule fois ; tant qu'on n'a pas répondu, rien n'est envoyé
  if (etat.page !== "accueil" && etat.reglages.rapports === null) return `<section class="bienvenue accord"><span class="bienvenue-titre">${icone("info", 16)} <b>Aider à corriger les bugs ?</b></span>
    <span class="bienvenue-texte">L'app peut envoyer ses erreurs à son créateur. Jamais ta clé, ton pseudo ni ton identifiant Steam.</span>
    <span class="bienvenue-actions"><button class="bouton second petit" data-rapports="0">Non merci</button><button class="bouton second petit" data-rapports="1">D'accord</button></span></section>`;
  if (etat.page === "accueil" || versionCourte() !== "1.3" || etat.bienvenueVue === versionCourte()) return "";
  return `<section class="bienvenue"><span class="bienvenue-titre">${icone("etoile", 16)} <b>Nouveau dans la 1.3</b></span>
    <span class="bienvenue-texte">12 rangs au lieu de 7, avec leurs nouveaux badges.</span>
    <span class="bienvenue-actions"><button class="bouton petit" data-bienvenue="rangs">${icone("trophee", 13)} Voir les rangs</button>
      <button class="ctrl" data-bienvenue="fermer" title="Fermer" aria-label="Fermer">${icone("fermer", 14)}</button></span></section>`;
}
