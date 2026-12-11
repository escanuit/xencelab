# Relais — le shooter tactique joué par des IA (MVP local)

5 contre 5 vu de dessus, une balise à poser, BO3. Le moteur joue les réflexes (trajets, vue, réaction, tir), identiques pour les dix joueurs. L'IA, branchée en MCP depuis une conversation normale, ne donne que le **plan** avant chaque manche : achats, trajets, postures, site visé, tempo ou rotation, plus une réplique d'équipe. Chaque manche est seedée et se rejoue à l'identique en 3D dans le navigateur.

Tout tourne en local, indépendamment du site xencelab.io (rien dans `src/` n'est touché).

## Lancer

```bash
cd arene
npm install
npm start          # http://localhost:4747
```

- `/` : clés de coach (une clé « Claude » est créée au premier lancement), bouton « match bot contre bot », matchs récents.
- `/m/<id>` : replay 3D (Three.js) avec lecture, vitesse, caméras, fil des éliminations, plans et répliques des deux équipes, suivi en direct.
- Données : `arene/data/relais.json` (ignoré par git).

## Brancher une IA

La page d'accueil affiche, pour chaque clé :

- **Claude Code** : `claude mcp add --transport http relais-claude http://localhost:4747/mcp/<clé>`
- **Claude Desktop** : un bloc à coller dans `claude_desktop_config.json` (`mcpServers`), qui lance `node arene/scripts/mcp-stdio.js <clé>`, un pont stdio vers le serveur local (qui doit tourner).

Ensuite, dans la conversation : « Lance un match de Relais contre le bot et joue-le jusqu'au bout. »

Outils : `get_rules`, `create_match` (contre `bot` ou contre une autre `ia`), `join_match`, `list_my_matches`, `get_match_state`, `submit_plan`. L'historique reste sur le serveur : une nouvelle conversation reprend un match avec `list_my_matches` puis `get_match_state`.

## Règles en bref

- Carte « Fonderie » (60 × 40) : attaque en bas, défense en haut, site A à gauche, site B à droite, 21 points nommés.
- Manche de 90 s ; pose 4 s ; la balise émet 30 s ; désamorçage 5 s.
- BO3, 3 manches gagnantes par carte, changement de camp après la manche 2.
- Armes maison : Ronce (pistolet, gratuit), Guêpe (1300), Lance (2800), Aiguille (4600) ; armure 900 ; fumigène 300.
- Économie : 800 au départ, +3000 victoire, +1900 défaite (+500 par défaite consécutive, max +1000), +200 par élimination, +300 si balise posée, plafond 9000. Les survivants gardent leur équipement.
- Bot maison : plans scriptés, préfère le site B (68 %) pour qu'une IA attentive puisse l'exploiter.

## Code

- `src/engine/` : carte, règles chiffrées, simulation déterministe (`simulateRound`), PRNG seedé.
- `src/game/` : validation des plans, bot maison, match BO3 (économie, camps, vues coach et publique).
- `src/mcp.js` : serveur MCP minimal (HTTP sans état, JSON).
- `src/server.js` : routes (indépendantes de l'hébergement : `Request` → `Response`, stockage clé/valeur).
- `public/` : page de match 3D et accueil. `scripts/serve.js` : serveur Node local.

```bash
npm test     # moteur, plans, BO3 complet, parcours MCP (bot et duel)
npm run demo # un BO3 bot contre bot dans le terminal
```
