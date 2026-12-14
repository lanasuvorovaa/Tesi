/**
 * Letture dall'archivio condivise dalle schermate Note, Attività e Calendario.
 */
import {useCallback, useEffect, useState} from 'react';
import {Elemento, Nota, Tipo} from '../archivio/archivio';
import {useArchivio} from '../archivio/StatoArchivio';
import {Ruolo} from '../ui/tema';

export interface DatiArchivio {
  note: Nota[];
  aperti: Elemento[];
  fatti: Elemento[];
  /** Testo di ogni nota, per scrivere «da …» sotto un'attività. */
  testoNota: Map<number, string>;
  /** Tipi degli elementi nati da ogni nota, per dare il colore al blocco. */
  tipiNota: Map<number, Set<Tipo>>;
}

const VUOTI: DatiArchivio = {note: [], aperti: [], fatti: [], testoNota: new Map(), tipiNota: new Map()};

export function useDatiArchivio(): DatiArchivio & {pronto: boolean} {
  const {archivio, versione} = useArchivio();
  const [dati, setDati] = useState<DatiArchivio>(VUOTI);
  const [pronto, setPronto] = useState(false);

  const carica = useCallback(async () => {
    if (!archivio) {
      return;
    }
    const [note, aperti, fatti] = await Promise.all([archivio.elencoNote(), archivio.elementi('aperto'), archivio.elementi('fatto')]);
    const tipiNota = new Map<number, Set<Tipo>>();
    for (const e of [...aperti, ...fatti]) {
      const t = tipiNota.get(e.notaId) ?? new Set<Tipo>();
      t.add(e.tipo);
      tipiNota.set(e.notaId, t);
    }
    setDati({note, aperti, fatti, testoNota: new Map(note.map(n => [n.id, n.testo])), tipiNota});
    setPronto(true);
  }, [archivio]);

  useEffect(() => {
    carica().catch(() => setPronto(true));
  }, [carica, versione]);

  return {...dati, pronto};
}

/** Il colore di una nota: evento, attività o nota libera. */
export function ruoloNota(tipi: Set<Tipo> | undefined): Exclude<Ruolo, 'assistant'> {
  if (tipi?.has('EVENT')) {
    return 'event';
  }
  if (tipi?.has('TASK')) {
    return 'task';
  }
  return 'note';
}

const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

/** «oggi», «ieri» o «14 dic», da una data ISO dell'archivio. */
export function quando(iso: string, adesso: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  const giorno = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((giorno(adesso) - giorno(d)) / 86400000);
  if (diff === 0) {
    return 'oggi';
  }
  if (diff === 1) {
    return 'ieri';
  }
  return `${d.getDate()} ${MESI[d.getMonth()]}`;
}

/** Inizio della nota, per citarla in una riga. */
export function citazione(testo: string | undefined, max = 32): string {
  if (!testo) {
    return '';
  }
  const t = testo.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
