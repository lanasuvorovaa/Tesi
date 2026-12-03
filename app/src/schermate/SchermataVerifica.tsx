/**
 * Schermata di verifica: esegue sul telefono (motore Hermes) le note sintetiche e
 * controlla che la pipeline TypeScript dia gli stessi risultati del Python.
 */
import React, {useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import fixture from '../pipeline/dati/fixture_sintetiche.json';
import {EsitoVerifica, Fixture, verificaFixture} from '../pipeline/verifica';
import {Etichetta, Pulsante, Scheda} from '../ui/componenti';
import {colori, spazio, testo} from '../ui/tema';

export default function SchermataVerifica() {
  const [esiti, setEsiti] = useState<EsitoVerifica[] | null>(null);
  const [ms, setMs] = useState(0);
  const [inCorso, setInCorso] = useState(false);

  const avvia = async () => {
    setInCorso(true);
    const t0 = Date.now();
    try {
      setEsiti(await verificaFixture(fixture as unknown as Fixture));
    } catch (e) {
      setEsiti([{id: 'avvio', ok: false, differenza: String(e)}]);
    }
    setMs(Date.now() - t0);
    setInCorso(false);
  };

  const ok = esiti?.filter(e => e.ok).length ?? 0;
  const motore = (globalThis as any).HermesInternal ? 'Hermes' : 'altro motore JavaScript';

  return (
    <ScrollView contentContainerStyle={s.contenuto}>
      <Text style={testo.titolo}>Verifica della pipeline</Text>
      <Text style={testo.piccolo}>
        Esegue {(fixture as unknown as Fixture).casi.length} note sintetiche con le risposte del modello registrate e
        confronta ogni decisione con quella del codice Python degli esperimenti. Motore: {motore}.
      </Text>
      <Pulsante titolo={inCorso ? 'Verifica in corso…' : 'Avvia la verifica'} onPress={avvia} disabilitato={inCorso} />

      {esiti && (
        <Scheda evidenziata>
          <Etichetta testo={ok === esiti.length ? 'Tutto identico' : 'Differenze trovate'} tono={ok === esiti.length ? 'successo' : 'errore'} />
          <Text style={[testo.titolo, {marginTop: spazio.s}]}>
            {ok} / {esiti.length}
          </Text>
          <Text style={testo.tecnico}>{ms} ms</Text>
        </Scheda>
      )}
      {esiti
        ?.filter(e => !e.ok)
        .map(e => (
          <View key={e.id} style={s.errore}>
            <Text style={[testo.corpo, {color: colori.errore}]}>{e.id}</Text>
            <Text style={testo.tecnico}>{e.differenza}</Text>
          </View>
        ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenuto: {padding: spazio.l, gap: spazio.l},
  errore: {gap: 2},
});
