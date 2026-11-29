# Audit « Best-in-Class iOS App » de Requête (29 novembre 2026)

Demandé par Elisa le 29 novembre (9 h 30), avec le livre *A Best-in-Class iOS App* (Jordan Morgan, 5 tomes, 1 461 pages,
à jour d'iOS 18) : « Tu peux intégrer ça pour nos applications celle en prod et les futures… qu'est-ce qu'il nous manque ? »

**Méthode.** Les points clés des 85 chapitres (leurs « Three Key Takeaways » et leurs résumés), et de plus près les conseils des
chapitres qui touchent Requête (onboarding, achats et abonnements, site de l'app, notifications, sécurité, App Intents, widgets…),
comparés au
dépôt `elisabhty/requete-sql` au dernier envoi (v3160, 28 novembre). Le livre parle de Swift natif : chaque point est transposé à
Requête, une page web dans Capacitor avec une coque Swift (widgets, Live Activities, pont `RequeteWidget`). Les chapitres iPad
(pointeur, clavier, fenêtres multiples) et ceux sans rapport avec l'app (Cartes, PencilKit, Live Photos, VisionKit, AirPrint,
CloudKit, Handoff) sont laissés de côté : Requête est une app iPhone.

## En bref

- Requête est déjà au niveau du livre sur la plupart des points : widgets et Live Activities, VoiceOver jusque dans les vidéos,
  mouvement réduit, haptiques, abonnements (audit du 28 novembre), liens universels, export de la progression.
- Les vrais manques : **le texte plus grand** (aucune prise en charge, et le zoom est bloqué), **le poids de l'app** (220 Mo de
  voix off, les deux langues pour tout le monde), **l'abonnement dans Mon compte**, **la présence dans iOS** (Siri, Spotlight,
  bouton Action) et **le mode sombre**.
- Trois chemins : le **lot 1** part sans repasser par Apple (mise à jour à distance, site, App Store Connect) ; le **lot 2** attend
  la prochaine version envoyée à Apple (coque Swift) ; le **lot 3** regroupe les chantiers.

## Suivi

- 29 novembre, 10 h 41 (Elisa : « Corrige le 3 et la bannière du site ») : **point 3 fait** en v3161 (achat.js,
  `REQUETE_ACHAT.abonnement` ; index.html, `abonnementResume`), publié en essai, puis pour tous à 11 h 12 (Elisa : « Pour tout le
  monde ok ? ») ; **bannière App Store du point 10 faite** sur les
  pages du site, en français et en anglais (la page presse reste à faire). Tests : `tests/retours-1041-abonnement-compte.test.mjs`.

## Ce qui est déjà au niveau

| Le livre (chapitre, page) | Dans Requête |
|---|---|
| VoiceOver, « The Big Three » (p. 21–49) | 299 `aria-label`, 95 zones annoncées (`aria-live`, `role="status"`), 461 vrais `<button>` ; dans les vidéos, les légendes sont annoncées à VoiceOver (`lvCapSync`) ; focus du clavier tenu dans l'onboarding (`onboarding-focus.js`). |
| Préférences : mouvement réduit (p. 270) | 223 règles `prefers-reduced-motion`, mascotte fixe, ouverture en fondu. |
| Widgets (p. 1378) | 5 widgets (série, cheminée, requête de poche interactive, semaine, écran verrouillé) et 4 Live Activities (salle, flamme jusqu'à minuit ; leçon et onboarding, qui reviennent avec la prochaine version, celle qui ferme l'île 5 min après la sortie). |
| Actions rapides (p. 1338) | 3 actions sur l'icône, posées par la page (`RACCOURCIS`). |
| Haptiques, micro-animations, côté ludique (p. 551, 791, 802) | Haptiques de sélection et de résultat, ouverture animée, Requête la mascotte. |
| Restauration d'état (p. 736) | Retour sur l'écran où l'on était quand iOS a déchargé l'app (`restoreNav`). |
| Achats et abonnements (p. 688) | Prix de la boutique, date et montant du premier prélèvement sous le bouton d'essai, Restaurer, « Gérer mon abonnement » dans l'app, délai de grâce, paiement en attente expliqué. |
| Onboarding (p. 612) | Compte facultatif (« Defer Logging In »), « J'ai déjà un compte » après une réinstallation, mentions légales présentes. |
| Localisation (p. 774) | Français et anglais, `InfoPlist.strings` par langue, prix par pays. |
| Données (p. 968) | Export de la progression, import de fichiers (Excel, CSV, JSON, SQLite), vraie feuille de partage avec fichiers. |
| Recherche (p. 706) | Catalogue des notions (avec des exemples : « SELECT, jointure, dates… »), notes, requêtes de la console. |
| Vie privée (p. 1257) | Manifeste de confidentialité, statistiques anonymes désactivables dans Mon compte, suppression du compte. |
| Site de l'app (p. 999) | Balises Open Graph, fichier `apple-app-site-association` (les invitations s'ouvrent dans l'app). |

## Ce qui manque

Effort : petit = moins d'une heure ; moyen = une demi-journée ; gros = plusieurs jours.

### Lot 1 — sans repasser par Apple

**1. Texte plus grand (Dynamic Type)** — le plus important du lot.
- Le livre : l'une des API d'accessibilité les plus importantes d'iOS, critique à prendre en charge (p. 191).
- Aujourd'hui : rien ne lit la taille de texte choisie dans Réglages ; 2 027 tailles sont en px ; et dans l'app, la page bloque le
  zoom (`user-scalable=no`, index.html l. 6704). Une personne malvoyante n'a aucun moyen d'agrandir le texte.
- À faire : lire la taille système avec une sonde `font: -apple-system-body` (17 px à la taille par défaut), puis
  `document.body.style.webkitTextSizeAdjust = '…%'`, ce que fait le plugin officiel `@capacitor/text-zoom`. Les vidéos (scène
  1080 × 1920 mise à l'échelle) restent à part. Vérifier d'abord sur l'iPhone que la sonde suit bien le réglage ; sinon, le
  plugin `@capacitor/text-zoom` (natif) fait passer ce point au lot 2.
- Le vrai travail : repasser les écrans à 200 %, le seuil d'Apple pour afficher « Texte plus grand » sur la fiche App Store,
  iPhone SE compris, sans texte coupé.
- Effort : moyen à gros.

**2. Contraste augmenté**
- Le livre : adapter l'interface aux réglages d'accessibilité de la personne (p. 270, 344).
- Aujourd'hui : aucune règle `prefers-contrast`, que WebKit connaît pourtant.
- À faire : bordures et textes plus foncés sur les fonds lavande sous `@media (prefers-contrast: more)`.
- Effort : petit à moyen.

**3. Mon compte : l'abonnement en clair** — fait le 29 novembre (v3161).
- Le livre : montrer l'état de l'abonnement, sa date de renouvellement et l'offre en cours (« Show Timely Information », p. 702).
- Aujourd'hui : seulement « Gérer mon abonnement » (index.html l. 53928).
- À faire : lire `customerInfo` de RevenueCat (offre, essai ou non, `expirationDate`, `willRenew`) et l'écrire :
  « Annuel · essai gratuit jusqu’au 2 décembre » ou « Annuel · renouvellement le 28 novembre 2027 ». Le plugin est déjà dans l'app.
- Effort : petit.

**4. Rappel avant la fin de l'essai** — ta décision.
- Le livre : annoncer les trois temps de l'essai (aujourd'hui, rappel, prélèvement) et envoyer vraiment le rappel (« Set
  Expectations Upfront », p. 703) ; être honnête est, selon lui, une victoire facile.
- Aujourd'hui : la date et le montant du premier prélèvement sont écrits sous le bouton ; aucun rappel n'est envoyé.
- À faire : une notification locale 24 h avant le prélèvement, retirée si l'essai est arrêté. À peser : un peu moins d'essais
  convertis peut-être, mais moins de remboursements et de mauvaises notes.
- Effort : petit.

**5. Demander un remboursement depuis l'app** — ta décision.
- Le livre : les remboursements sont inévitables, les rendre simples compte (p. 701).
- À faire : `beginRefundRequestForActiveEntitlement()` de RevenueCat (iOS 15 et plus, déjà dans le plugin 14.1.0), derrière une
  ligne discrète sous « Gérer mon abonnement ».
- Effort : petit.

**6. Codes d'offre**
- Le livre : les proposer dans l'app (p. 702).
- À faire : « J'ai un code » ouvre `presentCodeRedemptionSheet()` (déjà dans le plugin) ; les codes se créent dans App Store
  Connect. Utile pour les vidéos TikTok et Reels, et pour des partenariats.
- Effort : petit.

**7. Raccourcis de l'icône : une action utile qui suit la personne**
- Le livre : des tâches à forte valeur, jusqu'à quatre, dont des actions dynamiques tenues à jour, au résultat prévisible avant de
  toucher (p. 1338, 1353–1354).
- Aujourd'hui : 3 actions fixes, dans la voix de l'app (adieu, motivation, avis).
- À faire : une 4ᵉ action, dynamique : « Reprendre : Les jointures » (la leçon en cours), reposée à chaque changement de leçon.
  Le pont `raccourcis` existe déjà.
- Effort : petit.

**8. Notifications : le bon niveau d'interruption**
- Le livre : choisir passive, active ou sensible au temps selon l'urgence, pour bien s'intégrer aux modes de concentration
  (p. 1234).
- Aujourd'hui : tout part au niveau par défaut. Le plugin 8.3.1 accepte pourtant `interruptionLevel` et `relevanceScore`.
- À faire : le rappel du jour en « active », ce qui peut attendre en « passive », « sensible au temps » seulement pour la flamme
  qui s'éteint à minuit, si tu le veux.
- Effort : petit.

**9. Annuler plutôt que confirmer**
- Le livre : préférer les retours « réversibles » ; pouvoir annuler devrait être un minimum (p. 515, 812).
- Aujourd'hui : des confirmations « Cette action est définitive » (projets, tables, imports).
- À faire : agir tout de suite et proposer « Annuler » quelques secondes ; garder la confirmation pour l'irréversible
  (suppression du compte).
- Effort : moyen.

**10. Site : la bannière App Store et le kit presse** — bannière faite le 29 novembre ; page presse à faire.
- Le livre : « Include a Smart Banner » (p. 1009) et une page presse pour les indépendants (p. 1002).
- Aujourd'hui : pas de balise `apple-itunes-app` sur requeteapp.com, pas de page presse.
- À faire : `<meta name="apple-itunes-app" content="app-id=6830361256">` sur toutes les pages, avec `app-argument` (le lien
  d'invitation) quand on arrive par une invitation ; une page presse (ce que fait l'app, fonctions, captures brutes sans cadre,
  vidéo, prix, date de sortie, pays, à propos).
- Effort : petit pour la bannière, moyen pour la page presse.

**11. App Store Connect : les étiquettes d'accessibilité**
- Pas dans le livre, sorti avant elles, mais c'est sa traduction sur la fiche App Store : les « Accessibility Nutrition Labels ».
  Sans réponse, la fiche indique que le développeur n'a encore rien déclaré.
- À faire : ne déclarer que ce qui passe les critères d'Apple. Aujourd'hui, probablement Réduire les animations ; VoiceOver et
  Sous-titres après un vrai passage de test ; « Texte plus grand » après le point 1. À vérifier : une bonne ou une mauvaise
  réponse se distingue-t-elle autrement que par la couleur, y compris avec Réduire les animations ?
- Effort : petit.

### Lot 2 — dans la prochaine version envoyée à Apple

La fermeture de l'île 5 minutes après la sortie (`ileServeur`) demande déjà une nouvelle version native : si elle n'est pas
encore partie chez Apple, ces points peuvent l'accompagner.

**12. Voix off à la demande** — le plus important du lot.
- Le livre : n'embarquer que ce qu'il faut pour démarrer, garder le téléchargement le plus léger possible, précharger les
  ressources critiques (On-Demand Resources, p. 641).
- Aujourd'hui : `scripts/build-www.mjs` embarque tout `assets/` : 220 Mo de voix off (2 798 MP3), dont 111 Mo d'anglais que les
  francophones téléchargent pour rien, et l'inverse. Au-delà de 200 Mo, l'iPhone demande par défaut une confirmation avant de
  télécharger en 4G ou 5G, au moment même où la personne arrive d'une vidéo TikTok.
- À faire : n'embarquer que les voix du premier module (ou aucune) ; télécharger celles d'une leçon à son ouverture et précharger
  la suivante, dans la langue de l'app ; l'autre langue vient si l'on en change. Garder sur l'appareil ce qui est déjà venu.
- Effort : moyen à gros.

**13. Les pages web s'ouvrent dans l'app**
- Le livre : `SFSafariViewController`, présenté en modal (p. 1275).
- Aujourd'hui : le pont `ouvrir` passe par `UIApplication.shared.open` (RequeteWidgetPlugin.swift l. 544) et les liens des
  conditions et de la confidentialité ont `target="_blank"` : on part dans Safari, y compris depuis le paywall.
- À faire : `SFSafariViewController` dans `ouvrir` pour les adresses http(s), ou `@capacitor/browser`.
- Effort : petit.

**14. Siri, Spotlight, bouton Action : les App Shortcuts**
- Le livre : App Intents est la façon moderne ; bâtir les parcours principaux en intents, partagés entre widgets, Raccourcis et
  l'app ; dix au plus, chacun autonome, faisable sans ouvrir l'app et simple (p. 1291–1307).
- Aujourd'hui : des intents seulement pour la requête de poche (`RepondrePoche`, `SuivantePoche`), aucun `AppShortcutsProvider`.
- À faire : « Reprendre ma leçon » (ouvre `requete://seance`), « Ma flamme » (répond sans ouvrir l'app : « 12 jours, séance
  faite »), « Une carte mémo », « Défi du jour ». Ils apparaissent alors dans Spotlight, Siri, l'app Raccourcis et le bouton
  Action.
- Effort : moyen.

**15. Les leçons dans la recherche Spotlight**
- Le livre : indexer son contenu avec Core Spotlight, avec une vignette, et tenir l'index à jour (p. 1325–1336).
- À faire : indexer les 73 leçons et les cartes mémo (titre, mots-clés comme « jointure » ou « GROUP BY ») ; un toucher ouvre la
  leçon.
- Effort : moyen.

**16. Widgets : Smart Stack, écran teinté, Centre de contrôle**
- Le livre : dire à iOS quand un widget est pertinent pour qu'il remonte dans la Smart Stack (p. 1402–1403) ; ne recharger que le
  widget concerné (p. 1399).
- Aujourd'hui : aucune pertinence déclarée ; `widgetAccentable` sur une partie seulement, et rien pour les images du chat quand
  l'écran d'accueil est teinté (`widgetAccentedRenderingMode`).
- À faire : pertinence haute le soir quand la séance du jour n'est pas faite ; rendu des images en mode teinté ; une commande
  « Leçon du jour » dans le Centre de contrôle (iOS 18).
- Effort : moyen.

**17. Réglages lus par la coque : transparence, gras, économie d'énergie**
- Le livre : suivre les réglages d'accessibilité (p. 344) et réagir au mode Économie d'énergie (p. 1140).
- Aujourd'hui : 74 `backdrop-filter` (verre dépoli) sans solution de repli ; WebKit ne connaît pas `prefers-reduced-transparency`,
  seule la coque peut lire ce réglage.
- À faire : la coque lit `UIAccessibility.isReduceTransparencyEnabled`, `isBoldTextEnabled` et
  `ProcessInfo.isLowPowerModeEnabled` et pose des classes sur `<html>` (comme `is-native`), tenues à jour ; la page passe alors à
  des fonds pleins, au gras, et allège l'ouverture et les vidéos.
- Effort : petit à moyen.

**18. « Réglages de Requête » depuis les Réglages d'iOS**
- Le livre : avec `providesAppNotificationSettings`, Réglages › Notifications › Requête propose un lien vers tes propres réglages
  de rappels (p. 1235).
- À faire : l'ajouter à la demande d'autorisation et ouvrir Mon compte › Rappels.
- Effort : petit.

**19. Le jeton de connexion dans le trousseau**
- Le livre : les données sensibles vont dans le trousseau (p. 1266).
- Aujourd'hui : le jeton d'accès et le jeton de renouvellement Supabase sont dans `localStorage` (connexion.js l. 86–91).
- À faire : garder le jeton de renouvellement dans le trousseau par le pont natif (lisible après le premier déverrouillage, sur
  cet appareil seulement).
- Effort : moyen.

### Lot 3 — chantiers

**20. Mode sombre**
- Le livre : des couleurs maison doivent s'adapter au mode sombre (p. 1102) ; partir de couleurs sémantiques (p. 530).
- Aujourd'hui : aucune règle `prefers-color-scheme` dans l'app ; le widget Semaine, lui, a déjà sa palette sombre.
- À faire : passer d'abord les couleurs en variables, puis une palette sombre. Ouvre aussi l'étiquette « Interface sombre ».
- Effort : gros.

**21. App Clip pour les invitations aux défis** — idée.
- Le livre : une « tranche » légère de l'app, ouverte depuis un lien ou un QR code (p. 1018).
- Ce que ça donnerait : un ami touche l'invitation et joue la salle sans installer Requête. Lourd avec Capacitor (taille limitée,
  coque à part).

## Les choix assumés où le livre dit autre chose

Rien à changer sans ton accord : c'est noté pour que la décision reste consciente.

- **Paywall obligatoire à la fin de l'onboarding.** Le livre conseille de montrer la valeur avant de vendre, au mieux avec un mode
  démo, ou un paywall après quelques actions (p. 693–698). Ton onboarding montre déjà la valeur (parcours prêt, avis, méthode).
  Si la conversion plafonne, c'est le premier levier à tester : la première leçon offerte avant le paywall.
- **Pas de « Passer » pour le pays et le pseudo.** Le livre veut toujours une sortie dans l'onboarding (p. 619). Ici, le pays et
  le pseudo servent aux défis et au classement : le choix se défend.
- **L'ouverture longue à chaque lancement** (environ 3,2 s avec le chat). Pour le livre, le lancement est la toute première
  impression et doit rester court (p. 627). Une option garde ton animation : un toucher la fait passer à la fin.
- **Les raccourcis de l'icône dans la voix de l'app.** Le livre veut des actions prévisibles (p. 1353) et encourage le côté
  ludique (p. 551) : les garder, et ajouter l'action utile du point 7.

## Petits réglages vus en passant

- Le champ du pseudo a `autocomplete="off"` ; `autocomplete="nickname"` laisse iOS proposer un pseudo déjà utilisé (p. 937).
- `NSPrivacyCollectedDataTypes` est vide dans le manifeste de confidentialité de l'app, alors que l'app envoie des statistiques
  anonymes et des données de compte à Supabase : l'aligner sur l'étiquette de confidentialité de la fiche App Store.
