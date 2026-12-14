/**
 * Impostazioni: il modello sul telefono, la verifica della pipeline (solo per lo sviluppo)
 * e la cancellazione dei dati. Si apre dalla rotella in Note.
 */
import React, {useState} from 'react';
import {Alert, StyleSheet, Text, View} from 'react-native';
import {ArrowLeft} from 'lucide-react-native';
import {useArchivio} from '../archivio/StatoArchivio';
import {Blocco, Pulsante, PulsanteTondo, Segmenti} from '../ui/componenti';
import {colori, spazio, testo} from '../ui/tema';
import SchermataModello from './SchermataModello';
import SchermataVerifica from './SchermataVerifica';

type Sezione = 'modello' | 'dati' | 'verifica';

export default function SchermataImpostazioni(props: {onChiudi: () => void}) {
  const [sezione, setSezione] = useState<Sezione>('modello');
  const {archivio, aggiornato} = useArchivio();

  const cancellaTutto = () =>
    Alert.alert('Cancellare tutto?', 'Note, proposte e attività verranno eliminate da questo telefono.', [
      {text: 'Annulla', style: 'cancel'},
      {
        text: 'Cancella',
        style: 'destructive',
        onPress: () => {
          Promise.resolve(archivio?.cancellaTutto())
            .then(aggiornato)
            .catch(() => {});
        },
      },
    ]);

  return (
    <View style={s.radice}>
      <View style={s.testata}>
        <PulsanteTondo icona={ArrowLeft} etichetta="Indietro" onPress={props.onChiudi} />
        <Text style={testo.title}>Impostazioni</Text>
      </View>
      <View style={s.segmenti}>
        <Segmenti
          opzioni={[
            {valore: 'modello', titolo: 'Modello'},
            {valore: 'dati', titolo: 'Dati'},
            {valore: 'verifica', titolo: 'Verifica (sviluppo)'},
          ]}
          valore={sezione}
          onChange={setSezione}
        />
      </View>
      {sezione === 'modello' && <SchermataModello />}
      {sezione === 'verifica' && <SchermataVerifica />}
      {sezione === 'dati' && (
        <View style={s.dati}>
          <Blocco>
            <Text style={testo.blockTitle}>Tutto resta su questo telefono</Text>
            <Text style={testo.body}>
              Note, proposte e attività sono salvate solo qui. Il modello lavora sul telefono e niente viene inviato fuori.
            </Text>
          </Blocco>
          <Pulsante titolo="Cancella tutti i dati" variante="testo" style={s.inizio} onPress={cancellaTutto} />
          <Text style={[testo.caption, {color: colori.danger}]}>La cancellazione non si può annullare.</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  radice: {flex: 1},
  testata: {flexDirection: 'row', alignItems: 'center', gap: spazio.s12, paddingHorizontal: spazio.s16, paddingTop: spazio.s8},
  segmenti: {paddingHorizontal: spazio.s16, paddingTop: spazio.s16},
  dati: {padding: spazio.s16, gap: spazio.s12},
  inizio: {alignSelf: 'flex-start'},
});
