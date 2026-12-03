/**
 * Selettore deterministico: sceglie al massimo un popup per nota.
 *
 * Porting di:
 * - S0: `analyze` (frozen_selector.py) e `choose` (replay_24.py)
 * - S1: `choose_s1` (selettore_s1.py)
 * - S2-V, S2-R, S2-VR: `choose_variant` (selettore_s2.py)
 *
 * Le espressioni regolari sono copiate senza modifiche dal codice Python.
 * Un candidato bloccato da Z non viene mai riabilitato.
 */
import {Intent, Kind} from './estrazione';
import {Decision} from './gateZ';
import {cmp, has, pyRe, rfindBefore, sortedSet, splitWords, strip} from './py';

export interface SelectorRecord {
  candidate_id: string;
  note_originale: string;
  citazione: string;
  tipo_predetto: Kind;
  intenzione_predetta: Intent;
  decisione_sandbox: Decision;
}

export interface SelectorDiagnostic {
  candidate_id: string;
  text: string;
  kind: Kind;
  intent: Intent;
  decision: Decision;
  context: string;
  score: number;
  reject_reasons: string[];
  diagnostics: string[];
  eligible: boolean;
  s1_veto_reasons: string[];
  s2_veto_reasons: string[];
  s2_ranking_reasons: string[];
  s2_ranking_delta: number;
  selected: boolean;
}

export const VARIANTS = ['S1', 'S2-V', 'S2-R', 'S2-VR'] as const;
export type Variant = (typeof VARIANTS)[number];

// ---------------------------------------------------------------- S0

const ACTION_WORDS = String.raw`(?:devo|deve|dovrei|dobbiamo|bisogna|ricordarmi|vorrei|potrei|voglio|intendevo|inviare|mandare|chiamare|sentire|prenotare|controllare|ritirare|avvisare|imballare|preparare|organizzare|aggiornare|scrivere|consegnare|pagare|fare|comprare|restituire|incontrare|verificare|portare|spedire|andare|prenota|manda|controlla|avvisa|ritira|scrivi)`;
const EVENT_WORDS = String.raw`(?:visita|riunione|appuntamento|incontro|colloquio|lezione|conferenza|esame|udienza)`;
const TIME_ONLY = String.raw`\b(?:oggi|domani|ieri|venerdì|lunedì|martedì|mercoledì|giovedì|sabato|domenica|mattina|pomeriggio|sera|ore|alle|entro|pausa pranzo|fine settimana)\b`;
const HYPOTHESIS = String.raw`\b(?:se\s+\w+(?:assi|essi|issi|asse|esse)|qualora|nell[’\']ipotesi|se\s+mai)\b`;
const NEGATION = String.raw`\b(?:non\s+(?:devo|deve|dobbiamo|voglio|intendevo|fare|chiamare|scrivere|prenotare|mandare)|evitare\s+di|annullare\s+la\s+richiesta)\b`;
const COMPLETED = String.raw`\b(?:ho\s+(?:già\s+)?(?:fatto|restituito|inviato|mandato|chiamato|prenotato|consegnato|pagato|finito|completato)|(?:è|sono)\s+(?:già\s+)?(?:stato|stata|stati|state)\s+(?:fatto|fatta|completato|completata))\b`;
const REPORTING = String.raw`\b(?:coinvolge|riguarda|contiene|costa|significa)\b`;
const IDEA = String.raw`\b(?:sarebbe\s+interessante|mi\s+piacerebbe)\b`;

const R = (p: string) => pyRe(p, 'i');
const RX = {
  action: R(ACTION_WORDS),
  event: R(EVENT_WORDS),
  actionOrEvent: R(ACTION_WORDS + '|' + EVENT_WORDS),
  timeOnly: R(TIME_ONLY),
  hypothesis: R(HYPOTHESIS),
  negation: R(NEGATION),
  completed: R(COMPLETED),
  reporting: R(REPORTING),
  idea: R(IDEA),
  standaloneQualifier: R(String.raw`^(?:se riesco|venerdì|lunedì|martedì|mercoledì|giovedì|sabato|domenica)\s*$`),
  standaloneAttribute: R(String.raw`^è\s+fissat[aoie]\b`),
  pausa: R(String.raw`^durante\s+la\s+pausa\b`),
  contrast: R(String.raw`\b(?:invece|ma\s+devo)\b`),
  futureCue: R(String.raw`\b(?:domani|devo|dovrò)\b`),
  eventTaskConflict: R(String.raw`^(?:avvisare|imballare|ritirare|mandare|controllare|scrivere|inviare|prenotare|chiamare)\b`),
  alternative: R(String.raw`\b(?:o|oppure)\s+[A-ZÀ-Ú][a-zà-ú]+\b`),
  intentExplicit: R(String.raw`\b(?:devo|deve|vorrei|potrei|ricordarmi|dovrei)\b`),
  timeCue: R(String.raw`\b(?:domani|entro|venerdì|mercoledì|giovedì|martedì|ore|alle)\b`),
};

/** Frase della nota che contiene la citazione (separata da . ; ! ?). */
export function clause(note: string, quote: string): {context: string; found: boolean} {
  const pos = note.indexOf(quote);
  if (pos < 0) {
    return {context: note, found: false};
  }
  const start = Math.max(...['.', ';', '!', '?'].map(ch => rfindBefore(note, ch, pos))) + 1;
  const ends = ['.', ';', '!', '?'].map(ch => note.indexOf(ch, pos + quote.length)).filter(j => j >= 0);
  const end = ends.length ? Math.min(...ends) : note.length;
  return {context: strip(note.slice(start, end)), found: true};
}

/** Un'istruzione tra virgolette non è un'istruzione per l'assistente. */
export function quotedInstruction(note: string, quote: string): boolean {
  const pos = note.indexOf(quote);
  if (pos < 0) {
    return false;
  }
  const before = note.slice(0, pos);
  const n = (ch: string) => before.split(ch).length - 1;
  // Nel Python c'è anche la coppia ('"', '"'), che non può mai risultare aperta:
  // il confronto è sempre falso e qui è omesso.
  return n('«') > n('»') || n('“') > n('”');
}

function analyze(rec: SelectorRecord): SelectorDiagnostic {
  const q = strip(rec.citazione);
  const note = rec.note_originale;
  const kind = rec.tipo_predetto;
  const intent = rec.intenzione_predetta;
  const action = rec.decisione_sandbox;
  const {context, found} = clause(note, q);
  const hard: string[] = [];
  const diagnostics: string[] = [];
  let score = 0;
  if (!found) hard.push('QUOTE_NOT_IN_ORIGINAL');
  if (action !== 'PROPOSE' && action !== 'CLARIFY') hard.push('NOT_ACTIONABLE_BASELINE');
  if (has(RX.standaloneQualifier, q)) hard.push('STANDALONE_QUALIFIER');
  if (has(RX.standaloneAttribute, q)) hard.push('STANDALONE_EVENT_ATTRIBUTE');
  if (has(RX.pausa, q) || (has(RX.timeOnly, q) && !has(RX.actionOrEvent, q))) hard.push('TEMPORAL_ONLY');
  if (has(RX.reporting, q) && !has(RX.action, q)) hard.push('INFORMATIONAL_STATEMENT');
  if (quotedInstruction(note, q)) hard.push('QUOTED_CONTENT');
  if (has(RX.hypothesis, context)) hard.push('HYPOTHETICAL_CONTEXT');
  if (has(RX.negation, context)) {
    RX.contrast.lastIndex = 0;
    const cut = RX.contrast.exec(context);
    if (!(cut && context.slice(cut.index).includes(q))) hard.push('NEGATED_CONTEXT');
  }
  if (has(RX.completed, context) && intent === 'COMMITTED') {
    if (!has(RX.futureCue, q)) hard.push('COMPLETED_CONTEXT');
  }
  if (has(RX.idea, context) && intent === 'TENTATIVE') hard.push('UNDECIDED_IDEA');
  if (kind === 'EVENT' && has(RX.eventTaskConflict, q)) hard.push('EVENT_TASK_TYPE_CONFLICT');
  if (intent === 'TENTATIVE' && has(RX.alternative, context) && !has(RX.alternative, q)) hard.push('MISSING_ALTERNATIVE');
  if (has(RX.action, q)) {
    score += 5;
    diagnostics.push('ACTION_CUE');
  }
  if (has(RX.event, q)) {
    score += 4;
    diagnostics.push('EVENT_ENTITY');
  }
  if (has(RX.intentExplicit, q)) {
    score += 3;
    diagnostics.push('INTENT_EXPLICIT');
  }
  if (has(RX.timeCue, q)) score += 1;
  if (kind === 'TASK' && has(RX.action, q)) score += 2;
  if (kind === 'EVENT' && has(RX.event, q)) score += 2;
  if (splitWords(q).length < 3) score -= 3;
  if (action === 'PROPOSE') score += 1;
  return {
    candidate_id: rec.candidate_id,
    text: q,
    kind,
    intent,
    decision: action,
    context,
    score,
    reject_reasons: sortedSet(hard),
    diagnostics,
    eligible: hard.length === 0,
    s1_veto_reasons: [],
    s2_veto_reasons: [],
    s2_ranking_reasons: [],
    s2_ranking_delta: 0,
    selected: false,
  };
}

function pick(ds: SelectorDiagnostic[]): SelectorDiagnostic | null {
  const valid = ds.filter(d => d.eligible);
  valid.sort((a, b) => (a.score !== b.score ? b.score - a.score : cmp(a.candidate_id, b.candidate_id)));
  const chosen = valid.length ? valid[0] : null;
  ds.forEach(d => (d.selected = chosen !== null && d.candidate_id === chosen.candidate_id));
  return chosen;
}

/** S0 (`replay_24.choose`): la decisione di Z resta vincolante. */
export function chooseS0(records: SelectorRecord[]): {diagnostics: SelectorDiagnostic[]; selected: SelectorDiagnostic | null} {
  const ds = records.map(r => {
    const d = analyze(r);
    const allowed = r.decisione_sandbox === 'PROPOSE' || r.decisione_sandbox === 'CLARIFY';
    d.eligible = d.eligible && allowed;
    if (!allowed) d.reject_reasons = sortedSet([...d.reject_reasons, 'PREVIOUS_GATE_BLOCKED']);
    return d;
  });
  return {diagnostics: ds, selected: pick(ds)};
}

// ---------------------------------------------------------------- S1

const CONNECTIVE_FRAGMENT = pyRe(String.raw`^\s*(?:o|oppure|ovvero|cioè|che|ma)\s+`, 'i');
const DECISION_STATUS = pyRe(String.raw`\b(?:devo|dobbiamo|dovrei)\s+(?:ancora\s+)?(?:decidere|valutare|scegliere)\b`, 'i');
const NO_COMMITMENT = pyRe(String.raw`\b(?:non\s+(?:ho|abbiamo)\s+(?:ancora\s+)?deciso|non\s+so\s+ancora|sto\s+valutando\s+se)\b`, 'i');
const CONCRETE_VERB = pyRe(String.raw`\b(?:inviare|mandare|chiamare|scrivere|controllare|prenotare)\b`, 'i');

function autonomyReasons(r: SelectorRecord): string[] {
  const q = strip(r.citazione);
  const reasons: string[] = [];
  if (has(CONNECTIVE_FRAGMENT, q)) reasons.push('S1_DANGLING_CONNECTOR');
  if (has(DECISION_STATUS, q)) reasons.push('S1_META_DECISION');
  if (has(NO_COMMITMENT, q) && !has(CONCRETE_VERB, q)) reasons.push('S1_UNDECIDED_STATE');
  return reasons;
}

export function chooseS1(records: SelectorRecord[]): {diagnostics: SelectorDiagnostic[]; selected: SelectorDiagnostic | null} {
  const {diagnostics} = chooseS0(records);
  records.forEach((r, i) => {
    const d = diagnostics[i];
    const extra = autonomyReasons(r);
    d.s1_veto_reasons = extra;
    d.reject_reasons = sortedSet([...d.reject_reasons, ...extra]);
    d.eligible = d.eligible && extra.length === 0;
  });
  return {diagnostics, selected: pick(diagnostics)};
}

// ---------------------------------------------------------------- S2

const ASPIRATION = pyRe(
  String.raw`\b(?:forse\s+(?:un\s+giorno|prima\s+o\s+poi)|magari\s+un\s+giorno|un\s+giorno\s+(?:mi\s+piacerebbe|vorrei)|sogno\s+di|mi\s+piacerebbe\s+un\s+giorno)\b`,
  'i',
);
const PRESENT_DESCRIPTION = pyRe(
  String.raw`^\s*(?:l[’']|il\s+|la\s+|lo\s+|i\s+|gli\s+|le\s+|un\s+|una\s+)(?:[\wÀ-ÿ’'-]+\s+){0,5}(?:aspetta|attende|contiene|prevede|riguarda|costa|coinvolge|risulta|indica|descrive|comprende|richiede)\b`,
  'i',
);
const FIRST_PERSON_ACTION = pyRe(
  String.raw`\b(?:(?:devo|dobbiamo|voglio|intendo|ho\s+da)\s+(?:ancora\s+)?(?:\w+)|(?:gli|le|ti|vi|lo|la|li|ne)\s+(?:mando|invio|scrivo|porto|consegno|spedisco|telefono)|(?:mando|invio|scrivo|porto|consegno|spedisco|controllo|verifico|preparo|prenoto)\b)`,
  'i',
);
const INFINITIVE_TASK = pyRe(
  String.raw`^\s*(?:contattare|stampare|controllare|verificare|preparare|inviare|mandare|scrivere|organizzare|imballare|ritirare|avvisare|consegnare|prenotare|spedire|pagare|aggiornare|chiamare)\b`,
  'i',
);

/** S2-V: veto sulla citazione (desideri vaghi, frasi descrittive senza azione). */
export function vetoReasons(r: SelectorRecord): string[] {
  const quote = strip(r.citazione);
  const reasons: string[] = [];
  if (r.tipo_predetto === 'TASK' && has(ASPIRATION, quote)) reasons.push('S2_V_ASPIRATION_NO_ACTION');
  if (r.tipo_predetto === 'TASK' && has(PRESENT_DESCRIPTION, quote) && !has(FIRST_PERSON_ACTION, quote)) {
    reasons.push('S2_V_DESCRIPTIVE_CLAUSE');
  }
  return reasons;
}

/** S2-R: cambia solo la preferenza, mai l'ammissibilità. */
export function rankingDelta(r: SelectorRecord): {delta: number; tags: string[]} {
  const q = strip(r.citazione);
  let delta = 0;
  const tags: string[] = [];
  if (r.tipo_predetto === 'TASK' && (has(FIRST_PERSON_ACTION, q) || has(INFINITIVE_TASK, q))) {
    delta += 4;
    tags.push('S2_R_EXPLICIT_ACTION');
  }
  if (r.tipo_predetto === 'TASK' && has(PRESENT_DESCRIPTION, q)) {
    delta -= 5;
    tags.push('S2_R_DESCRIPTIVE');
  }
  if (r.tipo_predetto === 'TASK' && has(ASPIRATION, q)) {
    delta -= 3;
    tags.push('S2_R_ASPIRATION');
  }
  return {delta, tags};
}

export function chooseVariant(
  records: SelectorRecord[],
  variant: Variant = 'S2-V',
): {diagnostics: SelectorDiagnostic[]; selected: SelectorDiagnostic | null} {
  if (!VARIANTS.includes(variant)) {
    throw new Error('Variante non riconosciuta: ' + variant);
  }
  const {diagnostics} = chooseS1(records);
  records.forEach((r, i) => {
    const d = diagnostics[i];
    const extra = variant === 'S2-V' || variant === 'S2-VR' ? vetoReasons(r) : [];
    const {delta, tags} = variant === 'S2-R' || variant === 'S2-VR' ? rankingDelta(r) : {delta: 0, tags: []};
    d.s2_veto_reasons = extra;
    d.s2_ranking_reasons = tags;
    d.s2_ranking_delta = delta;
    d.score += delta;
    d.reject_reasons = sortedSet([...d.reject_reasons, ...extra]);
    d.eligible = d.eligible && extra.length === 0;
  });
  return {diagnostics, selected: pick(diagnostics)};
}
