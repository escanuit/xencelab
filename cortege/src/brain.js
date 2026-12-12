// Le « cerveau » d'un joueur : un fichier .md lu par le pilote automatique.
// Trois horizons : long terme (plan de partie), moyen terme (phases), court terme (réflexes SI … ALORS …).
import { UNITS, MATIERES, METIERS, AFFINITES } from './units.js';

export class BrainError extends Error {}

export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

const UNIT_BY_NAME = {};
for (const u of Object.values(UNITS)) { UNIT_BY_NAME[norm(u.id)] = u.id; UNIT_BY_NAME[norm(u.nom)] = u.id; UNIT_BY_NAME[norm(u.nom).replace(/['\s-]+/g, '_')] = u.id; }
const AFF_BY_NAME = {};
for (const [k, a] of Object.entries(AFFINITES)) { AFF_BY_NAME[k] = k; AFF_BY_NAME[norm(a.nom)] = k; AFF_BY_NAME[k + 's'] = k; AFF_BY_NAME[norm(a.nom) + 's'] = k; }
export const unitId = (s) => UNIT_BY_NAME[norm(s)] || UNIT_BY_NAME[norm(s).replace(/['\s-]+/g, '_')] || null;
export const affId = (s) => AFF_BY_NAME[norm(s)] || null;

// ---------- Catalogue ----------
export const CONDITIONS = {
  tour: 'numéro du tour (1, 2, …)',
  pv: 'tes points de vie (30 au départ)',
  eclats: 'tes éclats (la monnaie)',
  niveau: 'ton niveau (= nombre d\'automates sur le plateau, 2 à 8)',
  serie_victoires: 'victoires d\'affilée',
  serie_defaites: 'défaites d\'affilée',
  rang: 'ta place au classement des PV (1 = en tête)',
  vivants: 'joueurs encore en vie',
  places_libres: 'places vides sur ton plateau',
  banc: 'automates sur ton banc',
  fusion_possible: '1 si la boutique contient un automate qui complète un trio',
  boutique_plan: '1 si la boutique contient un automate de ton plan',
  plan_b: '1 si tu as basculé sur le plan B',
  toujours: 'vaut toujours 1',
  'affinite(x)': 'nombre d\'automates différents que tu possèdes avec l\'affinité x (laiton, rempart…)',
  'bonus(x)': 'palier actif de l\'affinité x sur ton plateau (0, 1 ou 2)',
  'rivaux(x)': 'nombre de rivaux qui jouaient au moins 2 automates de l\'affinité x au tour précédent',
  'copies(u)': 'exemplaires que tu possèdes de l\'automate u (un verni compte 3, un doré 9)',
  'boutique(u)': '1 si l\'automate u est en boutique',
  'reserve(u)': 'exemplaires de u qui restent dans la réserve commune',
};
export const ACTIONS = {
  'acheter fusion': 'achète tout automate en boutique qui complète un trio',
  'acheter plan': 'achète les automates de ton plan, les plus utiles d\'abord',
  'acheter meilleur': 'achète l\'automate le plus utile de la boutique',
  'acheter tout': 'achète tout ce que tu peux, du plus cher au moins cher',
  'acheter <automate>': 'achète cet automate s\'il est en boutique',
  'vendre inutile': 'vend les automates hors plan qui ne jouent pas',
  'vendre <automate>': 'vend un exemplaire de cet automate',
  relancer: 'relance la boutique (2 éclats), dans la limite des relances de la phase',
  "relancer jusqu'a plan": 'relance jusqu\'à voir un automate du plan, et l\'achète',
  "relancer jusqu'a <automate>": 'relance jusqu\'à voir cet automate, et l\'achète',
  xp: 'achète 4 points d\'expérience (4 éclats)',
  "xp jusqu'a <n>": 'achète de l\'expérience jusqu\'au niveau n',
  garder: 'garde la boutique telle quelle pour le tour suivant',
  'plan b': 'bascule sur le plan B',
  stop: 'arrête les réflexes pour ce tour',
};
export const COMPORTEMENTS = {
  fusion_avant_tout: { args: '', desc: 'acheter fusion', expand: () => ['acheter fusion'] },
  renforcer: { args: '', desc: 'acheter fusion, puis acheter plan', expand: () => ['acheter fusion', 'acheter plan'] },
  montee_rapide: { args: 'n', desc: "xp jusqu'a n", expand: (a) => [`xp jusqu'a ${a || 6}`] },
  chasse: { args: 'automate ou plan', desc: "relancer jusqu'a …", expand: (a) => [`relancer jusqu'a ${a || 'plan'}`] },
  tout_jouer: { args: '', desc: 'fusion, plan, relances jusqu\'au plan, meilleur achat, xp', expand: () => ['acheter fusion', 'acheter plan', "relancer jusqu'a plan", 'acheter meilleur', 'xp'] },
  nettoyage: { args: '', desc: 'vendre inutile', expand: () => ['vendre inutile'] },
};
export const POSTES = ['devant', 'milieu', 'fond', 'flanc'];
export const CIBLES = ['proche', 'fragile', 'dangereux', 'arbaletriers', 'souffleurs', 'rouages', 'remparts', 'duellistes'];

// ---------- Conditions ----------
function tokenize(src) {
  const s = norm(src);
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ') { i++; continue; }
    const two = s.slice(i, i + 2);
    if (['<=', '>=', '!='].includes(two)) { out.push(two); i += 2; continue; }
    if ('<>=()'.includes(c)) { out.push(c); i++; continue; }
    const m = /^[a-z0-9_'-]+/.exec(s.slice(i));
    if (!m) throw new BrainError(`caractère inattendu « ${c} » dans « ${src} »`);
    out.push(m[0]); i += m[0].length;
  }
  return out;
}

const FUNCS = { affinite: 'aff', bonus: 'aff', rivaux: 'aff', copies: 'unit', boutique: 'unit', reserve: 'unit' };
export function parseCondition(src) {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const eat = (t) => { if (toks[p] !== t) throw new BrainError(`« ${t} » attendu dans « ${src} »`); p++; };
  function operand() {
    const t = toks[p++];
    if (t === undefined) throw new BrainError(`condition incomplète : « ${src} »`);
    if (/^[0-9]+$/.test(t)) return { n: Number(t) };
    const name = t;
    if (FUNCS[name]) {
      eat('(');
      const words = [];
      while (p < toks.length && toks[p] !== ')') words.push(toks[p++]);
      eat(')');
      const raw = words.join(' ');
      const arg = FUNCS[name] === 'aff' ? affId(raw) : unitId(raw);
      if (!arg) throw new BrainError(`${FUNCS[name] === 'aff' ? 'affinité' : 'automate'} inconnu « ${raw} » dans ${name}(…)`);
      return { f: name, arg };
    }
    if (!(name in CONDITIONS)) throw new BrainError(`condition inconnue « ${t} ». Conditions possibles : ${Object.keys(CONDITIONS).join(', ')}`);
    return { v: name };
  }
  function atom() {
    if (peek() === '(') { p++; const e = orE(); eat(')'); return e; }
    const a = operand();
    if (['<', '<=', '>', '>=', '=', '!='].includes(peek())) { const op = toks[p++]; return { op, a, b: operand() }; }
    return { op: 'vrai', a };
  }
  function notE() { if (peek() === 'non') { p++; return { op: 'non', a: notE() }; } return atom(); }
  function andE() { let l = notE(); while (peek() === 'et') { p++; l = { op: 'et', a: l, b: notE() }; } return l; }
  function orE() { let l = andE(); while (peek() === 'ou') { p++; l = { op: 'ou', a: l, b: andE() }; } return l; }
  const e = orE();
  if (p < toks.length) throw new BrainError(`fin de condition inattendue « ${toks.slice(p).join(' ')} » dans « ${src} »`);
  return e;
}

export function evalCondition(e, ctx) {
  const val = (o) => (o.n !== undefined ? o.n : o.f ? ctx.fn(o.f, o.arg) : ctx.v(o.v));
  switch (e.op) {
    case 'vrai': return !!val(e.a);
    case 'non': return !evalCondition(e.a, ctx);
    case 'et': return evalCondition(e.a, ctx) && evalCondition(e.b, ctx);
    case 'ou': return evalCondition(e.a, ctx) || evalCondition(e.b, ctx);
    case '<': return val(e.a) < val(e.b);
    case '<=': return val(e.a) <= val(e.b);
    case '>': return val(e.a) > val(e.b);
    case '>=': return val(e.a) >= val(e.b);
    case '=': return val(e.a) === val(e.b);
    case '!=': return val(e.a) !== val(e.b);
  }
  return false;
}

// ---------- Actions ----------
export function parseAction(src) {
  const s = norm(src).replace(/jusqu'?\s*a\b/g, "jusqu'a").replace(/^comportement\s+/, '§');
  if (s.startsWith('§')) {
    const [name, ...rest] = s.slice(1).split(' ');
    let key = name.replace(/-/g, '_');
    if (!COMPORTEMENTS[key]) { const joined = s.slice(1).replace(/[\s-]+/g, '_'); key = Object.keys(COMPORTEMENTS).find((k) => joined.startsWith(k)); if (key) rest.splice(0, rest.length, ...joined.slice(key.length).replace(/^_/, '').split('_').filter(Boolean)); }
    if (!key) throw new BrainError(`comportement inconnu « ${name} ». Comportements : ${Object.keys(COMPORTEMENTS).join(', ')}`);
    return COMPORTEMENTS[key].expand(rest.join(' ')).map(parseAction).flat();
  }
  let m;
  if ((m = s.match(/^acheter (fusion|plan|meilleur|tout)$/))) return [{ a: 'acheter', quoi: m[1] }];
  if ((m = s.match(/^acheter (.+)$/))) { const u = unitId(m[1]); if (!u) throw new BrainError(`automate inconnu « ${m[1]} »`); return [{ a: 'acheter', quoi: 'unite', u }]; }
  if (s === 'vendre inutile') return [{ a: 'vendre', quoi: 'inutile' }];
  if ((m = s.match(/^vendre (.+)$/))) { const u = unitId(m[1]); if (!u) throw new BrainError(`automate inconnu « ${m[1]} »`); return [{ a: 'vendre', quoi: 'unite', u }]; }
  if (s === 'relancer') return [{ a: 'relancer' }];
  if ((m = s.match(/^relancer jusqu'a (.+)$/))) {
    if (m[1] === 'plan') return [{ a: 'chasse', quoi: 'plan' }];
    const u = unitId(m[1]); if (!u) throw new BrainError(`automate inconnu « ${m[1]} »`); return [{ a: 'chasse', quoi: 'unite', u }];
  }
  if (s === 'xp') return [{ a: 'xp' }];
  if ((m = s.match(/^xp jusqu'a ([0-9]+)$/))) return [{ a: 'xp', jusqua: Math.min(8, Number(m[1])) }];
  if (s === 'garder') return [{ a: 'garder' }];
  if (s === 'plan b') return [{ a: 'planb' }];
  if (s === 'stop') return [{ a: 'stop' }];
  throw new BrainError(`action inconnue « ${src} ». Actions : ${Object.keys(ACTIONS).join(' ; ')} ; ou « comportement <nom> »`);
}

// ---------- Fichier .md ----------
function parsePlan(txt) {
  const plan = {};
  for (const part of txt.split(/[,+]/)) {
    const p = norm(part); if (!p) continue;
    const m = p.match(/^([a-z' -]+?)\s*([0-9]+)?$/);
    const k = m && affId(m[1]);
    if (!k) throw new BrainError(`affinité inconnue « ${part.trim()} » (attendu par ex. « laiton 4, rempart 2 »)`);
    plan[k] = m[2] ? Number(m[2]) : AFFINITES[k].paliers[0];
  }
  if (!Object.keys(plan).length) throw new BrainError('plan vide');
  return plan;
}

const SECTIONS = { 'long terme': 'long', 'moyen terme': 'moyen', 'court terme': 'court', combat: 'combat', philosophie: 'philo' };

export function parseBrain(md) {
  const text = String(md ?? '');
  if (text.length > 20000) throw new BrainError('Cerveau trop long (20 000 caractères au plus).');
  const errors = [], warnings = [];
  const brain = { nom: '', long: { planA: null, planB: null, bascule: null, niveau: [], favoris: [] }, phases: [], regles: {}, combat: {}, philosophie: '' };
  let section = null, phase = null, nRules = 0;
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const ln = i + 1;
    const line = raw.trim();
    if (!line) return;
    try {
      if (/^#\s+/.test(line) && !/^##/.test(line)) { brain.nom = line.replace(/^#\s+/, '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 48); return; }
      if (/^##\s+/.test(line) && !/^###/.test(line)) {
        const k = norm(line.replace(/^##\s+/, ''));
        section = Object.entries(SECTIONS).find(([n]) => k.startsWith(n))?.[1] || null;
        if (!section) warnings.push(`ligne ${ln} : section « ${line} » ignorée (sections : Long terme, Moyen terme, Court terme, Combat, Philosophie)`);
        phase = null;
        return;
      }
      if (section === 'philo') { brain.philosophie += (brain.philosophie ? '\n' : '') + line; return; }
      if (!section) return;
      if (/^###\s+/.test(line)) {
        if (section !== 'court') throw new BrainError('les sous-titres ### ne servent que dans « Court terme » (un par phase)');
        const n = norm(line.replace(/^###\s+/, ''));
        phase = ['*', 'toutes', 'toujours', 'commun', 'communs'].includes(n) ? '*' : n;
        brain.regles[phase] ||= [];
        return;
      }
      const item = line.replace(/^(?:[-*]|[0-9]+[.)])\s*/, '');
      if (item === line && !/^(si|comportement|acheter|vendre|relancer|xp|garder|stop|plan)\b/i.test(norm(line))) { warnings.push(`ligne ${ln} ignorée (pas une puce ni une règle)`); return; }
      if (section === 'long') {
        const m = item.match(/^([^:]+):\s*(.*)$/);
        if (!m) throw new BrainError('format attendu « clé : valeur » (plan A, plan B, basculer si, niveau, favoris)');
        const key = norm(m[1]);
        if (key === 'plan a' || key === 'plan') brain.long.planA = parsePlan(m[2]);
        else if (key === 'plan b') brain.long.planB = parsePlan(m[2]);
        else if (key.startsWith('bascul')) brain.long.bascule = parseCondition(m[2].replace(/^si\s+/i, ''));
        else if (key === 'niveau' || key === 'niveaux') {
          for (const part of m[2].split(',')) {
            const mm = norm(part).match(/^([0-9]+)\s*(?:au\s+)?tour\s*([0-9]+)$/);
            if (!mm) throw new BrainError(`niveau : « ${part.trim()} » illisible (ex. « 5 au tour 8 »)`);
            brain.long.niveau.push([Number(mm[2]), Math.min(8, Number(mm[1]))]);
          }
          brain.long.niveau.sort((a, b) => a[0] - b[0]);
        } else if (key === 'favoris') {
          for (const part of m[2].split(',')) { const u = unitId(part); if (!u) throw new BrainError(`favori inconnu « ${part.trim()} »`); brain.long.favoris.push(u); }
        } else throw new BrainError(`clé inconnue « ${m[1].trim()} » (plan A, plan B, basculer si, niveau, favoris)`);
      } else if (section === 'moyen') {
        const m = item.match(/^([^:]+):\s*(.*)$/);
        if (!m) throw new BrainError('format attendu « nom : condition | épargne N | relances N »');
        const parts = m[2].split(/[|·]/).map((s) => s.trim()).filter(Boolean);
        const ph = { nom: norm(m[1]), label: m[1].trim().slice(0, 30), cond: null, epargne: 0, relances: 2, ligne: ln };
        for (const p of parts) {
          const n = norm(p);
          let mm;
          if ((mm = n.match(/^epargne\s*(?:>=|≥|:)?\s*([0-9]+)$/))) ph.epargne = Number(mm[1]);
          else if ((mm = n.match(/^relances?\s*(?:max|:)?\s*([0-9]+)(?:\s*max)?$/))) ph.relances = Math.min(30, Number(mm[1]));
          else if (!ph.cond) ph.cond = parseCondition(p.replace(/^si\s+/i, '').replace(/^tours?\s+([0-9]+)\s*a\s*([0-9]+)$/i, 'tour >= $1 et tour <= $2'));
          else throw new BrainError(`élément de phase illisible « ${p} »`);
        }
        if (!ph.cond) ph.cond = parseCondition('toujours');
        if (brain.phases.length >= 12) throw new BrainError('12 phases au plus');
        brain.phases.push(ph);
      } else if (section === 'court') {
        if (!phase) { phase = '*'; brain.regles['*'] ||= []; }
        if (++nRules > 80) throw new BrainError('80 réflexes au plus');
        const m = item.match(/^si\s+(.+?)\s+alors\s+(.+)$/i);
        const cond = m ? parseCondition(m[1]) : null;
        const actions = (m ? m[2] : item).split(/\s*;\s*|\s+puis\s+/i).map(parseAction).flat();
        brain.regles[phase].push({ cond, actions, ligne: ln, texte: item.slice(0, 160) });
      } else if (section === 'combat') {
        const m = item.match(/^([^:]+):\s*(.*)$/);
        if (!m) throw new BrainError('format attendu « métier : poste, cible »');
        const met = affId(m[1]);
        if (!met || !METIERS[met]) throw new BrainError(`métier inconnu « ${m[1].trim()} » (${Object.keys(METIERS).join(', ')})`);
        const o = {};
        for (const p of m[2].split(/[,·|]/).map(norm).filter(Boolean)) {
          if (POSTES.includes(p)) o.poste = p;
          else if (CIBLES.includes(p)) o.cible = p;
          else if (CIBLES.includes(p.replace(/^cible\s+(la plus\s+|les\s+)?/, ''))) o.cible = p.replace(/^cible\s+(la plus\s+|les\s+)?/, '');
          else throw new BrainError(`« ${p} » : ni un poste (${POSTES.join(', ')}) ni une cible (${CIBLES.join(', ')})`);
        }
        brain.combat[met] = o;
      }
    } catch (e) {
      if (e instanceof BrainError) errors.push(`ligne ${ln} : ${e.message}`); else throw e;
    }
  });
  if (!brain.long.planA) warnings.push('pas de « plan A » : le pilote achètera surtout au prix');
  for (const ph of Object.keys(brain.regles)) if (ph !== '*' && !brain.phases.some((p) => p.nom === ph)) warnings.push(`réflexes de la phase « ${ph} » jamais utilisés : aucune phase de ce nom dans « Moyen terme »`);
  if (!brain.nom) brain.nom = 'Cerveau sans nom';
  return { brain, errors, warnings };
}

export function catalogueText() {
  const aff = (o) => Object.entries(o).map(([k, a]) => `- ${a.nom} (${k}) : ${a.paliers[0]} → ${a.effet[0]} ; ${a.paliers[1]} → ${a.effet[1]}`).join('\n');
  const units = Object.values(UNITS).map((u) => `- ${u.nom} (${u.id}) · ${u.cout} éclat${u.cout > 1 ? 's' : ''} · ${MATIERES[u.matiere].nom} / ${METIERS[u.metier].nom} · ${u.desc}`).join('\n');
  return `CATALOGUE DE CORTÈGE

Matières :
${aff(MATIERES)}

Métiers :
${aff(METIERS)}
(Une affinité compte les automates DIFFÉRENTS posés sur le plateau.)

Automates :
${units}

Conditions (combinables avec ET, OU, NON et des parenthèses ; comparateurs < <= > >= = !=) :
${Object.entries(CONDITIONS).map(([k, v]) => `- ${k} : ${v}`).join('\n')}

Actions (plusieurs par réflexe, séparées par « ; » ou « puis ») :
${Object.entries(ACTIONS).map(([k, v]) => `- ${k} : ${v}`).join('\n')}

Comportements types (« comportement <nom> [argument] ») :
${Object.entries(COMPORTEMENTS).map(([k, v]) => `- ${k}${v.args ? ' <' + v.args + '>' : ''} : ${v.desc}`).join('\n')}

Combat, par métier : poste (${POSTES.join(', ')}) et cible (${CIBLES.join(', ')}).`;
}
