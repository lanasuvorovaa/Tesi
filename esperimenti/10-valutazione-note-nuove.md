# 10 — Valutazione di UC-01 su 80 note nuove

## Da dove nasce l'idea

Tutti gli esperimenti precedenti usavano note sintetiche scritte da me o generate, che ormai conoscevo bene: le 24 note di sviluppo, l'holdout da 32 e il test da 40. Su quelle note ho scelto la configurazione candidata X0 → C2 → Z → S2-V, ma non potevo sapere quanto il risultato dipendesse dal fatto di averle già viste.

Per questo ho chiesto ad altre persone di scrivere appunti come li scriverebbero per sé, senza spiegare cosa avrei misurato. È la prima valutazione della pipeline su note che non ho usato per costruire prompt o regole.

## Cosa ho fatto

- **Note:** 80, scritte da quattro gruppi di persone diverse, 20 per gruppo. Gli stili sono molto diversi: frasi brevi con abbreviazioni, note dettate senza punteggiatura, appunti di un ragazzo con emoji e linguaggio da chat. Ogni nota ha una data di riferimento (dal 16 novembre 2026 al 22 gennaio 2027) per interpretare «domani», «venerdì» e simili. I contenuti sono inventati.
- **Gold:** prima di eseguire qualsiasi modello ho fissato sette regole per i casi ambigui (messaggi copiati, alternative non decise, negazioni, note con più attività, desideri vaghi, azioni di altri, informazioni da conservare) e ho compilato il comportamento atteso per ogni nota. Per velocizzare il lavoro sono partita da una proposta assistita, che ho confermato o corretto nota per nota. Il gold è stato congelato il 1 dicembre 2026 con il suo hash, e non l'ho più modificato. Contiene 40 note con PROPOSE, 37 con NO_ACTION e 3 con CLARIFY. In 9 note sono attese più proposte.
- **Pipeline:** lo stesso runner dell'esperimento 04, con codice, prompt, modello e llama.cpp verificati tramite hash. Qwen3-1.7B Q4 in locale, temperatura 0, seed 42, massimo 350 token, contesto 4096, solo CPU. X0 e C2 vengono eseguiti una sola volta per nota, poi Z e i quattro selettori (S1, S2-V, S2-R, S2-VR) lavorano sugli stessi candidati. Il runner non legge il gold.
- **Valutazione:** le note senza popup atteso sono corrette se il popup non c'è (A) e errate se c'è (falso popup). Le note con popup atteso sono errate se il popup manca (opportunità persa). Quando il popup c'è, lo giudico A (corretto e comprensibile da solo), P (pertinente ma incompleto, oppure una sola proposta quando ne erano attese di più) o E (sbagliato). Anche questi giudizi sono partiti da una proposta assistita che ho confermato.

## Cosa si vede

L'esecuzione è andata a buon fine su tutte le 80 note, in media 5,3 secondi per nota sul Mac (mediana 5,1, massimo 16,8).

| Selettore | A | P | E | Falsi popup | Opportunità perse |
|---|---:|---:|---:|---:|---:|
| S1 | 28 | 17 | 35 | 12 | 18 |
| **S2-V** | **29** | **17** | **34** | **11** | **18** |
| S2-R | 28 | 17 | 35 | 12 | 18 |
| S2-VR | 29 | 17 | 34 | 11 | 18 |

Per S2-V, le 29 A sono 26 note in cui giustamente non compare nessun popup e solo 3 proposte davvero corrette (B09 «chiamare mamma domani x il pranzo», C03 «sentire Renato per il preventivo delle finestre», C20 «chiamare qualcuno per la tapparella»). Le 34 E sono 11 falsi popup, 18 opportunità perse e 5 popup sbagliati.

Il confronto con il test da 40 note è netto: lì S2-V otteneva 24 A su 40 (60%), qui 29 su 80 (36%).

I quattro selettori differiscono su una sola nota, B20 «un giorno vorrei sistemare tutte le foto del 2024 in un album», dove S2-V e S2-VR riconoscono il desiderio vago e non propongono niente. È lo stesso tipo di vantaggio visto sul test da 40.

Gli errori si raggruppano in pochi tipi:

- **opportunità perse per colpa del selettore (10 su 18):** il modello trova l'azione giusta, ma la regola `TEMPORAL_ONLY` la scarta perché contiene un riferimento temporale. Succede con «entro il 30 rinnovare assicurazione scooter», «chiedere a mamma i 12 euro x la gita entro mercoledì», «rispondere alla mail dell'ufficio stage entro dopodomani». La regola era pensata per eliminare i frammenti fatti solo di una data, ma colpisce anche azioni complete,
- **opportunità perse per colpa della classificazione (8 su 18):** C2 etichetta come semplice informazione cose da fare, come «stasera lavatrice (scuri)», «prendere il vino prima delle 19.30», «spesa per sabato siamo in otto»,
- **falsi popup (11):** quasi tutti frasi negate, annullate o che riguardano altre persone, classificate da C2 come TASK/COMMITTED. Per esempio «alla fine non lo facciamo» (corso di nuoto annullato), «ci pensa Paolo a firmarla», «conferma lui la data», «volevo iscrivermi alla mezza maratona di marzo» (seguita da «ma lascio perdere»),
- **popup incompleti (17 P):** spesso manca la data o l'ora, oppure il frammento non si capisce senza la nota («chiederglielo», «domani portare», «dirlo a papà stasera»). In diverse note con più attività ne viene proposta una sola,
- **chiarimenti:** nei 3 casi in cui mi aspettavo una richiesta di conferma (messaggi copiati con un appuntamento) non compare nessun popup.

I risultati sono simili nei quattro gruppi: tra 6 e 8 A su 20 (A 7, B 8, C 8, D 6). Il gruppo D, il più informale, ha il numero più basso di A.

## Cosa ne concludo

Su note scritte da altre persone la pipeline funziona molto peggio che sulle note sintetiche. Le note di sviluppo e i test precedenti sovrastimavano la qualità, e questo è il risultato più importante dell'esperimento. Confermo comunque S2-V come selettore, perché resta il migliore dei quattro, anche se il vantaggio è di una sola nota. Il classificatore resta C2: non ho provato C2-CTX v02.

La diagnosi indica dove intervenire. Il difetto più semplice da correggere è la regola `TEMPORAL_ONLY` del selettore, che da sola causa più della metà delle opportunità perse. Gli altri problemi sono più profondi e riguardano il classificatore (negazioni, azioni di altri, impegni scambiati per informazioni) e il modo in cui il popup viene costruito: un frammento della nota, spesso senza data e senza oggetto, invece di una proposta completa.

Limiti: le note sono 80 e i contenuti sono inventati, anche se scritti da persone diverse da me. Il gold e i giudizi A/P/E sono partiti da una proposta assistita che ho confermato o corretto, e sono di una sola annotatrice: un secondo annotatore indipendente sta compilando 20 note per misurare l'accordo. Alcune scelte del gold sono convenzioni mie (per esempio la richiesta di conferma per i messaggi copiati). Da adesso queste 80 note sono note anche a me: qualsiasi correzione provata su di esse, come quella di `TEMPORAL_ONLY`, avrà valore diagnostico e andrà verificata su note nuove.

## Dati

`10-valutazione-note-nuove-dati.csv` ha 80 righe, una per nota. `id` e `gruppo` identificano la nota (gruppi A, B, C, D), `data_nota` è la data di riferimento e `nota` il testo originale. Le colonne `popup_atteso`, `tipo_atteso`, `intenzione_attesa`, `attivita_attese` (separate da `|`), `attivita_principale` e `da_non_proporre` sono il gold congelato. `popup_S2V`, `testo_popup_S2V` e `tipo_intenzione_C2` descrivono cosa ha proposto la pipeline con S2-V. `esito_S2V` è il giudizio A/P/E, `categoria_S2V` il tipo di esito (astensione corretta, popup corretto, popup parziale, popup sbagliato, falso popup, opportunità persa) e `motivazione` la spiegazione. `esito_S1`, `esito_S2R` ed `esito_S2VR` sono i giudizi delle altre varianti del selettore.
