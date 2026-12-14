/**
 * Schermata di sviluppo per il modello sul telefono (T2.2): caricamento, informazioni
 * sul dispositivo e confronto con le risposte registrate sul Mac.
 *
 * I risultati vengono anche scritti nel log (tag UC01_CONFRONTO), così li posso
 * raccogliere dal Mac con `adb logcat` per le tabelle della tesi.
 */
import React, {useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import riferimento from '../pipeline/dati/riferimento_mac.json';
import {confrontaCaso, EsitoCaso, RiferimentoMac, riepiloga} from '../modello/confronto';
import {CARTELLA_MODELLI, diagnosticaPrompt, IMPOSTAZIONI_PREDEFINITE, llmDaModello} from '../modello/llm';
import {extractionRequest} from '../pipeline/uc01';
import {useModello} from '../modello/StatoModello';
import {Pill, Pulsante, Blocco} from '../ui/componenti';
import {colori, spazio, testo} from '../ui/tema';

const RIF = riferimento as unknown as RiferimentoMac;

function log(tipo: string, dati: unknown) {
  console.log('UC01_CONFRONTO ' + JSON.stringify({tipo, ...(dati as object)}));
}

export default function SchermataModello() {
  const {stato, progresso, modello, errore, impostazioni, carica, rilascia} = useModello();
  const [esiti, setEsiti] = useState<EsitoCaso[]>([]);
  const [inCorso, setInCorso] = useState(false);
  const fermare = useRef(false);

  const avviaConfronto = async (quante: number) => {
    if (!modello) {
      return;
    }
    fermare.current = false;
    setInCorso(true);
    setEsiti([]);
    log('inizio', {info: modello.info, impostazioni: modello.impostazioni, riferimento: RIF.meta});
    const fatti: EsitoCaso[] = [];
    for (const caso of RIF.casi.slice(0, quante)) {
      if (fermare.current) {
        break;
      }
      const e = await confrontaCaso(caso, misure => llmDaModello(modello, misure, true));
      fatti.push(e);
      log('caso', e);
      setEsiti([...fatti]);
    }
    log('riepilogo', riepiloga(fatti, RIF));
    setInCorso(false);
  };

  const diagnostica = async () => {
    if (!modello) {
      return;
    }
    setInCorso(true);
    const req = extractionRequest(RIF.casi[0].nota);
    console.log('UC01_PROMPT ' + JSON.stringify(await diagnosticaPrompt(modello, req)));
    // Una sola generazione: il risultato completo finisce nel log (UC01_RISPOSTA).
    await llmDaModello(modello, undefined, true)(req);
    setInCorso(false);
  };

  // Solo per capire problemi di formato sull'emulatore, dove il modello 1.7B è troppo lento.
  const caricaPiccolo = () =>
    carica({...IMPOSTAZIONI_PREDEFINITE, percorso: `${CARTELLA_MODELLI}/qwen3-0.6b-q4.gguf`});

  const r = esiti.length ? riepiloga(esiti, RIF) : null;
  const colorePunto =
    stato === 'pronto' ? colori.success : stato === 'errore' ? colori.danger : stato === 'in caricamento' ? colori.assistant : colori.danger;

  return (
    <ScrollView contentContainerStyle={s.contenuto}>
      <Text style={testo.title}>Modello sul telefono</Text>

      <Blocco>
        <View style={s.riga}>
          <View style={[s.punto, {backgroundColor: colorePunto}]} />
          <Text style={testo.body}>
            {stato === 'in caricamento' ? `In caricamento… ${Math.round(progresso)}%` : stato}
          </Text>
        </View>
        <Text style={[testo.tecnico, s.spazioSopra]}>{impostazioni.percorso}</Text>
        <Text style={testo.tecnico}>
          n_ctx {impostazioni.n_ctx} · thread {impostazioni.n_threads} · gpu layers {impostazioni.n_gpu_layers}
        </Text>
        {errore && <Text style={[testo.tecnico, {color: colori.danger}]}>{errore}</Text>}
        {modello && (
          <>
            <Text style={[testo.tecnico, s.spazioSopra]}>
              {modello.info.descrizione} · {(modello.info.dimensione / 1e9).toFixed(2)} GB · caricato in{' '}
              {(modello.info.caricamentoMs / 1000).toFixed(1)} s
            </Text>
            <Text style={testo.tecnico}>GPU: {modello.info.gpu ? 'sì' : `no (${modello.info.motivoNoGpu || 'disattivata'})`}</Text>
            <Text style={testo.tecnico} numberOfLines={4}>
              {modello.info.sistema}
            </Text>
          </>
        )}
        <View style={[s.riga, s.spazioSopraGrande]}>
          <View style={s.colonna}>
            <Pulsante
              titolo={stato === 'pronto' ? 'Ricarica' : 'Carica il modello'}
              onPress={() => carica()}
              disabilitato={stato === 'in caricamento' || inCorso}
            />
          </View>
          <View style={s.colonna}>
            <Pulsante titolo="Libera memoria" variante="secondary" onPress={rilascia} disabilitato={!modello || inCorso} />
          </View>
        </View>
      </Blocco>

      <Text style={testo.blockTitle}>Confronto con il Mac</Text>
      <Text style={testo.caption}>
        Ripete sulle {RIF.casi.length} note sintetiche le stesse chiamate registrate sul Mac e confronta le risposte una per una.
      </Text>
      <View style={s.riga}>
        <View style={s.colonna}>
          <Pulsante titolo="Prime 5 note" onPress={() => avviaConfronto(5)} disabilitato={!modello || inCorso} />
        </View>
        <View style={s.colonna}>
          <Pulsante titolo="Tutte" variante="secondary" onPress={() => avviaConfronto(RIF.casi.length)} disabilitato={!modello || inCorso} />
        </View>
      </View>
      <Pulsante titolo="Carica 0.6B (solo diagnostica)" variante="testo" onPress={caricaPiccolo} disabilitato={stato === 'in caricamento' || inCorso} />
      <Pulsante titolo="Diagnostica del prompt (nel log)" variante="testo" onPress={diagnostica} disabilitato={!modello || inCorso} />
      {inCorso && <Pulsante titolo="Ferma dopo questa nota" variante="testo" onPress={() => (fermare.current = true)} />}

      {r && (
        <Blocco>
          <Pill
            testo={inCorso ? `In corso ${esiti.length}` : r.noteIdentiche === r.note ? 'Tutto identico' : 'Differenze'}
          />
          <Text style={[testo.body, s.spazioSopra]}>
            Note identiche {r.noteIdentiche} / {r.note} · stessi frammenti {r.noteConStessiFrammenti} / {r.note}
          </Text>
          <Text style={testo.body}>
            Risposte uguali {r.chiamateUguali} / {r.chiamate}
          </Text>
          <Text style={[testo.tecnico, s.spazioSopra]}>
            mediana per nota: telefono {(r.msMedianaTelefono / 1000).toFixed(1)} s · Mac {(r.msMedianaMac / 1000).toFixed(1)} s
          </Text>
          <Text style={testo.tecnico}>
            token/s: lettura {r.tokenPromptAlSecondo.toFixed(1)} · generazione {r.tokenGeneratiAlSecondo.toFixed(1)}
          </Text>
        </Blocco>
      )}

      {esiti
        .filter(e => !e.identico)
        .map(e => (
          <View key={e.id} style={s.differenza}>
            <Text style={[testo.body, {color: colori.danger}]}>
              {e.id} · {e.stessiFrammenti ? 'stessi frammenti' : 'frammenti diversi'}
            </Text>
            <Text style={testo.tecnico}>{e.primaDifferenza}</Text>
          </View>
        ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenuto: {padding: spazio.s16, gap: spazio.s16},
  riga: {flexDirection: 'row', alignItems: 'center', gap: spazio.s8},
  colonna: {flex: 1},
  punto: {width: 8, height: 8, borderRadius: 4},
  spazioSopra: {marginTop: spazio.s8},
  spazioSopraGrande: {marginTop: spazio.s16},
  differenza: {gap: 2},
});
