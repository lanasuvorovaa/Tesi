/**
 * Offhand: quaderno di note con un assistente che lavora sul telefono.
 *
 * Quattro pagine dalla barra in basso (Note, Calendario, Attività, Chiedi) e il «+» per
 * una nuova nota. Scrittura e Impostazioni si aprono sopra e nascondono la barra.
 */
import React, {useEffect, useState} from 'react';
import {BackHandler, StatusBar, StyleSheet, View} from 'react-native';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {ProviderArchivio} from './src/archivio/StatoArchivio';
import {ProviderModello} from './src/modello/StatoModello';
import SchermataAttivita from './src/schermate/SchermataAttivita';
import SchermataCalendario from './src/schermate/SchermataCalendario';
import SchermataChiedi from './src/schermate/SchermataChiedi';
import SchermataImpostazioni from './src/schermate/SchermataImpostazioni';
import SchermataNote from './src/schermate/SchermataNote';
import SchermataScrittura from './src/schermate/SchermataScrittura';
import {BarraInBasso, Voce} from './src/ui/componenti';
import {colori, spazio} from './src/ui/tema';

type Sopra = {tipo: 'nota'; notaId: number | null} | {tipo: 'impostazioni'} | null;

function Contenuto() {
  const insets = useSafeAreaInsets();
  const [voce, setVoce] = useState<Voce>('note');
  const [sopra, setSopra] = useState<Sopra>(null);
  const apri = (notaId: number | null) => setSopra({tipo: 'nota', notaId});
  const chiudi = () => setSopra(null);

  // Il tasto Indietro di Android chiude la nota o le impostazioni.
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sopra === null) {
        return false;
      }
      setSopra(null);
      return true;
    });
    return () => h.remove();
  }, [sopra]);

  return (
    <View style={[s.radice, {paddingTop: insets.top, paddingBottom: insets.bottom}]}>
      {sopra?.tipo === 'nota' && <SchermataScrittura key={sopra.notaId ?? 'nuova'} notaId={sopra.notaId} onChiudi={chiudi} />}
      {sopra?.tipo === 'impostazioni' && <SchermataImpostazioni onChiudi={chiudi} />}
      {sopra === null && (
        <>
          {voce === 'note' && <SchermataNote onApri={apri} onImpostazioni={() => setSopra({tipo: 'impostazioni'})} />}
          {voce === 'calendario' && <SchermataCalendario onApri={apri} />}
          {voce === 'attivita' && <SchermataAttivita onApri={apri} />}
          {voce === 'chiedi' && <SchermataChiedi onApri={apri} />}
          <View style={[s.barra, {bottom: insets.bottom + 20}]}>
            <BarraInBasso attiva={voce} onCambia={setVoce} onNuova={() => apri(null)} />
          </View>
        </>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <ProviderArchivio>
        <ProviderModello>
          <Contenuto />
        </ProviderModello>
      </ProviderArchivio>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  radice: {flex: 1, backgroundColor: colori.bg},
  barra: {position: 'absolute', left: spazio.s16, right: spazio.s16},
});
