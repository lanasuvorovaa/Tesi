/**
 * Note: la pagina iniziale. In alto la proposta in attesa, se c'è, poi le note come blocchi
 * colorati per ruolo (azzurro con attività, arancio con un evento, rosa le note libere).
 */
import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {Settings} from 'lucide-react-native';
import {Nota} from '../archivio/archivio';
import {useArchivio} from '../archivio/StatoArchivio';
import {Blocco, Logo, Pill, PulsanteTondo} from '../ui/componenti';
import {colori, spazio, testo} from '../ui/tema';
import {citazione, quando, ruoloNota, useDatiArchivio} from './dati';

const ETICHETTA = {event: 'Evento', task: 'Attività', note: 'Nota'} as const;

export default function SchermataNote(props: {onApri: (notaId: number) => void; onImpostazioni: () => void}) {
  const {errore} = useArchivio();
  const {note, aperti, tipiNota, pronto} = useDatiArchivio();
  const inAttesa = note.find(n => n.proposteInAttesa > 0);
  const colonne: [Nota[], Nota[]] = [[], []];
  note.forEach((n, i) => colonne[i % 2].push(n));

  const attivitaDellaNota = (id: number) => aperti.filter(e => e.notaId === id && e.tipo === 'TASK').length;

  return (
    <ScrollView contentContainerStyle={s.contenuto}>
      <View style={s.testata}>
        <Logo grandezza={26} />
        <PulsanteTondo icona={Settings} etichetta="Impostazioni" onPress={props.onImpostazioni} />
      </View>
      <Text style={testo.title}>Note</Text>

      {errore && <Text style={[testo.body, {color: colori.danger}]}>Archivio non disponibile: {errore}</Text>}

      {inAttesa && (
        <Blocco ruolo="assistant" grande onPress={() => props.onApri(inAttesa.id)}>
          <Text style={testo.display}>Una proposta{'\n'}ti aspetta</Text>
          <Text style={testo.body} numberOfLines={2}>
            {citazione(inAttesa.testo, 60)}
          </Text>
        </Blocco>
      )}

      {pronto && note.length === 0 && (
        <Text style={testo.body}>Ancora nessuna nota. Tocca + e scrivi come ti viene, al resto penso io.</Text>
      )}

      <View style={s.griglia}>
        {colonne.map((col, c) => (
          <View key={c} style={s.colonna}>
            {col.map(n => {
              const r = ruoloNota(tipiNota.get(n.id));
              const quante = attivitaDellaNota(n.id);
              return (
                <Blocco key={n.id} ruolo={r} onPress={() => props.onApri(n.id)}>
                  <Pill testo={r === 'task' && quante > 1 ? `${quante} attività` : ETICHETTA[r]} ruolo={r} />
                  <Text style={testo.blockTitle} numberOfLines={5}>
                    {n.testo}
                  </Text>
                  <Text style={testo.micro}>{quando(n.modificata)}</Text>
                </Blocco>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenuto: {padding: spazio.s16, gap: spazio.s16, paddingBottom: 120},
  testata: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  griglia: {flexDirection: 'row', gap: spazio.s8, marginTop: -spazio.s8},
  colonna: {flex: 1, gap: spazio.s8},
});
