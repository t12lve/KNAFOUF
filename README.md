# KNAFOUF

Jeu d'arcade vertical 3D dans le navigateur : guidez des hordes de Zemmings vers la géante à travers 10 secteurs.

## Jouer

https://t12lve.github.io/KNAFOUF/

## Développement

```powershell
npm install
npm run dev      # http://localhost:3000
npm run build    # build de production dans dist/
npx tsc --noEmit
npx tsx --test src/game/rules.test.ts
```

## Publication

Le build de production (base Vite `/KNAFOUF/`) est poussé sur la branche `gh-pages`, servie par GitHub Pages.
