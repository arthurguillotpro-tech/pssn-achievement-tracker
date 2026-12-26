// L'app sur ton téléphone ou ta tablette (Wi-Fi), et la fenêtre pour OBS.
// Deux petits serveurs web, éteints tant qu'on ne les active pas :
//   - téléphone : ouvert sur le réseau local, protégé par un code secret contenu dans le QR code ;
//   - OBS : ouvert sur ce PC seulement.
const http = require("http");
const os = require("os");
const fs = require("fs");
const path = require("path");
const dgram = require("dgram");
const crypto = require("crypto");
const { pipeline } = require("stream");

const PORT_TELEPHONE = 47800, PORT_OBS = 7777; // pas le même : 7777 est aussi le port des serveurs Terraria, l'app n'y ouvre rien sur le réseau
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json; charset=utf-8" };
const COMMUNS = { "/theme.css": "theme.css", "/ui.js": "ui.js", "/notif.css": "notif.css", "/notif.js": "notif.js", "/steam.svg": "steam.svg", "/icone.png": "icone.png" };
const PAGES_TELEPHONE = { ...COMMUNS, "/": "mobile.html", "/mobile.css": "mobile.css", "/mobile.js": "mobile.js", "/mobile.json": "mobile.json" };
const PAGES_OBS = { ...COMMUNS, "/obs": "overlay.html", "/overlay.html": "overlay.html", "/overlay.js": "overlay.js" };
const IMAGES_APP = /^\/(polices\/[\w.-]+\.woff2|rangs\/rang-\d{1,2}-(64|224)\.webp|trophees\/(diamant|saphir|or|argent|bronze|cache)-(128|320)\.webp|touches\/(xbox|playstation|clavier)\/[\w-]+\.png)$/;
// ce que la fenêtre OBS écoute (voir overlay.js) : le reste (bibliothèque, amis…) ne lui est jamais envoyé
const CANAUX_OBS = new Set(["jeu", "reglages", "passione", "reveler", "epingles", "erreur", "debloque", "ami-rare", "note", "rang", "ensemble", "depasse", "bravo", "objectif", "palier"]);

// ---------- adresse du PC sur le Wi-Fi ----------
// Un PC de joueur a souvent plusieurs cartes réseau : émulateurs Android, machines virtuelles, VPN, réseaux de jeu… Le téléphone ne voit que la vraie.
const FAUSSES = /virtual|vmware|vbox|vethernet|hyper-?v|\bwsl|docker|hamachi|radmin|zerotier|tailscale|ldplayer|mumu|\bnox|bluestacks|\btap\b|\btun\b|wintun|wireguard|nordlynx|nordvpn|proton|openvpn|vpn|loopback|npcap|bluetooth/i;
const MAC_VIRTUELLES = /^(0a:00:27|08:00:27|00:50:56|00:0c:29|00:15:5d|00:05:69|02:42)/i;
const PRIVEE = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/;
function adressesLocales(cartes, route) {
  const l = [];
  for (const [nom, liste] of Object.entries(cartes)) for (const i of liste || []) {
    if (i.family !== "IPv4" || i.internal || !PRIVEE.test(i.address) || FAUSSES.test(nom) || MAC_VIRTUELLES.test(i.mac || "")) continue;
    // d'abord la carte par laquelle passe internet, puis Wi-Fi et Ethernet ; 192.168.56.x est le réseau interne de VirtualBox
    l.push({ a: i.address, note: (i.address === route ? 0 : 4) + (/^(wi-?fi|wlan|ethernet|eth|en)/i.test(nom) ? 0 : 2) + (/^192\.168\.56\./.test(i.address) ? 8 : 0) });
  }
  return l.sort((x, y) => x.note - y.note).map((x) => x.a);
}
// carte utilisée pour sortir sur internet : la connexion UDP ne fait que choisir la route, rien n'est envoyé
const routeInternet = () => new Promise((ok) => {
  const s = dgram.createSocket("udp4"), fini = (a) => { try { s.close(); } catch {} ok(a); };
  s.on("error", () => fini(null));
  s.connect(53, "1.1.1.1", () => { let a = null; try { a = s.address().address; } catch {} fini(a); });
});

const nouveauCode = () => Array.from(crypto.randomBytes(12), (o) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[o % 32]).join("");
const memeCode = (a, b) => { const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || "")); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };

const PORTE = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PSSN Achievement Tracker</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0d12;color:#e9ecf5;font:16px/1.55 system-ui,sans-serif;text-align:center}main{max-width:21em;padding:24px}h1{font-size:22px;margin:0 0 10px}p{margin:0;color:#a9b0c3}</style>
<main><h1>Scanne le QR code</h1><p>Sur ton PC : PSSN Achievement Tracker, Réglages, Téléphone. Le QR code ouvre l'app ici directement.</p></main></html>`;

module.exports = function creerCompagnon({ dossier, noter = () => {}, code, etatTelephone, etatObs, image, jeuDe, action, change = () => {} }) {
  const serveurs = {}, telephones = new Set(), obs = new Set();
  let port = PORT_TELEPHONE, adresses = [], battement = null;

  const repondre = (res, statut, texte = "", type = "text/plain; charset=utf-8", plus = {}) => { res.writeHead(statut, { "Content-Type": type, "Cache-Control": "no-store", ...plus }); res.end(texte); };
  function fichier(res, chemin, garde) {
    res.writeHead(200, { "Content-Type": TYPES[path.extname(chemin).toLowerCase()] || "application/octet-stream", "Cache-Control": garde ? "public, max-age=604800" : "no-cache" });
    pipeline(fs.createReadStream(chemin), res, () => {}); // fichier illisible ou appareil parti : sans conséquence
  }
  // Flux d'évènements : le PC envoie, l'appareil écoute.
  const ecrire = (c, canal, donnee) => c.write(`data: ${JSON.stringify({ canal, donnee })}\n\n`);
  function flux(req, res, clients, debut) {
    if (clients.size >= 20) return repondre(res, 503);
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" });
    res.write("retry: 2000\n\n");
    for (const [canal, donnee] of debut()) ecrire(res, canal, donnee);
    clients.add(res); change();
    req.on("close", () => { clients.delete(res); change(); });
  }
  // fichiers et images de jeux, communs aux deux
  function servir(url, res, pages) {
    const img = /^\/img\/(\d{1,10})\/(logo|hero|capsule|header)$/.exec(url.pathname);
    if (img) { const { local, distante } = image(Number(img[1]), img[2]); if (local) return fichier(res, local, true); res.writeHead(302, { Location: distante, "Cache-Control": "public, max-age=86400" }); return res.end(); }
    if (IMAGES_APP.test(url.pathname)) return fichier(res, path.join(dossier, url.pathname.slice(1)), true);
    if (Object.hasOwn(pages, url.pathname)) return fichier(res, path.join(dossier, pages[url.pathname]));
    repondre(res, 404);
  }
  // Seulement par l'adresse du PC : un site web ouvert ailleurs ne peut pas s'y faire passer pour ton téléphone.
  const adresseSure = (req) => { const url = URL.canParse(req.url, "http://x") ? new URL(req.url, "http://x") : null; return url && /^(localhost|[\d.]+)(:\d+)?$/.test(req.headers.host || "") ? url : null; };

  function pourObs(req, res) {
    const url = adresseSure(req);
    if (!url || req.method !== "GET") return repondre(res, 403);
    if (url.pathname === "/flux") return flux(req, res, obs, etatObs);
    servir(url, res, PAGES_OBS);
  }

  async function pourTelephone(req, res) {
    const url = adresseSure(req);
    if (!url || !["GET", "POST"].includes(req.method)) return repondre(res, 403);
    const parLien = url.searchParams.get("c"), parCookie = /(?:^|;\s*)pssn=([A-Z0-9]+)/.exec(req.headers.cookie || "")?.[1];
    // le code du QR code ouvre la porte ; un cookie le garde ensuite (jamais lisible par une page, ni envoyé depuis un autre site)
    if (!memeCode(parLien, code()) && !memeCode(parCookie, code())) return url.pathname === "/" ? repondre(res, 401, PORTE, TYPES[".html"]) : repondre(res, 401);
    if (parLien) res.setHeader("Set-Cookie", `pssn=${code()}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Strict`);
    if (req.method === "POST") {
      // l'en-tête maison oblige un navigateur à demander la permission avant tout envoi depuis un autre site : elle n'est jamais donnée
      if (url.pathname !== "/api/action" || req.headers["x-pssn"] !== "1") return repondre(res, 403);
      let corps = "";
      for await (const b of req) { corps += b; if (corps.length > 2000) return repondre(res, 413); }
      let d; try { d = JSON.parse(corps); } catch { return repondre(res, 400); }
      return repondre(res, action(d) ? 204 : 400);
    }
    if (url.pathname === "/flux") return flux(req, res, telephones, () => [["etat", etatTelephone()]]);
    if (url.pathname === "/api/vie") return repondre(res, 204);
    const autre = /^\/api\/jeu\/(\d{1,10})$/.exec(url.pathname);
    if (autre) { const j = await jeuDe(Number(autre[1])).catch(() => null); return j ? repondre(res, 200, JSON.stringify(j), TYPES[".json"]) : repondre(res, 404); }
    servir(url, res, PAGES_TELEPHONE);
  }

  // Le port est peut-être déjà pris par un jeu ou un serveur : on essaie les suivants.
  function ecouter(nom, recevoir, depart, hote, essais, pret) {
    const s = http.createServer((req, res) => Promise.resolve(recevoir(req, res)).catch((e) => { noter(`Téléphone : ${e.message}`); if (!res.headersSent) repondre(res, 500); else res.end(); }));
    s.on("error", (e) => {
      if (e.code === "EADDRINUSE" && essais > 1) return ecouter(nom, recevoir, depart + 1, hote, essais - 1, pret);
      noter(`⚠️ ${nom} indisponible : ${e.message}`); if (serveurs[nom] === s) delete serveurs[nom]; change();
    });
    serveurs[nom] = s;
    s.listen(depart, hote, () => pret(depart));
  }
  async function chercherAdresse() {
    const l = adressesLocales(os.networkInterfaces(), await routeInternet());
    if (l.join() !== adresses.join()) { adresses = l; change(); }
  }

  return {
    adressesLocales, chercherAdresse,
    regler({ telephone, fenetreObs }) {
      if (telephone && !serveurs.telephone) {
        ecouter("telephone", pourTelephone, PORT_TELEPHONE, undefined, 6, (p) => { port = p; noter(`📱 Téléphone : prêt sur le port ${p}`); chercherAdresse(); change(); });
        // signe de vie : l'appareil sait que la liaison tient, et le PC remarque un appareil parti sans prévenir
        battement = setInterval(() => { for (const c of telephones) ecrire(c, "vie", 1); chercherAdresse(); }, 20000);
      }
      if (!telephone && serveurs.telephone) { clearInterval(battement); this.deconnecter(); serveurs.telephone.close(); delete serveurs.telephone; }
      if (fenetreObs && !serveurs.obs) ecouter("obs", pourObs, PORT_OBS, "127.0.0.1", 1, () => noter(`🎥 Fenêtre OBS : http://localhost:${PORT_OBS}/obs`));
      if (!fenetreObs && serveurs.obs) { for (const c of obs) c.end(); obs.clear(); serveurs.obs.close(); delete serveurs.obs; }
    },
    deconnecter() { for (const c of telephones) c.end(); telephones.clear(); change(); }, // nouveau code : tous les appareils doivent rescanner
    versObs(canal, donnee) { if (CANAUX_OBS.has(canal)) for (const c of obs) ecrire(c, canal, donnee); },
    versTelephones(canal, donnee) { for (const c of telephones) ecrire(c, canal, donnee); },
    get actif() { return telephones.size > 0; },
    get aObs() { return obs.size > 0; },
    infos: () => ({ pret: !!serveurs.telephone, appareils: telephones.size, adresse: adresses[0] ? `http://${adresses[0]}:${port}/` : null, autres: adresses.slice(1, 3).map((a) => `http://${a}:${port}/`) }),
  };
};
Object.assign(module.exports, { nouveauCode, adressesLocales, PORT_OBS });

if (require.main === module) {
  const assert = require("assert");
  const c = (address, mac = "aa:bb:cc:dd:ee:ff") => [{ family: "IPv4", internal: false, address, mac }];
  // PC de joueur : émulateur, WSL, VPN et réseau de jeu avant la vraie carte
  const pc = { "Ethernet 3": c("192.168.56.1", "0a:00:27:00:00:0d"), "vEthernet (WSL)": c("172.24.16.1"), NordLynx: c("10.5.0.2"), Hamachi: c("25.1.2.3"), "Ethernet 5": c("192.168.56.1"), "Wi-Fi": c("192.168.1.24") };
  assert.deepStrictEqual(adressesLocales(pc, "10.5.0.2"), ["192.168.1.24", "192.168.56.1"]); // VPN allumé : la route internet ne doit pas l'emporter
  assert.strictEqual(adressesLocales({ Ethernet: c("192.168.1.10"), "Wi-Fi": c("192.168.1.11") }, "192.168.1.11")[0], "192.168.1.11"); // câble et Wi-Fi : celle qui sert vraiment
  assert.deepStrictEqual(adressesLocales({ "Loopback Pseudo-Interface 1": [{ family: "IPv4", internal: true, address: "127.0.0.1" }] }, null), []);
  assert.ok(memeCode("ABC", "ABC") && !memeCode("ABC", "ABD") && !memeCode("", "") && !memeCode(null, undefined));
  assert.match(nouveauCode(), /^[A-Z2-9]{12}$/);
  console.log("✅ Tests OK");
}
