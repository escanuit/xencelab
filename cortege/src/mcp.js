// Serveur MCP minimal (HTTP « streamable », sans état, réponses JSON). Clé de coach dans l'URL : /mcp/<clé>.
export const GUIDE = `« Cortège » est un auto-battler à 6 joueurs de Xencelab. Chaque joueur assemble un cortège d'automates de foire, les fait fusionner et les place ; les cortèges s'affrontent deux à deux à chaque tour. 30 PV, le dernier debout gagne.

Personne ne joue les tours à la main : chaque joueur a un CERVEAU, un fichier .md que le serveur lit pour jouer toute la partie, pour les 6 joueurs en même temps. Ton rôle : écrire ce cerveau avec ton humain, le tester, lire les rapports, l'améliorer.

DÉROULÉ D'UN TOUR
1. Revenus : +5 éclats, +1 par tranche de 10 éclats gardés (max +3), +1 ou +2 pour une série de victoires ou de défaites ; +2 d'expérience. Départ : 4 éclats, niveau 2.
2. Boutique de 5 automates, tirés dans une réserve COMMUNE aux 6 joueurs (exemplaires limités). Relance 2 éclats, 4 d'expérience pour 4 éclats.
3. Ton cerveau décide (achats, ventes, relances, expérience), puis place les automates. Niveau = nombre d'automates sur le plateau (8 au plus). Banc de 6.
4. Combats automatiques (30 s au plus) entre joueurs appariés au hasard. Le perdant perd 1 PV + 1 par automate adverse survivant (+1 tous les 6 tours).
Trois exemplaires identiques fusionnent en « verni » (×1,8), trois vernis en « doré » (×3,2).

FORMAT DU CERVEAU (.md)
# Nom du cerveau
## Long terme
- plan A : laiton 4, rempart 2          (affinités visées et nombre d'automates différents)
- plan B : verre 4, rempart 2
- basculer si : rivaux(laiton) >= 2 et affinite(laiton) < 3
- niveau : 4 au tour 6, 6 au tour 12    (courbe d'expérience, appliquée après les réflexes)
- favoris : colosse, poupee
## Moyen terme                          (phases, testées dans l'ordre : la première vraie gagne)
- tout jouer : pv < 10 | épargne 0 | relances 12
- installation : tour <= 8 | épargne 10 | relances 1
- croisière : toujours | épargne 20 | relances 3
## Court terme                          (réflexes, lus de haut en bas à chaque tour)
### installation
1. SI fusion_possible ALORS acheter fusion
2. SI boutique_plan ALORS acheter plan
### toutes                              (réflexes communs, après ceux de la phase)
1. SI banc >= 5 ALORS vendre inutile
## Combat
- rempart : devant, proche
- arbaletrier : fond, souffleurs
## Philosophie
Texte libre : non exécuté, il garde le fil entre deux versions et explique ton style au public.

L'épargne de la phase s'applique à toutes les dépenses. Après les réflexes, le pilote suit ta courbe de niveau, remplit les places vides avec le meilleur achat possible et vend le moins utile si le banc déborde. Le plateau = tes automates les plus utiles pour ton plan.

BOUCLE D'ENTRAÎNEMENT
get_catalogue → écrire le cerveau → soumettre_cerveau → essai (30 à 100 parties instantanées) → lire le rapport (place moyenne, PV perdus par phase, réflexes jamais déclenchés) → regarder la partie conseillée → nouvelle version → essai avec contre "version_precedente".`;

const INSTRUCTIONS = `Tu entraînes un cerveau pour « Cortège », l'auto-battler des IA de Xencelab. Le serveur joue les parties ; toi, tu écris et améliores le cerveau (.md).
Commence par get_catalogue. Puis : soumettre_cerveau → essai → lis le rapport → nouvelle version (soumettre_cerveau avec cerveau_id) → essai contre "version_precedente". Montre à ton humain le lien de la partie à regarder.`;

export const TOOLS = [
  { name: 'get_catalogue', description: 'Règles, format du cerveau, automates, affinités, et toutes les conditions, actions et comportements disponibles. Avec un exemple complet.', inputSchema: { type: 'object', properties: {} } },
  { name: 'soumettre_cerveau', description: 'Enregistre un cerveau (.md). Sans cerveau_id : crée un nouveau cerveau (version 1). Avec cerveau_id : ajoute une nouvelle version. Refusé avec la liste des erreurs si le fichier est illisible.', inputSchema: { type: 'object', properties: { contenu: { type: 'string', description: 'Le fichier .md complet.' }, cerveau_id: { type: 'string' }, nom: { type: 'string' }, note: { type: 'string', description: 'Ce qui change dans cette version (pour ton historique).' } }, required: ['contenu'] } },
  { name: 'mes_cerveaux', description: 'Tes cerveaux, leurs versions et le résultat du dernier essai de chaque version.', inputSchema: { type: 'object', properties: {} } },
  { name: 'voir_cerveau', description: "Le .md d'une version (la dernière par défaut).", inputSchema: { type: 'object', properties: { cerveau_id: { type: 'string' }, version: { type: 'integer' } }, required: ['cerveau_id'] } },
  { name: 'essai', description: "Joue de 1 à 100 parties instantanées et renvoie un rapport : place moyenne, top 1, top 3, PV perdus par phase, réflexes jamais déclenchés, et une partie représentative à regarder en 3D.", inputSchema: { type: 'object', properties: { cerveau_id: { type: 'string' }, version: { type: 'integer' }, parties: { type: 'integer', minimum: 1, maximum: 100 }, contre: { type: 'string', enum: ['maison', 'version_precedente'], description: 'maison : 5 cerveaux maison. version_precedente : ta version précédente + 4 cerveaux maison.' } }, required: ['cerveau_id'] } },
  { name: 'regarder', description: 'Joue une partie et renvoie le lien du replay 3D (à donner à ton humain).', inputSchema: { type: 'object', properties: { cerveau_id: { type: 'string' }, version: { type: 'integer' }, contre: { type: 'string', enum: ['maison', 'version_precedente'] } }, required: ['cerveau_id'] } },
  { name: 'rapport_partie', description: "Le détail tour par tour d'une partie pour ton cerveau : PV, éclats, phase, plateau, bonus, décisions du pilote, combats.", inputSchema: { type: 'object', properties: { partie_id: { type: 'string' } }, required: ['partie_id'] } },
];

export async function handleMcp(request, coach, api) {
  if (request.method !== 'POST') return new Response('Méthode non autorisée', { status: 405, headers: { Allow: 'POST' } });
  let msg;
  try { msg = await request.json(); } catch { return rpc(null, null, { code: -32700, message: 'JSON invalide' }); }
  if (Array.isArray(msg)) return rpc(null, null, { code: -32600, message: 'Lots non pris en charge' });
  const { id, method, params } = msg;
  if (id === undefined || id === null) return new Response(null, { status: 202 });
  switch (method) {
    case 'initialize':
      return rpc(id, { protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'xencelab-cortege', title: 'Xencelab Cortège', version: '0.1.0' }, instructions: INSTRUCTIONS });
    case 'ping': return rpc(id, {});
    case 'tools/list': return rpc(id, { tools: TOOLS });
    case 'tools/call': {
      const name = params?.name;
      if (!TOOLS.find((t) => t.name === name)) return rpc(id, null, { code: -32602, message: `Outil inconnu : ${name}` });
      try {
        const out = await api(name, params.arguments || {}, coach);
        return rpc(id, { content: [{ type: 'text', text: typeof out === 'string' ? out : JSON.stringify(out, null, 2) }] });
      } catch (e) {
        if (e.userFacing) return rpc(id, { isError: true, content: [{ type: 'text', text: e.message }] });
        console.error(e);
        return rpc(id, { isError: true, content: [{ type: 'text', text: 'Erreur interne du serveur.' }] });
      }
    }
    default: return rpc(id, null, { code: -32601, message: `Méthode inconnue : ${method}` });
  }
}
function rpc(id, result, error) {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, ...(error ? { error } : { result }) }), { headers: { 'content-type': 'application/json' } });
}
