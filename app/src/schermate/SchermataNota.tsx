/**
 * Schermata principale: scrivo una nota e l'assistente propone al massimo un'azione.
 *
 * Se il modello è caricato (schermata «Modello») analizza qualsiasi nota sul telefono.
 * Altrimenti funziona solo con le note di esempio, usando le risposte registrate, e
 * lo dice in chiaro per non presentare una simulazione come un risultato reale.
 *
 * Ogni nota analizzata viene salvata nell'archivio con il risultato della pipeline e la
 * risposta della persona. Le attività già aperte passano a Z per il controllo dei duplicati.
 */
import React, {useMemo, useState} from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import fixture from '../pipeline/dati/fixture_sintetiche.json';
import {CandidateResult, Uc01Result, analyzeNote} from '../pipeline/uc01';
import {Fixture, FixtureCase, recordedLlm} from '../pipeline/verifica';
import {llmDaModello, MisuraChiamata} from '../modello/llm';
import {useModello} from '../modello/StatoModello';
import {useArchivio} from '../archivio/StatoArchivio';
import {CampoNota, Etichetta, Pulsante, Scheda} from '../ui/componenti';
import {colori, raggio, spazio, testo} from '../ui/tema';

const ESEMPI = ['SINT-S11', 'SINT-S07', 'SINT-S04', 'SINT-S27', 'SINT-S06', 'SINT-S23'];

type Risposta = 'confermata' | 'rifiutata' | null;

export default function SchermataNota() {
  const casi = useMemo(() => (fixture as unknown as Fixture).casi, []);
  const esempi = useMemo(() => ESEMPI.map(id => casi.find(c => c.input.id === id) as FixtureCase), [casi]);
  const [nota, setNota] = useState('');
  const [esempio, setEsempio] = useState<FixtureCase | null>(null);
  const [risultato, setRisultato] = useState<Uc01Result | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [inCorso, setInCorso] = useState(false);
  const [risposta, setRisposta] = useState<Risposta>(null);
  const [dettagli, setDettagli] = useState(false);
  const [ms, setMs] = useState(0);
  const {stato, modello} = useModello();
  const {archivio, errore: erroreArchivio, aggiornato} = useArchivio();
  // La nota salvata che sto scrivendo: se la rianalizzo, aggiorno quella invece di crearne una nuova.
  const [notaId, setNotaId] = useState<number | null>(null);
  const [propostaId, setPropostaId] = useState<number | null>(null);
  const [nonMostrata, setNonMostrata] = useState<string | null>(null);
  const dalVivo = stato === 'pronto' && modello !== null;

  const nuovaNota = () => {
    setNota('');
    setEsempio(null);
    setNotaId(null);
    setRisultato(null);
    setAvviso(null);
    setRisposta(null);
  };

  const scegliEsempio = (c: FixtureCase) => {
    setNotaId(null);
    setNota(c.input.nota);
    setEsempio(c);
    setRisultato(null);
    setAvviso(null);
    setRisposta(null);
  };

  const analizza = async () => {
    setRisultato(null);
    setRisposta(null);
    setAvviso(null);
    setPropostaId(null);
    setNonMostrata(null);
    const registrata = esempio !== null && esempio.input.nota === nota;
    if (!dalVivo && !registrata) {
      setAvviso('Il modello non è caricato. Caricalo dalla schermata «Modello», oppure prova una delle note di esempio qui sotto senza modificarla.');
      return;
    }
    setInCorso(true);
    const t0 = Date.now();
    try {
      const misure: MisuraChiamata[] = [];
      const llm = dalVivo && modello ? llmDaModello(modello, misure) : recordedLlm(esempio as FixtureCase);
      const esistenti = archivio ? await archivio.esistentiPerZ() : [];
      const r = await analyzeNote(nota, llm, {esistenti});
      const durata = Date.now() - t0;
      if (archivio) {
        let id = notaId;
        if (id === null) {
          id = await archivio.creaNota(nota);
          setNotaId(id);
        } else {
          await archivio.modificaNota(id, nota);
        }
        const reg = await archivio.registraAnalisi(id, r, {origine: dalVivo ? 'modello' : 'registrata', ms: durata});
        setPropostaId(reg.proposta?.id ?? null);
        if (r.popup && !reg.proposta) {
          setNonMostrata('Avevo già proposto questo per la stessa nota e hai detto di no, quindi non te lo ripropongo.');
        }
        aggiornato();
      }
      setRisultato(r);
      setMs(durata);
    } catch (e) {
      setAvviso(String(e));
    } finally {
      setInCorso(false);
    }
  };

  const rispondi = async (r: Risposta) => {
    try {
      if (archivio && propostaId !== null) {
        if (r === 'confermata') {
          await archivio.accetta(propostaId);
        } else if (r === 'rifiutata') {
          await archivio.rifiuta(propostaId);
        }
        aggiornato();
      }
      setRisposta(r);
    } catch (e) {
      setAvviso(String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={s.contenuto} keyboardShouldPersistTaps="handled">
      <View style={s.statoModello}>
        <View style={[s.punto, {backgroundColor: dalVivo ? colori.successo : colori.attenzione}]} />
        <Text style={testo.tecnico}>
          {dalVivo ? 'modello sul telefono · on-device' : 'modello non caricato · solo esempi registrati'}
        </Text>
      </View>

      <View style={s.rigaTitolo}>
        <Text style={testo.titolo}>{notaId === null ? 'Nuova nota' : 'Nota salvata'}</Text>
        {notaId !== null && <Pulsante titolo="Nuova" variante="fantasma" onPress={nuovaNota} />}
      </View>
      {erroreArchivio && <Text style={[testo.tecnico, {color: colori.errore}]}>archivio non disponibile: {erroreArchivio}</Text>}
      <CampoNota
        valore={nota}
        onChange={t => {
          setNota(t);
          setRisultato(null);
        }}
        segnaposto="Scrivi un appunto, come lo scriveresti per te…"
      />

      <View style={s.riga}>
        <Text style={testo.etichetta}>ESEMPI</Text>
      </View>
      <View style={s.esempi}>
        {esempi.map(c => (
          <Pressable
            key={c.input.id}
            onPress={() => scegliEsempio(c)}
            style={[s.chip, esempio?.input.id === c.input.id && nota === c.input.nota && s.chipAttivo]}>
            <Text style={s.testoChip} numberOfLines={1}>
              {c.input.nota}
            </Text>
          </Pressable>
        ))}
      </View>

      <Pulsante titolo={inCorso ? 'Analisi…' : 'Analizza la nota'} onPress={analizza} disabilitato={inCorso || !nota.trim()} />
      {inCorso && <ActivityIndicator color={colori.accento} />}

      {avviso && (
        <Scheda style={{borderColor: colori.attenzione}}>
          <Text style={testo.corpo}>{avviso}</Text>
        </Scheda>
      )}

      {risultato && (
        <>
          {risultato.popup && !nonMostrata ? (
            <Popup candidato={risultato.popup} risposta={risposta} onRisposta={rispondi} />
          ) : (
            <Scheda>
              <Etichetta testo="Nessuna proposta" />
              <Text style={[testo.corpo, {marginTop: spazio.s}]}>{nonMostrata ?? motivoSilenzio(risultato)}</Text>
            </Scheda>
          )}

          <Pressable onPress={() => setDettagli(!dettagli)}>
            <Text style={[testo.piccolo, {color: colori.accento}]}>
              {dettagli ? 'Nascondi come ho deciso' : 'Come ho deciso'}
            </Text>
          </Pressable>
          {dettagli && <Dettagli risultato={risultato} ms={dalVivo ? ms : null} />}
        </>
      )}
    </ScrollView>
  );
}

const TIPO: Record<string, string> = {TASK: 'Attività', EVENT: 'Evento', FACT: 'Informazione'};

/** Perché non c'è popup, detto in modo comprensibile. */
function motivoSilenzio(r: Uc01Result): string {
  if (r.candidates.some(c => c.sandbox_reasons.includes('DUPLICATE_IN_SNAPSHOT'))) {
    return 'È già tra le tue attività aperte, quindi non la propongo di nuovo.';
  }
  return 'In questa nota non trovo niente da proporre, quindi non ti disturbo.';
}

function Popup(props: {candidato: CandidateResult; risposta: Risposta; onRisposta: (r: Risposta) => void}) {
  const c = props.candidato;
  const chiarimento = c.sandbox_gate === 'CLARIFY';
  return (
    <Scheda evidenziata>
      <View style={s.riga}>
        <Etichetta testo={chiarimento ? 'Da confermare' : 'Proposta'} tono={chiarimento ? 'attenzione' : 'accento'} />
        <Etichetta testo={TIPO[c.kind]} />
      </View>
      <Text style={[testo.sottotitolo, {marginTop: spazio.m}]}>{c.evidence}</Text>
      <Text style={[testo.piccolo, {marginTop: spazio.xs}]}>
        {chiarimento
          ? 'Dalla nota non è chiaro se è deciso. Vuoi aggiungerlo comunque?'
          : c.kind === 'EVENT'
            ? 'Vuoi che lo aggiunga al calendario?'
            : 'Vuoi che crei un promemoria?'}
      </Text>
      {props.risposta === null ? (
        <View style={[s.riga, {marginTop: spazio.l}]}>
          <View style={s.colonna}>
            <Pulsante titolo="Sì, aggiungi" onPress={() => props.onRisposta('confermata')} />
          </View>
          <View style={s.colonna}>
            <Pulsante titolo="No, grazie" variante="secondario" onPress={() => props.onRisposta('rifiutata')} />
          </View>
        </View>
      ) : (
        <Text style={[testo.piccolo, {marginTop: spazio.l}]}>
          {props.risposta === 'confermata'
            ? props.candidato.kind === 'EVENT'
              ? 'Aggiunto all\'archivio. Il collegamento con il calendario del telefono arriva più avanti.'
              : 'Aggiunta alle tue attività.'
            : 'Va bene, non lo propongo più per questa nota.'}
        </Text>
      )}
    </Scheda>
  );
}

function Dettagli({risultato, ms}: {risultato: Uc01Result; ms: number | null}) {
  const selezionato = risultato.variants['S2-V'];
  return (
    <Scheda>
      <Text style={testo.etichetta}>FRAMMENTI ESTRATTI (X0) E DECISIONI</Text>
      {risultato.candidates.length === 0 && <Text style={[testo.piccolo, {marginTop: spazio.s}]}>Nessun frammento.</Text>}
      {risultato.candidates.map((c, i) => {
        const d = selezionato.diagnostics[i];
        const motivi = Array.from(new Set([...c.sandbox_reasons, ...d.reject_reasons]));
        return (
          <View key={c.id} style={s.frammento}>
            <Text style={testo.corpo}>«{c.evidence}»</Text>
            <Text style={testo.tecnico}>
              C2 {c.kind}/{c.intent} · Z {c.sandbox_gate} · S2-V {d.selected ? 'SCELTO' : d.eligible ? 'ammesso' : 'escluso'}
            </Text>
            {motivi.length > 0 && <Text style={[testo.tecnico, {color: colori.attenzione}]}>{motivi.join(' · ')}</Text>}
          </View>
        );
      })}
      {risultato.errors.length > 0 && <Text style={[testo.tecnico, {color: colori.errore}]}>{risultato.errors.join(' · ')}</Text>}
      <Text style={[testo.tecnico, {marginTop: spazio.s}]}>chiamate al modello: {risultato.modelCalls}
        {ms !== null ? ` · ${(ms / 1000).toFixed(1)} s` : ' · risposte registrate'}
      </Text>
    </Scheda>
  );
}

const s = StyleSheet.create({
  contenuto: {padding: spazio.l, gap: spazio.l},
  statoModello: {flexDirection: 'row', alignItems: 'center', gap: spazio.s},
  punto: {width: 8, height: 8, borderRadius: 4},
  riga: {flexDirection: 'row', gap: spazio.s, alignItems: 'center'},
  rigaTitolo: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  esempi: {flexDirection: 'row', flexWrap: 'wrap', gap: spazio.s, marginTop: -spazio.s},
  chip: {
    maxWidth: '100%',
    paddingHorizontal: spazio.m,
    paddingVertical: spazio.s,
    borderRadius: raggio.pillola,
    borderWidth: 1,
    borderColor: colori.bordo,
    backgroundColor: colori.superficie,
  },
  chipAttivo: {borderColor: colori.accento, backgroundColor: colori.accentoTenue},
  testoChip: {color: colori.testo, fontSize: 13},
  frammento: {marginTop: spazio.m, gap: 2},
  colonna: {flex: 1},
});
