# Reincarnated as a Lesser Slime God: website

Live at https://digitalrewired-flowstate.github.io/slimegod/ (GitHub Pages, branch `main`, no build step).

- `js/main.js`: finds the visitor's device and reads the newest `SlimeGod-{version}.apk` and `SlimeGod-PC-{version}.zip` or `.exe` from the slimegod-releases repository. The PC button appears by itself once a PC file is published.
- `js/planet.js`: the 3D planet. `js/wardrobe.js`: the hat card. `js/kit.js`: the shared models and materials.
- `assets/models.glb`: the game's own models, packed for the web.

Uses three.js (MIT), Lilita One and Nunito (SIL Open Font License).
