/**
 * Il riferimento registrato sul Mac (modello vero) deve essere coerente con la
 * pipeline TypeScript: stesse domande al modello, nello stesso ordine, e stessi
 * frammenti accettati. Così sul telefono ogni differenza dipende solo dal modello.
 */
import riferimento from '../dati/riferimento_mac.json';
import {RiferimentoMac} from '../../modello/confronto';
import {analyzeNote, ChatRequest} from '../uc01';

const RIF = riferimento as unknown as RiferimentoMac;

describe('riferimento Mac', () => {
  test.each(RIF.casi.map(c => [c.id, c] as const))('%s', async (_id, caso) => {
    const inviate: ChatRequest[] = [];
    const r = await analyzeNote(caso.nota, async req => {
      const m = caso.chiamate[inviate.length];
      inviate.push(req);
      return m.raw as string;
    });
    expect(inviate.map(q => q.user)).toEqual(caso.chiamate.map(c => c.user));
    expect(inviate.map(q => q.schemaName)).toEqual(caso.chiamate.map(c => c.schema));
    expect(r.quotes).toEqual(caso.quotes);
  });
});
