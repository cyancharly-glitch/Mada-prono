# Revue de sécurité

## Périmètre

Audit de `worker.js` portant sur le flux d’envoi et d’enregistrement des photos.

| # | Sévérité | Fichier | Lignes initiales | Vulnérabilité | Confiance |
|---|---|---|---|---|---|
| 1 | 🟡 MEDIUM | `worker.js` | 2840, 5119-5122 | Upload Cloudinary non signé contournant la vérification d’admin | 8/10 |

### Constat

Le navigateur envoyait directement les images à Cloudinary avec un preset public/non signé. La vérification propriétaire du Worker protégeait seulement l’enregistrement de l’URL, pas l’upload lui-même. Si le preset permet les uploads non signés, un tiers pouvait envoyer des fichiers directement au compte Cloudinary et consommer son stockage ou son quota.

### Correction

Le navigateur envoie désormais le fichier au Worker. Après vérification du propriétaire, le Worker valide le type et la taille, signe la requête avec les identifiants Cloudinary stockés côté serveur, puis enregistre l’URL renvoyée. Le preset n’est plus transmis au navigateur.

### Action de configuration requise

Configurer `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` et le secret `CLOUDINARY_API_SECRET` dans Cloudflare. Désactiver ou supprimer tout preset Cloudinary autorisant les uploads non signés ; le Worker ne peut pas désactiver un preset dans le compte Cloudinary.
