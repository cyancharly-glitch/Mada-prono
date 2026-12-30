# Mada-prono
Worker.js

## Configuration des photos

L’envoi des photos passe par le Worker et nécessite les variables Cloudflare `CLOUDINARY_CLOUD_NAME` et `CLOUDINARY_API_KEY`, ainsi que le secret `CLOUDINARY_API_SECRET`. Le secret Cloudinary ne doit jamais être exposé au navigateur. Le Worker accepte les formats JPEG, PNG, WebP, GIF, AVIF et HEIC jusqu’à 10 Mo. L’ancien `CLOUDINARY_UPLOAD_PRESET` n’est plus utilisé ; désactive ou supprime tout preset autorisant les uploads non signés dans Cloudinary.
