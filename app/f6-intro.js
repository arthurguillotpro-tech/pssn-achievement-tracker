// Animation de lancement : un petit film 3D (intro.webm, fabriqué par outils/intro) où le logo se construit pendant que l'anneau se remplit.
// Jouée une fois, à la première ouverture de la fenêtre après le lancement de l'app ; jamais en jeu. Un clic ou une touche la passe.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
let introEnCours = null;
const libererFilm = ({ film, el }) => { film.onerror = null; film.pause(); film.removeAttribute("src"); film.load(); el.remove(); }; // rend la mémoire du film tout de suite
function finirIntro(douce = true) {
  const i = introEnCours; if (!i) return; introEnCours = null;
  removeEventListener("keydown", i.touche, true); clearTimeout(i.garde);
  if (!douce) { libererFilm(i); return; }
  // le son baisse avec l'image : jamais coupé net
  const v = i.film.volume, t0 = performance.now(), baisse = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 450); i.film.volume = v * (1 - k); if (k === 1) { clearInterval(baisse); libererFilm(i); } }, 30);
  i.el.classList.add("part");
}
function lancerIntro() {
  finirIntro(false);
  const el = document.getElementById("intro") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "intro" })), r = etat.reglages;
  el.className = ""; el.innerHTML = `<video src="intro.webm" preload="auto" disablepictureinpicture></video><button class="passer">Passer</button>`;
  const film = el.firstChild, moi = introEnCours = { el, film, touche: (e) => { e.preventDefault(); e.stopPropagation(); finirIntro(); } }, fini = () => introEnCours === moi && finirIntro();
  film.volume = r.son === false ? 0 : Math.min(1, (r.notifVolume ?? 100) / 100) * 0.6; // un accueil, pas un sursaut
  el.onclick = fini; addEventListener("keydown", moi.touche, true); film.onended = film.onerror = fini;
  moi.garde = setTimeout(fini, 9000); // un film qui ne démarre pas ne doit jamais bloquer l'app
  film.play().catch(fini);
}
// Au lancement : le moteur ouvre la page avec « ?intro=1 ». Rien ne bouge tant que la fenêtre n'est pas montrée.
ipcRenderer.on("intro", () => { if (!mouvementReduit()) lancerIntro(); }); // app lancée avec Windows : jouée quand tu ouvres la fenêtre pour la première fois
ipcRenderer.on("mode-jeu", (_, enJeu) => { if (enJeu) finirIntro(false); }); // un jeu démarre : F6 doit répondre tout de suite
if (new URLSearchParams(location.search).has("intro")) {
  history.replaceState(null, "", location.pathname); // fenêtre rechargée après un plantage : l'intro ne se rejoue pas
  const voile = document.body.appendChild(Object.assign(document.createElement("div"), { id: "intro" })); let prete = true;
  ipcRenderer.on("mode-jeu", (_, enJeu) => { if (enJeu && (prete || introEnCours)) { prete = false; finirIntro(false); voile.remove(); } }); // en jeu, F6 doit s'ouvrir tout de suite
  const partir = () => { if (!prete || document.hidden) return; prete = false; if (mouvementReduit()) return voile.remove(); lancerIntro(); };
  document.addEventListener("visibilitychange", partir); setTimeout(partir, 120);
}
