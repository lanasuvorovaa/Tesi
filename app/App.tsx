/**
 * Assistente per le note, on-device.
 * Per ora due schermate: la nota con la proposta e la verifica della pipeline.
 */
import React, {useState} from 'react';
import {StatusBar, StyleSheet, View} from 'react-native';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import SchermataNota from './src/schermate/SchermataNota';
import SchermataVerifica from './src/schermate/SchermataVerifica';
import {Segmenti} from './src/ui/componenti';
import {colori, spazio} from './src/ui/tema';

type Pagina = 'nota' | 'verifica';

function Contenuto() {
  const insets = useSafeAreaInsets();
  const [pagina, setPagina] = useState<Pagina>('nota');
  return (
    <View style={[s.radice, {paddingTop: insets.top, paddingBottom: insets.bottom}]}>
      <View style={s.barra}>
        <Segmenti
          opzioni={[
            {valore: 'nota', titolo: 'Nota'},
            {valore: 'verifica', titolo: 'Verifica'},
          ]}
          valore={pagina}
          onChange={setPagina}
        />
      </View>
      {pagina === 'nota' ? <SchermataNota /> : <SchermataVerifica />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <Contenuto />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  radice: {flex: 1, backgroundColor: colori.sfondo},
  barra: {paddingHorizontal: spazio.l, paddingTop: spazio.s},
});
