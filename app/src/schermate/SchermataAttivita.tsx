/**
 * Attività: il riepilogo in azzurro e le righe delle attività nate dalle proposte accettate.
 * La casella segna come fatta, la riga apre la nota di origine, tenendo premuto si elimina.
 */
import React from 'react';
import {Alert, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Elemento} from '../archivio/archivio';
import {useArchivio} from '../archivio/StatoArchivio';
import {Blocco, RigaAttivita} from '../ui/componenti';
import {colori, raggio, spazio, testo} from '../ui/tema';
import {citazione, quando, useDatiArchivio} from './dati';

export default function SchermataAttivita(props: {onApri: (notaId: number) => void}) {
  const {archivio, aggiornato} = useArchivio();
  const {aperti, fatti, testoNota, pronto} = useDatiArchivio();
  const daFare = aperti.filter(e => e.tipo === 'TASK');
  const fatte = fatti.filter(e => e.tipo === 'TASK');
  const totale = daFare.length + fatte.length;

  const esegui = (fn: () => Promise<void> | undefined) => {
    Promise.resolve(fn())
      .then(aggiornato)
      .catch(() => {});
  };

  const elimina = (e: Elemento) =>
    Alert.alert('Eliminare questa attività?', e.titolo, [
      {text: 'Annulla', style: 'cancel'},
      {text: 'Elimina', style: 'destructive', onPress: () => esegui(() => archivio?.eliminaElemento(e.id))},
    ]);

  const meta = (e: Elemento) => {
    const da = `da «${citazione(testoNota.get(e.notaId), 28)}»`;
    return e.scadenza ? `${e.scadenza} · ${da}` : da;
  };

  return (
    <ScrollView contentContainerStyle={s.contenuto}>
      <Text style={testo.title}>Attività</Text>

      <Blocco ruolo="task" grande>
        <Text style={testo.display}>{daFare.length === 0 ? 'Niente da fare' : `${daFare.length} da fare`}</Text>
        <Text style={testo.body}>
          {totale === 0 ? 'Arriveranno dalle proposte che accetti.' : `${fatte.length} di ${totale} fatte`}
        </Text>
        {totale > 0 && (
          <View style={s.binario} accessibilityRole="progressbar" accessibilityValue={{min: 0, max: totale, now: fatte.length}}>
            <View style={[s.avanzamento, {width: `${(fatte.length / totale) * 100}%`}]} />
          </View>
        )}
      </Blocco>

      {daFare.map(e => (
        <RigaAttivita
          key={e.id}
          titolo={e.titolo}
          meta={meta(e)}
          onCasella={() => esegui(() => archivio?.segnaFatto(e.id))}
          onPress={() => props.onApri(e.notaId)}
          onLongPress={() => elimina(e)}
        />
      ))}

      {fatte.length > 0 && <Text style={[testo.blockTitle, s.sezione]}>Fatte</Text>}
      {fatte.map(e => (
        <RigaAttivita
          key={e.id}
          titolo={e.titolo}
          meta={e.completatoIl ? `fatta ${quando(e.completatoIl)}` : 'fatta'}
          fatta
          onCasella={() => esegui(() => archivio?.riapri(e.id))}
          onPress={() => props.onApri(e.notaId)}
          onLongPress={() => elimina(e)}
        />
      ))}

      {pronto && daFare.length > 0 && <Text style={testo.caption}>Tocca la riga per aprire la nota da cui è nata, tienila premuta per eliminarla.</Text>}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenuto: {padding: spazio.s16, gap: spazio.s8, paddingBottom: 120},
  sezione: {marginTop: spazio.s16},
  binario: {height: 8, borderRadius: raggio.full, backgroundColor: colori.taskSoft, overflow: 'hidden'},
  avanzamento: {height: 8, borderRadius: raggio.full, backgroundColor: colori.ink},
});
