import type { zh } from './zh'

export const pl = {
  title: 'Agent',
  toggle: 'Panel agenta',
  close: 'Zamknij panel agenta',
  agentClaude: 'Agent Claude',
  agentCodex: 'Agent Codex',
  agentLabel: 'Agent',
  chooseFolder: 'Wybierz folder…',
  changeFolder: 'Zmień folder',
  noFolder: 'Wybierz folder, w którym pracuje agent.',
  intro:
    '{agent} działa na tym komputerze, korzysta z twojego logowania i pracuje w tym folderze. Pyta o zgodę, zanim uruchomi polecenia lub zmieni pliki.',
  introCodex:
    '{agent} działa na tym komputerze, korzysta z twojego logowania i pracuje w tym folderze. Może zmieniać pliki w tym folderze, a przed uruchomieniem poleceń innych niż tylko do odczytu pyta o zgodę.',
  placeholder: 'Poproś agenta o pracę na plikach w tym folderze',
  send: 'Wyślij',
  stop: 'Zatrzymaj',
  newChat: 'Nowa rozmowa',
  starting: 'Uruchamianie agenta…',
  working: 'W toku…',
  permissionAsk: 'Agent prosi o zgodę',
  allowOnce: 'Zezwól raz',
  deny: 'Odmów',
  allowed: 'Zezwolono',
  denied: 'Odmówiono',
  dropped: 'Bez odpowiedzi: tura się zakończyła',
  toolRunning: 'Trwa',
  toolDone: 'Gotowe',
  toolFailed: 'Niepowodzenie',
  stopped: 'Zatrzymano.',
  ended: 'Agent się zatrzymał. Następna wiadomość rozpocznie nową rozmowę.',
  editsNote:
    'Pliki zostały zmienione. Karty Markdown i HTML bez niezapisanych zmian odświeżają się same; otwórz ponownie pozostałe dokumenty, aby zobaczyć zmiany, i nie zapisuj na nich otwartej kopii.',
} satisfies Record<keyof typeof zh, string>
