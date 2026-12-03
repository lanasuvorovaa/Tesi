/**
 * Piccolo strato di compatibilità con Python.
 *
 * Il codice di riferimento della pipeline è in Python. Alcuni comportamenti di base
 * sono diversi in JavaScript e cambierebbero le decisioni:
 * - in Python `\w`, `\s` e `\b` sono Unicode, in JavaScript `\w` e `\b` sono solo ASCII
 *   (per esempio «venerdì» o «già» non avrebbero il confine di parola corretto);
 * - `str.strip()` e `str.split()` usano gli spazi Unicode di Python;
 * - gli indici delle citazioni nel contratto sono in code point, non in unità UTF-16.
 *
 * Le classi di caratteri sono generate da Python (scripts/genera_classi_unicode.py).
 */
import {SPACE, WORD} from './classiUnicode.generated';

const W = `[${WORD}]`;
const S = `[${SPACE}]`;
/** Confine di parola come in Python: tra un carattere di parola e uno che non lo è. */
const B = `(?:(?<=${W})(?!${W})|(?<!${W})(?=${W}))`;
const SYNTAX = '^$\\.*+?()[]{}|/';

/**
 * Converte il testo di un'espressione regolare Python (copiata così com'è dal codice
 * di riferimento) in una RegExp JavaScript con lo stesso significato.
 * Sono supportati solo i costrutti usati dalla pipeline: gli altri generano un errore
 * invece di cambiare significato in silenzio.
 */
export function pyRe(source: string, flags = ''): RegExp {
  let out = '';
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') {
      const n = source[i + 1];
      i++;
      if (n === 'w') {
        out += inClass ? WORD : W;
      } else if (n === 's') {
        out += inClass ? SPACE : S;
      } else if (n === 'b' && !inClass) {
        out += B;
      } else if (SYNTAX.includes(n) || (inClass && n === '-')) {
        out += '\\' + n;
      } else if (/[A-Za-z0-9]/.test(n)) {
        throw new Error(`pyRe: escape \\${n} non supportato`);
      } else {
        out += n; // escape di un carattere qualsiasi, per esempio \'
      }
      continue;
    }
    if (c === '[' && !inClass) {
      inClass = true;
    } else if (c === ']' && inClass) {
      inClass = false;
    }
    out += c;
  }
  return new RegExp(out, flags + 'u');
}

/** Equivalente di `bool(re.search(p, s, re.I))`. */
export function has(rx: RegExp, s: string): boolean {
  rx.lastIndex = 0;
  return rx.test(s);
}

const STRIP = new RegExp(`^${S}+|${S}+$`, 'gu');
const SPLIT = new RegExp(`${S}+`, 'u');

/** `str.strip()` */
export function strip(s: string): string {
  return s.replace(STRIP, '');
}

/** `str.split()` senza argomenti. */
export function splitWords(s: string): string[] {
  return strip(s).split(SPLIT).filter(x => x.length > 0);
}

/** `str.count(sub)`: occorrenze non sovrapposte. */
export function count(s: string, sub: string): number {
  if (sub.length === 0) {
    return [...s].length + 1;
  }
  return s.split(sub).length - 1;
}

/** `s.rfind(ch, 0, end)` per un singolo carattere. */
export function rfindBefore(s: string, ch: string, end: number): number {
  return end <= 0 ? -1 : s.lastIndexOf(ch, end - 1);
}

/** Ordinamento delle stringhe come in Python (per i testi ASCII usati come ID e motivi). */
export function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** `sorted(set(xs))` */
export function sortedSet(xs: string[]): string[] {
  return Array.from(new Set(xs)).sort(cmp);
}

/** Indice in code point corrispondente a un indice UTF-16. */
export function cpIndex(s: string, utf16Index: number): number {
  return [...s.slice(0, utf16Index)].length;
}

/** Lunghezza in code point. */
export function cpLength(s: string): number {
  return [...s].length;
}

/** `s[a:b]` con indici in code point (anche fuori intervallo, come in Python). */
export function cpSlice(s: string, a: number, b: number): string {
  return [...s].slice(Math.max(a, 0), Math.max(b, 0)).join('');
}

/**
 * `json.dumps(obj, ensure_ascii=False)` per oggetti piatti di stringhe.
 * Python separa con ", " e ": ", JSON.stringify no: il testo inviato al modello
 * deve essere identico a quello degli esperimenti.
 */
export function pyDumps(obj: Record<string, string>): string {
  return '{' + Object.entries(obj).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ') + '}';
}

export function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** `set(obj) == set(keys)` */
export function hasExactKeys(obj: Record<string, unknown>, keys: string[]): boolean {
  const own = Object.keys(obj);
  return own.length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(obj, k));
}
