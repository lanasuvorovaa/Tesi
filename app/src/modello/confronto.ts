/**
 * Confronto Mac contro telefono (T2.2).
 *
 * Ripete sul telefono, con llama.rn, le stesse chiamate registrate sul Mac con il
 * runtime congelato (riferimento_mac.json) e confronta risposta per risposta.
 * Le risposte possono differire anche con temperature 0: cambiano la versione di
 * llama.cpp e il processore (x86 contro ARM). Il confronto serve a misurarlo.
 */
import {analyzeNote, ChatRequest, LlmCall} from '../pipeline/uc01';
import {MisuraChiamata} from './llm';

export interface ChiamataMac {
  schema: ChatRequest['schemaName'];
  user: string;
  raw: string | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  ms: number;
  error: string | null;
}

export interface CasoMac {
  id: string;
  nota: string;
  ms_totali: number;
  chiamate: ChiamataMac[];
  quotes: string[];
  errori: string[];
}

export interface RiferimentoMac {
  meta: Record<string, unknown>;
  casi: CasoMac[];
}

export interface EsitoCaso {
  id: string;
  /** Tutte le chiamate hanno la stessa domanda e la stessa risposta del Mac. */
  identico: boolean;
  chiamateUguali: number;
  chiamateTelefono: number;
  chiamateMac: number;
  /** Stessi frammenti accettati, anche se il testo grezzo differisce. */
  stessiFrammenti: boolean;
  msTelefono: number;
  msMac: number;
  primaDifferenza: string | null;
  misure: MisuraChiamata[];
}

export interface Riepilogo {
  note: number;
  noteIdentiche: number;
  noteConStessiFrammenti: number;
  chiamate: number;
  chiamateUguali: number;
  msMedianaTelefono: number;
  msMedianaMac: number;
  tokenGeneratiAlSecondo: number;
  tokenPromptAlSecondo: number;
}

function mediana(v: number[]): number {
  if (v.length === 0) {
    return 0;
  }
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export async function confrontaCaso(
  caso: CasoMac,
  creaLlm: (misure: MisuraChiamata[]) => LlmCall,
): Promise<EsitoCaso> {
  const misure: MisuraChiamata[] = [];
  const base = creaLlm(misure);
  const fatte: Array<{user: string; raw: string}> = [];
  const llm: LlmCall = async req => {
    const raw = await base(req);
    fatte.push({user: req.user, raw});
    return raw;
  };
  const t0 = Date.now();
  let quotes: string[] = [];
  let errore: string | null = null;
  try {
    quotes = (await analyzeNote(caso.nota, llm)).quotes;
  } catch (e) {
    errore = String(e);
  }
  const msTelefono = Date.now() - t0;

  let uguali = 0;
  let primaDifferenza: string | null = errore;
  const n = Math.max(fatte.length, caso.chiamate.length);
  for (let i = 0; i < n; i++) {
    const t = fatte[i];
    const m = caso.chiamate[i];
    if (t && m && t.user === m.user && t.raw === m.raw) {
      uguali++;
    } else if (primaDifferenza === null) {
      primaDifferenza = !t
        ? `chiamata ${i + 1}: manca sul telefono`
        : !m
          ? `chiamata ${i + 1}: in più sul telefono`
          : t.user !== m.user
            ? `chiamata ${i + 1}: domanda diversa`
            : `chiamata ${i + 1}: Mac ${JSON.stringify(m.raw)} · telefono ${JSON.stringify(t.raw)}`;
    }
  }
  return {
    id: caso.id,
    identico: uguali === n && errore === null,
    chiamateUguali: uguali,
    chiamateTelefono: fatte.length,
    chiamateMac: caso.chiamate.length,
    stessiFrammenti: JSON.stringify(quotes) === JSON.stringify(caso.quotes),
    msTelefono,
    msMac: caso.ms_totali,
    primaDifferenza,
    misure,
  };
}

export function riepiloga(esiti: EsitoCaso[], rif: RiferimentoMac): Riepilogo {
  const misure = esiti.flatMap(e => e.misure);
  const somma = (f: (m: MisuraChiamata) => number) => misure.reduce((a, m) => a + f(m), 0);
  const ids = new Set(esiti.map(e => e.id));
  return {
    note: esiti.length,
    noteIdentiche: esiti.filter(e => e.identico).length,
    noteConStessiFrammenti: esiti.filter(e => e.stessiFrammenti).length,
    chiamate: esiti.reduce((a, e) => a + Math.max(e.chiamateTelefono, e.chiamateMac), 0),
    chiamateUguali: esiti.reduce((a, e) => a + e.chiamateUguali, 0),
    msMedianaTelefono: mediana(esiti.map(e => e.msTelefono)),
    msMedianaMac: mediana(rif.casi.filter(c => ids.has(c.id)).map(c => c.ms_totali)),
    // Media pesata sui token, come nei log di llama-server.
    tokenGeneratiAlSecondo: somma(m => m.tokenGenerati) / Math.max(1, somma(m => m.tokenGenerati / Math.max(m.tokenGeneratiAlSecondo, 1e-9))),
    tokenPromptAlSecondo: somma(m => m.tokenPrompt) / Math.max(1, somma(m => m.tokenPrompt / Math.max(m.tokenPromptAlSecondo, 1e-9))),
  };
}
