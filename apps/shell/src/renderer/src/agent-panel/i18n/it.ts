import type { zh } from './zh'

export const it = {
  title: 'Agente',
  toggle: 'Pannello dell’agente',
  close: 'Chiudi il pannello dell’agente',
  agentClaude: 'Agente Claude',
  agentCodex: 'Agente Codex',
  agentLabel: 'Agente',
  chooseFolder: 'Scegli una cartella…',
  changeFolder: 'Cambia cartella',
  noFolder: 'Scegli la cartella in cui lavora l’agente.',
  intro:
    '{agent} viene eseguito su questo computer con il tuo accesso e lavora in questa cartella. Chiede conferma prima di eseguire comandi o modificare file.',
  introCodex:
    '{agent} viene eseguito su questo computer con il tuo accesso e lavora in questa cartella. Può modificare i file di questa cartella e chiede conferma prima di eseguire comandi che non siano di sola lettura.',
  placeholder: 'Chiedi all’agente di lavorare sui file di questa cartella',
  send: 'Invia',
  stop: 'Interrompi',
  newChat: 'Nuova conversazione',
  starting: 'Avvio dell’agente…',
  working: 'Al lavoro…',
  permissionAsk: 'L’agente chiede il permesso',
  allowOnce: 'Consenti una volta',
  deny: 'Nega',
  allowed: 'Consentito',
  denied: 'Negato',
  dropped: 'Nessuna risposta: il turno è terminato',
  toolRunning: 'In esecuzione',
  toolDone: 'Fatto',
  toolFailed: 'Non riuscito',
  stopped: 'Interrotto.',
  ended: 'L’agente si è fermato. Il tuo prossimo messaggio avvierà una nuova conversazione.',
  editsNote:
    'Alcuni file sono stati modificati. Le schede Markdown e HTML senza modifiche non salvate si aggiornano da sole; riapri gli altri documenti per vedere le modifiche ed evita di salvarci sopra una copia aperta.',
} satisfies Record<keyof typeof zh, string>
