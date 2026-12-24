// Page Amis Passione : classement, activité, choix des amis.
// Fenêtre F6 : les fichiers f6-*.js partagent la même portée, chargés dans l'ordre de details.html.
// ---------- Amis Passione ----------
function ilYa(ts) {
  const m = Math.round((Date.now() / 1000 - ts) / 60);
  return m < 60 ? `il y a ${Math.max(m, 1)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
}

function pageAmis() {
  const a = etat.amis;
  const entete = (actions) => `<div class="entete-page"><div><h1 class="large">Amis Passione</h1><p>Le classement et les succès rares de tes amis. Clique sur un joueur pour voir son profil. Leurs profils Steam doivent montrer les détails des jeux en public.</p></div><div class="boutons">${actions}</div></div>`;
  if (etat.amisListe) {
    if (etat.amisListe === "chargement") return entete("") + `<div class="vide">Chargement de ta liste d'amis Steam…</div>`;
    if (etat.amisListe.erreur) return entete(`<button class="bouton second" data-amis-fermer>Retour</button>`) +
      `<div class="vide"><strong>Liste d'amis inaccessible</strong>${esc(etat.amisListe.erreur)}. Mets ta liste d'amis en public dans la confidentialité de ton profil Steam.</div>`;
    return entete(`<button class="bouton second" data-amis-fermer>Annuler</button><button class="bouton" data-amis-enregistrer>Enregistrer (${etat.amisChoix.size})</button>`) + `
      <div class="choix-amis">${etat.amisListe.map((f) => `
        <button class="ami ${etat.amisChoix.has(f.steamid) ? "actif" : ""}" data-ami="${f.steamid}">
          <img src="${esc(f.avatar || "")}" alt=""><span><b>${esc(f.nom || f.steamid)}</b><small>${f.prive ? "Profil privé : ses scores resteront vides" : "Profil public"}</small></span>
          <span class="coche">${etat.amisChoix.has(f.steamid) ? icone("ok", 14) : ""}</span></button>`).join("")}</div>`;
  }
  const membres = a?.membres || [];
  const actions = `<button class="bouton second" data-amis-choisir>${icone("amis", 14)} Choisir mes amis</button>` +
    (membres.length ? (etat.amisProgres ? `<button class="bouton" disabled>${icone("actualiser", 14)} ${esc(etat.amisProgres.nom)} ${etat.amisProgres.ami}/${etat.amisProgres.sur} · ${etat.amisProgres.n}/${etat.amisProgres.total}</button>`
      : `<button class="bouton" data-amis-analyser>${icone("actualiser", 14)} Mettre à jour les scores</button>`) : "");
  if (!membres.length) return entete(actions) + `<div class="vide"><strong>Aucun ami pour l'instant</strong>Choisis les membres de Passione dans ta liste d'amis Steam pour lancer le classement.</div>`;
  const moi = a.moi || {};
  const joueurs = [
    { steamid: moi.steamid, moi: true, nom: a.profils[moi.steamid]?.nom || "Toi", avatar: a.profils[moi.steamid]?.avatar, points: moi.points || 0, rang: moi.rang?.nom, niveau: moi.rang?.niveau, finis: moi.finis, rares: moi.rares },
    ...membres.map((id) => ({ steamid: id, nom: a.profils[id]?.nom || id, avatar: a.profils[id]?.avatar, ...a.scores[id] })),
  ].sort((x, y) => (y.points || 0) - (x.points || 0));
  return entete(actions) + `
    <div class="colonnes">
      <div class="liste amis">
        <h3 class="section">${icone("trophee", 15)} Classement</h3>
        ${joueurs.map((j, i) => `<div class="joueur cliquable ${j.moi ? "moi" : ""}" data-profil="${j.steamid}" title="Voir le profil de ${esc(j.nom)}">
          <span class="place chiffres">${i + 1}</span><img src="${esc(j.avatar || "")}" alt="">
          <span class="qui"><b>${esc(j.nom)}${j.moi ? " (toi)" : ""}</b><small>${j.erreur ? esc(j.erreur === "CLE" ? "Profil privé : ses succès ne sont pas publics." : j.erreur) : j.points === undefined ? "Scores pas encore calculés" : `${j.niveau != null ? badgeRang(j.niveau, 18) : ""}${esc(j.rang || "")} · ${j.finis ?? 0} jeux à 100 % · ${j.rares ?? 0} trophées saphir ou diamant`}</small></span>
          <span class="pts chiffres">${j.points === undefined ? "–" : nombre(j.points)}<small>points</small></span></div>`).join("")}
      </div>
      <aside class="detail">
        <h3 class="section" style="margin-top:0">Activité de tes amis</h3>
        ${(etat.activite || a.fil || []).map((e) => { const palier = e.palier || palierDuPct(e.pct), p = PALIERS[palier], cache = spoil({ ...e, nom: e.succes });
          return `<div class="evenement cliquable ${cache ? "spoil" : ""}" style="--p:${p.couleur}" title="${cache ? "Succès caché : clique pour le voir (avec avertissement)" : esc(e.desc || "Voir ce succès")}"
            data-voir-succes="${esc(e.id || "")}" data-appid="${e.appid}" data-de="${e.steamid}" data-nom="${esc(e.succes || "")}">
          ${e.icone ? `<span class="icone-succes p-${palier}"><img src="${esc(e.icone)}" loading="lazy"></span>` : `<img src="${esc(e.avatar || "")}" alt="">`}
          <span><b class="lien-profil" data-profil="${e.steamid}" title="Voir le profil de ${esc(e.nom)}">${esc(e.nom)}</b> a eu <b style="color:${p.couleur}">${cache ? "un succès caché" : esc(e.succes || `un trophée ${p.article}`)}</b>
          <small>${esc(e.jeu)} · ${ilYa(e.quand)}</small></span></div>`; }).join("") ||
          `<p class="desc">${etat.activite ? "Aucun succès chez tes amis ces 14 derniers jours." : "Chargement de l'activité…"} Les nouveaux succès sont vérifiés toutes les 5 minutes ; les rares s'affichent aussi dans l'overlay.</p>`}
      </aside>
    </div>`;
}

// Pourquoi un jeu ne compte pas : affiché dans la Bibliothèque et les profils.
function raisonTriche(g) {
  const quand = g.rush ? new Date(g.rush.quand * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
  return {
    rush: `${g.rush?.n ?? "Presque tous ses"} succès sur ${g.faits} débloqués en moins de 5 minutes${quand ? `, le ${quand}` : ""}`,
    rafale: `${g.rush?.n} succès débloqués dans les mêmes 10 secondes${quand ? `, le ${quand}` : ""}, ce qu'on ne peut pas faire en jouant`,
    vitesse: `${g.faits} succès pour ${String(Math.round((g.minutes ?? g.heures * 60) / 6) / 10).replace(".", ",")} h de jeu : plus de 40 succès par heure`,
    manuel: "Signalé comme triché par toi",
  }[g.raison] || "Presque tous ses succès sont tombés en quelques minutes";
}

