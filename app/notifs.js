// Fenêtre des notifications, quand elles ont leur propre place à l'écran (sinon elles s'affichent dans l'overlay).
let reglages = {}, palette = "";
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") secourir(e.target); }, true);
const notifs = fileNotif(document.getElementById("toast"), () => reglages, { fini: () => window.pont.send("notifs-finies") });
const file = notifs.file;
window.pont.on("reglages", (_, r) => {
  reglages = r;
  document.body.classList.toggle("peu-anim", r.animations === "reduit");
  placerNotif(document.body, bordNotif(r));
});
window.pont.on("teinte", (_, t) => { const cle = JSON.stringify(t); if (cle !== palette) { palette = cle; appliquerTheme(t.palette || "auto", t.couleurs); } });
window.pont.on("echelle", (_, f) => { document.body.style.zoom = f; document.body.style.setProperty("--zoom", f); }); // taille choisie × taille de l'écran
window.pont.on("notif", (_, n) => notifs.ajouter(n));
window.pont.on("notifs-vider", () => notifs.arreter());
