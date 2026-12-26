# PSSN Achievement Tracker

Tes succès Steam en direct pendant que tu joues, tes trophées et le classement entre amis.

## Installer

1. Télécharge `PSSN-Achievement-Tracker-Setup-x.y.z.exe` dans la [dernière version](https://github.com/arthurguillotpro-tech/pssn-achievement-tracker/releases/latest) (le fichier `.exe`).
2. Lance-le. L'installation prend quelques secondes et ne demande pas de droits administrateur.
3. Au premier lancement, l'assistant détecte ton compte Steam et t'aide à créer ta clé API Steam (gratuite, elle reste sur ton PC). Steam n'en donne qu'aux comptes qui ont déjà dépensé au moins 5 $, et peut demander Steam Guard sur mobile. Sans clé, le suivi en direct de tes jeux marche quand même.

Windows peut afficher « Windows a protégé votre ordinateur » : l'installateur n'est pas signé (un certificat coûte cher). Clique sur **Informations complémentaires** puis **Exécuter quand même**. Si ce bouton n'existe pas, c'est le « Contrôle intelligent des applications » de Windows 11 qui bloque les apps non signées : l'app ne peut pas s'installer sur ce PC pour l'instant.

Les mises à jour se téléchargent toutes seules ; un bouton « Redémarrer » apparaît quand une nouvelle version est prête.

## Ce que fait l'app

- **Overlay en jeu** (en haut à droite) : prochains succès, succès rares, ceux à ne pas rater, tes objectifs épinglés. Chaque déblocage s'affiche à la seconde, avec son trophée (bronze, argent, or, saphir, diamant) et ses points. Il s'efface quand tu quittes le jeu et revient avec toi.
- **Accueil** : ton jeu du moment en grand avec les succès à viser (ou ton dernier jeu, à relancer d'un clic), quoi reprendre, les jeux presque finis, ta série, ton rang, ta place du mois et ce que font tes amis.
- **Notifications sur mesure** : 6 styles, des ambiances toutes prêtes, un style par type de trophée et par jeu, tes propres sons, la place que tu veux à l'écran, et un code pour partager ton style. La cloche garde les 100 dernières et signale celles que tu as manquées.
- **F6** : la grande fenêtre (succès, bibliothèque, profil, amis, bilan, réglages). **F9** masque l'overlay, **F10** révèle les succès cachés, **F4** affiche les succès rares dans l'overlay (en jeu). Touches modifiables.
- **Amis** : classement (depuis toujours, ce mois-ci, 7 jours) avec podium, échelle des 12 rangs et de leurs paliers, palmarès des mois passés, activité du jour, profils, qui joue et qui a l'app ouverte. Quand un ami débloque un succès, son app te prévient en quelques secondes. Anti-triche (rafales de succès à la même seconde, vitesse impossible, signalement manuel).
- **Fiche 100 % et plan de chasse** : pour chaque jeu, le nombre de parties qu'il faut probablement (estimé d'après les textes des succès), une difficulté sur 10, le temps des membres qui l'ont fini, et l'ordre conseillé pour ce qu'il reste.
- **Jouer ensemble** : un objectif du groupe à remplir chaque semaine, « Bravo » pour féliciter un ami en un clic, et sur chaque succès, qui l'a déjà et qui le cherche aussi.
- **Mois et séries** : chaque mois, tout le monde repart de zéro ; un podium, un classement « Progression » où chacun est comparé à lui-même, un jeu du mois et tes semaines d'affilée. Tout est calculé à partir des dates de déblocage Steam, sans serveur.
- **Discord** : relie un salon (webhook) et l'app y publie, à ton nom, tes 100 %, tes DLC finis, tes trophées diamant et tes rangs.
- **Jeu de base et DLC** : quand Steam range les succès par contenu, chacun a sa progression et sa notification « terminé à 100 % ». La durée de ta chasse (du premier au dernier succès) s'affiche pour chaque jeu fini.
- **Téléphone et tablette** : un QR code à scanner (Réglages > Téléphone) et l'app s'ouvre dans le navigateur, sur le même Wi-Fi, sans rien installer. Tous tes succès, vidéos et guides, tes amis, ton rang et chaque trophée en direct. L'accès est protégé par un code secret.
- **Stream et tranquillité** : une fenêtre pour OBS (source Navigateur, fond transparent, seulement sur ton PC) et un mode Ne pas déranger dans le menu de l'icône près de l'horloge.
- **Rapports d'erreur** (si tu acceptes) : les bugs de l'app arrivent sur Sentry, hébergé en Europe. La clé, le pseudo, le SteamID, le lien Discord, le nom de session Windows et l'adresse IP sont retirés avant l'envoi (voir `app/rapports.js`). Réglages > À propos pour changer d'avis.
- **Bilan de l'année**, le tien et celui du groupe avec un titre par ami (partageables en image), vitrine des jeux à 100 %, succès ratables vérifiés dans des guides de trophées.

## Tes données

Ta clé API et tes données restent sur ton PC, dans `%APPDATA%\PSSN Achievement Tracker`. Ne partage jamais `config.json`.
Désinstaller l'app garde ce dossier : une réinstallation retrouve tout.

Présence sur l'app : pour que tes amis voient que tu as l'app ouverte et reçoivent tes succès à la seconde, l'app passe par un relais public gratuit (ntfy.sh). Elle n'y envoie que ton SteamID, sa version, le jeu en cours, les succès débloqués et tes bravos (à qui, pour quel succès). Ce relais est public : n'importe qui peut le lire. Ça se coupe dans l'assistant de départ ou dans **Réglages > Amis > Visible sur l'app**.

Discord : le lien du webhook reste dans `config.json` sur ton PC. Ne le poste pas dans un salon public : n'importe qui pourrait publier avec.

## Un souci ?

**Réglages > Notifications > Voir sur mon écran** vérifie que les notifications s'affichent bien chez toi.
**Réglages > À propos > Copier le rapport** prépare un rapport (sans ta clé API) à coller sur le Discord.

## Construire l'installateur (développement)

```
npm install
npm run installateur        # dist/PSSN-Achievement-Tracker-Setup-x.y.z.exe + latest.yml
```

Crédits : police Mona Sans (licence OFL), icônes Lucide (licence ISC), icônes des touches « Input Prompts » de Kenney (CC0).
Données de jeu fournies par l'API Web de Steam. Projet non affilié à Valve.
