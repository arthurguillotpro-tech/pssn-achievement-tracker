// Animation de lancement : un petit film 3D (intro.webm, fabriqué par outils/intro) où le logo se construit.
// Jouée une fois, à la première ouverture de la fenêtre après le lancement de l'app ; jamais en jeu. Un clic ou une touche la passe.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
let introEnCours = null;
const libererFilm = ({ film, el }) => { film.onerror = null; film.pause(); film.removeAttribute("src"); film.load(); el.remove(); }; // rend la mémoire du film tout de suite
// Le film est allé au bout : le décor se referme autour du logo, qui va se poser à sa place dans la barre du haut.
const DISQUE = { x: 603.5, y: 539.5, r: 309 }; // le logo sur la dernière image du film (1920 x 1080)
function poserLogo(el) {
  const place = document.querySelector(".marque .logo-app"), logo = place?.getBoundingClientRect(); if (!logo?.width) return false;
  const W = innerWidth, H = innerHeight, s = Math.max(W / 1920, H / 1080), cx = DISQUE.x * s + (W - 1920 * s) / 2, cy = DISQUE.y * s + (H - 1080 * s) / 2, R = DISQUE.r * s, o = `${cx}px ${cy}px`; // même cadrage que object-fit: cover
  const vers = `translate(${logo.left + logo.width / 2 - cx}px, ${logo.top + logo.height / 2 - cy}px) scale(${logo.width / 2 / R})`;
  el.style.transformOrigin = o; el.style.pointerEvents = "none"; el.querySelector(".passer")?.remove();
  el.animate([{ clipPath: `circle(${Math.hypot(W, H)}px at ${o})` }, { clipPath: `circle(${R}px at ${o})` }], { duration: 480, easing: "cubic-bezier(.5, 0, .2, 1)", fill: "both" });
  el.animate([{ transform: "none" }, { transform: vers }], { duration: 760, delay: 160, easing: "cubic-bezier(.65, 0, .1, 1)", fill: "both" });
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: 900, fill: "both" });
  place.animate([{ opacity: 0 }, { opacity: 0 }], 900); // pas deux logos à la fois
  return true;
}
function finirIntro(douce = true) {
  const i = introEnCours; if (!i) return; introEnCours = null;
  removeEventListener("keydown", i.touche, true); clearTimeout(i.garde);
  if (!douce) { libererFilm(i); return; }
  const pose = i.film.ended && poserLogo(i.el), duree = pose ? 1040 : 450; // passé d'un clic : simple fondu
  // le son baisse avec l'image : jamais coupé net
  const v = i.film.volume, t0 = performance.now(), baisse = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / duree); i.film.volume = v * (1 - k); if (k === 1) { clearInterval(baisse); libererFilm(i); } }, 30);
  if (!pose) i.el.classList.add("part");
}
function lancerIntro() {
  finirIntro(false);
  document.getElementById("intro")?.remove(); // relancée pendant que le logo se pose : on repart d'une page propre
  const el = document.body.appendChild(Object.assign(document.createElement("div"), { id: "intro" })), r = etat.reglages;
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
