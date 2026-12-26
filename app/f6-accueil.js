// Assistant de premier lancement (version installée) : compte Steam détecté, clé API guidée et vérifiée, import d'une ancienne version.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
const accueil = { etape: 1, steamId: "", apiKey: "", verif: null, erreur: null, enCours: false, auDemarrage: true, detecte: null };

function lireSteamId(texte) { // accepte l'identifiant à 17 chiffres ou un lien de profil steamcommunity.com/profiles/…
  const m = /(7656\d{13})/.exec(texte || "");
  return m ? m[1] : (texte || "").trim();
}

function pageAccueil() {
  const a = accueil;
  const pas = (n, titre) => `<span class="pas ${a.etape === n ? "actif" : a.etape > n ? "fait" : ""}"><b>${a.etape > n ? icone("ok", 13) : n}</b>${titre}</span>`;
  const erreur = a.erreur ? `<p class="ko accueil-erreur">${icone("alerte", 14)} ${esc(a.erreur)}</p>` : "";
  let corps;
  if (a.etape === 1) corps = `
    <h2 class="large">Ton compte Steam</h2>
    <p>${a.detecte ? "On a trouvé le compte connecté à Steam sur ce PC. Si ce n'est pas le bon, colle l'adresse de ton profil Steam."
      : "Colle l'adresse de ton profil Steam (Steam > ton pseudo > Profil, puis clic droit > Copier l'adresse) ou ton identifiant à 17 chiffres."}</p>
    <label class="champ"><span>Identifiant ou lien du profil</span><input id="acc-steam" value="${esc(a.steamId)}" placeholder="7656119… ou https://steamcommunity.com/id/ton-pseudo" spellcheck="false"></label>
    ${erreur}
    <div class="actions-accueil"><button class="bouton second" data-acc-importer>${icone("dossier", 14)} J'avais déjà PSSN : importer mes données</button>
      <button class="bouton" data-acc-suivant ${a.enCours ? "disabled" : ""}>${a.enCours ? "Recherche…" : `Continuer ${icone("fleche", 14)}`}</button></div>`;
  else if (a.etape === 2) corps = `
    <h2 class="large">Ta clé API Steam</h2>
    <p>Elle permet à l'app de lire tes succès et ceux de tes amis. Elle est gratuite et reste sur ton PC : ne la partage avec personne.</p>
    <p class="petit-texte">Steam ne donne une clé qu'aux comptes qui ont déjà dépensé au moins 5 $, et peut demander Steam Guard sur l'appli mobile.</p>
    <ol class="etapes-cle">
      <li>Ouvre la page des clés Steam (connecte-toi si Steam le demande) :
        <button class="bouton second petit" data-ouvrir="https://steamcommunity.com/dev/apikey">${icone("lien", 13)} Ouvrir la page des clés</button></li>
      <li>Dans « Nom de domaine », écris <b>localhost</b>, coche la case des conditions et clique sur « Enregistrer ».</li>
      <li>Copie la clé affichée (32 caractères) et colle-la ici.</li>
    </ol>
    <label class="champ"><span>Clé API</span><input id="acc-cle" value="${esc(a.apiKey)}" placeholder="32 caractères, chiffres et lettres" spellcheck="false" autocomplete="off"></label>
    ${a.verif?.ok ? `<div class="compte-ok"><img src="${esc(a.verif.avatar || "")}" alt=""><span><b>${esc(a.verif.nom)}</b><small>Clé vérifiée : c'est bien ton compte ?</small></span>${icone("ok", 18)}</div>
      ${a.verif.prive ? `<p class="petit-texte ko">Ton profil Steam est privé : passe « Détails des jeux » en public (Steam > Profil > Modifier > Confidentialité) pour que tes amis voient tes scores.</p>` : ""}` : ""}
    ${erreur}
    <div class="actions-accueil"><button class="bouton second" data-acc-retour>${icone("retour", 14)} Retour</button>
      ${a.verif?.ok ? `<button class="bouton" data-acc-suivant>Continuer ${icone("fleche", 14)}</button>`
        : `<button class="bouton" data-acc-verifier ${a.enCours ? "disabled" : ""}>${a.enCours ? "Vérification…" : "Vérifier la clé"}</button>`}</div>
    <button class="lien-discret" data-acc-sans-cle>Continuer sans clé (seulement le suivi en direct de tes jeux)</button>`;
  else corps = `
    <h2 class="large">C'est prêt${a.verif?.nom ? `, ${esc(a.verif.nom)}` : ""} !</h2>
    <p>Lance un jeu Steam : tes succès s'affichent en haut à droite et chaque déblocage arrive à la seconde.</p>
    <ul class="recap">
      <li><span class="touche">F6</span> ouvre cette fenêtre, <span class="touche">F9</span> affiche ou masque l'overlay, <span class="touche">F10</span> révèle les succès cachés. Tu peux les changer dans Réglages.</li>
      <li>L'app reste près de l'horloge : clic droit sur son icône pour le menu.</li>
      <li>Dans Amis, choisis tes amis Steam pour le classement. Chacun doit avoir « Détails des jeux » en public :
        <button class="bouton second petit" data-ouvrir="https://steamcommunity.com/my/edit/settings">${icone("lien", 13)} Vérifier le mien</button></li>
    </ul>
    <div class="reglage"><div class="lib"><b>Prévenir tes amis à la seconde</b><small>Ton identifiant Steam, ton jeu et tes succès passent par un relais public (ntfy.sh), que n'importe qui peut lire. Coupé, tes amis voient tes succès avec quelques minutes de retard.</small></div>
      <div class="val"><button class="interrupteur ${etat.reglages.visibleApp !== false ? "on" : ""}" data-bascule="visibleApp" role="switch" aria-checked="${etat.reglages.visibleApp !== false}"></button></div></div>
    <div class="reglage"><div class="lib"><b>Lancer avec Windows</b><small>L'app démarre discrètement et attend ton prochain jeu.</small></div>
      <div class="val"><button class="interrupteur ${a.auDemarrage ? "on" : ""}" data-acc-demarrage role="switch" aria-checked="${a.auDemarrage}"></button></div></div>
    <div class="actions-accueil"><button class="bouton second" data-acc-retour>${icone("retour", 14)} Retour</button>
      <button class="bouton" data-acc-terminer>${icone("trophee", 15)} C'est parti</button></div>`;
  return `<div class="accueil"><div class="carte-accueil">
    <div class="tete-accueil">${LOGO}<div><h1 class="large">Bienvenue dans PSSN Achievement Tracker</h1><p>Tes succès Steam en direct, tes trophées et le classement entre amis.</p></div></div>
    <div class="pas-accueil">${pas(1, "Compte Steam")}${pas(2, "Clé API")}${pas(3, "C'est parti")}</div>
    ${corps}</div></div>`;
}

async function actionAccueil(t) {
  const a = accueil, el = (sel) => t(sel);
  const lireChamps = () => { if ($("acc-steam")) a.steamId = lireSteamId($("acc-steam").value); if ($("acc-cle")) a.apiKey = $("acc-cle").value.trim(); };
  if (el("[data-acc-importer]")) {
    const r = await ipcRenderer.invoke("accueil-importer");
    if (!r) return true;
    if (r.erreur) { a.erreur = r.erreur; return rendre() || true; }
    Object.assign(a, { steamId: r.steamId, apiKey: r.apiKey, erreur: null, etape: 2, verif: null });
    bulle("Données importées : tes épingles, ta bibliothèque et tes amis sont repris");
    rendre();
    if (a.apiKey) await actionAccueil((s) => (s === "[data-acc-verifier]" ? true : null));
    return true;
  }
  if (el("[data-acc-suivant]")) {
    lireChamps();
    const perso = a.etape === 1 && /steamcommunity\.com\/id\/([\w-]+)/i.exec(a.steamId);
    if (perso) { // lien personnalisé : on demande à Steam l'identifiant à 17 chiffres
      if (a.enCours) return true;
      a.enCours = true; a.erreur = null; rendre();
      const id = await ipcRenderer.invoke("accueil-profil", perso[1]);
      a.enCours = false;
      if (!id) { a.erreur = "Impossible de retrouver ce profil. Vérifie le lien et ta connexion, ou colle ton identifiant à 17 chiffres."; return rendre() || true; }
      a.steamId = id;
    }
    if (a.etape === 1 && !/^\d{17}$/.test(a.steamId)) { a.erreur = "Il faut ton identifiant Steam à 17 chiffres (il commence par 7656) ou le lien de ton profil."; return rendre() || true; }
    Object.assign(a, { etape: a.etape + 1, erreur: null });
    return rendre() || true;
  }
  if (el("[data-acc-retour]")) { Object.assign(a, { etape: Math.max(1, a.etape - 1), erreur: null }); return rendre() || true; }
  if (el("[data-acc-verifier]")) {
    lireChamps();
    Object.assign(a, { enCours: true, erreur: null, verif: null }); rendre();
    const r = await ipcRenderer.invoke("accueil-verifier", { steamId: a.steamId, apiKey: a.apiKey });
    Object.assign(a, { enCours: false, verif: r.ok ? r : null, erreur: r.erreur || null });
    return rendre() || true;
  }
  if (el("[data-acc-sans-cle]")) { Object.assign(a, { apiKey: "", verif: null, etape: 3, erreur: null }); return rendre() || true; }
  if (el("[data-acc-demarrage]")) { a.auDemarrage = !a.auDemarrage; return rendre() || true; }
  if (el("[data-acc-terminer]")) {
    await ipcRenderer.invoke("accueil-terminer", { steamId: a.steamId, apiKey: a.verif?.ok ? a.apiKey : "", auDemarrage: a.auDemarrage });
    etat.page = a.verif?.ok ? "biblio" : "tableau";
    if (a.verif?.ok) { etat.analyse = { n: 0, total: "…" }; ipcRenderer.send("analyser-biblio"); } // première analyse de ta bibliothèque
    return true;
  }
  return false;
}

// au premier affichage de l'assistant : compte Steam de ce PC
async function preparerAccueil() {
  if (accueil.detecte !== null) return;
  accueil.detecte = false;
  const r = await ipcRenderer.invoke("accueil-detecter").catch(() => null);
  if (r?.steamId && !accueil.steamId) { accueil.steamId = r.steamId; accueil.detecte = true; rendre(); }
}
