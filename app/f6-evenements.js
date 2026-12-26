// Clics, clavier et messages du moteur ; démarrage de la fenêtre.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- évènements ----------
// Image de Steam qui ne charge pas (hors ligne, jeu retiré…) : on la cache au lieu d'afficher l'icône d'image cassée.
document.addEventListener("error", (e) => { const i = e.target; if (i.tagName !== "IMG") return; imagesAbsentes.add(i); adressesAbsentes.add(i.getAttribute("src")); secourir(i); }, true);
document.addEventListener("click", async (e) => {
  const t = (sel) => e.target.closest(sel);
  let el;
  // double clic : le 2e clic tombe sur le bouton qui vient de remplacer le premier (« Tout remettre », « C'est parti »…)
  if (e.detail > 1 && t("[data-remettre], [data-bandeau-fermer], [data-acc-terminer], [data-laisser]")) return;
  if (etat.capture && !t("[data-capturer]")) { arreterCapture(); rendre(); } // cliquer ailleurs abandonne le raccourci en attente
  if (t(".menu-choix, .menu-panneau .lien")) t("[popover]").hidePopover(); // un choix fait ferme son menu, puis agit comme n'importe quel bouton
  if (etat.page === "accueil" && (await actionAccueil(t))) return;
  if (t(".bravo.fait")) return; // double clic sur « Bravo » : on n'ouvre pas le jeu derrière
  if ((el = t("[data-bravo]"))) {
    el.disabled = true;
    const r = await ipcRenderer.invoke("bravo", { de: el.dataset.de, appid: Number(el.dataset.appid), id: el.dataset.bravo });
    bulle(r.erreur || "Bravo envoyé", r.erreur ? "alerte" : "ok"); return rendre(), rendreCentre();
  }
  if ((el = t("[data-demander]"))) { ipcRenderer.send("copier", el.dataset.demander); return bulle("Message copié : colle-le sur Discord", "copier"); }
  if (actionNotifs(t)) return;
  if (t("[data-maj]")) return ipcRenderer.send("maj-installer");
  if (t("[data-maj-verifier]")) return ipcRenderer.send("maj-verifier");
  if (t("#precedent")) return naviguer(-1);
  if (t("#suivant")) return naviguer(1);
  if (t("#reduire")) return ipcRenderer.send("fenetre", "reduire");
  if (t("#agrandir")) return ipcRenderer.send("fenetre", "agrandir");
  if ((el = t("[data-capturer]"))) {
    const action = el.dataset.capturer;
    etat.erreurTouche = null;
    if (etat.capture === action) arreterCapture();
    else { etat.capture = action; ipcRenderer.send("capture-touche", true); }
    return rendre();
  }
  if ((el = t("[data-touche-retirer]"))) { arreterCapture(); return ipcRenderer.send("changer-touche", { action: el.dataset.toucheRetirer, touche: "" }); }
  if ((el = t("[data-touche-defaut]"))) { arreterCapture(); return ipcRenderer.send("changer-touche", { action: el.dataset.toucheDefaut, touche: null }); }
  if ((el = t("[data-zoom]"))) return zoomer(Number(el.dataset.zoom));
  if (t("[data-zoom-auto]")) { etat.zoomAuto = !etat.zoomAuto; memoriser(); appliquerZoom(); return rendre(); }
  if (t("[data-effacer]")) { etat.recherche = ""; return rendre(); }
  if ((el = t("[data-telephone]"))) { ipcRenderer.send(`telephone-${el.dataset.telephone}`); if (el.dataset.telephone === "code") bulle("Nouveau code : rescanne-le sur tes appareils", "telephone", 3000); return; }
  if ((el = t("[data-copier-texte]"))) { ipcRenderer.send("copier", el.dataset.copierTexte); bulle("Lien copié", "copier"); return; }
  if (t("[data-copier]")) {
    const s = jeuAffiche()?.succes.find((x) => x.id === etat.choix);
    if (s) { ipcRenderer.send("copier", s.nom); bulle(`« ${s.nom} » copié`, "copier"); }
    return;
  }
  if ((el = t("[data-profil]")) && el.dataset.profil) return ouvrirProfil(el.dataset.profil);
  if ((el = t("[data-voir-succes]"))) { // un succès vu sur un profil ou dans l'activité : on ouvre son jeu, sur ce succès
    const appid = Number(el.dataset.appid), de = el.dataset.de;
    etat.succesVise = { appid, id: el.dataset.voirSucces, nom: el.dataset.nom };
    etat.chargement = appid; rendre();
    return ipcRenderer.send("voir-jeu", { appid, steamid: de === moiId() ? undefined : de });
  }
  if ((el = t("[data-voir-jeu]"))) {
    const id = Number(el.dataset.voirJeu), de = el.dataset.de;
    etat.chargement = id; rendre();
    return ipcRenderer.send("voir-jeu", { appid: id, steamid: de === moiId() ? undefined : de });
  }
  if ((el = t("[data-triche]"))) {
    const de = el.dataset.de, id = Number(el.dataset.triche), deja = (etat.amis?.triche?.[de] || []).includes(id);
    bulle(deja ? "Signalement retiré : le jeu compte à nouveau" : "Jeu signalé : ses points ne comptent plus", "alerte");
    delete etat.profils[de]; // son profil sera recalculé
    return ipcRenderer.send("triche-ami", { steamid: de, appid: id });
  }
  if ((el = t("[data-retour-profil]"))) { etat.vu = null; etat.choix = null; return ouvrirProfil(el.dataset.retourProfil); }
  if ((el = t("[data-profil-maj]"))) { delete etat.profils[el.dataset.profilMaj]; bulle("Profil rechargé depuis Steam", "actualiser"); return rendre(); }
  if ((el = t("[data-ouvrir]"))) return ipcRenderer.send("ouvrir", el.dataset.ouvrir);
  if ((el = t("[data-voir-courant]"))) { Object.assign(etat, { vu: null, page: "succes", recherche: "" }, el.dataset.voirCourant ? { filtreSucces: "afaire", choix: el.dataset.voirCourant } : {}); return rendre(); }
  if (t("[data-intro-voir]")) return lancerIntro();
  if ((el = t("[data-lancer]"))) { ipcRenderer.send("lancer-jeu", Number(el.dataset.lancer)); bulle("Steam lance le jeu", "lecture", 3000); return; }
  if ((el = t("[data-page]"))) { arreterCapture(); if (etat.page === "succes" && el.dataset.page === "succes") etat.vu = etat.choix = null; /* déjà sur Succès : retour au jeu en cours */ etat.page = el.dataset.page; etat.recherche = ""; return rendre(); }
  if ((el = t("[data-bandeau-fermer]"))) { etat.bandeauxVus = [...etat.bandeauxVus.slice(-7), el.dataset.bandeauFermer]; memoriser(); return rendre(); }
  if ((el = t("[data-aller]"))) { // raccourcis de l'accueil : page, puis l'onglet ou le filtre voulu
    const [page, sous] = el.dataset.aller.split(":");
    if (page === "profil") return ouvrirProfil(moiId());
    Object.assign(etat, { page, recherche: "" }, page === "bilan" ? { anneeBilan: Number(sous) } : page === "amis" ? (sous === "mois" ? { vueAmis: "classement", periodeAmis: "mois" } : { vueAmis: sous }) : { filtreBiblio: sous, triBiblio: "auto" });
    return rendre();
  }
  if ((el = t("[data-tri-biblio]"))) { etat.triBiblio = el.dataset.triBiblio; return rendre(); }
  if ((el = t("[data-filtre]"))) { etat.filtreSucces = el.dataset.filtre; return rendre(); }
  if ((el = t("[data-aller-succes]"))) { etat.filtreSucces = "tous"; etat.recherche = ""; etat.choix = el.dataset.allerSucces; return rendre(); }
  if ((el = t("[data-filtre-biblio]"))) { etat.filtreBiblio = el.dataset.filtreBiblio; return rendre(); }
  if ((el = t("[data-succes]"))) { etat.choix = el.dataset.succes; return rendre(); } // caché : le détail demande d'abord confirmation
  if (t("[data-original]")) { etat.voirOriginal = !etat.voirOriginal; return rendre(); }
  if ((el = t("[data-annee-bilan]"))) { etat.anneeBilan = Number(el.dataset.anneeBilan); return rendre(); }
  if ((el = t("[data-rapports]"))) { const oui = el.dataset.rapports === "1"; sauver("rapports", oui); bulle(oui ? "Merci ! Tu peux changer d'avis dans Réglages, À propos" : "C'est noté, rien ne sera envoyé"); return rendre(); }
  if (t("[data-signaler]")) {
    if (etat.signalement?.enCours) return;
    etat.signalement = { enCours: true }; rendre();
    const r = await ipcRenderer.invoke("signaler", etat.texteSouci || "").catch(() => ({ ok: false }));
    etat.signalement = r.ok ? { ok: true, id: r.id } : { ko: true };
    if (r.ok) etat.texteSouci = "";
    return rendre();
  }
  if ((el = t("[data-bienvenue]"))) {
    etat.reglages.nouvelleVersion = null; ipcRenderer.send("nouveautes-vues");
    if (el.dataset.bienvenue === "voir") Object.assign(etat, { page: "reglages", sectionReglage: "apropos", chercheReglage: "" });
    return rendre();
  }
  if ((el = t("[data-vue-amis]"))) { etat.vueAmis = el.dataset.vueAmis; return rendre(); }
  if ((el = t("[data-periode-amis]"))) { etat.periodeAmis = el.dataset.periodeAmis; return rendre(); }
  if ((el = t("[data-tri-amis]"))) { etat.triAmis = el.dataset.triAmis; return rendre(); }
  if ((el = t("[data-filtre-activite]"))) { etat.filtreActivite = el.dataset.filtreActivite; return rendre(); }
  if ((el = t("[data-section-reglage]"))) { etat.sectionReglage = el.dataset.sectionReglage; etat.chercheReglage = ""; rendre(); return $("page").querySelector(".contenu-reglages")?.scrollTo(0, 0); }
  if ((el = t("[data-aller-reglage]"))) { arreterCapture(); Object.assign(etat, { page: "reglages", sectionReglage: "guides", chercheReglage: "" }); return rendre(); }
  if ((el = t("[data-remettre]"))) {
    etat.remettre = el.dataset.remettre === "demande";
    if (el.dataset.remettre === "oui") { ipcRenderer.send("reglages-conseilles", ++numeroEnvoi, styleActif() === "perso"); etat.styleChoisi = null; bulle("Réglages conseillés remis", "ok"); }
    return rendre();
  }
  if (t("[data-dossier-donnees]")) return ipcRenderer.send("dossier-donnees");
  if ((el = t("[data-ouvrir-reglage]"))) { etat.page = "reglages"; etat.sectionReglage = el.dataset.ouvrirReglage; etat.chercheReglage = ""; return rendre(); }
  if (t("[data-cle-changer]")) {
    etat.erreurCle = null; etat.cleEnCours = true; rendre();
    const r = await ipcRenderer.invoke("cle-changer", etat.saisieCle || "").catch(() => ({ erreur: "La vérification n'a pas abouti. Réessaie." }));
    etat.cleEnCours = false;
    if (r.ok) { etat.saisieCle = ""; etat.avisBiblio = null; bulle(`Clé enregistrée pour ${r.nom}. Ta bibliothèque se met à jour`); } else etat.erreurCle = r.erreur;
    return rendre();
  }
  if (t("[data-discord-lier]")) {
    const r = await ipcRenderer.invoke("discord-lier", $("lien-discord")?.value || "");
    etat.erreurDiscord = r.erreur || null;
    if (r.ok) bulle("Salon relié : un message de test vient d'y être publié", "ok", 3500);
    return rendre();
  }
  if (t("[data-discord-test]")) { const ok = await ipcRenderer.invoke("discord-test"); return bulle(ok ? "Test envoyé : regarde le salon. Rien ? Le lien a peut-être été supprimé, relie-le à nouveau." : "Impossible de publier sur le salon", ok ? "ok" : "alerte", 5000); }
  if (t("[data-discord-retirer]")) { await ipcRenderer.invoke("discord-retirer"); return bulle("Salon Discord retiré", "ok", 2500); }
  if ((el = t("[data-partager-bilan]")) && etat.carteBilan) {
    const mode = el.dataset.partagerBilan, image = await (mode === "groupe" ? dessinerGroupe(etat.carteBilan) : dessinerBilan(etat.carteBilan));
    const ok = await ipcRenderer.invoke("partager-image", { mode, image, titre: `Mon année ${etat.carteBilan.an} sur Steam` });
    return bulle(ok ? (mode === "discord" ? "Bilan envoyé à Discord" : "Image copiée : colle-la où tu veux") : "Impossible de partager le bilan", ok ? "ok" : "alerte", 3000);
  }
  if (t("[data-diagnostic]")) { const ok = await ipcRenderer.invoke("diagnostic"); return bulle(ok ? "Rapport copié : colle-le sur Discord" : "Impossible de préparer le rapport", ok ? "copier" : "alerte", 3000); }
  if ((el = t("[data-reveler]"))) { etat.reveles.add(el.dataset.reveler); return rendre(); }
  if ((el = t("[data-lien]"))) return ouvrirSoluce(el.dataset.lien);
  if ((el = t("[data-ensemble]"))) { etat.ensemble = etat.ensemble === el.dataset.ensemble ? null : el.dataset.ensemble; return rendre(); }
  if ((el = t("[data-jeu]"))) { etat.choixJeu = Number(el.dataset.jeu); return rendre(); }
  if ((el = t("[data-voir]"))) return voirJeu(Number(el.dataset.voir));
  if (t("[data-epingler]")) return epingler();
  if (t("[data-marquer-ratable]")) {
    const j = jeuAffiche(), s = j?.succes.find((x) => x.id === etat.choix);
    if (!s) return;
    bulle(s.ratablePerso ? "Marque ratable retirée" : "Marqué ratable : il remonte en tête de liste", "alerte");
    return ipcRenderer.send("marquer-ratable", { appid: j.appid, succes: s.id });
  }
  if ((el = t("[data-laisser]"))) { const id = Number(el.dataset.laisser); bulle((etat.biblio?.laisses || []).includes(id) ? "Ce jeu te sera proposé à nouveau" : "Ce jeu ne te sera plus proposé"); return ipcRenderer.send("laisser-jeu", id); }
  if ((el = t("[data-compter]"))) { bulle("Choix enregistré, les points sont recalculés"); delete etat.profils[moiId()]; return ipcRenderer.send("compter-quand-meme", Number(el.dataset.compter)); }
  if (t("[data-amis-choisir]")) { etat.page = "amis"; etat.amisListe = "chargement"; etat.amisChoix = new Set(etat.amis?.membres || []); rendre(); return ipcRenderer.send("amis-liste"); }
  if (t("[data-amis-fermer]")) { etat.amisListe = null; return rendre(); }
  if ((el = t("[data-ami]"))) { const id = el.dataset.ami; etat.amisChoix.has(id) ? etat.amisChoix.delete(id) : etat.amisChoix.add(id); return rendre(); }
  if (t("[data-amis-enregistrer]")) {
    ipcRenderer.send("amis-membres", [...etat.amisChoix]);
    etat.amisListe = null; etat.amisProgres = { nom: "", ami: 0, sur: etat.amisChoix.size, n: 0, total: "…" };
    ipcRenderer.send("amis-analyser");
    return rendre();
  }
  if (t("[data-amis-analyser]")) { etat.amisProgres = { nom: "", ami: 0, sur: etat.amis?.membres.length || 0, n: 0, total: "…" }; rendre(); return ipcRenderer.send("amis-analyser"); }
  if ((el = t("[data-bascule-valeur]"))) { sauver(el.dataset.basculeValeur, el.dataset.valeur === "1"); return rendre(); } // choix oui / non en deux boutons
  if ((el = t("[data-bascule]"))) {
    const cle = el.dataset.bascule, val = ETEINTS_PAR_DEFAUT.includes(cle) ? etat.reglages[cle] !== true : etat.reglages[cle] === false;
    if (cle === "auDemarrage") { etat.reglages.auDemarrage = val; ipcRenderer.send("demarrage", val); } else sauver(cle, val);
    return rendre();
  }
  if (t("[data-retour]")) { etat.vu = null; etat.choix = null; return rendre(); }
  if (t("[data-analyser]")) { etat.avisBiblio = null; etat.analyse = { n: 0, total: "…" }; rendre(); return ipcRenderer.send("analyser-biblio"); }
  if ((el = t("[data-reglage]"))) { sauver(el.dataset.reglage, el.dataset.reglage === "seuil" ? Number(el.dataset.valeur) : el.dataset.valeur); return rendre(); }
  if (t("#fermer")) ipcRenderer.send("fermer-details");
});
// ---------- menus déroulants ----------
document.addEventListener("toggle", (e) => { // à l'ouverture, le clavier part du choix en cours ; à la fermeture, les vraies couleurs reviennent
  if (!e.target.matches?.(".menu-panneau")) return;
  if (e.newState === "open") (e.target.querySelector(".menu-choix.actif") || e.target.querySelector(".menu-choix"))?.focus();
  else if (e.target.id === "menu-couleurs") teindre();
}, true);
const teindre = (id = etat.reglages.palette || "auto") => appliquerTheme(id, jeuAffiche()?.couleurs);
// survoler (ou parcourir au clavier) une couleur l'essaie sur toute la fenêtre
for (const ev of ["pointerover", "focusin"]) document.addEventListener(ev, (e) => { const c = e.target.closest?.("#menu-couleurs [data-valeur]"); if (c) teindre(c.dataset.valeur); });
function clavierMenu(e, ouvert) {
  const choix = [...ouvert.querySelectorAll("button")], i = choix.indexOf(document.activeElement);
  const ici = choix[i]?.getBoundingClientRect();
  // menu sur plusieurs colonnes : haut et bas restent dans la même colonne
  const colonnes = ici ? choix.filter((c) => Math.abs(c.getBoundingClientRect().top - ici.top) < 2).length : 1;
  const vers = { ArrowDown: i < 0 ? 0 : i + colonnes, ArrowUp: i - colonnes, ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: choix.length - 1 }[e.key];
  if (vers === undefined) return; // Entrée, Tab et Échap : le navigateur s'en charge
  e.preventDefault();
  choix[Math.max(0, Math.min(choix.length - 1, vers))]?.focus();
}
let minuteurRecherche;
document.addEventListener("input", (e) => {
  if (["acc-cle", "acc-steam"].includes(e.target.id)) { // clé ou compte modifié : à vérifier de nouveau
    accueil[e.target.id === "acc-cle" ? "apiKey" : "steamId"] = e.target.value.trim();
    if (accueil.verif) { accueil.verif = null; const id = e.target.id, pos = e.target.selectionStart; rendre(); const c = $(id); if (c) { c.focus(); c.setSelectionRange(pos, pos); } }
    return;
  }
  if (e.target.id === "texte-souci") { etat.texteSouci = e.target.value; return; }
  if (e.target.id === "nouvelle-cle") { etat.saisieCle = e.target.value; return; } // gardée si la page se redessine pendant la saisie
  if (e.target.id === "cherche-reglage" || e.target.id === "cherche-ami") { // garde le curseur dans le champ pendant le nouveau rendu
    const id = e.target.id; etat[id === "cherche-ami" ? "chercheAmi" : "chercheReglage"] = e.target.value; const pos = e.target.selectionStart; rendre();
    const c = $(id); if (c) { c.focus(); c.setSelectionRange(pos, pos); } return;
  }
  if (e.target.id === "recherche") {
    etat.recherche = e.target.value;
    clearTimeout(minuteurRecherche);
    minuteurRecherche = setTimeout(rendre, 120); // pas de re-rendu à chaque lettre
    return;
  }
  if (e.target.id === "opacite") {
    const v = Number(e.target.value);
    e.target.style.setProperty("--v", ((v - 15) / 85) * 100 + "%");
    e.target.nextElementSibling.textContent = v + " %";
    sauver("opacite", v / 100);
  }
});
document.addEventListener("wheel", (e) => {
  if (e.ctrlKey) { e.preventDefault(); return zoomer(etat.zoom + (e.deltaY < 0 ? 0.1 : -0.1)); }
}, { passive: false });
document.addEventListener("keydown", (e) => {
  if (etat.capture) { // choix d'un nouveau raccourci
    e.preventDefault();
    if (e.key === "Escape") { arreterCapture(); return rendre(); }
    const touche = versRaccourci(e);
    if (touche === null) return;
    const action = etat.capture;
    if (!touche) { etat.erreurTouche = { action, erreur: "Choisis une touche F1 à F24, ou une combinaison avec Ctrl ou Alt (par exemple Ctrl+Maj+S)." }; return rendre(); }
    etat.capture = null;
    return ipcRenderer.send("changer-touche", { action, touche }); // le moteur réactive ensuite tous les raccourcis
  }
  const ouvert = document.querySelector(".menu-panneau:popover-open");
  if (ouvert) return clavierMenu(e, ouvert);
  const recherche = e.target.id === "recherche", enSaisie = !!e.target.matches?.("input, textarea");
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[role=button]")) { e.preventDefault(); return e.target.click(); }
  if (e.key === "Enter" && ["acc-steam", "acc-cle"].includes(e.target.id)) { e.preventDefault(); return document.querySelector(".actions-accueil .bouton:not(.second)")?.click(); }
  if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); return naviguer(e.key === "ArrowLeft" ? -1 : 1); }
  if (e.key === "Enter" && e.target.id === "nom-style") { e.preventDefault(); return document.querySelector("[data-style-garder]").click(); }
  if (e.key === "Backspace" && !enSaisie) { e.preventDefault(); return naviguer(-1); }
  if (e.ctrlKey && /^[1-7]$/.test(e.key)) { e.preventDefault(); etat.page = Object.keys(PAGES)[Number(e.key) - 1]; etat.recherche = ""; return rendre(); }
  if (e.ctrlKey && ["+", "=", "-", "0"].includes(e.key)) { e.preventDefault(); return zoomer(e.key === "0" ? 1 : etat.zoom + (e.key === "-" ? -0.1 : 0.1)); }
  if (e.key === "Escape") {
    if (recherche && etat.recherche) { etat.recherche = e.target.value = ""; return rendre(); }
    if (etat.amisListe) { etat.amisListe = null; return rendre(); }
    if (etat.modeJeu) return ipcRenderer.send("fermer-details"); // hors jeu, Échap ne ferme pas la fenêtre par surprise
    return;
  }
  if ((e.ctrlKey && e.key.toLowerCase() === "f") || (e.key === "/" && !enSaisie)) { e.preventDefault(); return $("recherche")?.focus(); }
  if (etat.page === "reglages" || (enSaisie && !recherche)) return;
  const pas = { ArrowDown: 1, ArrowUp: -1, ArrowRight: etat.page === "biblio" ? 1 : 0, ArrowLeft: etat.page === "biblio" ? -1 : 0 }[e.key];
  if (pas) { e.preventDefault(); return deplacer(pas); }
  // Entrée ouvre ce qui est choisi ; sur tout autre bouton, elle garde son effet normal
  if (e.key === "Enter" && (e.target === document.body || recherche || e.target.matches(".choisi"))) {
    if (etat.page === "succes") { e.preventDefault(); return ouvrirSoluce("video"); }
    if (etat.page === "biblio" && etat.choixJeu) { e.preventDefault(); return voirJeu(etat.choixJeu); }
  }
  if (enSaisie) return;
  if (/^[1-8]$/.test(e.key)) {
    const cles = Object.keys(etat.page === "succes" ? FILTRES_SUCCES : FILTRES_BIBLIO), k = cles[Number(e.key) - 1];
    if (!k) return;
    etat.page === "succes" ? (etat.filtreSucces = k) : (etat.filtreBiblio = k);
    return rendre();
  }
  if (e.key.toLowerCase() === "p" && etat.page === "succes") epingler();
});

ipcRenderer.on("jeu", (_, j) => {
  if (j) recevoirReglages(j.reglages);
  const change = (etat.courant?.appid ?? null) !== (j?.appid ?? null);
  if (change && !j && !document.hidden && etat.page === "succes") etat.vu ||= etat.courant; // partie finie pendant que tu lis ses succès : la page reste là
  etat.courant = j;
  const garde = change && !document.hidden && etat.page === "succes" && etat.vu && etat.vu.appid !== j?.appid; // tu lis un autre jeu : il reste sous tes yeux
  if (change && !garde) { etat.vu = null; etat.choix = null; etat.reveles.clear(); etat.ensemble = null; }
  if (change && j) { // un jeu démarre : F6 s'ouvrira sur ses succès ; si tu es déjà dans l'app, elle ne change pas de page sous tes yeux
    if (document.hidden || (etat.page === "tableau" && performance.now() < 10000)) { if (etat.page !== "accueil") etat.page = "succes"; } // fenêtre cachée, ou app ouverte en pleine partie
    else if (garde || etat.page !== "succes") bulle(garde ? `${j.nom} est lancé : retrouve-le depuis l'Accueil` : `${j.nom} est lancé : ses succès sont dans Succès`, "lecture", 3500);
  }
  if (change && !j && !garde && etat.page === "succes") etat.page = "tableau"; // partie finie : plus de succès en direct à montrer, retour à l'accueil
  if (etat.page !== "reglages") rendre();
});
ipcRenderer.on("epingles", (_, e) => {
  for (const j of [etat.courant, etat.vu]) if (j && j.appid === e.appid) j.epingles = e.liste;
  if (etat.page === "succes") rendre();
});
ipcRenderer.on("jeu-vu-echec", (_, id) => { if (etat.chargement !== id) return; etat.chargement = null; rendre(); bulle("Impossible d'ouvrir ce jeu : Steam ne répond pas. Réessaie dans un instant.", "alerte", 4000); });
ipcRenderer.on("jeu-vu", (_, j) => {
  const memeJeu = j && etat.vu?.appid === j.appid; // rafraîchissement (marque ratable…) : on garde filtre et sélection
  const attendu = etat.chargement != null && etat.chargement === ((j || etat.courant)?.appid ?? etat.chargement);
  if (!memeJeu && !attendu) return; // réponse en retard : tu es déjà parti ailleurs, ou tu as choisi un autre jeu
  if (attendu) etat.chargement = null;
  if (!memeJeu) etat.ensemble = null;
  etat.vu = j && (j.de || !etat.courant || j.appid !== etat.courant.appid) ? j : null;
  // jeu d'un ami ou jeu fini : on ouvre sur les succès débloqués (avec leurs dates) plutôt que sur une liste « À faire » vide
  const filtre = j && (j.de || j.succes.every((s) => s.fait)) ? "faits" : "afaire";
  if (!memeJeu) Object.assign(etat, { page: "succes", filtreSucces: filtre, choix: null, recherche: "" });
  const v = etat.succesVise;
  j ||= etat.courant; // jeu en cours : le succès visé se cherche dans celui-là
  if (j && v?.appid === j.appid) { // ouvert depuis un profil ou l'activité : ce succès-là, sélectionné (flouté s'il peut spoiler)
    etat.succesVise = null;
    const s = j.succes.find((x) => (v.id && x.id === v.id) || x.nom === v.nom || x.nomEn === v.nom);
    if (s) Object.assign(etat, { page: "succes", filtreSucces: s.fait ? "faits" : "tous", choix: s.id });
  }
  rendre();
});
ipcRenderer.on("biblio", (_, b) => { etat.biblio = b; etat.analyse = null; rendre(); });
ipcRenderer.on("biblio-avis", (_, a) => { etat.avisBiblio = a; }); // suivi de « biblio », qui redessine
ipcRenderer.on("biblio-progres", (_, p) => { etat.analyse = p; if (["biblio", "tableau", "bilan"].includes(etat.page)) rendre(); });
ipcRenderer.on("reglages", (_, r) => {
  const avant = etat.reglages;
  recevoirReglages(r);
  document.body.classList.toggle("peu-anim", etat.reglages.animations === "reduit");
  $("touche-f6").textContent = etat.reglages.touches?.details || "F6"; rendreCentre();
  // l'en-tête suit tout de suite un raccourci changé
  // assistant à ouvrir ou à fermer, mise à jour prête : ça se voit sur toutes les pages
  if (avant.pret !== etat.reglages.pret || avant.majPrete !== etat.reglages.majPrete) return rendre();
  if (etat.page === "reglages" && !["opacite", "cherche-reglage", "phrase-notif", "nom-style"].includes(document.activeElement?.id)) rendre(); // ne pas couper une saisie
});
ipcRenderer.on("reveler", () => { etat.revele = !etat.revele; rendre(); });
ipcRenderer.on("page", (_, p) => { if (p === "profil") etat.profilId = null; etat.page = p; rendre(); });
ipcRenderer.on("bravos", (_, b) => { etat.bravos = b; if (["amis", "tableau"].includes(etat.page)) rendre(); rendreCentre(); });
ipcRenderer.on("activite", (_, l) => { etat.activite = l; if (["amis", "tableau"].includes(etat.page)) rendre(); });
ipcRenderer.on("profil", (_, d) => {
  recevoirProfil(d);
  if (d.fini) etat.profilsEnRoute.delete(d.steamid); else etat.profilsEnRoute.add(d.steamid); // préparé par le moteur : le redemander pendant ce temps tournait en rond sans fin
  if ((etat.page === "profil" && d.steamid === idProfil()) || (etat.page === "tableau" && d.steamid === moiId())) rendre(); else if (d.fini) preparerProfils();
});
ipcRenderer.on("mode-jeu", (_, v) => { etat.modeJeu = v; document.body.classList.toggle("en-jeu", v); });
ipcRenderer.on("agrandie", (_, v) => { $("agrandir").innerHTML = icone(v ? "restaurer" : "agrandir", 14); $("agrandir").title = v ? "Restaurer" : "Agrandir"; });
ipcRenderer.on("touche-changee", (_, { action, erreur }) => {
  etat.erreurTouche = erreur ? { action, erreur } : null;
  if (!erreur) bulle("Raccourci enregistré", "clavier");
  rendre();
});
// la souris arrive sur un ami : son profil commence à se charger, avant même le clic
document.addEventListener("mouseover", (e) => { const id = e.target.closest?.("[data-profil]")?.dataset.profil; if (id && !etat.profils[id]?.complet) demanderProfil(id); });
window.addEventListener("blur", () => { if (etat.capture) { arreterCapture(); rendre(); } });
ipcRenderer.on("passione", (_, p) => { etat.passione = p; if (["amis", "profil", "tableau"].includes(etat.page)) rendre(); });
ipcRenderer.on("amis", (_, a) => {
  etat.amis = a;
  // nouvelles données d'amis : activité rafraîchie (au plus toutes les 5 s)
  if (etat.page === "amis") etat.activiteDate = Math.min(etat.activiteDate || 0, Date.now() - 55000);
  if (etat.page !== "reglages") rendre(); // les réglages n'affichent rien des amis : pas de nouveau rendu pendant qu'on y règle un curseur
});
ipcRenderer.on("amis-liste", (_, l) => { etat.amisListe = l; if (Array.isArray(l)) for (const f of l) if (f.membre) etat.amisChoix.add(f.steamid); rendre(); });
ipcRenderer.on("amis-progres", (_, p) => { etat.amisProgres = p; if (!p) etat.activiteDate = 0; /* analyse finie : l'activité est à redemander */ if (etat.page === "amis") rendre(); });

$("fermer").innerHTML = icone("fermer", 16);
$("precedent").innerHTML = icone("retour", 16);
$("suivant").innerHTML = `<span style="display:inline-flex;transform:scaleX(-1)">${icone("retour", 16)}</span>`;
// boutons latéraux de la souris (arrière / avant)
// Clic droit sur un succès caché : il s'affiche (un second clic droit le refloute). Rien ne change pour les autres succès.
document.addEventListener("contextmenu", (e) => {
  const el = e.target.closest("[data-succes]");
  const s = el && jeuAffiche()?.succes.find((x) => x.id === el.dataset.succes);
  if (!s?.cache || s.fait || etat.revele) return;
  e.preventDefault();
  if (etat.reveles.has(s.id)) etat.reveles.delete(s.id); else etat.reveles.add(s.id);
  rendre();
});
document.addEventListener("mouseup", (e) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); naviguer(e.button === 3 ? -1 : 1, "souris"); } });
ipcRenderer.on("naviguer", (_, sens) => naviguer(sens, "windows")); // la même chose envoyée par Windows
$("reduire").innerHTML = icone("reduire", 16);
$("agrandir").innerHTML = icone("agrandir", 14);
appliquerZoom();
$("marque").innerHTML = `${LOGO}<span class="large">PSSN <span>Achievement Tracker</span></span>`;
rendre();
ipcRenderer.send("bravos-lire"); ipcRenderer.send("details-pret");

// Bandes qui défilent de côté (amis du Profil) : la molette les fait défiler, sans avoir besoin de Maj ou d'un pavé tactile.
document.addEventListener("wheel", (e) => {
  const b = e.target.closest?.(".bande-profils");
  if (!b || Math.abs(e.deltaX) > Math.abs(e.deltaY) || b.scrollWidth <= b.clientWidth) return;
  e.preventDefault(); b.scrollLeft += e.deltaY;
}, { passive: false });
setInterval(battement, 4000); setTimeout(battement, 900);
window.addEventListener("focus", () => setTimeout(battement, 250)); // F6 s'ouvre : une première lumière tout de suite
ipcRenderer.send("centre-lire");
