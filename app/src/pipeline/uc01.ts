/**
 * Pipeline UC-01 nella configurazione candidata X0 → C2 → Z → S2-V.
 *
 * Porting di `analyze_note` (demo_core.py) e del confronto tra selettori
 * (prova_s2_nuove_note.py). Il modello non è incluso: viene passato come funzione
 * `llm`, così la stessa logica gira con llama.rn nell'app e con risposte registrate
 * nei test.
 */
import {parseJson, stage1Check} from './estrazione';
import {applyZ, ClassifiedResponse, Decision, ExistingItem} from './gateZ';
import {PROMPT_C2, PROMPT_X0, SCHEMA_C2, SCHEMA_X0} from './prompts.generated';
import {pyDumps, strip} from './py';
import {chooseS0, chooseVariant, SelectorDiagnostic, SelectorRecord, Variant, VARIANTS} from './selettore';

export interface ChatRequest {
  system: string;
  user: string;
  /** Nome e schema JSON per vincolare la risposta (constrained decoding). */
  schemaName: 'atomic_quotes' | 'atomic_labels';
  schema: object;
}

/** Restituisce il testo grezzo della risposta del modello. */
export type LlmCall = (req: ChatRequest) => Promise<string>;

/** Parametri di generazione degli esperimenti (da riportare nella chiamata a llama.rn). */
export const PARAMETRI_GENERAZIONE = {temperature: 0, seed: 42, max_tokens: 350, enable_thinking: false} as const;

export const MAX_CARATTERI_NOTA = 600;

export function extractionRequest(note: string): ChatRequest {
  return {system: PROMPT_X0, user: 'NOTA (DATI):\n' + pyDumps({text: note}), schemaName: 'atomic_quotes', schema: SCHEMA_X0};
}

export function classificationRequest(note: string, fragment: string): ChatRequest {
  return {
    system: PROMPT_C2,
    user: 'CONTESTO E FRAMMENTO (dati):\n' + pyDumps({note, fragment}),
    schemaName: 'atomic_labels',
    schema: SCHEMA_C2,
  };
}

export interface CandidateResult {
  id: string;
  evidence: string;
  kind: SelectorRecord['tipo_predetto'];
  intent: SelectorRecord['intenzione_predetta'];
  sandbox_gate: Decision;
  sandbox_reasons: string[];
  /** Esito di S0, come nel prototipo. */
  eligible: boolean;
  selector_score: number;
  selector_reasons: string[];
  selected: boolean;
}

export interface VariantResult {
  selected: string | null;
  diagnostics: SelectorDiagnostic[];
}

export interface Uc01Result {
  note: string;
  quotes: string[];
  candidates: CandidateResult[];
  /** Popup della configurazione candidata (S2-V), oppure null. */
  popup: CandidateResult | null;
  variants: Record<Variant, VariantResult>;
  errors: string[];
  semanticVetoAudit: Array<{candidate_id: string; veto: string[]}>;
  modelCalls: number;
}

interface CallResult extends ClassifiedResponse {
  parseError: string | null;
  error: string | null;
}

async function call(llm: LlmCall, req: ChatRequest): Promise<CallResult> {
  try {
    const raw = await llm(req);
    const parsed = parseJson(raw);
    return {raw, json: parsed.json, parseError: parsed.error, error: null};
  } catch (e) {
    return {raw: null, json: null, parseError: null, error: e instanceof Error ? `${e.name}: ${e.message}` : String(e)};
  }
}

export class NotaNonValida extends Error {}

export interface OpzioniAnalisi {
  /** Attività ed eventi già presenti nell'archivio, per il controllo dei duplicati di Z. */
  esistenti?: ExistingItem[];
}

export async function analyzeNote(input: string, llm: LlmCall, opzioni: OpzioniAnalisi = {}): Promise<Uc01Result> {
  if (typeof input !== 'string' || strip(input).length === 0) {
    throw new NotaNonValida('Inserisci una nota da analizzare.');
  }
  const note = strip(input);
  if ([...note].length > MAX_CARATTERI_NOTA) {
    throw new NotaNonValida(`Inserisci una nota di massimo ${MAX_CARATTERI_NOTA} caratteri.`);
  }

  // X0: estrazione dei frammenti letterali.
  const extraction = await call(llm, extractionRequest(note));
  const {quotes, errors: stage1Errors} = stage1Check(extraction.json, note);

  // C2: una classificazione per frammento.
  const classified: CallResult[] = [];
  for (const q of quotes) {
    classified.push(await call(llm, classificationRequest(note, q)));
  }

  // Z: gate e veto semantico.
  const z = applyZ(note, quotes, classified, true, opzioni.esistenti ?? []);
  const gateById = new Map(z.gates.map(g => [g.candidate_id, g]));
  const evText = new Map(z.converted.evidence.map(e => [e.evidence_id, e.quote]));
  const records: SelectorRecord[] = [];
  for (const c of z.converted.candidates) {
    const sources = c.evidence_ids.filter(eid => evText.has(eid)).map(eid => evText.get(eid) as string);
    if (sources.length !== 1) {
      continue;
    }
    records.push({
      candidate_id: c.candidate_id,
      note_originale: note,
      citazione: sources[0],
      tipo_predetto: c.kind,
      intenzione_predetta: c.intent_status,
      decisione_sandbox: (gateById.get(c.candidate_id) as {decision: Decision}).decision,
    });
  }

  // S0, come nel prototipo, e le varianti S1 / S2.
  const s0 = chooseS0(records);
  const candidates: CandidateResult[] = records.map((r, i) => {
    const d = s0.diagnostics[i];
    return {
      id: r.candidate_id,
      evidence: r.citazione,
      kind: r.tipo_predetto,
      intent: r.intenzione_predetta,
      sandbox_gate: r.decisione_sandbox,
      sandbox_reasons: (gateById.get(r.candidate_id) as {reasons: string[]}).reasons,
      eligible: d.eligible,
      selector_score: d.score,
      selector_reasons: d.reject_reasons,
      selected: d.selected,
    };
  });
  const variants = {} as Record<Variant, VariantResult>;
  for (const v of VARIANTS) {
    const r = chooseVariant(records, v);
    variants[v] = {selected: r.selected ? r.selected.candidate_id : null, diagnostics: r.diagnostics};
  }
  const popupId = variants['S2-V'].selected;

  const errors: string[] = [];
  if (extraction.error) errors.push('ERRORE_ESTRAZIONE: ' + extraction.error);
  if (extraction.parseError) errors.push('JSON_ESTRAZIONE_NON_VALIDO');
  errors.push(...stage1Errors);
  for (const r of classified) {
    if (r.error) errors.push('ERRORE_CLASSIFICAZIONE: ' + r.error);
    if (r.parseError) errors.push('JSON_CLASSIFICAZIONE_NON_VALIDO');
  }
  errors.push(...z.schemaErrors, ...z.evidenceErrors, ...z.conversionErrors);
  errors.push(...z.stage1Errors.map(d => d.reason));

  return {
    note,
    quotes,
    candidates,
    popup: candidates.find(c => c.id === popupId) ?? null,
    variants,
    errors,
    semanticVetoAudit: z.semanticVetoAudit.map(a => ({candidate_id: a.candidate_id, veto: a.veto})),
    modelCalls: 1 + quotes.length,
  };
}
