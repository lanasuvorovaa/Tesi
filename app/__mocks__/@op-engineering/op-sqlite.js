/**
 * Finta op-sqlite per Jest: il codice nativo non gira su Node.
 * Risponde sempre con zero righe. La logica dell'archivio è testata a parte con
 * node:sqlite (src/archivio/__tests__).
 */
module.exports = {
  open: () => ({
    execute: async () => ({rows: [], rowsAffected: 0}),
  }),
};
