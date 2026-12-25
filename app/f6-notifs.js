// Notifications dans F6 : la cloche (historique, manquées, revoir) et la page de réglages avec son aperçu en direct.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- centre de notifications ----------
$("vers-reglages").innerHTML = icone("reglages", 16);
const FILTRES_CENTRE = { toutes: ["Toutes", () => true], toi: ["Toi", (n) => !["ami-rare", "depasse"].includes(n.canal) && !(n.canal === "bingo" && !n.moi)], amis: ["Amis", (n) => !FILTRES_CENTRE.toi[1](n)], photos: ["Photos", (n) => n.capture] };
function jourCentre(t) {
  const minuit = new Date().setHours(0, 0, 0, 0);
  return t >= minuit ? "Aujourd'hui" : t >= minuit - 864e5 ? "Hier" : new Date(t).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
function ligneCentre(n) {
  const d = decrireNotif(n.canal, n, etat.reglages.seuil); if (!d) return "";
  const visuel = d.rang != null ? badgeRang(d.rang, 40) : d.image ? `<img class="${d.rond ? "rond" : ""}" src="${esc(d.image)}" alt="" loading="lazy" data-secours="retirer">` : `<span class="rond">${icone(d.ic || "cloche", 18)}</span>`;
  const heure = new Date(n.recu).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), aMoi = ["debloque", "ensemble"].includes(n.canal) && n.appid;
  const texte = `<em>${esc(d.quoi)}</em><b>${esc(d.titre)}</b><small>${esc([n.canal === "debloque" ? n.jeu : d.sous, heure].filter(Boolean).join(", "))}</small>`;
  return `<div class="ligne-centre ${n.manquee ? "manquee" : ""}" style="--p:${d.couleur}"><span class="visuel">${visuel}</span>
    ${aMoi ? `<button class="texte" data-centre-jeu="${n.appid}" title="Voir ${esc(n.jeu || "ce jeu")}">${texte}</button>` : `<span class="texte">${texte}</span>`}
    ${n.vignette ? `<button class="photo" data-centre-photo="${n.num}" title="Voir la photo dans son dossier" aria-label="Voir la photo dans son dossier"><img src="${esc(n.vignette)}" alt=""></button>` : ""}
    <button class="ctrl" data-centre-revoir="${n.num}" title="Revoir cette notification à l'écran" aria-label="Revoir cette notification à l'écran">${icone("rejouer", 14)}</button></div>`;
}
function rendreCentre() {
  const l = etat.centre || [], manquees = l.filter((n) => n.manquee).length, c = $("cloche");
  poser(c, `${icone("cloche", 16)}${manquees ? `<span class="compte chiffres">${manquees > 99 ? "99" : manquees}</span>` : ""}`);
  c.title = manquees ? `Notifications : ${nb(manquees, "manquée", "manquées")}` : "Notifications"; c.setAttribute("aria-label", c.title);
  if (!$("centre").matches(":popover-open")) return;
  const f = etat.filtreCentre || "toutes", vus = l.filter(FILTRES_CENTRE[f][1]); let jour = "";
  const ndd = etat.reglages.nePasDeranger === true;
  poser($("centre"), `<div class="tete-centre"><h3>Notifications</h3><button class="ctrl" data-centre-reglages title="Régler les notifications" aria-label="Régler les notifications">${icone("reglages", 16)}</button></div>
    <div class="ndd-centre"><span>Ne pas déranger</span><button class="interrupteur ${ndd ? "on" : ""}" data-bascule="nePasDeranger" role="switch" aria-checked="${ndd}" aria-label="Ne pas déranger"></button></div>
    <div class="choix">${Object.entries(FILTRES_CENTRE).map(([k, [nom]]) => `<button data-centre-filtre="${k}" class="${k === f ? "actif" : ""}">${nom}</button>`).join("")}</div>
    <div class="liste-centre">${vus.map((n) => { const j = jourCentre(n.recu), titre = j !== jour ? `<h4>${j}</h4>` : ""; jour = j; return titre + ligneCentre(n); }).join("")
      || `<div class="vide petit">${f === "photos" ? "<strong>Aucune photo</strong>L'app peut photographier ton écran à chaque trophée. Active-le dans les réglages des notifications." : "<strong>Rien pour l'instant</strong>Tes trophées, ceux de tes amis et tes rangs arrivent ici, même ceux que tu n'as pas vus passer."}</div>`}</div>
    ${l.length ? `<div class="pied-centre"><button class="lien" data-centre-vider>Vider l'historique</button></div>` : ""}`);
}
ipcRenderer.on("centre", (_, l) => { etat.centre = l; rendreCentre(); });
document.addEventListener("toggle", (e) => { if (e.target.id !== "centre") return; if (e.newState === "open") rendreCentre(); else ipcRenderer.send("centre-vues"); }, true); // les manquées restent signalées tant que la liste est ouverte

// ---------- réglages : l'atelier, avec son aperçu en direct ----------
const catNotif = () => etat.catNotif || "rare", catsNotif = () => propreNotif(etat.reglages.notifCats);
let apercu = null, apercuDe = null;
const exempleActuel = () => { const m = etat.amis?.membres?.[0]; return exempleNotif(catNotif(), jeuAffiche() || etat.courant, etat.amis?.profils?.[m]); };
// L'aperçu joue la vraie notification dans un petit écran, puis la garde affichée : on peut comparer tranquillement.
function brancherApercu() {
  const el = $("apercu-notif"); if (el === apercuDe) return;
  apercu?.arreter(); apercuDe = el; if (!el) return; // on a quitté la page : l'aperçu s'arrête
  apercu = fileNotif(el, () => etat.reglages, { fini: poserApercu });
  jouerApercu(true);
}
function poserApercu() {
  if (!apercuDe?.isConnected) return;
  const n = exempleActuel(), d = habiller(decrireNotif(n.canal, n, etat.reglages.seuil), catsNotif()[catNotif()]);
  apercuDe.className = `${classesNotif(d)} nt-repos`; varsNotif(apercuDe, d); apercuDe.innerHTML = htmlNotif(d); placerApercu();
}
function placerApercu() {
  const r = etat.reglages, scene = apercuDe.parentElement, libre = r.notifPosition === "libre"; placerNotif(scene, bordNotif(r));
  apercuDe.style.position = libre ? "absolute" : ""; const { x, y } = propreXY(r.notifXY);
  apercuDe.style.left = libre ? (scene.clientWidth - apercuDe.offsetWidth) * x / 100 + "px" : ""; apercuDe.style.top = libre ? (scene.clientHeight - apercuDe.offsetHeight) * y / 100 + "px" : "";
}
function jouerApercu(muet = false) {
  if (!apercuDe?.isConnected) return;
  apercu.ajouter({ ...exempleActuel(), muet, essai: true }); placerApercu();
}
function changerNotif(cle, valeur, muet = true, vite = false) { // vite : on montre le résultat sans rejouer l'animation (couleur, arrondi…)
  const cats = catsNotif(), cat = catNotif();
  sauver("notifCats", { ...cats, [cat]: { ...cats[cat], [cle]: valeur } }); rendre();
  if (vite) { apercu.arreter(); poserApercu(); } else jouerApercu(muet);
}
function appliquerCats(cats) { etat.styleAvant = catsNotif(); sauver("notifCats", propreNotif(cats)); rendre(); jouerApercu(true); }
// Glisser la notification dans le petit écran : elle ira au même endroit sur le vrai.
document.addEventListener("pointerdown", (e) => {
  const el = e.target.closest?.("#apercu-notif"); if (!el || e.button) return;
  const scene = el.parentElement, a = el.getBoundingClientRect(), s = scene.getBoundingClientRect(), dx = e.clientX - a.left, dy = e.clientY - a.top; let xy = null;
  const suivre = (m) => {
    if (!xy && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return;
    const borne = (v) => Math.round(Math.max(0, Math.min(100, v)));
    if (!xy) { apercu.arreter(); etat.reglages.notifPosition = "libre"; poserApercu(); scene.classList.add("glisse"); }
    xy = { x: borne(((m.clientX - dx - s.left) / (s.width - el.offsetWidth)) * 100), y: borne(((m.clientY - dy - s.top) / (s.height - el.offsetHeight)) * 100) };
    for (const k of ["x", "y"]) for (const c of [0, 50, 100]) if (Math.abs(xy[k] - c) < 4) xy[k] = c; // les bords et le milieu attirent
    etat.reglages.notifXY = xy; placerApercu();
  };
  const fin = () => { removeEventListener("pointermove", suivre); scene.classList.remove("glisse"); if (xy) { sauver("notifXY", xy); sauver("notifPosition", "libre"); rendre(); placerApercu(); } };
  addEventListener("pointermove", suivre); addEventListener("pointerup", fin, { once: true }); e.preventDefault();
});
const CURSEURS = { duree: ["Durée", 3, 20, "s", 1], arrondi: ["Arrondi", 0, 30, "px", 1], opacite: ["Opacité", 40, 100, "%", 1], notifTaille: ["Taille", 70, 160, "%", 5], notifVolume: ["Volume", 0, 100, "%", 5] };
const curseur = (cle, v) => { const [nom, min, max, unite, pas] = CURSEURS[cle]; return `<input type="range" data-curseur="${cle}" id="curseur-${cle}" min="${min}" max="${max}" step="${pas}" value="${v}" aria-label="${nom}" style="--v:${((v - min) / (max - min)) * 100}%"><span class="chiffres valeur">${v} ${unite}</span>`; };
const dansOverlay = (r) => !r.notifPosition || r.notifPosition === "overlay" || r.notifPosition === r.position;
const COULEURS_NOTIF = ["#4f8dff", "#3fe0b0", "#8bd450", "#ffcc33", "#ff8a4d", "#ff5470", "#d66bff", "#f2f5fa"];
const memeStyle = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function lignesNotifs(r, ligne, bascule, choix, choixListe) {
  const cat = catNotif(), cats = catsNotif(), c = cats[cat], j = jeuAffiche() || etat.courant, fond = j?.images?.header || "", sons = r.notifSons?.[cat], miens = propreStyles(r.notifStyles);
  const ecran = (v) => `<span class="mini-ecran ${v === "overlay" ? r.position || "haut-droite" : v}"></span>`;
  const options = (cle, liste) => `<div class="choix">${Object.entries(liste).map(([k, nom]) => `<button data-notif-cle="${cle}" data-valeur="${k}" class="${c[cle] === k ? "actif" : ""}">${nom}</button>`).join("")}</div>`;
  const pastille = (v, nom) => `<button data-notif-cle="couleur" data-valeur="${v}" class="${c.couleur.toLowerCase() === v ? "actif" : ""} ${v ? "" : "auto"}" style="--c:${v || "transparent"}" title="${nom}" aria-label="${nom}"></button>`;
  const cleJeu = j && r.notifJeux?.[j.appid], stylesJeu = [["", "Le même que d'habitude"], ...Object.keys(AMBIANCES_NOTIF).map((k) => ["a:" + k, k]), ...miens.map((s) => ["m:" + s.nom, s.nom])];
  const mini = (x) => { const d = x.rare; return `<span class="mini-nt s-${d.style}" style="--c:${d.couleur || "var(--bleu)"};--r:${Math.min(d.arrondi, 12) / 2}px" data-fond="${d.fond}" data-lueur="${d.lueur}"><i></i><u></u></span>`; };
  return [
    `<div class="ambiances" role="group" aria-label="Ambiances">${Object.entries(AMBIANCES_NOTIF).map(([nom, x]) => `<button data-ambiance="${nom}" class="${memeStyle(x, cats) ? "actif" : ""}">${mini(x)}${nom}</button>`).join("")}${miens.map((s, k) => `<button data-mon-style="${k}" class="${memeStyle(s.cats, cats) ? "actif" : ""}">${mini(s.cats)}<span class="nom-style">${esc(s.nom)}</span></button>`).join("")}</div>
     ${etat.styleAvant && !memeStyle(etat.styleAvant, cats) ? `<button class="lien revenir" data-style-avant>Revenir à mon style d'avant</button>` : ""}`,
    `<div class="atelier-notif"><div class="scene-notif">${fond ? `<img class="fond" src="${esc(fond)}" alt="" data-secours="retirer">` : ""}<div id="apercu-notif" class="nt" data-libre title="Glisse-la où tu veux"></div>
        <button class="bouton second petit rejouer" data-notif-rejouer>${icone("rejouer", 13)} Rejouer</button></div>
      <div class="choix cats">${Object.entries(CATS_NOTIF).map(([k, x]) => `<button data-notif-cat="${k}" class="${k === cat ? "actif" : ""}" title="${x.aide}">${x.nom}</button>`).join("")}</div></div>`,
    `<div class="styles-notif" role="radiogroup" aria-label="Style">${Object.entries(STYLES_NOTIF).map(([k, nom]) => `<button role="radio" aria-checked="${k === c.style}" data-notif-cle="style" data-valeur="${k}" class="${k === c.style ? "actif" : ""}"><span class="dessin d-${k}"><i></i><u></u><s></s></span>${nom}</button>`).join("")}</div>`,
    ligne("Fond", "Selon le style : l'image du jeu pour Médaillon et Affiche, sombre pour les autres.", options("fond", FONDS_NOTIF)),
    ligne("Couleur", "Automatique : celle du trophée (bronze, argent, or, saphir, diamant).", `<div class="couleurs-notif">${pastille("", "Automatique")}${COULEURS_NOTIF.map((v) => pastille(v, `Couleur ${v}`)).join("")}<label class="autre ${c.couleur && !COULEURS_NOTIF.includes(c.couleur.toLowerCase()) ? "actif" : ""}" style="--c:${c.couleur || "#888888"}" title="Une autre couleur"><input type="color" id="couleur-notif" value="${c.couleur || "#4f8dff"}" aria-label="Une autre couleur">${icone("palette", 14)}</label></div>`),
    ligne("Lueur", "Vivante : le contour respire trois fois, puis se pose.", options("lueur", LUEURS_NOTIF)),
    c.style === "capsule" ? "" : ligne("Arrondi", "Zéro pour des coins bien droits.", curseur("arrondi", c.arrondi)),
    c.fond === "degrade" || c.fond === "jeu" || (c.fond === "auto" && ["affiche", "medaillon"].includes(c.style)) ? "" : ligne("Opacité", "Plus c'est bas, plus tu vois ton jeu à travers.", curseur("opacite", c.opacite)),
    c.style === "mini" ? "" : ligne("Ta phrase", `Remplace « ${{ ordinaire: "Trophée d'argent", rare: "Trophée de saphir", cent: "Jeu terminé à 100 %", amis: "Yssmhy a eu un trophée" }[cat]} ». ${cat === "amis" ? "" : "Tu peux y glisser {jeu}, {points}, {rarete} ou {trophee}."}`, `<input class="champ-court" id="phrase-notif" maxlength="40" placeholder="Automatique" value="${esc(c.phrase)}" spellcheck="false" autocomplete="off" aria-label="Ta phrase">`),
    cat === "amis" || c.style === "mini" || c.style === "ruban" ? "" : ligne("Ligne du bas", "Les deux : la rareté d'abord, puis la description du succès.", options("bas", BAS_NOTIF)),
    ligne("Son", c.son === "fichier" ? "Plusieurs fichiers choisis : l'app en joue un au hasard à chaque fois." : cat === "amis" ? "La mélodie dépend de l'alerte." : "La mélodie s'allonge avec la rareté du trophée.",
      `<button class="bouton second petit" data-notif-rejouer title="Écouter" aria-label="Écouter">${icone("volume", 14)}</button>${menu("notif-son", `<span>${c.son === "fichier" ? esc(sons?.nom || "Mes sons") : SONS_NOTIF[c.son]}</span>`, Object.entries(SONS_NOTIF).map(([k, nom]) => choixMenu(`data-notif-son="${k}"`, k === "fichier" ? "Choisir mes sons…" : nom, { actif: k === c.son, avant: icone(k === "aucun" ? "fermer" : k === "fichier" ? "dossier" : "notes", 14), aide: k === "fichier" ? esc(sons?.nom || "Un ou plusieurs fichiers mp3, wav, ogg…") : "" })).join(""), { titre: `Son : ${SONS_NOTIF[c.son]}`, panneau: "panneau-m" })}`),
    ligne("Durée", "Combien de temps elle reste à l'écran.", curseur("duree", c.duree)),
    ligne("Même style partout", `Donne le style « ${CATS_NOTIF[cat].nom} » aux trois autres types de moments (chacun garde son son, sa durée et sa phrase).`, `<button class="bouton second petit" data-notif-partout>${icone("copier", 13)} Appliquer aux 4</button>`),
    `<h3 class="sous-titre">Mes styles</h3>`,
    ligne("Enregistrer ce style", miens.length ? "Il apparaît en haut avec les ambiances. Un nom déjà pris est remplacé." : "Donne-lui un nom : il apparaîtra en haut, à côté des ambiances.", `<input class="champ-court" id="nom-style" maxlength="24" placeholder="Nom du style" value="${esc(etat.nomStyle || "")}" autocomplete="off" aria-label="Nom du style"><button class="bouton petit" data-style-garder>Enregistrer</button>`),
    miens.length ? `<div class="mes-styles">${miens.map((s, k) => `<span>${esc(s.nom)}<button data-style-supprimer="${k}" title="Supprimer ${esc(s.nom)}" aria-label="Supprimer ${esc(s.nom)}">${icone("fermer", 11)}</button></span>`).join("")}</div>` : "",
    j ? ligne(`Pour ${esc(j.nom)}`, "Un style rien que pour ce jeu : l'app change toute seule quand tu le lances.", menu("style-jeu", `<span>${esc((stylesJeu.find(([k]) => k === (cleJeu || "")) || stylesJeu[0])[1])}</span>`, stylesJeu.map(([k, nom]) => choixMenu(`data-style-jeu="${esc(k)}"`, esc(nom), { actif: k === (cleJeu || "") })).join(""), { titre: "Style pour ce jeu" })) : "",
    ligne("Partager", "Copie un petit code à envoyer à un ami, ou copie le sien puis clique sur « Coller ». Tes fichiers sons ne partent pas.",
      `<button class="bouton second petit" data-notif-copier>${icone("copier", 13)} Copier</button><button class="bouton second petit" data-notif-coller>Coller</button>`),
    `<h3 class="sous-titre">Pour toutes les notifications</h3>`,
    ligne("Voir sur ton écran", `Affiche un exemple « ${CATS_NOTIF[cat].nom} » à sa vraie place.`, `<button class="bouton second petit" data-notif-essai>${icone("ecran", 13)} Voir sur mon écran</button>`),
    ligne("Place à l'écran", "Choisis un coin, ou glisse la notification dans l'aperçu. Avec l'overlay : elle s'affiche au-dessus de ta liste.", choixListe("notifPosition", Object.entries(POSITIONS_NOTIF), ecran)),
    dansOverlay(r) ? "" : ligne("Taille", "Plus grande pour jouer loin de l'écran.", curseur("notifTaille", r.notifTaille ?? 100)),
    ligne("Volume", "Coupe ou baisse le son des notifications, sans toucher à celui de ton jeu.", `${r.son === false ? "" : curseur("notifVolume", r.notifVolume ?? 100)}${bascule("son")}`),
    ligne("Ne pas déranger", "Plus aucune notification à l'écran, même en jeu : pratique pendant une partie en ligne ou un live. Tu les retrouves toutes dans la cloche en haut. Ton téléphone et la fenêtre OBS les affichent encore.", bascule("nePasDeranger")),
    ligne("Quand les afficher", "Avec l'overlay : seulement quand il est affiché. En jeu : aussi quand tu l'as masqué (la notification apparaît seule). Partout : aussi hors jeu, sur ton bureau.", choix("notifs", [["overlay", "Avec l'overlay"], ["jeu", "En jeu"], ["partout", "Partout"]])),
    ligne("Au lancement d'un jeu", "Une petite notification te dit que le suivi marche, et où tu en es.", bascule("notifDebut")),
    ligne("Photo du trophée", "L'app photographie ton écran au moment du trophée, notification comprise, et la range dans tes Images. Elle reste sur ton PC. Un jeu en plein écran exclusif peut donner une image noire.",
      `${choix("capture", [["non", "Jamais"], ["rares", "Les rares"], ["toutes", "Toutes"]])}<button class="bouton second petit" data-notif-photos title="Ouvrir le dossier des photos" aria-label="Ouvrir le dossier des photos">${icone("dossier", 14)}</button>`)];
}

// Clics de la cloche et de la page de réglages. Renvoie true si le clic était pour elles.
function actionNotifs(t) {
  let el;
  if ((el = t("[data-centre-filtre]"))) { etat.filtreCentre = el.dataset.centreFiltre; rendreCentre(); return true; }
  if ((el = t("[data-centre-revoir]"))) { ipcRenderer.send("notif-revoir", Number(el.dataset.centreRevoir)); return true; }
  if ((el = t("[data-centre-photo]"))) { ipcRenderer.send("photo-ouvrir", Number(el.dataset.centrePhoto)); return true; }
  if ((el = t("[data-centre-jeu]"))) { $("centre").hidePopover(); voirJeu(Number(el.dataset.centreJeu)); return true; }
  if (t("[data-centre-reglages]")) { $("centre").hidePopover(); etat.page = "reglages"; etat.sectionReglage = "notifs"; etat.chercheReglage = ""; rendre(); return true; }
  if (t("[data-centre-vider]")) { ipcRenderer.send("centre-vider"); return true; }
  if ((el = t("[data-notif-cat]"))) { etat.catNotif = el.dataset.notifCat; rendre(); jouerApercu(true); return true; }
  if ((el = t("[data-notif-cle]"))) { const k = el.dataset.notifCle; changerNotif(k, el.dataset.valeur, true, k === "couleur" || k === "fond"); return true; }
  if ((el = t("[data-ambiance]"))) { appliquerCats(AMBIANCES_NOTIF[el.dataset.ambiance]); return true; }
  if ((el = t("[data-mon-style]"))) { appliquerCats(propreStyles(etat.reglages.notifStyles)[el.dataset.monStyle].cats); return true; }
  if (t("[data-style-avant]")) { const avant = etat.styleAvant; appliquerCats(avant); etat.styleAvant = null; rendre(); return true; }
  if (t("[data-notif-partout]")) {
    const cats = catsNotif(), { son, duree, phrase, bas, ...aspect } = cats[catNotif()];
    appliquerCats(Object.fromEntries(Object.entries(cats).map(([k, x]) => [k, { ...x, ...aspect }]))); bulle("Même style partout", "ok"); return true;
  }
  if (t("[data-style-garder]")) {
    const nom = (etat.nomStyle || "").trim(), l = propreStyles(etat.reglages.notifStyles).filter((s) => s.nom !== nom);
    if (!nom) { $("nom-style").focus(); bulle("Donne un nom à ton style", "info"); return true; }
    if (l.length >= 20) { bulle("20 styles au plus : supprimes-en un d'abord", "info", 3000); return true; }
    etat.nomStyle = ""; $("nom-style").value = ""; sauver("notifStyles", [...l, { nom, cats: catsNotif() }]); rendre(); bulle(`Style « ${nom} » enregistré`, "ok"); return true;
  }
  if ((el = t("[data-style-supprimer]"))) { sauver("notifStyles", propreStyles(etat.reglages.notifStyles).filter((_, k) => k !== Number(el.dataset.styleSupprimer))); rendre(); return true; }
  if ((el = t("[data-style-jeu]"))) {
    const j = jeuAffiche() || etat.courant, { [j.appid]: _, ...autres } = etat.reglages.notifJeux || {}, k = el.dataset.styleJeu;
    sauver("notifJeux", k ? { ...autres, [j.appid]: k } : autres); rendre(); return true;
  }
  if ((el = t("[data-notif-son]"))) {
    if (el.dataset.notifSon !== "fichier") { changerNotif("son", el.dataset.notifSon, false); return true; }
    ipcRenderer.invoke("son-choisir", catNotif()).then((x) => { if (x.ok) setTimeout(() => jouerApercu(), 60); else if (x.erreur) bulle(x.erreur, "fermer", 4000); }); // les réglages à jour arrivent juste avant
    return true;
  }
  if (t("[data-notif-rejouer]")) { jouerApercu(); return true; }
  if (t("[data-notif-essai]")) { ipcRenderer.send("notif-essai", { cat: catNotif() }); bulle("Regarde ton écran", "cloche", 2500); return true; }
  if (t("[data-notif-photos]")) { ipcRenderer.send("photos-dossier"); return true; }
  if (t("[data-notif-copier]")) { ipcRenderer.send("copier", codeStyle(etat.reglages)); bulle("Style copié : colle-le à un ami", "copier", 3000); return true; }
  if (t("[data-notif-coller]")) { ipcRenderer.invoke("style-coller").then((ok) => { bulle(ok ? "Style appliqué" : "Copie d'abord le code d'un style (il commence par PSSN1)", ok ? "ok" : "fermer", 3500); if (ok) setTimeout(() => { rendre(); jouerApercu(true); }, 60); }); return true; }
  return false;
}
document.addEventListener("input", (e) => {
  const c = e.target;
  if (c.id === "nom-style") { etat.nomStyle = c.value; return; }
  if (c.id === "phrase-notif") { etat.reglages.notifCats = { ...catsNotif(), [catNotif()]: { ...catsNotif()[catNotif()], phrase: c.value } }; apercu.arreter(); poserApercu(); return; }
  if (c.id === "couleur-notif") { apercuDe?.style.setProperty("--p", c.value); return; }
  const cle = c.dataset?.curseur; if (!cle) return;
  c.style.setProperty("--v", ((c.value - c.min) / (c.max - c.min)) * 100 + "%"); c.nextElementSibling.textContent = `${c.value} ${CURSEURS[cle][3]}`;
  if (cle === "arrondi") apercuDe?.style.setProperty("--nt-rond", c.value + "px"); else if (cle === "opacite") apercuDe?.style.setProperty("--nt-fond", c.value / 100);
});
document.addEventListener("change", (e) => { // au relâchement : un seul enregistrement, puis l'aperçu
  const c = e.target, cle = c.dataset?.curseur, v = Number(c.value);
  if (c.id === "phrase-notif") return changerNotif("phrase", c.value.trim(), true, true);
  if (c.id === "couleur-notif") return changerNotif("couleur", c.value, true, true);
  if (!cle) return;
  if (!cle.startsWith("notif")) return changerNotif(cle, v, true, cle !== "duree");
  sauver(cle, v); rendre(); jouerApercu(cle !== "notifVolume");
});
