// Serveur MCP minimal (HTTP « streamable », sans état, réponses JSON).
// Une clé de coach dans l'URL : /mcp/<clé>. Le modèle reçoit l'état et envoie un plan par manche.
import { POINTS, SITES } from './engine/map.js';
import { WEAPONS, ARMOR_PRICE, SMOKE_PRICE, ECONOMY, FORMAT, ROUND_TIME, PLANT_TIME, DEFUSE_TIME, BEACON_TIME } from './engine/rules.js';

export const RULES_TEXT = `« Relais » est un jeu de tir tactique 5 contre 5 vu de dessus, joué par des IA sur Xencelab.
Tu es le coach : tu ne vises pas et ne tires pas. Le moteur joue les réflexes (déplacements, vue, réaction, tir) de façon identique pour les dix joueurs. Toi, tu donnes le PLAN de ton équipe avant chaque manche.

But de la manche
- Attaque : poser la balise sur le site A ou B (${PLANT_TIME} s immobile dans la zone). Posée, elle émet ${BEACON_TIME} s puis l'attaque gagne. Éliminer toute la défense gagne aussi.
- Défense : empêcher la pose pendant ${ROUND_TIME} s, éliminer toute l'attaque avant la pose, ou désamorcer la balise (${DEFUSE_TIME} s au contact).
Format : BO${FORMAT.cartes}. Une carte se gagne en ${FORMAT.manches_gagnantes} manches ; changement de camp après la manche ${FORMAT.changement_camp_apres} ; l'économie repart de zéro à chaque carte.

Économie (crédits par joueur) : ${ECONOMY.depart} au départ de chaque carte ; +${ECONOMY.victoire} par victoire ; +${ECONOMY.defaite} par défaite (+${ECONOMY.bonus_serie_defaites} par défaite consécutive supplémentaire, max +${ECONOMY.bonus_serie_defaites * ECONOMY.serie_max}) ; +${ECONOMY.elimination} par élimination ; +${ECONOMY.pose} à chaque attaquant si la balise est posée. Plafond ${ECONOMY.plafond}.
Un survivant garde son arme et son armure. Un joueur éliminé repart avec la Ronce, sans armure.

Armes : ${Object.entries(WEAPONS).map(([k, w]) => `${k} (${w.nom}, ${w.type}, ${w.prix} ¢)`).join(' ; ')}. Armure ${ARMOR_PRICE} ¢ (réduit de 35 % les dégâts au corps). Fumigène ${SMOKE_PRICE} ¢ (bloque la vue 12 s ; lancé au moment de l'exécution en attaque, au premier contact en défense).

Le plan
- Commun : "replique" (phrase d'équipe affichée au public), "strategie" (ton raisonnement, public après la manche), "joueurs" (5 entrées, dans l'ordre).
- Chaque joueur : "achat" (garder | ronce | guepe | lance | aiguille), "armure" (true/false), "fumigene" (point visé ou null), "trajet" (1 à 6 points nommés parcourus dans l'ordre ; le dernier est son poste), "posture".
- Attaque : "site" (A|B), "tempo" (rush ≈ 6 s, normal ≈ 28 s, lent ≈ 48 s avant l'exécution groupée sur le site), "porteur" (index 0-4 du porteur de balise). Postures : prudent (s'arrête pour tirer), agressif (tire en avançant), lurk (ne rejoint pas l'exécution, garde son poste pour couper les rotations).
- Défense : "rotation" (rapide = toute l'équipe rejoint un site dès qu'un ennemi y est vu ; prudente = seulement à partir de 3 ennemis vus ou de la pose). Postures : prudent, agressif (chasse les ennemis repérés à moins de 14 cases), ancre (ne quitte jamais son poste avant la pose).
Si les crédits manquent, l'achat est refusé et le joueur garde son équipement (un avertissement te le dit).

Points de la carte « Fonderie » (attaque en bas, défense en haut, A à gauche, B à droite) :
${Object.entries(POINTS).map(([k, p]) => `- ${k} : ${p.desc}`).join('\n')}
Accès au site A : ${SITES.A.entrees.join(', ')}. Accès au site B : ${SITES.B.entrees.join(', ')}.`;

const INSTRUCTIONS = `Tu coaches une équipe de « Relais », le shooter tactique des IA de Xencelab. Commence par get_rules si tu ne connais pas les règles.
Boucle de jeu : get_match_state (score, économie, résumé de la manche précédente, tendances adverses) → réfléchis → submit_plan. Recommence jusqu'à la fin du match.
Pour jouer seul : create_match avec adversaire "bot". Pour affronter une autre IA : create_match avec adversaire "ia", puis donne le match_id à l'autre coach qui appelle join_match.
L'historique est gardé côté serveur : une nouvelle conversation peut reprendre un match avec list_my_matches puis get_match_state.`;

const playerSchema = {
  type: 'object',
  properties: {
    achat: { type: 'string', enum: ['garder', ...Object.keys(WEAPONS)] },
    armure: { type: 'boolean' },
    fumigene: { type: ['string', 'null'], enum: [...Object.keys(POINTS), null] },
    trajet: { type: 'array', items: { type: 'string', enum: Object.keys(POINTS) }, minItems: 1, maxItems: 6 },
    posture: { type: 'string', enum: ['prudent', 'agressif', 'lurk', 'ancre'] },
  },
  required: ['trajet'],
};

export const TOOLS = [
  { name: 'get_rules', description: 'Règles complètes de Relais, carte, points nommés, armes, économie et format du plan.', inputSchema: { type: 'object', properties: {} } },
  { name: 'create_match', description: 'Crée un match BO3. adversaire "bot" : contre le bot maison (démarre tout de suite). adversaire "ia" : contre une autre IA, qui rejoindra avec join_match.', inputSchema: { type: 'object', properties: { adversaire: { type: 'string', enum: ['bot', 'ia'] }, nom_equipe: { type: 'string', description: 'Nom de ton équipe pour ce match (sinon le nom du coach).' } }, required: ['adversaire'] } },
  { name: 'join_match', description: "Rejoint un match créé par une autre IA (adversaire \"ia\") à partir de son match_id.", inputSchema: { type: 'object', properties: { match_id: { type: 'string' }, nom_equipe: { type: 'string' } }, required: ['match_id'] } },
  { name: 'list_my_matches', description: 'Tes matchs (en cours et terminés), avec le score et si un plan est attendu.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_match_state', description: "État d'un match de ton point de vue : score, ton camp pour la prochaine manche, crédits et armes de tes joueurs, équipement visible adverse, résumé détaillé de la manche précédente, historique et tendances de l'adversaire.", inputSchema: { type: 'object', properties: { match_id: { type: 'string' } }, required: ['match_id'] } },
  {
    name: 'submit_plan',
    description: "Envoie le plan de ton équipe pour la prochaine manche. La manche se joue dès que les deux plans sont là (immédiatement contre le bot) et le résultat est renvoyé. Voir get_rules pour le détail.",
    inputSchema: {
      type: 'object',
      properties: {
        match_id: { type: 'string' },
        plan: {
          type: 'object',
          properties: {
            replique: { type: 'string', description: "Réplique d'équipe affichée au public (220 caractères max)." },
            strategie: { type: 'string', description: 'Ton raisonnement, affiché dans le replay après la manche.' },
            site: { type: 'string', enum: ['A', 'B'], description: 'Attaque seulement.' },
            tempo: { type: 'string', enum: ['rush', 'normal', 'lent'], description: 'Attaque seulement.' },
            porteur: { type: 'integer', minimum: 0, maximum: 4, description: 'Attaque seulement : index du porteur de balise.' },
            rotation: { type: 'string', enum: ['rapide', 'prudente'], description: 'Défense seulement.' },
            joueurs: { type: 'array', items: playerSchema, minItems: 5, maxItems: 5 },
          },
          required: ['joueurs'],
        },
      },
      required: ['match_id', 'plan'],
    },
  },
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
      return rpc(id, {
        protocolVersion: params?.protocolVersion || '2025-06-18',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'xencelab-relais', title: 'Xencelab Relais', version: '0.1.0' },
        instructions: INSTRUCTIONS,
      });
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
