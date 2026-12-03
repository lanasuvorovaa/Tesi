# Brief per il design dell'app

Questo brief serve per progettare l'interfaccia dell'app, anche con uno strumento esterno. Il risultato poi lo porto nel codice React Native. Descrive l'idea dell'app, come si usa, le pagine che ho in mente e cosa si fa in ciascuna.

## 1. L'idea principale

Un quaderno di note per il telefono con un assistente discreto. Scrivo i miei appunti come li scriverei per me, veloci e disordinati. Quando salvo una nota, l'assistente la legge e, solo se trova qualcosa di concreto da fare, mi propone **una sola azione**: un promemoria oppure un appuntamento in calendario. Io decido se accettarla, modificarla o rifiutarla. Se nella nota non c'è niente di utile, l'assistente sta zitto.

Il modello di linguaggio gira sul telefono, senza internet. Le note non escono mai dal dispositivo.

**Cosa NON è:** non è una chat con l'intelligenza artificiale, non è un'agenda da compilare a mano e non agisce mai da sola. L'assistente propone, la persona decide, il codice esegue.

### Come la uso in una giornata

1. In metro scrivo «domani dentista alle 15, prima passare in farmacia» e salvo.
2. Dopo qualche secondo compare dal basso una proposta: «Evento · Dentista · domani 15:00. Vuoi che lo aggiunga al calendario?»
3. Correggo l'ora se serve, tocco «Sì, aggiungi» e il calendario del telefono si apre con l'evento già compilato.
4. Più tardi scrivo «mi piacerebbe un giorno imparare il giapponese». L'assistente non propone niente, perché è un desiderio e non un impegno.
5. La sera apro «Attività» e vedo cosa ho ancora da fare, con le scadenze arrivate dalle note.
6. Se una proposta mi sembra strana, apro «Come ho deciso» e vedo quali frasi ha considerato e perché ha scelto quella.

### Il flusso principale

```
Scrivo la nota → Salvo → Analisi sul telefono (1–10 s)
   → nessuna proposta (resta solo la nota, nessun disturbo)
   → proposta sicura   → Sì / Modifica / No
   → proposta incerta  → «Non è chiaro se è deciso» → Sì / Modifica / No
Sì → attività nell'archivio dell'app oppure evento nel calendario del telefono
```

## 2. Stile scelto

Moderno e tecnologico, tema scuro come base. Deve far percepire che l'intelligenza artificiale lavora in locale (privacy, modello sul dispositivo) senza diventare un'interfaccia da programmatori. Le note restano protagoniste, l'assistente si fa notare poco.

## 3. Principi di esperienza

1. **Non invadente.** Al massimo una proposta per nota. Se non c'è niente di utile, l'app non mostra niente. Una proposta rifiutata non viene riproposta. Una proposta sbagliata è peggio di una proposta mancata.
2. **Decide sempre la persona.** Niente viene salvato o creato senza conferma. «Sì» e «No» hanno quasi la stessa importanza visiva.
3. **Spiegabile.** Si può sempre vedere perché l'app ha proposto qualcosa o perché è stata zitta.
4. **Onesta sull'incertezza.** Le proposte incerte sono visivamente diverse da quelle sicure.
5. **Privacy visibile.** Un indicatore discreto ricorda che tutto avviene sul telefono.

## 4. Navigazione

Barra in basso con quattro voci:

| Voce | Pagina |
|---|---|
| Note | Elenco note (pagina iniziale) |
| Attività | Promemoria e eventi creati dalle note |
| Chiedi | Domande sui miei dati |
| Impostazioni | Modello, calendario, proattività, privacy |

Un pulsante ben visibile per scrivere una nuova nota è sempre raggiungibile dall'elenco note. La proposta compare come foglio che sale dal basso sopra la nota, non come pagina separata.

## 5. Le pagine

Per ogni pagina indico a cosa serve, cosa si vede, cosa può fare la persona e gli stati da disegnare. Le pagine A–G sono essenziali, H–I sono in forma ridotta, le ultime sono facoltative.

### A. Primo avvio

**A cosa serve.** Spiegare in pochi secondi cosa fa l'app e preparare il modello.

**Cosa si vede.** Due o tre schermate brevi: «Scrivi come vuoi», «Ti propongo solo quello che serve», «Tutto resta sul telefono». Poi la preparazione del modello (circa 1 GB) con barra di avanzamento. Infine la richiesta del permesso per il calendario, con la spiegazione di cosa serve.

**Azioni.** Avanti, salta la presentazione, consenti o rifiuta il calendario (l'app funziona anche senza, propone solo attività).

**Stati.** Presentazione, preparazione in corso, preparazione fallita (riprova), pronto.

### B. Elenco note (pagina iniziale)

**A cosa serve.** Ritrovare le note e vedere a colpo d'occhio quali hanno una proposta in attesa.

**Cosa si vede.** Lista delle note dalla più recente, con le prime righe del testo e la data. Una piccola etichetta sulle note che hanno generato un'attività o un evento, e un segno diverso per quelle con proposta ancora in attesa. In alto l'indicatore discreto «sul dispositivo».

**Azioni.** Nuova nota, apri una nota, cerca nel testo, elimina una nota (con conferma).

**Stati.** Vuoto alla prima apertura (con un invito a scrivere la prima nota), con note, ricerca con risultati, ricerca senza risultati.

### C. Scrittura della nota

**A cosa serve.** Scrivere velocemente, senza campi da compilare. È la pagina più usata.

**Cosa si vede.** Un campo di testo libero che occupa quasi tutto lo schermo, il pulsante «Salva» e un contatore discreto quando ci si avvicina al limite di 600 caratteri. Dopo il salvataggio, un indicatore di analisi in corso poco invadente: la persona può continuare a usare l'app mentre l'assistente lavora.

**Azioni.** Scrivi, salva, annulla, riapri una nota salvata e modificala (la modifica fa ripartire l'analisi).

**Stati.** Vuota, mentre scrivo, analisi in corso (da 1 a 10 secondi), nessuna proposta (nessun popup, al massimo un piccolo segno «analizzata»), proposta pronta (sale il foglio della pagina D), errore del modello (la nota è comunque salvata).

### D. Proposta (foglio dal basso)

**A cosa serve.** È il cuore dell'app: trasformare una frase della nota in un'azione, solo con il consenso della persona.

**Cosa si vede.**
- il tipo: **Attività** (promemoria) oppure **Evento** (calendario)
- il livello: **Proposta** se è sicura, **Da confermare** se dalla nota non è chiaro che sia deciso
- il testo proposto. Oggi è la frase presa dalla nota, per esempio «domani devo chiamare il tecnico». Più avanti diventerà un titolo con data e ora («Chiamare il tecnico · domani»). Il design deve funzionare con entrambi
- la frase originale della nota evidenziata, per far capire da dove viene
- la domanda finale: «Vuoi che crei un promemoria?» oppure «Vuoi che lo aggiunga al calendario?». Per le incerte: «Dalla nota non è chiaro se è deciso. Vuoi aggiungerlo comunque?»

**Azioni.** Sì, aggiungi. Modifica (apre la pagina E). No, grazie. Un link piccolo «Come ho deciso» (pagina F). Un modo rapido per lasciare un commento sulla proposta: «utile», «sbagliata», «mancava qualcosa» e testo libero (mi serve per il test con gli utenti).

**Stati.** Attività, evento, da confermare, confermata (breve conferma e il foglio si chiude), rifiutata (il foglio si chiude e la proposta non torna), commento inviato.

### E. Modifica della proposta

**A cosa serve.** Correggere la proposta prima di accettarla, invece di rifiutarla del tutto.

**Cosa si vede.** Titolo, tipo (attività o evento), data, ora, eventuali persone. Per gli eventi, cosa verrà aperto nel calendario del telefono.

**Azioni.** Cambia i campi, passa da attività a evento e viceversa, salva e conferma, annulla.

**Stati.** Campi completi, dato mancante (per esempio un evento senza ora), salvataggio.

### F. Come ho deciso

**A cosa serve.** Rendere trasparente il ragionamento: perché l'app ha proposto quella cosa o perché è stata zitta. Serve alla persona per fidarsi e a me per la tesi.

**Cosa si vede.** Le frasi che l'assistente ha estratto dalla nota, ciascuna con il tipo (attività, evento, informazione) e la decisione in linguaggio comprensibile. Per esempio: «Ho già pagato la bolletta» → scartata, è una cosa già fatta. «domani devo chiamare il tecnico» → scelta. Una sezione nascosta per i dettagli tecnici (codici dei motivi, numero di chiamate al modello, tempo).

**Azioni.** Apri e chiudi i dettagli tecnici, torna alla proposta.

**Stati.** Con proposta, senza proposta («Ho letto la nota ma non ho trovato impegni concreti»), nessuna frase estratta.

### G. Attività

**A cosa serve.** Vedere e completare quello che è nato dalle note. Senza questa pagina le proposte accettate sparirebbero.

**Cosa si vede.** Le attività aperte raggruppate per scadenza (oggi, domani, prossimi giorni, senza data), le attività fatte in una sezione chiusa. Gli eventi creati dall'app in una lista a parte o con un'icona diversa. Ogni elemento rimanda alla nota da cui è nato.

**Azioni.** Segna come fatta, apri la nota di origine, modifica, elimina. La notifica del promemoria alla scadenza, con «Fatto» e «Rimanda», va disegnata anche lei.

**Stati.** Vuoto, con attività, tutte completate, attività scaduta.

### H. Chiedi (in forma ridotta)

**A cosa serve.** Fare domande sui propri dati, per esempio «Quali attività ho ancora aperte per il progetto Loto?» o «Cosa devo fare questa settimana?». L'app risponde solo con quello che è salvato, non inventa.

**Cosa si vede.** Un campo per la domanda, qualche domanda di esempio, la risposta come elenco di attività, eventi o note trovati. Sotto, in piccolo, il filtro usato («attività · aperte · progetto Loto»), così si capisce cosa ha cercato.

**Azioni.** Scrivi la domanda, tocca un esempio, apri un risultato.

**Stati.** Vuota, ricerca in corso, risultati, «Non ho trovato nulla» (molto importante, deve sembrare una risposta normale e non un errore).

### I. Collegamenti tra le informazioni (in forma ridotta)

Non è una pagina a sé. Dentro la proposta o nella nota l'app può suggerire collegamenti trovati nella stessa nota, per esempio «questa attività riguarda il progetto Loto» o «prima di questa c'è da fare quest'altra». Anche questi si confermano o si rifiutano, non vengono applicati da soli. Basta prevedere uno spazio per mostrarli.

### J. Impostazioni

**A cosa serve.** Controllare l'assistente e i propri dati.

**Cosa si vede e azioni.**
- **Stato del modello:** non pronto, in caricamento, pronto, errore. Tempo dell'ultima analisi. Riprova.
- **Livello di proattività:** per esempio «Solo cose sicure», «Normale», «Anche quelle incerte». Spento del tutto.
- **Calendario:** collegato o no, con il pulsante per dare o togliere il permesso.
- **Privacy e dati:** promemoria che tutto resta sul telefono, cancella tutti i dati (con doppia conferma), esporta il registro delle decisioni e dei commenti (serve per il test con gli utenti).
- **Informazioni:** progetto di tesi, modello usato, versione.

## 6. Pagine facoltative (se c'è tempo)

| Pagina | A cosa serve |
|---|---|
| Calendario unificato | Vedere in un'unica vista gli eventi di tutti i calendari del telefono, con le sovrapposizioni segnalate, gli eventi doppi e la possibilità di nascondere una fonte |
| Documenti | Caricare un PDF e fare domande. La risposta cita la pagina, oppure dice «non lo trovo» |
| Bozza di messaggio | Dalla nota «scrivere a Paolo» l'assistente prepara una bozza e apre l'app di posta o di messaggi. Non invia mai da sola |
| Servizi collegati | Collegare e scollegare servizi esterni (per esempio Google Calendar per il link di Meet), con l'elenco di cosa legge e cosa può fare ciascuno |

La schermata «Verifica» che c'è adesso nell'app serve solo a me per lo sviluppo. Non va disegnata e non ci sarà nella versione per gli utenti.

## 7. Contenuti realistici per il prototipo

Usa note scritte come appunti veri, brevi, spesso senza maiuscole, con abbreviazioni. Per esempio:

| Nota | Cosa fa l'app |
|---|---|
| «domani dentista alle 15, prima passare in farmacia» | proposta di evento |
| «Ho già pagato la bolletta, domani devo chiamare il tecnico» | proposta di attività (chiamare il tecnico), la bolletta è scartata perché già fatta |
| «Non devo chiamare Luca. Invece devo scrivere a Paolo entro venerdì» | proposta di attività (scrivere a Paolo) |
| «Prenotare il ristorante, se riesco» | proposta da confermare |
| «mi piacerebbe un giorno imparare il giapponese» | nessuna proposta |
| «riunione andata bene, il cliente è contento» | nessuna proposta |

## 8. Cosa mi serve alla fine

Per tradurre il design in codice senza perdere niente:

1. **Token del design system:** colori (esadecimali) per sfondo, superfici, bordi, testo, accento e stati (successo, attenzione, errore), spaziature, raggi degli angoli, caratteri con dimensioni e pesi. Solo caratteri gratuiti (per esempio Google Fonts).
2. **Componenti:** pulsanti, campo di testo, scheda, foglio dal basso, etichette, elemento della lista, barra di navigazione, interruttore, notifica, ciascuno con i suoi stati (normale, premuto, disabilitato).
3. **Schermate:** immagini o link del prototipo per ogni pagina e stato descritti sopra.
4. **Animazioni:** descritte a parole, per esempio «il foglio della proposta sale dal basso in 200 ms».
5. **Testi:** le frasi esatte di pulsanti, messaggi e stati vuoti, se nel prototipo le cambi.

Idealmente prevedi anche un tema chiaro, ma non è indispensabile.

## 9. Token provvisori già nel codice

Sono in [`src/ui/tema.ts`](src/ui/tema.ts) e verranno sostituiti da quelli del design definitivo.

| Token | Valore |
|---|---|
| sfondo | `#0D1117` |
| superficie | `#161B22` |
| superficie rialzata | `#1F2630` |
| bordo | `#2B3440` |
| testo | `#E6EDF3` |
| testo secondario | `#8B98A9` |
| accento | `#4C8DFF` |
| successo / attenzione / errore | `#3FB950` / `#D29922` / `#F85149` |
| spaziature | 4, 8, 12, 16, 24, 32 |
| raggi | 6, 10, 16 |

L'app non ha ancora un nome. Nel prototipo si può usare un nome provvisorio.
