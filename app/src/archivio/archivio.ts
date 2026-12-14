/**
 * Archivio locale (T3.4): note, analisi, proposte, attività ed eventi.
 *
 * Regole che dipendono dall'archivio:
 * - niente viene creato senza conferma: un elemento nasce solo da una proposta accettata,
 * - controllo dei duplicati: le attività e gli eventi aperti diventano lo snapshot che il
 *   gate Z confronta con il frammento (motivo DUPLICATE_IN_SNAPSHOT),
 * - una proposta rifiutata non viene riproposta per la stessa nota,
 * - livello di proattività (T3.8): «normale» mostra proposte e richieste di chiarimento,
 *   «esplicite» solo le proposte sicure, «spenta» non analizza le note,
 * - prudenza: dopo RIFIUTI_PER_PRUDENZA rifiuti di fila dello stesso tipo, per quel tipo si
 *   mostrano solo le proposte sicure, finché la persona non ne accetta una.
 *
 * Registro delle decisioni (T3.5): ogni analisi resta salvata con il risultato completo, la
 * risposta della persona (accettata, modificata, rifiutata) e gli eventuali commenti.
 * registro() ne fa una copia senza il testo delle note, da esportare per il test con utenti.
 */
import {ExistingItem} from '../pipeline/gateZ';
import {Uc01Result} from '../pipeline/uc01';
import {Db, Riga} from './db';
import {migra} from './schema';

export type Tipo = 'TASK' | 'EVENT';
export type StatoProposta = 'in attesa' | 'accettata' | 'rifiutata' | 'non mostrata';
export type StatoElemento = 'aperto' | 'fatto' | 'eliminato';

export interface Nota {
  id: number;
  testo: string;
  creata: string;
  modificata: string;
  /** Proposte ancora senza risposta (al massimo una per analisi). */
  proposteInAttesa: number;
  elementi: number;
}

export interface Proposta {
  id: number;
  analisiId: number;
  notaId: number;
  candidato: string;
  frammento: string;
  tipo: Tipo;
  livello: 'PROPOSE' | 'CLARIFY';
  stato: StatoProposta;
  motivo: string | null;
  creata: string;
  rispostaIl: string | null;
  /** Accettata dopo aver cambiato titolo, tipo o data. */
  modificata: boolean;
}

export type Giudizio = 'utile' | 'sbagliata' | 'mancava qualcosa';

export interface Commento {
  id: number;
  analisiId: number;
  propostaId: number | null;
  giudizio: Giudizio | null;
  testo: string | null;
  creato: string;
}

/** Conteggi per il test con gli utenti. */
export interface Statistiche {
  analisi: number;
  proposteMostrate: number;
  accettate: number;
  modificate: number;
  rifiutate: number;
  inAttesa: number;
  nonMostrate: Record<string, number>;
  commenti: Record<Giudizio | 'solo testo', number>;
}

export interface Elemento {
  id: number;
  notaId: number;
  propostaId: number | null;
  tipo: Tipo;
  titolo: string;
  frammento: string;
  scadenza: string | null;
  stato: StatoElemento;
  creato: string;
  completatoIl: string | null;
}

/** Correzioni che la persona può fare prima di accettare (pagina «Modifica»). */
export interface Modifiche {
  titolo?: string;
  tipo?: Tipo;
  scadenza?: string | null;
}

/** Il motivo salvato quando una proposta non viene mostrata perché già rifiutata. */
export const GIA_RIFIUTATA = 'GIA_RIFIUTATA_PER_QUESTA_NOTA';
/** Richiesta di chiarimento non mostrata perché la persona vuole solo le cose esplicite. */
export const SOLO_ESPLICITE = 'SOLO_COSE_ESPLICITE';
/** Richiesta di chiarimento non mostrata dopo troppi rifiuti dello stesso tipo. */
export const PRUDENZA = 'PRUDENZA_DOPO_RIFIUTI';

export type Proattivita = 'normale' | 'esplicite' | 'spenta';
export const PROATTIVITA: Proattivita[] = ['normale', 'esplicite', 'spenta'];
export const RIFIUTI_PER_PRUDENZA = 3;

/** Confronto tollerante tra frammenti: maiuscole e spazi non contano. */
export function stessoFrammento(a: string, b: string): boolean {
  const n = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  return n(a) === n(b);
}

const num = (v: unknown) => Number(v);
const str = (v: unknown) => (v === null || v === undefined ? null : String(v));

function aProposta(r: Riga): Proposta {
  return {
    id: num(r.id),
    analisiId: num(r.analisi_id),
    notaId: num(r.nota_id),
    candidato: String(r.candidato),
    frammento: String(r.frammento),
    tipo: r.tipo as Tipo,
    livello: r.livello as Proposta['livello'],
    stato: r.stato as StatoProposta,
    motivo: str(r.motivo),
    creata: String(r.creata),
    rispostaIl: str(r.risposta_il),
    modificata: num(r.modificata ?? 0) === 1,
  };
}

function aCommento(r: Riga): Commento {
  return {
    id: num(r.id),
    analisiId: num(r.analisi_id),
    propostaId: r.proposta_id === null ? null : num(r.proposta_id),
    giudizio: str(r.giudizio) as Giudizio | null,
    testo: str(r.testo),
    creato: String(r.creato),
  };
}

const GIUDIZI: Giudizio[] = ['utile', 'sbagliata', 'mancava qualcosa'];

function aElemento(r: Riga): Elemento {
  return {
    id: num(r.id),
    notaId: num(r.nota_id),
    propostaId: r.proposta_id === null ? null : num(r.proposta_id),
    tipo: r.tipo as Tipo,
    titolo: String(r.titolo),
    frammento: String(r.frammento),
    scadenza: str(r.scadenza),
    stato: r.stato as StatoElemento,
    creato: String(r.creato),
    completatoIl: str(r.completato_il),
  };
}

export interface RegistroEsportato {
  formato: 'offhand-registro';
  versione: 1;
  esportato: string;
  statistiche: Statistiche;
  analisi: Array<{
    id: number;
    nota: number;
    quando: string;
    origine: string;
    proattivita: string | null;
    ms: number | null;
    chiamateModello: number;
    errori: number;
    candidati: Array<{tipo: string; intenzione: string; gate: string; motivi: string[]; scelto: boolean}>;
    proposta: {
      tipo: Tipo;
      livello: Proposta['livello'];
      stato: StatoProposta;
      motivo: string | null;
      modificata: boolean;
      secondiAllaRisposta: number | null;
    } | null;
    commenti: Array<{giudizio: Giudizio | null; testo: string | null; sullaProposta: boolean; quando: string}>;
  }>;
}

export class Archivio {
  private constructor(private db: Db, private adesso: () => string) {}

  /** Apre l'archivio e porta lo schema all'ultima versione. */
  static async apri(db: Db, adesso: () => string = () => new Date().toISOString()): Promise<Archivio> {
    await db.esegui('PRAGMA foreign_keys = ON');
    await migra(db);
    return new Archivio(db, adesso);
  }

  // ------------------------------------------------------------------ note

  async creaNota(testo: string): Promise<number> {
    const t = this.adesso();
    const r = await this.db.esegui('INSERT INTO note (testo, creata, modificata) VALUES (?, ?, ?)', [testo, t, t]);
    return r.idInserito as number;
  }

  async modificaNota(id: number, testo: string): Promise<void> {
    await this.db.esegui('UPDATE note SET testo = ?, modificata = ? WHERE id = ? AND eliminata = 0', [testo, this.adesso(), id]);
  }

  /**
   * Elimina la nota (resta nel database come eliminata, per il registro).
   * Le proposte in attesa non hanno più senso: diventano «non mostrate».
   */
  async eliminaNota(id: number): Promise<void> {
    await this.db.transazione(async () => {
      await this.db.esegui('UPDATE note SET eliminata = 1, modificata = ? WHERE id = ?', [this.adesso(), id]);
      await this.db.esegui(
        "UPDATE proposte SET stato = 'non mostrata', motivo = 'NOTA_ELIMINATA' WHERE nota_id = ? AND stato = 'in attesa'",
        [id],
      );
    });
  }

  async nota(id: number): Promise<Nota | null> {
    const r = await this.elencoInterno('n.id = ?', [id]);
    return r[0] ?? null;
  }

  /** Note non eliminate, dalla più recente. `cerca` filtra sul testo, senza distinguere le maiuscole. */
  async elencoNote(cerca?: string): Promise<Nota[]> {
    const q = cerca?.trim();
    return q ? this.elencoInterno("n.testo LIKE ? ESCAPE '\\'", ['%' + q.replace(/[\\%_]/g, m => '\\' + m) + '%']) : this.elencoInterno('1 = 1', []);
  }

  private async elencoInterno(filtro: string, parametri: (string | number)[]): Promise<Nota[]> {
    const r = await this.db.esegui(
      `SELECT n.id, n.testo, n.creata, n.modificata,
        (SELECT COUNT(*) FROM proposte p WHERE p.nota_id = n.id AND p.stato = 'in attesa') AS in_attesa,
        (SELECT COUNT(*) FROM elementi e WHERE e.nota_id = n.id AND e.stato != 'eliminato') AS elementi
       FROM note n WHERE n.eliminata = 0 AND ${filtro}
       ORDER BY n.modificata DESC, n.id DESC`,
      parametri,
    );
    return r.righe.map(x => ({
      id: num(x.id),
      testo: String(x.testo),
      creata: String(x.creata),
      modificata: String(x.modificata),
      proposteInAttesa: num(x.in_attesa),
      elementi: num(x.elementi),
    }));
  }

  // --------------------------------------------------------------- analisi

  /** Attività ed eventi aperti, nella forma che il gate Z usa per il controllo dei duplicati. */
  async esistentiPerZ(): Promise<ExistingItem[]> {
    const r = await this.db.esegui("SELECT tipo, titolo, frammento FROM elementi WHERE stato = 'aperto' ORDER BY id");
    return r.righe.map(x => ({
      kind: x.tipo as Tipo,
      title: String(x.titolo),
      aliases: x.frammento !== x.titolo ? [String(x.frammento)] : [],
    }));
  }

  /**
   * Salva il risultato della pipeline per una nota e, se c'è un popup, la proposta.
   * Restituisce la proposta da mostrare, oppure null se non c'è niente da mostrare
   * (nessun popup, oppure lo stesso frammento era già stato rifiutato per questa nota).
   */
  async registraAnalisi(
    notaId: number,
    risultato: Uc01Result,
    info: {origine: string; ms?: number},
  ): Promise<{analisiId: number; proposta: Proposta | null; nonMostrata: string | null}> {
    const proattivita = await this.proattivita();
    if (proattivita === 'spenta') {
      throw new Error("L'assistente è spento: la nota non va analizzata.");
    }
    return this.db.transazione(async () => {
      const t = this.adesso();
      const a = await this.db.esegui(
        'INSERT INTO analisi (nota_id, testo, creata, origine, ms, risultato, proattivita) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [notaId, risultato.note, t, info.origine, info.ms ?? null, JSON.stringify(risultato), proattivita],
      );
      const analisiId = a.idInserito as number;
      const p = risultato.popup;
      if (!p || (p.kind !== 'TASK' && p.kind !== 'EVENT') || (p.sandbox_gate !== 'PROPOSE' && p.sandbox_gate !== 'CLARIFY')) {
        return {analisiId, proposta: null, nonMostrata: null};
      }
      // Una nuova analisi sostituisce le proposte rimaste senza risposta per la stessa nota.
      await this.db.esegui(
        "UPDATE proposte SET stato = 'non mostrata', motivo = 'SOSTITUITA_DA_NUOVA_ANALISI' WHERE nota_id = ? AND stato = 'in attesa'",
        [notaId],
      );
      const rifiutate = await this.db.esegui("SELECT frammento FROM proposte WHERE nota_id = ? AND stato = 'rifiutata'", [notaId]);
      // Il primo motivo che vale decide: già rifiutata, poi livello scelto, poi prudenza.
      let motivo: string | null = null;
      if (rifiutate.righe.some(x => stessoFrammento(String(x.frammento), p.evidence))) {
        motivo = GIA_RIFIUTATA;
      } else if (p.sandbox_gate === 'CLARIFY' && proattivita === 'esplicite') {
        motivo = SOLO_ESPLICITE;
      } else if (p.sandbox_gate === 'CLARIFY' && (await this.prudente(p.kind))) {
        motivo = PRUDENZA;
      }
      const ins = await this.db.esegui(
        `INSERT INTO proposte (analisi_id, nota_id, candidato, frammento, tipo, livello, stato, motivo, creata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          analisiId,
          notaId,
          p.id,
          p.evidence,
          p.kind,
          p.sandbox_gate,
          motivo ? 'non mostrata' : 'in attesa',
          motivo,
          t,
        ],
      );
      return {analisiId, proposta: motivo ? null : await this.proposta(ins.idInserito as number), nonMostrata: motivo};
    });
  }

  /** Vero se le ultime RIFIUTI_PER_PRUDENZA risposte a proposte di questo tipo sono tutte rifiuti. */
  async prudente(tipo: Tipo): Promise<boolean> {
    const r = await this.db.esegui(
      `SELECT stato FROM proposte WHERE tipo = ? AND stato IN ('accettata','rifiutata')
       ORDER BY risposta_il DESC, id DESC LIMIT ?`,
      [tipo, RIFIUTI_PER_PRUDENZA],
    );
    return r.righe.length === RIFIUTI_PER_PRUDENZA && r.righe.every(x => x.stato === 'rifiutata');
  }

  // ------------------------------------------------------------ impostazioni

  async proattivita(): Promise<Proattivita> {
    const r = await this.db.esegui("SELECT valore FROM impostazioni WHERE chiave = 'proattivita'");
    const v = str(r.righe[0]?.valore) as Proattivita | null;
    return v && PROATTIVITA.includes(v) ? v : 'normale';
  }

  async impostaProattivita(v: Proattivita): Promise<void> {
    if (!PROATTIVITA.includes(v)) {
      throw new Error(`Livello di proattività non valido: ${v}`);
    }
    await this.db.esegui(
      "INSERT INTO impostazioni (chiave, valore) VALUES ('proattivita', ?) ON CONFLICT(chiave) DO UPDATE SET valore = excluded.valore",
      [v],
    );
  }

  async proposta(id: number): Promise<Proposta | null> {
    const r = await this.db.esegui('SELECT * FROM proposte WHERE id = ?', [id]);
    return r.righe[0] ? aProposta(r.righe[0]) : null;
  }

  async proposteDellaNota(notaId: number): Promise<Proposta[]> {
    const r = await this.db.esegui('SELECT * FROM proposte WHERE nota_id = ? ORDER BY id', [notaId]);
    return r.righe.map(aProposta);
  }

  /** Ultimo risultato della pipeline per una nota (per «Come ho deciso»). */
  async ultimaAnalisi(notaId: number): Promise<Uc01Result | null> {
    const r = await this.db.esegui('SELECT risultato FROM analisi WHERE nota_id = ? ORDER BY id DESC LIMIT 1', [notaId]);
    return r.righe[0] ? (JSON.parse(String(r.righe[0].risultato)) as Uc01Result) : null;
  }

  /** Ultima analisi di una nota con il suo id e i commenti già lasciati. */
  async analisiRecente(notaId: number): Promise<{id: number; risultato: Uc01Result; commenti: Commento[]} | null> {
    const r = await this.db.esegui('SELECT id, risultato FROM analisi WHERE nota_id = ? ORDER BY id DESC LIMIT 1', [notaId]);
    if (!r.righe[0]) {
      return null;
    }
    const id = num(r.righe[0].id);
    return {id, risultato: JSON.parse(String(r.righe[0].risultato)) as Uc01Result, commenti: await this.commentiDellAnalisi(id)};
  }

  // -------------------------------------------------------------- commenti

  /**
   * Commento su un'analisi: sulla proposta mostrata (propostaId) oppure, se non c'era,
   * sul fatto che l'assistente sia rimasto in silenzio. Serve almeno il giudizio o il testo.
   */
  async commenta(analisiId: number, c: {giudizio?: Giudizio | null; testo?: string | null; propostaId?: number | null}): Promise<Commento> {
    const testo = c.testo?.trim() || null;
    const giudizio = c.giudizio ?? null;
    if (!giudizio && !testo) {
      throw new Error('Il commento è vuoto.');
    }
    if (giudizio && !GIUDIZI.includes(giudizio)) {
      throw new Error(`Giudizio non valido: ${giudizio}`);
    }
    const a = await this.db.esegui('SELECT id FROM analisi WHERE id = ?', [analisiId]);
    if (!a.righe[0]) {
      throw new Error(`Analisi ${analisiId} inesistente.`);
    }
    const propostaId = c.propostaId ?? null;
    if (propostaId !== null) {
      const p = await this.proposta(propostaId);
      if (!p || p.analisiId !== analisiId) {
        throw new Error(`La proposta ${propostaId} non appartiene all'analisi ${analisiId}.`);
      }
    }
    const ins = await this.db.esegui(
      'INSERT INTO commenti (analisi_id, proposta_id, giudizio, testo, creato) VALUES (?, ?, ?, ?, ?)',
      [analisiId, propostaId, giudizio, testo, this.adesso()],
    );
    const r = await this.db.esegui('SELECT * FROM commenti WHERE id = ?', [ins.idInserito as number]);
    return aCommento(r.righe[0]);
  }

  async commentiDellAnalisi(analisiId: number): Promise<Commento[]> {
    const r = await this.db.esegui('SELECT * FROM commenti WHERE analisi_id = ? ORDER BY id', [analisiId]);
    return r.righe.map(aCommento);
  }

  // -------------------------------------------------------------- registro

  async statistiche(): Promise<Statistiche> {
    const conta = async (sql: string) => num((await this.db.esegui(sql)).righe[0].n);
    const nonMostrate: Record<string, number> = {};
    const nm = await this.db.esegui(
      "SELECT COALESCE(motivo, 'senza motivo') AS motivo, COUNT(*) AS n FROM proposte WHERE stato = 'non mostrata' GROUP BY motivo ORDER BY motivo",
    );
    for (const x of nm.righe) {
      nonMostrate[String(x.motivo)] = num(x.n);
    }
    const commenti: Statistiche['commenti'] = {utile: 0, sbagliata: 0, 'mancava qualcosa': 0, 'solo testo': 0};
    const cm = await this.db.esegui("SELECT COALESCE(giudizio, 'solo testo') AS g, COUNT(*) AS n FROM commenti GROUP BY g");
    for (const x of cm.righe) {
      commenti[String(x.g) as keyof Statistiche['commenti']] = num(x.n);
    }
    return {
      analisi: await conta('SELECT COUNT(*) AS n FROM analisi'),
      proposteMostrate: await conta("SELECT COUNT(*) AS n FROM proposte WHERE stato != 'non mostrata'"),
      accettate: await conta("SELECT COUNT(*) AS n FROM proposte WHERE stato = 'accettata'"),
      modificate: await conta("SELECT COUNT(*) AS n FROM proposte WHERE stato = 'accettata' AND modificata = 1"),
      rifiutate: await conta("SELECT COUNT(*) AS n FROM proposte WHERE stato = 'rifiutata'"),
      inAttesa: await conta("SELECT COUNT(*) AS n FROM proposte WHERE stato = 'in attesa'"),
      nonMostrate,
      commenti,
    };
  }

  /**
   * Il registro delle decisioni da esportare. Contiene per ogni analisi le scelte della
   * pipeline (tipo, intenzione, esito di Z con i motivi, selezione), la risposta e i commenti.
   * Non contiene il testo delle note, i frammenti estratti, i titoli né i messaggi di errore,
   * che possono riportare parti della nota.
   */
  async registro(): Promise<RegistroEsportato> {
    const analisi = await this.db.esegui('SELECT * FROM analisi ORDER BY id');
    const proposte = (await this.db.esegui('SELECT * FROM proposte ORDER BY id')).righe.map(aProposta);
    const commenti = (await this.db.esegui('SELECT * FROM commenti ORDER BY id')).righe.map(aCommento);
    const secondi = (da: string, a: string | null) => (a ? Math.round((Date.parse(a) - Date.parse(da)) / 1000) : null);
    return {
      formato: 'offhand-registro',
      versione: 1,
      esportato: this.adesso(),
      statistiche: await this.statistiche(),
      analisi: analisi.righe.map(x => {
        const id = num(x.id);
        const r = JSON.parse(String(x.risultato)) as Uc01Result;
        const scelta = r.variants?.['S2-V'];
        const p = proposte.find(y => y.analisiId === id) ?? null;
        return {
          id,
          nota: num(x.nota_id),
          quando: String(x.creata),
          origine: String(x.origine),
          proattivita: str(x.proattivita),
          ms: x.ms === null ? null : num(x.ms),
          chiamateModello: r.modelCalls,
          errori: r.errors.length,
          candidati: r.candidates.map((c, i) => ({
            tipo: c.kind,
            intenzione: c.intent,
            gate: c.sandbox_gate,
            motivi: Array.from(new Set([...c.sandbox_reasons, ...(scelta?.diagnostics[i]?.reject_reasons ?? [])])),
            scelto: scelta?.diagnostics[i]?.selected ?? false,
          })),
          proposta: p && {
            tipo: p.tipo,
            livello: p.livello,
            stato: p.stato,
            motivo: p.motivo,
            modificata: p.modificata,
            secondiAllaRisposta: secondi(p.creata, p.rispostaIl),
          },
          commenti: commenti
            .filter(c => c.analisiId === id)
            .map(c => ({giudizio: c.giudizio, testo: c.testo, sullaProposta: c.propostaId !== null, quando: c.creato})),
        };
      }),
    };
  }

  // -------------------------------------------------------------- risposte

  /** La persona accetta: la proposta diventa un'attività o un evento. Restituisce l'elemento creato. */
  async accetta(propostaId: number, modifiche: Modifiche = {}): Promise<Elemento> {
    return this.db.transazione(async () => {
      const p = await this.propostaInAttesa(propostaId);
      const t = this.adesso();
      const titolo = modifiche.titolo?.trim() || p.frammento;
      // Una maiuscola o uno spazio in più non contano come modifica.
      const modificata =
        !stessoFrammento(titolo, p.frammento) ||
        (modifiche.tipo !== undefined && modifiche.tipo !== p.tipo) ||
        (modifiche.scadenza !== undefined && modifiche.scadenza !== null);
      await this.db.esegui("UPDATE proposte SET stato = 'accettata', risposta_il = ?, modificata = ? WHERE id = ?", [
        t,
        modificata ? 1 : 0,
        propostaId,
      ]);
      const ins = await this.db.esegui(
        `INSERT INTO elementi (nota_id, proposta_id, tipo, titolo, frammento, scadenza, stato, creato)
         VALUES (?, ?, ?, ?, ?, ?, 'aperto', ?)`,
        [p.notaId, p.id, modifiche.tipo ?? p.tipo, titolo, p.frammento, modifiche.scadenza ?? null, t],
      );
      return (await this.elemento(ins.idInserito as number)) as Elemento;
    });
  }

  async rifiuta(propostaId: number): Promise<void> {
    await this.propostaInAttesa(propostaId);
    await this.db.esegui("UPDATE proposte SET stato = 'rifiutata', risposta_il = ? WHERE id = ?", [this.adesso(), propostaId]);
  }

  private async propostaInAttesa(id: number): Promise<Proposta> {
    const p = await this.proposta(id);
    if (!p) {
      throw new Error(`Proposta ${id} inesistente.`);
    }
    if (p.stato !== 'in attesa') {
      throw new Error(`Proposta ${id} non più in attesa (${p.stato}).`);
    }
    return p;
  }

  // -------------------------------------------------------------- elementi

  async elemento(id: number): Promise<Elemento | null> {
    const r = await this.db.esegui('SELECT * FROM elementi WHERE id = ?', [id]);
    return r.righe[0] ? aElemento(r.righe[0]) : null;
  }

  /** Elementi con lo stato indicato. Prima quelli con scadenza (la più vicina), poi senza, dal più recente. */
  async elementi(stato: StatoElemento = 'aperto'): Promise<Elemento[]> {
    const r = await this.db.esegui(
      'SELECT * FROM elementi WHERE stato = ? ORDER BY scadenza IS NULL, scadenza, id DESC',
      [stato],
    );
    return r.righe.map(aElemento);
  }

  async segnaFatto(id: number): Promise<void> {
    await this.db.esegui("UPDATE elementi SET stato = 'fatto', completato_il = ? WHERE id = ? AND stato = 'aperto'", [this.adesso(), id]);
  }

  async riapri(id: number): Promise<void> {
    await this.db.esegui("UPDATE elementi SET stato = 'aperto', completato_il = NULL WHERE id = ? AND stato = 'fatto'", [id]);
  }

  async modificaElemento(id: number, m: Modifiche): Promise<void> {
    const e = await this.elemento(id);
    if (!e) {
      return;
    }
    await this.db.esegui('UPDATE elementi SET titolo = ?, tipo = ?, scadenza = ? WHERE id = ?', [
      m.titolo?.trim() || e.titolo,
      m.tipo ?? e.tipo,
      m.scadenza === undefined ? e.scadenza : m.scadenza,
      id,
    ]);
  }

  async eliminaElemento(id: number): Promise<void> {
    await this.db.esegui("UPDATE elementi SET stato = 'eliminato' WHERE id = ?", [id]);
  }

  // ----------------------------------------------------------------- privacy

  /** Cancella tutto (Impostazioni → cancella i dati). */
  async cancellaTutto(): Promise<void> {
    await this.db.transazione(async () => {
      for (const t of ['commenti', 'elementi', 'proposte', 'analisi', 'note']) {
        await this.db.esegui(`DELETE FROM ${t}`);
      }
    });
  }
}
