// Couleurs dominantes d'un jeu, tirées de son logo officiel (ou de son image d'en-tête si le logo est blanc ou gris).
// palette() est pure et testée : `node couleurs.js`. L'image est décodée dans main.js avec nativeImage d'Electron.

function versHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function versHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}

const ecart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
// Rend une couleur assez vive et claire pour ressortir sur le fond sombre de l'overlay.
const vive = (s) => versHex(s.h, Math.max(s.s, 0.78), Math.min(Math.max(s.l, 0.55), 0.66));

// px : pixels BGRA (format de nativeImage.toBitmap()). Renvoie { a, b } (deux couleurs hex) ou null si l'image n'a pas assez de couleur.
// accepteSobre : pour une image presque sans couleur (lavis d'encre, noir et blanc), renvoie une palette argent + teinte discrète
// au lieu de null, pour que l'overlay reste dans l'ambiance du jeu.
function palette(px, accepteSobre = false) {
  const seaux = Array.from({ length: 24 }, () => ({ poids: 0, h: 0, s: 0, l: 0 }));
  let opaques = 0, colores = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 160) continue; // transparent (contour du logo)
    opaques++;
    const [h, s, l] = versHsl(px[i + 2], px[i + 1], px[i]);
    if (s < 0.35 || l < 0.2 || l > 0.85) continue; // gris, noir, blanc : pas une couleur de marque
    colores++;
    const p = s * (1 - Math.abs(l - 0.55));
    const k = seaux[Math.floor(h / 15) % 24];
    k.poids += p; k.h += h * p; k.s += s * p; k.l += l * p;
  }
  if (!opaques) return null;
  if (colores / opaques < 0.04) return accepteSobre ? paletteSobre(px) : null;
  const tries = seaux.filter((k) => k.poids).map((k) => ({ poids: k.poids, h: k.h / k.poids, s: k.s / k.poids, l: k.l / k.poids }))
    .sort((x, y) => y.poids - x.poids);
  const a = tries[0];
  // Seconde couleur : une autre teinte bien présente, sinon une teinte voisine (doré -> orangé, bleu -> cyan).
  const b = tries.find((k) => ecart(k.h, a.h) >= 45 && k.poids >= a.poids * 0.15) || { ...a, h: (a.h + 335) % 360 };
  return { a: vive(a), b: vive(b) };
}

// Teinte dominante parmi les pixels à peine colorés ; argent neutre s'il n'y en a pas.
function paletteSobre(px) {
  let x = 0, y = 0, n = 0, total = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 160) continue;
    total++;
    const [h, s, l] = versHsl(px[i + 2], px[i + 1], px[i]);
    if (s < 0.12 || l < 0.15 || l > 0.9) continue;
    x += Math.cos((h * Math.PI) / 180) * s; y += Math.sin((h * Math.PI) / 180) * s; n++;
  }
  if (!total || n / total < 0.02) return { a: "#ecebe8", b: "#9a9896", sobre: true };
  const h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return { a: versHex(h, 0.2, 0.88), b: versHex(h, 0.6, 0.56), sobre: true };
}

// Flou doux et couleurs un peu plus vives, calculés une fois sur une petite image (BGRA) : le fond d'ambiance de F6.
// En CSS, le même flou serait recalculé sur toute la fenêtre à chaque image affichée.
function flouter(px, l, h, rayon = 4, vif = 1.4) {
  let a = Float32Array.from(px), b = new Float32Array(a.length);
  const passe = (n, m, pas, saut) => { for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) { let t = 0;
    for (let d = -rayon; d <= rayon; d++) t += a[i * saut + Math.max(0, Math.min(n - 1, k + d)) * pas + c]; b[i * saut + k * pas + c] = t / (2 * rayon + 1); } [a, b] = [b, a]; };
  for (let k = 0; k < 2; k++) { passe(l, h, 4, l * 4); passe(h, l, l * 4, 4); } // deux passes : presque un flou gaussien
  const r = Buffer.alloc(px.length);
  for (let i = 0; i < r.length; i += 4) { const g = a[i] * .072 + a[i + 1] * .715 + a[i + 2] * .213;
    for (let c = 0; c < 3; c++) r[i + c] = Math.max(0, Math.min(255, g + (a[i + c] - g) * vif)); r[i + 3] = 255; }
  return r;
}

module.exports = { palette, flouter };

if (require.main === module) {
  const assert = require("assert");
  const pixels = (liste) => Buffer.from(liste.flatMap(([r, g, b, a = 255, n = 1]) => Array(n).fill([b, g, r, a]).flat()));
  // Logo rouge et bleu sur fond transparent : rouge dominant, bleu en second.
  const p1 = palette(pixels([[220, 30, 40, 255, 60], [30, 90, 230, 255, 25], [0, 0, 0, 0, 200]]));
  assert.ok(p1 && p1.a.startsWith("#") && p1.b.startsWith("#"));
  assert.ok(ecart(versHsl(...[1, 3, 5].map((i) => parseInt(p1.a.slice(i, i + 2), 16)))[0], 357) < 15, "rouge en premier");
  assert.ok(ecart(versHsl(...[1, 3, 5].map((i) => parseInt(p1.b.slice(i, i + 2), 16)))[0], 222) < 15, "bleu en second");
  // Logo tout blanc : pas de palette, on passera à l'image d'en-tête.
  assert.strictEqual(palette(pixels([[250, 250, 250, 255, 80], [0, 0, 0, 0, 100]])), null);
  // Même image en mode sobre : argent neutre.
  assert.deepStrictEqual(palette(pixels([[250, 250, 250, 255, 80]]), true), { a: "#ecebe8", b: "#9a9896", sobre: true });
  // Lavis d'encre gris avec un peu de brun-rouge : palette sobre teintée chaude.
  const encre = palette(pixels([[40, 40, 42, 255, 300], [200, 198, 195, 255, 200], [120, 100, 90, 255, 40]]), true);
  assert.ok(encre.sobre && ecart(versHsl(...[1, 3, 5].map((i) => parseInt(encre.b.slice(i, i + 2), 16)))[0], 19) < 20, "teinte chaude");
  // Flou : une image unie ne change pas ; un point s'étale sans changer la luminosité moyenne.
  assert.deepStrictEqual([...flouter(Buffer.from(Array(12 * 6).fill([90, 90, 90, 255]).flat()), 12, 6)].slice(0, 4), [90, 90, 90, 255]);
  const point = Buffer.alloc(21 * 21 * 4, 0); point.fill(255, (10 * 21 + 10) * 4, (10 * 21 + 10) * 4 + 4); const f = flouter(point, 21, 21, 2); assert.ok(f[(10 * 21 + 10) * 4] < 40 && f[(10 * 21 + 12) * 4] > 0);
  // Une seule couleur : la seconde est dérivée.
  const p3 = palette(pixels([[40, 200, 120, 255, 50]]));
  assert.notStrictEqual(p3.a, p3.b);
  console.log("✅ Tests OK", p1, p3);
}
