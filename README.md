# Quiz de soirée

Un quiz où les invités jouent sur leur GSM et où tout s'affiche sur la TV.

- `tv.html` : à ouvrir sur l'ordinateur relié à la TV. Cette page fait tourner la partie et garde les données dans son navigateur.
- `index.html` : la page des invités, ouverte par le QR code.
- `antoine.html` et `prepa.html` : la télécommande et la préparation.

Après une modification dans `src`, lancer `npm install` puis `npm run build`.

Le jeu utilise three.js et PeerJS (licence MIT), et les polices Shrikhand et Bricolage Grotesque (licence OFL). Si la 3D est trop lourde pour l'ordinateur, ouvrir `tv.html?3d=0`.
