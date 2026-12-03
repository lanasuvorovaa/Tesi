/// <reference types="node" />
/**
 * Equivalenza tra il porting TypeScript e il codice Python degli esperimenti.
 *
 * I fixture sono prodotti dal codice Python congelato (hash verificati), con le
 * risposte del modello già registrate: il modello non viene eseguito.
 * - fixture_sintetiche.json: note inventate per coprire i casi limite (pubblico)
 * - fixture_reali.json: 120 note reali (test da 40 + 80 note nuove), resta privato
 *   in "Dati grezzi test" e il test viene saltato se il file non c'è.
 */
import {createHash} from 'crypto';
import {existsSync, readFileSync} from 'fs';
import * as path from 'path';
import {PROMPT_C2, PROMPT_X0} from '../prompts.generated';
import {analyzeNote, ChatRequest} from '../uc01';
import {VARIANTS} from '../selettore';

interface Fixture {
  meta: {prompt_X0_sha256: string; prompt_C2_sha256: string; prompt_C2_atteso: string};
  casi: Array<{
    input: {id: string; nota: string; extraction_raw: string; classification_raw: Record<string, string>};
    expected: any;
  }>;
}

const SINTETICHE = path.join(__dirname, 'fixture_sintetiche.json');
const REALI =
  process.env.UC01_FIXTURE_REALI ??
  path.resolve(__dirname, '../../../../Dati grezzi test/porting_typescript_v01/fixture_reali.json');

const load = (p: string): Fixture => JSON.parse(readFileSync(p, 'utf-8'));
const sha = (s: string) => createHash('sha256').update(s, 'utf-8').digest('hex');

/** Riproduce la nota con le risposte registrate e restituisce ciò che va confrontato. */
async function replay(c: Fixture['casi'][number]) {
  const sent: ChatRequest[] = [];
  const llm = async (req: ChatRequest) => {
    sent.push(req);
    if (req.system === PROMPT_X0) {
      return c.input.extraction_raw;
    }
    const fragment = JSON.parse(req.user.split('\n').slice(1).join('\n')).fragment;
    return c.input.classification_raw[fragment] ?? null;
  };
  const r = await analyzeNote(c.input.nota, llm as any);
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

function suite(nome: string, file: string) {
  const present = existsSync(file);
  (present ? describe : describe.skip)(nome, () => {
    const fx: Fixture = present ? load(file) : ({meta: {}, casi: []} as any);

    test('i prompt sono identici a quelli congelati', () => {
      expect(sha(PROMPT_X0)).toBe(fx.meta.prompt_X0_sha256);
      expect(sha(PROMPT_C2)).toBe(fx.meta.prompt_C2_sha256);
      expect(sha(PROMPT_C2)).toBe(fx.meta.prompt_C2_atteso);
    });

    test.each(fx.casi.map(c => [c.input.id, c] as const))('%s', async (_id, c) => {
      expect(await replay(c)).toEqual(c.expected);
    });
  });
}

suite('note sintetiche', SINTETICHE);
suite('note reali (private)', REALI);
