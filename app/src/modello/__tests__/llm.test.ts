jest.mock('llama.rn', () => ({initLlama: jest.fn()}));
import {rispostaGrezza} from '../llm';

describe('rispostaGrezza', () => {
  test('usa content quando llama.rn lo riempie', () => {
    expect(rispostaGrezza({text: 'x', content: '{"quotes":[]}'})).toEqual({raw: '{"quotes":[]}', prefissoTolto: false});
  });
  test('toglie il prefisso del template quando content manca', () => {
    // Caso osservato sull'emulatore con llama.rn 0.13.0-rc.12.
    const r = rispostaGrezza({text: '<|im_start|>assistant\n{"quotes":["prenotare il furgone"]}'});
    expect(r).toEqual({raw: '{"quotes":["prenotare il furgone"]}', prefissoTolto: true});
  });
  test('toglie anche il blocco di ragionamento vuoto', () => {
    const r = rispostaGrezza({text: '<|im_start|>assistant\n<think>\n\n</think>\n\n{"kind":"TASK"}'});
    expect(r.raw).toBe('{"kind":"TASK"}');
  });
  test('non tocca un testo senza prefisso', () => {
    expect(rispostaGrezza({text: '{"a":1}'})).toEqual({raw: '{"a":1}', prefissoTolto: false});
  });
  test('risposta vuota come llama-server', () => {
    expect(rispostaGrezza({})).toEqual({raw: '', prefissoTolto: false});
  });
});
