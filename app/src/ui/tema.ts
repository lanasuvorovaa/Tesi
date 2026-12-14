/**
 * Tema dell'app Offhand: legge colori, spazi, raggi e stili di testo da tokens.json.
 *
 * tokens.json è la copia di Design/tokens.json (il test tema.test.ts controlla che siano
 * uguali). I caratteri sono file inclusi nell'app (assets/fonts, copiati in
 * android/app/src/main/assets/fonts): nessuna richiesta parte verso l'esterno.
 *
 * Su Android un carattere personalizzato si sceglie con il nome del file, quindi ogni peso
 * ha la sua famiglia e fontWeight non si imposta mai (altrimenti Android torna al carattere
 * di sistema).
 */
import {Platform, TextStyle} from 'react-native';
import tokens from './tokens.json';

type Token = {name: string; value: string};

function mappa(lista: Token[]): Record<string, string> {
  return Object.fromEntries(lista.map(t => [t.name, t.value]));
}

const c = mappa(tokens.color.tokens);
const px = (v: string) => parseFloat(v);
const sp = mappa(tokens.spacing.tokens);
const ra = mappa(tokens.radius.tokens);

export const colori = {
  bg: c.bg,
  surface: c.surface,
  surfaceMuted: c['surface-muted'],
  ink: c.ink,
  inkMuted: c['ink-muted'],
  onInk: c['on-ink'],
  line: c.line,
  lineStrong: c['line-strong'],
  assistant: c.assistant,
  assistantSoft: c['assistant-soft'],
  event: c.event,
  eventSoft: c['event-soft'],
  task: c.task,
  taskSoft: c['task-soft'],
  note: c.note,
  noteSoft: c['note-soft'],
  success: c.success,
  danger: c.danger,
};

/** I quattro ruoli: ogni pastello ha un solo significato. */
export type Ruolo = 'assistant' | 'event' | 'task' | 'note';
export const ruolo: Record<Ruolo, {fondo: string; soft: string}> = {
  assistant: {fondo: colori.assistant, soft: colori.assistantSoft},
  event: {fondo: colori.event, soft: colori.eventSoft},
  task: {fondo: colori.task, soft: colori.taskSoft},
  note: {fondo: colori.note, soft: colori.noteSoft},
};

export const spazio = {
  s4: px(sp['space-4']),
  s8: px(sp['space-8']),
  s12: px(sp['space-12']),
  s16: px(sp['space-16']),
  s20: px(sp['space-20']),
  s44: px(sp['space-44']),
};

export const raggio = {
  md: px(ra['radius-md']),
  lg: px(ra['radius-lg']),
  xl: px(ra['radius-xl']),
  full: 999,
};

const famiglia: Record<string, string> = {
  '400': 'PlusJakartaSans-Regular',
  '500': 'PlusJakartaSans-Medium',
  '600': 'PlusJakartaSans-SemiBold',
  '700': 'PlusJakartaSans-Bold',
};

/** Famiglia di Plus Jakarta Sans per il peso dato. */
export function carattere(peso: 400 | 500 | 600 | 700): TextStyle {
  return {fontFamily: famiglia[String(peso)]};
}

export const FONT_LOGO = 'Outfit-ExtraBold';

type StileToken = {name: string; fontSize: string; lineHeight: string; fontWeight: number; letterSpacing?: string};
const stili: StileToken[] = tokens.type.groups.flatMap(g => g.styles as StileToken[]);

function stile(nome: string): TextStyle {
  const t = stili.find(x => x.name === nome);
  if (!t) {
    throw new Error(`stile di testo mancante in tokens.json: ${nome}`);
  }
  const size = px(t.fontSize);
  const ls = t.letterSpacing ?? '0';
  const em = ls.endsWith('em') ? parseFloat(ls) * size : px(ls) || 0;
  return {
    fontFamily: famiglia[String(t.fontWeight)] ?? famiglia['400'],
    fontSize: size,
    lineHeight: px(t.lineHeight),
    letterSpacing: em,
    color: colori.ink,
  };
}

export const testo = {
  display: stile('display'),
  title: stile('title'),
  blockTitle: stile('block-title'),
  note: stile('note'),
  body: stile('body'),
  label: stile('label'),
  caption: {...stile('caption'), color: colori.inkMuted},
  micro: stile('micro'),
  /** Solo per le schermate di sviluppo (Modello, Verifica). */
  tecnico: {
    fontFamily: Platform.select({android: 'monospace', ios: 'Menlo', default: 'monospace'}),
    fontSize: 12,
    lineHeight: 17,
    color: colori.inkMuted,
  } as TextStyle,
};
