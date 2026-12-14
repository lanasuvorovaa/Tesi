/**
 * Accesso minimo a SQLite, indipendente dalla libreria.
 *
 * Nell'app l'implementazione usa op-sqlite (dbOpSqlite.ts), nei test su Mac usa
 * `node:sqlite` di Node. Così la logica dell'archivio è la stessa in entrambi i casi.
 */
export type Valore = string | number | null;
export type Riga = Record<string, Valore>;

export interface EsitoQuery {
  righe: Riga[];
  /** id della riga inserita, per le INSERT. */
  idInserito?: number;
}

export interface Db {
  esegui(sql: string, parametri?: Valore[]): Promise<EsitoQuery>;
  /** Esegue `fn` in una transazione: se lancia un errore, niente viene salvato. */
  transazione<T>(fn: () => Promise<T>): Promise<T>;
}

/** Transazione con BEGIN / COMMIT / ROLLBACK, valida per qualsiasi Db sequenziale. */
export async function transazioneSemplice<T>(db: Pick<Db, 'esegui'>, fn: () => Promise<T>): Promise<T> {
  await db.esegui('BEGIN');
  try {
    const r = await fn();
    await db.esegui('COMMIT');
    return r;
  } catch (e) {
    await db.esegui('ROLLBACK');
    throw e;
  }
}
