// Notifications dans F6 : la cloche (historique, manquées, revoir) et la page de réglages avec son aperçu en direct.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- centre de notifications ----------
$("vers-reglages").innerHTML = icone("reglages", 16);
const FILTRES_CENTRE = { toutes: ["Toutes", () => true], toi: ["Toi", (n) => !["ami-rare", "depasse", "bravo", "objectif"].includes(n.canal)], amis: ["Amis", (n) => !FILTRES_CENTRE.toi[1](n)], photos: ["Photos", (n) => n.capture] };
function jourCentre(t) {
  const minuit = new Date().setHours(0, 0, 0, 0);
  return t >= minuit ? "Aujourd'hui" : t >= minuit - 864e5 ? "Hier" : new Date(t).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
function ligneCentre(n) {
  const d = decrireNotif(n.canal, n, etat.reglages.seuil); if (!d) return "";
  const visuel = d.rang != null ? badgeRang(d.rang, 40) : d.image ? `<img class="${d.rond ? "rond" : ""}" src="${esc(d.image)}" alt="" loading="lazy" data-secours="retirer">` : `<span class="rond">${icone(d.ic || "cloche", 18)}</span>`;
  const heure = new Date(n.recu).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), aMoi = ["debloque", "ensemble"].includes(n.canal) && n.appid;
  const texte = `<em>${esc(d.quoi)}</em><b>${esc(d.titre)}</b><small>${esc([n.canal === "debloque" ? (n.fini ? n.nom : n.jeu) : d.sous, heure].filter(Boolean).join(", "))}</small>${n.canal === "debloque" && n.desc || d.detail ? `<span class="fait-quoi">${esc(d.detail || n.desc)}</span>` : ""}`;
  return `<div class="ligne-centre ${n.manquee ? "manquee" : ""}" style="--p:${d.couleur}"><span class="visuel">${visuel}</span>
    ${aMoi ? `<button class="texte" data-centre-jeu="${n.appid}" title="Voir ${esc(n.jeu || "ce jeu")}">${texte}</button>` : `<span class="texte">${texte}</span>`}
    ${n.vignette ? `<button class="photo" data-centre-photo="${n.num}" title="Voir la photo dans son dossier" aria-label="Voir la photo dans son dossier"><img src="${esc(n.vignette)}" alt=""></button>` : ""}
    ${n.canal === "ami-rare" && !n.platine && !n.groupe ? boutonBravo({ ...n, steamid: n.steamid }) : ""}<button class="ctrl" data-centre-revoir="${n.num}" title="Revoir cette notification à l'écran" aria-label="Revoir cette notification à l'écran">${icone("rejouer", 14)}</button></div>`;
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
// « Toutes » règle les quatre types d'un coup ; les autres onglets, un seul type. L'exemple montré est alors un trophée rare.
const catNotif = () => etat.catNotif || "toutes", catVue = () => (catNotif() === "toutes" ? "rare" : catNotif()), catsNotif = () => propreNotif(etat.reglages.notifCats);
// Ta forme, ta phrase, ta durée et tes sons sont à part : les changer ne rend pas une ambiance « personnalisée ». Un style enregistré, lui, comprend la forme.
const ASPECT = ["fond", "couleur", "arrondi", "opacite", "lueur", "bas"];
const memeAspect = (a, b, forme = false) => Object.keys(CATS_NOTIF).every((k) => (!forme || a[k].style === b[k].style) && ASPECT.every((x) => a[k][x] === b[k][x]));
function styleActif() { // clé de l'ambiance ou du style enregistré en place, sinon « perso » : un seul est allumé à la fois
  const cats = catsNotif(), miens = propreStyles(etat.reglages.notifStyles), tous = [...miens.map((x) => ["m:" + x.nom, x.cats]), ...Object.entries(AMBIANCES_NOTIF).map(([k, x]) => ["a:" + k, x])];
  const pareils = tous.filter(([k, x]) => memeAspect(x, cats, k.startsWith("m:"))).map(([k]) => k);
  return pareils.includes(etat.styleChoisi) ? etat.styleChoisi : pareils.at(-1) || "perso";
}
let apercu = null, apercuDe = null;
const exempleActuel = () => { const m = etat.amis?.membres?.[0]; return exempleNotif(catVue(), jeuAffiche() || etat.courant, etat.amis?.profils?.[m]); };
// L'aperçu joue la vraie notification dans un petit écran, puis la garde affichée : on peut comparer tranquillement.
function brancherApercu() {
  const el = $("apercu-notif"); if (el === apercuDe) return;
  apercu?.arreter(); apercuDe = el; if (!el) return; // on a quitté la page : l'aperçu s'arrête
  apercu = fileNotif(el, () => etat.reglages, { fini: poserApercu });
  jouerApercu(true);
}
function poserApercu() {
  if (!apercuDe?.isConnected) return;
  const n = exempleActuel(), d = habiller(decrireNotif(n.canal, n, etat.reglages.seuil), catsNotif()[catVue()]);
  apercuDe.className = `${classesNotif(d)} nt-repos`; varsNotif(apercuDe, d); apercuDe.innerHTML = htmlNotif(d); placerApercu();
}
function placerApercu() {
  const r = etat.reglages, scene = apercuDe.parentElement, libre = r.notifPosition === "libre", M = 24; placerNotif(scene, bordNotif(r));
  const t = dansOverlay(r) ? 1 : (r.notifTaille ?? 100) / 100; apercuDe.style.zoom = 1; apercuDe.style.zoom = Math.min(t, (scene.clientHeight - 2 * M) / Math.max(1, apercuDe.offsetHeight)); // la taille choisie, tant qu'elle tient dans l'aperçu
  apercuDe.style.position = libre ? "absolute" : ""; const { x, y } = propreXY(r.notifXY);
  apercuDe.style.left = libre ? (M + (scene.clientWidth - 2 * M - apercuDe.getBoundingClientRect().width) * x / 100) / apercuDe.style.zoom + "px" : ""; apercuDe.style.top = libre ? (M + (scene.clientHeight - 2 * M - apercuDe.getBoundingClientRect().height) * y / 100) / apercuDe.style.zoom + "px" : "";
}
function jouerApercu(muet = false) {
  if (!apercuDe?.isConnected) return;
  apercu.ajouter({ ...exempleActuel(), muet, essai: true }); placerApercu();
}
function garderPerso() { if (styleActif() === "perso") sauver("notifPerso", catsNotif()); } // un clic sur une ambiance ne fait jamais perdre ton style
function changerNotif(cle, valeur, muet = true, vite = false) { // vite : on montre le résultat sans rejouer l'animation (couleur, arrondi…)
  const cats = catsNotif(), pour = catNotif() === "toutes" ? Object.keys(cats) : [catNotif()];
  for (const k of pour) cats[k] = { ...cats[k], [cle]: valeur };
  sauver("notifCats", cats); rendre();
  if (vite) { apercu.arreter(); poserApercu(); } else jouerApercu(muet);
}
function appliquerStyle(cle) {
  const r = etat.reglages; let cats;
  if (cle === "perso") cats = r.notifPerso && Object.fromEntries(Object.entries(r.notifPerso).map(([k, x]) => [k, { ...x, style: catsNotif()[k].style }])); else if (cle.startsWith("m:")) cats = trouverStyle(cle, r.notifStyles);
  else cats = poserAmbiance(catsNotif(), trouverStyle(cle));
  if (!cats) return;
  garderPerso(); etat.styleChoisi = cle; sauver("notifCats", propreNotif(cats)); rendre(); jouerApercu(true);
}
// Glisser la notification dans le petit écran : elle ira au même endroit sur le vrai.
document.addEventListener("pointerdown", (e) => {
  const el = e.target.closest?.("#apercu-notif"); if (!el || e.button) return;
  const scene = el.parentElement, a = el.getBoundingClientRect(), s = scene.getBoundingClientRect(), dx = e.clientX - a.left, dy = e.clientY - a.top, g = 24; let xy = null;
  const suivre = (m) => {
    if (!xy && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return;
    const borne = (v) => Math.round(Math.max(0, Math.min(100, v)));
    if (!xy) { apercu.arreter(); etat.reglages.notifPosition = "libre"; poserApercu(); scene.classList.add("glisse"); }
    xy = { x: borne(((m.clientX - dx - s.left - g) / (s.width - 2 * g - a.width)) * 100), y: borne(((m.clientY - dy - s.top - g) / (s.height - 2 * g - a.height)) * 100) };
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

function lignesNotifs(r, ligne, bascule, choix, choixListe) {
  const cat = catNotif(), toutes = cat === "toutes", cats = catsNotif(), j = jeuAffiche() || etat.courant, fond = j?.images?.header || "", miens = propreStyles(r.notifStyles), actif = styleActif();
  // dans « Toutes » : la valeur commune, sinon celle de l'aperçu. Il y a toujours un choix allumé, et l'aide dit quels types en ont un autre.
  const commune = (k) => (Object.values(cats).every((x) => x[k] === cats.rare[k]) ? cats.rare[k] : null);
  const c = toutes ? cats.rare : cats[cat], val = (k) => c[k], NOMS = { style: STYLES_NOTIF, fond: FONDS_NOTIF, lueur: LUEURS_NOTIF, bas: BAS_NOTIF, son: SONS_NOTIF };
  const autres = (k) => Object.keys(cats).filter((t) => cats[t][k] !== cats.rare[k]).map((t) => CATS_NOTIF[t].nom + (NOMS[k] ? ` : ${NOMS[k][cats[t][k]]}` : k === "duree" ? ` : ${cats[t][k]} s` : "")).join(", ");
  const differe = (k, aide) => (toutes && commune(k) === null ? `Sauf ${autres(k)}. Clique sur ton choix pour le mettre partout.` : aide);
  const ecran = (v) => `<span class="mini-ecran ${v === "overlay" ? r.position || "haut-droite" : v}"></span>`;
  const options = (cle, liste) => `<div class="choix">${Object.entries(liste).map(([k, nom]) => `<button data-notif-cle="${cle}" data-valeur="${k}" class="${c[cle] === k ? "actif" : ""}">${nom}</button>`).join("")}</div>`;
  const pastille = (v, nom) => `<button data-notif-cle="couleur" data-valeur="${v}" class="${c.couleur.toLowerCase() === v ? "actif" : ""} ${v ? "" : "auto"}" style="--c:${v || "transparent"}" title="${nom}" aria-label="${nom}"></button>`;
  const cleJeu = j && r.notifJeux?.[j.appid], stylesJeu = [["", "Le même que d'habitude"], ...Object.keys(AMBIANCES_NOTIF).map((k) => ["a:" + k, k]), ...miens.map((s) => ["m:" + s.nom, s.nom])];
  const pilule = (cle, nom, plus = "") => `<button data-style="${esc(cle)}" class="${cle === actif ? "actif" : ""}" aria-pressed="${cle === actif}">${plus}${esc(nom)}</button>`;
  const forme = c.style, sons = r.notifSons?.[catVue()], couleurPerso = c.couleur && !COULEURS_NOTIF.includes(c.couleur.toLowerCase()), quoi = toutes ? "toutes tes notifications" : `« ${CATS_NOTIF[cat].nom} »`;
  const fondEffectif = val("fond") === "auto" ? (["affiche", "medaillon"].includes(val("style")) ? "jeu" : "theme") : val("fond");
  return [
    `<div class="ambiances" role="group" aria-label="Ambiances"><span class="titre-ambiances">Ambiances <small>changent les couleurs, la lueur et le son, jamais la forme</small></span>
      <div class="pilules">${Object.keys(AMBIANCES_NOTIF).map((k) => pilule("a:" + k, k)).join("")}${miens.map((x) => pilule("m:" + x.nom, x.nom, icone("etoile", 12))).join("")}${actif === "perso" || r.notifPerso ? pilule("perso", "Personnalisé", icone("palette", 12)) : ""}</div></div>`,
    `<div class="atelier-notif"><div class="scene-notif">${fond ? `<img class="fond" src="${esc(fond)}" alt="" data-secours="retirer">` : ""}<div id="apercu-notif" class="nt" data-libre title="Glisse-la où tu veux"></div>
        <button class="bouton second petit rejouer" data-notif-rejouer>${icone("rejouer", 13)} Rejouer</button></div>
      <div class="choix cats" role="tablist" aria-label="Que veux-tu régler ?">${Object.entries({ toutes: { nom: "Toutes", aide: "Règle les quatre types d'un coup" }, ...CATS_NOTIF }).map(([k, x]) => `<button data-notif-cat="${k}" role="tab" aria-selected="${k === cat}" class="${k === cat ? "actif" : ""}" title="${x.aide}">${x.nom}</button>`).join("")}</div></div>`,
    `<p class="aide-cat">${toutes ? "Tu règles tes quatre types de notifications d'un coup. Pour en changer un seul, choisis son onglet." : `Tu règles seulement ${quoi} : ${CATS_NOTIF[cat].aide.toLowerCase()}. Les autres ne bougent pas.`}</p>`,
    `<h3 class="sous-titre">Apparence</h3>`,
    `<div class="styles-notif" role="radiogroup" aria-label="Forme">${Object.entries(STYLES_NOTIF).map(([k, nom]) => `<button role="radio" aria-checked="${k === forme}" data-notif-cle="style" data-valeur="${k}" class="${k === forme ? "actif" : ""}"><span class="dessin d-${k}"><i></i><u></u><s></s></span>${nom}</button>`).join("")}</div><p class="aide-cat">${differe("style", "La forme reste la tienne quand tu changes d'ambiance.")}</p>`,
    ligne("Fond", differe("fond", "Automatique : l'image du jeu pour Médaillon et Affiche, sombre pour les autres."), options("fond", forme === "mini" ? { auto: "Automatique", theme: "Sombre", degrade: "Dégradé" } : FONDS_NOTIF)),
    ligne("Couleur", differe("couleur", "Automatique : celle du trophée (bronze, argent, or, saphir, diamant)."), `<div class="couleurs-notif">${pastille("", "Automatique")}${COULEURS_NOTIF.map((v) => pastille(v, `Couleur ${v}`)).join("")}<label class="autre ${couleurPerso ? "actif" : ""}" style="--c:${couleurPerso ? c.couleur : "#888888"}" title="Une autre couleur"><input type="color" id="couleur-notif" value="${c.couleur || "#4f8dff"}" aria-label="Une autre couleur">${icone("palette", 14)}</label></div>`),
    ligne("Lueur", differe("lueur", "Vivante : le contour respire trois fois, puis se pose."), options("lueur", LUEURS_NOTIF)),
    forme === "capsule" ? "" : ligne("Arrondi", differe("arrondi", "Zéro pour des coins bien droits."), curseur("arrondi", val("arrondi"))),
    fondEffectif === "theme" ? ligne("Opacité", differe("opacite", "Plus c'est bas, plus tu vois ton jeu à travers."), curseur("opacite", val("opacite"))) : "",
    `<h3 class="sous-titre">Texte</h3>`,
    cat === "amis" || cat === "cent" || forme === "mini" || forme === "ruban" ? "" : ligne("Ligne du bas", differe("bas", "Les deux : la rareté d'abord, puis la description du succès. Pour tes trophées seulement."), options("bas", BAS_NOTIF)),
    forme === "mini" ? ligne("Ta phrase", "La forme Mini n'affiche que le nom du succès.", "") : ligne("Ta phrase", `${differe("phrase", `Remplace « ${{ toutes: "Trophée d'or", ordinaire: "Trophée d'argent", rare: "Trophée de saphir", cent: "Jeu terminé à 100 %", amis: "Yssmhy a eu un trophée" }[cat]} ».`)}${cat === "amis" ? "" : " Tu peux y glisser {jeu}, {points}, {rarete} ou {trophee}."}`, `<input class="champ-court" id="phrase-notif" maxlength="40" placeholder="Automatique" value="${esc(c.phrase || "")}" spellcheck="false" autocomplete="off" aria-label="Ta phrase">`),
    `<h3 class="sous-titre">Son et durée</h3>`,
    ligne("Son", r.son === false ? "Le son est coupé : rallume-le juste en dessous." : differe("son", c.son === "fichier" ? "Si tu as choisi plusieurs fichiers, l'app en joue un au hasard à chaque fois." : cat === "amis" ? "La mélodie dépend de l'alerte." : "La mélodie s'allonge avec la rareté du trophée."),
      `<button class="bouton second petit" data-notif-rejouer ${r.son === false || c.son === "aucun" ? "disabled" : ""}>${icone("volume", 14)} Écouter</button>${menu("notif-son", `<span>${c.son === "fichier" ? esc(sons?.nom || "Mes sons") : SONS_NOTIF[c.son]}</span>`, Object.entries(SONS_NOTIF).map(([k, nom]) => choixMenu(`data-notif-son="${k}"`, k === "fichier" ? "Choisir mes sons…" : nom, { actif: k === c.son, avant: icone(k === "aucun" ? "fermer" : k === "fichier" ? "dossier" : "notes", 14), aide: k === "fichier" ? esc(sons?.nom || "Un ou plusieurs fichiers mp3, wav, ogg…") : "" })).join(""), { titre: "Son", panneau: "panneau-m" })}`),
    ligne("Volume", "Le même pour toutes les notifications, sans toucher à celui de ton jeu.", `${r.son === false ? "" : curseur("notifVolume", r.notifVolume ?? 100)}${bascule("son")}`),
    ligne("Durée", differe("duree", "Combien de temps elle reste à l'écran."), curseur("duree", val("duree"))),
    `<h3 class="sous-titre">Place à l'écran</h3>`,
    ligne("Position", "Choisis un coin, ou glisse la notification dans l'aperçu. Avec l'overlay : elle s'affiche au-dessus de ta liste.", choixListe("notifPosition", Object.entries(POSITIONS_NOTIF), ecran)),
    dansOverlay(r) ? "" : ligne("Taille", "Elle s'adapte déjà à ton écran. Augmente-la pour jouer de loin.", curseur("notifTaille", r.notifTaille ?? 100)),
    ligne("Vérifier en vrai", "Affiche l'exemple de l'aperçu à sa vraie place, avec le son.", `<button class="bouton second petit" data-notif-essai>${icone("ecran", 13)} Voir sur mon écran</button>`),
    `<h3 class="sous-titre">Mes styles</h3>`,
    ligne("Enregistrer ce style", "Il apparaît en haut, à côté des ambiances. Un nom déjà pris est remplacé.", `<input class="champ-court" id="nom-style" maxlength="24" placeholder="Nom du style" value="${esc(etat.nomStyle || "")}" autocomplete="off" aria-label="Nom du style"><button class="bouton petit" data-style-garder>Enregistrer</button>`),
    miens.length ? `<div class="mes-styles">${miens.map((s, k) => `<span>${esc(s.nom)}<button data-style-supprimer="${k}" title="Supprimer ${esc(s.nom)}" aria-label="Supprimer ${esc(s.nom)}">${icone("fermer", 11)}</button></span>`).join("")}</div>` : "",
    j ? ligne(`Pour ${esc(j.nom)}`, cleJeu ? "Ce jeu a son propre style : ce que tu règles plus haut ne s'y applique pas." : "Un style rien que pour ce jeu : l'app change toute seule quand tu le lances.", menu("style-jeu", `<span>${esc((stylesJeu.find(([k]) => k === (cleJeu || "")) || stylesJeu[0])[1])}</span>`, stylesJeu.map(([k, nom]) => choixMenu(`data-style-jeu="${esc(k)}"`, esc(nom), { actif: k === (cleJeu || "") })).join(""), { titre: "Style pour ce jeu" })) : "",
    ligne("Partager", "Copie un petit code à envoyer à un ami, ou copie le sien puis clique sur « Coller ». Tes fichiers sons ne partent pas.",
      `<button class="bouton second petit" data-notif-copier>${icone("copier", 13)} Copier</button><button class="bouton second petit" data-notif-coller>Coller</button>`),
    `<h3 class="sous-titre">Quand te prévenir</h3>`,
    ligne("Ne pas déranger", "Plus aucune notification à l'écran, même en jeu : pratique pendant une partie en ligne ou un live. Tu les retrouves toutes dans la cloche en haut. Ton téléphone et la fenêtre OBS les affichent encore.", bascule("nePasDeranger")),
    ligne("Les afficher", "Avec l'overlay : seulement quand il est affiché. En jeu : aussi quand tu l'as masqué (la notification apparaît seule). Partout : aussi hors jeu, sur ton bureau.", choix("notifs", [["overlay", "Avec l'overlay"], ["jeu", "En jeu"], ["partout", "Partout"]])),
    ligne("Au lancement d'un jeu", "Une petite notification te dit que le suivi marche, et où tu en es.", bascule("notifDebut")),
    ligne("Photo du trophée", "L'app photographie ton écran au moment du trophée, notification comprise, et la range dans tes Images. Elle reste sur ton PC. Un jeu en plein écran exclusif peut donner une image noire.",
      `${choix("capture", [["non", "Jamais"], ["rares", "Or et plus"], ["toutes", "Toutes"]])}<button class="bouton second petit" data-notif-photos title="Ouvrir le dossier des photos" aria-label="Ouvrir le dossier des photos">${icone("dossier", 14)}</button>`)];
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
  if ((el = t("[data-style]"))) { appliquerStyle(el.dataset.style); return true; }
  if (t("[data-style-garder]")) {
    const nom = (etat.nomStyle || "").trim(), l = propreStyles(etat.reglages.notifStyles).filter((s) => s.nom !== nom);
    if (!nom) { $("nom-style").focus(); bulle("Donne un nom à ton style", "info"); return true; }
    if (l.length >= 20) { bulle("20 styles au plus : supprimes-en un d'abord", "info", 3000); return true; }
    etat.nomStyle = ""; $("nom-style").value = ""; sauver("notifStyles", [...l, { nom, cats: catsNotif() }]); etat.styleChoisi = "m:" + nom; if (etat.reglages.notifPerso && memeAspect(etat.reglages.notifPerso, catsNotif())) sauver("notifPerso", null); rendre(); bulle(`Style « ${nom} » enregistré`, "ok"); return true;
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
  if (t("[data-notif-essai]")) { ipcRenderer.send("notif-essai", { cat: catVue() }); bulle("Regarde ton écran", "cloche", 2500); return true; }
  if (t("[data-notif-photos]")) { ipcRenderer.send("photos-dossier"); return true; }
  if (t("[data-notif-copier]")) { ipcRenderer.send("copier", codeStyle(etat.reglages)); bulle("Style copié : colle-le à un ami", "copier", 3000); return true; }
  if (t("[data-notif-coller]")) { ipcRenderer.invoke("style-coller").then((ok) => { bulle(ok ? "Style appliqué" : "Copie d'abord le code d'un style (il commence par PSSN1)", ok ? "ok" : "fermer", 3500); if (ok) setTimeout(() => { rendre(); jouerApercu(true); }, 60); }); return true; }
  return false;
}
document.addEventListener("input", (e) => {
  const c = e.target;
  if (c.id === "nom-style") { etat.nomStyle = c.value; return; }
  if (c.id === "phrase-notif") { const cats = catsNotif(); for (const k of catNotif() === "toutes" ? Object.keys(cats) : [catNotif()]) cats[k].phrase = c.value; etat.reglages.notifCats = cats; apercu.arreter(); poserApercu(); return; }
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
