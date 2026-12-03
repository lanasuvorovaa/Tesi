/// <reference types="node" />
/**
 * Equivalenza tra il porting TypeScript e il codice Python degli esperimenti.
 *
 * I fixture sono prodotti dal codice Python congelato (hash verificati), con le
 * risposte del modello già registrate: il modello non viene eseguito.
 * - dati/fixture_sintetiche.json: note inventate per coprire i casi limite (pubblico)
 * - fixture_reali.json: 120 note reali (test da 40 + 80 note nuove), resta privato
 *   in "Dati grezzi test" e il test viene saltato se il file non c'è.
 */
import {createHash} from 'crypto';
import {existsSync, readFileSync} from 'fs';
import * as path from 'path';
import {PROMPT_C2, PROMPT_X0} from '../prompts.generated';
import {Fixture, firstDifference, replay} from '../verifica';

const SINTETICHE = path.join(__dirname, '../dati/fixture_sintetiche.json');
const REALI =
  process.env.UC01_FIXTURE_REALI ??
  path.resolve(__dirname, '../../../../Dati grezzi test/porting_typescript_v01/fixture_reali.json');

const load = (p: string): Fixture => JSON.parse(readFileSync(p, 'utf-8'));
const sha = (s: string) => createHash('sha256').update(s, 'utf-8').digest('hex');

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
      const got = await replay(c);
      expect(got).toEqual(c.expected);
      expect(firstDifference(got, c.expected)).toBeNull();
    });
  });
}

suite('note sintetiche', SINTETICHE);
suite('note reali (private)', REALI);
