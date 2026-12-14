/**
 * Archivio locale: schema, note, proposte, risposte e controllo dei duplicati.
 * Gira su Mac con `node:sqlite`, la stessa logica che nell'app usa op-sqlite.
 */
import fixture from '../../pipeline/dati/fixture_sintetiche.json';
import {analyzeNote} from '../../pipeline/uc01';
import {Fixture, FixtureCase, recordedLlm} from '../../pipeline/verifica';
import {Archivio, GIA_RIFIUTATA, PRUDENZA, RIFIUTI_PER_PRUDENZA, SOLO_ESPLICITE} from '../archivio';
import {Db} from '../db';
import {apriDbNode} from '../perTest/dbNode';
import {MIGRAZIONI, VERSIONE_SCHEMA} from '../schema';

const CASI = (fixture as unknown as Fixture).casi;
const caso = (id: string) => CASI.find(c => c.input.id === id) as FixtureCase;
const BOLLETTA = caso('SINT-S04'); // popup: «domani devo chiamare il tecnico», TASK, PROPOSE
const DENTISTA = caso('SINT-S11'); // popup: EVENT
const RISTORANTE = caso('SINT-S27'); // popup: CLARIFY
const GIAPPONESE = caso('SINT-S23'); // nessun popup

let db: Db;
let arc: Archivio;
let orologio: number;

beforeEach(async () => {
  db = apriDbNode();
  orologio = 0;
  // Orologio finto: ogni chiamata avanza di un minuto, così l'ordine è prevedibile.
  arc = await Archivio.apri(db, () => new Date(Date.UTC(2026, 11, 14, 9, orologio++)).toISOString());
});

async function analizza(c: FixtureCase, notaId: number) {
  const r = await analyzeNote(c.input.nota, recordedLlm(c), {esistenti: await arc.esistentiPerZ()});
  return {r, ...(await arc.registraAnalisi(notaId, r, {origine: 'test'}))};
}

describe('schema', () => {
  test('crea lo schema e riaprire non lo cambia', async () => {
    const v = await db.esegui('PRAGMA user_version');
    expect(v.righe[0].user_version).toBe(VERSIONE_SCHEMA);
    await Archivio.apri(db);
    const t = await db.esegui("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
    expect(t.righe.map(x => x.name)).toEqual(['analisi', 'commenti', 'elementi', 'impostazioni', 'note', 'proposte']);
  });
});

describe('migrazioni', () => {
  test('un archivio creato con lo schema 1 passa al 2 senza perdere dati', async () => {
    const vecchio = apriDbNode();
    for (const sql of MIGRAZIONI[0]) {
      await vecchio.esegui(sql);
    }
    await vecchio.esegui('PRAGMA user_version = 1');
    await vecchio.esegui("INSERT INTO note (testo, creata, modificata) VALUES ('nota di prima', 'x', 'x')");
    const a = await Archivio.apri(vecchio);
    expect((await vecchio.esegui('PRAGMA user_version')).righe[0].user_version).toBe(VERSIONE_SCHEMA);
    expect((await a.elencoNote()).map(n => n.testo)).toEqual(['nota di prima']);
    expect(await a.statistiche()).toMatchObject({analisi: 0, commenti: {utile: 0}});
  });
});

describe('note', () => {
  test('crea, modifica, cerca ed elimina', async () => {
    const a = await arc.creaNota('Comprare il latte');
    const b = await arc.creaNota('Chiamare 100% il tecnico_caldaia');
    expect((await arc.elencoNote()).map(n => n.id)).toEqual([b, a]);
    await arc.modificaNota(a, 'Comprare il latte e il pane');
    expect((await arc.elencoNote()).map(n => n.id)).toEqual([a, b]);
    expect((await arc.elencoNote('PANE')).map(n => n.id)).toEqual([a]);
    // % e _ sono cercati come caratteri, non come jolly di LIKE.
    expect((await arc.elencoNote('100%')).map(n => n.id)).toEqual([b]);
    expect(await arc.elencoNote('l_t')).toEqual([]); // con _ come jolly troverebbe «latte»
    await arc.eliminaNota(a);
    expect((await arc.elencoNote()).map(n => n.id)).toEqual([b]);
    expect(await arc.nota(a)).toBeNull();
  });
});

describe('proposte e risposte', () => {
  test('nessun popup: si salva solo l\'analisi', async () => {
    const id = await arc.creaNota(GIAPPONESE.input.nota);
    const {proposta} = await analizza(GIAPPONESE, id);
    expect(proposta).toBeNull();
    expect(await arc.proposteDellaNota(id)).toEqual([]);
    expect((await arc.ultimaAnalisi(id))?.note).toBe(GIAPPONESE.input.nota);
  });

  test('accettata: nasce un\'attività con la scadenza scelta', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    const {proposta} = await analizza(BOLLETTA, id);
    expect(proposta).toMatchObject({frammento: 'domani devo chiamare il tecnico', tipo: 'TASK', livello: 'PROPOSE', stato: 'in attesa'});
    expect((await arc.nota(id))?.proposteInAttesa).toBe(1);

    const e = await arc.accetta(proposta!.id, {titolo: 'Chiamare il tecnico', scadenza: '2026-12-15'});
    expect(e).toMatchObject({tipo: 'TASK', titolo: 'Chiamare il tecnico', frammento: 'domani devo chiamare il tecnico', stato: 'aperto'});
    expect((await arc.proposta(proposta!.id))?.stato).toBe('accettata');
    expect(await arc.nota(id)).toMatchObject({proposteInAttesa: 0, elementi: 1});
  });

  test('una proposta già accettata non si può accettare di nuovo e non crea un secondo elemento', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    const {proposta} = await analizza(BOLLETTA, id);
    await arc.accetta(proposta!.id);
    await expect(arc.accetta(proposta!.id)).rejects.toThrow('non più in attesa');
    expect(await arc.elementi()).toHaveLength(1);
  });

  test('richiesta di chiarimento ed evento conservano livello e tipo', async () => {
    const r = await analizza(RISTORANTE, await arc.creaNota(RISTORANTE.input.nota));
    expect(r.proposta).toMatchObject({livello: 'CLARIFY', tipo: 'TASK'});
    const d = await analizza(DENTISTA, await arc.creaNota(DENTISTA.input.nota));
    expect(d.proposta).toMatchObject({livello: 'PROPOSE', tipo: 'EVENT'});
  });
});

describe('regole che dipendono dall\'archivio', () => {
  test('duplicato: dopo l\'accettazione, la stessa attività viene bloccata da Z', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    const prima = await analizza(BOLLETTA, id);
    await arc.accetta(prima.proposta!.id);

    // La stessa nota scritta di nuovo (anche come nota diversa) non riproduce la proposta.
    const id2 = await arc.creaNota(BOLLETTA.input.nota);
    const dopo = await analizza(BOLLETTA, id2);
    expect(dopo.proposta).toBeNull();
    const c = dopo.r.candidates.find(x => x.evidence === 'domani devo chiamare il tecnico');
    expect(c?.sandbox_gate).toBe('BLOCKED');
    expect(c?.sandbox_reasons).toContain('DUPLICATE_IN_SNAPSHOT');
  });

  test('il titolo modificato resta un alias: il frammento originale conta ancora come duplicato', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    const p = (await analizza(BOLLETTA, id)).proposta!;
    await arc.accetta(p.id, {titolo: 'Tecnico caldaia'});
    expect(await arc.esistentiPerZ()).toEqual([
      {kind: 'TASK', title: 'Tecnico caldaia', aliases: ['domani devo chiamare il tecnico']},
    ]);
  });

  test('un\'attività fatta non blocca più una nuova proposta uguale', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    const e = await arc.accetta((await analizza(BOLLETTA, id)).proposta!.id);
    await arc.segnaFatto(e.id);
    expect(await arc.esistentiPerZ()).toEqual([]);
    expect((await analizza(BOLLETTA, await arc.creaNota(BOLLETTA.input.nota))).proposta).not.toBeNull();
  });

  test('rifiutata: rianalizzando la stessa nota la proposta non torna', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    await arc.rifiuta((await analizza(BOLLETTA, id)).proposta!.id);
    const dopo = await analizza(BOLLETTA, id);
    expect(dopo.proposta).toBeNull();
    const tutte = await arc.proposteDellaNota(id);
    expect(tutte.map(p => [p.stato, p.motivo])).toEqual([
      ['rifiutata', null],
      ['non mostrata', GIA_RIFIUTATA],
    ]);
  });

  test('il rifiuto vale solo per quella nota', async () => {
    await arc.rifiuta((await analizza(BOLLETTA, await arc.creaNota(BOLLETTA.input.nota))).proposta!.id);
    expect((await analizza(BOLLETTA, await arc.creaNota(BOLLETTA.input.nota))).proposta).not.toBeNull();
  });

  test('una nuova analisi sostituisce la proposta rimasta senza risposta', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    const prima = (await analizza(BOLLETTA, id)).proposta!;
    await analizza(BOLLETTA, id);
    expect((await arc.proposta(prima.id))?.motivo).toBe('SOSTITUITA_DA_NUOVA_ANALISI');
    expect((await arc.nota(id))?.proposteInAttesa).toBe(1);
    await expect(arc.accetta(prima.id)).rejects.toThrow();
  });

  test('eliminando la nota la proposta in attesa non è più accettabile', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    const p = (await analizza(BOLLETTA, id)).proposta!;
    await arc.eliminaNota(id);
    expect((await arc.proposta(p.id))?.motivo).toBe('NOTA_ELIMINATA');
    await expect(arc.accetta(p.id)).rejects.toThrow();
  });
});

describe('elementi', () => {
  test('ordine per scadenza, poi senza scadenza dal più recente', async () => {
    const crea = async (c: FixtureCase, scadenza: string | null) =>
      arc.accetta((await analizza(c, await arc.creaNota(c.input.nota))).proposta!.id, {scadenza});
    const a = await crea(BOLLETTA, null);
    const b = await crea(DENTISTA, '2026-12-20');
    const c = await crea(RISTORANTE, '2026-12-16');
    const d = await crea(caso('SINT-S07'), null);
    expect((await arc.elementi()).map(e => e.id)).toEqual([c.id, b.id, d.id, a.id]);
    await arc.segnaFatto(b.id);
    expect((await arc.elementi('fatto')).map(e => e.id)).toEqual([b.id]);
    await arc.riapri(b.id);
    await arc.eliminaElemento(a.id);
    expect((await arc.elementi()).map(e => e.id)).toEqual([c.id, b.id, d.id]);
  });

  test('cancella tutto', async () => {
    const id = await arc.creaNota(BOLLETTA.input.nota);
    await arc.accetta((await analizza(BOLLETTA, id)).proposta!.id);
    await arc.cancellaTutto();
    expect(await arc.elencoNote()).toEqual([]);
    expect(await arc.elementi()).toEqual([]);
  });

  test('una transazione fallita non lascia dati a metà', async () => {
    const id = await arc.creaNota('x');
    await expect(
      db.transazione(async () => {
        await db.esegui("UPDATE note SET testo = 'cambiato' WHERE id = ?", [id]);
        throw new Error('interrotta');
      }),
    ).rejects.toThrow('interrotta');
    expect((await arc.nota(id))?.testo).toBe('x');
  });
});

describe('registro delle decisioni e commenti', () => {
  test('accettata senza cambiare nulla non conta come modificata (maiuscola e spazi non contano)', async () => {
    const n = await arc.creaNota(BOLLETTA.input.nota);
    const {proposta} = await analizza(BOLLETTA, n);
    await arc.accetta(proposta!.id, {titolo: 'Domani devo  chiamare il tecnico', tipo: 'TASK'});
    expect((await arc.proposta(proposta!.id))!.modificata).toBe(false);
  });

  test('titolo o tipo cambiati contano come modifica', async () => {
    const a = await arc.creaNota(BOLLETTA.input.nota);
    const pa = (await analizza(BOLLETTA, a)).proposta!;
    await arc.accetta(pa.id, {titolo: 'Chiamare il tecnico della caldaia'});
    const b = await arc.creaNota(DENTISTA.input.nota);
    const pb = (await analizza(DENTISTA, b)).proposta!;
    await arc.accetta(pb.id, {tipo: 'TASK'});
    expect((await arc.proposta(pa.id))!.modificata).toBe(true);
    expect((await arc.proposta(pb.id))!.modificata).toBe(true);
    expect(await arc.statistiche()).toMatchObject({accettate: 2, modificate: 2});
  });

  test('commento sulla proposta e commento sul silenzio', async () => {
    const a = await arc.creaNota(BOLLETTA.input.nota);
    const ra = await analizza(BOLLETTA, a);
    const c1 = await arc.commenta(ra.analisiId, {giudizio: 'utile', propostaId: ra.proposta!.id});
    const b = await arc.creaNota(GIAPPONESE.input.nota);
    const rb = await analizza(GIAPPONESE, b);
    expect(rb.proposta).toBeNull();
    const c2 = await arc.commenta(rb.analisiId, {giudizio: 'mancava qualcosa', testo: '  volevo un promemoria  '});
    expect(c1).toMatchObject({giudizio: 'utile', propostaId: ra.proposta!.id, testo: null});
    expect(c2).toMatchObject({giudizio: 'mancava qualcosa', propostaId: null, testo: 'volevo un promemoria'});
    const recente = await arc.analisiRecente(b);
    expect(recente!.id).toBe(rb.analisiId);
    expect(recente!.commenti.map(c => c.id)).toEqual([c2.id]);
  });

  test('commenti non validi', async () => {
    const a = await arc.creaNota(BOLLETTA.input.nota);
    const ra = await analizza(BOLLETTA, a);
    const b = await arc.creaNota(DENTISTA.input.nota);
    const rb = await analizza(DENTISTA, b);
    await expect(arc.commenta(ra.analisiId, {testo: '   '})).rejects.toThrow('vuoto');
    await expect(arc.commenta(ra.analisiId, {giudizio: 'bello' as never})).rejects.toThrow('non valido');
    await expect(arc.commenta(999, {giudizio: 'utile'})).rejects.toThrow('inesistente');
    await expect(arc.commenta(ra.analisiId, {giudizio: 'utile', propostaId: rb.proposta!.id})).rejects.toThrow('non appartiene');
  });

  test('statistiche', async () => {
    const a = await arc.creaNota(BOLLETTA.input.nota);
    const ra = await analizza(BOLLETTA, a);
    await arc.rifiuta(ra.proposta!.id);
    await analizza(BOLLETTA, a); // già rifiutata: non mostrata
    const b = await arc.creaNota(DENTISTA.input.nota);
    const rb = await analizza(DENTISTA, b);
    await arc.accetta(rb.proposta!.id);
    const c = await arc.creaNota(RISTORANTE.input.nota);
    await analizza(RISTORANTE, c); // resta in attesa
    await arc.commenta(ra.analisiId, {giudizio: 'sbagliata', propostaId: ra.proposta!.id});
    await arc.commenta(rb.analisiId, {testo: 'ok'});
    expect(await arc.statistiche()).toEqual({
      analisi: 4,
      proposteMostrate: 3,
      accettate: 1,
      modificate: 0,
      rifiutate: 1,
      inAttesa: 1,
      nonMostrate: {[GIA_RIFIUTATA]: 1},
      commenti: {utile: 0, sbagliata: 1, 'mancava qualcosa': 0, 'solo testo': 1},
    });
  });

  test('il registro esportato non contiene il testo delle note né i frammenti', async () => {
    const casi = [BOLLETTA, DENTISTA, RISTORANTE, GIAPPONESE];
    for (const c of casi) {
      const n = await arc.creaNota(c.input.nota);
      const r = await analizza(c, n);
      if (r.proposta) {
        await arc.accetta(r.proposta.id, {titolo: 'Titolo scelto da me'});
      }
    }
    const reg = await arc.registro();
    expect(reg.analisi).toHaveLength(4);
    expect(reg.analisi[0].proposta).toMatchObject({tipo: 'TASK', livello: 'PROPOSE', stato: 'accettata', modificata: true});
    expect(reg.analisi[3].proposta).toBeNull();
    expect(reg.analisi[0].candidati.some(c => c.scelto)).toBe(true);
    const testo = JSON.stringify(reg).toLowerCase();
    for (const c of casi) {
      expect(testo).not.toContain(c.input.nota.toLowerCase());
      for (const q of c.input.nota.split(/[,.]/).map(s => s.trim().toLowerCase()).filter(s => s.length > 12)) {
        expect(testo).not.toContain(q);
      }
    }
    expect(testo).not.toContain('titolo scelto da me');
  });

  test('cancella tutto cancella anche i commenti', async () => {
    const a = await arc.creaNota(BOLLETTA.input.nota);
    const ra = await analizza(BOLLETTA, a);
    await arc.commenta(ra.analisiId, {giudizio: 'utile'});
    await arc.cancellaTutto();
    expect((await arc.statistiche()).commenti.utile).toBe(0);
  });
});

describe('proattività e prudenza (T3.8)', () => {
  test('il livello parte da «normale», si salva e resta dopo la riapertura', async () => {
    expect(await arc.proattivita()).toBe('normale');
    await arc.impostaProattivita('esplicite');
    expect(await (await Archivio.apri(db)).proattivita()).toBe('esplicite');
    await expect(arc.impostaProattivita('sempre' as never)).rejects.toThrow('non valido');
  });

  test('«solo cose esplicite»: la richiesta di chiarimento non si mostra, la proposta sicura sì', async () => {
    await arc.impostaProattivita('esplicite');
    const a = await arc.creaNota(RISTORANTE.input.nota);
    const ra = await analizza(RISTORANTE, a);
    expect(ra.proposta).toBeNull();
    expect(ra.nonMostrata).toBe(SOLO_ESPLICITE);
    const b = await arc.creaNota(BOLLETTA.input.nota);
    const rb = await analizza(BOLLETTA, b);
    expect(rb.proposta?.livello).toBe('PROPOSE');
    expect((await arc.registro()).analisi.map(x => x.proattivita)).toEqual(['esplicite', 'esplicite']);
  });

  test('«spenta»: la nota non si analizza', async () => {
    await arc.impostaProattivita('spenta');
    const a = await arc.creaNota(BOLLETTA.input.nota);
    await expect(analizza(BOLLETTA, a)).rejects.toThrow('spento');
    expect((await arc.statistiche()).analisi).toBe(0);
  });

  test('dopo tre rifiuti di fila dello stesso tipo diventa prudente, finché non ne accetto una', async () => {
    const rifiutaUna = async () => {
      const n = await arc.creaNota(BOLLETTA.input.nota);
      const r = await analizza(BOLLETTA, n);
      await arc.rifiuta(r.proposta!.id);
    };
    for (let i = 0; i < RIFIUTI_PER_PRUDENZA - 1; i++) {
      await rifiutaUna();
    }
    expect(await arc.prudente('TASK')).toBe(false);
    await rifiutaUna();
    expect(await arc.prudente('TASK')).toBe(true);
    expect(await arc.prudente('EVENT')).toBe(false); // vale solo per il tipo rifiutato

    // La richiesta di chiarimento sullo stesso tipo resta nascosta, la proposta sicura no.
    const c = await arc.creaNota(RISTORANTE.input.nota);
    const rc = await analizza(RISTORANTE, c);
    expect(rc.proposta).toBeNull();
    expect(rc.nonMostrata).toBe(PRUDENZA);
    const d = await arc.creaNota(BOLLETTA.input.nota);
    const rd = await analizza(BOLLETTA, d);
    expect(rd.proposta?.livello).toBe('PROPOSE');

    // Accettarne una toglie la prudenza.
    await arc.accetta(rd.proposta!.id);
    expect(await arc.prudente('TASK')).toBe(false);
    const e = await arc.creaNota(RISTORANTE.input.nota);
    expect((await analizza(RISTORANTE, e)).proposta?.livello).toBe('CLARIFY');
    expect((await arc.statistiche()).nonMostrate).toEqual({[PRUDENZA]: 1});
  });
});
