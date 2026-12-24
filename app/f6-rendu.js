// Rendu commun : en-tête, menu, barre d'état, défilement gardé, bulles, zoom.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- rendu ----------
const PAGES = { succes: "Succès", biblio: "Bibliothèque", profil: "Profil", amis: "Amis", bilan: "Bilan", reglages: "Réglages" };
// Les mises à jour en direct (déblocage, amis…) redessinent la page : on garde l'endroit où tu as défilé.
const DEFILABLES = ".liste, .grille, .detail, .reglages, .bilan, .choix-amis, .profil";
let derniereVue = "", dernierChoix = "";

let aRendre = false;
document.addEventListener("visibilitychange", () => { if (!document.hidden && aRendre) rendre(); });
let derniereTeinte = "";

function rendre() {
  if (document.hidden) { aRendre = true; return; } // fenêtre cachée : rien à dessiner, on le fera à la réouverture
  aRendre = false;
  // pas encore configuré (première installation) : l'assistant d'accueil, sans menu
  const enAccueil = etat.reglages.pret === false;
  document.body.classList.toggle("en-accueil", enAccueil);
  if (enAccueil) { etat.page = "accueil"; preparerAccueil(); } else if (etat.page === "accueil") etat.page = "succes";
  const j = jeuAffiche();
  const teinte = JSON.stringify([etat.reglages.palette || "auto", j?.couleurs]);
  if (teinte !== derniereTeinte) { derniereTeinte = teinte; appliquerTheme(etat.reglages.palette || "auto", j?.couleurs); } // Auto : couleurs du jeu affiché
  // Fond d'ambiance : petite image préparée par le moteur (flou quasi gratuit) ; à défaut, la grande image floutée.
  const fondArt = j ? j.fond || j.images?.hero || art(j.appid, "library_hero.jpg") : "";
  if ($("ambiance").dataset.art !== fondArt) {
    $("ambiance").dataset.art = fondArt;
    $("ambiance").style.setProperty("--art", fondArt ? `url('${fondArt}')` : "none");
    $("ambiance").classList.toggle("leger", !!j?.fond);
  }
  $("menu").innerHTML = Object.entries(PAGES).map(([k, v]) => `<button data-page="${k}" class="${etat.page === k ? "actif" : ""}">${v}</button>`).join("");
  const focus = document.activeElement?.id === "recherche" ? document.activeElement.selectionStart : null;
  const vue = [etat.page, etat.filtreSucces, etat.filtreBiblio, j?.appid, etat.recherche, etat.profilId].join("|"), choix = `${etat.choix}|${etat.choixJeu}`;
  const garde = vue === derniereVue ? [...$("page").querySelectorAll(DEFILABLES)].map((e) => (e.classList.contains("detail") && choix !== dernierChoix ? 0 : e.scrollTop)) : [];
  if (etat.page === "profil") demanderProfil(idProfil());
  if (etat.page === "amis" && Date.now() - (etat.activiteDate || 0) > 60000 && (etat.amis?.membres || []).length) { etat.activiteDate = Date.now(); ipcRenderer.send("activite"); }
  $("page").innerHTML = { succes: pageSucces, biblio: pageBiblio, profil: pageProfil, amis: pageAmis, bilan: pageBilan, reglages: pageReglages, accueil: pageAccueil }[etat.page]();
  [...$("page").querySelectorAll(DEFILABLES)].forEach((e, i) => { if (garde[i]) e.scrollTop = garde[i]; });
  derniereVue = vue; dernierChoix = `${etat.choix}|${etat.choixJeu}`;
  $("touche-f6").textContent = etat.reglages.touches?.details || "F6";
  $("rang").dataset.profil = moiId() || "";
  memoriser();
  const moi = etat.amis?.moi;
  $("rang").title = moi?.rang?.suivant ? `Voir mon profil · ${moi.rang.nomSuivant} à ${nombre(moi.rang.suivant)} points` : "Voir mon profil";
  $("rang").innerHTML = moi && aDesPoints() ? `${icone("trophee", 15)}<span><b>${esc(moi.rang.nom)}</b><small class="chiffres">${nombre(moi.points)} points</small></span>
    ${moi.rang.suivant ? `<span class="jauge progres"><i style="width:${((moi.points - moi.rang.min) / (moi.rang.suivant - moi.rang.min)) * 100}%"></i></span>` : ""}` : "";
  if (focus !== null && $("recherche")) { $("recherche").focus(); $("recherche").setSelectionRange(focus, focus); }
  const c = etat.courant;
  $("etat").innerHTML = (c ? `<span class="point"></span><span class="texte-etat">Suivi en direct : ${esc(c.nom)}, ${c.succes.filter((s) => s.fait).length} succès sur ${c.succes.length}</span>`
    : `<span class="point off"></span><span class="texte-etat">Aucun jeu Steam lancé pour l'instant</span>`) +
    (etat.reglages.majPrete ? `<button class="bouton petit maj" data-maj>${icone("actualiser", 13)} Version ${esc(etat.reglages.majPrete)} prête : redémarrer</button>` : "") +
    `<span class="version"><img class="steam" src="steam.svg" alt=""> Données Steam · PSSN Achievement Tracker ${esc(etat.reglages.version || "0.9")}</span>`;
}

function ouvrirSoluce(type) {
  const j = jeuAffiche(), s = j?.succes.find((x) => x.id === etat.choix);
  if (!s) return;
  const q = encodeURIComponent(`${j.nom} ${s.nomEn} achievement`);
  ipcRenderer.send("ouvrir", type === "guide" ? `https://www.google.com/search?q=${q}+guide` : `https://www.youtube.com/results?search_query=${q}`);
}

function voirJeu(id) {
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

function zoomer(z, annoncer = true) {
  etat.zoom = Math.min(1.6, Math.max(0.7, Math.round(z * 100) / 100));
  webFrame?.setZoomFactor(etat.zoom);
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
  document.querySelector(".choisi")?.scrollIntoView({ block: "nearest" });
}

function sauver(cle, valeur) {
  etat.reglages = { ...etat.reglages, [cle]: valeur };
  ipcRenderer.send("reglages", { [cle]: valeur });
}

