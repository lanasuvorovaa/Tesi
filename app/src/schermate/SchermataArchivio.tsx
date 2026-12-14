/**
 * Archivio (provvisorio, in attesa del design): attività ed eventi aperti e note salvate.
 * Serve a vedere che le proposte accettate restano e a segnarle come fatte.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {Alert, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Elemento, Nota} from '../archivio/archivio';
import {useArchivio} from '../archivio/StatoArchivio';
import {CampoNota, Etichetta, Pulsante, Scheda} from '../ui/componenti';
import {colori, spazio, testo} from '../ui/tema';

const TIPO = {TASK: 'Attività', EVENT: 'Evento'} as const;

export default function SchermataArchivio() {
  const {archivio, errore, versione, aggiornato} = useArchivio();
  const [aperti, setAperti] = useState<Elemento[]>([]);
  const [fatti, setFatti] = useState<Elemento[]>([]);
  const [note, setNote] = useState<Nota[]>([]);
  const [cerca, setCerca] = useState('');

  const carica = useCallback(async () => {
    if (!archivio) {
      return;
    }
    setAperti(await archivio.elementi('aperto'));
    setFatti(await archivio.elementi('fatto'));
    setNote(await archivio.elencoNote(cerca));
  }, [archivio, cerca]);

  useEffect(() => {
    carica();
  }, [carica, versione]);

  const esegui = (fn: () => Promise<void>) => async () => {
    await fn();
    aggiornato();
  };

  const cancellaTutto = () =>
    Alert.alert('Cancellare tutto?', 'Note, proposte e attività verranno eliminate da questo telefono.', [
      {text: 'Annulla', style: 'cancel'},
      {text: 'Cancella', style: 'destructive', onPress: esegui(async () => archivio?.cancellaTutto())},
    ]);

  if (errore) {
    return <Text style={[testo.corpo, s.margine, {color: colori.errore}]}>Archivio non disponibile: {errore}</Text>;
  }

  return (
    <ScrollView contentContainerStyle={s.contenuto} keyboardShouldPersistTaps="handled">
      <Text style={testo.titolo}>Da fare</Text>
      {aperti.length === 0 && <Text style={testo.piccolo}>Nessuna attività aperta. Arriveranno dalle proposte che accetti.</Text>}
      {aperti.map(e => (
        <Scheda key={e.id}>
          <View style={s.riga}>
            <Etichetta testo={TIPO[e.tipo]} tono={e.tipo === 'EVENT' ? 'accento' : 'neutro'} />
            {e.scadenza && <Text style={testo.tecnico}>{e.scadenza}</Text>}
          </View>
          <Text style={[testo.corpo, s.spazioSopra]}>{e.titolo}</Text>
          <View style={[s.riga, s.spazioSopra]}>
            <View style={s.colonna}>
              <Pulsante titolo="Fatto" onPress={esegui(async () => archivio?.segnaFatto(e.id))} />
            </View>
            <View style={s.colonna}>
              <Pulsante titolo="Elimina" variante="secondario" onPress={esegui(async () => archivio?.eliminaElemento(e.id))} />
            </View>
          </View>
        </Scheda>
      ))}

      {fatti.length > 0 && (
        <>
          <Text style={testo.etichetta}>FATTE</Text>
          {fatti.map(e => (
            <View key={e.id} style={s.riga}>
              <Text style={[testo.piccolo, s.colonna, s.barrato]}>{e.titolo}</Text>
              <Pulsante titolo="Riapri" variante="fantasma" onPress={esegui(async () => archivio?.riapri(e.id))} />
            </View>
          ))}
        </>
      )}

      <Text style={[testo.titolo, s.spazioSopraGrande]}>Note</Text>
      <CampoNota valore={cerca} onChange={setCerca} segnaposto="Cerca nelle note…" />
      {note.length === 0 && <Text style={testo.piccolo}>{cerca ? 'Nessuna nota trovata.' : 'Ancora nessuna nota salvata.'}</Text>}
      {note.map(n => (
        <View key={n.id} style={s.nota}>
          <Text style={testo.corpo} numberOfLines={2}>
            {n.testo}
          </Text>
          <View style={s.riga}>
            <Text style={testo.tecnico}>{n.modificata.slice(0, 16).replace('T', ' ')}</Text>
            {n.proposteInAttesa > 0 && <Etichetta testo="Proposta in attesa" tono="attenzione" />}
            {n.elementi > 0 && <Etichetta testo={`${n.elementi} attività`} tono="successo" />}
          </View>
        </View>
      ))}

      <Pulsante titolo="Cancella tutti i dati" variante="fantasma" onPress={cancellaTutto} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenuto: {padding: spazio.l, gap: spazio.m},
  margine: {margin: spazio.l},
  riga: {flexDirection: 'row', alignItems: 'center', gap: spazio.s},
  colonna: {flex: 1},
  spazioSopra: {marginTop: spazio.s},
  spazioSopraGrande: {marginTop: spazio.xl},
  barrato: {textDecorationLine: 'line-through'},
  nota: {gap: spazio.xs, paddingVertical: spazio.s, borderBottomWidth: 1, borderBottomColor: colori.bordo},
});
