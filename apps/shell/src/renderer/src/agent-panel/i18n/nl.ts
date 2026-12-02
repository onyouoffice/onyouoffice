import type { zh } from './zh'

export const nl = {
  title: 'Agent',
  toggle: 'Agentpaneel',
  close: 'Agentpaneel sluiten',
  agentClaude: 'Claude-agent',
  agentCodex: 'Codex-agent',
  agentLabel: 'Agent',
  chooseFolder: 'Kies een map…',
  changeFolder: 'Andere map kiezen',
  noFolder: 'Kies de map waarin de agent werkt.',
  intro:
    'De {agent} draait op deze computer met je eigen aanmelding en werkt in deze map. Hij vraagt het eerst voordat hij opdrachten uitvoert of bestanden wijzigt.',
  introCodex:
    'De {agent} draait op deze computer met je eigen aanmelding en werkt in deze map. Hij kan bestanden in deze map wijzigen en vraagt het eerst voordat hij opdrachten uitvoert die niet alleen lezen.',
  placeholder: 'Vraag de agent om met de bestanden in deze map te werken',
  send: 'Versturen',
  stop: 'Stoppen',
  newChat: 'Nieuw gesprek',
  starting: 'Agent wordt gestart…',
  working: 'Bezig…',
  permissionAsk: 'De agent vraagt toestemming',
  allowOnce: 'Eenmalig toestaan',
  deny: 'Weigeren',
  allowed: 'Toegestaan',
  denied: 'Geweigerd',
  dropped: 'Niet beantwoord: de beurt is afgelopen',
  toolRunning: 'Bezig',
  toolDone: 'Klaar',
  toolFailed: 'Mislukt',
  stopped: 'Gestopt.',
  ended: 'De agent is gestopt. Je volgende bericht start een nieuw gesprek.',
  editsNote:
    'Er zijn bestanden gewijzigd. Markdown- en HTML-tabbladen zonder niet-opgeslagen wijzigingen worden vanzelf vernieuwd; open andere documenten opnieuw om de wijzigingen te zien, en sla er geen geopende kopie overheen op.',
} satisfies Record<keyof typeof zh, string>
