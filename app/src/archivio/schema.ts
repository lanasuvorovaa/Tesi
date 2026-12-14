/**
 * Schema dell'archivio locale. Ogni elemento di MIGRAZIONI porta il database alla
 * versione successiva (PRAGMA user_version). Le migrazioni già pubblicate non si
 * modificano: per cambiare lo schema se ne aggiunge una nuova.
 */
import {Db} from './db';

const V1 = [
  // Le note come le scrive la persona.
  `CREATE TABLE note (
    id INTEGER PRIMARY KEY,
    testo TEXT NOT NULL,
    creata TEXT NOT NULL,
    modificata TEXT NOT NULL,
    eliminata INTEGER NOT NULL DEFAULT 0
  )`,
  // Ogni esecuzione della pipeline su una nota, con il risultato completo (Uc01Result in
  // JSON): è la base del registro delle decisioni.
  `CREATE TABLE analisi (
    id INTEGER PRIMARY KEY,
    nota_id INTEGER NOT NULL REFERENCES note(id),
    testo TEXT NOT NULL,
    creata TEXT NOT NULL,
    origine TEXT NOT NULL,
    ms INTEGER,
    risultato TEXT NOT NULL
  )`,
  // La proposta mostrata (o non mostrata) e la risposta della persona.
  `CREATE TABLE proposte (
    id INTEGER PRIMARY KEY,
    analisi_id INTEGER NOT NULL REFERENCES analisi(id),
    nota_id INTEGER NOT NULL REFERENCES note(id),
    candidato TEXT NOT NULL,
    frammento TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('TASK','EVENT')),
    livello TEXT NOT NULL CHECK (livello IN ('PROPOSE','CLARIFY')),
    stato TEXT NOT NULL CHECK (stato IN ('in attesa','accettata','rifiutata','non mostrata')),
    motivo TEXT,
    creata TEXT NOT NULL,
    risposta_il TEXT
  )`,
  // Attività ed eventi nati da una proposta accettata.
  `CREATE TABLE elementi (
    id INTEGER PRIMARY KEY,
    nota_id INTEGER NOT NULL REFERENCES note(id),
    proposta_id INTEGER REFERENCES proposte(id),
    tipo TEXT NOT NULL CHECK (tipo IN ('TASK','EVENT')),
    titolo TEXT NOT NULL,
    frammento TEXT NOT NULL,
    scadenza TEXT,
    stato TEXT NOT NULL CHECK (stato IN ('aperto','fatto','eliminato')),
    creato TEXT NOT NULL,
    completato_il TEXT
  )`,
  'CREATE INDEX analisi_nota ON analisi(nota_id)',
  'CREATE INDEX proposte_nota ON proposte(nota_id)',
  'CREATE INDEX elementi_stato ON elementi(stato)',
];

// T3.5: registro delle decisioni e commenti per il test con gli utenti.
const V2 = [
  // La persona ha accettato dopo aver cambiato titolo, tipo o data.
  'ALTER TABLE proposte ADD COLUMN modificata INTEGER NOT NULL DEFAULT 0',
  // Commenti su un'analisi: sulla proposta mostrata oppure sul fatto che non ci fosse.
  `CREATE TABLE commenti (
    id INTEGER PRIMARY KEY,
    analisi_id INTEGER NOT NULL REFERENCES analisi(id),
    proposta_id INTEGER REFERENCES proposte(id),
    giudizio TEXT CHECK (giudizio IN ('utile','sbagliata','mancava qualcosa')),
    testo TEXT,
    creato TEXT NOT NULL,
    CHECK (giudizio IS NOT NULL OR testo IS NOT NULL)
  )`,
  'CREATE INDEX commenti_analisi ON commenti(analisi_id)',
];

// T3.8: livello di proattività scelto dalla persona, salvato anche su ogni analisi.
const V3 = [
  'CREATE TABLE impostazioni (chiave TEXT PRIMARY KEY, valore TEXT NOT NULL)',
  'ALTER TABLE analisi ADD COLUMN proattivita TEXT',
];

export const MIGRAZIONI: string[][] = [V1, V2, V3];

export const VERSIONE_SCHEMA = MIGRAZIONI.length;

export async function migra(db: Db): Promise<number> {
  const r = await db.esegui('PRAGMA user_version');
  const attuale = Number(r.righe[0]?.user_version ?? 0);
  if (attuale > VERSIONE_SCHEMA) {
    throw new Error(`Archivio creato da una versione più recente dell'app (schema ${attuale}).`);
  }
  for (let v = attuale; v < VERSIONE_SCHEMA; v++) {
    await db.transazione(async () => {
      for (const sql of MIGRAZIONI[v]) {
        await db.esegui(sql);
      }
      await db.esegui(`PRAGMA user_version = ${v + 1}`);
    });
  }
  return VERSIONE_SCHEMA;
}
