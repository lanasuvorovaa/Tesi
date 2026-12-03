/**
 * Componenti di base del design system.
 * Le schermate usano solo questi componenti e i token di tema.ts.
 */
import React from 'react';
import {Pressable, StyleSheet, Text, TextInput, View, ViewStyle} from 'react-native';
import {colori, raggio, spazio, testo} from './tema';

type Variante = 'primario' | 'secondario' | 'fantasma';

export function Pulsante(props: {titolo: string; onPress: () => void; variante?: Variante; disabilitato?: boolean}) {
  const v = props.variante ?? 'primario';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={props.disabilitato}
      onPress={props.onPress}
      style={({pressed}) => [
        s.pulsante,
        v === 'primario' && s.primario,
        v === 'secondario' && s.secondario,
        v === 'fantasma' && s.fantasma,
        (pressed || props.disabilitato) && {opacity: props.disabilitato ? 0.4 : 0.75},
      ]}>
      <Text style={[s.testoPulsante, v === 'primario' ? {color: colori.testoSuAccento} : {color: colori.testo}]}>
        {props.titolo}
      </Text>
    </Pressable>
  );
}

export function Scheda(props: {children: React.ReactNode; style?: ViewStyle; evidenziata?: boolean}) {
  return <View style={[s.scheda, props.evidenziata && s.schedaEvidenziata, props.style]}>{props.children}</View>;
}

type Tono = 'neutro' | 'accento' | 'successo' | 'attenzione' | 'errore';
const toni: Record<Tono, {fondo: string; testo: string}> = {
  neutro: {fondo: colori.superficieRialzata, testo: colori.testoSecondario},
  accento: {fondo: colori.accentoTenue, testo: colori.accento},
  successo: {fondo: colori.successoTenue, testo: colori.successo},
  attenzione: {fondo: colori.attenzioneTenue, testo: colori.attenzione},
  errore: {fondo: colori.erroreTenue, testo: colori.errore},
};

export function Etichetta(props: {testo: string; tono?: Tono}) {
  const t = toni[props.tono ?? 'neutro'];
  return (
    <View style={[s.etichetta, {backgroundColor: t.fondo}]}>
      <Text style={[testo.etichetta, {color: t.testo}]}>{props.testo.toUpperCase()}</Text>
    </View>
  );
}

export function CampoNota(props: {valore: string; onChange: (t: string) => void; segnaposto?: string}) {
  return (
    <TextInput
      multiline
      value={props.valore}
      onChangeText={props.onChange}
      placeholder={props.segnaposto}
      placeholderTextColor={colori.testoSecondario}
      style={s.campo}
      textAlignVertical="top"
    />
  );
}

export function Segmenti<T extends string>(props: {opzioni: Array<{valore: T; titolo: string}>; valore: T; onChange: (v: T) => void}) {
  return (
    <View style={s.segmenti}>
      {props.opzioni.map(o => {
        const attivo = o.valore === props.valore;
        return (
          <Pressable key={o.valore} onPress={() => props.onChange(o.valore)} style={[s.segmento, attivo && s.segmentoAttivo]}>
            <Text style={[s.testoSegmento, attivo && {color: colori.testo}]}>{o.titolo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  pulsante: {
    paddingVertical: spazio.m,
    paddingHorizontal: spazio.l,
    borderRadius: raggio.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primario: {backgroundColor: colori.accento},
  secondario: {backgroundColor: colori.superficieRialzata, borderWidth: 1, borderColor: colori.bordo},
  fantasma: {backgroundColor: 'transparent'},
  testoPulsante: {fontSize: 15, fontWeight: '600'},
  scheda: {
    backgroundColor: colori.superficie,
    borderRadius: raggio.l,
    borderWidth: 1,
    borderColor: colori.bordo,
    padding: spazio.l,
  },
  schedaEvidenziata: {borderColor: colori.accento},
  etichetta: {alignSelf: 'flex-start', paddingHorizontal: spazio.s, paddingVertical: 3, borderRadius: raggio.s},
  campo: {
    ...testo.corpo,
    minHeight: 120,
    backgroundColor: colori.superficie,
    borderRadius: raggio.l,
    borderWidth: 1,
    borderColor: colori.bordo,
    padding: spazio.l,
  },
  segmenti: {
    flexDirection: 'row',
    backgroundColor: colori.superficie,
    borderRadius: raggio.m,
    borderWidth: 1,
    borderColor: colori.bordo,
    padding: 3,
  },
  segmento: {flex: 1, paddingVertical: spazio.s, borderRadius: raggio.s, alignItems: 'center'},
  segmentoAttivo: {backgroundColor: colori.superficieRialzata},
  testoSegmento: {fontSize: 14, fontWeight: '600', color: colori.testoSecondario},
});
