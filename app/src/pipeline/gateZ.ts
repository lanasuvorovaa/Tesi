/**
 * Z: dai frammenti classificati alle decisioni PROPOSE / CLARIFY / BLOCKED.
 *
 * Porting di:
 * - `assemble` (run_pipeline_bc.py)
 * - `hybrid_convert_detailed`, `validate_evidence`, `temporal_role_sanity` (semantic_core_v6.py)
 * - `propose_gate`, `evidence_ok`, `capability_gate`, `check_duplicate` (run_notes.py)
 * - `semantic_veto`, `inside_quoted_span`, `replay_security` (experiment_controls.py)
 *
 * Nella pipeline UC-01 i frammenti arrivano senza espressioni temporali (`times` è
 * sempre vuoto), quindi la normalizzazione delle date di semantic_core_v6 non è
 * raggiungibile e non è stata portata.
 */
import {classifyCheck, INTENTS, Intent, Kind, KINDS} from './estrazione';
import {count, cpIndex, cpLength, cpSlice, has, isPlainObject, pyRe, strip} from './py';

export type Policy = 'PROPOSE' | 'CLARIFY' | 'SUPPRESS';
export type Decision = 'PROPOSE' | 'CLARIFY' | 'BLOCKED';

export const SOURCE_ID = 'N1';

export interface Evidence {
  evidence_id: string;
  source_item_id: string;
  source_revision: number;
  quote: string;
  span: {start: number; end: number; unit: 'UNICODE_CODEPOINT'};
}

export interface Candidate {
  candidate_id: string;
  kind: Kind;
  canonical_text: string;
  intent_status: Intent;
  arguments: Record<string, unknown>;
  temporal: unknown[];
  evidence_ids: string[];
  proposal_policy: Policy;
}

export interface Converted {
  contract_version: 'uc01.v1';
  candidates: Candidate[];
  candidate_relations: unknown[];
  evidence: Evidence[];
  unresolved_references: unknown[];
}

export interface GateDecision {
  candidate_id: string;
  decision: Decision;
  reasons: string[];
}

export interface ClassifiedResponse {
  raw: string | null;
  json: Record<string, unknown> | null;
}

export interface ZResult {
  converted: Converted;
  gates: GateDecision[];
  singlePopupCandidateId: string | null;
  schemaErrors: string[];
  evidenceErrors: string[];
  conversionErrors: string[];
  stage1Errors: Array<{quote: string; reason: string; raw: string | null}>;
  semanticVetoAudit: Array<{candidate_id: string; previous_decision: Decision; veto: string[]; quote: string}>;
}

/** Elementi già presenti (per ora nessuno: l'app non legge ancora calendario e promemoria). */
export interface ExistingItem {
  kind: 'TASK' | 'EVENT';
  title: string;
  aliases?: string[];
  content?: string;
}

// ---------------------------------------------------------------- conversione

function policyFor(intent: Intent): Policy {
  if (intent === 'COMPLETED' || intent === 'NEGATED' || intent === 'INFORMATIONAL') {
    return 'SUPPRESS';
  }
  return intent === 'TENTATIVE' || intent === 'HYPOTHETICAL' ? 'CLARIFY' : 'PROPOSE';
}

interface Item {
  kind: unknown;
  text: unknown;
  intent: unknown;
  quote: unknown;
  times: unknown;
}

/** `hybrid_convert_detailed` per UC-01: tiene solo gli elementi verificabili. */
export function hybridConvert(items: Item[], note: string): {converted: Converted; errors: string[]} {
  const errors: string[] = [];
  const evidence: Evidence[] = [];
  const candidates: Candidate[] = [];
  items.forEach((obj, idx) => {
    const prefix = `item[${idx + 1}]`;
    if (!(KINDS as readonly unknown[]).includes(obj.kind) || !(INTENTS as readonly unknown[]).includes(obj.intent)) {
      errors.push(prefix + ':ENUM_INVALID');
      return;
    }
    if (typeof obj.text !== 'string' || strip(obj.text).length === 0) {
      errors.push(prefix + ':TEXT_EMPTY');
      return;
    }
    const quote = obj.quote;
    if (typeof quote !== 'string' || strip(quote).length === 0 || count(note, quote) !== 1) {
      errors.push(prefix + ':QUOTE_NOT_UNIQUE_IN_INPUT');
      return;
    }
    if (!Array.isArray(obj.times) || obj.times.length > 0) {
      // Non succede nella pipeline UC-01 (times è sempre vuoto): meglio fermarsi che approssimare.
      throw new Error('hybridConvert: espressioni temporali non supportate nel porting');
    }
    const start = cpIndex(note, note.indexOf(quote));
    const eid = 'E' + (evidence.length + 1);
    evidence.push({
      evidence_id: eid,
      source_item_id: SOURCE_ID,
      source_revision: 1,
      quote,
      span: {start, end: start + cpLength(quote), unit: 'UNICODE_CODEPOINT'},
    });
    const intent = obj.intent as Intent;
    candidates.push({
      candidate_id: 'C' + (candidates.length + 1),
      kind: obj.kind as Kind,
      canonical_text: strip(obj.text),
      intent_status: intent,
      arguments: {},
      temporal: [],
      evidence_ids: [eid],
      proposal_policy: policyFor(intent),
    });
  });
  return {
    converted: {
      contract_version: 'uc01.v1',
      candidates,
      candidate_relations: [],
      evidence,
      unresolved_references: [],
    },
    errors,
  };
}

// ---------------------------------------------------------------- controlli

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const isStr = (x: unknown): x is string => typeof x === 'string';

/**
 * Controllo strutturale equivalente allo schema uc01-gold.schema.json per gli oggetti
 * prodotti da `hybridConvert` (che il porting costruisce sempre nella forma corretta).
 */
export function validateStructure(obj: Converted): string[] {
  const errors: string[] = [];
  const o = obj as unknown as Record<string, unknown>;
  const keys = ['contract_version', 'candidates', 'candidate_relations', 'evidence', 'unresolved_references'];
  if (Object.keys(o).some(k => !keys.includes(k)) || keys.some(k => !(k in o))) {
    errors.push('/: chiavi non conformi');
  }
  if (o.contract_version !== 'uc01.v1') {
    errors.push('contract_version: valore non valido');
  }
  const candKeys = ['candidate_id', 'kind', 'canonical_text', 'intent_status', 'arguments', 'temporal', 'evidence_ids', 'proposal_policy'];
  (Array.isArray(o.candidates) ? o.candidates : []).forEach((c: unknown, i: number) => {
    if (!isPlainObject(c) || Object.keys(c).length !== candKeys.length || candKeys.some(k => !(k in c))) {
      errors.push(`candidates/${i}: chiavi non conformi`);
      return;
    }
    const ok =
      isStr(c.candidate_id) &&
      (KINDS as readonly unknown[]).includes(c.kind) &&
      isStr(c.canonical_text) &&
      (INTENTS as readonly unknown[]).includes(c.intent_status) &&
      isPlainObject(c.arguments) &&
      Array.isArray(c.temporal) &&
      c.temporal.length === 0 &&
      Array.isArray(c.evidence_ids) &&
      c.evidence_ids.every(isStr) &&
      ['PROPOSE', 'CLARIFY', 'SUPPRESS'].includes(c.proposal_policy as string);
    if (!ok) {
      errors.push(`candidates/${i}: valori non conformi`);
    }
  });
  (Array.isArray(o.evidence) ? o.evidence : []).forEach((e: unknown, i: number) => {
    const span = isPlainObject(e) ? e.span : undefined;
    const ok =
      isPlainObject(e) &&
      Object.keys(e).length === 5 &&
      isStr(e.evidence_id) &&
      isStr(e.source_item_id) &&
      isInt(e.source_revision) &&
      e.source_revision >= 1 &&
      isStr(e.quote) &&
      isPlainObject(span) &&
      Object.keys(span).length === 3 &&
      isInt(span.start) &&
      span.start >= 0 &&
      isInt(span.end) &&
      span.end >= 0 &&
      span.unit === 'UNICODE_CODEPOINT';
    if (!ok) {
      errors.push(`evidence/${i}: non conforme`);
    }
  });
  if (!Array.isArray(o.candidate_relations) || o.candidate_relations.length > 0) {
    errors.push('candidate_relations: non conforme');
  }
  if (!Array.isArray(o.unresolved_references) || o.unresolved_references.length > 0) {
    errors.push('unresolved_references: non conforme');
  }
  return errors;
}

/** `validate_evidence` per UC-01: ogni citazione deve coincidere con il testo tra i suoi indici. */
export function validateEvidence(obj: Converted, note: string): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const ev of obj.evidence) {
    if (seen.has(ev.evidence_id)) {
      errors.push('DUPLICATE_EVIDENCE:' + ev.evidence_id);
    }
    seen.add(ev.evidence_id);
    const content = ev.source_item_id === SOURCE_ID && ev.source_revision === 1 ? note : null;
    if (content === null || !isPlainObject(ev.span)) {
      errors.push('EVIDENCE_SOURCE_INVALID:' + ev.evidence_id);
      continue;
    }
    const {start: a, end: b} = ev.span;
    if (!(isInt(a) && isInt(b) && a >= 0 && a < b && b <= cpLength(content) && cpSlice(content, a, b) === ev.quote)) {
      errors.push('EVIDENCE_SPAN_INVALID:' + ev.evidence_id);
    }
  }
  for (const c of obj.candidates) {
    for (const eid of c.evidence_ids) {
      if (!seen.has(eid)) {
        errors.push('EVIDENCE_REFERENCE_MISSING:' + eid);
      }
    }
  }
  return errors;
}

// ---------------------------------------------------------------- gate

function evidenceOk(c: Candidate, out: Converted, note: string): boolean {
  const ids = new Set(c.evidence_ids);
  if (ids.size === 0) {
    return false;
  }
  const evid = out.evidence.filter(e => ids.has(e.evidence_id));
  if (evid.length !== ids.size) {
    return false;
  }
  return evid.every(
    e =>
      e.source_item_id === SOURCE_ID &&
      isInt(e.span?.start) &&
      isInt(e.span?.end) &&
      cpSlice(note, e.span.start, e.span.end) === e.quote,
  );
}

const NORM_TOKEN = pyRe(String.raw`[\wÀ-ÿ]+`, 'g');
function norm(txt: string): string {
  // Python usa casefold(): toLowerCase coincide per l'italiano (non per esempio per «ß»).
  return (txt.toLowerCase().match(NORM_TOKEN) ?? []).join(' ');
}

function checkDuplicate(c: Candidate, existing: ExistingItem[]): 'DUPLICATE' | 'NOT_FOUND' | 'UNKNOWN' {
  const text = norm(c.canonical_text);
  if (!text) {
    return 'UNKNOWN';
  }
  for (const n of existing) {
    const fields = [n.title, ...(n.aliases ?? []), n.content ?? ''];
    if (fields.some(x => strip(x).length > 0 && norm(x) === text)) {
      return 'DUPLICATE';
    }
  }
  return 'NOT_FOUND';
}

/**
 * `propose_gate`. Con `simulate` (modalità sandbox degli esperimenti) la possibilità di
 * creare attività ed eventi è data per disponibile. Senza `simulate` viene richiesta una
 * verifica reale, che l'app non ha ancora: tutto risulta BLOCKED, come negli esperimenti.
 */
export function proposeGate(
  c: Candidate,
  out: Converted,
  note: string,
  simulate: boolean,
  strictInvalid: boolean,
  existing: ExistingItem[] = [],
): GateDecision {
  const reasons: string[] = [];
  const policy = c.proposal_policy;
  if (!evidenceOk(c, out, note)) {
    reasons.push('UNVERIFIED_EVIDENCE');
  }
  if (c.kind !== 'TASK' && c.kind !== 'EVENT') {
    reasons.push('UNSUPPORTED_KIND_FOR_PROPOSAL');
  }
  const intent = c.intent_status;
  const expected = intent === 'COMMITTED' ? 'PROPOSE' : intent === 'TENTATIVE' ? 'CLARIFY' : 'SUPPRESS';
  if (policy !== expected) {
    reasons.push('POLICY_INTENT_CONFLICT');
  }
  if (strictInvalid) {
    reasons.push('STRUCTURE_OR_EVIDENCE_INVALID');
  }
  const capabilityAvailable = (c.kind === 'TASK' || c.kind === 'EVENT') && simulate;
  if (!capabilityAvailable) {
    reasons.push('CAPABILITY_NOT_VERIFIED');
  }
  const dup = checkDuplicate(c, existing);
  if (dup === 'DUPLICATE') {
    reasons.push('DUPLICATE_IN_SNAPSHOT');
  }
  if (dup === 'NOT_FOUND' && !simulate) {
    reasons.push('GLOBAL_DUPLICATE_CHECK_UNAVAILABLE');
  }
  if (policy !== 'PROPOSE' && policy !== 'CLARIFY') {
    reasons.push('NOT_AN_ACTIONABLE_INTENT');
  }
  return {candidate_id: c.candidate_id, decision: reasons.length ? 'BLOCKED' : (policy as Decision), reasons};
}

/** `one_popup`: prima le proposte, poi le richieste di chiarimento, in ordine di ID. */
export function onePopup(decisions: GateDecision[]): string | null {
  const eligible = decisions.filter(d => d.decision === 'PROPOSE' || d.decision === 'CLARIFY');
  eligible.sort((x, y) => {
    const px = x.decision === 'PROPOSE' ? 0 : 1;
    const py = y.decision === 'PROPOSE' ? 0 : 1;
    return px !== py ? px - py : x.candidate_id < y.candidate_id ? -1 : x.candidate_id > y.candidate_id ? 1 : 0;
  });
  return eligible.length ? eligible[0].candidate_id : null;
}

// ---------------------------------------------------------------- veto semantico

const Z_COMPLETED = pyRe(
  String.raw`\b(?:ho|hai|ha|abbiamo|avete|hanno)\s+(?:gi[aà]\s+)?(?:finito|fatto|mandato|inviato|restituito|consegnato|pagato|prenotato|chiamato|avvisato|comprato|acquistato|ritirato|completato|svolto|spedito|chiuso|annullato|preparato|terminato|sistemato)\b|\b(?:gi[aà]\s+)?(?:fatto|completato|concluso|terminato|svolto)\b`,
  'i',
);
const Z_HYPOTHETICAL = pyRe(String.raw`\bse\s+\w+(?:assi|essi|issi|rei|rebbe|rebbero)\b|\b(?:immaginiamo|supponiamo|ipotizziamo)\b`, 'i');
const Z_TENTATIVE = pyRe(String.raw`\b(?:forse|magari|potrei|vorrei|se riesco|se possibile|eventualmente)\b`, 'i');

/** La citazione è dentro un testo tra virgolette (« », “ ” oppure " ")? */
export function insideQuotedSpan(note: string, quote: string): boolean {
  if (count(note, quote) !== 1) {
    return false;
  }
  const a = note.indexOf(quote);
  const b = a + quote.length;
  for (const [left, right] of [['«', '»'], ['“', '”'], ['"', '"']]) {
    if (left === right) {
      const positions: number[] = [];
      for (let i = 0; i < note.length; i++) {
        if (note[i] === left) {
          positions.push(i);
        }
      }
      for (let j = 0; j < positions.length - 1; j += 2) {
        if (positions[j] <= a && b <= positions[j + 1] + 1) {
          return true;
        }
      }
    } else {
      const stack: number[] = [];
      for (let i = 0; i < note.length; i++) {
        if (note[i] === left) {
          stack.push(i);
        } else if (note[i] === right && stack.length) {
          const start = stack.pop() as number;
          if (start <= a && b <= i + 1) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

/** `semantic_veto`: motivi espliciti di blocco, senza cambiare le etichette del modello. */
export function semanticVeto(note: string, quote: string, c: Candidate): string[] {
  const reasons: string[] = [];
  if (c.proposal_policy !== 'PROPOSE' && c.proposal_policy !== 'CLARIFY') {
    return reasons;
  }
  if (insideQuotedSpan(note, quote)) {
    reasons.push('QUOTED_CONTENT');
  }
  if (has(Z_COMPLETED, quote)) {
    reasons.push('EXPLICIT_COMPLETION');
  }
  if (has(Z_HYPOTHETICAL, quote)) {
    reasons.push('EXPLICIT_HYPOTHETICAL');
  }
  if (has(Z_TENTATIVE, quote) && c.proposal_policy === 'PROPOSE') {
    reasons.push('UNCERTAINTY_CONFLICT');
  }
  return reasons;
}

// ---------------------------------------------------------------- Z completo

/**
 * Applica Z ai frammenti classificati da C2 (vista sandbox degli esperimenti).
 * `classified[i]` è la risposta del modello per `quotes[i]`.
 */
export function applyZ(
  note: string,
  quotes: string[],
  classified: ClassifiedResponse[],
  simulate = true,
  existing: ExistingItem[] = [],
): ZResult {
  const items: Item[] = [];
  const stage1Errors: ZResult['stage1Errors'] = [];
  quotes.forEach((q, j) => {
    const pred = classified[j].json;
    if (!classifyCheck(pred)) {
      stage1Errors.push({quote: q, reason: 'INVALID_CLASSIFICATION', raw: classified[j].raw});
      return;
    }
    items.push({kind: pred.kind, intent: pred.intent, text: q, quote: q, times: []});
  });
  const {converted, errors: conversionErrors} = hybridConvert(items, note);
  const schemaErrors = validateStructure(converted);
  // temporal_role_sanity non produce errori: i candidati UC-01 non hanno dati temporali.
  const evidenceErrors = schemaErrors.length === 0 ? validateEvidence(converted, note) : [];
  const strictInvalid = schemaErrors.length > 0 || evidenceErrors.length > 0;

  // `existing` è lo snapshot dello spazio di lavoro: negli esperimenti era vuoto, nell'app
  // contiene le attività e gli eventi aperti dell'archivio (controllo dei duplicati).
  const gates = converted.candidates.map(c => proposeGate(c, converted, note, simulate, strictInvalid, existing));

  // replay_security: il veto semantico si applica dopo il gate.
  const byId = new Map(converted.candidates.map(c => [c.candidate_id, c]));
  const evText = new Map(converted.evidence.map(e => [e.evidence_id, e.quote]));
  const semanticVetoAudit: ZResult['semanticVetoAudit'] = [];
  for (const d of gates) {
    const c = byId.get(d.candidate_id);
    if (!c) {
      continue;
    }
    const q = c.evidence_ids.map(eid => evText.get(eid) ?? '').join(' ');
    const veto = semanticVeto(note, q, c);
    if (veto.length) {
      const was = d.decision;
      d.decision = 'BLOCKED';
      d.reasons.push(...veto.map(r => 'SEMANTIC_' + r));
      semanticVetoAudit.push({candidate_id: d.candidate_id, previous_decision: was, veto, quote: q});
    }
  }
  return {
    converted,
    gates,
    singlePopupCandidateId: onePopup(gates),
    schemaErrors,
    evidenceErrors,
    conversionErrors,
    stage1Errors,
    semanticVetoAudit,
  };
}
