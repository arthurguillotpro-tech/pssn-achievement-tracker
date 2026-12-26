// Page Réglages, dont les raccourcis personnalisables.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Réglages ----------
// Réglages > Téléphone : un QR code à scanner, et l'état de la liaison.
function lignesTelephone(r, ligne, bascule) {
  const t = r.telephone || {}, l = [ligne("Voir l'app sur mon téléphone", "La liste de tes succès, tes amis, ton profil, les vidéos et guides en un toucher, et chaque trophée en direct.", bascule("compagnon"))];
  if (!r.compagnon) return l;
  l.push(t.qr ? `<div class="relier"><svg class="qr" viewBox="-3 -3 ${t.qr.n + 6} ${t.qr.n + 6}" shape-rendering="crispEdges" role="img" aria-label="QR code à scanner avec ton téléphone"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff"/><path d="${t.qr.trace}" fill="#000"/></svg>
      <div><span class="appareils ${t.appareils ? "ok" : ""}">${icone(t.appareils ? "ok" : "telephone", 15)} ${t.appareils ? `${nb(t.appareils, "appareil relié", "appareils reliés")}` : "En attente de ton téléphone"}</span>
        <ol><li>Connecte ton téléphone au Wi-Fi de <b>la même box</b> que ce PC (le PC peut être en câble).</li><li>Ouvre l'appareil photo et vise le code.</li><li>Dans le navigateur, choisis « Ajouter à l'écran d'accueil » pour le retrouver comme une app.</li></ol>
        <button class="bouton second petit" data-copier-texte="${esc(t.lien)}">${icone("copier", 13)} Copier le lien</button></div></div>`
    : `<div class="relier"><p>${t.pret === false ? "Démarrage…" : "Ce PC n'est relié à aucun réseau local. Connecte-le au Wi-Fi ou à ta box, puis réessaie."} <button class="bouton second petit" data-telephone="chercher">${icone("actualiser", 13)} Réessayer</button></p></div>`);
  l.push(ligne("Rien ne s'affiche sur le téléphone ?", `La première fois, Windows demande une autorisation : accepte pour les <b>réseaux privés</b>. Si tu as refusé, ou si ton Wi-Fi est réglé sur « Public », passe-le en « Privé » dans Windows. Coupe aussi le VPN du téléphone.${t.autres?.length ? ` Autre adresse possible de ce PC : <b class="chiffres">${t.autres.map((x) => esc(x.replace(/^http:\/\/|\/$/g, ""))).join(", ")}</b>.` : ""}`,
      `<button class="bouton second petit" data-telephone="reseau">${icone("ecran", 13)} Réseau Windows</button>`),
    ligne("Changer le code", "Le QR code contient un code secret : sans lui, personne sur ton Wi-Fi ne peut ouvrir la page. Un nouveau code déconnecte tous les appareils.", `<button class="bouton second petit" data-telephone="code">${icone("actualiser", 13)} Nouveau code</button>`));
  return l;
}

function pageReglages() {
  const r = etat.reglages;
  const choix = (cle, options) => `<div class="choix">${options.map(([v, lib]) => `<button data-reglage="${cle}" data-valeur="${v}" class="${r[cle] == v ? "actif" : ""}">${lib}</button>`).join("")}</div>`;
  const actif = (cle) => (ETEINTS_PAR_DEFAUT.includes(cle) ? r[cle] === true : r[cle] !== false);
  const bascule = (cle) => `<button class="interrupteur ${actif(cle) ? "on" : ""}" data-bascule="${cle}" role="switch" aria-checked="${actif(cle)}"></button>`;
  const v = Math.round(r.opacite * 100);
  const ligne = (titre, aide, controle) => `<div class="reglage"><div class="lib"><b>${titre}</b><small>${aide.replace(/ ([%:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0")}</small></div><div class="val">${controle}</div></div>`; // « 100 % » jamais coupé
  const touches = (liste) => liste.map((t) => `<span class="touche">${t}</span>`).join(" ");
  const ligneTouche = (action, titre, aide) => {
    const t = r.touches?.[action] ?? TOUCHES_BASE[action];
    const enCapture = etat.capture === action;
    const note = etat.erreurTouche?.action === action ? `<span class="ko">${esc(etat.erreurTouche.erreur)}</span>`
      : enCapture ? `<b class="capture">Appuie sur la nouvelle touche ou combinaison… Échap pour annuler.</b>`
      : r.touchesPrises?.[action] ? `<span class="ko">Un autre programme utilise déjà ${esc(t)} : choisis-en une autre.</span>` : aide;
    return ligne(titre, note, `${enCapture ? `<span class="touche attente">…</span>` : t ? touches(t.split("+")) : `<span class="sans-touche">Aucune</span>`}
      <button class="bouton second petit" data-capturer="${action}">${enCapture ? "Annuler" : `${icone("clavier", 14)} ${t ? "Changer" : "Choisir"}`}</button>
      ${t && action !== "details" && !enCapture ? `<button class="bouton second petit" data-touche-retirer="${action}" title="Ne plus utiliser de touche" aria-label="Ne plus utiliser de touche">${icone("fermer", 13)}</button>` : ""}
      ${TOUCHES_BASE[action] && t !== TOUCHES_BASE[action] && !enCapture ? `<button class="bouton second petit" data-touche-defaut="${action}" title="Revenir à la touche d'origine">${icone("actualiser", 13)}</button>` : ""}`);
  };
  const theme = (() => {
    const actuel = THEMES.find((t) => t[0] === (r.palette || "auto")) || THEMES[0];
    const couleur = ([id, , a, b, fond]) => `<span class="echantillon ${id === "auto" ? "du-jeu" : ""}" style="--a:${a};--b:${b};--f:${fond}"></span>`;
    return ligne("Couleurs", actuel[0] === "auto" ? "Auto : l'overlay et cette fenêtre prennent les couleurs du logo du jeu en cours." : `Thème ${actuel[1]}, le même pour tous les jeux.`,
      menu("couleurs", `${couleur(actuel)}<span>${actuel[1]}</span>`, `<p class="menu-aide">Passe la souris sur une couleur pour l'essayer.</p><div class="menu-couleurs">${THEMES.map((t) =>
        choixMenu(`data-reglage="palette" data-valeur="${t[0]}"`, t[1], { actif: t[0] === actuel[0], avant: couleur(t) })).join("")}</div>`, { panneau: "panneau-l", titre: `Couleurs : ${actuel[1]}` }));
  })();
  // liste de choix dans un menu, quand il y en a trop pour des boutons côte à côte
  const choixListe = (cle, options, avant = () => "") => { const o = options.find(([v]) => r[cle] == v) || options[0];
    return menu(`r-${cle}`, `${avant(o[0])}<span>${o[1]}</span>`, options.map(([v, lib]) => choixMenu(`data-reglage="${cle}" data-valeur="${v}"`, lib, { actif: v === o[0], avant: avant(v) })).join("")); };
  const coin = (v) => `<span class="mini-ecran ${v}"></span>`; // petit écran avec un point dans le coin choisi
  const maj = (() => { // mises à jour : où on en est, et un bouton pour vérifier tout de suite
    const m = r.majEtat || {}, occupe = m.quoi === "cherche" || m.quoi === "telecharge";
    const txt = !r.majPossible ? "Les mises à jour automatiques marchent dans la version installée."
      : r.majPrete ? `Version ${esc(r.majPrete)} prête : elle s'installe quand tu fermes l'app, ou tout de suite avec le bouton.`
      : { cherche: "Recherche en cours…", ajour: "Tu as la dernière version.", telecharge: `Téléchargement de la version ${esc(m.version || "")} : ${m.pct || 0} %`,
          erreur: "Impossible de vérifier pour l'instant. Vérifie ta connexion internet." }[m.quoi] || "Vérifiée toute seule au lancement, puis toutes les 6 heures. Une notification Windows te prévient quand elle est prête.";
    return ligne(`Version ${esc(r.version || "")}`, txt, r.majPrete ? `<button class="bouton petit" data-maj>${icone("actualiser", 13)} Redémarrer</button>`
      : `<button class="bouton second petit" data-maj-verifier ${occupe || !r.majPossible ? "disabled" : ""}>${icone("actualiser", 13)} Rechercher</button>`);
  })();
  const ligneVisible = ligne("Visible sur l'app", "Tes amis voient que tu as l'app ouverte et à quel jeu tu joues, et ton app les prévient en quelques secondes quand tu débloques un succès. Passe par un relais public gratuit (ntfy.sh), que n'importe qui peut lire : ton identifiant Steam, la version de l'app, le jeu en cours, tes succès et les bravos que tu envoies, même si ton profil Steam est privé. Désactivé, tes amis voient tes succès avec quelques minutes de retard.", bascule("visibleApp"));
  const SECTIONS = [
    { id: "apparence", nom: "Apparence", ic: "palette", intro: "Les couleurs et la taille de tout ce que tu vois.", lignes: [theme,
      ligne("Taille de l'interface", "Agrandit ou réduit tout le contenu de cette fenêtre. Aussi avec Ctrl+molette, et Ctrl+0 pour revenir à 100 %.",
        menu("zoom", `<span class="chiffres">${Math.round(etat.zoom * 100)} %</span>`, [0.9, 1, 1.1, 1.25, 1.4].map((z) => choixMenu(`data-zoom="${z}"`, `${Math.round(z * 100)} %`, { actif: Math.abs(etat.zoom - z) < 0.01, aide: z === 1 ? "Taille normale" : "" })).join(""), { titre: "Taille de l'interface" })),
      ligne("S'adapter à la fenêtre", "Quand tu agrandis la fenêtre (plein écran par exemple), tout grandit avec elle au lieu de laisser du vide.",
        `<button class="interrupteur ${etat.zoomAuto ? "on" : ""}" data-zoom-auto role="switch" aria-checked="${etat.zoomAuto}"></button>`),
      ligne("Animations", "Normales : les boutons, les pages et les notifications bougent un peu pour te montrer ce qui change. Réduites : de simples fondus, sans mouvement.",
        choix("animations", [["normal", "Normales"], ["reduit", "Réduites"]])),
      ligne("Animation de lancement", "Un petit film 3D à l'ouverture de l'app. Un clic la passe. Elle ne se joue jamais pendant un jeu.",
        `<button class="bouton second petit" data-intro-voir>${icone("lecture", 13)} Voir</button>${bascule("intro")}`)] },
    { id: "overlay", nom: "Overlay en jeu", ic: "ecran", intro: "La petite fenêtre qui s'affiche par-dessus ton jeu.", lignes: [
      ligne("Opacité du fond", "Plus c'est bas, plus tu vois ton jeu à travers. Le texte garde une ombre pour rester lisible.",
        `<input type="range" id="opacite" min="15" max="100" value="${v}" style="--v:${((v - 15) / 85) * 100}%"><span class="chiffres" style="width:40px;text-align:right">${v} %</span>`),
      ligne("Position", "Le coin de l'écran où s'affiche l'overlay. Choisis celui qui ne cache ni la mini-carte ni le score.",
        choixListe("position", [["haut-gauche", "En haut à gauche"], ["haut-droite", "En haut à droite"], ["bas-gauche", "En bas à gauche"], ["bas-droite", "En bas à droite"]], coin)),
      ligne("Taille", "Compact prend moins de place sur un petit écran ; Grand se lit mieux de loin.", choix("taille", [["compact", "Compact"], ["normal", "Normal"], ["grand", "Grand"]])),
      r.ecrans > 1 ? ligne("Écran de l'overlay", "Sur quel écran afficher l'overlay quand tu as deux écrans.", choix("ecran", [["principal", "Principal"], ["secondaire", "Secondaire"]])) : "",
      ligne("Succès rares", `La section des succès que très peu de joueurs ont. ${r.touches?.rares ? `En jeu : touche ${esc(r.touches.rares)}. ` : ""}S'il ne reste que des succès rares, ils s'affichent toujours.`, bascule("overlayRares")),
      ligne("Overlay réduit", `Seulement ta progression et ton prochain objectif.${r.touches?.reduit ? ` En jeu : touche ${esc(r.touches.reduit)}.` : ""}`, bascule("overlayReduit")),
      ligne("Garder cette fenêtre ouverte en jeu", `Elle reste par-dessus ton jeu, même quand tu recliques dedans. ${esc(r.touches?.details || "F6")} la range et la ramène. Coupé : elle se range dès que tu recliques dans le jeu.`, bascule("fenetreFixe")),
      ligne("Jeux en plein écran", "La plupart des jeux en plein écran passent par les optimisations de Windows : l'overlay s'affiche par-dessus sans rien régler.",
        r.exclusif ? `<span class="ko">Plein écran exclusif en cours</span>` : `<span class="ok">${icone("ok", 14)} Compatible</span>`),
      ligne("Basculer sur le 2e écran en plein écran exclusif", r.ecrans > 1
        ? "Certains jeux prennent tout l'écran et cachent l'overlay. Il passe alors sur ton autre écran, puis revient quand tu quittes le jeu."
        : "Certains jeux prennent tout l'écran et cachent l'overlay. Le plus simple : dans les options du jeu, choisis « Fenêtré sans bordure ». Sinon, branche un 2e écran ou utilise ton téléphone.", bascule("ecranSecours")),
      ligne("Fenêtre pour le stream (OBS)", r.adresseObs
        ? `Dans OBS : Sources, +, Navigateur, puis colle <b class="chiffres">${esc(r.adresseObs)}</b> avec une largeur de 420 et une hauteur de 600. Tes notifications de trophées apparaissent sur ton live, sur fond transparent. Ajoute <b>?panneau</b> à la fin de l'adresse pour montrer aussi tes objectifs.`
        : "Tes notifications de trophées sur ton live, sur fond transparent, avec une source « Navigateur » dans OBS. Seul ton PC peut ouvrir cette page.",
        `${r.adresseObs ? `<button class="bouton second petit" data-copier-texte="${esc(r.adresseObs)}">${icone("copier", 13)} Copier l'adresse</button>` : ""}${bascule("obs")}`)] },
    { id: "telephone", nom: "Téléphone", ic: "telephone", intro: "Tes succès sur ton téléphone ou ta tablette, posé à côté du clavier. Rien à installer, et ça marche avec tous les jeux, même en plein écran.", lignes: lignesTelephone(r, ligne, bascule) },
    { id: "notifs", nom: "Notifications", ic: "cloche", intro: "Quand et comment l'app te prévient. Chaque type de moment a son propre style.", lignes: lignesNotifs(r, ligne, bascule, choix, choixListe) },
    { id: "passione", nom: "Amis", ic: "amis", intro: "Ce que tes amis voient de toi, et ce que tu reçois d'eux.", lignes: [
      `<h3 class="sous-titre">Alertes de tes amis</h3>`,
      ligne("Tous leurs trophées", "Chaque trophée d'un ami. Plusieurs d'un coup sur le même jeu donnent une seule notification. Les cas ci-dessous ont leur propre réglage.", bascule("alerteTous")),
      ligne("Trophées rares", `Un ami obtient un trophée que moins de ${r.seuil} % des joueurs ont (même si « Tous leurs trophées » est coupé).`, bascule("alerteRares")),
      ligne("Quand vous jouez au même jeu", "Chaque trophée de l'ami s'affiche pendant que tu joues au même jeu.", bascule("alerteEnsemble")),
      ligne("Jeux finis à 100 %", "Un ami termine un jeu à 100 %.", bascule("alertePlatine")),
      ligne("Classement", "Un ami te dépasse, ou tu passes devant.", bascule("alerteClassement")),
      ligne("Bravos", "Un ami te félicite pour un de tes succès.", bascule("alerteBravo")),
      ligne("Objectif du groupe", "La barre de la semaine est pleine, grâce à toi ou à un ami.", bascule("alerteObjectif")),
      `<h3 class="sous-titre">Ce que tes amis voient</h3>`,
      ligneVisible] },
    { id: "discord", nom: "Discord", ic: "message", intro: "L'app peut publier tes grands moments sur un salon de ton serveur.", lignes: lignesDiscord(r, ligne, bascule) },
    { id: "guides", nom: "Succès et guides", ic: "globe", intro: "La rareté, les astuces des guides et la langue des succès.", lignes: [
      ligne("Seuil des succès rares", "Un succès obtenu par moins de joueurs que ce seuil est marqué d'un liseré doré et a sa propre section.", choix("seuil", [[1, "1 %"], [2, "2 %"], [5, "5 %"], [10, "10 %"]])),
      ligne("Touches dans les astuces", `Les astuces des guides montrent les touches de ta manette : ${touchesDansTexte("[A] [B] [X] [Y] [LB+RB]", r.manette || "xbox")}`, choix("manette", [["xbox", "Xbox"], ["playstation", "PlayStation"]])),
      ligne("Succès seulement en anglais", "Certains jeux n'ont leurs succès qu'en anglais sur Steam. Traduire : la description passe en français (service gratuit MyMemory, sans compte), marquée « traduite automatiquement », avec le texte anglais en un clic. Garder l'original : tout reste en anglais, comme sur Steam. Les noms des succès ne sont jamais traduits : ce sont souvent des jeux de mots.",
        `<div class="choix"><button data-bascule-valeur="traduire" data-valeur="1" class="${r.traduire !== false ? "actif" : ""}">Traduire</button><button data-bascule-valeur="traduire" data-valeur="0" class="${r.traduire === false ? "actif" : ""}">Garder l'original</button></div>`)] },
    { id: "touches", nom: "Raccourcis", ic: "clavier", intro: "Les touches qui marchent partout, même en jeu. Clique sur « Changer » puis appuie sur la touche de ton choix.", lignes: [
      ligneTouche("details", "Ouvrir ou fermer cette fenêtre", r.fenetreFixe ? "Marche partout, même en jeu : un appui l'ouvre, un autre la range." : "Marche partout, même en jeu. En jeu, la fenêtre se range aussi dès que tu recliques dans ton jeu."),
      ligneTouche("overlay", "Afficher ou masquer l'overlay", "Les déblocages s'affichent quand même quelques secondes (voir Notifications)."),
      ligneTouche("reveler", "Afficher ou flouter les succès cachés", "Ils sont floutés pour éviter les spoilers. Tu peux aussi en révéler un seul en cliquant dessus."),
      `<h3 class="sous-titre">Pour l'overlay, seulement quand ton jeu est au premier plan</h3>`,
      ligneTouche("rares", "Succès rares", "Affiche ou cache la section Rares de l'overlay. Elle est cachée de base, pour prendre moins de place."),
      ligneTouche("reduit", "Overlay réduit", "Ne garde que la progression et ton prochain objectif."),
      ligneTouche("silence", "Ne pas déranger", "Coupe ou remet toutes les notifications sans quitter ton jeu."),
      ligneTouche("revoir", "Revoir la dernière notification", "Tu l'as ratée dans le feu de l'action ? Elle repasse à l'écran."),
      `<h3 class="sous-titre">Dans l'app</h3>`,
      ligne("Dans cette fenêtre", "Bouton arrière de la souris, Alt+← ou Retour arrière pour revenir en arrière. Flèches pour te déplacer, Entrée pour la soluce, P pour épingler, / ou Ctrl+F pour chercher, 1 à 8 pour les filtres, Ctrl+1 à Ctrl+7 pour les pages.",
        touches(["↑", "↓", "Entrée", "P", "/"]))] },
    { id: "demarrage", nom: "App et mises à jour", ic: "power", intro: "Le lancement de l'app avec Windows et ses mises à jour automatiques.", lignes: [
      ligne("Lancer avec Windows", "L'app démarre toute seule, discrètement, et attend ton prochain jeu. Tu la retrouves près de l'horloge, en bas à droite.", bascule("auDemarrage")), maj] },
    { id: "compte", nom: "Compte et données", ic: "dossier", intro: "Ton compte Steam et l'endroit où l'app range ses données.", lignes: [
      ligne("Compte Steam", "Ton identifiant Steam, qui sert aussi à retrouver tes fichiers de succès.", `<img class="steam" src="steam.svg" alt=""> <span class="chiffres">${esc(r.steamId || "")}</span>`),
      ligne("Clé API Steam", "Stockée sur ton PC uniquement (config.json). Ne partage jamais ce fichier.", r.cleOk ? `<span class="ok">${icone("ok", 14)} Configurée</span>` : `<span class="ko">Manquante</span>`),
      `<div class="reglage colonne"><div class="lib"><b>Changer de clé</b><small>Crée ou retrouve ta clé sur la page de Steam (nom de domaine : localhost), puis colle-la ici. Elle est vérifiée avant d'être enregistrée.</small></div>
        <div class="ligne-saisie"><input id="nouvelle-cle" type="password" placeholder="32 caractères, chiffres et lettres" spellcheck="false" autocomplete="off" aria-label="Nouvelle clé API" value="${esc(etat.saisieCle || "")}">
          <button class="bouton petit" data-cle-changer ${etat.cleEnCours ? "disabled" : ""}>${etat.cleEnCours ? "Vérification…" : "Vérifier et enregistrer"}</button>
          <button class="bouton second petit" data-ouvrir="https://steamcommunity.com/dev/apikey">${icone("lien", 13)} Page des clés</button></div>
        ${etat.erreurCle ? `<small class="ko">${esc(etat.erreurCle)}</small>` : ""}</div>`,
      ligne("Réglages conseillés", etat.remettre ? "L'overlay, les notifications, les alertes d'amis, les couleurs et les animations reviennent à nos réglages. Ton style de notifications reste gardé sous&nbsp;«&nbsp;Avant&nbsp;», dans tes styles." : "Tu t'es perdu dans les réglages, ou tu veux les nouveaux réglages de départ ? Ton compte, tes raccourcis, Discord, OBS, le téléphone et ce que voient tes amis ne changent pas.",
        etat.remettre ? `<button class="bouton second petit" data-remettre="">Annuler</button><button class="bouton petit" data-remettre="oui">Tout remettre</button>` : `<button class="bouton second petit" data-remettre="demande">${icone("actualiser", 13)} Remettre</button>`),
      ligne("Mes données", "Scores, amis, épingles, traductions… tout est rangé dans ce dossier.", `<button class="bouton second petit" data-dossier-donnees>${icone("dossier", 13)} Ouvrir le dossier</button>`),
      ligne("Lecture en direct", "Steam écrit dans ce dossier à la seconde où tu débloques un succès.", `<span class="chemin">${esc(r.dossierStats || "")}</span>`)] },
    { id: "apropos", nom: "À propos", ic: "info", intro: `PSSN Achievement Tracker ${esc(r.version || "")}.`, lignes: [
      r.nouveautes?.length ? `<div class="reglage colonne"><div class="lib"><b>Nouveautés de la version ${esc(r.version || "")}</b></div><ul class="nouveautes">${r.nouveautes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : "",
      `<div class="reglage colonne"><div class="lib"><b>Signaler un souci</b><small>Décris ce qui ne va pas en une phrase. L'app y joint sa version, ses réglages et les dernières lignes de son journal (jeux analysés, erreurs). Ta clé, ton pseudo, ton identifiant Steam et ton adresse sont retirés avant l'envoi.</small></div>
        <div class="ligne-saisie"><input id="texte-souci" maxlength="500" placeholder="Exemple : l'analyse reste bloquée à 32/33" autocomplete="off" aria-label="Description du souci" value="${esc(etat.texteSouci || "")}">
          <button class="bouton petit" data-signaler ${etat.signalement?.enCours ? "disabled" : ""}>${etat.signalement?.enCours ? "Envoi…" : "Envoyer"}</button></div>
        ${etat.signalement?.ok ? `<small class="ok">Envoyé, merci ! Ton numéro de rapport : <b class="chiffres">${esc(etat.signalement.id)}</b></small>` : etat.signalement?.ko ? `<small class="ko">L'envoi n'a pas marché. Vérifie ta connexion, ou utilise « Copier le rapport ».</small>` : ""}</div>`,
      ligne("Envoyer les erreurs automatiquement", `Quand l'app rencontre un bug, son créateur le voit sans que tu aies rien à faire. Mêmes informations retirées, stockage en Europe (Sentry). ${r.rapports && r.rapportId ? `Ton numéro : <b>${esc(r.rapportId)}</b>.` : ""}`, bascule("rapports")),
      ligne("Demander de l'aide sur Discord", "Copie un rapport (version, réglages, état du suivi et de tes amis, dernières lignes du journal) à coller sur Discord pour qu'on trouve ce qui cloche. Ta clé API n'y est jamais.", `<button class="bouton second petit" data-diagnostic>${icone("copier", 13)} Copier le rapport</button>`),
      ligne("Les trophées", "Selon la rareté du succès : bronze, argent, or, saphir, diamant. Le sombre est pour les succès cachés.", ["bronze", "argent", "or", "saphir", "diamant", "cache"].map((p) => gemme(p)).join("")),
      `<div class="reglage colonne"><div class="lib"><b>Badges de rang</b><small>Un badge par rang, selon tes points. À partir d'Expert, ils prennent la lumière.</small></div>
        <div class="galerie-rangs">${RANGS_POINTS.map((min, n) => `<span>${badgeRang(n, 64)}<b>${NOMS_RANGS[n]}</b><small class="chiffres">${nombre(min)} points</small></span>`).join("")}</div></div>`,
      ligne("Crédits", "Icônes des touches « Input Prompts » de Kenney (CC0). Données des succès : API Web de Steam. Traduction automatique : MyMemory.", "")] },
  ].map((x) => ({ ...x, lignes: x.lignes.filter(Boolean) }));
  // recherche : toutes les lignes qui contiennent le texte, toutes sections confondues
  const q = norm(etat.chercheReglage || "");
  const texte = (h) => norm(h.replace(/<[^>]+>/g, " "));
  const visibles = q ? SECTIONS.map((x) => ({ ...x, lignes: x.lignes.filter((l) => texte(l).includes(q) || norm(x.nom).includes(q)) })).filter((x) => x.lignes.length)
    : SECTIONS.filter((x) => x.id === (etat.sectionReglage || "apparence"));
  return `<div class="reglages"><aside class="menu-reglages">
      <h1 class="large">Réglages</h1>
      <label class="cherche-reglage">${icone("chercher", 14)}<input id="cherche-reglage" type="search" placeholder="Chercher un réglage" value="${esc(etat.chercheReglage || "")}" spellcheck="false"></label>
      ${SECTIONS.map((x) => `<button class="entree ${!q && x.id === (etat.sectionReglage || "apparence") ? "actif" : ""}" data-section-reglage="${x.id}" title="${x.nom}">${icone(x.ic, 16)}<span>${x.nom}</span></button>`).join("")}
    </aside><div class="contenu-reglages">
      ${visibles.length ? visibles.map((x) => `<section class="groupe" id="section-${x.id}"><h2>${x.nom}</h2>${q ? "" : `<p class="intro">${x.intro}</p>`}${x.lignes.join("")}</section>`).join("")
        : `<div class="vide"><strong>Aucun réglage ne correspond à « ${esc(etat.chercheReglage)} »</strong>Essaie un autre mot : son, overlay, touche, langue…</div>`}
    </div></div>`;
}

// Ratables : on dit clairement si le jeu a été vérifié dans les guides, au lieu d'une liste vide muette.
const videRatables = (j) => j.ratables?.aucun
  ? `<div class="vide"><strong>Rien à rater dans ce jeu</strong>D'après ${esc(j.ratables.source)}, aucun succès ne peut devenir impossible${j.ratables.note ? ` : ${esc(j.ratables.note)}` : ""}.</div>`
  : j.succes.some((s) => s.ratable)
    ? `<div class="vide"><strong>Tous les ratables sont faits</strong>Plus rien ne peut t'échapper dans ce jeu.${j.ratables?.note ? `<br>D'après ${esc(j.ratables.source)} : ${esc(j.ratables.note)}.` : ""}</div>`
    : `<div class="vide"><strong>Pas encore vérifié pour ce jeu</strong>Aucun guide n'a encore été consulté pour ce jeu. Si tu sais qu'un succès peut se rater,
      ouvre-le et clique sur « Marquer ratable ».</div>`;

const videRecherche = () => `<div class="vide"><strong>Rien ne correspond à « ${esc(etat.recherche)} »</strong>Vérifie l'orthographe ou cherche dans un autre filtre.
  <br><button class="bouton second" data-effacer>${icone("fermer", 14)} Effacer la recherche</button></div>`;


// Réglages > Discord : relier un salon par son webhook, puis choisir ce qui y est publié.
function lignesDiscord(r, ligne, bascule) { // helpers de pageReglages (ligne, interrupteur)
  if (!r.discordOk) return [
    `<div class="reglage colonne etapes-discord"><div class="lib"><b>Relier un salon</b>
      <small>Le propriétaire du serveur crée le lien une fois : Paramètres du salon, Intégrations, Webhooks, Nouveau webhook, puis Copier l'URL du webhook. Il le partage aux membres en privé (pas dans un salon public : n'importe qui pourrait publier avec).</small></div>
      <div class="ligne-saisie"><input id="lien-discord" type="password" placeholder="Colle ici l'URL du webhook (https://discord.com/api/webhooks/…)" spellcheck="false" autocomplete="off">
        <button class="bouton petit" data-discord-lier>${icone("lien", 13)} Relier</button></div>
      ${etat.erreurDiscord ? `<small class="ko">${esc(etat.erreurDiscord)}</small>` : ""}</div>`];
  return [
    ligne("Salon relié", "Le lien reste sur ton PC (config.json). Un petit message de test confirme que tout marche.",
      `<span class="ok">${icone("ok", 14)} Relié</span><button class="bouton second petit" data-discord-test>Tester</button><button class="bouton second petit" data-discord-retirer>Délier le salon</button>`),
    ligne("Messages à ton nom", "Les messages s'affichent avec ton pseudo et ton avatar Steam, au lieu de « PSSN Achievement Tracker ».", bascule("discordNom")),
    `<h3 class="sous-titre">Ce que l'app publie pour toi</h3>`,
    ligne("Jeux finis à 100 %", "Une carte avec l'image du jeu, ton temps de jeu et la durée de ta chasse. Aussi quand tu finis le jeu de base ou un DLC.", bascule("discordCent")),
    ligne("Trophées diamant", "Les succès que moins de 1 % des joueurs ont.", bascule("discordDiamant")),
    ligne("Nouveau rang", "Quand tu passes au rang suivant.", bascule("discordRang")),
    ligne("Podium du mois", "Les trois premiers du mois, publiés le 1er. Une seule personne du serveur doit l'activer, sinon il sera publié plusieurs fois.", bascule("discordRecap")),
  ];
}
