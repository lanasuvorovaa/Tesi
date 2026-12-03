/**
 * Verifica di equivalenza con il codice Python degli esperimenti.
 *
 * Riprende le risposte del modello registrate in un fixture, le fa passare nella
 * pipeline TypeScript e confronta il risultato con quello prodotto dal Python.
 * È usata dal test Jest (su Node) e dalla schermata di verifica dell'app (su Hermes,
 * il motore JavaScript del telefono).
 */
import {PROMPT_X0} from './prompts.generated';
import {VARIANTS} from './selettore';
import {analyzeNote, ChatRequest, LlmCall} from './uc01';

export interface FixtureCase {
  input: {
    id: string;
    nota: string;
    reference_datetime: string;
    extraction_raw: string;
    classification_raw: Record<string, string>;
  };
  expected: unknown;
}

export interface Fixture {
  meta: {prompt_X0_sha256: string; prompt_C2_sha256: string; prompt_C2_atteso: string};
  casi: FixtureCase[];
}

/** Un "modello" che risponde con le uscite registrate per quella nota. */
export function recordedLlm(c: FixtureCase, sent: ChatRequest[] = []): LlmCall {
  return async (req: ChatRequest) => {
    sent.push(req);
    if (req.system === PROMPT_X0) {
      return c.input.extraction_raw;
    }
    const fragment = JSON.parse(req.user.split('\n').slice(1).join('\n')).fragment;
    return c.input.classification_raw[fragment] ?? (null as unknown as string);
  };
}

/** Esegue la nota e restituisce gli stessi campi salvati dal Python nel fixture. */
export async function replay(c: FixtureCase) {
  const sent: ChatRequest[] = [];
  const r = await analyzeNote(c.input.nota, recordedLlm(c, sent));
  const variants: Record<string, unknown> = {};
  for (const v of VARIANTS) {
    variants[v] = {
      selected: r.variants[v].selected,
      candidates: r.variants[v].diagnostics.map(d => ({
        candidate_id: d.candidate_id,
        eligible: d.eligible,
        score: d.score,
        reasons: d.reject_reasons,
        veto: d.s2_veto_reasons,
        ranking: d.s2_ranking_reasons,
      })),
    };
  }
  return {
    extraction_user: sent[0].user,
    classification_users: sent.slice(1).map(s => s.user),
    quotes: r.quotes,
    errors: r.errors,
    candidates: r.candidates,
    semantic_veto_sandbox: r.semanticVetoAudit,
    variants,
  };
}

/** Uguaglianza profonda tra valori JSON. Restituisce il percorso della prima differenza. */
export function firstDifference(a: unknown, b: unknown, where = ''): string | null {
  if (a === b) {
    return null;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return `${where || '/'}: lunghezza ${a.length} invece di ${b.length}`;
    }
    for (let i = 0; i < a.length; i++) {
      const d = firstDifference(a[i], b[i], `${where}/${i}`);
      if (d) {
        return d;
      }
    }
    return null;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a as object).filter(k => (a as any)[k] !== undefined);
    const kb = Object.keys(b as object).filter(k => (b as any)[k] !== undefined);
    for (const k of new Set([...ka, ...kb])) {
      const d = firstDifference((a as any)[k], (b as any)[k], `${where}/${k}`);
      if (d) {
        return d;
      }
    }
    return null;
  }
  return `${where || '/'}: ${JSON.stringify(a)} invece di ${JSON.stringify(b)}`;
}

export interface EsitoVerifica {
  id: string;
  ok: boolean;
  differenza: string | null;
}

export async function verificaFixture(fx: Fixture): Promise<EsitoVerifica[]> {
  const out: EsitoVerifica[] = [];
  for (const c of fx.casi) {
    try {
      const d = firstDifference(await replay(c), c.expected);
      out.push({id: c.input.id, ok: d === null, differenza: d});
    } catch (e) {
      out.push({id: c.input.id, ok: false, differenza: 'errore: ' + String(e)});
    }
  }
  return out;
}
