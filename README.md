# PAROLIAMO – starter multiplayer

Questa è una prima versione web multiplayer: ingresso con codice, massimo 20 giocatori, nomi, gruppi casuali da 3/4, 10 lettere, timer da 5 minuti, invio parole, punteggi e classifica dopo 5 manche.

## Avvio e pubblicazione

1. Crea un progetto gratuito su https://supabase.com/.
2. Apri **SQL Editor** e incolla/esegui `supabase.sql`.
3. In **Project Settings → API** copia Project URL e anon/public key.
4. Duplica `.env.example` in `.env` e inserisci i due valori.
5. Sul computer installa Node.js (versione LTS), poi nella cartella del progetto esegui:
   ```bash
   npm install
   npm run dev
   ```
6. Per pubblicare, carica la cartella su GitHub e collegala a https://vercel.com/ (o Netlify). Imposta su Vercel le stesse variabili `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
7. Condividi agli studenti il link pubblico; uno crea la partita e comunica il codice.

## Regole già impostate

- Fino a 20 giocatori.
- Gruppi da 3 o 4, rimescolati a ogni manche.
- Cinque manche da 5 minuti.
- Dieci lettere: cinque vocali e cinque consonanti estratte con frequenze orientate all'italiano.
- Punteggio: 1 punto per ogni lettera della parola.
- Ogni parola può essere inserita una sola volta dal singolo giocatore nella manche.
- Il punteggio è individuale; i gruppi servono per organizzare le sfide.

## Limiti da risolvere prima dell'uso in classe

- La verifica ortografica usa un servizio esterno di parole e può non riconoscere parole italiane corrette o accettare forme discutibili. Per la versione definitiva è preferibile integrare un dizionario italiano controllato e una lista di parole escluse/varianti.
- Le policy SQL sono permissive per facilitare il prototipo: non usare così com'è per un servizio pubblico. Prima della pubblicazione stabile servono autenticazione anonima/identità di sessione, validazione server-side delle parole e dei punteggi, controllo host e protezione da invii falsificati.
- La logica di timer e avanzamento è gestita dal browser dell'host in questa versione iniziale. Per robustezza, spostarla in funzioni server-side.
- Con 5 partecipanti non è matematicamente possibile creare solo gruppi da 3 o 4: la partita attende un sesto giocatore. Con 3, 4 e da 6 a 20 partecipanti la suddivisione è possibile. Con 1 o 2 giocatori non si può iniziare.
- L'attuale prototipo non gestisce ancora un pulsante di espulsione/chiusura stanza o riconnessione avanzata.

## Scelte didattiche suggerite

Per una classe CPIA, conviene mantenere la classifica individuale e aggiungere in seguito:
- modalità facilitata con parole di almeno 2 lettere e suggerimenti;
- possibilità per l'insegnante di accettare una parola contestata;
- elenco finale delle parole trovate, con definizioni o traduzione;
- parole target per livello A1/A2/B1.
