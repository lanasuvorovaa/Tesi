/**
 * Chiedi: per ora una ricerca per parole nelle note salvate. Le domande in linguaggio
 * naturale (UC-03, domanda → filtro strutturato) arrivano più avanti, e la pagina lo dice.
 */
import React, {useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {Nota} from '../archivio/archivio';
import {useArchivio} from '../archivio/StatoArchivio';
import {Blocco, CampoDomanda, Fumetto, Pill} from '../ui/componenti';
import {spazio, testo} from '../ui/tema';
import {quando, ruoloNota, useDatiArchivio} from './dati';

export default function SchermataChiedi(props: {onApri: (notaId: number) => void}) {
  const {archivio} = useArchivio();
  const {tipiNota} = useDatiArchivio();
  const [domanda, setDomanda] = useState('');
  const [fatta, setFatta] = useState<string | null>(null);
  const [trovate, setTrovate] = useState<Nota[]>([]);

  const cerca = async () => {
    const q = domanda.trim();
    if (!q || !archivio) {
      return;
    }
    setTrovate(await archivio.elencoNote(q));
    setFatta(q);
  };

  return (
    <View style={s.radice}>
      <ScrollView contentContainerStyle={s.contenuto} keyboardShouldPersistTaps="handled">
        <Text style={testo.title}>Chiedi</Text>
        {!fatta && (
          <Text style={testo.caption}>
            Per ora cerco le parole esatte nelle tue note. Le domande vere, come «cosa devo fare questa settimana?», arrivano più
            avanti.
          </Text>
        )}
        {fatta && (
          <>
            <Fumetto testo={fatta} />
            <Text style={testo.blockTitle}>
              {trovate.length === 0
                ? 'Non ho trovato nulla.'
                : trovate.length === 1
                  ? 'Ho trovato una nota.'
                  : `Ho trovato ${trovate.length} note.`}
            </Text>
            {trovate.map(n => {
              const r = ruoloNota(tipiNota.get(n.id));
              return (
                <Blocco key={n.id} onPress={() => props.onApri(n.id)}>
                  <Text style={testo.body} numberOfLines={3}>
                    {n.testo}
                  </Text>
                  <View style={s.riga}>
                    {r !== 'note' && <Pill testo={r === 'event' ? 'Evento' : 'Attività'} ruolo={r} />}
                    <Text style={testo.caption}>{quando(n.modificata)}</Text>
                  </View>
                </Blocco>
              );
            })}
            <Text style={testo.caption}>ho cercato: «{fatta}» nel testo delle note</Text>
          </>
        )}
      </ScrollView>
      <View style={s.campo}>
        <CampoDomanda valore={domanda} onChange={setDomanda} onInvio={cerca} segnaposto="Scrivi una parola…" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  radice: {flex: 1},
  contenuto: {padding: spazio.s16, gap: spazio.s12, paddingBottom: spazio.s16},
  riga: {flexDirection: 'row', alignItems: 'center', gap: spazio.s8},
  campo: {paddingHorizontal: spazio.s16, paddingBottom: 100},
});
