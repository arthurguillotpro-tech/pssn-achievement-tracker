// Passione sur Discord : l'app publie tes grands moments sur un salon du serveur, par un « webhook ».
// Le webhook se crée dans Discord (Paramètres du salon > Intégrations > Webhooks) ; son adresse se colle dans
// Réglages > Discord. Elle reste dans config.json sur ton PC, jamais dans le dépôt GitHub.
// Chaque app ne publie que les moments de son joueur : pas de doublon.

const RE_WEBHOOK = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d{5,25}\/[\w-]{20,120}$/;
const valide = (url) => RE_WEBHOOK.test(String(url || "").trim());

// couleurs des paliers, comme dans l'app
const COULEURS = { diamant: 0xb9f2ff, saphir: 0x4f8dff, or: 0xf5c542, argent: 0xc8d0d8, bronze: 0xd08a4a, passione: 0xe2557a };
const PIED = { text: "PSSN Achievement Tracker" };
const ICONE_STEAM = "https://cdn.akamai.steamstatic.com/steam/apps";
const pct = (p) => `${String(Math.round(p * 10) / 10).replace(".", ",")} %`;

// Pseudo affiché par Discord : 1 à 80 caractères, et Discord refuse les noms qui contiennent « discord » ou « clyde ».
const nomWebhook = (nom) => { const n = String(nom || "").trim().slice(0, 80); return n && !/discord|clyde/i.test(n) ? n : null; };

module.exports = function creerDiscord({ url, noter = () => {}, aMonNom = () => true }) {
  const file = [];
  let enCours = false;
  // envoi un par un, avec une pause : Discord limite le nombre de messages par minute
  async function vider() {
    if (enCours) return;
    enCours = true;
    while (file.length) {
      const { corps, image, essai } = file.shift();
      const adresse = String(url() || "").trim();
      if (!valide(adresse)) break;
      try {
        let r;
        if (image) {
          const f = new FormData();
          f.append("payload_json", JSON.stringify(corps));
          f.append("files[0]", new Blob([image.donnees], { type: "image/png" }), image.nom);
          r = await fetch(adresse, { method: "POST", body: f, signal: AbortSignal.timeout(20000) });
        } else {
          r = await fetch(adresse, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(15000) });
        }
        if (r.status === 429 && essai < 3) { // trop vite : Discord dit combien attendre
          const attente = Number(r.headers.get("retry-after")) || 2;
          file.unshift({ corps, image, essai: essai + 1 });
          await new Promise((ok) => setTimeout(ok, Math.min(attente, 30) * 1000));
          continue;
        }
        if (!r.ok) noter(`Discord a refusé un message (${r.status})${r.status === 404 ? " : le webhook a été supprimé, recolle-en un dans les réglages" : ""}`);
      } catch (e) { noter(`Discord injoignable : ${e.message}`); }
      await new Promise((ok) => setTimeout(ok, 1200));
    }
    enCours = false;
  }
  const poster = (corps, image = null) => { if (!valide(url())) return false; file.push({ corps: { username: "PSSN Achievement Tracker", allowed_mentions: { parse: [] }, ...corps }, image, essai: 0 }); vider(); return true; };

  const auteur = (moi) => ({ name: moi.nom || "Un membre de Passione", ...(moi.avatar ? { icon_url: moi.avatar } : {}) });
  // le message est signé de ton pseudo et de ton avatar Steam (réglage « Messages à ton nom »)
  const signe = (moi) => { const n = aMonNom() && nomWebhook(moi?.nom); return n ? { username: n, ...(moi.avatar ? { avatar_url: moi.avatar } : {}) } : {}; };
  return {
    valide,
    poster,
    // un succès rare (diamant) : l'icône du succès en vignette
    diamant: (moi, jeu, s) => poster({ ...signe(moi), embeds: [{ author: auteur(moi), color: COULEURS.diamant, title: `💎 ${s.nom}`, description: `${s.desc ? `${s.desc}\n` : ""}Trophée diamant sur **${jeu.nom}** · ${pct(s.pct)} des joueurs`,
      ...(s.icon ? { thumbnail: { url: s.icon } } : {}), footer: PIED, timestamp: new Date().toISOString() }] }),
    // un jeu fini à 100 %
    cent: (moi, jeu, total, heures, chrono) => poster({ ...signe(moi), embeds: [{ author: auteur(moi), color: COULEURS.passione, title: `🏆 ${jeu.nom} terminé à 100 %`,
      description: `${total} succès sur ${total}${heures ? ` en ${heures} h de jeu` : ""}.${chrono ? `\nDu premier au dernier succès : ${chrono}.` : ""}`, image: { url: `${ICONE_STEAM}/${jeu.id}/header.jpg` }, footer: PIED, timestamp: new Date().toISOString() }] }),
    // jeu de base ou DLC terminé
    ensemble: (moi, jeu, e, chrono) => poster({ ...signe(moi), embeds: [{ author: auteur(moi), color: COULEURS.saphir, title: `✅ ${e.nom} terminé à 100 %`,
      description: `${e.total} succès sur ${e.total} dans **${jeu.nom}**.${chrono ? `\nDu premier au dernier succès : ${chrono}.` : ""}`, thumbnail: { url: `${ICONE_STEAM}/${jeu.id}/header.jpg` }, footer: PIED, timestamp: new Date().toISOString() }] }),
    rang: (moi, rang) => poster({ ...signe(moi), embeds: [{ author: auteur(moi), color: COULEURS.or, title: `⬆️ Nouveau rang : ${rang.nom}`,
      description: rang.nomSuivant ? `Prochain rang : ${rang.nomSuivant} à ${rang.suivant.toLocaleString("fr-FR")} points.` : "Le plus haut rang de Passione.", footer: PIED, timestamp: new Date().toISOString() }] }),
    bingo: (moi, lignes, plein, semaine) => poster({ ...signe(moi), embeds: [{ author: auteur(moi), color: COULEURS.passione, title: plein ? "🎉 Carton plein au Bingo Passione !" : `✅ ${lignes > 1 ? `${lignes} lignes` : "Une ligne"} au Bingo Passione`,
      description: `Semaine ${semaine.num}. Ouvre l'app (F6 > Amis > Bingo) pour voir ta carte.`, footer: PIED, timestamp: new Date().toISOString() }] }),
    // récap de fin de saison (posté par une seule app : celle qui a coché « Publier le récap de saison »)
    saison: (s) => poster({ embeds: [{ color: COULEURS.or, title: `🏁 Fin de la saison ${s.nom}`,
      description: s.podium.map((r, i) => `${["🥇", "🥈", "🥉"][i]} **${r.nom}** : ${r.points.toLocaleString("fr-FR")} points, ${r.succes} succès`).join("\n") || "Personne n'a joué ce mois-ci.",
      footer: PIED, timestamp: new Date().toISOString() }] }),
    // image préparée par l'app (carte du bilan)
    image: (moi, titre, donnees) => poster({ ...signe(moi), embeds: [{ author: auteur(moi), color: COULEURS.passione, title: titre, image: { url: "attachment://bilan.png" }, footer: PIED }] }, { nom: "bilan.png", donnees }),
    test: (moi) => poster({ content: `👋 ${moi.nom || "Quelqu'un"} vient de relier PSSN Achievement Tracker à ce salon.` }),
  };
};

if (require.main === module) {
  const assert = require("assert");
  const d = module.exports({ url: () => "" });
  assert.ok(d.valide("https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_ABC-123"));
  assert.ok(d.valide("https://canary.discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz"));
  assert.ok(!d.valide("https://evil.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz"));
  assert.ok(!d.valide("https://discord.com.evil.com/api/webhooks/1/abc"));
  assert.ok(!d.valide("http://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz"));
  assert.strictEqual(d.poster({ content: "x" }), false); // sans webhook : rien n'est envoyé
  assert.strictEqual(nomWebhook("wasmax"), "wasmax");
  assert.strictEqual(nomWebhook("Discord King"), null); // refusé par Discord : on garde le nom de l'app
  assert.strictEqual(nomWebhook("x".repeat(90)).length, 80);
  assert.strictEqual(nomWebhook("  "), null);
  console.log("discord.js : tests OK");
}
