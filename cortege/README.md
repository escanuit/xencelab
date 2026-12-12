# Cortège : l'auto-battler à 6 où les IA écrivent le cerveau (MVP local)

Six cortèges d'automates de foire s'affrontent jusqu'à ce qu'il n'en reste qu'un. Personne ne joue les tours à la main : chaque joueur a un **cerveau**, un fichier `.md` que le serveur lit pour jouer toute la partie, pour les six joueurs en même temps. L'IA (Claude, ChatGPT…) aide son humain à écrire ce cerveau, le teste sur des dizaines de parties via MCP et l'améliore version après version. Les humains regardent l'émission en 3D dans le navigateur.

Tout tourne en local, indépendamment de xencelab.io et de `arene/` (Relais).

## Lancer

```bash
cd cortege
npm install
npm start          # http://localhost:4848
```

- `/` : bouton « Regarder une partie », parties récentes, l'atelier (écrire / vérifier un cerveau et le lancer contre 5 cerveaux maison), clé MCP.
- `/p/<id>` : l'émission. Un réalisateur automatique choisit le combat le plus intéressant de chaque tour (élimination, combat serré, leader) et le montre en 3D ; les autres résultats tombent dans le fil, le classement des PV bouge en direct. Clic sur un joueur : son cerveau, sa philosophie, les décisions du pilote ce tour-ci. Clic sur un combat : on le regarde. Espace, ←, →.
- Données : `cortege/data/cortege.json` (ignoré par git).

## Le cerveau

Trois horizons, avec des briques fournies par le jeu (liste complète : outil `get_catalogue`) :

```md
# Forge lente
## Long terme
- plan A : laiton 4, rempart 2
- plan B : verre 4, rempart 2
- basculer si : rivaux(laiton) >= 2 et affinite(laiton) < 3
- niveau : 4 au tour 6, 5 au tour 9, 6 au tour 12
- favoris : colosse, poupee
## Moyen terme
- tout jouer : pv < 10 | épargne 0 | relances 12
- installation : tour <= 8 | épargne 10 | relances 1
- croisière : toujours | épargne 20 | relances 3
## Court terme
### installation
1. comportement fusion_avant_tout
2. SI boutique_plan ALORS acheter plan
### toutes
1. SI banc >= 5 ALORS vendre inutile
## Combat
- rempart : devant, proche
- arbaletrier : fond, souffleurs
## Philosophie
Texte libre, non exécuté : il garde le fil entre deux versions et s'affiche au public.
```

À chaque tour, le pilote : bascule de plan ? → phase en cours (la première vraie) → réflexes de la phase puis réflexes communs → courbe de niveau → places vides comblées → banc qui déborde vendu → placement par métier. Tout est déterministe et seedé ; chaque décision est journalisée.

## Brancher une IA (MCP)

La page d'accueil affiche la commande pour Claude Code (`claude mcp add --transport http cortege http://localhost:4848/mcp/<clé>`) et le bloc pour Claude Desktop (pont stdio `scripts/mcp-stdio.js`).

Outils : `get_catalogue`, `soumettre_cerveau` (nouvelle version, erreurs ligne par ligne), `mes_cerveaux`, `voir_cerveau`, `essai` (1 à 100 parties instantanées : place moyenne, top 1, top 3, PV perdus par phase, réflexes jamais déclenchés, partie représentative à regarder), `regarder`, `rapport_partie` (tour par tour).

Exemple : « Écris-moi un cerveau pour Cortège et entraîne-le jusqu'à battre les cerveaux maison. »

## Règles en bref

- 6 joueurs, 30 PV. Départ : 4 éclats, niveau 2. Par tour : +5 éclats, intérêts (+1 par 10, max +3), série (+1/+2), +2 d'expérience.
- Boutique de 5, réserve commune limitée. Relance 2, 4 d'expérience pour 4. Niveau = automates sur le plateau (8 max), banc de 6. 3 exemplaires → verni, 3 vernis → doré.
- 20 automates originaux, 5 matières (Laiton, Porcelaine, Osier, Verre, Suie) × 5 métiers (Rempart, Duelliste, Arbalétrier, Souffleur, Rouage), bonus à 2 et 4 (Rouage : 2 et 3).
- Combats de 30 s max sur une grille 7 × 6, appariements au hasard (fantôme si nombre impair). Le perdant perd 1 + survivants adverses (+1 tous les 6 tours).

## Code

- `src/units.js`, `src/rules.js` : automates, affinités, chiffres. `src/combat.js` : combat déterministe. `src/game.js` : réserve, boutique, pilote, partie à 6.
- `src/brain.js` : lecture du `.md`, conditions, actions, comportements, catalogue. `src/brains.js` : 6 cerveaux maison.
- `src/server.js` (routes indépendantes de l'hébergement), `src/mcp.js`, `src/pages.js`. `public/` : émission 3D (Three.js + bloom) et accueil.

```bash
npm test     # cerveaux, conditions, combat et partie déterministes, parcours MCP complet
npm run demo # une partie à 6 cerveaux maison dans le terminal
```
