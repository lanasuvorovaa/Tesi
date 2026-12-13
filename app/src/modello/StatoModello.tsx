/**
 * Stato del modello condiviso da tutte le schermate: un solo modello caricato
 * alla volta, perché sul telefono occupa più di 1 GB di memoria.
 */
import React, {createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState} from 'react';
import {caricaModello, IMPOSTAZIONI_PREDEFINITE, ImpostazioniModello, ModelloCaricato, rilasciaModello} from './llm';

export type Stato = 'non caricato' | 'in caricamento' | 'pronto' | 'errore';

interface ValoreStato {
  stato: Stato;
  progresso: number;
  modello: ModelloCaricato | null;
  errore: string | null;
  impostazioni: ImpostazioniModello;
  carica: (impostazioni?: ImpostazioniModello) => Promise<void>;
  rilascia: () => Promise<void>;
}

const Contesto = createContext<ValoreStato | null>(null);

export function ProviderModello({children}: {children: ReactNode}) {
  const [stato, setStato] = useState<Stato>('non caricato');
  const [progresso, setProgresso] = useState(0);
  const [modello, setModello] = useState<ModelloCaricato | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [impostazioni, setImpostazioni] = useState(IMPOSTAZIONI_PREDEFINITE);
  const attuale = useRef<ModelloCaricato | null>(null);

  const rilascia = useCallback(async () => {
    const m = attuale.current;
    attuale.current = null;
    setModello(null);
    setStato('non caricato');
    await rilasciaModello(m);
  }, []);

  const carica = useCallback(
    async (nuove: ImpostazioniModello = IMPOSTAZIONI_PREDEFINITE) => {
      await rilascia();
      setImpostazioni(nuove);
      setErrore(null);
      setProgresso(0);
      setStato('in caricamento');
      try {
        const m = await caricaModello(nuove, setProgresso);
        attuale.current = m;
        setModello(m);
        setStato('pronto');
      } catch (e) {
        setErrore(e instanceof Error ? e.message : String(e));
        setStato('errore');
      }
    },
    [rilascia],
  );

  const valore = useMemo(
    () => ({stato, progresso, modello, errore, impostazioni, carica, rilascia}),
    [stato, progresso, modello, errore, impostazioni, carica, rilascia],
  );
  return <Contesto.Provider value={valore}>{children}</Contesto.Provider>;
}

export function useModello(): ValoreStato {
  const v = useContext(Contesto);
  if (!v) {
    throw new Error('useModello va usato dentro ProviderModello');
  }
  return v;
}
