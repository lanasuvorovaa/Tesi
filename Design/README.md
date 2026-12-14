Offhand è un quaderno di note per il telefono con un assistente che lavora sul dispositivo. Nello store l'app si chiama «Offhand Notes»; nel logo e nell'interfaccia solo «offhand».

## Principi

- **Il colore dice che cos'è una cosa.** Ogni pastello ha un solo ruolo e non si usa mai come decorazione: `assistant` (lilla) per ciò che propone o chiede l'assistente, `event` (arancio) per gli eventi, `task` (azzurro) per le attività, `note` (rosa) per le note libere.
- **Tutto il testo è `ink`.** Sui pastello non usare mai testo bianco né `ink-muted`: non si leggono abbastanza.
- **Una sola cosa nera per schermata.** Il pulsante primario è `ink` con testo `on-ink`. «No, grazie» è `surface` e ha la stessa grandezza di «Sì, aggiungi».
- **Forme morbide, niente ombre.** I livelli si distinguono per colore: `bg`, poi `surface`, poi i pastello.
- **L'assistente propone, non decide.** Lilla compare solo quando c'è qualcosa da confermare o quando l'app ascolta.

## Colore

- Fondo `bg`; schede `surface`; etichette neutre `surface-muted`.
- Dentro un blocco pastello le etichette usano il rispettivo `-soft`.
- La frase della nota usata per la proposta si evidenzia con `assistant-soft`.
- Nel calendario gli eventi degli altri calendari restano su `surface` con un puntino `source-google`, `source-microsoft` o `source-apple`; solo l'evento creato dall'app è un blocco `event`.
- `danger` solo come testo con la parola («scaduta venerdì»); `success` solo come puntino di stato.

## Tipografia

- Plus Jakarta Sans per tutta l'interfaccia, pesi 400, 500, 600, 700.
- I caratteri sono file inclusi nel sistema (cartella `fonts/`, licenza SIL Open Font License): non caricarli mai dai server di Google, né nell'app né su un sito.
- Titoli stretti: `display`, `title` e `block-title` hanno spaziatura negativa.
- Outfit 800 solo per il logotipo (stile `logo`).

## Forme e misure

- Margine laterale `space-16`; distanza tra blocchi `space-8`; interno delle schede `space-16`, dei blocchi grandi `space-20`.
- `radius-lg` per schede e blocchi, `radius-xl` per i blocchi grandi, `radius-md` per le schedine interne, `radius-full` per pulsanti, etichette e barra in basso.
- Ogni area toccabile è alta almeno `space-44`; i pulsanti principali 54.
- Fuoco da tastiera: anello pieno di 2px `ink`, staccato di 2px.

## Stati

- Premuto: opacità 0.85 e scala 0.98 in 80 ms.
- Disabilitato: fondo `surface-muted`, testo `ink-muted`.
- Attività fatta: casella `ink` con spunta `on-ink`, titolo barrato in `ink-muted`.
- Giorno selezionato: pillola `ink` con testo `on-ink`.

## Movimento

- Il blocco della proposta sale dal basso in 220 ms (curva 0.2, 0.8, 0.2, 1) e scende in 160 ms.
- Dopo «Sì, aggiungi» compare la conferma per 900 ms, poi il blocco si chiude; dopo «No, grazie» si chiude subito.
- Dettatura: le barre dell'onda seguono la voce; le parole ancora in arrivo sono `ink-muted` e diventano `ink` quando sono confermate.
- Con «riduci movimento» attivo, solo dissolvenze di 100 ms.

## Voce e testi

- Dai del tu. Frasi brevi, niente punti esclamativi, niente emoji.
- I pulsanti dicono cosa succede: «Sì, aggiungi», «No, grazie», «Modifica», «Come ho deciso», «Ferma», «Scollega».
- «Non ho trovato nulla» è una risposta normale: `ink` su `bg`, mai `danger`.
- Le note di esempio restano come le scrive una persona: minuscole, senza punto finale.

## Icone

- Lucide (`lucide-react-native`), tratto 1.75, 22 nella barra, 16–20 altrove, colore `ink` ereditato.
- Le anteprime dei componenti disegnano contorni semplificati equivalenti.

## Logo

- Logotipo: «off» dentro una pillola con il pallino a sinistra (un interruttore spento) seguito da «hand». Versione nera su `bg`, `surface` e sui pastello; versione bianca solo su `ink`.
- Icona dell'app: fondo `assistant`, pillola `ink`, pallino `on-ink`.
- Spazio libero intorno al logo: almeno l'altezza del pallino. Non cambiare i colori, non separare la pillola da «hand», non usare il logo bianco sui pastello.
- Il logotipo è composto con Outfit 800 e forme: per la stampa va rifinito in vettoriale.

## Nel codice React Native

- `src/ui/tema.ts` legge i valori da `tokens.json`: `sfondo` = `bg`, `superficie` = `surface`, `testo` = `ink`, `testoSecondario` = `ink-muted`; l'accento unico non esiste più, al suo posto i quattro ruoli `assistant`, `event`, `task`, `note`.
- Caratteri: includi nell'app i file di `fonts/` (con `expo-font`), così restano dentro l'app e nessuna richiesta parte verso l'esterno. Outfit serve solo per il logo.
