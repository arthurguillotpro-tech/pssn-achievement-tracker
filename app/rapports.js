// Rapports d'erreur envoyés à Sentry (serveurs en Europe), seulement si la personne a dit oui.
// Pas de kit Sentry : la clé Steam est dans l'adresse de nos requêtes et dans la mémoire de l'app, que le kit peut joindre à ses rapports.
// Ici, un rapport ne contient que ce qui est écrit dans construire(), et chaque texte passe par nettoyer().
const crypto = require("crypto");

// Adresse d'envoi du projet : publique par nature (elle permet d'écrire un rapport, pas d'en lire).
const DSN = "https://10095628249ac7a3daa3a4978b2c396d@o4512662367043584.ingest.de.sentry.io/4512662370320464";
const PAR_LANCEMENT = 12, REPOS_MS = 6 * 3600000; // au plus 12 rapports par lancement, et la même erreur une fois toutes les 6 h
// connexion coupée ou Steam en panne : ce n'est pas un bug de l'app
const BRUIT = /fetch failed|timeout|aborted|net::ERR_|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|Steam a répondu 5\d\d|\(429\)/i;

// Retire tout ce qui identifie quelqu'un ou donne un accès.
function nettoyer(texte, max = 600) {
  return String(texte ?? "")
    .replace(/https?:\/\/[^\s"'<>]*\/api\/webhooks\/[^\s"'<>]*/gi, "[lien Discord]")
    .replace(/(https?:\/\/[^\s"'<>?]+)\?[^\s"'<>]*/gi, "$1?[…]") // la clé Steam est après le « ? »
    .replace(/\b[0-9a-f]{32}\b/gi, "[clé]")
    .replace(/\b7656\d{13}\b/g, "[steamid]")
    .replace(/((?:[a-z]:)?[\\/]+(?:users|home)[\\/]+)[^\\/"'<>|:]+/gi, "$1[nom]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[e-mail]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]")
    .slice(0, max);
}

// Pile d'appels de V8 → étapes Sentry (la plus ancienne d'abord). Seul le nom du fichier est gardé, jamais son dossier.
function etapes(pile) {
  const l = [];
  for (const ligne of String(pile || "").split("\n").slice(0, 40)) {
    const m = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/.exec(ligne);
    if (!m) continue;
    const chemin = m[2].replace(/\\/g, "/"), a = /\/app\/([\w.-]+\.(?:js|html))$/.exec(chemin), lib = /\/node_modules\/(.+)$/.exec(chemin);
    l.push({ function: nettoyer(m[1] || "?", 120), filename: lib ? `node_modules/${lib[1]}` : a ? `app/${a[1]}` : chemin.startsWith("node:") ? chemin : "autre", lineno: Number(m[3]), colno: Number(m[4]), in_app: !!a && !lib });
  }
  return l.reverse();
}

function construire(erreur, { niveau = "error", ou = "moteur", geree = true, details = {}, journal = [], version, id, installee, electron, windows }) {
  const e = erreur && typeof erreur === "object" ? erreur : { message: erreur }, frames = etapes(e.stack);
  return {
    event_id: crypto.randomUUID().replace(/-/g, ""), timestamp: Date.now() / 1000, platform: "node", level: niveau,
    release: `pssn-achievement-tracker@${version}`, environment: installee ? "production" : "dossier",
    sdk: { name: "pssn.rapports", version: "1.0.0", settings: { infer_ip: "never" } }, // Sentry ne note pas l'adresse IP
    user: { id }, // numéro tiré au hasard, sans lien avec Steam
    tags: { ou }, contexts: { os: { name: "Windows", version: windows }, runtime: { name: "Electron", version: electron } },
    extra: Object.fromEntries(Object.entries(details).map(([k, v]) => [k, typeof v === "number" || typeof v === "boolean" ? v : nettoyer(typeof v === "string" ? v : JSON.stringify(v), 1500)])),
    exception: { values: [{ type: nettoyer(e.name || "Erreur", 80), value: nettoyer(e.message || "(sans message)"), mechanism: { type: "generic", handled: geree }, ...(frames.length ? { stacktrace: { frames } } : {}) }] },
    breadcrumbs: { values: journal.map(({ t, texte }) => ({ timestamp: t / 1000, category: "journal", message: nettoyer(texte, 300) })) },
  };
}

// accord() : true seulement si la personne a accepté ; infos() : { version, id, installee, electron, windows }
module.exports = function creerRapports({ accord, infos, dsn = DSN }) {
  const { username: cle, host, protocol, pathname } = new URL(dsn), adresse = `${protocol}//${host}/api${pathname}/envelope/`;
  const vus = new Map(), journal = [];
  let envoyes = 0, pauseJusqua = 0;
  async function envoyer(ev) {
    try {
      const r = await fetch(adresse, { method: "POST", signal: AbortSignal.timeout(15000),
        headers: { "Content-Type": "application/x-sentry-envelope", "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=pssn.rapports/1.0.0, sentry_key=${cle}` },
        body: `${JSON.stringify({ event_id: ev.event_id, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(ev)}\n` });
      if (r.status === 429) pauseJusqua = Date.now() + (Number(r.headers.get("retry-after")) || 60) * 1000;
      return r.ok;
    } catch { return false; } // shortcut: un rapport qui ne part pas est perdu ; à garder sur disque si on en rate trop
  }
  return {
    noter: (texte) => { journal.push({ t: Date.now(), texte }); if (journal.length > 40) journal.shift(); },
    signaler(erreur, options = {}) {
      if (accord() !== true || Date.now() < pauseJusqua || envoyes >= PAR_LANCEMENT || BRUIT.test(erreur?.message ?? erreur)) return false;
      const ev = construire(erreur, { ...infos(), journal: journal.slice(-15), ...options }), x = ev.exception.values[0];
      const f = x.stacktrace?.frames.findLast((s) => s.in_app), k = `${x.type}|${x.value}|${f?.filename}:${f?.lineno}`;
      if (Date.now() - (vus.get(k) || 0) < REPOS_MS) return false;
      vus.set(k, Date.now()); envoyes++;
      return envoyer(ev);
    },
    // « Signaler un souci » : envoyé parce que la personne vient de cliquer, avec le journal complet
    manuel: (texte, details) => envoyer({ ...construire({ name: "Signalement", message: texte || "Sans description" }, { ...infos(), niveau: "info", ou: "signalement", details, journal }), fingerprint: ["signalement", crypto.randomUUID()] }),
  };
};
Object.assign(module.exports, { nettoyer, construire });

if (require.main === module) {
  const assert = require("assert"), cle = "0123456789ABCDEF0123456789abcdef";
  const sale = `GET https://api.steampowered.com/X/v1/?key=${cle}&steamid=76561198145663031 depuis C:\\Users\\Jean Dupont\\AppData\\a.json et file:///C:/Users/jean/app.js, 192.168.1.20, moi@mail.fr, clé ${cle}, https://discord.com/api/webhooks/123456/secret_x`;
  const interdit = /0123456789|76561198|Jean|jean|192\.168|mail\.fr|secret_x|123456/;
  assert.ok(!interdit.test(nettoyer(sale)), nettoyer(sale));
  assert.ok(nettoyer(sale).includes("api.steampowered.com/X/v1/?[…]"));
  const e = new Error(sale); e.stack = `Error: ${sale}\n    at lire (C:\\Users\\Jean Dupont\\AppData\\Local\\Programs\\PSSN\\resources\\app.asar\\app\\main.js:10:5)\n    at file:///C:/Users/jean/x/app/f6-rendu.js:7:9\n    at node:internal/x:1:2`;
  const ev = construire(e, { version: "1.1.5", id: "ABCD2345", installee: true, details: { url: sale }, journal: [{ t: 1000, texte: sale }] });
  assert.ok(!interdit.test(JSON.stringify({ ...ev, event_id: "", timestamp: 0 })), JSON.stringify(ev)); // le rapport entier, pas seulement le message
  assert.deepStrictEqual(ev.exception.values[0].stacktrace.frames.map((f) => [f.filename, f.lineno, f.in_app]), [["node:internal/x", 1, false], ["app/f6-rendu.js", 7, true], ["app/main.js", 10, true]]);
  (async () => {
    const recus = []; let statut = 200, oui = null; global.fetch = async (u, o) => { recus.push([u, o]); return { ok: statut < 400, status: statut, headers: new Map() }; };
    const r = module.exports({ accord: () => oui, infos: () => ({ version: "1", id: "x" }) });
    r.signaler(new Error("a")); oui = false; r.signaler(new Error("a")); assert.strictEqual(recus.length, 0); // sans accord, rien ne part
    oui = true; r.signaler(new Error("a")); r.signaler(Object.assign(new Error("a"), { stack: "" })); r.signaler(new TypeError("fetch failed")); r.signaler(new Error("Steam a répondu 500"));
    assert.ok(recus.length <= 2 && /ingest\.de\.sentry\.io\/api\/4512662370320464\/envelope\/$/.test(recus[0][0]));
    for (let k = 0; k < 30; k++) r.signaler(new Error("n" + k)); assert.ok(recus.length <= 12);
    console.log("rapports.js : tests OK");
  })();
}
