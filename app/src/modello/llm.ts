/**
 * Collegamento tra la pipeline UC-01 e il modello sul telefono (llama.rn).
 *
 * Riproduce la configurazione degli esperimenti sul Mac:
 * - server: `llama-server -m qwen3-1.7b-q4.gguf -c 4096 -t 6 -ngl 0` (solo CPU)
 * - richiesta: temperature 0, seed 42, max_tokens 350, enable_thinking false,
 *   response_format json_schema strict (constrained_api.py)
 * - risposta usata dalla pipeline: `choices[0].message.content`
 *
 * La pipeline non dipende da questo file: riceve solo una funzione `LlmCall`.
 */
import {initLlama, LlamaContext} from 'llama.rn';
import {ChatRequest, LlmCall, PARAMETRI_GENERAZIONE} from '../pipeline/uc01';

export const NOME_FILE_MODELLO = 'qwen3-1.7b-q4.gguf';

/**
 * Cartella dei file dell'app sulla memoria del telefono. Ci si arriva con
 * `adb push` senza permessi speciali e il file viene cancellato se si disinstalla l'app.
 */
export const CARTELLA_MODELLI = '/sdcard/Android/data/com.assistentenote/files';

export interface ImpostazioniModello {
  percorso: string;
  /** Contesto del server sul Mac. */
  n_ctx: number;
  n_threads: number;
  /** 0 = solo CPU, come sul Mac. */
  n_gpu_layers: number;
}

export const IMPOSTAZIONI_PREDEFINITE: ImpostazioniModello = {
  percorso: `${CARTELLA_MODELLI}/${NOME_FILE_MODELLO}`,
  n_ctx: 4096,
  // Sul Mac erano 6. Sul telefono uso 4 thread: se i thread del modello occupano tutti
  // i core, competono con l'interfaccia e con Android e la generazione crolla
  // (sull'emulatore con 6 core: da circa 1 a 0,03 token al secondo).
  n_threads: 4,
  n_gpu_layers: 0,
};

/** Misure di una singola chiamata, per la tabella Mac contro telefono. */
export interface MisuraChiamata {
  schema: ChatRequest['schemaName'];
  ms: number;
  tokenPrompt: number;
  tokenGenerati: number;
  tokenPromptAlSecondo: number;
  tokenGeneratiAlSecondo: number;
  interrotta: boolean;
  troncataAlLimite: boolean;
  /** La risposta è stata ricavata da `text` togliendo il prefisso del template. */
  prefissoTolto: boolean;
}

export interface InfoModello {
  caricamentoMs: number;
  descrizione: string;
  dimensione: number;
  parametri: number;
  gpu: boolean;
  motivoNoGpu: string;
  sistema: string;
}

export interface ModelloCaricato {
  contesto: LlamaContext;
  info: InfoModello;
  impostazioni: ImpostazioniModello;
}

export async function caricaModello(
  impostazioni: ImpostazioniModello = IMPOSTAZIONI_PREDEFINITE,
  onProgress?: (percentuale: number) => void,
): Promise<ModelloCaricato> {
  const t0 = Date.now();
  const contesto = await initLlama(
    {
      model: impostazioni.percorso,
      n_ctx: impostazioni.n_ctx,
      n_threads: impostazioni.n_threads,
      n_gpu_layers: impostazioni.n_gpu_layers,
      use_mlock: false,
    },
    onProgress,
  );
  const m = contesto.model;
  return {
    contesto,
    impostazioni,
    info: {
      caricamentoMs: Date.now() - t0,
      descrizione: m.desc ?? '',
      dimensione: m.size ?? 0,
      parametri: m.nParams ?? 0,
      gpu: contesto.gpu,
      motivoNoGpu: contesto.reasonNoGPU ?? '',
      sistema: contesto.systemInfo ?? '',
    },
  };
}

/** Inizio della risposta dell'assistente nel template di Qwen3. */
const PREFISSI_TEMPLATE = ['<|im_start|>assistant\n', '<think>\n\n</think>\n\n'];

/**
 * Testo della risposta come lo restituisce llama-server in `message.content`.
 *
 * Con llama.rn 0.13.0-rc.12 il testo generato arriva preceduto da
 * `<|im_start|>assistant\n` (prefisso del template usato per la grammatica JSON).
 * L'analizzatore di llama.rn allora non riconosce la risposta e lascia vuoto
 * `content`. In quel caso tolgo solo i prefissi noti del template: il resto è
 * esattamente ciò che il modello ha generato.
 */
export function rispostaGrezza(r: {text?: string; content?: string}): {raw: string; prefissoTolto: boolean} {
  if (r.content) {
    return {raw: r.content, prefissoTolto: false};
  }
  let t = r.text ?? '';
  let tolto = false;
  for (const pre of PREFISSI_TEMPLATE) {
    if (t.startsWith(pre)) {
      t = t.slice(pre.length);
      tolto = true;
    }
  }
  return {raw: t, prefissoTolto: tolto};
}

/**
 * Trasforma il modello caricato nella funzione che la pipeline si aspetta.
 * Ogni chiamata aggiunge le sue misure a `misure`, se passato.
 */
export function llmDaModello(modello: ModelloCaricato, misure?: MisuraChiamata[], diagnostica = false): LlmCall {
  const p = PARAMETRI_GENERAZIONE;
  return async (req: ChatRequest) => {
    const t0 = Date.now();
    const r = await modello.contesto.completion({
      messages: [
        {role: 'system', content: req.system},
        {role: 'user', content: req.user},
      ],
      ...opzioniChat(req),
      temperature: p.temperature,
      seed: p.seed,
      n_predict: p.max_tokens,
    });
    const g = rispostaGrezza(r);
    if (diagnostica) {
      console.log('UC01_RISPOSTA ' + JSON.stringify({text: r.text, content: r.content, reasoning: r.reasoning_content}));
    }
    misure?.push({
      schema: req.schemaName,
      ms: Date.now() - t0,
      tokenPrompt: r.timings?.prompt_n ?? r.tokens_evaluated,
      tokenGenerati: r.timings?.predicted_n ?? r.tokens_predicted,
      tokenPromptAlSecondo: r.timings?.prompt_per_second ?? 0,
      tokenGeneratiAlSecondo: r.timings?.predicted_per_second ?? 0,
      interrotta: r.interrupted,
      troncataAlLimite: !r.stopped_eos && r.tokens_predicted >= p.max_tokens,
      prefissoTolto: g.prefissoTolto,
    });
    return g.raw;
  };
}

/** Opzioni del template di chat, uguali per la generazione e per la diagnostica. */
function opzioniChat(req: ChatRequest) {
  const p = PARAMETRI_GENERAZIONE;
  return {
    jinja: true,
    enable_thinking: p.enable_thinking,
    chat_template_kwargs: {enable_thinking: p.enable_thinking},
    // Default di llama-server: il ragionamento, se c'è, non finisce nel content.
    reasoning_format: 'auto' as const,
    response_format: {type: 'json_schema' as const, json_schema: {strict: true, schema: req.schema}},
  };
}

/**
 * Prompt e grammatica che llama.rn costruisce per una richiesta, senza generare.
 * Serve a confrontarli con quelli di llama-server sul Mac (endpoint /apply-template).
 */
export async function diagnosticaPrompt(modello: ModelloCaricato, req: ChatRequest) {
  const o = opzioniChat(req);
  const r = (await modello.contesto.getFormattedChat(
    [
      {role: 'system', content: req.system},
      {role: 'user', content: req.user},
    ],
    null,
    o,
  )) as unknown as Record<string, unknown>;
  return {
    tipo: r.type,
    prompt: r.prompt,
    chat_format: r.chat_format,
    grammatica: typeof r.grammar === 'string' ? (r.grammar as string).length : 0,
    grammar_lazy: r.grammar_lazy,
    thinking_forced_open: r.thinking_forced_open,
    generation_prompt: r.generation_prompt,
    additional_stops: r.additional_stops,
  };
}

export async function rilasciaModello(modello: ModelloCaricato | null) {
  await modello?.contesto.release();
}
