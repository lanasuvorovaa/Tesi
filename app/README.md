# App Android (React Native)

Qui sto costruendo l'app che porta sul telefono la pipeline UC-01. L'app usa React Native e la libreria [`llama.rn`](https://github.com/mybigday/llama.rn), che fa girare lo stesso motore `llama.cpp` usato negli esperimenti sul Mac.

## A che punto sono

- **Progetto creato (2 dicembre 2026).** L'app si compila e si avvia sull'emulatore Android. `llama.rn` è già incluso, ma il modello non è ancora collegato. La prova su un telefono vero è prevista dal 6 dicembre.
- **Prime schermate (3 dicembre 2026).** La schermata «Nota» mostra il popup e la spiegazione della decisione, per ora solo con note di esempio di cui sono registrate le risposte del modello. La schermata «Verifica» esegue le note sintetiche dentro l'app: sull'emulatore, con il motore Hermes del telefono, i risultati sono identici al Python (46 su 46). Lo stile è provvisorio, il brief per il design definitivo è in [`BRIEF_DESIGN.md`](BRIEF_DESIGN.md).
- **Regole per non essere invadente (14 dicembre 2026).** In Impostazioni › Assistente scelgo quanto è proattiva: «Normale» mostra proposte e richieste di chiarimento, «Solo cose esplicite» solo le proposte sicure, «Spenta» salva le note senza analizzarle. Se rifiuto 3 volte di fila proposte dello stesso tipo, per quel tipo l'app mostra solo le proposte sicure finché non ne accetto una. Le proposte trattenute restano nel registro con il motivo e la schermata della nota spiega perché non è comparso niente. Il livello scelto è salvato nell'archivio (schema 3) e anche su ogni analisi. La logica è coperta dai test. La prova dell'interfaccia sull'emulatore non è riuscita perché l'emulatore non è partito con la memoria del Mac piena.
- **Registro delle decisioni e commenti (14 dicembre 2026).** Per ogni nota letta l'archivio conserva il risultato completo della pipeline e la risposta: accettata, accettata dopo una modifica del titolo o del tipo, rifiutata. Sotto ogni nota si può lasciare un commento («utile», «sbagliata», «mancava qualcosa» e testo libero), anche quando l'assistente non ha proposto niente. In Impostazioni › Dati ci sono i conteggi e il pulsante per esportare il registro come JSON dal foglio di condivisione di Android. L'esportazione non contiene il testo delle note, le frasi estratte né i titoli, e un test lo controlla. Contiene invece il testo libero dei commenti. Lo schema dell'archivio è passato alla versione 2 e sull'emulatore l'archivio già esistente è stato aggiornato senza perdere dati.
- **Nuovo stile, Offhand (14 dicembre 2026).** L'app segue il design system che ho preparato in [`Design/`](../Design/README.md): nome e logo «offhand», quattro colori con un solo ruolo ciascuno (lilla per l'assistente, arancio per gli eventi, azzurro per le attività, rosa per le note libere), caratteri Plus Jakarta Sans e Outfit inclusi nell'app e icone Lucide. Le pagine sono Note, Calendario, Attività e Chiedi, con il «+» per una nuova nota. Le impostazioni, con le schermate di sviluppo Modello e Verifica, si aprono dalla rotella in Note. [`src/ui/tema.ts`](src/ui/tema.ts) legge i valori da una copia di `Design/tokens.json` e un test controlla che le due copie restino uguali. I caratteri sono stati convertiti da `.woff2` a `.ttf` perché Android non legge il primo formato. Calendario e Chiedi per ora fanno il minimo: il primo mostra gli eventi nati dalle note, il secondo cerca le parole nel testo delle note.
- **Archivio locale (14 dicembre 2026).** Le note, i risultati della pipeline, le proposte con la mia risposta e le attività accettate restano sul telefono in un database SQLite ([`op-sqlite`](https://github.com/OP-Engineering/op-sqlite)). Le attività aperte passano al gate Z per il controllo dei duplicati, che negli esperimenti aveva sempre un elenco vuoto, e una proposta rifiutata non viene riproposta per la stessa nota. La logica è testata sul Mac con lo SQLite incluso in Node. Le schede provvisorie sono state sostituite dalle pagine del nuovo stile.
- **Modello collegato (3 dicembre 2026).** L'app carica Qwen3-1.7B Q4 con `llama.rn` usando le stesse impostazioni degli esperimenti sul Mac (contesto 4096, solo CPU, temperatura 0, seed 42, 350 token, risposta vincolata dallo schema JSON). La schermata «Modello» ripete sul telefono le chiamate registrate sul Mac e confronta le risposte una per una. Sull'emulatore l'analisi completa funziona (popup corretto sulla nota della bolletta), ma è troppo lenta per misurare qualcosa: i tempi veri li prendo sul telefono. Con `llama.rn` 0.13.0-rc.12 la risposta arriva preceduta dal prefisso del template (`<|im_start|>assistant`) e il campo `content` resta vuoto: [`src/modello/llm.ts`](src/modello/llm.ts) toglie solo quel prefisso e registra quando lo fa.
- **Z e selettori in TypeScript (3 dicembre 2026).** Ho riscritto in TypeScript la parte deterministica della pipeline: il controllo dei frammenti estratti da X0, il gate Z con il veto semantico e i selettori S0, S1, S2-V, S2-R e S2-VR. I prompt di X0 e C2 sono copiati identici da quelli congelati degli esperimenti.

## Come ho verificato che il TypeScript fa le stesse scelte del Python

Il test [`src/pipeline/__tests__/equivalenza.test.ts`](src/pipeline/__tests__/equivalenza.test.ts) riprende le risposte del modello già registrate e le fa passare sia nel codice Python degli esperimenti sia nel nuovo codice TypeScript. Il modello non viene rieseguito. Il test confronta, nota per nota:

- il testo esatto inviato al modello,
- i frammenti accettati e gli errori,
- la decisione di Z per ogni frammento e i suoi motivi,
- punteggi, motivi di esclusione e popup scelto da ciascun selettore.

Su 120 note reali (il test da 40 e le 80 note nuove dell'esperimento 10) e su 46 note sintetiche i risultati sono identici. Le note reali restano fuori da GitHub, quindi qui il test gira solo sulle note sintetiche, che ho inventato per coprire i casi limite.

Il punto più delicato del porting sono le espressioni regolari. In Python `\w` e `\b` riconoscono le lettere accentate, in JavaScript no, e parole come «venerdì» o «già» verrebbero trattate in modo diverso. Per questo [`src/pipeline/py.ts`](src/pipeline/py.ts) converte le espressioni regolari copiate dal Python usando le classi di caratteri ricavate da Python stesso ([`scripts/genera_classi_unicode.py`](scripts/genera_classi_unicode.py)). Ho controllato che il test se ne accorga: con il `\b` di JavaScript 14 casi danno un risultato diverso.

## Struttura

| File | Contenuto |
|---|---|
| `src/pipeline/uc01.ts` | Pipeline completa X0 → C2 → Z → S2-V. Il modello è passato come funzione |
| `src/pipeline/estrazione.ts` | Lettura delle risposte del modello e controllo dei frammenti |
| `src/pipeline/gateZ.ts` | Gate Z e veto semantico |
| `src/pipeline/selettore.ts` | Selettori S0, S1 e S2 |
| `src/pipeline/prompts.generated.ts` | Prompt congelati di X0 e C2 |
| `src/pipeline/py.ts` | Compatibilità con Python (espressioni regolari, spazi, indici) |
| `src/pipeline/verifica.ts` | Confronto con i risultati del Python, usato dal test e dall'app |
| `src/modello/llm.ts` | Caricamento del modello con `llama.rn` e chiamata con i parametri degli esperimenti |
| `src/modello/confronto.ts` | Confronto delle risposte del telefono con quelle registrate sul Mac |
| `src/pipeline/dati/riferimento_mac.json` | Risposte del modello sul Mac per le 46 note sintetiche, con tempi e token |
| `src/archivio/archivio.ts` | Archivio: note, analisi, proposte, attività ed eventi |
| `src/archivio/schema.ts` | Tabelle SQLite e migrazioni |
| `src/ui/tema.ts`, `src/ui/tokens.json` | Valori del design system letti da `Design/tokens.json` (colori, spazi, raggi, stili di testo) |
| `src/ui/componenti.tsx` | Componenti di Offhand: pulsanti, pillole, blocchi colorati, righe di attività ed eventi, logo, barra in basso |
| `src/schermate/` | Note, Scrittura con la proposta, Attività, Calendario, Chiedi e Impostazioni (con Modello e Verifica, solo per lo sviluppo) |
| `assets/fonts/` | Caratteri in `.ttf` con le licenze, copiati anche in `android/app/src/main/assets/fonts/` |

## Comandi

```bash
npm install
npm test                              # test di equivalenza
npx react-native run-android          # app sull'emulatore o sul telefono collegato
```

Il modello non è incluso nell'app (1,3 GB). Lo copio nella cartella dell'app sul telefono:

```bash
adb shell mkdir -p /sdcard/Android/data/com.assistentenote/files
adb push ~/models/qwen3-1.7b-q4.gguf /sdcard/Android/data/com.assistentenote/files/
```

Durante il confronto l'app scrive ogni risultato nel log con l'etichetta `UC01_CONFRONTO`, così lo raccolgo dal Mac con `adb logcat -d | grep UC01_CONFRONTO`.

Per i test sulle note reali il file dei fixture va indicato con la variabile `UC01_FIXTURE_REALI`. Se il file non c'è, quella parte del test viene saltata.
