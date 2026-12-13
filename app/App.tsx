/**
 * Assistente per le note, on-device.
 * Per ora tre schermate: la nota con la proposta, il modello sul telefono e la
 * verifica della pipeline. Le ultime due servono solo durante lo sviluppo.
 */
import React, {useState} from 'react';
import {StatusBar, StyleSheet, View} from 'react-native';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {ProviderModello} from './src/modello/StatoModello';
import SchermataModello from './src/schermate/SchermataModello';
import SchermataNota from './src/schermate/SchermataNota';
import SchermataVerifica from './src/schermate/SchermataVerifica';
import {Segmenti} from './src/ui/componenti';
import {colori, spazio} from './src/ui/tema';

type Pagina = 'nota' | 'modello' | 'verifica';

function Contenuto() {
  const insets = useSafeAreaInsets();
  const [pagina, setPagina] = useState<Pagina>('nota');
  return (
    <View style={[s.radice, {paddingTop: insets.top, paddingBottom: insets.bottom}]}>
      <View style={s.barra}>
        <Segmenti
          opzioni={[
            {valore: 'nota', titolo: 'Nota'},
            {valore: 'modello', titolo: 'Modello'},
            {valore: 'verifica', titolo: 'Verifica'},
          ]}
          valore={pagina}
          onChange={setPagina}
        />
      </View>
      {pagina === 'nota' && <SchermataNota />}
      {pagina === 'modello' && <SchermataModello />}
      {pagina === 'verifica' && <SchermataVerifica />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <ProviderModello>
        <Contenuto />
      </ProviderModello>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  radice: {flex: 1, backgroundColor: colori.sfondo},
  barra: {paddingHorizontal: spazio.l, paddingTop: spazio.s},
});
