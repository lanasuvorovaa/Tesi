/**
 * Implementazione di Db con op-sqlite, usata nell'app.
 * Il file del database sta nella cartella privata dell'app: lo vede solo l'app e
 * viene cancellato se l'app viene disinstallata.
 */
import {open} from '@op-engineering/op-sqlite';
import {Db, Riga, transazioneSemplice, Valore} from './db';

export const NOME_DATABASE = 'archivio.sqlite';

export function apriDbOpSqlite(nome: string = NOME_DATABASE): Db {
  const conn = open({name: nome});
  // Le query passano una alla volta: op-sqlite esegue in un thread nativo e due
  // transazioni sovrapposte sulla stessa connessione si mescolerebbero.
  let coda: Promise<unknown> = Promise.resolve();
  const inFila = <T>(fn: () => Promise<T>): Promise<T> => {
    const r = coda.then(fn, fn);
    coda = r.catch(() => undefined);
    return r;
  };
  let inTransazione = false;
  const esegui = async (sql: string, parametri: Valore[] = []) => {
    const r = await conn.execute(sql, parametri);
    return {righe: (r.rows ?? []) as Riga[], idInserito: r.insertId};
  };
  return {
    esegui: (sql, parametri) => (inTransazione ? esegui(sql, parametri) : inFila(() => esegui(sql, parametri))),
    transazione: fn =>
      inFila(async () => {
        inTransazione = true;
        try {
          return await transazioneSemplice({esegui}, fn);
        } finally {
          inTransazione = false;
        }
      }),
  };
}
