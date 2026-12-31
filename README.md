# Mada-prono
Worker.js

## Déploiement du Worker

Le dépôt contient `cles.js` comme module de configuration sans identifiants. Configure les clés comme secrets/variables Cloudflare (`APISPORTS_KEY`, `GEMINI_KEY`, `GROQ_KEY`, `CODE`, etc.) plutôt que d'ajouter des clés réelles à ce fichier.

## Compositions, marchés et cotes

Dans l’analyse manuelle, tu peux saisir les joueurs un par un, importer une liste ou saisir la formation de ton choix (par exemple `4-3-2-1`) pour générer 11 postes. L’exemple n’est pas prérempli; les nombres décrivent les joueurs de champ et le gardien est ajouté séparément. Complète ensuite les noms et notes; les postes restent modifiables. Les marchés modélisés avec cotes s’affichent dans le tableau complet et s’ajoutent individuellement au panier. Les marchés fournis par le bookmaker mais non modélisés restent visibles avec la meilleure cote trouvée et peuvent aussi être ajoutés individuellement; aucune probabilité n’est inventée pour eux.

Les cotes d’un match sont chargées ensemble et partagées depuis le cache; l’actualisation ne fait pas une requête par marché. La fréquence et la couverture dépendent du fournisseur et de ses quotas : certains matchs n’ont pas tous les marchés. Vérifie l’heure du relevé et la cote chez le bookmaker. Une probabilité élevée ou une cote faible ne garantit pas un gain; le moteur conserve son seuil de qualité et peut conclure « ne pas miser ».

## Configuration des photos

L’envoi des photos passe par le Worker et nécessite les variables Cloudflare `CLOUDINARY_CLOUD_NAME` et `CLOUDINARY_API_KEY`, ainsi que le secret `CLOUDINARY_API_SECRET`. Le secret Cloudinary ne doit jamais être exposé au navigateur. Le Worker accepte les formats JPEG, PNG, WebP, GIF, AVIF et HEIC jusqu’à 10 Mo. L’ancien `CLOUDINARY_UPLOAD_PRESET` n’est plus utilisé ; désactive ou supprime tout preset autorisant les uploads non signés dans Cloudinary.

## Utilisation et validation des pronostics

Pour une analyse simple, sélectionne un match et lance le remplissage automatique ; les statistiques avancées du formulaire sont facultatives et peuvent rester vides. Les pronostics du propriétaire sont suivis automatiquement avec les cotes et probabilités au moment de l’analyse. Un marché ne peut être présenté comme opportunité qu’après au moins 50 pronostics réglés pour ce marché et un ROI historique positif. Cela réduit le risque, sans garantir de gains.

Le résultat distingue les marchés ayant la probabilité estimée la plus élevée des « value bets » (écart favorable entre probabilité et cote), et affiche un graphique des buts attendus et des probabilités 1X2. Le comparatif par tranche de cote montre aussi une piste exploratoire, même si l’historique n’est pas validé; il ne change pas le verdict. Une vraie recommandation reste soumise à la qualité des données, aux seuils EV/écart et à au moins 50 résultats réglés avec un ROI historique positif. Les boutons d’analyse des cartes de match ouvrent aussi le Moteur Central pour éviter deux verdicts indépendants. Le bouton du panier propose au plus trois marchés avec une cote disponible, un par famille de marché ; vérifie les cotes et la liste « Avant de miser » avant toute mise.

La calibration qui modifierait les probabilités est suspendue jusqu’à ce qu’elle puisse préserver la cohérence de toute la grille des scores. L’historique reste consultable et son seuil de résultats réglés/ROI positif continue de filtrer les opportunités. Les issues exactes de règlement (gain entier/partiel, remboursement et perte partielle/entière) sont affichées pour les marchés concernés et servent au calcul EV/Kelly.

## Tests du moteur central

Lancer les tests avec `node --test tests/*.test.mjs`. Ils vérifient les séries récentes invalides, la suspension de la calibration, les règlements asiatiques partiels, EV/Kelly et la limite de taille du JSON d’analyse.

Les cotes sont lues depuis un cache partagé et indiquent l’heure du relevé. L’actualisation automatique évite de solliciter les fournisseurs à chaque affichage ; une analyse tente un rafraîchissement si le relevé a plus de cinq minutes, avec une limite de fréquence côté client et serveur. Utilise le bouton d’actualisation manuelle si nécessaire ; une cote ancienne ou un échec est signalé, et doit être vérifié avant de miser.
