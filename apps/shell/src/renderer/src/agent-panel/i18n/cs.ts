import type { zh } from './zh'

export const cs = {
  title: 'Agent',
  toggle: 'Panel agenta',
  close: 'Zavřít panel agenta',
  agentClaude: 'Agent Claude',
  agentCodex: 'Agent Codex',
  agentLabel: 'Agent',
  chooseFolder: 'Vybrat složku…',
  changeFolder: 'Změnit složku',
  noFolder: 'Vyberte složku, ve které agent pracuje.',
  intro:
    '{agent} běží na tomto počítači pod vaším vlastním přihlášením a pracuje v této složce. Než spustí příkazy nebo změní soubory, zeptá se.',
  introCodex:
    '{agent} běží na tomto počítači pod vaším vlastním přihlášením a pracuje v této složce. Soubory v této složce může měnit sám a než spustí příkazy, které nejsou jen pro čtení, zeptá se.',
  placeholder: 'Požádejte agenta o práci se soubory v této složce',
  send: 'Odeslat',
  stop: 'Zastavit',
  newChat: 'Nová konverzace',
  starting: 'Spouštění agenta…',
  working: 'Pracuje se…',
  permissionAsk: 'Agent žádá o svolení',
  allowOnce: 'Povolit jednou',
  deny: 'Zamítnout',
  allowed: 'Povoleno',
  denied: 'Zamítnuto',
  dropped: 'Bez odpovědi: kolo skončilo',
  toolRunning: 'Probíhá',
  toolDone: 'Hotovo',
  toolFailed: 'Selhalo',
  stopped: 'Zastaveno.',
  ended: 'Agent se zastavil. Další zpráva zahájí novou konverzaci.',
  editsNote:
    'Soubory se změnily. Karty Markdown a HTML bez neuložených změn se obnoví samy; ostatní dokumenty otevřete znovu, abyste změny viděli, a neukládejte přes ně otevřenou kopii.',
} satisfies Record<keyof typeof zh, string>
