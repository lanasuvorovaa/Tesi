/**
 * Scrittura di una nota e proposta dell'assistente (al massimo una per nota).
 *
 * Se il modello è caricato (Impostazioni › Modello) analizza qualsiasi nota sul telefono.
 * Altrimenti funziona solo con le note di esempio, usando le risposte registrate, e lo dice
 * in chiaro per non presentare una simulazione come un risultato reale.
 *
 * Ogni nota analizzata viene salvata nell'archivio con il risultato della pipeline e la
 * risposta della persona. Le attività già aperte passano a Z per il controllo dei duplicati.
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {ArrowLeft} from 'lucide-react-native';
import fixture from '../pipeline/dati/fixture_sintetiche.json';
import {Uc01Result, analyzeNote} from '../pipeline/uc01';
import {Fixture, FixtureCase, recordedLlm} from '../pipeline/verifica';
import {llmDaModello, MisuraChiamata} from '../modello/llm';
import {useModello} from '../modello/StatoModello';
import {useArchivio} from '../archivio/StatoArchivio';
import {Commento, GIA_RIFIUTATA, Giudizio, Proattivita, PRUDENZA, SOLO_ESPLICITE, Tipo} from '../archivio/archivio';
import {Blocco, CampoNota, Pill, Pulsante, PulsanteTondo} from '../ui/componenti';
import {carattere, colori, raggio, spazio, testo} from '../ui/tema';

const ESEMPI = ['SINT-S11', 'SINT-S07', 'SINT-S04', 'SINT-S27', 'SINT-S06', 'SINT-S23'];

/** La proposta da mostrare, nata ora o rimasta in attesa dall'ultima volta. */
interface Vista {
  id: number | null;
  frammento: string;
  tipo: Tipo;
  incerta: boolean;
}

type Esito = {testo: string} | null;

const conMaiuscola = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default function SchermataScrittura(props: {notaId: number | null; onChiudi: () => void}) {
  const casi = useMemo(() => (fixture as unknown as Fixture).casi, []);
  const esempi = useMemo(() => ESEMPI.map(id => casi.find(c => c.input.id === id) as FixtureCase), [casi]);
  const {stato, modello} = useModello();
  const {archivio, errore: erroreArchivio, aggiornato, versione} = useArchivio();
  const [proattivita, setProattivita] = useState<Proattivita>('normale');
  const spenta = proattivita === 'spenta';

  useEffect(() => {
    archivio
      ?.proattivita()
      .then(setProattivita)
      .catch(() => {});
  }, [archivio, versione]);
  const dalVivo = stato === 'pronto' && modello !== null;

  const [notaId, setNotaId] = useState<number | null>(props.notaId);
  const [nota, setNota] = useState('');
  const [scrivendo, setScrivendo] = useState(props.notaId === null);
  const [esempio, setEsempio] = useState<FixtureCase | null>(null);
  const [risultato, setRisultato] = useState<Uc01Result | null>(null);
  // Registro delle decisioni: l'analisi mostrata, la sua proposta e i commenti già lasciati.
  const [analisiId, setAnalisiId] = useState<number | null>(null);
  const [propostaMostrata, setPropostaMostrata] = useState<number | null>(null);
  const [commenti, setCommenti] = useState<Commento[]>([]);
  const [vista, setVista] = useState<Vista | null>(null);
  const [esito, setEsito] = useState<Esito>(null);
  const [silenzio, setSilenzio] = useState<string | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [inCorso, setInCorso] = useState(false);
  const [dettagli, setDettagli] = useState(false);
  const [ms, setMs] = useState<number | null>(null);

  // Nota già salvata: testo, eventuale proposta ancora in attesa e ultima analisi.
  useEffect(() => {
    if (props.notaId === null || !archivio) {
      return;
    }
    let vivo = true;
    (async () => {
      const n = await archivio.nota(props.notaId as number);
      const proposte = await archivio.proposteDellaNota(props.notaId as number);
      const recente = await archivio.analisiRecente(props.notaId as number);
      if (!vivo || !n) {
        return;
      }
      setNota(n.testo);
      setRisultato(recente?.risultato ?? null);
      setAnalisiId(recente?.id ?? null);
      setCommenti(recente?.commenti ?? []);
      const mostrata = proposte.find(x => x.analisiId === recente?.id && x.stato !== 'non mostrata');
      setPropostaMostrata(mostrata?.id ?? null);
      const p = proposte.find(x => x.stato === 'in attesa');
      if (p) {
        setVista({id: p.id, frammento: p.frammento, tipo: p.tipo, incerta: p.livello === 'CLARIFY'});
      }
    })();
    return () => {
      vivo = false;
    };
  }, [props.notaId, archivio]);

  const pulisci = () => {
    setRisultato(null);
    setAnalisiId(null);
    setPropostaMostrata(null);
    setCommenti([]);
    setVista(null);
    setEsito(null);
    setSilenzio(null);
    setAvviso(null);
    setDettagli(false);
  };

  const scegliEsempio = (c: FixtureCase) => {
    pulisci();
    setNota(c.input.nota);
    setEsempio(c);
  };

  /** Con l'assistente spento la nota si salva e basta. */
  const salvaSenzaAnalisi = async () => {
    pulisci();
    if (!archivio) {
      return;
    }
    try {
      if (notaId === null) {
        setNotaId(await archivio.creaNota(nota));
      } else {
        await archivio.modificaNota(notaId, nota);
      }
      aggiornato();
      setScrivendo(false);
      setSilenzio("Nota salvata. L'assistente è spento, lo riaccendi da Impostazioni › Assistente.");
    } catch (e) {
      setAvviso(String(e instanceof Error ? e.message : e));
    }
  };

  const analizza = async () => {
    if (spenta) {
      return salvaSenzaAnalisi();
    }
    pulisci();
    const registrata = esempio !== null && esempio.input.nota === nota;
    if (!dalVivo && !registrata) {
      setAvviso('Il modello non è caricato. Caricalo da Impostazioni › Modello, oppure prova una delle note di esempio senza modificarla.');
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
      let nuova: Vista | null = null;
      let motivo: string | null = null;
      if (archivio) {
        let id = notaId;
        if (id === null) {
          id = await archivio.creaNota(nota);
          setNotaId(id);
        } else {
          await archivio.modificaNota(id, nota);
        }
        const reg = await archivio.registraAnalisi(id, r, {origine: dalVivo ? 'modello' : 'registrata', ms: durata});
        setAnalisiId(reg.analisiId);
        setPropostaMostrata(reg.proposta?.id ?? null);
        if (reg.proposta) {
          const p = reg.proposta;
          nuova = {id: p.id, frammento: p.frammento, tipo: p.tipo, incerta: p.livello === 'CLARIFY'};
        } else if (reg.nonMostrata) {
          motivo = spiegaNonMostrata(reg.nonMostrata, r.popup?.kind);
        }
        aggiornato();
      } else if (r.popup && (r.popup.kind === 'TASK' || r.popup.kind === 'EVENT')) {
        nuova = {id: null, frammento: r.popup.evidence, tipo: r.popup.kind, incerta: r.popup.sandbox_gate === 'CLARIFY'};
      }
      setRisultato(r);
      setVista(nuova);
      setSilenzio(nuova ? null : motivo ?? motivoSilenzio(r));
      setMs(dalVivo ? durata : null);
      setScrivendo(false);
    } catch (e) {
      setAvviso(String(e instanceof Error ? e.message : e));
    } finally {
      setInCorso(false);
    }
  };

  const accetta = async (titolo: string, tipo: Tipo) => {
    if (archivio && vista?.id != null) {
      await archivio.accetta(vista.id, {titolo, tipo});
      aggiornato();
    }
    setEsito({
      testo:
        tipo === 'EVENT'
          ? 'Aggiunto ai tuoi eventi. Il collegamento con il calendario del telefono arriva più avanti.'
          : 'Aggiunta alle tue attività.',
    });
  };

  const rifiuta = async () => {
    if (archivio && vista?.id != null) {
      await archivio.rifiuta(vista.id);
      aggiornato();
    }
    setVista(null);
    setEsito({testo: 'Va bene, non lo propongo più per questa nota.'});
  };

  const fatto = (e: unknown) => setAvviso(String(e instanceof Error ? e.message : e));

  return (
    <View style={s.radice}>
      <View style={s.testata}>
        <PulsanteTondo icona={ArrowLeft} etichetta="Indietro" onPress={props.onChiudi} />
        <View style={s.statoModello}>
          <View style={[s.punto, {backgroundColor: dalVivo && !spenta ? colori.success : colori.lineStrong}]} />
          <Text style={testo.caption}>
            {spenta ? 'assistente spento' : dalVivo ? 'modello sul telefono' : 'solo note di esempio'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.contenuto} keyboardShouldPersistTaps="handled">
        {erroreArchivio && <Text style={[testo.caption, {color: colori.danger}]}>Archivio non disponibile: {erroreArchivio}</Text>}

        {scrivendo ? (
          <CampoNota
            autoFocus={props.notaId === null}
            valore={nota}
            onChange={t => {
              setNota(t);
              pulisci();
            }}
            segnaposto="Scrivi come ti viene…"
          />
        ) : (
          <Pressable accessibilityHint="Tocca per modificare la nota" onPress={() => setScrivendo(true)}>
            <NotaConFrase nota={nota} frase={vista && !esito ? vista.frammento : null} />
          </Pressable>
        )}

        {scrivendo && !dalVivo && !spenta && (
          <View style={s.esempi}>
            <Text style={testo.caption}>Prova con un esempio</Text>
            <View style={s.righeEsempi}>
              {esempi.map(c => {
                const on = esempio?.input.id === c.input.id && nota === c.input.nota;
                return (
                  <Pressable
                    key={c.input.id}
                    accessibilityRole="button"
                    onPress={() => scegliEsempio(c)}
                    style={[s.esempio, on && s.esempioOn]}>
                    <Text style={[testo.micro, on && {color: colori.onInk}]} numberOfLines={1}>
                      {c.input.nota}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {avviso && <Text style={testo.body}>{avviso}</Text>}

        {inCorso && (
          <View style={s.attesa}>
            <ActivityIndicator color={colori.ink} />
            <Text style={testo.caption}>Leggo la nota sul telefono…</Text>
          </View>
        )}

        {vista && !inCorso && (
          <BloccoProposta
            key={`${vista.id}-${vista.frammento}`}
            vista={vista}
            confermata={esito !== null}
            onSi={(titolo, tipo) => accetta(titolo, tipo).catch(fatto)}
            onNo={() => rifiuta().catch(fatto)}
            onChiusa={() => setVista(null)}
            onComeHoDeciso={() => setDettagli(!dettagli)}
            dettagliAperti={dettagli}
          />
        )}

        {!vista && esito && <Text style={testo.body}>{esito.testo}</Text>}
        {!vista && !esito && silenzio && <Text style={testo.body}>{silenzio}</Text>}

        {!vista && risultato && !inCorso && (
          <Pulsante
            titolo={dettagli ? 'Nascondi come ho deciso' : 'Come ho deciso'}
            variante="secondary"
            piccolo
            style={s.inizio}
            onPress={() => setDettagli(!dettagli)}
          />
        )}
        {dettagli && risultato && <ComeHoDeciso risultato={risultato} ms={ms} />}

        {risultato && !inCorso && analisiId !== null && archivio && (
          <Commenta
            key={analisiId}
            conProposta={propostaMostrata !== null}
            giaInviati={commenti.length}
            onInvia={async (giudizio, testoLibero) => {
              const c = await archivio.commenta(analisiId, {giudizio, testo: testoLibero, propostaId: propostaMostrata});
              setCommenti(x => [...x, c]);
            }}
          />
        )}
      </ScrollView>

      {(scrivendo || !risultato) && !inCorso && (
        <View style={s.piede}>
          <Pulsante
            titolo={spenta ? 'Salva' : risultato ? 'Rileggi la nota' : 'Fatto'}
            onPress={analizza}
            disabilitato={!nota.trim()}
          />
        </View>
      )}
    </View>
  );
}

/** Perché una proposta trovata non è stata mostrata (regole anti-invadenza). */
function spiegaNonMostrata(motivo: string, tipo: string | undefined): string {
  if (motivo === GIA_RIFIUTATA) {
    return 'Avevo già proposto questo per la stessa nota e hai detto di no, quindi non te lo ripropongo.';
  }
  if (motivo === SOLO_ESPLICITE) {
    return 'Forse c\'era qualcosa da fare, ma non era chiaro se fosse deciso. Hai scelto di vedere solo le cose esplicite, quindi non te lo propongo.';
  }
  if (motivo === PRUDENZA) {
    const cosa = tipo === 'EVENT' ? 'eventi' : 'attività';
    return `Ultimamente hai detto di no alle mie proposte di ${cosa}, quindi per ora te ne propongo solo quando la nota è chiara. Qui non lo era.`;
  }
  return 'Non ho trovato nulla da proporre. La nota resta salvata così.';
}

/** Perché non c'è proposta, detto in modo comprensibile. */
function motivoSilenzio(r: Uc01Result): string {
  if (r.candidates.some(c => c.sandbox_reasons.includes('DUPLICATE_IN_SNAPSHOT'))) {
    return 'È già tra le tue attività aperte, quindi non la propongo di nuovo.';
  }
  return 'Non ho trovato nulla da proporre. La nota resta salvata così.';
}

/** Il testo della nota con la frase usata per la proposta evidenziata in assistant-soft. */
function NotaConFrase({nota, frase}: {nota: string; frase: string | null}) {
  const i = frase ? nota.toLowerCase().indexOf(frase.toLowerCase()) : -1;
  if (!frase || i < 0) {
    return <Text style={testo.note}>{nota}</Text>;
  }
  return (
    <Text style={testo.note}>
      {nota.slice(0, i)}
      <Text style={{backgroundColor: colori.assistantSoft}}>{nota.slice(i, i + frase.length)}</Text>
      {nota.slice(i + frase.length)}
    </Text>
  );
}

const CURVA = Easing.bezier(0.2, 0.8, 0.2, 1);

function BloccoProposta(props: {
  vista: Vista;
  confermata: boolean;
  onSi: (titolo: string, tipo: Tipo) => void;
  onNo: () => void;
  onChiusa: () => void;
  onComeHoDeciso: () => void;
  dettagliAperti: boolean;
}) {
  const {vista} = props;
  const [modifica, setModifica] = useState(false);
  const [titolo, setTitolo] = useState(conMaiuscola(vista.frammento));
  const [tipo, setTipo] = useState<Tipo>(vista.tipo);
  const sale = useRef(new Animated.Value(0)).current;
  const [ridotto, setRidotto] = useState(false);

  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(r => vivo && setRidotto(r))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    Animated.timing(sale, {toValue: 1, duration: ridotto ? 100 : 220, easing: CURVA, useNativeDriver: true}).start();
  }, [sale, ridotto]);

  // Dopo «Sì, aggiungi» la conferma resta 900 ms, poi il blocco scende.
  const {confermata, onChiusa} = props;
  useEffect(() => {
    if (!confermata) {
      return;
    }
    const t = setTimeout(() => {
      Animated.timing(sale, {toValue: 0, duration: ridotto ? 100 : 160, easing: CURVA, useNativeDriver: true}).start(() =>
        onChiusa(),
      );
    }, 900);
    return () => clearTimeout(t);
  }, [confermata, onChiusa, sale, ridotto]);

  const stileAnimato = {
    opacity: sale,
    transform: ridotto ? [] : [{translateY: sale.interpolate({inputRange: [0, 1], outputRange: [40, 0]})}],
  };
  const lungo = titolo.length > 26;

  return (
    <Animated.View style={[s.proposta, stileAnimato]}>
      <Blocco ruolo="assistant" grande style={s.bloccoProposta}>
        <View style={s.riga}>
          {vista.incerta ? <PillIncerta /> : <Pill testo="Proposta" ruolo="assistant" />}
          <Pill testo={tipo === 'EVENT' ? 'Evento' : 'Attività'} ruolo={tipo === 'EVENT' ? 'event' : 'task'} />
        </View>

        {modifica ? (
          <View style={s.modifica}>
            <TextInput
              value={titolo}
              onChangeText={setTitolo}
              style={[testo.blockTitle, s.campoTitolo]}
              cursorColor={colori.ink}
              selectionColor={colori.assistantSoft}
              accessibilityLabel="Titolo"
              multiline
            />
            <View style={s.riga}>
              <Pulsante titolo="Attività" piccolo variante={tipo === 'TASK' ? 'secondary' : 'outline'} onPress={() => setTipo('TASK')} />
              <Pulsante titolo="Evento" piccolo variante={tipo === 'EVENT' ? 'secondary' : 'outline'} onPress={() => setTipo('EVENT')} />
            </View>
          </View>
        ) : (
          <Text style={lungo ? testo.title : testo.display}>{titolo}</Text>
        )}

        {props.confermata ? (
          <Text style={[testo.body, carattere(500)]}>{tipo === 'EVENT' ? 'Aggiunto.' : 'Aggiunta.'}</Text>
        ) : (
          <>
            <Text style={[testo.body, carattere(500)]}>
              {vista.incerta
                ? 'Dalla nota non è chiaro se è deciso. Vuoi aggiungerlo comunque?'
                : tipo === 'EVENT'
                  ? 'Vuoi che lo aggiunga al calendario?'
                  : 'Vuoi che lo aggiunga alle attività?'}
            </Text>
            <View style={s.riga}>
              <Pulsante titolo="No, grazie" variante="secondary" style={s.meta} onPress={props.onNo} />
              <Pulsante
                titolo="Sì, aggiungi"
                style={s.meta}
                disabilitato={!titolo.trim()}
                onPress={() => props.onSi(titolo.trim(), tipo)}
              />
            </View>
          </>
        )}
      </Blocco>
      {!props.confermata && (
        <View style={s.riga}>
          <Pulsante
            titolo={modifica ? 'Fine modifica' : 'Modifica'}
            variante="secondary"
            piccolo
            style={s.meta}
            onPress={() => setModifica(!modifica)}
          />
          <Pulsante
            titolo={props.dettagliAperti ? 'Nascondi' : 'Come ho deciso'}
            variante="secondary"
            piccolo
            style={s.meta}
            onPress={props.onComeHoDeciso}
          />
        </View>
      )}
    </Animated.View>
  );
}

/**
 * Commento per il test con gli utenti. Con una proposta: utile, sbagliata, mancava qualcosa.
 * Senza proposta: giusto così (utile) oppure mi serviva una proposta (mancava qualcosa).
 */
function Commenta(props: {conProposta: boolean; giaInviati: number; onInvia: (g: Giudizio | null, testo: string) => Promise<void>}) {
  const [giudizio, setGiudizio] = useState<Giudizio | null>(null);
  const [testoLibero, setTestoLibero] = useState('');
  const [inviato, setInviato] = useState(props.giaInviati > 0);
  const [errore, setErrore] = useState<string | null>(null);
  const scelte: Array<{g: Giudizio; etichetta: string}> = props.conProposta
    ? [
        {g: 'utile', etichetta: 'Utile'},
        {g: 'sbagliata', etichetta: 'Sbagliata'},
        {g: 'mancava qualcosa', etichetta: 'Mancava qualcosa'},
      ]
    : [
        {g: 'utile', etichetta: 'Giusto così'},
        {g: 'mancava qualcosa', etichetta: 'Mi serviva una proposta'},
      ];

  if (inviato) {
    return (
      <View style={s.commento}>
        <Text style={testo.caption}>Grazie, ho salvato il tuo commento.</Text>
        <Pulsante titolo="Aggiungi un altro commento" variante="testo" piccolo style={s.inizio} onPress={() => setInviato(false)} />
      </View>
    );
  }

  const invia = () => {
    setErrore(null);
    props
      .onInvia(giudizio, testoLibero)
      .then(() => {
        setInviato(true);
        setGiudizio(null);
        setTestoLibero('');
      })
      .catch(e => setErrore(String(e instanceof Error ? e.message : e)));
  };

  return (
    <View style={s.commento}>
      <Text style={testo.caption}>{props.conProposta ? 'Com\'era questa proposta?' : 'Andava bene non proporre niente?'}</Text>
      <View style={s.righeEsempi}>
        {scelte.map(({g, etichetta}) => {
          const on = giudizio === g;
          return (
            <Pressable
              key={g}
              accessibilityRole="radio"
              accessibilityState={{selected: on}}
              onPress={() => setGiudizio(on ? null : g)}
              style={[s.scelta, on && s.sceltaOn]}>
              <Text style={[testo.micro, carattere(600), on && {color: colori.onInk}]}>{etichetta}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={testoLibero}
        onChangeText={setTestoLibero}
        placeholder="Vuoi aggiungere qualcosa? (facoltativo)"
        placeholderTextColor={colori.inkMuted}
        cursorColor={colori.ink}
        selectionColor={colori.assistantSoft}
        multiline
        style={[testo.body, s.campoCommento]}
      />
      <Pulsante
        titolo="Invia il commento"
        variante="secondary"
        piccolo
        style={s.inizio}
        disabilitato={!giudizio && !testoLibero.trim()}
        onPress={invia}
      />
      {errore && <Text style={[testo.caption, {color: colori.danger}]}>{errore}</Text>}
    </View>
  );
}

/** «Da confermare»: pillola con bordo tratteggiato line-strong. */
function PillIncerta() {
  return (
    <View style={s.pillIncerta}>
      <Text style={testo.micro}>Da confermare</Text>
    </View>
  );
}

const SPIEGA_GATE: Record<string, string> = {
  PROPOSE: 'si può proporre',
  CLARIFY: 'da chiedere prima',
  BLOCKED: 'fermata dai controlli',
};

function ComeHoDeciso({risultato, ms}: {risultato: Uc01Result; ms: number | null}) {
  const selezionato = risultato.variants['S2-V'];
  return (
    <Blocco style={s.come}>
      <Pill testo="Come ho deciso" ruolo="assistant" />
      <Text style={testo.body}>
        {risultato.candidates.length === 0
          ? 'Non ho trovato frasi che parlano di qualcosa da fare.'
          : `Ho trovato ${risultato.candidates.length === 1 ? 'una frase' : `${risultato.candidates.length} frasi`} e ne propongo al massimo una.`}
      </Text>
      {risultato.candidates.map((c, i) => {
        const d = selezionato.diagnostics[i];
        const motivi = Array.from(new Set([...c.sandbox_reasons, ...d.reject_reasons]));
        return (
          <View key={c.id} style={s.frammento}>
            <Text style={[testo.body, carattere(600)]}>«{c.evidence}»</Text>
            <Text style={testo.caption}>
              {d.selected ? 'Scelta' : d.eligible ? 'Possibile, non scelta' : 'Esclusa'} · {SPIEGA_GATE[c.sandbox_gate] ?? c.sandbox_gate}
            </Text>
            <Text style={testo.tecnico}>
              C2 {c.kind}/{c.intent} · Z {c.sandbox_gate}
              {motivi.length > 0 ? ` · ${motivi.join(' · ')}` : ''}
            </Text>
          </View>
        );
      })}
      {risultato.errors.length > 0 && <Text style={[testo.tecnico, {color: colori.danger}]}>{risultato.errors.join(' · ')}</Text>}
      <Text style={testo.tecnico}>
        chiamate al modello: {risultato.modelCalls}
        {ms !== null ? ` · ${(ms / 1000).toFixed(1)} s` : ''}
      </Text>
    </Blocco>
  );
}

const s = StyleSheet.create({
  radice: {flex: 1},
  testata: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spazio.s16,
    paddingTop: spazio.s8,
  },
  statoModello: {flexDirection: 'row', alignItems: 'center', gap: spazio.s8},
  punto: {width: 8, height: 8, borderRadius: 4},
  contenuto: {padding: spazio.s16, paddingTop: spazio.s20, gap: spazio.s16, paddingBottom: 40},
  esempi: {gap: spazio.s8},
  righeEsempi: {flexDirection: 'row', flexWrap: 'wrap', gap: spazio.s8},
  esempio: {
    maxWidth: '100%',
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: raggio.full,
    borderWidth: 1,
    borderColor: colori.line,
    backgroundColor: colori.surface,
  },
  esempioOn: {backgroundColor: colori.ink, borderColor: colori.ink},
  attesa: {flexDirection: 'row', alignItems: 'center', gap: spazio.s12},
  proposta: {gap: spazio.s8},
  bloccoProposta: {gap: spazio.s16},
  riga: {flexDirection: 'row', alignItems: 'center', gap: spazio.s8},
  meta: {flex: 1},
  modifica: {gap: spazio.s12},
  campoTitolo: {backgroundColor: colori.surface, borderRadius: raggio.md, padding: 14},
  pillIncerta: {
    height: 26,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: raggio.full,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colori.lineStrong,
  },
  inizio: {alignSelf: 'flex-start'},
  come: {gap: spazio.s12},
  frammento: {gap: 2},
  commento: {gap: spazio.s8, paddingTop: spazio.s8},
  scelta: {
    height: spazio.s44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: raggio.full,
    borderWidth: 1,
    borderColor: colori.line,
    backgroundColor: colori.surface,
  },
  sceltaOn: {backgroundColor: colori.ink, borderColor: colori.ink},
  campoCommento: {minHeight: 56, paddingHorizontal: spazio.s16, paddingVertical: 12, borderRadius: 22, backgroundColor: colori.surface},
  piede: {paddingHorizontal: spazio.s16, paddingVertical: spazio.s12},
});
