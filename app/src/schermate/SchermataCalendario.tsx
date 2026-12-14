/**
 * Calendario: per ora gli eventi nati dalle note e accettati. Il calendario del telefono e
 * gli altri calendari (Google, Microsoft, Apple) arrivano con T3.7 e il facoltativo F4.
 */
import React from 'react';
import {Alert, ScrollView, StyleSheet, Text} from 'react-native';
import {Elemento} from '../archivio/archivio';
import {useArchivio} from '../archivio/StatoArchivio';
import {RigaEvento} from '../ui/componenti';
import {spazio, testo} from '../ui/tema';
import {quando, useDatiArchivio} from './dati';

export default function SchermataCalendario(props: {onApri: (notaId: number) => void}) {
  const {archivio, aggiornato} = useArchivio();
  const {aperti, pronto} = useDatiArchivio();
  const eventi = aperti.filter(e => e.tipo === 'EVENT');

  const azioni = (e: Elemento) =>
    Alert.alert(e.titolo, undefined, [
      {text: 'Annulla', style: 'cancel'},
      {
        text: 'Elimina',
        style: 'destructive',
        onPress: () => {
          Promise.resolve(archivio?.eliminaElemento(e.id))
            .then(aggiornato)
            .catch(() => {});
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={s.contenuto}>
      <Text style={testo.title}>Calendario</Text>
      <Text style={testo.caption}>
        Qui vedi gli eventi nati dalle tue note. Il collegamento con il calendario del telefono arriva più avanti.
      </Text>
      {pronto && eventi.length === 0 && <Text style={testo.body}>Ancora nessun evento.</Text>}
      {eventi.map(e => (
        <RigaEvento
          key={e.id}
          ora={e.scadenza ?? ''}
          titolo={e.titolo}
          meta={`aggiunto ${quando(e.creato)} · senza data per ora`}
          dallaNota
          onPress={() => props.onApri(e.notaId)}
          onLongPress={() => azioni(e)}
        />
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenuto: {padding: spazio.s16, gap: spazio.s8, paddingBottom: 120},
});
