/**
 * Lettura delle risposte del modello e controllo dei frammenti estratti da X0.
 * Porting di `parse_json` (semantic_core_v6.py), `stage1_check` e `classify_check`
 * (run_pipeline_bc.py).
 */
import {count, hasExactKeys, isPlainObject, pyRe, strip} from './py';

export const KINDS = ['TASK', 'EVENT', 'FACT'] as const;
export const INTENTS = ['COMMITTED', 'TENTATIVE', 'HYPOTHETICAL', 'COMPLETED', 'NEGATED', 'INFORMATIONAL'] as const;
export type Kind = (typeof KINDS)[number];
export type Intent = (typeof INTENTS)[number];

const FENCE = pyRe(String.raw`^\s*` + '```' + String.raw`(?:json)?\s*(.*?)\s*` + '```' + String.raw`\s*$`, 'is');

export interface ParsedJson {
  json: Record<string, unknown> | null;
  error: string | null;
}

/** Legge la risposta del modello: accetta un blocco ```json``` e richiede un oggetto. */
export function parseJson(raw: unknown): ParsedJson {
  if (typeof raw !== 'string' || strip(raw).length === 0) {
    return {json: null, error: 'EMPTY_RESPONSE'};
  }
  const trimmed = strip(raw);
  const m = FENCE.exec(trimmed);
  const clean = m ? m[1] : trimmed;
  let obj: unknown;
  try {
    obj = JSON.parse(clean);
  } catch (e) {
    return {json: null, error: `JSON_PARSE_ERROR:${(e as Error).message}`};
  }
  return isPlainObject(obj) ? {json: obj, error: null} : {json: null, error: 'JSON_TOPLEVEL_NOT_OBJECT'};
}

/**
 * Tiene solo le citazioni letterali, presenti una sola volta nella nota e non
 * sovrapposte a una citazione già accettata.
 */
export function stage1Check(payload: unknown, text: string): {quotes: string[]; errors: string[]} {
  if (!isPlainObject(payload) || !hasExactKeys(payload, ['quotes']) || !Array.isArray(payload.quotes)) {
    return {quotes: [], errors: ['INVALID_QUOTES_FORMAT']};
  }
  const good: string[] = [];
  const errors: string[] = [];
  const spans: Array<[number, number]> = [];
  payload.quotes.forEach((q: unknown, i: number) => {
    if (typeof q !== 'string' || strip(q).length === 0 || count(text, q) !== 1) {
      errors.push(`QUOTE_${i}_INVALID_OR_NOT_UNIQUE`);
      return;
    }
    const a = text.indexOf(q);
    const b = a + q.length;
    if (spans.some(([x, y]) => !(b <= x || a >= y))) {
      errors.push(`QUOTE_${i}_OVERLAP`);
      return;
    }
    good.push(q);
    spans.push([a, b]);
  });
  return {quotes: good, errors};
}

export interface Classification {
  kind: Kind;
  intent: Intent;
}

/** La risposta di C2 deve avere esattamente `kind` e `intent` con etichette valide. */
export function classifyCheck(obj: unknown): obj is Classification {
  return (
    isPlainObject(obj) &&
    hasExactKeys(obj, ['kind', 'intent']) &&
    (KINDS as readonly unknown[]).includes(obj.kind) &&
    (INTENTS as readonly unknown[]).includes(obj.intent)
  );
}
