/**
 * Impostazioni: il modello sul telefono, la verifica della pipeline (solo per lo sviluppo)
 * e la cancellazione dei dati. Si apre dalla rotella in Note.
 */
import React, {useCallback, useEffect, useState} from 'react';
import {Alert, ScrollView, Share, StyleSheet, Text, View} from 'react-native';
import {Statistiche} from '../archivio/archivio';
import {ArrowLeft} from 'lucide-react-native';
import {useArchivio} from '../archivio/StatoArchivio';
import {Blocco, Pulsante, PulsanteTondo, Segmenti} from '../ui/componenti';
import {colori, spazio, testo} from '../ui/tema';
import SchermataModello from './SchermataModello';
import SchermataVerifica from './SchermataVerifica';

type Sezione = 'modello' | 'dati' | 'verifica';

export default function SchermataImpostazioni(props: {onChiudi: () => void}) {
  const [sezione, setSezione] = useState<Sezione>('modello');
  const {archivio, aggiornato, versione} = useArchivio();
  const [stat, setStat] = useState<Statistiche | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);

  const caricaStat = useCallback(async () => {
    if (archivio) {
      setStat(await archivio.statistiche());
    }
  }, [archivio]);

  useEffect(() => {
    caricaStat().catch(() => {});
  }, [caricaStat, versione]);

  // Il registro esce come testo JSON dal foglio di condivisione di Android: niente parte da solo.
  const esporta = async () => {
    if (!archivio) {
      return;
    }
    try {
      const reg = await archivio.registro();
      await Share.share({title: 'Registro di Offhand', message: JSON.stringify(reg, null, 1)});
    } catch (e) {
      setAvviso(String(e instanceof Error ? e.message : e));
    }
  };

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
        <ScrollView contentContainerStyle={s.dati}>
          <Blocco>
            <Text style={testo.blockTitle}>Tutto resta su questo telefono</Text>
            <Text style={testo.body}>
              Note, proposte e attività sono salvate solo qui. Il modello lavora sul telefono e niente viene inviato fuori.
            </Text>
          </Blocco>

          <Blocco>
            <Text style={testo.blockTitle}>Registro delle decisioni</Text>
            {stat && (
              <>
                <Text style={testo.body}>
                  {stat.analisi} {stat.analisi === 1 ? 'nota letta' : 'note lette'} · {stat.proposteMostrate}{' '}
                  {stat.proposteMostrate === 1 ? 'proposta' : 'proposte'}
                </Text>
                <Text style={testo.caption}>
                  accettate {stat.accettate} (modificate {stat.modificate}) · rifiutate {stat.rifiutate} · senza risposta{' '}
                  {stat.inAttesa}
                </Text>
                <Text style={testo.caption}>
                  commenti: utile {stat.commenti.utile} · sbagliata {stat.commenti.sbagliata} · mancava qualcosa{' '}
                  {stat.commenti['mancava qualcosa']} · solo testo {stat.commenti['solo testo']}
                </Text>
              </>
            )}
            <Text style={testo.caption}>
              L'esportazione contiene le scelte dell'assistente, le tue risposte e i commenti, compreso il testo che scrivi nei
              commenti. Non contiene il testo delle note né le frasi estratte.
            </Text>
            <Pulsante titolo="Esporta il registro" variante="outline" piccolo style={s.inizio} onPress={esporta} />
            {avviso && <Text style={[testo.caption, {color: colori.danger}]}>{avviso}</Text>}
          </Blocco>

          <Pulsante titolo="Cancella tutti i dati" variante="testo" style={s.inizio} onPress={cancellaTutto} />
          <Text style={[testo.caption, {color: colori.danger}]}>La cancellazione non si può annullare.</Text>
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  radice: {flex: 1},
  testata: {flexDirection: 'row', alignItems: 'center', gap: spazio.s12, paddingHorizontal: spazio.s16, paddingTop: spazio.s8},
  segmenti: {paddingHorizontal: spazio.s16, paddingTop: spazio.s16},
  dati: {padding: spazio.s16, gap: spazio.s12, paddingBottom: 40},
  inizio: {alignSelf: 'flex-start'},
});
