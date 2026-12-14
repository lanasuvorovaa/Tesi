/** Implementazione di Db con `node:sqlite`, solo per i test su Mac. */
import {Db, Riga, transazioneSemplice, Valore} from '../db';

export function apriDbNode(): Db {
  const {DatabaseSync} = require('node:sqlite');
  const conn = new DatabaseSync(':memory:');
  const esegui = async (sql: string, parametri: Valore[] = []) => {
    const st = conn.prepare(sql);
    if (st.columns().length > 0) {
      return {righe: st.all(...parametri) as Riga[]};
    }
    const r = st.run(...parametri);
    return {righe: [], idInserito: Number(r.lastInsertRowid)};
  };
  return {esegui, transazione: fn => transazioneSemplice({esegui}, fn)};
}
