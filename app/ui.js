// Outils partagés par overlay.html et details.html (chargé avec <script src>).
// Icônes : Lucide (licence ISC), https://lucide.dev
const ICONES = {"reglages":"<path d=\"M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3\" />","rejouer":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\" /><path d=\"M3 3v5h5\" />","photo":"<path d=\"M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z\" /><circle cx=\"12\" cy=\"13\" r=\"3\" />","volume":"<path d=\"M11 4.7 6 9H3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3l5 4.3z\" /><path d=\"M16 9a5 5 0 0 1 0 6\" /><path d=\"M19.4 18.4a9 9 0 0 0 0-12.8\" />","notes":"<path d=\"M9 18V5l12-2v13\" /><circle cx=\"6\" cy=\"18\" r=\"3\" /><circle cx=\"18\" cy=\"16\" r=\"3\" />","telephone":"<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\" ry=\"2\" /><path d=\"M12 18h.01\" />","bas":"<path d=\"m6 9 6 6 6-6\" />","trier":"<path d=\"m3 16 4 4 4-4\" /><path d=\"M7 20V4\" /><path d=\"M11 4h10\" /><path d=\"M11 8h7\" /><path d=\"M11 12h4\" />","points":"<circle cx=\"12\" cy=\"5\" r=\"1.2\" /><circle cx=\"12\" cy=\"12\" r=\"1.2\" /><circle cx=\"12\" cy=\"19\" r=\"1.2\" />","reduire":"<path d=\"M5 12h14\" />","agrandir":"<rect width=\"16\" height=\"16\" x=\"4\" y=\"4\" rx=\"3\" />","restaurer":"<rect width=\"13\" height=\"13\" x=\"3\" y=\"8\" rx=\"3\" /><path d=\"M8 8V6a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-2\" />","copier":"<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\" /><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\" />","clavier":"<path d=\"M10 8h.01\" /><path d=\"M12 12h.01\" /><path d=\"M14 8h.01\" /><path d=\"M16 12h.01\" /><path d=\"M18 8h.01\" /><path d=\"M6 8h.01\" /><path d=\"M7 16h10\" /><path d=\"M8 12h.01\" /><rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\" />","alerte":"<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\" /><path d=\"M12 9v4\" /><path d=\"M12 17h.01\" />","amis":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /><path d=\"M16 3.128a4 4 0 0 1 0 7.744\" /><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /><circle cx=\"9\" cy=\"7\" r=\"4\" />","trophee":"<path d=\"M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2\" /><path d=\"M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2\" /><path d=\"M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3\" /><path d=\"M4 22h16\" /><path d=\"M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z\" /><path d=\"M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3\" />","duel":"<path d=\"m13 19 6-6\" /><path d=\"M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5\" /><path d=\"m14.828 6.172 2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586\" /><path d=\"m16 16 4 4\" /><path d=\"m19 21 2-2\" /><path d=\"m5 14 4 4\" /><path d=\"m5 21-2-2\" /><path d=\"M7.5 16.5 4 20\" />","graphique":"<path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /><path d=\"M18 17V9\" /><path d=\"M13 17V5\" /><path d=\"M8 17v-3\" />","epingle":"<path d=\"M12 17v5\" /><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\" />","fermer":"<path d=\"M18 6 6 18\" /><path d=\"m6 6 12 12\" />","chercher":"<path d=\"m21 21-4.34-4.34\" /><circle cx=\"11\" cy=\"11\" r=\"8\" />","lecture":"<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\" />","lien":"<path d=\"M15 3h6v6\" /><path d=\"M10 14 21 3\" /><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\" />","cadenas":"<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /><path d=\"M7 11V7a5 5 0 0 1 10 0v4\" />","ok":"<path d=\"M20 6 9 17l-5-5\" />","oeil":"<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\" /><circle cx=\"12\" cy=\"12\" r=\"3\" />","retour":"<path d=\"m12 19-7-7 7-7\" /><path d=\"M19 12H5\" />","dossier":"<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\" />","ruban":"<path d=\"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526\" /><circle cx=\"12\" cy=\"8\" r=\"6\" />","fleche":"<path d=\"m9 18 6-6-6-6\" />","actualiser":"<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\" /><path d=\"M21 3v5h-5\" /><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\" /><path d=\"M8 16H3v5\" />","cloche":"<path d=\"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9\" /><path d=\"M10.3 21a1.94 1.94 0 0 0 3.4 0\" />","ecran":"<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\" /><path d=\"M8 21h8\" /><path d=\"M12 17v4\" />","globe":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\" /><path d=\"M2 12h20\" />","info":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M12 16v-4\" /><path d=\"M12 8h.01\" />","power":"<path d=\"M12 2v10\" /><path d=\"M18.4 6.6a9 9 0 1 1-12.77.04\" />","palette":"<circle cx=\"13.5\" cy=\"6.5\" r=\"1\" /><circle cx=\"17.5\" cy=\"10.5\" r=\"1\" /><circle cx=\"8.5\" cy=\"7.5\" r=\"1\" /><circle cx=\"6.5\" cy=\"12.5\" r=\"1\" /><path d=\"M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z\" />","flamme":"<path d=\"M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z\" />","calendrier":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" /><path d=\"M16 2v4\" /><path d=\"M8 2v4\" /><path d=\"M3 10h18\" />","grille":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /><path d=\"M3 9h18\" /><path d=\"M3 15h18\" /><path d=\"M9 3v18\" /><path d=\"M15 3v18\" />","message":"<path d=\"M7.9 20A9 9 0 1 0 4 16.1L2 22Z\" />","partager":"<path d=\"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8\" /><path d=\"m16 6-4-4-4 4\" /><path d=\"M12 2v13\" />","image":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" /><circle cx=\"9\" cy=\"9\" r=\"2\" /><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\" />","carte":"<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\" /><path d=\"M15 5.764v15\" /><path d=\"M9 3.236v15\" />","etoile":"<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\" />","chrono":"<circle cx=\"12\" cy=\"13\" r=\"8\" /><path d=\"M12 9v4l2 2\" /><path d=\"M5 3 2 6\" /><path d=\"m22 6-3-3\" /><path d=\"M10 2h4\" />"};

function icone(nom, taille = 16) {
  return `<svg class="ic" width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nom] || ""}</svg>`;
}

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
// Image de Steam qui ne charge pas : ce qu'on fait à la place (data-secours). Jamais de code dans le HTML : la page l'interdit (voir la CSP).
function secourir(i) {
  const s = i.dataset.secours;
  if (s === "retirer") i.remove();
  else if (s === "voisin") { i.hidden = true; if (i.nextElementSibling) i.nextElementSibling.hidden = false; }
  else if (s === "parent") i.parentNode?.classList.add("sans-image");
  else if (s === "suivante") imageSuivante(i);
  else i.style.visibility = "hidden";
}
const pctTxt = (p) => (p == null ? "?" : p.toFixed(1).replace(".", ",") + " %");
const estRare = (s, seuil = 5) => s.pct != null && s.pct < seuil;

// Assets officiels Steam du jeu (CDN public de Steam).
const ART = "https://cdn.akamai.steamstatic.com/steam/apps/";
const art = (appid, fichier) => `${ART}${appid}/${fichier}`;

// Phrase de rareté lisible, sans jargon.
function phraseRarete(s, seuil = 5) {
  if (s.pct == null) return "Rareté inconnue";
  const base = `Obtenu par ${pctTxt(s.pct)} des joueurs`;
  if (s.pct < 1) return base + ", l'un des plus rares du jeu";
  return estRare(s, seuil) ? base + ", c'est un succès rare" : base;
}

// Logo de l'app : un anneau de progression presque complet, la coche dorée du 100 %. Couleurs du thème.
const LOGO = `<img class="logo-app" src="icone.png" alt="">`;

// Paliers de trophées (mêmes seuils que trophees.js) : nom, couleur, points.
const PALIERS = {
  diamant: { nom: "Diamant", article: "de diamant", couleur: "#a8f3ff", points: 250 },
  saphir: { nom: "Saphir", article: "de saphir", couleur: "#4f8dff", points: 100 },
  or: { nom: "Or", article: "d'or", couleur: "#ffcc33", points: 50 },
  argent: { nom: "Argent", article: "d'argent", couleur: "#c9d3de", points: 25 },
  bronze: { nom: "Bronze", article: "de bronze", couleur: "#d08a4f", points: 10 },
};
// Trophée d'un palier (bronze à diamant, ou « cache » pour un succès caché) : images de app/trophees/, carrées,
// en 128 px pour les petites tailles et 320 px pour les grandes. anime : balancement en 3D et reflet (voir .gemme.anime).
const TAILLES_TROPHEE = { mini: 30, moyen: 52, grand: 104 };
const gemme = (palier, taille = "mini", anime = false) => {
  const p = PALIERS[palier] || palier === "cache" ? palier : "bronze", t = TAILLES_TROPHEE[taille] || 30;
  const src = `trophees/${p}-${t > 60 ? 320 : 128}.webp`, nom = p === "cache" ? "Succès caché" : `Trophée ${PALIERS[p].article}`;
  return `<span class="gemme g-${p} ${anime ? "anime" : ""}" style="--img:url(${src})" title="${nom}"><img src="${src}" width="${t}" height="${t}" alt="${nom}">${anime && t >= 44 && ["or", "saphir", "diamant"].includes(p) ? etoiles(p === "diamant" ? 7 : p === "saphir" ? 5 : 3) : ""}</span>`;
};
// Badge de rang (Recrue à Légende) : app/rangs/, en 64 px pour les petites tailles et 224 px pour les grandes.
// Les effets montent avec le rang (styles dans theme.css) et ne se posent que là où ils se voient : reflet dès 28 px, étincelles et halo dès 44 px.
const NOMS_RANGS = ["Recrue", "Initié", "Apprenti", "Pisteur", "Chasseur", "Éclaireur", "Vétéran", "Champion", "Expert", "Maître", "Grand Maître", "Légende"];
const RANGS_POINTS = [0, 500, 1000, 2500, 5000, 9000, 15000, 24000, 35000, 70000, 95000, 120000]; // mêmes valeurs que RANGS (trophees.js), vérifié par npm test
// Rang précis : chaque rang est coupé en trois paliers égaux, III (l'entrée) puis II et I ; le dernier rang n'en a pas.
const PALIERS_RANG = ["III", "II", "I"];
function rangPrecis(points) {
  const p = Math.max(0, points || 0), n = RANGS_POINTS.findLastIndex((m) => p >= m), min = RANGS_POINTS[n], suivant = RANGS_POINTS[n + 1] ?? null, nom = NOMS_RANGS[n];
  if (suivant == null) return { niveau: n, nom, palier: "", complet: nom, min, suivant, pct: 100, prochain: null };
  const seuils = PALIERS_RANG.map((_, k) => Math.ceil(min + ((suivant - min) * k) / 3)), k = seuils.findLastIndex((s) => p >= s);
  const prochain = k < 2 ? { nom: `${nom} ${PALIERS_RANG[k + 1]}`, points: seuils[k + 1] } : { nom: NOMS_RANGS[n + 1] + (n + 2 < NOMS_RANGS.length ? " III" : ""), points: suivant };
  return { niveau: n, nom, palier: PALIERS_RANG[k], complet: `${nom} ${PALIERS_RANG[k]}`, min, suivant, seuils, pct: ((p - min) / (suivant - min)) * 100, prochain: { ...prochain, reste: prochain.points - p } };
}
// reflet : "survol" (au passage de la souris), "discret" (toutes les 8 s), "lent" ou "vif" (toutes les 4 s)
const EFFETS_RANGS = [{}, {}, {}, { reflet: "survol" }, { reflet: "survol" }, { reflet: "discret" }, { reflet: "lent" }, { reflet: "vif", etoiles: 1 }, { reflet: "vif", etoiles: 3 },
  { reflet: "vif", etoiles: 5, halo: "violet" }, { reflet: "vif", etoiles: 6, halo: "bleu" }, { reflet: "vif", etoiles: 7, halo: "prisme" }];
// place (en %), taille (en % de l'image) et départ (ms, dans le battement) de chaque étincelle ; une sur deux est cyan
const ETINCELLES = [[10, 20, 20, 0], [92, 14, 24, 350], [50, -1, 26, 750], [2, 62, 17, 1100], [98, 57, 18, 180], [20, 90, 18, 1500], [81, 88, 21, 1300]];
const etoiles = (nb) => ETINCELLES.slice(0, nb).map(([x, y, t, d], k) => `<i class="etoile-eclat ${k % 2 ? "cyan" : ""}" style="left:${x}%;top:${y}%;width:${t}%;animation-delay:${d}ms"></i>`).join("");
const badgeRang = (niveau, taille = 32) => {
  const n = Math.max(0, Math.min(NOMS_RANGS.length - 1, niveau | 0)), e = EFFETS_RANGS[n], src = `rangs/rang-${n}-${taille > 40 ? 224 : 64}.webp`, grand = taille >= 44;
  return `<span class="badge-rang ${e.reflet && taille >= 28 ? `reflet ${e.reflet}` : ""} ${e.halo && grand ? `halo ${e.halo}` : ""}" style="--t:${taille}px;--img:url(${src})"><img src="${src}" width="${taille}" height="${taille}" alt="${NOMS_RANGS[n]}">${e.etoiles && grand ? etoiles(e.etoiles) : ""}</span>`;
};
// Un bravo reçu, d'un ou de plusieurs amis.
const phraseBravo = (n) => { const l = n.noms || []; return l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)} te félicitent` : `${l[0] || "Un ami"} te félicite`; };
const palierDuPct = (pct) => (pct == null ? "bronze" : pct < 1 ? "diamant" : pct < 5 ? "saphir" : pct < 15 ? "or" : pct < 40 ? "argent" : "bronze");
const nombre = (n) => Math.round(n).toLocaleString("fr-FR");

// Sons synthétisés (aucun fichier) : plus le trophée est rare, plus la mélodie est longue et brillante.
const SONS = {
  bronze: { notes: [523.25, 659.25], forme: "triangle", ecart: 0.09 },
  argent: { notes: [587.33, 739.99, 880], forme: "triangle", ecart: 0.08 },
  or: { notes: [659.25, 830.61, 987.77, 1318.51], forme: "triangle", ecart: 0.08 },
  saphir: { notes: [698.46, 880, 1046.5, 1396.91, 1760], forme: "sine", ecart: 0.07, scintille: true },
  diamant: { notes: [783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32], forme: "sine", ecart: 0.06, scintille: true, accord: true },
  rang: { notes: [523.25, 659.25, 783.99, 1046.5, 1318.51], forme: "square", ecart: 0.12, volume: 0.07 },
  ami: { notes: [880, 659.25], forme: "sine", ecart: 0.12 },
};
let contexteAudio;
// D'autres timbres, sur les mêmes mélodies : hauteur, forme de l'onde, rythme et durée des notes changent.
const TIMBRES = { carillon: {}, cristal: { forme: "sine", hauteur: 2, tenue: 1.1, scintille: true, volume: .1 }, arcade: { forme: "square", rythme: .7, tenue: .16, volume: .055 }, velours: { forme: "sine", hauteur: .5, rythme: 1.5, tenue: 1.4, volume: .2, doux: true } };
function jouerSon(type, { volume = 1, timbre = "carillon" } = {}) {
  try {
    const base = SONS[type] || SONS.bronze, tb = TIMBRES[timbre] || {}, tenue = tb.tenue || 0.6;
    const son = { ...base, notes: base.notes.map((f) => f * (tb.hauteur || 1)), forme: tb.forme || base.forme, ecart: base.ecart * (tb.rythme || 1), volume: (tb.volume || base.volume || 0.15) * volume, scintille: tb.scintille || (base.scintille && !tb.forme), accord: base.accord && !tb.tenue };
    contexteAudio ||= new AudioContext();
    const c = contexteAudio, t0 = c.currentTime;
    son.notes.forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain(), t = t0 + i * son.ecart;
      o.type = son.forme; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(son.volume, t + (tb.doux ? 0.06 : 0.015)); g.gain.exponentialRampToValueAtTime(0.0005, t + tenue);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + tenue + 0.05);
    });
    if (son.accord) son.notes.slice(0, 3).forEach((f) => { // accord tenu sous l'arpège du diamant
      const o = c.createOscillator(), g = c.createGain(), t = t0 + son.notes.length * son.ecart;
      o.type = "sine"; o.frequency.value = f / 2;
      g.gain.setValueAtTime(0.07 * volume, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.6);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.7);
    });
    if (son.scintille) { // petit scintillement de bruit filtré
      const n = c.createBufferSource(), buf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      const filtre = c.createBiquadFilter(), g = c.createGain();
      filtre.type = "highpass"; filtre.frequency.value = 6000; g.gain.value = 0.05 * volume;
      n.buffer = buf; n.connect(filtre).connect(g).connect(c.destination); n.start(t0 + 0.1);
    }
  } catch {}
}

// Thèmes : [id, nom, couleur principale, couleur secondaire, fond]. Toutes les autres nuances sont calculées (paletteTheme).
// « auto » suit les couleurs du logo du jeu en cours ; sans jeu, il prend sa propre teinte neutre.
const THEMES = [
  ["auto", "Auto", "#27e2ff", "#4d8dff", "#060c1c"], // les couleurs du logo
  ["neon", "Néon", "#ff2bd6", "#00e5ff", "#0b0712"],
  ["volt", "Volt", "#f5ff00", "#ffb800", "#0c0c0a"],
  ["sang", "Sang", "#ff2442", "#ff7a00", "#0e0506"],
  ["acide", "Acide", "#39ff14", "#00ffa3", "#050b06"],
  ["glace", "Glace", "#00c8ff", "#7df9ff", "#050b12"],
  ["synthwave", "Synthwave", "#ff6ad5", "#8c1eff", "#12061f"],
  ["ocean", "Océan", "#00d2a8", "#0096ff", "#031218"],
  ["lave", "Lave", "#ffd000", "#ff3c00", "#120704"],
  ["amethyste", "Améthyste", "#b17dff", "#6a3cff", "#0d0816"],
  ["menthe", "Menthe", "#7fffd4", "#00c389", "#04100c"],
  ["corail", "Corail", "#ff7f6a", "#ffb36b", "#140a09"],
  ["cerise", "Cerise", "#ff3d7f", "#ff9ab8", "#13060b"],
  ["or", "Or", "#ffd76a", "#c9962a", "#0e0b04"],
  ["arctique", "Arctique", "#e8f4ff", "#8ab4ff", "#0a0e14"],
  ["matrice", "Matrice", "#00ff66", "#00b347", "#020803"],
  ["retro", "Rétro", "#ff9e00", "#00b4d8", "#0b0b14"],
  ["monochrome", "Monochrome", "#ffffff", "#9a9a9a", "#0b0b0b"],
  ["steam", "Steam", "#66c0f4", "#2d73ff", "#131a22"],
];

const enRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function enHsl(hex) {
  const [r, g, b] = enRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(Math.min(s, 1) * 100)}% ${Math.round(l * 100)}%)`;
const luminance = (hex) => { const [r, g, b] = enRgb(hex).map((v) => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// Toutes les variables d'un thème à partir de ses 3 couleurs.
function paletteTheme(a, b, fond) {
  const [ha, sa] = enHsl(a), [hf, sf, lf] = enHsl(fond), sat = Math.min(sa, 0.5);
  return {
    "--ardoise": fond, "--nuit": hsl(hf, sf, lf * 0.6), "--marine": hsl(ha, sat * 0.55, lf + 0.075), "--trait": hsl(ha, sat * 0.55, lf + 0.14),
    "--texte": hsl(ha, sat * 0.5, 0.97), "--texte-doux": hsl(ha, sat * 0.45, 0.77), "--texte-pale": hsl(ha, sat * 0.3, 0.58), // texte secondaire bien lisible sur fond sombre
    "--bleu": a, "--accent2": b, "--degrade": `linear-gradient(90deg, ${a}, ${b})`, "--lueur": a + "80",
    "--fond-rgb": enRgb(fond).join(", "), "--texte-bouton": luminance(a) > 0.55 ? "#111" : "#fff",
    "--or": ha > 35 && ha < 75 && sa > 0.4 ? "#ff8c00" : "#ffcf3d", // l'or des succès rares reste visible même sur un thème jaune
  };
}

// Applique le thème choisi ; en Auto, les couleurs du jeu (tirées de son logo) et un fond teinté de la même couleur.
function appliquerTheme(id, couleursJeu) {
  let [, , a, b, fond] = THEMES.find((t) => t[0] === id) || THEMES[0];
  if (id === "auto" && couleursJeu) {
    const [h, s] = enHsl(couleursJeu.a);
    a = couleursJeu.a; b = couleursJeu.b;
    const [r, g, bl] = enRgb(enHex(h, couleursJeu.sobre ? 0.05 : Math.min(s, 0.45), 0.055));
    fond = "#" + [r, g, bl].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  const racine = document.documentElement.style;
  for (const [k, v] of Object.entries(paletteTheme(a, b, fond))) racine.setProperty(k, v);
}
function enHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}


// ---------- touches dans les astuces des guides ----------
// Dans un texte d'aide, [A], [LB+RB], [Carré], [Touche E], [Clic droit]… deviennent les icônes des touches.
// Manette : écrit à la façon Xbox ou PlayStation, affiché selon la manette choisie dans les Réglages. Icônes « Input Prompts » de Kenney (CC0).
const ALIAS_TOUCHES = {
  CROIX: "A", ROND: "B", CERCLE: "B", CARRE: "X", TRIANGLE: "Y", L1: "LB", R1: "RB", L2: "LT", R2: "RT", L3: "LS", R3: "RS",
  OPTIONS: "MENU", START: "MENU", SELECT: "VUE", SHARE: "VUE", CREATE: "VUE", BACK: "VUE",
  STICKGAUCHE: "STICKG", JOYSTICKGAUCHE: "STICKG", STICKDROIT: "STICKD", JOYSTICKDROIT: "STICKD",
  CROIXHAUT: "HAUT", CROIXBAS: "BAS", CROIXGAUCHE: "GAUCHE", CROIXDROITE: "DROITE",
};
const MANETTE = new Set(["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "LS", "RS", "STICKG", "STICKD", "HAUT", "BAS", "GAUCHE", "DROITE", "MENU", "VUE"]);
const CLAVIER = new Set([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].concat(Array.from({ length: 12 }, (_, i) => `F${i + 1}`),
  ["ESPACE", "MAJ", "CTRL", "ALT", "TAB", "ENTREE", "ECHAP", "FLECHEHAUT", "FLECHEBAS", "FLECHEGAUCHE", "FLECHEDROITE", "CLICG", "CLICD", "MOLETTE", "SOURIS"]));
const ALIAS_CLAVIER = { CLICGAUCHE: "CLICG", CLICDROIT: "CLICD", SHIFT: "MAJ", ENTER: "ENTREE", ESC: "ECHAP", SPACE: "ESPACE", ESCAPE: "ECHAP" };
const NOMS_PS = { A: "Croix", B: "Rond", X: "Carré", Y: "Triangle", LB: "L1", RB: "R1", LT: "L2", RT: "R2", LS: "L3", RS: "R3", MENU: "Options", VUE: "Créer" };
const normTouche = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[\s_-]+/g, "");
function iconeTouche(brut, manette) {
  let t = normTouche(brut), clavier = false;
  if (t.startsWith("TOUCHE")) { t = t.slice(6); clavier = true; }
  t = ALIAS_CLAVIER[t] || t;
  if (clavier || (CLAVIER.has(t) && !MANETTE.has(ALIAS_TOUCHES[t] || t))) return CLAVIER.has(t) ? ["clavier", t, brut.replace(/^touche\s*/i, "")] : null;
  t = ALIAS_TOUCHES[t] || t;
  if (!MANETTE.has(t)) return null;
  return [manette, t, manette === "playstation" ? NOMS_PS[t] || brut : brut];
}
function touchesDansTexte(html, manette = "xbox") {
  return html.replace(/\[([^\[\]]{1,40})\]/g, (tout, dedans) => {
    const icones = dedans.split("+").map((p) => iconeTouche(p.trim(), manette));
    if (icones.some((x) => !x)) return tout; // pas une touche connue : le texte reste tel quel
    return `<span class="combo">${icones.map(([dossier, t, nom]) => `<img class="touche-img" src="touches/${dossier}/${t}.png" alt="${nom}" title="${nom}">`).join(`<span class="plus">+</span>`)}</span>`;
  });
}

// Temps de chasse (du premier au dernier succès), en secondes : « en 3 h », « en 12 jours », « en 4 mois », « en 2 ans ».
function dureeChasse(sec) {
  if (sec == null || sec < 0) return null;
  const h = sec / 3600, j = h / 24;
  if (h < 1) return "en moins d'une heure";
  if (j < 2) return `en ${Math.round(h)} h`;
  if (j < 60) return `en ${Math.round(j)} jours`;
  if (j < 730) return `en ${Math.round(j / 30.44)} mois`;
  return `en ${Math.round(j / 365.25)} ans`;
}

// Touches d'origine des raccourcis ; "" = pas de touche tant que la personne n'en choisit pas une (pour ne pas en voler à ses jeux).
const TOUCHES_BASE = { details: "F6", overlay: "F9", reveler: "F10", rares: "F4", reduit: "", silence: "", revoir: "" };

// Battement des effets : toutes les 4 s, body.eclat pendant 2,6 s (voir theme.css). Rien si la fenêtre est cachée, si F6 n'est pas
// au premier plan, en animations réduites, ou s'il n'y a rien à animer : entre deux battements, l'app ne redessine plus rien.
const VIVANTS = ".badge-rang.reflet:not(.survol), .gemme.anime, .stats .gemme, .avatar-ami .pastille, .point:not(.off), .s-jeu .pastille, .brille";
let dernierGeste = Date.now(); // F6 laissée ouverte sans y toucher : après une minute, les effets s'arrêtent et la fenêtre ne redessine plus rien
if (typeof document !== "undefined") for (const ev of ["pointermove", "keydown", "wheel"]) document.addEventListener(ev, () => { dernierGeste = Date.now(); }, { passive: true, capture: true });
function battement(toujours = false) {
  if (document.hidden || (!toujours && (!document.hasFocus() || Date.now() - dernierGeste > 60000)) || document.body.classList.contains("peu-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!document.querySelector(VIVANTS)) return;
  battement.n = (battement.n || 0) + 1; document.body.classList.toggle("eclat-long", battement.n % 2 === 1); // un battement sur deux : effets toutes les 8 s
  document.body.classList.add("eclat");
  clearTimeout(battement.fin); battement.fin = setTimeout(() => document.body.classList.remove("eclat"), 2600);
}
if (typeof window === "undefined" && typeof module === "object") module.exports = { dureeChasse, TOUCHES_BASE, rangPrecis }; // aussi pour main.js

// Erreurs de la fenêtre : transmises au moteur, qui les note et, si la personne est d'accord, les envoie (rapports.js).
(() => {
  if (typeof window === "undefined" || !window.pont) return;
  const ipc = window.pont, ou = /overlay/.test(location.pathname) ? "overlay" : "fenêtre F6";
  const dire = (e) => { if (e) ipc.send("erreur-fenetre", { name: e.name, message: e.message || String(e), stack: String(e.stack || "").slice(0, 6000), ou }); };
  window.addEventListener("error", (e) => { if (e.error || e.message) dire(e.error || { message: e.message }); }); // une image absente n'arrive pas ici
  window.addEventListener("unhandledrejection", (e) => dire(e.reason));
})();
