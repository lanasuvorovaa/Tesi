/**
 * Archivio condiviso dalle schermate. Si apre una volta all'avvio dell'app.
 * `versione` cambia a ogni modifica, così le schermate sanno quando ricaricare i dati.
 */
import React, {createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {Archivio} from './archivio';
import {apriDbOpSqlite} from './dbOpSqlite';

interface ValoreArchivio {
  archivio: Archivio | null;
  errore: string | null;
  versione: number;
  /** Da chiamare dopo ogni modifica all'archivio. */
  aggiornato: () => void;
}

const Contesto = createContext<ValoreArchivio | null>(null);

export function ProviderArchivio({children}: {children: ReactNode}) {
  const [archivio, setArchivio] = useState<Archivio | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [versione, setVersione] = useState(0);

  useEffect(() => {
    Archivio.apri(apriDbOpSqlite())
      .then(setArchivio)
      .catch(e => setErrore(e instanceof Error ? e.message : String(e)));
  }, []);

  const aggiornato = useCallback(() => setVersione(v => v + 1), []);
  const valore = useMemo(() => ({archivio, errore, versione, aggiornato}), [archivio, errore, versione, aggiornato]);
  return <Contesto.Provider value={valore}>{children}</Contesto.Provider>;
}

export function useArchivio(): ValoreArchivio {
  const v = useContext(Contesto);
  if (!v) {
    throw new Error('useArchivio va usato dentro ProviderArchivio');
  }
  return v;
}
