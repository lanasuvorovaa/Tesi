/**
 * Design system: token di base dell'app.
 *
 * Stile provvisorio "moderno e tecnologico" con tema scuro. Tutti i colori, le
 * dimensioni e i caratteri delle schermate passano da qui: quando il design
 * definitivo sarà pronto basterà aggiornare questo file e i componenti in
 * src/ui/componenti, senza toccare la logica della pipeline.
 */
import {Platform} from 'react-native';

export const colori = {
  sfondo: '#0D1117',
  superficie: '#161B22',
  superficieRialzata: '#1F2630',
  bordo: '#2B3440',
  testo: '#E6EDF3',
  testoSecondario: '#8B98A9',
  testoSuAccento: '#FFFFFF',
  accento: '#4C8DFF',
  accentoTenue: 'rgba(76, 141, 255, 0.14)',
  successo: '#3FB950',
  successoTenue: 'rgba(63, 185, 80, 0.14)',
  attenzione: '#D29922',
  attenzioneTenue: 'rgba(210, 153, 34, 0.14)',
  errore: '#F85149',
  erroreTenue: 'rgba(248, 81, 73, 0.14)',
} as const;

/** Spaziature su una griglia di 4 punti. */
export const spazio = {xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32} as const;

export const raggio = {s: 6, m: 10, l: 16, pillola: 999} as const;

const mono = Platform.select({android: 'monospace', ios: 'Menlo', default: 'monospace'});

export const testo = {
  titolo: {fontSize: 24, fontWeight: '700' as const, color: colori.testo, letterSpacing: -0.3},
  sottotitolo: {fontSize: 17, fontWeight: '600' as const, color: colori.testo},
  corpo: {fontSize: 16, lineHeight: 23, color: colori.testo},
  piccolo: {fontSize: 13, lineHeight: 18, color: colori.testoSecondario},
  etichetta: {fontSize: 11, fontWeight: '700' as const, letterSpacing: 0.8, color: colori.testoSecondario},
  tecnico: {fontFamily: mono, fontSize: 12, color: colori.testoSecondario},
} as const;
